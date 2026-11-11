import type { HeroId, HeroRef } from '../adapter/types';
import vabes from '../heroes/01-vabes.svg';
import ada from '../heroes/03-ada.svg';
import ori from '../heroes/04-ori.svg';
import evi from '../heroes/05-evi.svg';
import pip from '../heroes/07-pip.svg';
import adam from '../heroes/09-adam.svg';

/** The owner's hero art, inlined as data URIs by the single-file build. */
const HERO_SRC: Record<HeroId, string> = {
  '01-vabes': vabes,
  '03-ada': ada,
  '04-ori': ori,
  '05-evi': evi,
  '07-pip': pip,
  '09-adam': adam,
};

export const HUB_HERO: HeroRef = { id: '01-vabes', name: 'Vabes', initial: 'V' };

interface AvatarProps {
  hero: HeroRef;
  size?: number;
  className?: string;
}

export function Avatar({ hero, size = 44, className }: AvatarProps) {
  return (
    <span
      className={`gx-avatar${hero.id ? ` gx-avatar--${hero.id}` : ''}${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {hero.id ? (
        <img className="gx-avatar__img" src={HERO_SRC[hero.id]} alt="" draggable={false} decoding="async" />
      ) : (
        <span className="gx-avatar__initial">{hero.initial}</span>
      )}
    </span>
  );
}
