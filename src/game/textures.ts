import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface MaterialLibrary {
  fortressStone: THREE.MeshStandardMaterial;
  fortressStoneDark: THREE.MeshStandardMaterial;
  sandFloor: THREE.MeshStandardMaterial;
  cobbleFloor: THREE.MeshStandardMaterial;
  cobblePlaza: THREE.MeshStandardMaterial;
  crateWood: THREE.MeshStandardMaterial;
  harborShutter: THREE.MeshStandardMaterial;
  terracottaWall: THREE.MeshStandardMaterial;
  seaWater: THREE.MeshStandardMaterial;
  cliffRock: THREE.MeshStandardMaterial;
  bronzeMetal: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  palmTrunk: THREE.MeshStandardMaterial;
  palmLeaf: THREE.MeshStandardMaterial;
  siteAMarker: THREE.MeshBasicMaterial;
  siteBMarker: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMaterialLibrary(maxAniso: number): MaterialLibrary {
  const disposables: (THREE.Texture | THREE.Material)[] = [];

  // 1. Weathered coastal fortress masonry (albedo + bump)
  const [stoneC, stoneCtx] = makeCanvas(256);
  stoneCtx.fillStyle = '#9a8f82';
  stoneCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let x = -32; x < 288; x += 64) {
      const shade = 132 + Math.floor(Math.sin(r * 7 + x * 0.13) * 18 + (Math.random() - 0.5) * 14);
      const warm = Math.floor(Math.random() * 12);
      stoneCtx.fillStyle = `rgb(${shade + warm}, ${shade + 4}, ${shade - 8})`;
      stoneCtx.fillRect(x + offset + 2, r * rowH + 2, 60, rowH - 4);
      // Subtle highlight top edge
      stoneCtx.fillStyle = 'rgba(255,248,236,0.12)';
      stoneCtx.fillRect(x + offset + 2, r * rowH + 2, 60, 3);
    }
  }
  for (let i = 0; i < 650; i++) {
    const sx = Math.random() * 256;
    const sy = Math.random() * 256;
    stoneCtx.fillStyle = Math.random() > 0.5 ? 'rgba(40,36,30,0.14)' : 'rgba(235,226,210,0.12)';
    stoneCtx.fillRect(sx, sy, 2 + Math.random() * 3, 2);
  }
  const stoneMap = finalizeTexture(stoneC, 2, 1.2, maxAniso, true);
  const stoneBump = finalizeTexture(stoneC, 2, 1.2, maxAniso, false);
  disposables.push(stoneMap, stoneBump);

  const fortressStone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stoneMap,
    bumpMap: stoneBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.04,
  });

  const fortressStoneDark = new THREE.MeshStandardMaterial({
    color: 0x6f6860,
    bumpMap: stoneBump,
    bumpScale: 0.06,
    roughness: 0.9,
    metalness: 0.05,
  });

  // 2. Sunlit sandy courtyard floor
  const [sandC, sandCtx] = makeCanvas(256);
  sandCtx.fillStyle = '#d8c29b';
  sandCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    sandCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(248,236,208,0.22)' : 'rgba(154,126,88,0.18)';
    sandCtx.fillRect(x, y, 2 + Math.random() * 4, 2);
  }
  const sandMap = finalizeTexture(sandC, 8, 8, maxAniso, true);
  const sandBump = finalizeTexture(sandC, 8, 8, maxAniso, false);
  disposables.push(sandMap, sandBump);

  const sandFloor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sandMap,
    bumpMap: sandBump,
    bumpScale: 0.04,
    roughness: 0.94,
    metalness: 0.0,
  });

  // 3. Cobblestone plaza paving
  const [cobbleC, cobbleCtx] = makeCanvas(256);
  cobbleCtx.fillStyle = '#7b746a';
  cobbleCtx.fillRect(0, 0, 256, 256);
  for (let gy = 0; gy < 8; gy++) {
    for (let gx = 0; gx < 8; gx++) {
      const off = (gy % 2) * 16;
      const v = 138 + Math.floor(Math.sin(gx * 11 + gy * 7) * 16);
      cobbleCtx.fillStyle = `rgb(${v + 8}, ${v + 3}, ${v - 7})`;
      cobbleCtx.fillRect((gx * 32 + off) % 256 + 2, gy * 32 + 2, 28, 28);
    }
  }
  const cobbleMap = finalizeTexture(cobbleC, 4, 4, maxAniso, true);
  const cobbleBump = finalizeTexture(cobbleC, 4, 4, maxAniso, false);
  const cobbleLongMap = finalizeTexture(cobbleC, 3.5, 14, maxAniso, true);
  const cobbleLongBump = finalizeTexture(cobbleC, 3.5, 14, maxAniso, false);
  disposables.push(cobbleMap, cobbleBump, cobbleLongMap, cobbleLongBump);

  const cobbleFloor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cobbleMap,
    bumpMap: cobbleBump,
    bumpScale: 0.06,
    roughness: 0.86,
    metalness: 0.03,
  });

  const cobblePlaza = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cobbleLongMap,
    bumpMap: cobbleLongBump,
    bumpScale: 0.07,
    roughness: 0.84,
    metalness: 0.04,
  });

  // 4. Weathered wooden shipping crate (inspired by user's props sheet)
  const [woodC, woodCtx] = makeCanvas(256);
  woodCtx.fillStyle = '#7f5534';
  woodCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    woodCtx.fillStyle = i % 2 === 0 ? 'rgba(60,34,18,0.16)' : 'rgba(190,140,92,0.1)';
    woodCtx.fillRect(0, i * 32, 256, 30);
    woodCtx.fillStyle = 'rgba(38,22,10,0.45)';
    woodCtx.fillRect(0, i * 32, 256, 2);
  }
  // Frame & diagonal cross brace
  woodCtx.strokeStyle = '#52341d';
  woodCtx.lineWidth = 22;
  woodCtx.strokeRect(11, 11, 234, 234);
  woodCtx.beginPath();
  woodCtx.moveTo(20, 236);
  woodCtx.lineTo(236, 20);
  woodCtx.stroke();
  woodCtx.strokeStyle = '#a07248';
  woodCtx.lineWidth = 4;
  woodCtx.strokeRect(20, 20, 216, 216);
  const woodMap = finalizeTexture(woodC, 1, 1, maxAniso, true);
  const woodBump = finalizeTexture(woodC, 1, 1, maxAniso, false);
  disposables.push(woodMap, woodBump);

  const crateWood = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodMap,
    bumpMap: woodBump,
    bumpScale: 0.07,
    roughness: 0.84,
    metalness: 0.04,
  });

  // 5. Corrugated harbor metal shutter (from user's props sheet)
  const [shutC, shutCtx] = makeCanvas(256);
  for (let y = 0; y < 256; y += 16) {
    const grad = shutCtx.createLinearGradient(0, y, 0, y + 16);
    grad.addColorStop(0, '#4f4038');
    grad.addColorStop(0.45, '#8c6e59');
    grad.addColorStop(1, '#362b24');
    shutCtx.fillStyle = grad;
    shutCtx.fillRect(0, y, 256, 16);
  }
  const shutMap = finalizeTexture(shutC, 1, 1, maxAniso, true);
  const shutBump = finalizeTexture(shutC, 1, 1, maxAniso, false);
  disposables.push(shutMap, shutBump);

  const harborShutter = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: shutMap,
    bumpMap: shutBump,
    bumpScale: 0.09,
    roughness: 0.56,
    metalness: 0.58,
  });

  // 6. Warm terracotta coastal plaster
  const [terraC, terraCtx] = makeCanvas(256);
  terraCtx.fillStyle = '#9e5440';
  terraCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 800; i++) {
    terraCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(220,148,116,0.14)' : 'rgba(68,28,22,0.15)';
    terraCtx.fillRect(Math.random() * 256, Math.random() * 256, 5, 5);
  }
  const terraMap = finalizeTexture(terraC, 2, 1.5, maxAniso, true);
  disposables.push(terraMap);

  const terracottaWall = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: terraMap,
    roughness: 0.88,
    metalness: 0.02,
  });

  // 7. Turquoise coastal sea
  const seaWater = new THREE.MeshStandardMaterial({
    color: 0x26899e,
    roughness: 0.16,
    metalness: 0.22,
  });

  const cliffRock = new THREE.MeshStandardMaterial({
    color: 0x7a6f5d,
    bumpMap: stoneBump,
    bumpScale: 0.12,
    roughness: 0.94,
    metalness: 0.02,
  });

  const bronzeMetal = new THREE.MeshStandardMaterial({
    color: 0x8f623c,
    roughness: 0.36,
    metalness: 0.78,
  });

  const lanternGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4aa,
    emissive: 0xffb24c,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.1,
  });

  const palmTrunk = new THREE.MeshStandardMaterial({
    color: 0x6f533b,
    roughness: 0.92,
    metalness: 0.0,
  });

  const palmLeaf = new THREE.MeshStandardMaterial({
    color: 0x456e35,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // 8. Site decal markers
  const makeSiteDecal = (label: string, color: string) => {
    const [c, ctx] = makeCanvas(256);
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = color;
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, 216, 216);
    ctx.setLineDash([18, 12]);
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, 172, 172);
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.font = 'bold 120px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 134);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    disposables.push(t);
    return new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  };

  const siteAMarker = makeSiteDecal('A', '#35d49a');
  const siteBMarker = makeSiteDecal('B', '#f59e0b');

  // 9. Soft radial contact shadow disc
  const [shC, shCtx] = makeCanvas(128);
  const rad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  rad.addColorStop(0, 'rgba(10,14,18,0.52)');
  rad.addColorStop(0.6, 'rgba(10,14,18,0.2)');
  rad.addColorStop(1, 'rgba(10,14,18,0)');
  shCtx.fillStyle = rad;
  shCtx.fillRect(0, 0, 128, 128);
  const shTex = new THREE.CanvasTexture(shC);
  disposables.push(shTex);
  const contactShadow = new THREE.MeshBasicMaterial({
    map: shTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });

  disposables.push(
    fortressStone,
    fortressStoneDark,
    sandFloor,
    cobbleFloor,
    cobblePlaza,
    crateWood,
    harborShutter,
    terracottaWall,
    seaWater,
    cliffRock,
    bronzeMetal,
    lanternGlow,
    palmTrunk,
    palmLeaf,
    siteAMarker,
    siteBMarker,
    contactShadow,
  );

  return {
    fortressStone,
    fortressStoneDark,
    sandFloor,
    cobbleFloor,
    cobblePlaza,
    crateWood,
    harborShutter,
    terracottaWall,
    seaWater,
    cliffRock,
    bronzeMetal,
    lanternGlow,
    palmTrunk,
    palmLeaf,
    siteAMarker,
    siteBMarker,
    contactShadow,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
