import React from 'react';
import { BearFestivalTheme } from '../utils/bearFestivals';

interface FestivalAmbientBackdropProps {
  festival: BearFestivalTheme;
}

const AMBIENT_POSITIONS: {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  sizeClass: string;
  delay: string;
  opacity: number;
}[] = [
  { top: '7%', left: '6%', sizeClass: 'text-2xl @tablet:text-3xl', delay: '0s', opacity: 0.34 },
  { top: '12%', right: '8%', sizeClass: 'text-xl @tablet:text-2xl', delay: '1.1s', opacity: 0.3 },
  { top: '28%', left: '12%', sizeClass: 'text-lg @tablet:text-xl', delay: '2.2s', opacity: 0.24 },
  { top: '34%', right: '11%', sizeClass: 'text-2xl @tablet:text-3xl', delay: '0.7s', opacity: 0.32 },
  { bottom: '22%', left: '7%', sizeClass: 'text-xl @tablet:text-2xl', delay: '1.8s', opacity: 0.28 },
  { bottom: '18%', right: '7%', sizeClass: 'text-2xl @tablet:text-3xl', delay: '2.9s', opacity: 0.34 },
  { bottom: '8%', left: '18%', sizeClass: 'text-lg @tablet:text-xl', delay: '0.4s', opacity: 0.24 },
  { bottom: '9%', right: '20%', sizeClass: 'text-lg @tablet:text-xl', delay: '1.5s', opacity: 0.24 },
];

export const FestivalAmbientBackdrop: React.FC<FestivalAmbientBackdropProps> = ({ festival }) => {
  const symbols = festival.palette.ambientSymbols;
  if (festival.id === 'normal' || symbols.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none fixed inset-0 overflow-hidden z-0"
    >
      {AMBIENT_POSITIONS.map((pos, idx) => {
        const symbol = symbols[idx % symbols.length];
        return (
          <span
            key={`${festival.id}-amb-${idx}`}
            className={`absolute animate-festival-ambient ${pos.sizeClass}`}
            style={{
              top: pos.top,
              bottom: pos.bottom,
              left: pos.left,
              right: pos.right,
              opacity: pos.opacity,
              animationDelay: pos.delay,
              color: festival.palette.ambientTintHex,
            }}
          >
            {symbol}
          </span>
        );
      })}
    </div>
  );
};
