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

interface SnowflakeSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  sway: string;
  opacity: number;
  kind: 'crystal' | 'dot';
  color: string;
  stroke: string;
}

const CHRISTMAS_SNOWFLAKES: SnowflakeSpec[] = [
  { left: '3%', size: 20, duration: '11s', delay: '-2.1s', sway: '16px', opacity: 0.78, kind: 'crystal', color: '#E0F2FE', stroke: '#7DD3FC' },
  { left: '7%', size: 10, duration: '14s', delay: '-9.4s', sway: '-12px', opacity: 0.75, kind: 'dot', color: '#FFFFFF', stroke: '#BAE6FD' },
  { left: '11%', size: 17, duration: '12.5s', delay: '-5.2s', sway: '20px', opacity: 0.68, kind: 'crystal', color: '#FCE7F3', stroke: '#F9A8D4' },
  { left: '15%', size: 8, duration: '16s', delay: '-11.8s', sway: '-10px', opacity: 0.65, kind: 'dot', color: '#FFFFFF', stroke: '#93C5FD' },
  { left: '19%', size: 22, duration: '10.5s', delay: '-3.6s', sway: '18px', opacity: 0.82, kind: 'crystal', color: '#FFFFFF', stroke: '#7DD3FC' },
  { left: '23%', size: 11, duration: '13.5s', delay: '-7.5s', sway: '-16px', opacity: 0.7, kind: 'dot', color: '#E0F2FE', stroke: '#7DD3FC' },
  { left: '27%', size: 16, duration: '15s', delay: '-1.2s', sway: '14px', opacity: 0.65, kind: 'crystal', color: '#FFFFFF', stroke: '#93C5FD' },
  { left: '31%', size: 9, duration: '12s', delay: '-8.3s', sway: '-18px', opacity: 0.74, kind: 'dot', color: '#FFFFFF', stroke: '#FBCFE8' },
  { left: '35%', size: 19, duration: '11.5s', delay: '-6.0s', sway: '22px', opacity: 0.72, kind: 'crystal', color: '#E0F2FE', stroke: '#38BDF8' },
  { left: '39%', size: 8, duration: '17s', delay: '-13.4s', sway: '-12px', opacity: 0.6, kind: 'dot', color: '#FFFFFF', stroke: '#BAE6FD' },
  { left: '43%', size: 15, duration: '13s', delay: '-4.4s', sway: '16px', opacity: 0.64, kind: 'crystal', color: '#FCE7F3', stroke: '#F472B6' },
  { left: '47%', size: 10, duration: '14.5s', delay: '-10.1s', sway: '-14px', opacity: 0.7, kind: 'dot', color: '#FFFFFF', stroke: '#BAE6FD' },
  { left: '51%', size: 21, duration: '10.8s', delay: '-2.7s', sway: '18px', opacity: 0.76, kind: 'crystal', color: '#FFFFFF', stroke: '#7DD3FC' },
  { left: '55%', size: 9, duration: '15.5s', delay: '-12.6s', sway: '-16px', opacity: 0.68, kind: 'dot', color: '#E0F2FE', stroke: '#7DD3FC' },
  { left: '59%', size: 16, duration: '12.2s', delay: '-7.1s', sway: '20px', opacity: 0.7, kind: 'crystal', color: '#E0F2FE', stroke: '#38BDF8' },
  { left: '63%', size: 11, duration: '13.8s', delay: '-3.9s', sway: '-14px', opacity: 0.75, kind: 'dot', color: '#FFFFFF', stroke: '#F9A8D4' },
  { left: '67%', size: 23, duration: '11.2s', delay: '-9.0s', sway: '16px', opacity: 0.84, kind: 'crystal', color: '#FFFFFF', stroke: '#7DD3FC' },
  { left: '71%', size: 8, duration: '16.5s', delay: '-5.6s', sway: '-12px', opacity: 0.64, kind: 'dot', color: '#FFFFFF', stroke: '#BAE6FD' },
  { left: '75%', size: 18, duration: '12.8s', delay: '-0.8s', sway: '22px', opacity: 0.74, kind: 'crystal', color: '#FCE7F3', stroke: '#F472B6' },
  { left: '79%', size: 10, duration: '14.2s', delay: '-11.2s', sway: '-18px', opacity: 0.72, kind: 'dot', color: '#FFFFFF', stroke: '#93C5FD' },
  { left: '83%', size: 17, duration: '11.8s', delay: '-6.5s', sway: '15px', opacity: 0.78, kind: 'crystal', color: '#E0F2FE', stroke: '#38BDF8' },
  { left: '87%', size: 9, duration: '15.2s', delay: '-2.3s', sway: '-15px', opacity: 0.7, kind: 'dot', color: '#FFFFFF', stroke: '#BAE6FD' },
  { left: '91%', size: 21, duration: '10.2s', delay: '-8.7s', sway: '19px', opacity: 0.82, kind: 'crystal', color: '#FFFFFF', stroke: '#7DD3FC' },
  { left: '95%', size: 11, duration: '13.4s', delay: '-4.9s', sway: '-14px', opacity: 0.76, kind: 'dot', color: '#E0F2FE', stroke: '#7DD3FC' },
  { left: '13%', size: 14, duration: '9.8s', delay: '-7.9s', sway: '-20px', opacity: 0.66, kind: 'crystal', color: '#FFFFFF', stroke: '#BAE6FD' },
  { left: '29%', size: 15, duration: '10.6s', delay: '-14.0s', sway: '17px', opacity: 0.68, kind: 'crystal', color: '#FCE7F3', stroke: '#F9A8D4' },
  { left: '49%', size: 13, duration: '11.9s', delay: '-9.8s', sway: '-16px', opacity: 0.65, kind: 'crystal', color: '#E0F2FE', stroke: '#7DD3FC' },
  { left: '69%', size: 14, duration: '10.4s', delay: '-13.1s', sway: '20px', opacity: 0.72, kind: 'crystal', color: '#FFFFFF', stroke: '#7DD3FC' },
  { left: '85%', size: 15, duration: '12.6s', delay: '-10.6s', sway: '-18px', opacity: 0.7, kind: 'crystal', color: '#FCE7F3', stroke: '#F472B6' },
  { left: '97%', size: 9, duration: '14.8s', delay: '-1.7s', sway: '-12px', opacity: 0.68, kind: 'dot', color: '#FFFFFF', stroke: '#BAE6FD' },
];

