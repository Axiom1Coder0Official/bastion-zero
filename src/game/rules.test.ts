import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDamageWithArmor,
  calculateHeadshotPercentage,
  calculateMoveSpeed,
  calculateZoneDamage,
  computeShotSpreadAndRecoil,
  evaluateMatchWinner,
  evaluateRoundOutcome,
  resolveHorizontalCollisions,
  sampleFloorHeight,
  segmentIntersectsSphere,
} from './rules';
import { WEAPONS } from './types';

test('headshot applies 3.5x multiplier and limb applies 0.8x', () => {
  assert.equal(calculateZoneDamage(34, 'head'), 119);
  assert.equal(calculateZoneDamage(34, 'body'), 34);
  assert.equal(calculateZoneDamage(34, 'limb'), 27);
});

test('armor absorbs 66% of incoming damage before health drops to zero', () => {
  const hit1 = applyDamageWithArmor(100, 50, 34);
  assert.equal(hit1.armor, 28);
  assert.equal(hit1.hp, 88);
  assert.equal(hit1.killed, false);

  const lethal = applyDamageWithArmor(100, 50, 160);
  assert.equal(lethal.killed, true);
  assert.equal(lethal.hp, 0);
});

test('melee weapon grants +20% movement speed bonus', () => {
  const rifle = calculateMoveSpeed({
    weaponMoveMult: WEAPONS[0].moveSpeedMult,
    isSprinting: false,
    isCrouching: false,
    isAds: false,
  });
  const melee = calculateMoveSpeed({
    weaponMoveMult: WEAPONS[2].moveSpeedMult,
    isSprinting: false,
    isCrouching: false,
    isAds: false,
  });
  assert.ok(Math.abs(melee / rifle - 1.2) < 0.001);
});

test('first stationary shot is pinpoint accurate while moving spray blooms', () => {
  const first = computeShotSpreadAndRecoil({
    weapon: WEAPONS[0],
    consecutiveShots: 0,
    isMoving: false,
    isAds: false,
    isCrouching: false,
  });
  const moving = computeShotSpreadAndRecoil({
    weapon: WEAPONS[0],
    consecutiveShots: 6,
    isMoving: true,
    isAds: false,
    isCrouching: false,
  });
  assert.ok(first.spread < 0.002);
  assert.ok(moving.spread > first.spread * 10);
  assert.ok(moving.recoilPitch > 0);
});

test('round outcome and match winner resolve accurately', () => {
  assert.equal(evaluateRoundOutcome({ allyAlive: 3, enemyAlive: 0, roundTimer: 40 }), 'ally');
  assert.equal(evaluateRoundOutcome({ allyAlive: 0, enemyAlive: 2, roundTimer: 40 }), 'enemy');
  assert.equal(evaluateRoundOutcome({ allyAlive: 2, enemyAlive: 2, roundTimer: 40 }), null);
  assert.equal(evaluateRoundOutcome({ allyAlive: 3, enemyAlive: 2, roundTimer: 0 }), 'ally');
  assert.equal(evaluateMatchWinner(5, 3), 'ally');
  assert.equal(evaluateMatchWinner(4, 5), 'enemy');
  assert.equal(evaluateMatchWinner(4, 4), null);
});

test('headshot percentage handles zero hits safely', () => {
  assert.equal(calculateHeadshotPercentage(0, 0), 0);
  assert.equal(calculateHeadshotPercentage(3, 6), 50);
});

test('ramp sampling interpolates elevation smoothly and horizontal collisions push out', () => {
  const colliders = [
    { minX: 0, maxX: 4, minY: 0, maxY: 2, minZ: 0, maxZ: 2, isRamp: true, rampAxis: 'x' as const, rampDir: 1 as const },
    { minX: 10, maxX: 12, minY: 0, maxY: 3, minZ: 10, maxZ: 12 },
  ];
  assert.ok(Math.abs(sampleFloorHeight(2, 1, 1, colliders) - 1.0) < 0.05);
  const pos = { x: 9.8, y: 0, z: 11 };
  resolveHorizontalCollisions(pos, colliders, 0.45, 1.78);
  assert.ok(pos.x <= 9.56);
});

test('smoke sphere intersection detects blocked line of sight', () => {
  assert.equal(
    segmentIntersectsSphere(
      { x: 0, y: 1.5, z: -10 },
      { x: 0, y: 1.5, z: 10 },
      { x: 0, y: 1.5, z: 0 },
      4.5,
    ),
    true,
  );
  assert.equal(
    segmentIntersectsSphere(
      { x: 10, y: 1.5, z: -10 },
      { x: 10, y: 1.5, z: 10 },
      { x: 0, y: 1.5, z: 0 },
      4.5,
    ),
    false,
  );
});
