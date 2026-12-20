import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AGENTS,
  WEAPONS,
  type AgentId,
  type AiRole,
  type CombatantStats,
  type GamePhase,
  type HudSnapshot,
  type KillFeedEntry,
  type MinimapEntity,
  type ProjectedEnemyMarker,
  type SettingsState,
  type Team,
  type Vec3,
  type WeaponSlot,
} from './types';
import {
  PLAYER_HEIGHT_CROUCH,
  PLAYER_HEIGHT_STAND,
  PLAYER_RADIUS,
  ROUNDS_TO_WIN,
  applyDamageWithArmor,
  calculateMoveSpeed,
  calculateZoneDamage,
  computeShotSpreadAndRecoil,
  evaluateMatchWinner,
  evaluateRoundOutcome,
  resolveHorizontalCollisions,
  sampleFloorHeight,
} from './rules';
import { createMaterialLibrary, type MaterialLibrary } from './textures';
import { buildCoastalFortressMap, type TacticalMap } from './map';
import { createAgentModel, createFirstPersonViewmodels, type ViewmodelRig } from './models';
import { PlayerWeaponState, WeaponEffectsPool } from './weapons';
import { AbilitySystem } from './abilities';
import { type BotEntity, updateBotMovementAndAnimation } from './ai';
import { TacticalAudio } from './audio';
import { InputController } from './controls';

const ALLY_NAMES = ['Raptor', 'Kestrel', 'Valkyr', 'Nova'];
const ENEMY_NAMES = ['Draven', 'Sable', 'Zero', 'Wraith', 'Cipher'];
const AGENT_CYCLE: AgentId[] = ['vex', 'kitsune', 'shade'];

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _right = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _proj = new THREE.Vector3();