const SnowflakeCrystalSvg: React.FC<{ size: number; color: string; stroke: string }> = ({
  size,
  color,
  stroke,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{ filter: 'drop-shadow(0 1px 2px rgba(56, 189, 248, 0.22))' }}
  >
    <g stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="2" x2="12" y2="22" />
      <line x1="3.34" y1="7" x2="20.66" y2="17" />
      <line x1="20.66" y1="7" x2="3.34" y2="17" />
      {/* Tiny crystal branches */}
      <path d="M9.5 4.8 L12 7 L14.5 4.8" />
      <path d="M9.5 19.2 L12 17 L14.5 19.2" />
      <path d="M4.8 10.2 L7.6 9.4 L6.9 6.6" />
      <path d="M19.2 13.8 L16.4 14.6 L17.1 17.4" />
      <path d="M17.1 6.6 L16.4 9.4 L19.2 10.2" />
      <path d="M6.9 17.4 L7.6 14.6 L4.8 13.8" />
    </g>
    <circle cx="12" cy="12" r="2.2" fill={color} stroke={stroke} strokeWidth="1.2" />
  </svg>
);

export const FestivalAmbientBackdrop: React.FC<FestivalAmbientBackdropProps> = ({ festival }) => {
  if (festival.id === 'christmas') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 overflow-hidden z-0"
      >
        {CHRISTMAS_SNOWFLAKES.map((flake, idx) => (
          <div
            key={`xmas-snow-${idx}`}
            className="absolute top-0 animate-winter-snow"
            style={
              {
                left: flake.left,
                opacity: flake.opacity,
                animationDuration: flake.duration,
                animationDelay: flake.delay,
                ['--snow-sway' as string]: flake.sway,
              } as React.CSSProperties
            }
          >
            {flake.kind === 'crystal' ? (
              <SnowflakeCrystalSvg
                size={flake.size}
                color={flake.color}
                stroke={flake.stroke}
              />
            ) : (
              <span
                className="block rounded-full"
                style={{
                  width: `${flake.size}px`,
                  height: `${flake.size}px`,
                  backgroundColor: flake.color,
                  border: `1.5px solid ${flake.stroke}`,
                  boxShadow: '0 0 6px rgba(186, 230, 253, 0.7)',
                }}
              />
            )}
          </div>
        ))}
      </div>
    );
  }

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
