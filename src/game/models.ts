import * as THREE from 'three';
import { AGENTS, type AgentId, type Team } from './types';

export interface AgentRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  gunMuzzle: THREE.Object3D;
  headHitbox: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  limbHitboxes: THREE.Mesh[];
  reconHalo: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  shadowDisc: THREE.Mesh;
}

export function createAgentModel(
  agentId: AgentId,
  team: Team,
  combatantId: string,
  shadowMat: THREE.MeshBasicMaterial,
): AgentRig {
  const def = AGENTS[agentId];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const teamColor = team === 'ally' ? 0x35d49a : 0xff4e50;
  const flashMaterials: THREE.MeshStandardMaterial[] = [];

  const mkMat = (color: number, roughness: number, metalness: number, emissive = 0, emissiveIntensity = 0) => {
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity,
    });
    flashMaterials.push(m);
    return m;
  };

  const primaryMat = mkMat(def.colors.primary, 0.72, 0.14);
  const secondaryMat = mkMat(def.colors.secondary, 0.52, 0.32);
  const armorMat = mkMat(0x2a313a, 0.38, 0.62);
  const skinMat = mkMat(def.colors.skin, 0.78, 0.05);
  const visorMat = mkMat(def.colors.visor, 0.18, 0.4, def.colors.visor, 0.45);
  const teamTrimMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    emissive: teamColor,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.3,
  });

  // Ground contact shadow disc (prevents floating!)
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), shadowMat);
  shadowDisc.rotation.x = -Math.PI * 0.5;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  // Waist / pelvis & tactical belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.28), secondaryMat);
  pelvis.position.y = 0.88;
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.31), armorMat);
  belt.position.y = 0.96;
  bodyGroup.add(belt);
  // Ammo pouches
  for (const sx of [-0.18, 0.18]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.1), primaryMat);
    pouch.position.set(sx, 0.94, 0.16);
    bodyGroup.add(pouch);
  }

  // Articulated legs
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0.84, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.18), secondaryMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), armorMat);
    knee.position.set(0, -0.39, 0.04);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.16), primaryMat);
    shin.position.y = -0.56;
    shin.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.28), armorMat);
    boot.position.set(0, -0.77, 0.05);
    leg.add(thigh, knee, shin, boot);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // Armored torso & chest rig
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.28), primaryMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.08), armorMat);
  chestPlate.position.set(0, 1.3, 0.15);
  bodyGroup.add(chestPlate);

  // Glowing team identification trim across chest & back
  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.02), teamTrimMat);
  trimFront.position.set(0, 1.39, 0.195);
  const trimBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.02), teamTrimMat);
  trimBack.position.set(0, 1.39, -0.15);
  bodyGroup.add(trimFront, trimBack);

  // Shoulder pauldrons
  for (const side of [-1, 1] as const) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.26), armorMat);
    pauldron.position.set(side * 0.31, 1.44, 0);
    pauldron.rotation.z = side * -0.18;
    const pTrim = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.035, 0.27), teamTrimMat);
    pTrim.position.set(side * 0.31, 1.49, 0);
    pTrim.rotation.z = side * -0.18;
    bodyGroup.add(pauldron, pTrim);
  }

  // Unique Cape/Coat for Vex
  if (def.headStyle === 'hood') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.04), primaryMat);
    cape.position.set(0, 1.12, -0.17);
    cape.rotation.x = 0.12;
    bodyGroup.add(cape);
  }

  // Articulated arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.4, 0);
  const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.36, 0.14), primaryMat);
  lUpper.position.y = -0.18;
  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.13), armorMat);
  lGlove.position.set(0, -0.4, 0.04);
  leftArm.add(lUpper, lGlove);
  leftArm.rotation.x = -0.85;
  leftArm.rotation.z = 0.22;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.4, 0);
  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.36, 0.14), primaryMat);
  rUpper.position.y = -0.18;
  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.13), armorMat);
  rGlove.position.set(0, -0.4, 0.04);
  rightArm.add(rUpper, rGlove);
  rightArm.rotation.x = -1.25;

  // Third-person ornate tactical rifle in right hand
  const tpRifle = new THREE.Group();
  tpRifle.position.set(-0.04, -0.42, 0.26);
  tpRifle.rotation.x = 1.25;
  const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.56), mkMat(0x161a1f, 0.35, 0.8));
  const rTrim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.44), mkMat(0xadb5bd, 0.22, 0.9));
  rTrim.position.y = 0.06;
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.36, 6), armorMat);
  rBarrel.rotation.x = Math.PI * 0.5;
  rBarrel.position.set(0, 0.02, 0.42);
  const rCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.032, 0),
    new THREE.MeshBasicMaterial({ color: 0x35d49a }),
  );
  rCore.position.set(0, 0.02, 0.12);
  const gunMuzzle = new THREE.Object3D();
  gunMuzzle.position.set(0, 0.02, 0.6);
  tpRifle.add(rBody, rTrim, rBarrel, rCore, gunMuzzle);
  rightArm.add(tpRifle);
  bodyGroup.add(rightArm);

  // Head assembly matched to user's attached character art!
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);
  bodyGroup.add(headGroup);

  const neckGaiter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 8), secondaryMat);
  neckGaiter.position.y = 0.03;
  headGroup.add(neckGaiter);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.25, 0.25), skinMat);
  skull.position.y = 0.19;
  skull.castShadow = true;
  headGroup.add(skull);

  if (def.headStyle === 'hood') {
    // Vex: Angular hood + chevron visor mask
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.31, 0.33), primaryMat);
    hood.position.set(0, 0.22, -0.03);
    const hoodTop = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.16, 4), primaryMat);
    hoodTop.position.set(0, 0.41, -0.04);
    hoodTop.rotation.y = Math.PI * 0.25;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.055, 0.04), visorMat);
    visor.position.set(0, 0.21, 0.13);
    headGroup.add(hood, hoodTop, visor);
  } else if (def.headStyle === 'fox') {
    // Kitsune: White hair + twin fox ears + neck mask + violet eyes
    const hairMat = mkMat(0xeef0f5, 0.72, 0.05);
    const hairCap = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.2, 0.29), hairMat);
    hairCap.position.set(0, 0.26, -0.02);
    const earGeo = new THREE.ConeGeometry(0.065, 0.18, 4);
    const earL = new THREE.Mesh(earGeo, hairMat);
    earL.position.set(-0.09, 0.42, 0.0);
    earL.rotation.z = 0.16;
    const earR = new THREE.Mesh(earGeo, hairMat);
    earR.position.set(0.09, 0.42, 0.0);
    earR.rotation.z = -0.16;
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.26), mkMat(0x1f2329, 0.8, 0.1));
    mask.position.set(0, 0.12, 0.01);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.02), visorMat);
    eyeL.position.set(-0.06, 0.21, 0.13);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.02), visorMat);
    eyeR.position.set(0.06, 0.21, 0.13);
    headGroup.add(hairCap, earL, earR, mask, eyeL, eyeR);
  } else {
    // Shade: Black tactical cap + headset + dark goggles + skull gaiter
    const capDome = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.14, 0.28), primaryMat);
    capDome.position.set(0, 0.29, -0.01);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.16), primaryMat);
    brim.position.set(0, 0.24, 0.16);
    const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.05), mkMat(0x111317, 0.12, 0.8));
    glasses.position.set(0, 0.2, 0.13);
    const skullMask = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.03), visorMat);
    skullMask.position.set(0, 0.12, 0.135);
    const earCupL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 8), armorMat);
    earCupL.rotation.z = Math.PI * 0.5;
    earCupL.position.set(-0.14, 0.19, 0);
    const earCupR = earCupL.clone();
    earCupR.position.x = 0.14;
    headGroup.add(capDome, brim, glasses, skullMask, earCupL, earCupR);
  }

  // Subtle team-ring above head? No — keep it tactical, use glowing Recon Halo only when revealed!
  const reconHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.58, 16),
    new THREE.MeshBasicMaterial({
      color: 0xa78bfa,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    }),
  );
  reconHalo.rotation.x = -Math.PI * 0.5;
  reconHalo.position.y = 0.08;
  reconHalo.visible = false;
  reconHalo.renderOrder = 10;
  root.add(reconHalo);

  // Invisible precision raycast hitbox meshes
  const hbMat = new THREE.MeshBasicMaterial({ visible: false });
  const headHitbox = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), hbMat);
  headHitbox.position.set(0, 0.21, 0);
  headHitbox.userData = { combatantId, zone: 'head' };
  headGroup.add(headHitbox);

  const bodyHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.36), hbMat);
  bodyHitbox.position.set(0, 1.18, 0);
  bodyHitbox.userData = { combatantId, zone: 'body' };
  bodyGroup.add(bodyHitbox);

  const limbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, 0.28), hbMat);
  limbLeft.position.set(-0.14, 0.43, 0);
  limbLeft.userData = { combatantId, zone: 'limb' };
  const limbRight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, 0.28), hbMat);
  limbRight.position.set(0.14, 0.43, 0);
  limbRight.userData = { combatantId, zone: 'limb' };
  bodyGroup.add(limbLeft, limbRight);

  return {
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    gunMuzzle,
    headHitbox,
    bodyHitbox,
    limbHitboxes: [limbLeft, limbRight],
    reconHalo,
    flashMaterials,
    shadowDisc,
  };
}