export class BastionGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private mats: MaterialLibrary;
  private map: TacticalMap;
  private viewmodel: ViewmodelRig;
  private effects: WeaponEffectsPool;
  private abilities: AbilitySystem;
  public audio = new TacticalAudio();
  public input = new InputController();
  private weapon = new PlayerWeaponState();

  private isSoftwareGl: boolean;
  private unbindInput: (() => void) | null = null;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private elapsedTotal = 0;
  private fpsSamples = 0;
  private fpsTimer = 0;
  private currentFps = 60;

  private phase: GamePhase = 'title';
  private settings: SettingsState;
  private playerAgentId: AgentId = 'vex';
  private isTouchDevice = false;

  // Player state
  private playerPos: Vec3 = { x: 0, y: 0, z: 24.5 };
  private playerVelY = 0;
  private playerYaw = 0; // 0 looks North (-Z)
  private playerPitch = 0;
  private playerEyeHeight = 1.62;
  private onGround = true;
  private playerHp = 100;
  private playerMaxHp = 100;
  private playerHpGhost = 100;
  private playerArmor = 50;
  private playerMaxArmor = 50;
  private playerAlive = true;
  private playerKills = 0;
  private playerDeaths = 0;
  private playerShotsFired = 0;
  private playerShotsHit = 0;
  private playerHeadshots = 0;
  private footstepAccum = 0;
  private damageVignette = 0;
  private flashBlindAmount = 0;
  private hitmarkerKind: 'none' | 'body' | 'head' | 'kill' = 'none';
  private hitmarkerTimer = 0;
  private hitstopTimer = 0;
  private screenShake = 0;
  private ability1Cd = 0;
  private ability2Cd = 0;
  private currentFov = 82;
  private targetCrosshairSpread = 4;

  // Match state
  private round = 1;
  private allyScore = 0;
  private enemyScore = 0;
  private roundTimer = 95;
  private roundEndTimer = 0;
  private roundBanner = '';
  private lastRoundWinner: Team | null = null;
  private matchWinner: Team | null = null;
  private killFeed: KillFeedEntry[] = [];
  private killFeedSeq = 1;
  private bots: BotEntity[] = [];

  constructor(
    container: HTMLElement,
    initialSettings: SettingsState,
    initialAgent: AgentId,
    onHudUpdate: (snapshot: HudSnapshot) => void,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.playerAgentId = initialAgent;
    this.onHudUpdate = onHudUpdate;
    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0;

    // Detect software WebGL via renderer string only (never userAgent)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.dynamicShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.computePixelRatio());
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene + Coastal daylight sky & horizon-matched fog
    this.scene = new THREE.Scene();
    const skyColor = 0xb9d5e3;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.Fog(skyColor, 48, 155);

    // Studio RoomEnvironment reflection for gleaming obsidian & silver metals
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera + Viewmodel hierarchy
    this.currentFov = this.settings.fov;
    this.camera = new THREE.PerspectiveCamera(
      this.currentFov,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.08,
      260,
    );
    this.camera.rotation.order = 'YXZ';
    this.viewmodel = createFirstPersonViewmodels();
    this.camera.add(this.viewmodel.root);
    this.scene.add(this.camera);

    // Warm/Cool 3-point outdoor daylight rig
    const hemi = new THREE.HemisphereLight(0xd9f0ff, 0xa88a68, 0.95);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.1);
    this.sunLight.position.set(28, 46, 22);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.dynamicShadows;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 115;
    const d = 40;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight(0x88c5e8, 0.55);
    rimLight.position.set(-24, 18, -32);
    this.scene.add(rimLight);

    // Build coastal fortress map + materials + systems
    this.mats = createMaterialLibrary(this.renderer.capabilities.getMaxAnisotropy());
    this.map = buildCoastalFortressMap(this.mats);
    this.scene.add(this.map.group);

    this.effects = new WeaponEffectsPool(this.scene);
    this.abilities = new AbilitySystem(this.scene);
    this.audio.updateVolumes(this.settings);

    this.spawnBots();
    this.resetRoundEntities();
    this.viewmodel.root.visible = false;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Input & resize listeners
    this.unbindInput = this.input.bind(this.renderer.domElement, () => {
      this.audio.unlock();
      if (!this.isTouchDevice && this.phase === 'playing') {
        this.input.requestPointerLock();
      }
    });
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.setPhase('title');
    this.lastTime = performance.now();
    this.emitHud();
    this.tick();
  }

  private computePixelRatio(): number {
    if (this.isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    if (this.settings.graphicsQuality === 'low') return 1;
    if (this.settings.graphicsQuality === 'medium') return Math.min(dpr, 1.35);
    return Math.min(dpr, 1.75); // Capped at 1.75 for sustained mobile thermal performance
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.computePixelRatio());
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private spawnBots(): void {
    for (const b of this.bots) this.scene.remove(b.rig.root);
    this.bots = [];

    const roles: AiRole[] = ['entry', 'flanker', 'anchor', 'flanker', 'entry'];
    // 4 Allied Bots
    for (let i = 0; i < 4; i++) {
      const id = `ally_${i}`;
      const agentId = AGENT_CYCLE[(i + 1) % AGENT_CYCLE.length];
      const rig = createAgentModel(agentId, 'ally', id, this.mats.contactShadow);
      this.scene.add(rig.root);
      this.bots.push({
        id,
        name: ALLY_NAMES[i],
        agentId,
        team: 'ally',
        role: roles[i],
        pos: { ...this.map.allySpawns[i + 1] },
        yaw: Math.PI,
        hp: 100,
        maxHp: 100,
        armor: 50,
        alive: true,
        koTimer: 0,
        hitFlashTimer: 0,
        blindTimer: 0,
        currentWaypointId: 'ally_base',
        targetWaypointId: i % 2 === 0 ? 'mid_s' : i === 1 ? 'a_s' : 'b_s',
        strafeDir: i % 2 === 0 ? 1 : -1,
        strafeTimer: 1.2,
        fireCooldown: 0.4,
        reactionTimer: 0.35,
        engagedTargetId: null,
        walkPhase: Math.random() * 6,
        kills: 0,
        deaths: 0,
        shotsFired: 0,
        shotsHit: 0,
        headshots: 0,
        rig,
      });
    }

    // 5 Enemy Bots
    for (let i = 0; i < 5; i++) {
      const id = `enemy_${i}`;
      const agentId = AGENT_CYCLE[i % AGENT_CYCLE.length];
      const rig = createAgentModel(agentId, 'enemy', id, this.mats.contactShadow);
      this.scene.add(rig.root);
      this.bots.push({
        id,
        name: ENEMY_NAMES[i],
        agentId,
        team: 'enemy',
        role: roles[i],
        pos: { ...this.map.enemySpawns[i] },
        yaw: 0,
        hp: 100,
        maxHp: 100,
        armor: 50,
        alive: true,
        koTimer: 0,
        hitFlashTimer: 0,
        blindTimer: 0,
        currentWaypointId: 'enemy_base',
        targetWaypointId: i === 0 ? 'mid_n' : i % 2 === 1 ? 'a_n' : 'b_n',
        strafeDir: i % 2 === 0 ? 1 : -1,
        strafeTimer: 1.0,
        fireCooldown: 0.5,
        reactionTimer: 0.4,
        engagedTargetId: null,
        walkPhase: Math.random() * 6,
        kills: 0,
        deaths: 0,
        shotsFired: 0,
        shotsHit: 0,
        headshots: 0,
        rig,
      });
    }
  }

  private resetRoundEntities(): void {
    this.effects.clear();
    this.abilities.clear();
    this.weapon.resetAll();

    // Player spawn facing North straight down Mid Arch!
    this.playerPos = { ...this.map.allySpawns[0] };
    this.playerVelY = 0;
    this.playerYaw = 0; // Look toward -Z (North)
    this.playerPitch = -0.02;
    this.playerEyeHeight = 1.62;
    this.onGround = true;
    this.playerMaxArmor = this.playerAgentId === 'shade' ? 75 : 50;
    this.playerHp = this.playerMaxHp;
    this.playerHpGhost = this.playerMaxHp;
    this.playerArmor = this.playerMaxArmor;
    this.playerAlive = true;
    this.damageVignette = 0;
    this.flashBlindAmount = 0;
    this.ability1Cd = 0;
    this.ability2Cd = 0;
    this.roundTimer = 95;
    this.roundBanner = '';

    // Reset bots
    let allyIdx = 1;
    let enemyIdx = 0;
    for (const bot of this.bots) {
      const sp = bot.team === 'ally' ? this.map.allySpawns[allyIdx++] : this.map.enemySpawns[enemyIdx++];
      bot.pos = { ...sp };
      bot.yaw = bot.team === 'ally' ? Math.PI : 0;
      bot.hp = 100;
      bot.armor = 50;
      bot.alive = true;
      bot.koTimer = 0;
      bot.hitFlashTimer = 0;
      bot.blindTimer = 0;
      bot.engagedTargetId = null;
      bot.rig.bodyGroup.rotation.x = 0;
      bot.rig.bodyGroup.position.y = 0;
      bot.rig.shadowDisc.visible = true;
      bot.rig.reconHalo.visible = false;
      bot.currentWaypointId = bot.team === 'ally' ? 'ally_base' : 'enemy_base';
      if (bot.team === 'ally') {
        bot.targetWaypointId = allyIdx === 2 ? 'a_s' : allyIdx === 3 ? 'a_s' : allyIdx === 4 ? 'b_s' : 'b_s';
      } else {
        bot.targetWaypointId = enemyIdx === 1 ? 'mid_n' : enemyIdx % 2 === 0 ? 'a_n' : 'b_n';
      }
      bot.rig.root.position.set(bot.pos.x, bot.pos.y, bot.pos.z);
      bot.rig.root.rotation.y = bot.yaw;
    }
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state =
      next === 'round_end' ? 'playing' : next;
    if (next === 'playing') {
      this.viewmodel.root.visible = this.playerAlive;
      this.input.clearHeldInputs();
    } else {
      this.input.exitPointerLock();
      this.input.clearHeldInputs();
      if (next === 'title') {
        this.viewmodel.root.visible = false;
      }
    }
    this.emitHud();
  }

  public startNewMatch(agentId?: AgentId): void {
    this.audio.unlock();
    this.audio.playUiClick();
    if (agentId) this.playerAgentId = agentId;
    this.round = 1;
    this.allyScore = 0;
    this.enemyScore = 0;
    this.lastRoundWinner = null;
    this.matchWinner = null;
    this.killFeed = [];
    this.playerKills = 0;
    this.playerDeaths = 0;
    this.playerShotsFired = 0;
    this.playerShotsHit = 0;
    this.playerHeadshots = 0;
    for (const b of this.bots) {
      b.kills = 0;
      b.deaths = 0;
      b.shotsFired = 0;
      b.shotsHit = 0;
      b.headshots = 0;
    }
    this.resetRoundEntities();
    this.setPhase('playing');
  }

  public setAgent(agentId: AgentId): void {
    this.playerAgentId = agentId;
    this.audio.unlock();
    this.audio.playUiClick();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  public returnToTitle(): void {
    this.audio.playUiClick();
    this.resetRoundEntities();
    this.setPhase('title');
  }

  public updateSettings(next: SettingsState): void {
    this.settings = { ...next };
    this.audio.updateVolumes(this.settings);
    this.renderer.setPixelRatio(this.computePixelRatio());
    const enableShadows = !this.isSoftwareGl && this.settings.dynamicShadows && this.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;
    this.emitHud();
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTotal += dt;

    // FPS tracker
    this.fpsSamples++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    // Ambient palm sway & sea ripple shimmer
    for (let i = 0; i < this.map.palmCrowns.length; i++) {
      this.map.palmCrowns[i].rotation.z = Math.sin(this.elapsedTotal * 0.9 + i * 1.1) * 0.04;
    }
    this.map.seaMesh.position.y = -2.1 + Math.sin(this.elapsedTotal * 0.6) * 0.08;

    if (this.phase === 'title') {
      this.updateTitleCamera();
    } else if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updatePlaying(dt);
      }
      this.effects.update(dt);
      this.abilities.update(dt, (pos) => this.handleFlashDetonate(pos));
    } else if (this.phase === 'round_end') {
      this.roundEndTimer -= dt;
      this.effects.update(dt);
      this.abilities.update(dt, (pos) => this.handleFlashDetonate(pos));
      if (this.roundEndTimer <= 0) {
        const winner = evaluateMatchWinner(this.allyScore, this.enemyScore, ROUNDS_TO_WIN);
        if (winner) {
          this.matchWinner = winner;
          this.setPhase('gameover');
        } else {
          this.round++;
          this.resetRoundEntities();
          this.setPhase('playing');
        }
      }
    }

    this.renderer.render(this.scene, this.camera);

    // Emit HUD updates throttled (~15Hz)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateTitleCamera(): void {
    const t = this.elapsedTotal * 0.14;
    const radius = 32;
    this.camera.position.set(
      Math.sin(t) * radius * 0.85,
      14.5 + Math.sin(t * 1.4) * 1.8,
      12 + Math.cos(t) * radius * 0.65,
    );
    this.camera.lookAt(0, 2.2, -4);
    // Keep bots idling visibly in the fortress during the flyover
    for (const bot of this.bots) {
      bot.walkPhase += 0.015;
      bot.rig.bodyGroup.position.y = Math.sin(bot.walkPhase) * 0.018;
    }
  }

  private updatePlaying(dt: number): void {
    const inp = this.input.consume();

    if (inp.pauseQueued) {
      this.setPhase('paused');
      return;
    }

    // Round countdown
    this.roundTimer = Math.max(0, this.roundTimer - dt);

    // Cooldowns & decay timers
    this.ability1Cd = Math.max(0, this.ability1Cd - dt);
    this.ability2Cd = Math.max(0, this.ability2Cd - dt);
    this.damageVignette = THREE.MathUtils.damp(this.damageVignette, 0, 5.5, dt);
    this.flashBlindAmount = Math.max(0, this.flashBlindAmount - dt * 0.55);
    this.screenShake = THREE.MathUtils.damp(this.screenShake, 0, 12, dt);
    this.playerHpGhost = THREE.MathUtils.damp(this.playerHpGhost, this.playerHp, 3.2, dt);
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer -= dt;
      if (this.hitmarkerTimer <= 0) this.hitmarkerKind = 'none';
    }

    const activeDef = WEAPONS[this.weapon.slot];
    const agentDef = AGENTS[this.playerAgentId];

    // Look rotation (touch + mouse) with optional subtle aim-assist magnetism
    const sensBase = 0.0024 * this.settings.lookSensitivity * (inp.ads ? this.settings.adsSensitivity : 1.0);
    let dx = inp.lookDeltaX * sensBase;
    let dy = inp.lookDeltaY * sensBase;

    if (this.settings.aimAssist && (Math.abs(inp.lookDeltaX) > 0.2 || inp.firing)) {
      const mag = this.computeAimAssistPull();
      dx += mag.yaw * dt * 2.2;
      dy += mag.pitch * dt * 1.4;
    }

    this.playerYaw -= dx;
    this.playerPitch = Math.max(-1.42, Math.min(1.42, this.playerPitch - dy));

    if (this.playerAlive) {
      // Weapon switching
      if (inp.switchSlotQueued !== null) {
        if (this.weapon.switchSlot(inp.switchSlotQueued)) {
          this.audio.playReloadClick('rack');
        }
      } else if (inp.cycleWeaponQueued) {
        const nextSlot = ((this.weapon.slot + 1) % 3) as WeaponSlot;
        this.weapon.switchSlot(nextSlot);
        this.audio.playReloadClick('rack');
      }

      if (inp.reloadQueued) {
        this.weapon.startReload();
      }

      // Movement
      const isMoving = Math.abs(inp.moveX) > 0.05 || Math.abs(inp.moveZ) > 0.05;
      const moveSpeed = calculateMoveSpeed({
        weaponMoveMult: activeDef.moveSpeedMult,
        isSprinting: inp.sprint && inp.moveZ > 0.1,
        isCrouching: inp.crouch,
        isAds: inp.ads,
      });

      _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
      _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

      this.playerPos.x += (_forward.x * inp.moveZ + _right.x * inp.moveX) * moveSpeed * dt;
      this.playerPos.z += (_forward.z * inp.moveZ + _right.z * inp.moveX) * moveSpeed * dt;

      resolveHorizontalCollisions(
        this.playerPos,
        this.map.colliders,
        PLAYER_RADIUS,
        inp.crouch ? PLAYER_HEIGHT_CROUCH : PLAYER_HEIGHT_STAND,
      );
      this.playerPos.x = Math.max(this.map.arenaBounds.minX + 0.8, Math.min(this.map.arenaBounds.maxX - 0.8, this.playerPos.x));
      this.playerPos.z = Math.max(this.map.arenaBounds.minZ + 0.8, Math.min(this.map.arenaBounds.maxZ - 0.8, this.playerPos.z));

      // Jump & gravity
      const floorY = sampleFloorHeight(this.playerPos.x, this.playerPos.z, this.playerPos.y, this.map.colliders);
      if (inp.jumpQueued && this.onGround) {
        this.playerVelY = 7.4;
        this.onGround = false;
      }
      this.playerVelY -= 19.5 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= floorY) {
        this.playerPos.y = floorY;
        this.playerVelY = 0;
        this.onGround = true;
      }

      // Surface-synced footsteps
      if (isMoving && this.onGround) {
        this.footstepAccum += dt * moveSpeed;
        if (this.footstepAccum >= 2.35) {
          this.footstepAccum = 0;
          const surface = Math.abs(this.playerPos.x) < 7 || this.playerPos.x < -14 ? 'stone' : 'sand';
          if (!(this.playerAgentId === 'vex' && inp.crouch)) {
            this.audio.playFootstep(surface);
          }
        }
      }

      // Smooth eye height for crouch
      const targetEye = inp.crouch ? 1.05 : 1.62;
      this.playerEyeHeight = THREE.MathUtils.damp(this.playerEyeHeight, targetEye, 14, dt);

      // Camera positioning + trauma shake
      const shakeAmt = this.screenShake * this.screenShake * 0.08;
      this.camera.position.set(
        this.playerPos.x + (Math.random() - 0.5) * shakeAmt,
        this.playerPos.y + this.playerEyeHeight + (Math.random() - 0.5) * shakeAmt,
        this.playerPos.z,
      );
      this.camera.rotation.set(
        this.playerPitch + (Math.random() - 0.5) * shakeAmt * 0.4,
        this.playerYaw,
        0,
      );

      // Smooth ADS FOV transition
      const targetFov =
        this.settings.fov + (inp.ads && activeDef.kind !== 'melee' ? activeDef.adsFovDelta : 0);
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 14, dt);
      if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }

      // Abilities
      if (inp.ability1Queued && this.ability1Cd <= 0) {
        this.ability1Cd = agentDef.ability1.cooldown;
        this.camera.getWorldDirection(_vecA);
        const smokeColor = this.playerAgentId === 'vex' ? 0x2e6f5b : this.playerAgentId === 'kitsune' ? 0x5c537e : 0x3b424c;
        this.abilities.deploySmoke(
          { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
          { x: _vecA.x, y: _vecA.y, z: _vecA.z },
          agentDef.ability1.duration,
          smokeColor,
        );
        this.audio.playSmokeDeploy();
      }

      if (inp.ability2Queued && this.ability2Cd <= 0) {
        this.ability2Cd = agentDef.ability2.cooldown;
        this.camera.getWorldDirection(_vecA);
        if (agentDef.ability2.id === 'flash') {
          this.abilities.throwFlash(
            { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
            { x: _vecA.x, y: _vecA.y, z: _vecA.z },
          );
          this.audio.playMeleeSlash();
        } else {
          this.abilities.triggerReconPulse(this.playerPos, agentDef.ability2.duration);
          this.audio.playReconPulse();
        }
      }

      // Weapon update & firing
      this.weapon.update(
        dt,
        this.viewmodel,
        isMoving,
        inp.sprint && inp.moveZ > 0.1,
        inp.ads && activeDef.kind !== 'melee',
        (stage) => this.audio.playReloadClick(stage),
      );

      if (inp.firing && this.weapon.fireCooldown <= 0 && !this.weapon.isReloading) {
        this.firePlayerWeapon(isMoving, inp.ads, inp.crouch);
      }

      const spreadSpec = computeShotSpreadAndRecoil({
        weapon: activeDef,
        consecutiveShots: this.weapon.consecutiveShots,
        isMoving,
        isAds: inp.ads,
        isCrouching: inp.crouch,
      });
      this.targetCrosshairSpread = Math.min(28, 3 + spreadSpec.spread * 480);
    } else {
      // Spectate gentle high orbit when eliminated
      this.camera.position.set(
        Math.sin(this.elapsedTotal * 0.25) * 20,
        14,
        Math.cos(this.elapsedTotal * 0.25) * 20,
      );
      this.camera.lookAt(0, 1.5, 0);
      this.viewmodel.root.visible = false;
    }

    // Update all 9 Tactical AI Bots
    this.updateBots(dt);

    // Check round end condition
    const allyAlive =
      (this.playerAlive ? 1 : 0) + this.bots.filter((b) => b.team === 'ally' && b.alive).length;
    const enemyAlive = this.bots.filter((b) => b.team === 'enemy' && b.alive).length;
    const outcome = evaluateRoundOutcome({
      allyAlive,
      enemyAlive,
      roundTimer: this.roundTimer,
    });
    if (outcome) {
      this.lastRoundWinner = outcome;
      if (outcome === 'ally') {
        this.allyScore++;
        this.roundBanner = 'Round Won';
        this.audio.playRoundStinger(true);
      } else {
        this.enemyScore++;
        this.roundBanner = 'Round Lost';
        this.audio.playRoundStinger(false);
      }
      this.roundEndTimer = 2.6;
      this.setPhase('round_end');
    }
  }

  private computeAimAssistPull(): { yaw: number; pitch: number } {
    let bestYaw = 0;
    let bestPitch = 0;
    let bestAngle = 0.085;
    this.camera.getWorldDirection(_vecA);

    for (const bot of this.bots) {
      if (!bot.alive || bot.team !== 'enemy') continue;
      _vecB.set(bot.pos.x - this.camera.position.x, bot.pos.y + 1.35 - this.camera.position.y, bot.pos.z - this.camera.position.z);
      const dist = _vecB.length();
      if (dist > 45 || dist < 1) continue;
      _vecB.normalize();
      const angle = _vecA.angleTo(_vecB);
      if (angle < bestAngle) {
        bestAngle = angle;
        const targetYaw = Math.atan2(-_vecB.x, -_vecB.z);
        const targetPitch = Math.asin(Math.max(-1, Math.min(1, _vecB.y)));
        bestYaw = ((this.playerYaw - targetYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        bestPitch = this.playerPitch - targetPitch;
      }
    }
    return { yaw: bestYaw, pitch: bestPitch };
  }

  private firePlayerWeapon(isMoving: boolean, isAds: boolean, isCrouching: boolean): void {
    const def = WEAPONS[this.weapon.slot];
    this.weapon.fireCooldown = 1 / def.fireRate;

    if (def.kind === 'melee') {
      this.weapon.meleeSwingTimer = 0.28;
      this.audio.playMeleeSlash();
      this.performMeleeStrike(def.damage, def.range);
      return;
    }

    if (this.weapon.ammo[this.weapon.slot] <= 0) {
      this.weapon.startReload();
      return;
    }

    this.weapon.ammo[this.weapon.slot]--;
    this.playerShotsFired++;

    const { spread, recoilPitch, recoilYaw } = computeShotSpreadAndRecoil({
      weapon: def,
      consecutiveShots: this.weapon.consecutiveShots,
      isMoving,
      isAds,
      isCrouching,
    });

    this.weapon.consecutiveShots++;
    this.weapon.recoilResetTimer = 0.34;
    this.weapon.kickOffset = 1.0;
    this.weapon.muzzleFlashTimer = 0.045;
    this.screenShake = Math.min(1, this.screenShake + 0.16);

    if (def.kind === 'rifle') this.audio.playRifleShot(false, 1);
    else this.audio.playPistolShot(false, 1);

    // Apply raycast shot from camera center with computed spread
    this.camera.getWorldDirection(_vecA);
    _vecA.x += (Math.random() - 0.5) * spread * 2;
    _vecA.y += (Math.random() - 0.5) * spread * 2;
    _vecA.z += (Math.random() - 0.5) * spread * 2;
    _vecA.normalize();

    _raycaster.set(this.camera.position, _vecA);
    _raycaster.far = def.range;

    // Gather enemy hitbox meshes + map walls
    const targets: THREE.Object3D[] = [...this.map.bulletMeshes];
    for (const b of this.bots) {
      if (!b.alive || b.team === 'ally') continue;
      targets.push(b.rig.headHitbox, b.rig.bodyHitbox, ...b.rig.limbHitboxes);
    }

    const hits = _raycaster.intersectObjects(targets, false);
    this.viewmodel.muzzleAnchor.getWorldPosition(_vecB);
    this.camera.getWorldDirection(_vecC);
    _right.crossVectors(_vecC, THREE.Object3D.DEFAULT_UP).normalize();
    this.effects.spawnShell(_vecB, _right);

    if (hits.length > 0) {
      const hit = hits[0];
      this.effects.spawnTracer(_vecB, hit.point, false);
      const data = hit.object.userData;
      if (data && data.combatantId) {
        const bot = this.bots.find((b) => b.id === data.combatantId);
        if (bot && bot.alive) {
          const zone = data.zone as 'head' | 'body' | 'limb';
          const dmg = calculateZoneDamage(def.damage, zone);
          const res = applyDamageWithArmor(bot.hp, bot.armor, dmg);
          bot.hp = res.hp;
          bot.armor = res.armor;
          bot.hitFlashTimer = 0.06;
          this.playerShotsHit++;
          if (zone === 'head') this.playerHeadshots++;

          this.effects.spawnSparks(
            hit.point,
            hit.face ? hit.face.normal : new THREE.Vector3(0, 1, 0),
            zone === 'head' ? 12 : 6,
            zone === 'head' ? 0xfacc15 : 0xff6b6b,
          );

          if (res.killed) {
            bot.alive = false;
            bot.deaths++;
            this.playerKills++;
            this.hitmarkerKind = 'kill';
            this.hitmarkerTimer = 0.28;
            this.hitstopTimer = 0.04;
            this.audio.playHitmarker(zone === 'head');
            this.audio.playKillConfirm();
            this.pushKillFeed('You', 'ally', bot.name, 'enemy', def.name, zone === 'head');
          } else {
            this.hitmarkerKind = zone === 'head' ? 'head' : 'body';
            this.hitmarkerTimer = 0.18;
            this.audio.playHitmarker(zone === 'head');
          }
        }
      } else {
        this.effects.spawnSparks(
          hit.point,
          hit.face ? hit.face.normal : new THREE.Vector3(0, 1, 0),
          4,
          0xffd580,
        );
      }
    } else {
      _vecC.copy(this.camera.position).addScaledVector(_vecA, 55);
      this.effects.spawnTracer(_vecB, _vecC, false);
    }

    // Controllable recoil kick
    this.playerPitch = Math.min(1.42, this.playerPitch + recoilPitch);
    this.playerYaw += recoilYaw;

    // Auto-reload when magazine hits zero
    if (this.weapon.ammo[this.weapon.slot] === 0 && this.weapon.reserve[this.weapon.slot] > 0) {
      this.weapon.startReload();
    }
  }

  private performMeleeStrike(damage: number, range: number): void {
    this.camera.getWorldDirection(_vecA);
    let closest: BotEntity | null = null;
    let bestDist = range;
    for (const bot of this.bots) {
      if (!bot.alive || bot.team !== 'enemy') continue;
      _vecB.set(bot.pos.x - this.camera.position.x, bot.pos.y + 1.2 - this.camera.position.y, bot.pos.z - this.camera.position.z);
      const dist = _vecB.length();
      if (dist <= bestDist && _vecA.dot(_vecB.normalize()) > 0.6) {
        bestDist = dist;
        closest = bot;
      }
    }
    if (closest) {
      const res = applyDamageWithArmor(closest.hp, closest.armor, damage);
      closest.hp = res.hp;
      closest.armor = res.armor;
      closest.hitFlashTimer = 0.08;
      this.playerShotsHit++;
      if (res.killed) {
        closest.alive = false;
        closest.deaths++;
        this.playerKills++;
        this.hitmarkerKind = 'kill';
        this.hitmarkerTimer = 0.3;
        this.hitstopTimer = 0.045;
        this.audio.playKillConfirm();
        this.pushKillFeed('You', 'ally', closest.name, 'enemy', 'Reaver Karambit', false);
      } else {
        this.hitmarkerKind = 'body';
        this.hitmarkerTimer = 0.2;
        this.audio.playHitmarker(false);
      }
    }
  }

  private handleFlashDetonate(pos: Vec3): void {
    this.audio.playFlashDetonate();
    // Blind enemies facing detonation
    for (const bot of this.bots) {
      if (!bot.alive || bot.team !== 'enemy') continue;
      const dx = pos.x - bot.pos.x;
      const dy = pos.y - (bot.pos.y + 1.5);
      const dz = pos.z - bot.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 22) {
        bot.blindTimer = 2.6;
      }
    }
    // Slight player flash if looking straight at it very close
    const pd = Math.hypot(pos.x - this.camera.position.x, pos.z - this.camera.position.z);
    if (pd < 12) {
      this.camera.getWorldDirection(_vecA);
      _vecB.set(pos.x - this.camera.position.x, pos.y - this.camera.position.y, pos.z - this.camera.position.z).normalize();
      if (_vecA.dot(_vecB) > 0.65) {
        this.flashBlindAmount = 0.48;
      }
    }
  }

  private checkLOS(from: Vec3, to: Vec3): boolean {
    if (this.abilities.isLineBlockedBySmoke(from, to)) return false;
    _vecA.set(to.x - from.x, to.y - from.y, to.z - from.z);
    const dist = _vecA.length();
    if (dist < 0.2) return true;
    _vecA.divideScalar(dist);
    _raycaster.set(_vecB.set(from.x, from.y, from.z), _vecA);
    _raycaster.far = dist - 0.3;
    const hits = _raycaster.intersectObjects(this.map.bulletMeshes, false);
    return hits.length === 0;
  }

  private updateBots(dt: number): void {
    const reconOn = this.abilities.reconActiveTimer > 0;

    for (const bot of this.bots) {
      bot.rig.reconHalo.visible = reconOn && bot.alive && bot.team === 'enemy';
      if (!bot.alive) {
        updateBotMovementAndAnimation(bot, dt, this.map.colliders, this.map.waypoints, null, false);
        continue;
      }

      // Find nearest visible opposing combatant
      let bestTargetPos: Vec3 | null = null;
      let bestTargetBot: BotEntity | null = null;
      let bestIsPlayer = false;
      let bestDist = 36;
      const botEye = { x: bot.pos.x, y: bot.pos.y + 1.5, z: bot.pos.z };

      if (bot.team === 'enemy' && this.playerAlive) {
        const pd = Math.hypot(this.playerPos.x - bot.pos.x, this.playerPos.z - bot.pos.z);
        const pEye = { x: this.playerPos.x, y: this.playerPos.y + 1.4, z: this.playerPos.z };
        if (pd < bestDist && this.checkLOS(botEye, pEye)) {
          bestDist = pd;
          bestTargetPos = pEye;
          bestIsPlayer = true;
        }
      }

      for (const other of this.bots) {
        if (!other.alive || other.team === bot.team) continue;
        const d = Math.hypot(other.pos.x - bot.pos.x, other.pos.z - bot.pos.z);
        if (d < bestDist) {
          const oEye = { x: other.pos.x, y: other.pos.y + 1.35, z: other.pos.z };
          if (this.checkLOS(botEye, oEye)) {
            bestDist = d;
            bestTargetPos = oEye;
            bestTargetBot = other;
            bestIsPlayer = false;
          }
        }
      }

      const hasLOS = bestTargetPos !== null && bot.blindTimer <= 0;
      updateBotMovementAndAnimation(
        bot,
        dt,
        this.map.colliders,
        this.map.waypoints,
        bestTargetPos,
        hasLOS,
      );

      // Keep bots from overlapping the player's first-person camera
      if (this.playerAlive) {
        const sdx = bot.pos.x - this.playerPos.x;
        const sdz = bot.pos.z - this.playerPos.z;
        const sdist = Math.hypot(sdx, sdz);
        const minSep = 1.45;
        if (sdist < minSep && sdist > 0.001) {
          const push = (minSep - sdist);
          bot.pos.x += (sdx / sdist) * push;
          bot.pos.z += (sdz / sdist) * push;
          bot.rig.root.position.set(bot.pos.x, bot.pos.y, bot.pos.z);
        }
      }

      if (hasLOS && bestTargetPos && bot.fireCooldown <= 0) {
        bot.reactionTimer -= dt;
        if (bot.reactionTimer <= 0) {
          bot.fireCooldown = 0.24 + Math.random() * 0.24;
          bot.shotsFired++;
          bot.rig.gunMuzzle.getWorldPosition(_vecB);
          _vecC.set(bestTargetPos.x, bestTargetPos.y, bestTargetPos.z);
          // Realistic tactical bot spread
          const miss = bestDist * 0.05;
          _vecC.x += (Math.random() - 0.5) * miss;
          _vecC.y += (Math.random() - 0.5) * miss;
          this.effects.spawnTracer(_vecB, _vecC, bot.team === 'enemy');

          const atten = 1 - Math.min(0.9, Math.hypot(bot.pos.x - this.playerPos.x, bot.pos.z - this.playerPos.z) / 55);
          this.audio.playRifleShot(true, atten);

          const hitChance = Math.max(0.18, 0.52 - bestDist * 0.011);
          if (Math.random() < hitChance) {
            bot.shotsHit++;
            const isHead = Math.random() < 0.09;
            if (isHead) bot.headshots++;
            const dmg = isHead ? 28 : 14;
            if (bestIsPlayer) {
              const res = applyDamageWithArmor(this.playerHp, this.playerArmor, dmg);
              this.playerHp = res.hp;
              this.playerArmor = res.armor;
              this.damageVignette = Math.min(1, this.damageVignette + 0.55);
              this.screenShake = Math.min(1, this.screenShake + 0.22);
              if (res.killed) {
                this.playerAlive = false;
                this.playerDeaths++;
                bot.kills++;
                this.pushKillFeed(bot.name, 'enemy', 'You', 'ally', 'Obsidian Rifle', isHead);
              }
            } else if (bestTargetBot) {
              const res = applyDamageWithArmor(bestTargetBot.hp, bestTargetBot.armor, dmg * 1.15);
              bestTargetBot.hp = res.hp;
              bestTargetBot.armor = res.armor;
              bestTargetBot.hitFlashTimer = 0.06;
              if (res.killed) {
                bestTargetBot.alive = false;
                bestTargetBot.deaths++;
                bot.kills++;
                this.pushKillFeed(
                  bot.name,
                  bot.team,
                  bestTargetBot.name,
                  bestTargetBot.team,
                  'Obsidian Rifle',
                  isHead,
                );
              }
            }
          }
        }
      } else {
        bot.reactionTimer = Math.max(0.18, bot.reactionTimer + dt * 0.5);
        bot.reactionTimer = Math.min(0.42, bot.reactionTimer);
      }
    }
  }

  private pushKillFeed(
    killer: string,
    killerTeam: Team,
    victim: string,
    victimTeam: Team,
    weapon: string,
    headshot: boolean,
  ): void {
    this.killFeed.unshift({
      id: this.killFeedSeq++,
      killer,
      killerTeam,
      victim,
      victimTeam,
      weapon,
      headshot,
      time: this.elapsedTotal,
    });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private emitHud(): void {
    const agentDef = AGENTS[this.playerAgentId];
    const weaponDef = WEAPONS[this.weapon.slot];
    const allyAlive =
      (this.playerAlive ? 1 : 0) + this.bots.filter((b) => b.team === 'ally' && b.alive).length;
    const enemyAlive = this.bots.filter((b) => b.team === 'enemy' && b.alive).length;

    // Project wall-revealed enemy markers during active Recon Pulse
    const enemyMarkers: ProjectedEnemyMarker[] = [];
    if (this.abilities.reconActiveTimer > 0 && this.phase === 'playing') {
      for (const b of this.bots) {
        if (!b.alive || b.team !== 'enemy') continue;
        _proj.set(b.pos.x, b.pos.y + 1.35, b.pos.z).project(this.camera);
        if (_proj.z >= -1 && _proj.z <= 1) {
          const sx = (_proj.x * 0.5 + 0.5) * 100;
          const sy = (-_proj.y * 0.5 + 0.5) * 100;
          if (sx >= 2 && sx <= 98 && sy >= 2 && sy <= 98) {
            enemyMarkers.push({
              id: b.id,
              x: sx,
              y: sy,
              distance: Math.round(Math.hypot(b.pos.x - this.playerPos.x, b.pos.z - this.playerPos.z)),
              hpRatio: b.hp / b.maxHp,
            });
          }
        }
      }
    }

    // Minimap normalized entities (-1..1)
    const minimapEntities: MinimapEntity[] = [
      {
        x: this.playerPos.x / 32,
        z: this.playerPos.z / 30,
        team: 'ally',
        isPlayer: true,
        yaw: this.playerYaw,
        spotted: true,
      },
    ];
    const reconOn = this.abilities.reconActiveTimer > 0;
    for (const b of this.bots) {
      if (!b.alive) continue;
      minimapEntities.push({
        x: b.pos.x / 32,
        z: b.pos.z / 30,
        team: b.team,
        isPlayer: false,
        spotted: b.team === 'ally' || reconOn || Math.hypot(b.pos.x - this.playerPos.x, b.pos.z - this.playerPos.z) < 16,
      });
    }

    // Roster stats for scoreboard
    const roster: CombatantStats[] = [
      {
        id: 'player',
        name: `You (${agentDef.name})`,
        agentId: this.playerAgentId,
        team: 'ally',
        isPlayer: true,
        kills: this.playerKills,
        deaths: this.playerDeaths,
        shotsFired: this.playerShotsFired,
        shotsHit: this.playerShotsHit,
        headshots: this.playerHeadshots,
        alive: this.playerAlive,
        hp: this.playerHp,
        armor: this.playerArmor,
      },
      ...this.bots.map((b) => ({
        id: b.id,
        name: b.name,
        agentId: b.agentId,
        team: b.team,
        isPlayer: false,
        kills: b.kills,
        deaths: b.deaths,
        shotsFired: b.shotsFired,
        shotsHit: b.shotsHit,
        headshots: b.headshots,
        alive: b.alive,
        hp: b.hp,
        armor: b.armor,
      })),
    ];

    const reloadProgress =
      this.weapon.isReloading && weaponDef.reloadTime > 0
        ? 1 - Math.max(0, this.weapon.reloadTimer) / weaponDef.reloadTime
        : 0;

    this.onHudUpdate({
      phase: this.phase,
      round: this.round,
      maxRounds: ROUNDS_TO_WIN,
      allyScore: this.allyScore,
      enemyScore: this.enemyScore,
      roundTimer: this.roundTimer,
      roundBanner: this.roundBanner,
      allyAlive,
      enemyAlive,
      hp: Math.round(this.playerHp),
      maxHp: this.playerMaxHp,
      hpGhost: Math.round(this.playerHpGhost),
      armor: Math.round(this.playerArmor),
      maxArmor: this.playerMaxArmor,
      weaponSlot: this.weapon.slot,
      weaponName: weaponDef.name,
      weaponKind: weaponDef.kind,
      ammo: this.weapon.ammo[this.weapon.slot],
      reserveAmmo: this.weapon.reserve[this.weapon.slot],
      isReloading: this.weapon.isReloading,
      reloadProgress,
      isAds: this.input.mouseAds || this.input.touchAds,
      isCrouching: this.input.touchCrouch || this.input.keys.has('KeyC'),
      isSprinting: this.input.joySprint || this.input.keys.has('ShiftLeft'),
      crosshairSpread: this.targetCrosshairSpread,
      hitmarkerKind: this.hitmarkerKind,
      damageVignette: this.damageVignette,
      flashBlindAmount: this.flashBlindAmount,
      ability1Name: agentDef.ability1.name,
      ability1Cooldown: this.ability1Cd,
      ability1MaxCooldown: agentDef.ability1.cooldown,
      ability2Name: agentDef.ability2.name,
      ability2Kind: agentDef.ability2.id === 'flash' ? 'flash' : 'recon',
      ability2Cooldown: this.ability2Cd,
      ability2MaxCooldown: agentDef.ability2.cooldown,
      reconActive: reconOn,
      reconRemaining: this.abilities.reconActiveTimer,
      enemyMarkers,
      minimapEntities,
      killFeed: this.killFeed.filter((k) => this.elapsedTotal - k.time < 7),
      roster,
      playerAgentId: this.playerAgentId,
      fps: this.currentFps,
      lastRoundWinner: this.lastRoundWinner,
      matchWinner: this.matchWinner,
      isTouchDevice: this.isTouchDevice,
      pointerLocked: this.input.pointerLocked,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.unbindInput?.();
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.mats.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
