import type { AABB, CombatantStats, HitZone, Team, Vec3, WeaponDef } from './types';

export const HEADSHOT_MULTIPLIER = 3.5;
export const BODY_MULTIPLIER = 1.0;
export const LIMB_MULTIPLIER = 0.8;
export const BASE_MOVE_SPEED = 6.2;
export const SPRINT_SPEED_MULT = 1.24;
export const CROUCH_SPEED_MULT = 0.56;
export const PLAYER_RADIUS = 0.45;
export const PLAYER_HEIGHT_STAND = 1.78;
export const PLAYER_HEIGHT_CROUCH = 1.18;
export const ROUNDS_TO_WIN = 5;

export function calculateZoneDamage(baseDamage: number, zone: HitZone): number {
  const mult =
    zone === 'head'
      ? HEADSHOT_MULTIPLIER
      : zone === 'limb'
        ? LIMB_MULTIPLIER
        : BODY_MULTIPLIER;
  return Math.round(baseDamage * mult);
}

/**
 * Splits incoming damage between armor (absorbs 66%) and health.
 */
export function applyDamageWithArmor(
  hp: number,
  armor: number,
  incomingDamage: number,
): { hp: number; armor: number; killed: boolean } {
  const dmg = Math.max(0, Math.round(incomingDamage));
  const armorAbsorb = Math.min(armor, Math.round(dmg * 0.66));
  const remaining = dmg - armorAbsorb;
  const nextArmor = Math.max(0, armor - armorAbsorb);
  const nextHp = Math.max(0, hp - remaining);
  return { hp: nextHp, armor: nextArmor, killed: nextHp <= 0 };
}

export function calculateMoveSpeed(params: {
  weaponMoveMult: number;
  isSprinting: boolean;
  isCrouching: boolean;
  isAds: boolean;
}): number {
  let speed = BASE_MOVE_SPEED * params.weaponMoveMult;
  if (params.isCrouching) {
    speed *= CROUCH_SPEED_MULT;
  } else if (params.isAds) {
    speed *= 0.65;
  } else if (params.isSprinting) {
    speed *= SPRINT_SPEED_MULT;
  }
  return speed;
}

/**
 * Controllable vertical/horizontal spray pattern.
 * Stationary first shot is pinpoint accurate.
 */
export function computeShotSpreadAndRecoil(params: {
  weapon: WeaponDef;
  consecutiveShots: number;
  isMoving: boolean;
  isAds: boolean;
  isCrouching: boolean;
}): { spread: number; recoilPitch: number; recoilYaw: number } {
  const { weapon, consecutiveShots, isMoving, isAds, isCrouching } = params;
  if (weapon.kind === 'melee') {
    return { spread: 0, recoilPitch: 0, recoilYaw: 0 };
  }

  let spread = weapon.baseSpread;
  if (isMoving) {
    spread += weapon.moveSpread;
  }
  // Spray ramp after first shot
  const bloom = Math.min(0.055, consecutiveShots * 0.0042);
  spread += bloom;
  if (isAds) spread *= 0.42;
  if (isCrouching) spread *= 0.7;

  // First shot stationary = pinpoint
  if (consecutiveShots === 0 && !isMoving) {
    spread = isAds ? 0.0002 : 0.0008;
  }

  const pitchScale = consecutiveShots < 3 ? 1.0 : consecutiveShots < 8 ? 0.85 : 0.55;
  const yawWave = Math.sin(consecutiveShots * 1.15);
  const recoilPitch = weapon.recoilPitch * pitchScale * (isAds ? 0.72 : 1.0);
  const recoilYaw =
    consecutiveShots < 2
      ? 0
      : weapon.recoilYaw * yawWave * (isAds ? 0.65 : 1.0);

  return { spread, recoilPitch, recoilYaw };
}

export function calculateHeadshotPercentage(headshots: number, shotsHit: number): number {
  if (shotsHit <= 0) return 0;
  return Math.round((headshots / shotsHit) * 100);
}

export function calculateAccuracyPercentage(shotsHit: number, shotsFired: number): number {
  if (shotsFired <= 0) return 0;
  return Math.round((shotsHit / shotsFired) * 100);
}

