export type GamePhase = 'title' | 'playing' | 'paused' | 'round_end' | 'gameover';

export type Team = 'ally' | 'enemy';

export type AgentId = 'vex' | 'kitsune' | 'shade';

export type WeaponSlot = 0 | 1 | 2;

export type HitZone = 'head' | 'body' | 'limb';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type AiRole = 'entry' | 'flanker' | 'anchor';

export interface AgentColors {
  primary: number;
  secondary: number;
  accent: number;
  visor: number;
  skin: number;
}

export interface AgentAbilityDef {
  id: 'smoke' | 'flash' | 'recon';
  name: string;
  shortDesc: string;
  cooldown: number;
  duration: number;
}

export interface AgentDef {
  id: AgentId;
  name: string;
  role: string;
  portrait: string;
  passiveTitle: string;
  passiveDesc: string;
  stats: {
    mobility: number;
    control: number;
    intel: number;
  };
  ability1: AgentAbilityDef;
  ability2: AgentAbilityDef;
  colors: AgentColors;
  headStyle: 'hood' | 'fox' | 'cap';
}

export interface WeaponDef {
  slot: WeaponSlot;
  id: string;
  name: string;
  kind: 'rifle' | 'pistol' | 'melee';
  damage: number;
  fireRate: number; // shots per second
  magSize: number;
  reserveAmmo: number;
  reloadTime: number;
  moveSpeedMult: number;
  baseSpread: number;
  moveSpread: number;
  recoilPitch: number;
  recoilYaw: number;
  range: number;
  adsFovDelta: number;
  auto: boolean;
  previewImage: string;
  summary: string;
}

export interface SettingsState {
  lookSensitivity: number; // 0.3 to 2.5
  adsSensitivity: number; // 0.2 to 1.5
  aimAssist: boolean;
  leftHandedHud: boolean;
  graphicsQuality: GraphicsQuality;
  dynamicShadows: boolean;
  fov: number; // 70 to 105
  showFps: boolean;
  masterVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  ambientVolume: number; // 0 to 1
}

export interface CombatantStats {
  id: string;
  name: string;
  agentId: AgentId;
  team: Team;
  isPlayer: boolean;
  kills: number;
  deaths: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  alive: boolean;
  hp: number;
  armor: number;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  killerTeam: Team;
  victim: string;
  victimTeam: Team;
  weapon: string;
  headshot: boolean;
  time: number;
}

export interface ProjectedEnemyMarker {
  id: string;
  x: number; // 0..100%
  y: number; // 0..100%
  distance: number;
  hpRatio: number;
}

export interface MinimapEntity {
  x: number; // normalized -1..1
  z: number; // normalized -1..1
  team: Team;
  isPlayer: boolean;
  yaw?: number;
  spotted: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  round: number;
  maxRounds: number;
  allyScore: number;
  enemyScore: number;
  roundTimer: number;
  roundBanner: string;
  allyAlive: number;
  enemyAlive: number;
  hp: number;
  maxHp: number;
  hpGhost: number;
  armor: number;
  maxArmor: number;
  weaponSlot: WeaponSlot;
  weaponName: string;
  weaponKind: 'rifle' | 'pistol' | 'melee';
  ammo: number;
  reserveAmmo: number;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  crosshairSpread: number;
  hitmarkerKind: 'none' | 'body' | 'head' | 'kill';
  damageVignette: number;
  flashBlindAmount: number;
  ability1Name: string;
  ability1Cooldown: number;
  ability1MaxCooldown: number;
  ability2Name: string;
  ability2Kind: 'flash' | 'recon';
  ability2Cooldown: number;
  ability2MaxCooldown: number;
  reconActive: boolean;
  reconRemaining: number;
  enemyMarkers: ProjectedEnemyMarker[];
  minimapEntities: MinimapEntity[];
  killFeed: KillFeedEntry[];
  roster: CombatantStats[];
  playerAgentId: AgentId;
  fps: number;
  lastRoundWinner: Team | null;
  matchWinner: Team | null;
  isTouchDevice: boolean;
  pointerLocked: boolean;
}

export const ASSETS = {
  hudSpriteSheet: '/assets/aistudio/c4f1423dc0476d05a8dd08564eb956c5_e3e73dd8.jpg',
  gauntletRef: '/assets/aistudio/779c4a1c33daedabcebd4b0d70954e06_26857380.jpg',
  dualClawsRef: '/assets/aistudio/9aeda410615b03d8c5a977923cf371a1_24da0486.jpg',
  knivesSheet: '/assets/aistudio/756263a54db65ca0e587b4e771ec0f3a_9be332b3.jpg',
  smokeEmitterRef: '/assets/aistudio/c6459792c1aa3f5e83756bd6472fa1dc_7bbd3c0b.jpg',
  arsenalRef: '/assets/aistudio/4b28d69b75af7f41c479d8101bff95e8_10fc34aa.jpg',
  mapRef: '/assets/aistudio/beac50413713e4268263b885dcc1facc_6ebc6cec.jpg',
  karambitRef: '/assets/aistudio/eb48907c5b012844d7d8d0a0271b7142_a9ab27ec.jpg',
  propsRef: '/assets/aistudio/0dede52be9585484d9251808652570ea_a093dd6a.jpg',
  agentVex: '/assets/aistudio/041b41695a95e824dceb070243b5a3cc_1c7aa4bb.jpg',
  agentKitsune: '/assets/aistudio/a70de8c7cba61ce34473d8806bc4162b_cdfb237b.jpg',
  agentShade: '/assets/aistudio/f697ec7f7f85e513d3670a70d6d274be_98497de7.jpg',
} as const;

