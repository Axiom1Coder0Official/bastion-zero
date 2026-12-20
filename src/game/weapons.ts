import * as THREE from 'three';
import { WEAPONS, type WeaponSlot } from './types';
import type { ViewmodelRig } from './models';

interface TracerItem {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface SparkItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface ShellItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

const _tmpDir = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export class WeaponEffectsPool {
  private tracers: TracerItem[] = [];
  private sparks: SparkItem[] = [];
  private shells: ShellItem[] = [];
  private group = new THREE.Group();

  constructor(scene: THREE.Scene) {
    scene.add(this.group);

    // Pre-allocate pooled bullet tracers
    const tracerGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 4);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(
        tracerGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffdf99,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        }),
      );
      m.visible = false;
      this.group.add(m);
      this.tracers.push({ mesh: m, life: 0, maxLife: 0.09 });
    }

    // Pre-allocate pooled impact sparks
    const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color: 0xffca66 }),
      );
      m.visible = false;
      this.group.add(m);
      this.sparks.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }

    // Pre-allocate pooled ejected shell casings
    const shellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.055, 5);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xd4a44d,
      metalness: 0.85,
      roughness: 0.3,
    });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(shellGeo, shellMat);
      m.visible = false;
      this.group.add(m);
      this.shells.push({
        mesh: m,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        life: 0,
      });
    }
  }

  public spawnTracer(from: THREE.Vector3, to: THREE.Vector3, isEnemy = false): void {
    const slot = this.tracers.find((t) => t.life <= 0) || this.tracers[0];
    _tmpDir.subVectors(to, from);
    const len = _tmpDir.length();
    if (len < 0.05) return;
    _tmpDir.normalize();
    _tmpMid.addVectors(from, to).multiplyScalar(0.5);
    slot.mesh.position.copy(_tmpMid);
    slot.mesh.scale.set(1, len, 1);
    slot.mesh.quaternion.setFromUnitVectors(_up, _tmpDir);
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(
      isEnemy ? 0xff7066 : 0x80ffd1,
    );
    slot.mesh.visible = true;
    slot.life = 0.085;
    slot.maxLife = 0.085;
  }

  public spawnSparks(pos: THREE.Vector3, normal: THREE.Vector3, count = 5, color = 0xffca66): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const s = this.sparks[i];
      if (s.life > 0) continue;
      s.mesh.position.copy(pos);
      s.vel.set(
        normal.x * (2.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 3,
        normal.y * (2 + Math.random() * 2.5) + 1.5,
        normal.z * (2.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 3,
      );
      (s.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      s.mesh.visible = true;
      s.life = 0.24 + Math.random() * 0.14;
      spawned++;
    }
  }

  public spawnShell(origin: THREE.Vector3, rightDir: THREE.Vector3): void {
    const s = this.shells.find((sh) => sh.life <= 0) || this.shells[0];
    s.mesh.position.copy(origin);
    s.vel.set(
      rightDir.x * (2.2 + Math.random() * 1.1),
      1.6 + Math.random() * 0.9,
      rightDir.z * (2.2 + Math.random() * 1.1),
    );
    s.rotVel.set(Math.random() * 18, Math.random() * 18, Math.random() * 18);
    s.mesh.visible = true;
    s.life = 0.65;
  }

  public update(dt: number): void {
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.mesh.visible = false;
      } else {
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = (t.life / t.maxLife) * 0.85;
      }
    }

    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
      } else {
        s.vel.y -= 14 * dt;
        s.mesh.position.addScaledVector(s.vel, dt);
        s.mesh.scale.setScalar(Math.max(0.2, s.life * 2.8));
      }
    }

    for (let i = 0; i < this.shells.length; i++) {
      const sh = this.shells[i];
      if (sh.life <= 0) continue;
      sh.life -= dt;
      if (sh.life <= 0) {
        sh.mesh.visible = false;
      } else {
        sh.vel.y -= 12 * dt;
        sh.mesh.position.addScaledVector(sh.vel, dt);
        sh.mesh.rotation.x += sh.rotVel.x * dt;
        sh.mesh.rotation.y += sh.rotVel.y * dt;
      }
    }
  }

  public clear(): void {
    for (const t of this.tracers) {
      t.life = 0;
      t.mesh.visible = false;
    }
    for (const s of this.sparks) {
      s.life = 0;
      s.mesh.visible = false;
    }
    for (const sh of this.shells) {
      sh.life = 0;
      sh.mesh.visible = false;
    }
  }
}

