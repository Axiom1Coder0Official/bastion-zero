import React, { useRef, useState } from 'react';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot, SettingsState, WeaponSlot } from '../game/types';
import type { InputController } from '../game/controls';
import { SpriteIcon } from './SpriteIcon';

interface HudOverlayProps {
  hud: HudSnapshot;
  settings: SettingsState;
  input: InputController;
  onPause: () => void;
  onToggleMute: () => void;
  isMuted: boolean;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function HudOverlay({
  hud,
  settings,
  input,
  onPause,
  onToggleMute,
  isMuted,
}: HudOverlayProps) {
  const [joyVisual, setJoyVisual] = useState<{
    active: boolean;
    baseX: number;
    baseY: number;
    dx: number;
    dy: number;
    sprint: boolean;
  }>({ active: false, baseX: 0, baseY: 0, dx: 0, dy: 0, sprint: false });

  const joyTouchId = useRef<number | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const fireTouchId = useRef<number | null>(null);
  const fireLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const maxJoyRadius = 52;
  const flip = settings.leftHandedHud;

  // Floating dynamic joystick handlers
  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    joyTouchId.current = t.identifier;
    setJoyVisual({
      active: true,
      baseX: t.clientX,
      baseY: t.clientY,
      dx: 0,
      dy: 0,
      sprint: false,
    });
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== joyTouchId.current) continue;
      let dx = t.clientX - joyVisual.baseX;
      let dy = t.clientY - joyVisual.baseY;
      const dist = Math.hypot(dx, dy);
      const sprint = dist > maxJoyRadius * 0.92 && dy < -15;
      if (dist > maxJoyRadius) {
        dx = (dx / dist) * maxJoyRadius;
        dy = (dy / dist) * maxJoyRadius;
      }
      input.joyX = dx / maxJoyRadius;
      input.joyY = dy / maxJoyRadius;
      input.joySprint = sprint;
      setJoyVisual((prev) => ({ ...prev, dx, dy, sprint }));
    }
  };

  const handleJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        input.joyX = 0;
        input.joyY = 0;
        input.joySprint = false;
        setJoyVisual((prev) => ({ ...prev, active: false, dx: 0, dy: 0, sprint: false }));
      }
    }
  };

  // Acceleration-free right touch-drag camera look
  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== lookTouchId.current) continue;
      input.addTouchLook(
        (t.clientX - lookLast.current.x) * 1.45,
        (t.clientY - lookLast.current.y) * 1.45,
      );
      lookLast.current = { x: t.clientX, y: t.clientY };
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  // Primary Fire button supporting simultaneous camera tracking while holding fire!
  const handleFireStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    fireTouchId.current = t.identifier;
    fireLast.current = { x: t.clientX, y: t.clientY };
    input.touchFire = true;
  };
  const handleFireMove = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== fireTouchId.current) continue;
      input.addTouchLook(
        (t.clientX - fireLast.current.x) * 1.25,
        (t.clientY - fireLast.current.y) * 1.25,
      );
      fireLast.current = { x: t.clientX, y: t.clientY };
    }
  };
  const handleFireEnd = (e: React.TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    fireTouchId.current = null;
    input.touchFire = false;
  };

  const hitColor =
    hud.hitmarkerKind === 'head' || hud.hitmarkerKind === 'kill'
      ? '#facc15'
      : '#f2f0eb';

  const gap = Math.max(3, Math.round(hud.crosshairSpread));
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.hpGhost / hud.maxHp) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / hud.maxArmor) * 100));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Touch-only invisible steering & camera drag zones (below buttons) */}
      <div
        className={`absolute top-14 bottom-0 w-1/2 pointer-events-auto md:pointer-events-none ${
          flip ? 'right-0' : 'left-0'
        }`}
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      />
      <div
        className={`absolute top-14 bottom-0 w-1/2 pointer-events-auto md:pointer-events-none ${
          flip ? 'left-0' : 'right-0'
        }`}
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Dynamic Floating Virtual Joystick graphic */}
      {joyVisual.active && (
        <div
          className="fixed pointer-events-none z-20"
          style={{
            left: joyVisual.baseX - 58,
            top: joyVisual.baseY - 58,
            width: 116,
            height: 116,
          }}
        >
          <div
            className={`w-full h-full rounded-full border-2 ${
              joyVisual.sprint
                ? 'border-[#35d49a] bg-[#35d49a]/15'
                : 'border-[#f2f0eb]/40 bg-[#0e151b]/35'
            }`}
          />
          <div
            className="absolute w-11 h-11 rounded-full bg-[#f2f0eb]/75 border border-[#0e151b]/50"
            style={{
              left: 36 + joyVisual.dx,
              top: 36 + joyVisual.dy,
            }}
          />
          {joyVisual.sprint && (
            <div className="absolute -top-5 inset-x-0 text-center text-[10px] font-bold uppercase text-[#35d49a] hud-text-shadow">
              Sprint
            </div>
          )}
        </div>
      )}

      {/* Damage & Low-HP Vignette */}
      {(hud.damageVignette > 0.04 || hud.hp < 35) && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px rgba(235, 58, 62, ${Math.min(
              0.68,
              hud.damageVignette * 0.55 + (hud.hp < 35 ? 0.25 : 0),
            )})`,
          }}
        />
      )}

      {/* Flashblind overlay */}
      {hud.flashBlindAmount > 0.02 && (
        <div
          className="absolute inset-0 pointer-events-none bg-[#f8fafc]"
          style={{ opacity: Math.min(0.92, hud.flashBlindAmount) }}
        />
      )}

      {/* Recon wall-reveal projected markers */}
      {hud.enemyMarkers.map((m) => (
        <div
          key={m.id}
          className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${m.x}%`, top: `${m.y}%` }}
        >
          <div className="w-7 h-7 border-2 border-[#a78bfa] rotate-45 shadow-[0_0_8px_rgba(167,139,250,0.75)]" />
          <div className="text-[10px] font-mono-num text-[#e9d5ff] text-center mt-1 hud-text-shadow">
            {m.distance}m
          </div>
        </div>
      ))}

      {/* === TOP CENTER: MATCH STATUS BAR === */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-[#0e151b]/82 border border-[#f2f0eb]/15 rounded px-4 py-1.5">
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <span
                key={i}
                className={`w-2 h-3.5 rounded-[1px] ${
                  i < hud.allyAlive ? 'bg-[#35d49a]' : 'bg-[#f2f0eb]/15'
                }`}
              />
            ))}
          </div>
          <span className="font-mono-num text-xl font-bold text-[#35d49a] w-6 text-center">
            {hud.allyScore}
          </span>
        </div>

        <div className="flex flex-col items-center px-2 border-x border-[#f2f0eb]/15">
          <span className="font-mono-num text-base font-bold text-[#f2f0eb] leading-none">
            {formatTimer(hud.roundTimer)}
          </span>
          <span className="text-[9px] uppercase tracking-wider text-[#9cb0be]">
            R{hud.round}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono-num text-xl font-bold text-[#ff5c5e] w-6 text-center">
            {hud.enemyScore}
          </span>
          <div className="flex gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <span
                key={i}
                className={`w-2 h-3.5 rounded-[1px] ${
                  i < hud.enemyAlive ? 'bg-[#ff5c5e]' : 'bg-[#f2f0eb]/15'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* === TOP LEFT: COMPACT COASTAL FORTRESS MINIMAP + OPTIONAL FPS === */}
      <div className="absolute top-3 left-3 flex flex-col gap-1.5">
        <div className="relative w-24 h-20 md:w-28 md:h-24 bg-[#0e151b]/82 border border-[#f2f0eb]/18 rounded overflow-hidden">
          {/* Mid lane + Site A + Site B schematic */}
          <div className="absolute left-[40%] top-[6%] w-[20%] h-[88%] bg-[#c9b89b]/20" />
          <div className="absolute left-[6%] top-[34%] w-[26%] h-[28%] bg-[#35d49a]/20 border border-[#35d49a]/40" />
          <div className="absolute right-[6%] top-[34%] w-[26%] h-[28%] bg-[#f59e0b]/20 border border-[#f59e0b]/40" />
          <span className="absolute left-[14%] top-[40%] text-[8px] font-bold text-[#35d49a]">A</span>
          <span className="absolute right-[14%] top-[40%] text-[8px] font-bold text-[#f59e0b]">B</span>
          {hud.minimapEntities.map((ent, idx) =>
            ent.spotted ? (
              <span
                key={idx}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${(ent.x * 0.44 + 0.5) * 100}%`,
                  top: `${(ent.z * 0.44 + 0.5) * 100}%`,
                  width: ent.isPlayer ? 7 : 5,
                  height: ent.isPlayer ? 7 : 5,
                  backgroundColor: ent.isPlayer
                    ? '#f2f0eb'
                    : ent.team === 'ally'
                      ? '#35d49a'
                      : '#ff5c5e',
                }}
              />
            ) : null,
          )}
        </div>
        {settings.showFps && (
          <div className="font-mono-num text-[11px] font-semibold text-[#35d49a] hud-text-shadow">
            {hud.fps} FPS
          </div>
        )}
      </div>

      {/* === TOP RIGHT: UTILITY BUTTONS & KILLFEED === */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="w-9 h-9 flex items-center justify-center rounded bg-[#0e151b]/82 border border-[#f2f0eb]/18 text-[#f2f0eb] hover:bg-[#1e2c38] cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game"
            className="w-9 h-9 flex items-center justify-center rounded bg-[#0e151b]/82 border border-[#f2f0eb]/18 text-[#f2f0eb] hover:bg-[#1e2c38] cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        <div className="hidden sm:flex flex-col items-end gap-1">
          {hud.killFeed.map((k) => (
            <div
              key={k.id}
              className="flex items-center gap-1.5 bg-[#0e151b]/75 px-2.5 py-0.5 rounded text-[11px] hud-text-shadow"
            >
              <span className={k.killerTeam === 'ally' ? 'text-[#35d49a] font-semibold' : 'text-[#ff5c5e] font-semibold'}>
                {k.killer}
              </span>
              <span className="text-[#9cb0be] text-[10px]">
                {k.headshot ? 'HS' : '×'}
              </span>
              <span className={k.victimTeam === 'ally' ? 'text-[#35d49a]' : 'text-[#ff5c5e]'}>
                {k.victim}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* === CENTER DYNAMIC CROSSHAIR & HITMARKER === */}
      {hud.phase === 'playing' && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="w-[3px] h-[3px] rounded-full bg-[#35d49a] shadow-[0_0_2px_#000]" />
          <span
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-[7px] bg-[#f2f0eb]"
            style={{ bottom: gap }}
          />
          <span
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-[7px] bg-[#f2f0eb]"
            style={{ top: gap }}
          />
          <span
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-[7px] bg-[#f2f0eb]"
            style={{ right: gap }}
          />
          <span
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-[7px] bg-[#f2f0eb]"
            style={{ left: gap }}
          />

          {/* Hitmarker X */}
          {hud.hitmarkerKind !== 'none' && (
            <svg
              viewBox="0 0 32 32"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8"
            >
              <g stroke={hitColor} strokeWidth={hud.hitmarkerKind === 'head' ? 2.8 : 2} strokeLinecap="round">
                <line x1="6" y1="6" x2="11" y2="11" />
                <line x1="26" y1="6" x2="21" y2="11" />
                <line x1="6" y1="26" x2="11" y2="21" />
                <line x1="26" y1="26" x2="21" y2="21" />
              </g>
            </svg>
          )}

          {hud.isReloading && (
            <div className="absolute left-1/2 top-8 -translate-x-1/2 w-16 h-1 bg-[#0e151b]/70 rounded overflow-hidden">
              <div
                className="h-full bg-[#35d49a]"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* === ROUND END BANNER === */}
      {hud.phase === 'round_end' && (
        <div className="fixed inset-x-0 top-1/3 flex flex-col items-center pointer-events-none">
          <div
            className={`font-display text-5xl font-bold uppercase tracking-widest hud-text-shadow ${
              hud.lastRoundWinner === 'ally' ? 'text-[#35d49a]' : 'text-[#ff5c5e]'
            }`}
          >
            {hud.roundBanner}
          </div>
          <div className="font-mono-num text-lg text-[#f2f0eb] hud-text-shadow">
            {hud.allyScore} — {hud.enemyScore}
          </div>
        </div>
      )}

      {/* === BOTTOM HEALTH & ARMOR CLUSTER === */}
      <div
        className={`absolute bottom-3 ${
          flip ? 'right-3 items-end' : 'left-3 items-start'
        } flex flex-col gap-1.5 bg-[#0e151b]/82 border border-[#f2f0eb]/15 rounded px-3.5 py-2 min-w-[168px]`}
      >
        <div className="w-full flex items-baseline justify-between gap-4">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[10px] uppercase text-[#9cb0be]">HP</span>
            <span
              className={`font-mono-num text-2xl font-bold leading-none ${
                hud.hp < 35 ? 'text-[#ff5c5e]' : 'text-[#f2f0eb]'
              }`}
            >
              {hud.hp}
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-[10px] uppercase text-[#67e8f9]">AP</span>
            <span className="font-mono-num text-sm font-semibold text-[#67e8f9]">
              {hud.armor}
            </span>
          </div>
        </div>
        <div className="relative w-full h-2 bg-[#1c2730] rounded-sm overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-[#ff5c5e]/70"
            style={{ width: `${ghostPct}%` }}
          />
          <div
            className={`absolute inset-y-0 left-0 ${
              hud.hp < 35 ? 'bg-[#ff5c5e]' : 'bg-[#35d49a]'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
        <div className="w-full h-1 bg-[#1c2730] rounded-sm overflow-hidden">
          <div className="h-full bg-[#67e8f9]" style={{ width: `${armorPct}%` }} />
        </div>
      </div>

      {/* === BOTTOM WEAPON & AMMO CLUSTER === */}
      <div
        className={`absolute bottom-3 ${
          flip ? 'left-3 items-start' : 'right-3 items-end'
        } flex flex-col gap-1 bg-[#0e151b]/82 border border-[#f2f0eb]/15 rounded px-3.5 py-2 pointer-events-auto`}
      >
        <div className="flex items-center gap-1.5">
          {([0, 1, 2] as WeaponSlot[]).map((slot) => (
            <button
              key={slot}
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                input.queueSwitchWeapon(slot);
              }}
              className={`px-2 py-0.5 text-[10px] font-mono-num rounded cursor-pointer ${
                hud.weaponSlot === slot
                  ? 'bg-[#35d49a] text-[#091214] font-bold'
                  : 'bg-[#1a2530] text-[#9cb0be] hover:text-[#f2f0eb]'
              }`}
            >
              {slot + 1}
            </button>
          ))}
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-mono-num text-2xl font-bold text-[#f2f0eb] leading-none">
            {hud.weaponKind === 'melee' ? '∞' : hud.ammo}
          </span>
          {hud.weaponKind !== 'melee' && (
            <span className="font-mono-num text-xs text-[#9cb0be]">
              / {hud.reserveAmmo}
            </span>
          )}
        </div>
        <div className="text-[11px] font-medium text-[#c9d6df] leading-none">
          {hud.weaponName}
        </div>
      </div>

      {/* === CLAW-OPTIMIZED MOBILE TOUCH ACTION BUTTONS (USING USER'S 3x3 ICON SHEET) === */}
      <div
        className={`fixed bottom-24 ${
          flip ? 'left-4' : 'right-4'
        } z-20 flex flex-col items-end gap-2 pointer-events-none ${
          hud.isTouchDevice ? 'opacity-100' : 'opacity-90'
        }`}
      >
        {/* Row 1: Abilities + Switch */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Ability 1: ${hud.ability1Name}`}
            onClick={(e) => {
              e.currentTarget.blur();
              input.queueAbility1();
            }}
            className="relative touch-btn rounded-full cursor-pointer"
          >
            <SpriteIcon
              name="ability1"
              size={44}
              accentColor={hud.ability1Cooldown > 0 ? 'rgba(156,176,190,0.4)' : '#35d49a'}
              className={hud.ability1Cooldown > 0 ? 'opacity-45 grayscale' : ''}
            />
            {hud.ability1Cooldown > 0 ? (
              <span className="absolute inset-0 flex items-center justify-center font-mono-num text-xs font-bold text-[#f2f0eb] hud-text-shadow">
                {Math.ceil(hud.ability1Cooldown)}
              </span>
            ) : (
              <span className="absolute -bottom-1 right-0 text-[9px] font-bold bg-[#0e151b] px-1 rounded text-[#35d49a]">
                E
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={`Ability 2: ${hud.ability2Name}`}
            onClick={(e) => {
              e.currentTarget.blur();
              input.queueAbility2();
            }}
            className="relative touch-btn rounded-full cursor-pointer"
          >
            <SpriteIcon
              name="ability2"
              size={44}
              className={hud.ability2Cooldown > 0 ? 'opacity-45 grayscale' : ''}
            />
            {hud.ability2Cooldown > 0 ? (
              <span className="absolute inset-0 flex items-center justify-center font-mono-num text-xs font-bold text-[#f2f0eb] hud-text-shadow">
                {Math.ceil(hud.ability2Cooldown)}
              </span>
            ) : (
              <span className="absolute -bottom-1 right-0 text-[9px] font-bold bg-[#0e151b] px-1 rounded text-[#67e8f9]">
                F
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Switch weapon"
            onClick={(e) => {
              e.currentTarget.blur();
              input.queueSwitchWeapon();
            }}
            className="touch-btn rounded-full cursor-pointer"
          >
            <SpriteIcon name="switch" size={44} />
          </button>
        </div>

        {/* Row 2: Reload, Jump, Crouch, ADS */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Reload weapon"
            onClick={(e) => {
              e.currentTarget.blur();
              input.queueReload();
            }}
            className="touch-btn rounded-full cursor-pointer"
          >
            <SpriteIcon name="reload" size={42} />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Crouch"
            data-active={hud.isCrouching}
            onClick={(e) => {
              e.currentTarget.blur();
              input.toggleTouchCrouch();
            }}
            className="touch-btn rounded-full cursor-pointer"
          >
            <SpriteIcon
              name="crouch"
              size={42}
              accentColor={hud.isCrouching ? '#35d49a' : undefined}
            />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Jump"
            onClick={(e) => {
              e.currentTarget.blur();
              input.queueJump();
            }}
            className="touch-btn rounded-full cursor-pointer"
          >
            <SpriteIcon name="jump" size={42} />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Aim down sights"
            data-active={hud.isAds}
            onClick={(e) => {
              e.currentTarget.blur();
              input.toggleTouchAds();
            }}
            className="touch-btn rounded-full cursor-pointer"
          >
            <SpriteIcon
              name="aim"
              size={46}
              accentColor={hud.isAds ? '#35d49a' : undefined}
            />
          </button>

          {/* Primary Fire Button supporting simultaneous drag tracking */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="Fire weapon"
            onTouchStart={handleFireStart}
            onTouchMove={handleFireMove}
            onTouchEnd={handleFireEnd}
            onTouchCancel={handleFireEnd}
            onMouseDown={(e) => {
              e.stopPropagation();
              input.touchFire = true;
            }}
            onMouseUp={(e) => {
              e.stopPropagation();
              input.touchFire = false;
            }}
            onMouseLeave={() => {
              input.touchFire = false;
            }}
            className="touch-btn rounded-full cursor-pointer"
          >
            <SpriteIcon name="fire" size={62} accentColor="#f59e0b" />
          </button>
        </div>
      </div>

      {/* Recon Active indicator */}
      {hud.reconActive && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 text-xs font-semibold uppercase tracking-wider text-[#a78bfa] hud-text-shadow">
          Recon Active · {hud.reconRemaining.toFixed(1)}s
        </div>
      )}
    </div>
  );
}