export const AGENTS: Record<AgentId, AgentDef> = {
  vex: {
    id: 'vex',
    name: 'Vex',
    role: 'Controller',
    portrait: ASSETS.agentVex,
    passiveTitle: 'Ghost Stride',
    passiveDesc: 'Slightly quieter footsteps while crouched or walking.',
    stats: { mobility: 78, control: 94, intel: 72 },
    ability1: {
      id: 'smoke',
      name: 'Jade Veil',
      shortDesc: 'Deploys a 12s vision-blocking smoke sphere.',
      cooldown: 16,
      duration: 12,
    },
    ability2: {
      id: 'recon',
      name: 'Optic Pulse',
      shortDesc: 'Reveals nearby enemies through cover for 4s.',
      cooldown: 18,
      duration: 4,
    },
    colors: {
      primary: 0x4c5d70,
      secondary: 0x171d24,
      accent: 0x35d49a,
      visor: 0x90b4d4,
      skin: 0x202730,
    },
    headStyle: 'hood',
  },
  kitsune: {
    id: 'kitsune',
    name: 'Kitsune',
    role: 'Recon',
    portrait: ASSETS.agentKitsune,
    passiveTitle: 'Sharp Instinct',
    passiveDesc: 'Faster weapon ready speed and tight ADS recovery.',
    stats: { mobility: 92, control: 68, intel: 96 },
    ability1: {
      id: 'smoke',
      name: 'Mist Shroud',
      shortDesc: 'Launches a 12s dense cover smoke sphere.',
      cooldown: 16,
      duration: 12,
    },
    ability2: {
      id: 'recon',
      name: 'Fox Scan',
      shortDesc: 'Tags all enemies within range for 4s.',
      cooldown: 15,
      duration: 4,
    },
    colors: {
      primary: 0x252830,
      secondary: 0xdce1e8,
      accent: 0xa78bfa,
      visor: 0x9d6bff,
      skin: 0xf2e4df,
    },
    headStyle: 'fox',
  },
  shade: {
    id: 'shade',
    name: 'Shade',
    role: 'Breacher',
    portrait: ASSETS.agentShade,
    passiveTitle: 'Kevlar Plate',
    passiveDesc: 'Deploys with reinforced ballistic plating.',
    stats: { mobility: 72, control: 82, intel: 80 },
    ability1: {
      id: 'smoke',
      name: 'Carbon Smoke',
      shortDesc: 'Throws a 12s tactical concealment sphere.',
      cooldown: 16,
      duration: 12,
    },
    ability2: {
      id: 'flash',
      name: 'Arc Flash',
      shortDesc: 'Blinds enemies facing the detonation.',
      cooldown: 14,
      duration: 2.8,
    },
    colors: {
      primary: 0x1b1e23,
      secondary: 0x2c3138,
      accent: 0x38bdf8,
      visor: 0xe6e8ec,
      skin: 0x1f2226,
    },
    headStyle: 'cap',
  },
};

export const AGENT_LIST: AgentDef[] = [AGENTS.vex, AGENTS.kitsune, AGENTS.shade];

export const WEAPONS: Record<WeaponSlot, WeaponDef> = {
  0: {
    slot: 0,
    id: 'obsidian_rifle',
    name: 'Obsidian Rifle',
    kind: 'rifle',
    damage: 34,
    fireRate: 8.5,
    magSize: 25,
    reserveAmmo: 75,
    reloadTime: 1.75,
    moveSpeedMult: 1.0,
    baseSpread: 0.002,
    moveSpread: 0.028,
    recoilPitch: 0.017,
    recoilYaw: 0.009,
    range: 110,
    adsFovDelta: -18,
    auto: true,
    previewImage: ASSETS.arsenalRef,
    summary: 'Automatic rifle with pinpoint first-shot accuracy and emerald core optics.',
  },
  1: {
    slot: 1,
    id: 'silver_fang',
    name: 'Silver Fang',
    kind: 'pistol',
    damage: 28,
    fireRate: 5.2,
    magSize: 12,
    reserveAmmo: 36,
    reloadTime: 1.25,
    moveSpeedMult: 1.08,
    baseSpread: 0.004,
    moveSpread: 0.018,
    recoilPitch: 0.022,
    recoilYaw: 0.007,
    range: 75,
    adsFovDelta: -10,
    auto: false,
    previewImage: ASSETS.gauntletRef,
    summary: 'High-control semi-automatic sidearm for quick close-range follow-ups.',
  },
  2: {
    slot: 2,
    id: 'reaver_karambit',
    name: 'Reaver Karambit',
    kind: 'melee',
    damage: 65,
    fireRate: 1.9,
    magSize: 1,
    reserveAmmo: 0,
    reloadTime: 0,
    moveSpeedMult: 1.2, // +20% movement speed when equipped
    baseSpread: 0,
    moveSpread: 0,
    recoilPitch: 0,
    recoilYaw: 0,
    range: 3.1,
    adsFovDelta: 0,
    auto: false,
    previewImage: ASSETS.karambitRef,
    summary: 'Curved tactical blade granting +20% movement speed when equipped.',
  },
};

export const DEFAULT_SETTINGS: SettingsState = {
  lookSensitivity: 1.0,
  adsSensitivity: 0.65,
  aimAssist: true,
  leftHandedHud: false,
  graphicsQuality: 'high',
  dynamicShadows: true,
  fov: 82,
  showFps: false,
  masterVolume: 0.75,
  sfxVolume: 0.85,
  ambientVolume: 0.35,
};

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isRamp?: boolean;
  rampAxis?: 'x' | 'z';
  rampDir?: 1 | -1; // +1 means high end at max, -1 means high end at min
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}