export function evaluateRoundOutcome(params: {
  allyAlive: number;
  enemyAlive: number;
  roundTimer: number;
}): Team | null {
  if (params.enemyAlive <= 0 && params.allyAlive > 0) return 'ally';
  if (params.allyAlive <= 0 && params.enemyAlive > 0) return 'enemy';
  if (params.allyAlive <= 0 && params.enemyAlive <= 0) return 'ally';
  if (params.roundTimer <= 0) {
    return params.allyAlive >= params.enemyAlive ? 'ally' : 'enemy';
  }
  return null;
}

export function evaluateMatchWinner(
  allyScore: number,
  enemyScore: number,
  roundsToWin = ROUNDS_TO_WIN,
): Team | null {
  if (allyScore >= roundsToWin) return 'ally';
  if (enemyScore >= roundsToWin) return 'enemy';
  return null;
}

export function sortScoreboard(roster: CombatantStats[]): CombatantStats[] {
  return [...roster].sort((a, b) => {
    if (b.kills !== a.kills) return b.kills - a.kills;
    if (a.deaths !== b.deaths) return a.deaths - b.deaths;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Returns the floor height under (x, z) considering solid boxes and ramps.
 */
export function sampleFloorHeight(
  x: number,
  z: number,
  currentY: number,
  colliders: AABB[],
  radius = PLAYER_RADIUS * 0.5,
): number {
  let highest = 0;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (
      x + radius <= c.minX ||
      x - radius >= c.maxX ||
      z + radius <= c.minZ ||
      z - radius >= c.maxZ
    ) {
      continue;
    }

    if (c.isRamp && c.rampAxis) {
      let t = 0;
      if (c.rampAxis === 'x') {
        t = (x - c.minX) / Math.max(0.001, c.maxX - c.minX);
      } else {
        t = (z - c.minZ) / Math.max(0.001, c.maxZ - c.minZ);
      }
      t = Math.max(0, Math.min(1, t));
      if (c.rampDir === -1) t = 1 - t;
      const rampY = c.minY + (c.maxY - c.minY) * t;
      if (rampY <= currentY + 0.95 && rampY > highest) {
        highest = rampY;
      }
    } else if (c.maxY <= currentY + 0.65 && c.maxY > highest) {
      highest = c.maxY;
    }
  }
  return highest;
}

/**
 * Push-out circle vs AABB horizontal collision resolver, ignoring floors/ramps beneath step height.
 */
export function resolveHorizontalCollisions(
  pos: Vec3,
  colliders: AABB[],
  radius = PLAYER_RADIUS,
  height = PLAYER_HEIGHT_STAND,
): void {
  const stepHeight = 0.6;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.isRamp) continue;
      if (c.maxY <= pos.y + stepHeight) continue;
      if (c.minY >= pos.y + height) continue;

      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) continue;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // Inside box: push along shallowest axis
        const penLeft = Math.abs(pos.x - c.minX);
        const penRight = Math.abs(c.maxX - pos.x);
        const penBack = Math.abs(pos.z - c.minZ);
        const penFront = Math.abs(c.maxZ - pos.z);
        const m = Math.min(penLeft, penRight, penBack, penFront);
        if (m === penLeft) pos.x = c.minX - radius;
        else if (m === penRight) pos.x = c.maxX + radius;
        else if (m === penBack) pos.z = c.minZ - radius;
        else pos.z = c.maxZ + radius;
      }
    }
  }
}

/**
 * Checks whether line segment (a -> b) intersects a sphere (smoke vision blocker).
 */
export function segmentIntersectsSphere(
  a: Vec3,
  b: Vec3,
  center: Vec3,
  radius: number,
): boolean {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const acx = center.x - a.x;
  const acy = center.y - a.y;
  const acz = center.z - a.z;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq < 1e-6) {
    return acx * acx + acy * acy + acz * acz <= radius * radius;
  }
  const t = Math.max(0, Math.min(1, (acx * abx + acy * aby + acz * abz) / abLenSq));
  const px = a.x + abx * t - center.x;
  const py = a.y + aby * t - center.y;
  const pz = a.z + abz * t - center.z;
  return px * px + py * py + pz * pz <= radius * radius;
}