export class PlayerWeaponState {
  public slot: WeaponSlot = 0;
  public ammo: Record<WeaponSlot, number> = {
    0: WEAPONS[0].magSize,
    1: WEAPONS[1].magSize,
    2: 1,
  };
  public reserve: Record<WeaponSlot, number> = {
    0: WEAPONS[0].reserveAmmo,
    1: WEAPONS[1].reserveAmmo,
    2: 0,
  };
  public fireCooldown = 0;
  public isReloading = false;
  public reloadTimer = 0;
  public consecutiveShots = 0;
  public recoilResetTimer = 0;
  public kickOffset = 0;
  public muzzleFlashTimer = 0;
  public meleeSwingTimer = 0;
  public equipAnim = 0;
  public walkBobPhase = 0;
  private reloadStage = 0;

  public resetAll(): void {
    this.slot = 0;
    this.ammo = { 0: WEAPONS[0].magSize, 1: WEAPONS[1].magSize, 2: 1 };
    this.reserve = { 0: WEAPONS[0].reserveAmmo, 1: WEAPONS[1].reserveAmmo, 2: 0 };
    this.fireCooldown = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.consecutiveShots = 0;
    this.recoilResetTimer = 0;
    this.kickOffset = 0;
    this.muzzleFlashTimer = 0;
    this.meleeSwingTimer = 0;
    this.equipAnim = 0.25;
  }

  public switchSlot(next: WeaponSlot): boolean {
    if (this.slot === next) return false;
    this.slot = next;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.consecutiveShots = 0;
    this.equipAnim = 0.28;
    return true;
  }

  public startReload(): boolean {
    const def = WEAPONS[this.slot];
    if (def.kind === 'melee' || this.isReloading) return false;
    if (this.ammo[this.slot] >= def.magSize || this.reserve[this.slot] <= 0) return false;
    this.isReloading = true;
    this.reloadTimer = def.reloadTime;
    this.reloadStage = 0;
    return true;
  }

  public update(
    dt: number,
    rig: ViewmodelRig,
    isMoving: boolean,
    isSprinting: boolean,
    isAds: boolean,
    onReloadStage: (stage: 'out' | 'in' | 'rack') => void,
  ): void {
    const def = WEAPONS[this.slot];
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.recoilResetTimer > 0) {
      this.recoilResetTimer -= dt;
    } else {
      this.consecutiveShots = Math.max(0, this.consecutiveShots - dt * 10);
    }

