import React from 'react';
import { BirthdayCakeDesign, CakeToppingPlacement, CakeToppingType } from '../types/routine';

interface BirthdayCakeGraphicsProps {
  design: BirthdayCakeDesign;
  age: number;
  interactive?: boolean;
  onRemoveTopping?: (toppingId: string) => void;
}

function renderToppingIcon(type: CakeToppingType) {
  switch (type) {
    case 'strawberry':
      return (
        <g>
          <path
            d="M0 -6 C4.5 -6 5.5 -1 0 6 C-5.5 -1 -4.5 -6 0 -6 Z"
            fill="#F43F5E"
            stroke="#9F1239"
            strokeWidth="1.2"
          />
          <path d="M-3.5 -5.5 Q0 -8.5 3.5 -5.5 Q0 -4 -3.5 -5.5 Z" fill="#22C55E" />
          <circle cx="-1.5" cy="-1.5" r="0.7" fill="#FEF08A" />
          <circle cx="1.6" cy="-0.5" r="0.7" fill="#FEF08A" />
          <circle cx="0" cy="2.2" r="0.7" fill="#FEF08A" />
        </g>
      );
    case 'cherry':
      return (
        <g>
          <path d="M0 -3 Q2 -9 5 -10" fill="none" stroke="#15803D" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="0" cy="1" r="4.5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.2" />
          <circle cx="-1.4" cy="-0.6" r="1.2" fill="#FFFFFF" opacity="0.75" />
        </g>
      );
    case 'star':
      return (
        <path
          d="M0 -6.5 L1.9 -2.2 L6.5 -1.7 L3 1.4 L4 6 L0 3.6 L-4 6 L-3 1.4 L-6.5 -1.7 L-1.9 -2.2 Z"
          fill="#FACC15"
          stroke="#A16207"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      );
    case 'heart':
      return (
        <path
          d="M0 5.5 C0 5.5 -6 1.5 -6 -2.2 C-6 -4.5 -4.2 -6 -2.2 -6 C-0.9 -6 0 -5.2 0 -4.2 C0 -5.2 0.9 -6 2.2 -6 C4.2 -6 6 -4.5 6 -2.2 C6 1.5 0 5.5 0 5.5 Z"
          fill="#F472B6"
          stroke="#9D174D"
          strokeWidth="1.1"
        />
      );
    case 'cream':
      return (
        <g>
          <path
            d="M-5.5 3.5 C-6 0 -3.5 -1.5 -2 -2 C-2.5 -4.5 0 -6.5 1.5 -5.5 C2.5 -4.8 1.5 -3 2.5 -2 C4.5 -1.5 6 0.5 5.5 3.5 Q0 5.5 -5.5 3.5 Z"
            fill="#FFFFFF"
            stroke="#E2D4CE"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'bow':
      return (
        <g>
          <path d="M0 0 L-6 -4 Q-7 0 -6 4 Z" fill="#F472B6" stroke="#9D174D" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M0 0 L6 -4 Q7 0 6 4 Z" fill="#F472B6" stroke="#9D174D" strokeWidth="1.1" strokeLinejoin="round" />
          <circle cx="0" cy="0" r="2.1" fill="#FBCFE8" stroke="#9D174D" strokeWidth="1" />
        </g>
      );
    case 'choco_chip':
      return (
        <path
          d="M0 -5 C2 -2 5 0 5 3 C5 5 2.5 5.5 0 5.5 C-2.5 5.5 -5 5 -5 3 C-5 0 -2 -2 0 -5 Z"
          fill="#5C321A"
          stroke="#3B1D0C"
          strokeWidth="1.1"
        />
      );
    case 'blueberry':
      return (
        <g>
          <circle cx="0" cy="0" r="4.3" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="1.2" />
          <circle cx="-1.3" cy="-1.3" r="1.1" fill="#BFDBFE" opacity="0.8" />
        </g>
      );
  }
}

/**
 * Reusable pure SVG <g> content in a 100x92 coordinate system so the exact same decorated
 * birthday cake renders on top of the Bear's head, inside the Decorator Modal, and in the
 * persistent floating Birthday Cake Follower across all pages.
 */
export const BirthdayCakeGraphics: React.FC<BirthdayCakeGraphicsProps> = ({
  design,
  age,
  interactive = false,
  onRemoveTopping,
}) => {
  const isDarkBase = design.baseColor === '#78350F';
  const cakeOutline = isDarkBase ? '#451A03' : '#D6C2BA';
  const ageText = String(Math.max(1, age));

  return (
    <g>
      {/* Clean Cake Plate */}
      <ellipse cx="50" cy="83" rx="44" ry="7" fill="#FFFBEB" stroke="#E5D5CE" strokeWidth="1.8" />
      <ellipse cx="50" cy="81.5" rx="37" ry="4.5" fill="#F9A8D4" opacity="0.22" />

      {/* Minimalist White (or customized) Cake Body */}
      <path
        d="M15 44 L15 76 C15 81.5 31 85 50 85 C69 85 85 81.5 85 76 L85 44 Z"
        fill={design.baseColor}
        stroke={cakeOutline}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Subtle mid-cake cream layer line */}
      <path
        d="M16 62 Q50 68 84 62"
        fill="none"
        stroke={isDarkBase ? '#A16207' : '#F3E8E2'}
        strokeWidth="2"
        opacity="0.7"
      />

      {/* Cake Top Surface */}
      <ellipse
        cx="50"
        cy="44"
        rx="35"
        ry="9"
        fill={design.frostingColor !== 'none' ? design.frostingColor : design.baseColor}
        stroke={cakeOutline}
        strokeWidth="2"
      />

      {/* Optional Frosting Drip Layer */}
      {design.frostingColor !== 'none' && (
        <path
          d="M15 44 C15 50 22 50 24 55 C26 60 32 59 34 53 C36 48 41 49 43 56 C45 62 53 62 55 55 C57 49 62 50 64 56 C66 61 73 59 75 53 C77 49 85 50 85 44 C85 49 69 53 50 53 C31 53 15 49 15 44 Z"
          fill={design.frostingColor}
          stroke={cakeOutline}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      )}

      {/* Optional Rainbow Sprinkles */}
      {design.sprinkles && (
        <g className="pointer-events-none">
          <rect x="25" y="42" width="4.5" height="1.8" rx="0.9" transform="rotate(-18 25 42)" fill="#F472B6" />
          <rect x="35" y="46" width="4.5" height="1.8" rx="0.9" transform="rotate(24 35 46)" fill="#38BDF8" />
          <rect x="46" y="48" width="4.5" height="1.8" rx="0.9" transform="rotate(-12 46 48)" fill="#FACC15" />
          <rect x="59" y="47" width="4.5" height="1.8" rx="0.9" transform="rotate(20 59 47)" fill="#4ADE80" />
          <rect x="70" y="43" width="4.5" height="1.8" rx="0.9" transform="rotate(-25 70 43)" fill="#FB7185" />
          <rect x="30" y="55" width="4.2" height="1.7" rx="0.8" transform="rotate(30 30 55)" fill="#A855F7" />
          <rect x="65" y="54" width="4.2" height="1.7" rx="0.8" transform="rotate(-22 65 54)" fill="#F59E0B" />
          <rect x="49" y="57" width="4.2" height="1.7" rx="0.8" transform="rotate(14 49 57)" fill="#F472B6" />
        </g>
      )}

      {/* Glowing Numbered Age Candle right on top of the cake */}
      <g className="pointer-events-none">
        {/* Candle Holder Pin */}
        <rect x="48" y="34" width="4" height="9" rx="1.5" fill="#FFFFFF" stroke="#D6C2BA" strokeWidth="1.2" />
        {/* Warm Candle Flame Halo */}
        <circle cx="50" cy="8.5" r="7.5" fill="#FEF08A" opacity="0.55" />
        {/* Outer Flame */}
        <path
          d="M50 1.5 C53.8 6 54.5 10.5 50 13 C45.5 10.5 46.2 6 50 1.5 Z"
          fill="#FB923C"
          stroke="#EA580C"
          strokeWidth="0.9"
        />
        {/* Inner Bright Flame */}
        <path d="M50 5 C51.8 7.6 52 10.2 50 11.6 C48 10.2 48.2 7.6 50 5 Z" fill="#FEF9C3" />
        {/* Candle Wick */}
        <line x1="50" y1="12.5" x2="50" y2="16" stroke="#4A2511" strokeWidth="1.4" strokeLinecap="round" />

        {/* Numbered Age Candle Emblem */}
        <rect
          x={ageText.length > 1 ? 35 : 41}
          y="15.5"
          width={ageText.length > 1 ? 30 : 18}
          height="20"
          rx="6"
          fill={design.candleColor}
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <text
          x="50"
          y="30"
          textAnchor="middle"
          fontSize="14.5"
          fontWeight="800"
          fill="#FFFFFF"
          style={{ fontFamily: 'Kanit, sans-serif' }}
        >
          {ageText}
        </text>
      </g>

      {/* Placed Custom Toppings */}
      {design.toppings.map((t: CakeToppingPlacement) => {
        const cx = 18 + (t.x / 100) * 64;
        const cy = 38 + (t.y / 100) * 40;
        return (
          <g
            key={t.id}
            transform={`translate(${cx}, ${cy})`}
            onClick={
              interactive && onRemoveTopping
                ? (e) => {
                    e.stopPropagation();
                    onRemoveTopping(t.id);
                  }
                : undefined
            }
            className={interactive ? 'cursor-pointer hover:opacity-80' : 'pointer-events-none'}
          >
            {renderToppingIcon(t.type)}
          </g>
        );
      })}
    </g>
  );
};

interface BirthdayCakeSvgProps {
  design: BirthdayCakeDesign;
  age: number;
  className?: string;
}

export const BirthdayCakeSvg: React.FC<BirthdayCakeSvgProps> = ({
  design,
  age,
  className = 'w-full h-full',
}) => {
  return (
    <svg viewBox="0 0 100 94" className={className} role="img" aria-label={`เค้กวันเกิดอายุ ${age} ปี`}>
      <BirthdayCakeGraphics design={design} age={age} />
    </svg>
  );
};
