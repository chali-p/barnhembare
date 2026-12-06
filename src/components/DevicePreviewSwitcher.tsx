import React from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';

export type DevicePreviewMode = 'mobile' | 'tablet' | 'desktop';

interface DevicePreviewSwitcherProps {
  mode: DevicePreviewMode;
  onChange: (mode: DevicePreviewMode) => void;
  compact?: boolean;
  blink?: boolean;
}

const DEVICES: {
  id: DevicePreviewMode;
  label: string;
  shortLabel: string;
  sizeHint: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'mobile', label: 'มุมมองมือถือ (390px)', shortLabel: 'มือถือ', sizeHint: '390px', Icon: Smartphone },
  { id: 'tablet', label: 'มุมมองแท็บเล็ต / iPad (820px)', shortLabel: 'แท็บเล็ต', sizeHint: '820px', Icon: Tablet },
  { id: 'desktop', label: 'มุมมองคอมพิวเตอร์ (เต็มจอ)', shortLabel: 'คอมพิวเตอร์', sizeHint: 'เต็มจอ', Icon: Monitor },
];

export const DevicePreviewSwitcher: React.FC<DevicePreviewSwitcherProps> = ({
  mode,
  onChange,
  compact = false,
  blink = false,
}) => {
  return (
    <div
      role="group"
      aria-label="สลับมุมมองขนาดหน้าจอ"
      className={`inline-flex items-center gap-0.5 p-1 rounded-2xl bg-white/95 backdrop-blur-md border border-[#FBCFE8] shadow-[0_4px_16px_rgba(244,114,182,0.12)] ${
        blink ? 'animate-mode-blink' : ''
      }`}
    >
      {DEVICES.map(({ id, label, shortLabel, Icon }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            title={label}
            aria-label={label}
            aria-pressed={active}
            className={`min-h-[34px] px-2.5 py-1.5 rounded-xl text-xs font-display font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? 'bg-[#F472B6] text-white shadow-xs'
                : 'text-[#7C4D33] hover:text-[#4A2511] hover:bg-[#FDF2F8]'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!compact && <span className="hidden sm:inline">{shortLabel}</span>}
          </button>
        );
      })}
    </div>
  );
};