    if (this.isReloading) {
      this.reloadTimer -= dt;
      const progress = 1 - Math.max(0, this.reloadTimer) / def.reloadTime;
      if (this.reloadStage === 0 && progress >= 0.15) {
        this.reloadStage = 1;
        onReloadStage('out');
      } else if (this.reloadStage === 1 && progress >= 0.58) {
        this.reloadStage = 2;
        onReloadStage('in');
      } else if (this.reloadStage === 2 && progress >= 0.88) {
        this.reloadStage = 3;
        onReloadStage('rack');
      }
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const needed = def.magSize - this.ammo[this.slot];
        const take = Math.min(needed, this.reserve[this.slot]);
        this.ammo[this.slot] += take;
        this.reserve[this.slot] -= take;
      }
    }

    this.kickOffset = THREE.MathUtils.damp(this.kickOffset, 0, 14, dt);
    this.equipAnim = Math.max(0, this.equipAnim - dt);
    if (this.meleeSwingTimer > 0) this.meleeSwingTimer -= dt;

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      rig.muzzleFlash.visible = true;
      rig.muzzleFlash.rotation.z += dt * 40;
      rig.muzzleLight.intensity = 4.5;
    } else {
      rig.muzzleFlash.visible = false;
      rig.muzzleLight.intensity = 0;
    }

    // Toggle visible viewmodel
    rig.rifle.visible = this.slot === 0;
    rig.pistol.visible = this.slot === 1;
    rig.melee.visible = this.slot === 2;

    if (isMoving) {
      this.walkBobPhase += dt * (isSprinting ? 12.5 : 8.2);
    } else {
      this.walkBobPhase += dt * 1.8;
    }

    const bobAmp = isAds ? 0.004 : isMoving ? (isSprinting ? 0.022 : 0.012) : 0.004;
    const bobX = Math.cos(this.walkBobPhase) * bobAmp;
    const bobY = Math.sin(this.walkBobPhase * 2) * bobAmp * 0.7;

    const reloadDrop = this.isReloading
      ? Math.sin((1 - this.reloadTimer / Math.max(0.01, def.reloadTime)) * Math.PI) * 0.18
      : 0;
    const equipDrop = this.equipAnim * 0.65;

    if (this.slot === 0) {
      const targetX = isAds ? 0.0 : 0.28;
      const targetY = isAds ? -0.175 : -0.26;
      const targetZ = isAds ? -0.34 : -0.42;
      rig.rifle.position.x = THREE.MathUtils.damp(rig.rifle.position.x, targetX + bobX, 16, dt);
      rig.rifle.position.y = THREE.MathUtils.damp(
        rig.rifle.position.y,
        targetY + bobY - reloadDrop - equipDrop,
        16,
        dt,
      );
      rig.rifle.position.z = THREE.MathUtils.damp(
        rig.rifle.position.z,
        targetZ + this.kickOffset * 0.11,
        22,
        dt,
      );
      rig.rifle.rotation.x = THREE.MathUtils.damp(
        rig.rifle.rotation.x,
        this.kickOffset * 0.22 - reloadDrop * 1.4,
        18,
        dt,
      );
      rig.rifle.rotation.z = THREE.MathUtils.damp(
        rig.rifle.rotation.z,
        isSprinting && !isAds ? 0.18 : 0,
        12,
        dt,
      );
    } else if (this.slot === 1) {
      const targetX = isAds ? 0.0 : 0.24;
      const targetY = isAds ? -0.14 : -0.24;
      rig.pistol.position.x = THREE.MathUtils.damp(rig.pistol.position.x, targetX + bobX, 16, dt);
      rig.pistol.position.y = THREE.MathUtils.damp(
        rig.pistol.position.y,
        targetY + bobY - reloadDrop - equipDrop,
        16,
        dt,
      );
      rig.pistol.position.z = THREE.MathUtils.damp(
        rig.pistol.position.z,
        -0.36 + this.kickOffset * 0.09,
        22,
        dt,
      );
      rig.pistol.rotation.x = THREE.MathUtils.damp(
        rig.pistol.rotation.x,
        this.kickOffset * 0.34 - reloadDrop * 1.2,
        18,
        dt,
      );
      rig.pistolSlide.position.z = -0.04 + this.kickOffset * 0.07;
    } else {
      const swing = this.meleeSwingTimer > 0 ? Math.sin((this.meleeSwingTimer / 0.28) * Math.PI) : 0;
      rig.melee.position.set(
        0.18 + bobX - swing * 0.34,
        -0.1 + bobY - equipDrop + swing * 0.09,
        -0.34 - swing * 0.14,
      );
      rig.melee.rotation.set(0.12 + swing * 0.65, -0.25 + swing * 1.15, 0.12 - swing * 0.9);
    }
  }
}
