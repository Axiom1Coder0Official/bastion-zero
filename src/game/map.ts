import * as THREE from 'three';
import type { AABB, Vec3 } from './types';
import type { MaterialLibrary } from './textures';

export interface MapWaypoint {
  id: string;
  pos: Vec3;
  neighbors: string[];
  lane: 'a' | 'mid' | 'b' | 'spawn';
  isCover?: boolean;
}

export interface TacticalMap {
  group: THREE.Group;
  colliders: AABB[];
  bulletMeshes: THREE.Object3D[];
  allySpawns: Vec3[];
  enemySpawns: Vec3[];
  waypoints: MapWaypoint[];
  palmCrowns: THREE.Object3D[];
  seaMesh: THREE.Mesh;
  arenaBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export function buildCoastalFortressMap(mats: MaterialLibrary): TacticalMap {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const bulletMeshes: THREE.Object3D[] = [];
  const palmCrowns: THREE.Object3D[] = [];

  const arenaBounds = { minX: -32, maxX: 32, minZ: -30, maxZ: 30 };

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number, // bottom center Y
    z: number,
    mat: THREE.Material,
    opts?: { collide?: boolean; castShadow?: boolean; receiveShadow?: boolean },
  ): THREE.Mesh => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + h * 0.5, z);
    mesh.castShadow = opts?.castShadow ?? true;
    mesh.receiveShadow = opts?.receiveShadow ?? true;
    group.add(mesh);

    if (opts?.collide !== false) {
      colliders.push({
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minY: y,
        maxY: y + h,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
      });
      bulletMeshes.push(mesh);
    }
    return mesh;
  };

  // Builds a walkable ramp from minY to maxY along axis x or z
  const addRamp = (
    w: number,
    d: number,
    x: number,
    z: number,
    minY: number,
    maxY: number,
    axis: 'x' | 'z',
    dir: 1 | -1,
    mat: THREE.Material,
  ) => {
    const h = maxY - minY;
    const len = axis === 'x' ? w : d;
    const slopeLen = Math.hypot(len, h);
    const angle = Math.atan2(h, len) * (axis === 'x' ? dir : -dir);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(axis === 'x' ? slopeLen : w, 0.25, axis === 'z' ? slopeLen : d),
      mat,
    );
    mesh.position.set(x, minY + h * 0.5 - 0.1, z);
    if (axis === 'x') mesh.rotation.z = angle;
    else mesh.rotation.x = angle;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
    bulletMeshes.push(mesh);

    colliders.push({
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minY,
      maxY,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      isRamp: true,
      rampAxis: axis,
      rampDir: dir,
    });
  };

  // Composite crate with top trim
  const addCrate = (x: number, y: number, z: number, s = 1.6, tall = false) => {
    const h = tall ? s * 1.45 : s;
    const main = addBox(s, h, s, x, y, z, mats.crateWood);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(s + 0.08, 0.08, s + 0.08), mats.bronzeMetal);
    cap.position.set(x, y + h - 0.04, z);
    group.add(cap);
    return main;
  };

  // Composite bronze coastal lantern attached to pillar/wall
  const addLantern = (x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 6), mats.bronzeMetal);
    cap.position.y = 0.28;
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.36, 6), mats.lanternGlow);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.1, 6), mats.bronzeMetal);
    base.position.y = -0.2;
    g.add(cap, glass, base);
    group.add(g);
  };

  // Composite palm tree (trunk + curved fronds)
  const addPalmTree = (x: number, y: number, z: number, height = 7.5, lean = 0.12) => {
    const tree = new THREE.Group();
    tree.position.set(x, y, z);

    const segs = 5;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < segs; i++) {
      const sh = height / segs;
      const rTop = 0.24 - i * 0.025;
      const rBot = 0.28 - i * 0.025;
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, sh + 0.1, 7),
        mats.palmTrunk,
      );
      seg.position.set(cx + lean * sh * 0.5, cy + sh * 0.5, 0);
      seg.rotation.z = -lean;
      seg.castShadow = true;
      tree.add(seg);
      cx += lean * sh;
      cy += sh * 0.96;
    }

    const crown = new THREE.Group();
    crown.position.set(cx, cy, 0);
    for (let f = 0; f < 7; f++) {
      const frondGroup = new THREE.Group();
      frondGroup.rotation.y = (f / 7) * Math.PI * 2 + (x * 0.3);
      frondGroup.rotation.z = -0.45 - (f % 2) * 0.22;
      const leaf = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85, 4, 1), mats.palmLeaf);
      leaf.position.set(1.6, 0, 0);
      leaf.rotation.x = Math.PI * 0.5;
      // Curve frond downward along length
      const pos = leaf.geometry.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const lx = pos.getX(v);
        const drop = ((lx + 1.7) / 3.4) ** 2 * -0.9;
        pos.setZ(v, drop);
      }
      leaf.geometry.computeVertexNormals();
      frondGroup.add(leaf);
      crown.add(frondGroup);
    }
    tree.add(crown);
    palmCrowns.push(crown);
    group.add(tree);
  };

  // ========== NATURAL COASTAL SURROUNDINGS ==========
  // Vast turquoise ocean beyond playable arena
  const seaMesh = new THREE.Mesh(new THREE.PlaneGeometry(320, 320, 1, 1), mats.seaWater);
  seaMesh.rotation.x = -Math.PI * 0.5;
  seaMesh.position.y = -2.1;
  seaMesh.receiveShadow = true;
  group.add(seaMesh);

  // Extended sandy island base beneath the fortress
  const islandBase = new THREE.Mesh(
    new THREE.BoxGeometry(82, 2.2, 78),
    mats.sandFloor,
  );
  islandBase.position.set(0, -1.1, 0);
  islandBase.receiveShadow = true;
  group.add(islandBase);

  // Cobblestone center plaza trim (proportional square cobble repeat, offset +0.02 to prevent Z-fighting)
  const midPlaza = new THREE.Mesh(new THREE.BoxGeometry(14, 0.06, 56), mats.cobblePlaza);
  midPlaza.position.set(0, 0.01, 0);
  midPlaza.receiveShadow = true;
  group.add(midPlaza);

  // ========== PERIMETER FORTRESS WALLS & CLIFFS ==========
  // South back wall (behind ally spawn) with parapet crenellations
  addBox(68, 5.2, 2.4, 0, 0, 31.2, mats.fortressStone);
  for (let x = -28; x <= 28; x += 6) {
    addBox(2.2, 1.1, 2.6, x, 5.2, 31.2, mats.fortressStoneDark, { collide: false });
  }
  // North sea wall (low parapet so ocean & shipwreck show beautifully!)
  addBox(68, 2.6, 2.2, 0, 0, -31.1, mats.fortressStone);
  // Higher end towers on North corners
  addBox(8, 8.5, 8, -31, 0, -29, mats.fortressStoneDark);
  addBox(8, 7.2, 8, 31, 0, -29, mats.terracottaWall);
  // West fortress wall
  addBox(2.4, 6.2, 64, -33.2, 0, 0, mats.fortressStone);
  // East harbor wall
  addBox(2.4, 5.6, 64, 33.2, 0, 0, mats.terracottaWall);

  // ========== ICONIC MID LANDMARK: STONE ARCHED BRIDGE ==========
  // Wide twin piers framing a dramatic clear sightline down Mid from spawn!
  addBox(5.5, 6.8, 4.2, -7.8, 0, -4.5, mats.fortressStone);
  addBox(5.5, 6.8, 4.2, 7.8, 0, -4.5, mats.fortressStone);
  // Overhead stone lintel arch connecting Mid
  addBox(21.2, 1.8, 4.4, 0, 5.2, -4.5, mats.fortressStoneDark);
  // Decorative arch corbels & warm terracotta roof cornice
  addBox(1.8, 1.6, 4.1, -4.4, 3.8, -4.5, mats.fortressStone, { collide: false });
  addBox(1.8, 1.6, 4.1, 4.4, 3.8, -4.5, mats.fortressStone, { collide: false });
  addBox(22.0, 0.55, 5.2, 0, 7.0, -4.5, mats.terracottaWall, { collide: false });
  // Twin tactical coastal banners hanging on Mid Arch piers
  const bannerMatA = new THREE.MeshStandardMaterial({ color: 0x1d7a64, roughness: 0.78, side: THREE.DoubleSide });
  const bannerL = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.4), bannerMatA);
  bannerL.position.set(-7.8, 4.0, -2.32);
  const bannerR = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.4), bannerMatA);
  bannerR.position.set(7.8, 4.0, -2.32);
  group.add(bannerL, bannerR);
  // Lanterns flanking Mid Archway
  addLantern(-4.8, 3.1, -2.1);
  addLantern(4.8, 3.1, -2.1);
  addLantern(-4.8, 3.1, -6.9);
  addLantern(4.8, 3.1, -6.9);

  // Mid courtyard low tactical cover (keeps center sightline open & clean!)
  addCrate(-2.4, 0, 6.5, 1.45, false);
  addCrate(2.5, 0, -12.5, 1.55, false);
  // Central low stone planter divider
  addBox(2.2, 1.15, 2.2, 0, 0, -4.5, mats.fortressStoneDark);
  addCrate(0, 1.15, -4.5, 1.15, false);

  // ========== LANE SEPARATORS (Mid <-> A and Mid <-> B with wide doorways) ==========
  // West divider (separates Mid from Site A with generous South, Mid, and North openings)
  addBox(2.2, 4.4, 10.5, -11.5, 0, 14.5, mats.fortressStone);
  addBox(2.2, 4.4, 10.0, -11.5, 0, -16.5, mats.fortressStone);

  // East divider (separates Mid from Site B with wide connectors)
  addBox(2.2, 4.6, 10.5, 11.5, 0, 14.5, mats.terracottaWall);
  addBox(2.2, 4.6, 10.0, 11.5, 0, -16.5, mats.terracottaWall);

  // ========== SITE A: ELEVATED STONE FORTRESS BASTION (WEST) ==========
  // Raised stone platform
  addBox(16, 1.4, 16, -23, 0, -2, mats.cobbleFloor);
  // Ramps up to Site A (South, East, North)
  addRamp(5.2, 4.5, -23, 8.2, 0, 1.4, 'z', -1, mats.fortressStone);
  addRamp(4.2, 5.2, -13.0, -2, 0, 1.4, 'x', -1, mats.fortressStone);
  addRamp(5.2, 4.5, -23, -12.2, 0, 1.4, 'z', 1, mats.fortressStone);
  // Cover crates & pillar on Site A
  addCrate(-24.5, 1.4, -3.5, 1.65, true);
  addCrate(-22.8, 1.4, -4.8, 1.4, false);
  addCrate(-19.5, 1.4, 2.2, 1.45, false);
  addBox(2.2, 3.8, 2.2, -28, 1.4, -7.5, mats.fortressStoneDark);
  addLantern(-26.8, 3.4, -6.3);
  // Site A floor marker decal
  const siteADecal = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), mats.siteAMarker);
  siteADecal.rotation.x = -Math.PI * 0.5;
  siteADecal.position.set(-22.5, 1.43, -1.5);
  group.add(siteADecal);

  // ========== SITE B: HARBOR DOCKS & ELEVATED SNIPER PERCH (EAST) ==========
  // Site B marker decal on sandy dock ground
  const siteBDecal = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), mats.siteBMarker);
  siteBDecal.rotation.x = -Math.PI * 0.5;
  siteBDecal.position.set(22.5, 0.04, -2.5);
  group.add(siteBDecal);

  // Weathered harbor warehouse shutters along the east wall
  const shutter1 = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.8), mats.harborShutter);
  shutter1.rotation.y = -Math.PI * 0.5;
  shutter1.position.set(31.95, 1.9, -2.5);
  group.add(shutter1);
  const shutter2 = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.8), mats.harborShutter);
  shutter2.rotation.y = -Math.PI * 0.5;
  shutter2.position.set(31.95, 1.9, 6.2);
  group.add(shutter2);

  // Harbor shipping crates for Site B firefights
  addCrate(21.2, 0, -6.0, 1.75, true);
  addCrate(23.1, 0, -6.2, 1.45, false);
  addCrate(18.5, 0, 2.6, 1.55, false);
  addCrate(25.8, 0, 1.2, 1.65, false);

  // Elevated Sniper Perch overlooking Site B & Mid
  addBox(9.5, 2.8, 6.0, 26.5, 0, 16.5, mats.fortressStoneDark);
  // Half-height railing on Sniper Perch for tactical head-glitch cover
  addBox(9.5, 1.05, 0.45, 26.5, 2.8, 13.7, mats.bronzeMetal);
  // Stepped solid foundation under sniper ramp so it sits flush with zero floating gap
  addBox(2.2, 1.35, 4.2, 20.7, 0, 16.5, mats.fortressStone, { collide: false });
  addBox(2.0, 0.65, 4.2, 18.6, 0, 16.5, mats.fortressStone, { collide: false });
  addRamp(6.0, 4.2, 18.8, 16.5, 0, 2.8, 'x', 1, mats.crateWood);
  addLantern(22.5, 4.0, 13.9);

  // Tall Coastal Bastion Watchtower landmark rising behind Site A
  addBox(6.8, 11.5, 6.8, -32.2, 0, -10.5, mats.fortressStoneDark);
  addBox(7.4, 1.1, 7.4, -32.2, 11.5, -10.5, mats.terracottaWall, { collide: false });
  addLantern(-28.7, 7.2, -10.5);

  // North harbor cover crates
  addCrate(-14.5, 0, -24.0, 1.6, false);
  addCrate(14.5, 0, -24.0, 1.6, false);
  addCrate(-6.5, 0, 18.5, 1.45, false);
  addCrate(6.5, 0, 18.5, 1.45, false);

  // ========== DISTANT LANDMARKS (SHIPWRECK + CLIFFS + PALMS) ==========
  // Iconic tilted cargo shipwreck grounded in the north turquoise sea (matching user's map image!)
  const ship = new THREE.Group();
  ship.position.set(16, -0.8, -64);
  ship.rotation.set(0.08, -0.45, -0.14);
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(36, 7.5, 11.5),
    new THREE.MeshStandardMaterial({ color: 0x5c6873, roughness: 0.78, metalness: 0.35 }),
  );
  hull.position.y = 2;
  const rustStripe = new THREE.Mesh(
    new THREE.BoxGeometry(36.2, 1.8, 11.7),
    new THREE.MeshStandardMaterial({ color: 0x8f4e3d, roughness: 0.85, metalness: 0.15 }),
  );
  rustStripe.position.y = -0.3;
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 9.5, 9.5),
    new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.72, metalness: 0.25 }),
  );
  bridge.position.set(-9, 9.5, 0);
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.4, 8, 6),
    mats.bronzeMetal,
  );
  mast.position.set(-9, 17, 0);
  ship.add(hull, rustStripe, bridge, mast);
  group.add(ship);

  // Distant coastal rock cliffs (InstancedMesh-style varied outcrops around perimeter)
  const cliffPositions: [number, number, number, number, number][] = [
    [-46, -2, -26, 14, 15],
    [-49, -2, 4, 16, 12],
    [-44, -2, 34, 12, 10],
    [48, -2, -16, 15, 16],
    [46, -2, 22, 13, 12],
    [-26, -2, -52, 16, 9],
    [-48, -2, -50, 20, 14],
    [44, -2, -48, 18, 12],
  ];
  for (const [cx, cy, cz, r, h] of cliffPositions) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.65, 0), mats.cliffRock);
    rock.scale.set(1.2, h / r, 1.0);
    rock.position.set(cx, cy + h * 0.35, cz);
    rock.rotation.y = cx * 0.13;
    group.add(rock);
  }

  // Coastal palms outside and framing the arena
  addPalmTree(-37, -0.5, 14, 8.2, 0.14);
  addPalmTree(-36, -0.5, -14, 9.0, -0.12);
  addPalmTree(37, -0.5, -10, 8.6, 0.11);
  addPalmTree(38, -0.5, 18, 7.8, -0.14);
  addPalmTree(-18, -0.5, -38, 8.4, 0.08);
  addPalmTree(18, -0.5, -38, 7.5, -0.11);
  addPalmTree(-28, 0, 26, 6.8, 0.09);
  addPalmTree(28, 0, 26, 6.6, -0.1);

  // ========== SPAWN POINTS ==========
  const allySpawns: Vec3[] = [
    { x: 0, y: 0, z: 22.0 }, // Player spawns cleanly ahead facing North down Mid Arch
    { x: -13.5, y: 0, z: 23.0 },
    { x: -17.5, y: 0, z: 21.5 },
    { x: 13.5, y: 0, z: 23.0 },
    { x: 17.5, y: 0, z: 21.5 },
  ];
  const enemySpawns: Vec3[] = [
    { x: 0, y: 0, z: -24.5 },
    { x: -4.5, y: 0, z: -25.0 },
    { x: 4.5, y: 0, z: -25.0 },
    { x: -8.8, y: 0, z: -23.5 },
    { x: 8.8, y: 0, z: -23.5 },
  ];

  // ========== TACTICAL 3-LANE WAYPOINT GRAPH FOR AI ==========
  const waypoints: MapWaypoint[] = [
    { id: 'ally_base', pos: { x: 0, y: 0, z: 24 }, neighbors: ['mid_s', 'a_s', 'b_s'], lane: 'spawn' },
    { id: 'enemy_base', pos: { x: 0, y: 0, z: -24 }, neighbors: ['mid_n', 'a_n', 'b_n'], lane: 'spawn' },
    // Mid Lane
    { id: 'mid_s', pos: { x: 0, y: 0, z: 12 }, neighbors: ['ally_base', 'mid_arch_l', 'mid_arch_r', 'a_s', 'b_s'], lane: 'mid' },
    { id: 'mid_arch_l', pos: { x: -3.4, y: 0, z: 0 }, neighbors: ['mid_s', 'mid_n', 'a_mid'], lane: 'mid', isCover: true },
    { id: 'mid_arch_r', pos: { x: 3.4, y: 0, z: 0 }, neighbors: ['mid_s', 'mid_n', 'b_mid'], lane: 'mid', isCover: true },
    { id: 'mid_n', pos: { x: 0, y: 0, z: -13 }, neighbors: ['enemy_base', 'mid_arch_l', 'mid_arch_r', 'a_n', 'b_n'], lane: 'mid' },
    // Lane A (Fortress Bastion)
    { id: 'a_s', pos: { x: -20, y: 0, z: 14 }, neighbors: ['ally_base', 'mid_s', 'a_site'], lane: 'a', isCover: true },
    { id: 'a_mid', pos: { x: -12, y: 0, z: -2 }, neighbors: ['mid_arch_l', 'a_site'], lane: 'a' },
    { id: 'a_site', pos: { x: -22, y: 1.4, z: -2 }, neighbors: ['a_s', 'a_mid', 'a_n'], lane: 'a', isCover: true },
    { id: 'a_n', pos: { x: -20, y: 0, z: -18 }, neighbors: ['enemy_base', 'mid_n', 'a_site'], lane: 'a', isCover: true },
    // Lane B (Harbor Docks)
    { id: 'b_s', pos: { x: 20, y: 0, z: 14 }, neighbors: ['ally_base', 'mid_s', 'b_site', 'b_perch'], lane: 'b', isCover: true },
    { id: 'b_perch', pos: { x: 26, y: 2.8, z: 16 }, neighbors: ['b_s'], lane: 'b', isCover: true },
    { id: 'b_mid', pos: { x: 12, y: 0, z: -2 }, neighbors: ['mid_arch_r', 'b_site'], lane: 'b' },
    { id: 'b_site', pos: { x: 22, y: 0, z: -2 }, neighbors: ['b_s', 'b_mid', 'b_n'], lane: 'b', isCover: true },
    { id: 'b_n', pos: { x: 20, y: 0, z: -18 }, neighbors: ['enemy_base', 'mid_n', 'b_site'], lane: 'b', isCover: true },
  ];

  return {
    group,
    colliders,
    bulletMeshes,
    allySpawns,
    enemySpawns,
    waypoints,
    palmCrowns,
    seaMesh,
    arenaBounds,
  };
}
