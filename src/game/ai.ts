import type { AgentId, AiRole, Team, Vec3 } from './types';
import type { AgentRig } from './models';
import type { MapWaypoint } from './map';
import { resolveHorizontalCollisions, sampleFloorHeight } from './rules';
import type { AABB } from './types';

export interface BotEntity {
  id: string;
  name: string;
  agentId: AgentId;
  team: Team;
  role: AiRole;
  pos: Vec3;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  koTimer: number;
  hitFlashTimer: number;
  blindTimer: number;
  currentWaypointId: string;
  targetWaypointId: string;
  strafeDir: 1 | -1;
  strafeTimer: number;
  fireCooldown: number;
  reactionTimer: number;
  engagedTargetId: string | null;
  walkPhase: number;
  kills: number;
  deaths: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  rig: AgentRig;
}

export function pickNextWaypoint(
  bot: BotEntity,
  waypoints: MapWaypoint[],
  seekingCover: boolean,
): MapWaypoint {
  const byId = new Map(waypoints.map((w) => [w.id, w]));
  const current = byId.get(bot.targetWaypointId) || waypoints[0];

  if (seekingCover) {
    const coverNeighbors = current.neighbors
      .map((id) => byId.get(id))
      .filter((w): w is MapWaypoint => Boolean(w && w.isCover));
    if (coverNeighbors.length > 0) {
      return coverNeighbors[Math.floor(Math.random() * coverNeighbors.length)];
    }
  }

  // Prefer pushing toward enemy base based on role lane preference
  const preferredLane =
    bot.role === 'flanker' ? (Math.random() > 0.5 ? 'a' : 'b') : bot.role === 'anchor' ? 'b' : 'mid';
  const candidates = current.neighbors
    .map((id) => byId.get(id))
    .filter((w): w is MapWaypoint => Boolean(w && w.id !== bot.currentWaypointId));

  if (candidates.length === 0) {
    return byId.get(current.neighbors[0]) || current;
  }

  // Weight toward preferred lane and forward direction
  const forwardZ = bot.team === 'ally' ? -1 : 1;
  let best = candidates[0];
  let bestScore = -999;
  for (const w of candidates) {
    let score = (w.pos.z - bot.pos.z) * forwardZ * 0.14 + Math.random() * 2.4;
    if (w.lane === preferredLane) score += 1.8;
    if (w.id === 'b_perch' && bot.role === 'anchor') score += 3.2;
    if (score > bestScore) {
      bestScore = score;
      best = w;
    }
  }
  return best;
}