export interface ViewmodelRig {
  root: THREE.Group;
  rifle: THREE.Group;
  pistol: THREE.Group;
  pistolSlide: THREE.Mesh;
  melee: THREE.Group;
  muzzleFlash: THREE.Mesh;
  muzzleLight: THREE.PointLight;
  muzzleAnchor: THREE.Object3D;
}

/**
 * Ornate obsidian-silver-emerald first-person weapons + stealth gauntlet arm
 * directly inspired by the user's attached weapon & melee concept sheets!
 */
export function createFirstPersonViewmodels(): ViewmodelRig {
  const root = new THREE.Group();

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x161a21,
    roughness: 0.34,
    metalness: 0.78,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xc8d1db,
    roughness: 0.2,
    metalness: 0.94,
  });
  const emeraldCoreMat = new THREE.MeshStandardMaterial({
    color: 0x35d49a,
    emissive: 0x24d18f,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    metalness: 0.2,
  });
  const violetEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x8b5cf6,
    emissive: 0x5b6cff,
    emissiveIntensity: 1.4,
    roughness: 0.18,
    metalness: 0.65,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x2a353e,
    roughness: 0.78,
    metalness: 0.18,
  });
  const cyanScreenMat = new THREE.MeshBasicMaterial({ color: 0x56d6e6 });

  // Helper: sleek left tactical gauntlet forearm (from user's gauntlet reference!)
  const makeGauntlet = () => {
    const g = new THREE.Group();
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.42), sleeveMat);
    sleeve.position.set(0, 0, 0.12);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.04, 0.26), silverMat);
    plate.position.set(0, 0.055, 0.08);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.12), cyanScreenMat);
    screen.rotation.x = -Math.PI * 0.5;
    screen.position.set(0, 0.078, 0.08);
    const greenNode = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), emeraldCoreMat);
    greenNode.position.set(-0.06, 0.02, 0.06);
    g.add(sleeve, plate, screen, greenNode);
    return g;
  };

  // === SLOT 0: OBSIDIAN RIFLE ===
  const rifle = new THREE.Group();
  rifle.position.set(0.28, -0.26, -0.42);

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.13, 0.52), obsidianMat);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.46), silverMat);
  topRail.position.set(0, 0.078, 0.01);
  // Sculpted silver flank ribs
  for (const sx of [-0.052, 0.052]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.05, 0.44), silverMat);
    rib.position.set(sx, 0.025, -0.02);
    rifle.add(rib);
  }
  // Glowing emerald core eye inset
  const rifleCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), emeraldCoreMat);
  rifleCore.position.set(-0.05, 0.02, 0.06);
  const rifleCoreR = rifleCore.clone();
  rifleCoreR.position.x = 0.05;

  // Barrel + muzzle shroud
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.026, 0.42, 8), obsidianMat);
  barrel.rotation.x = Math.PI * 0.5;
  barrel.position.set(0, 0.025, -0.42);
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.078, 0.24), silverMat);
  shroud.position.set(0, 0.025, -0.32);

  // Curved magazine
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.2, 0.1), obsidianMat);
  mag.position.set(0, -0.14, -0.08);
  mag.rotation.x = 0.26;
  const magTrim = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.035, 0.105), silverMat);
  magTrim.position.set(0, -0.22, -0.1);
  magTrim.rotation.x = 0.26;

  // Holographic iron optic
  const opticFrame = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.052, 0.09), obsidianMat);
  opticFrame.position.set(0, 0.115, 0.08);
  const opticDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.008, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x35d49a }),
  );
  opticDot.position.set(0, 0.118, 0.08);

  // Supporting left gauntlet arm
  const leftHandRifle = makeGauntlet();
  leftHandRifle.position.set(-0.16, -0.08, -0.04);
  leftHandRifle.rotation.set(0.18, -0.58, 0.12);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.025, -0.66);

  rifle.add(
    receiver,
    topRail,
    rifleCore,
    rifleCoreR,
    barrel,
    shroud,
    mag,
    magTrim,
    opticFrame,
    opticDot,
    leftHandRifle,
    muzzleAnchor,
  );

  // Muzzle flash cone + light
  const muzzleFlash = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.34, 6),
    new THREE.MeshBasicMaterial({
      color: 0xfff0aa,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  muzzleFlash.rotation.x = -Math.PI * 0.5;
  muzzleFlash.position.copy(muzzleAnchor.position);
  muzzleFlash.visible = false;
  rifle.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(0xffcf77, 0, 7);
  muzzleLight.position.copy(muzzleAnchor.position);
  rifle.add(muzzleLight);

  // === SLOT 1: SILVER FANG PISTOL ===
  const pistol = new THREE.Group();
  pistol.position.set(0.24, -0.24, -0.36);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.075), obsidianMat);
  pGrip.position.set(0, -0.09, 0.05);
  pGrip.rotation.x = 0.22;
  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.26), obsidianMat);
  pFrame.position.set(0, 0.0, -0.04);
  const pistolSlide = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.055, 0.27), silverMat);
  pistolSlide.position.set(0, 0.042, -0.04);
  const pCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), emeraldCoreMat);
  pCore.position.set(-0.032, 0.045, -0.02);
  pistol.add(pGrip, pFrame, pistolSlide, pCore);
  pistol.visible = false;

  // === SLOT 2: REAVER KARAMBIT MELEE ===
  const melee = new THREE.Group();
  melee.position.set(0.18, -0.1, -0.34);
  melee.rotation.set(0.12, -0.25, 0.12);

  // Sculpted curved blade via ExtrudeGeometry!
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(0.18, 0.12, 0.3, -0.05);
  bladeShape.quadraticCurveTo(0.22, 0.03, 0.02, -0.06);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  const kHandle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.062, 0.16), obsidianMat);
  kHandle.position.set(0.02, -0.02, 0.02);
  kHandle.rotation.set(0.45, 0.2, 0.1);

  const bladeAnchor = new THREE.Group();
  bladeAnchor.position.set(0, 0.0, -0.075);
  bladeAnchor.rotation.set(-0.2, Math.PI * 0.5, 0.25);

  const blade = new THREE.Mesh(bladeGeo, silverMat);
  blade.position.set(-0.02, 0.01, -0.008);
  const bladeGlow = new THREE.Mesh(bladeGeo, violetEdgeMat);
  bladeGlow.scale.set(1.03, 0.82, 1.05);
  bladeGlow.position.set(-0.018, -0.004, -0.009);
  bladeAnchor.add(blade, bladeGlow);
  kHandle.add(bladeAnchor);

  const kRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 8, 16), silverMat);
  kRing.position.set(0, -0.008, 0.1);
  kRing.rotation.set(0, Math.PI * 0.5, 0);
  kHandle.add(kRing);

  const meleeGauntlet = makeGauntlet();
  meleeGauntlet.position.set(-0.32, -0.16, 0.06);
  meleeGauntlet.rotation.set(0.18, -0.25, 0.06);

  melee.add(kHandle, meleeGauntlet);
  melee.visible = false;

  root.add(rifle, pistol, melee);

  return {
    root,
    rifle,
    pistol,
    pistolSlide,
    melee,
    muzzleFlash,
    muzzleLight,
    muzzleAnchor,
  };
}
