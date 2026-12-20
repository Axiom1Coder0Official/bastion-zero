import { ASSETS } from '../game/types';

export type HudSpriteName =
  | 'fire'
  | 'aim'
  | 'reload'
  | 'ability1'
  | 'ability2'
  | 'switch'
  | 'jump'
  | 'crouch';

// Exact grid indices on the user's 736x736 3x3 monochrome tactical icon sheet
const SPRITE_POS: Record<Exclude<HudSpriteName, 'ability2'>, string> = {
  fire: '8.5% 8.5%',
  aim: '50% 8.5%',
  reload: '91.5% 8.5%',
  ability1: '8.5% 50%',
  switch: '91.5% 50%',
  jump: '8.5% 91.5%',
  crouch: '50% 91.5%',
};

interface SpriteIconProps {
  name: HudSpriteName;
  size?: number;
  className?: string;
  accentColor?: string;
}

export function SpriteIcon({
  name,
  size = 52,
  className = '',
  accentColor,
}: SpriteIconProps) {
  if (name === 'ability2') {
    // Ability 2 showcases the user's tactical wrist-visor gauntlet attachment inside a circular frame
    return (
      <div
        className={`relative rounded-full overflow-hidden border-2 border-[#67e8f9]/70 bg-[#152028] shadow-md ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={ASSETS.gauntletRef}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover scale-125"
        />
        <div
          className="absolute inset-0 rounded-full ring-inset ring-2 ring-[#0e151b]/60"
          aria-hidden="true"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative rounded-full overflow-hidden shadow-md border ${className}`}
      style={{
        width: size,
        height: size,
        borderColor: accentColor || 'rgba(242, 240, 235, 0.35)',
        backgroundImage: `url(${ASSETS.hudSpriteSheet})`,
        backgroundSize: '392% 392%',
        backgroundPosition: SPRITE_POS[name],
        backgroundRepeat: 'no-repeat',
      }}
      aria-hidden="true"
    />
  );
}
