import * as THREE from 'three';
import { segmentIntersectsSphere } from './rules';
import type { Vec3 } from './types';

export interface ActiveSmoke {
  group: THREE.Group;
  center: Vec3;
  radius: number;
  maxRadius: number;
  remaining: number;
  duration: number;
}

export interface ActiveFlash {
  mesh: THREE.Mesh;
  center: Vec3;
  vel: THREE.Vector3;
  fuse: number;
  detonated: boolean;
}

export class AbilitySystem {
  public smokes: ActiveSmoke[] = [];
  public flashes: ActiveFlash[] = [];
  private reconRing: THREE.Mesh;
  private reconRingTimer = 0;
  public reconActiveTimer = 0;
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.reconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.4, 32),
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      }),
    );
    this.reconRing.rotation.x = -Math.PI * 0.5;
    this.reconRing.visible = false;
    scene.add(this.reconRing);
  }

  public deploySmoke(origin: Vec3, dir: Vec3, duration = 12, color = 0x3a6f62): void {
    const landing: Vec3 = {
      x: Math.max(-29, Math.min(29, origin.x + dir.x * 11.5)),
      y: Math.max(0.2, origin.y - 0.8),
      z: Math.max(-27, Math.min(27, origin.z + dir.z * 11.5)),
    };
    landing.y = 1.9;

    const group = new THREE.Group();
    group.position.set(landing.x, landing.y, landing.z);

    // Volumetric layered translucent smoke sphere (inspired by emerald emitter props)
    const coreMat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0.9,
    });
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0x6da194,
      roughness: 0.98,
      metalness: 0.0,
      transparent: true,
      opacity: 0.42,
    });

    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 2), coreMat);
    const outer = new THREE.Mesh(new THREE.IcosahedronGeometry(4.1, 1), shellMat);
    group.add(core, outer);

    // Emitter canister on the ground
    const canister = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.48, 8),
      new THREE.MeshStandardMaterial({
        color: 0x222930,
        emissive: 0x22c55e,
        emissiveIntensity: 0.9,
        roughness: 0.35,
        metalness: 0.7,
      }),
    );
    canister.position.y = -1.65;
    group.add(canister);

    group.scale.setScalar(0.15);
    this.scene.add(group);
    this.smokes.push({
      group,
      center: landing,
      radius: 0.6,
      maxRadius: 4.1,
      remaining: duration,
      duration,
    });
  }

  public throwFlash(origin: Vec3, dir: Vec3): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    mesh.position.set(origin.x + dir.x * 0.8, origin.y, origin.z + dir.z * 0.8);
    this.scene.add(mesh);
    this.flashes.push({
      mesh,
      center: { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z },
      vel: new THREE.Vector3(dir.x * 16, Math.max(2.5, dir.y * 12 + 3.2), dir.z * 16),
      fuse: 0.85,
      detonated: false,
    });
  }

  public triggerReconPulse(origin: Vec3, duration = 4): void {
    this.reconActiveTimer = duration;
    this.reconRingTimer = 1.25;
    this.reconRing.position.set(origin.x, origin.y - 1.1, origin.z);
    this.reconRing.scale.setScalar(1);
    this.reconRing.visible = true;
  }

  public isLineBlockedBySmoke(a: Vec3, b: Vec3): boolean {
    for (let i = 0; i < this.smokes.length; i++) {
      const s = this.smokes[i];
      if (segmentIntersectsSphere(a, b, s.center, s.radius * 0.9)) {
        return true;
      }
    }
    return false;
  }

  public update(
    dt: number,
    onFlashDetonate: (pos: Vec3) => void,
  ): void {
    // Update smokes
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.remaining -= dt;
      s.group.rotation.y += dt * 0.25;
      const age = s.duration - s.remaining;
      const scaleTarget =
        age < 0.7
          ? Math.min(1, age / 0.7)
          : s.remaining < 1.2
            ? Math.max(0.05, s.remaining / 1.2)
            : 1.0;
      s.group.scale.setScalar(Math.max(0.05, scaleTarget));
      s.radius = s.maxRadius * scaleTarget;

      if (s.remaining <= 0) {
        this.scene.remove(s.group);
        this.smokes.splice(i, 1);
      }
    }

    // Update flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.fuse -= dt;
      f.vel.y -= 14 * dt;
      f.mesh.position.addScaledVector(f.vel, dt);
      if (f.mesh.position.y < 0.25) {
        f.mesh.position.y = 0.25;
        f.vel.y = Math.abs(f.vel.y) * 0.35;
        f.vel.x *= 0.6;
        f.vel.z *= 0.6;
      }
      f.center.x = f.mesh.position.x;
      f.center.y = f.mesh.position.y;
      f.center.z = f.mesh.position.z;

      if (f.fuse <= 0) {
        this.scene.remove(f.mesh);
        onFlashDetonate(f.center);
        this.flashes.splice(i, 1);
      }
    }

    // Update recon pulse
    if (this.reconActiveTimer > 0) {
      this.reconActiveTimer = Math.max(0, this.reconActiveTimer - dt);
    }
    if (this.reconRingTimer > 0) {
      this.reconRingTimer -= dt;
      const p = 1 - Math.max(0, this.reconRingTimer) / 1.25;
      this.reconRing.scale.setScalar(1 + p * 36);
      (this.reconRing.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.7;
      if (this.reconRingTimer <= 0) {
        this.reconRing.visible = false;
      }
    }
  }

  public clear(): void {
    for (const s of this.smokes) this.scene.remove(s.group);
    this.smokes = [];
    for (const f of this.flashes) this.scene.remove(f.mesh);
    this.flashes = [];
    this.reconActiveTimer = 0;
    this.reconRingTimer = 0;
    this.reconRing.visible = false;
  }
}