export function updateBotMovementAndAnimation(
  bot: BotEntity,
  dt: number,
  colliders: AABB[],
  waypoints: MapWaypoint[],
  enemyPos: Vec3 | null,
  hasLineOfSight: boolean,
): void {
  if (!bot.alive) {
    bot.koTimer = Math.min(1, bot.koTimer + dt * 2.6);
    bot.rig.bodyGroup.rotation.x = bot.koTimer * (Math.PI * 0.48);
    bot.rig.bodyGroup.position.y = -bot.koTimer * 0.55;
    bot.rig.shadowDisc.visible = bot.koTimer < 0.8;
    return;
  }

  if (bot.hitFlashTimer > 0) {
    bot.hitFlashTimer -= dt;
    for (const m of bot.rig.flashMaterials) {
      m.emissive.setHex(bot.hitFlashTimer > 0 ? 0xffffff : 0x000000);
      m.emissiveIntensity = bot.hitFlashTimer > 0 ? 0.8 : 0;
    }
  }

  if (bot.blindTimer > 0) {
    bot.blindTimer = Math.max(0, bot.blindTimer - dt);
  }
  if (bot.fireCooldown > 0) bot.fireCooldown -= dt;

  bot.strafeTimer -= dt;
  if (bot.strafeTimer <= 0) {
    bot.strafeDir = bot.strafeDir === 1 ? -1 : 1;
    bot.strafeTimer = 0.9 + Math.random() * 1.1;
  }

  const lowHp = bot.hp < 38;
  let moveX = 0;
  let moveZ = 0;
  let speed = bot.role === 'flanker' ? 5.1 : bot.role === 'anchor' ? 3.9 : 4.6;

  if (bot.blindTimer > 0) {
    // Disoriented slight drift when flashed
    moveX = Math.sin(bot.walkPhase * 0.5) * 0.3;
    moveZ = Math.cos(bot.walkPhase * 0.5) * 0.3;
    speed *= 0.4;
  } else if (hasLineOfSight && enemyPos && !lowHp) {
    // Engage: face target and tactically strafe!
    const dx = enemyPos.x - bot.pos.x;
    const dz = enemyPos.z - bot.pos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const targetYaw = Math.atan2(dx, dz);
    bot.yaw = lerpAngle(bot.yaw, targetYaw, Math.min(1, dt * 8.5));

    // Strafe perpendicular to target
    const rightX = Math.cos(bot.yaw);
    const rightZ = -Math.sin(bot.yaw);
    moveX = rightX * bot.strafeDir * 0.85;
    moveZ = rightZ * bot.strafeDir * 0.85;

    // Close or maintain optimal range based on role
    const idealDist = bot.role === 'anchor' ? 22 : bot.role === 'flanker' ? 11 : 16;
    if (dist > idealDist + 3) {
      moveX += (dx / dist) * 0.55;
      moveZ += (dz / dist) * 0.55;
    } else if (dist < idealDist - 4) {
      moveX -= (dx / dist) * 0.45;
      moveZ -= (dz / dist) * 0.45;
    }
    speed *= 0.68;
  } else {
    // Navigate waypoint graph
    const wp = waypoints.find((w) => w.id === bot.targetWaypointId) || waypoints[0];
    const dx = wp.pos.x - bot.pos.x;
    const dz = wp.pos.z - bot.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.9) {
      bot.currentWaypointId = bot.targetWaypointId;
      const next = pickNextWaypoint(bot, waypoints, lowHp);
      bot.targetWaypointId = next.id;
    } else {
      moveX = dx / dist;
      moveZ = dz / dist;
      const desiredYaw = Math.atan2(moveX, moveZ);
      bot.yaw = lerpAngle(bot.yaw, desiredYaw, Math.min(1, dt * 6.5));
    }
    if (lowHp) speed *= 1.1;
  }

  const mLen = Math.hypot(moveX, moveZ);
  if (mLen > 0.01) {
    bot.pos.x += (moveX / mLen) * speed * dt;
    bot.pos.z += (moveZ / mLen) * speed * dt;
    bot.walkPhase += dt * speed * 1.9;
  }

  resolveHorizontalCollisions(bot.pos, colliders, 0.48, 1.78);
  bot.pos.x = Math.max(-31.2, Math.min(31.2, bot.pos.x));
  bot.pos.z = Math.max(-29.2, Math.min(29.2, bot.pos.z));
  const floorY = sampleFloorHeight(bot.pos.x, bot.pos.z, bot.pos.y, colliders, 0.35);
  bot.pos.y = bot.pos.y + (floorY - bot.pos.y) * Math.min(1, dt * 12);

  // Sync rig transforms & procedural limb animation
  bot.rig.root.position.set(bot.pos.x, bot.pos.y, bot.pos.z);
  bot.rig.root.rotation.y = bot.yaw;
  bot.rig.bodyGroup.rotation.x = 0;
  bot.rig.bodyGroup.position.y = Math.abs(Math.sin(bot.walkPhase)) * (mLen > 0.05 ? 0.045 : 0.01);

  const swing = mLen > 0.05 ? Math.sin(bot.walkPhase) * 0.58 : 0;
  bot.rig.leftLeg.rotation.x = swing;
  bot.rig.rightLeg.rotation.x = -swing;
  bot.rig.rightArm.rotation.x = hasLineOfSight ? -1.35 : -1.15;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}
