import React from 'react';
import { CalendarDays, Check, Info, Sparkles } from 'lucide-react';
import { ActionScheduleDayKey } from '../types/routine';
import {
  ACTION_SCHEDULE_DAY_OPTIONS,
  ALL_ACTION_SCHEDULE_DAY_KEYS,
  formatScheduleDaysLabel,
  sanitizeActionScheduleDays,
} from '../utils/scheduleEngine';

interface ActionDaySelectorProps {
  value: ActionScheduleDayKey[] | undefined;
  defaultDays: ActionScheduleDayKey[];
  defaultHint?: string;
  systemRuleNote?: string;
  onChange: (next: ActionScheduleDayKey[] | undefined) => void;
}

const PRESETS: { id: string; label: string; days: ActionScheduleDayKey[] }[] = [
  {
    id: 'mon_fri_no_holiday',
    label: 'จ.–ศ. (ยกเว้นนักขัตฤกษ์)',
    days: ['mon', 'tue', 'wed', 'thu', 'fri'],
  },
  {
    id: 'mon_thu_no_holiday',
    label: 'จ.–พฤ. (ยกเว้นนักขัตฤกษ์)',
    days: ['mon', 'tue', 'wed', 'thu'],
  },
  {
    id: 'all',
    label: 'ทุกวัน (รวมนักขัตฤกษ์)',
    days: [...ALL_ACTION_SCHEDULE_DAY_KEYS],
  },
  {
    id: 'weekend',
    label: 'ส.–อา.',
    days: ['sat', 'sun'],
  },
  {
    id: 'fri_holiday',
    label: 'ศ. + นักขัตฤกษ์',
    days: ['fri', 'holiday'],
  },
  {
    id: 'holiday_only',
    label: 'เฉพาะวันนักขัตฤกษ์',
    days: ['holiday'],
  },
];

export const ActionDaySelector: React.FC<ActionDaySelectorProps> = ({
  value,
  defaultDays,
  defaultHint = 'ใช้ค่าเริ่มต้นระบบ',
  systemRuleNote,
  onChange,
}) => {
  const isCustom = Array.isArray(value);
  const effectiveDays = isCustom ? value : defaultDays;

  const enableCustomMode = () => {
    const seeded = sanitizeActionScheduleDays(defaultDays) ?? [];
    onChange(seeded);
  };

  const toggleDay = (key: ActionScheduleDayKey) => {
    const base = isCustom ? value : defaultDays;
    const exists = base.includes(key);
    const nextRaw = exists ? base.filter((k) => k !== key) : [...base, key];
    const next = sanitizeActionScheduleDays(nextRaw) ?? [];
    onChange(next);
  };

  const applyPreset = (presetDays: ActionScheduleDayKey[]) => {
    const clean = sanitizeActionScheduleDays(presetDays) ?? [];
    onChange(clean);
  };

  const isPresetActive = (presetDays: ActionScheduleDayKey[]) =>
    effectiveDays.length === presetDays.length &&
    presetDays.every((d) => effectiveDays.includes(d));

  return (
    <div className="rounded-xl bg-white/95 border border-[#FBCFE8] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-display font-bold text-[#4A2511] inline-flex items-center gap-1.5">
          <CalendarDays className="w-3.5 h-3.5 text-[#DB2777] shrink-0" />
          <span>วันที่เปิดใช้งานปุ่ม (เลือกได้หลายวัน)</span>
        </span>

        {/* Mode Switcher: System Default vs Custom Explicit Days */}
        <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#FDF2F8] border border-[#FBCFE8]">
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              !isCustom
                ? 'bg-[#F472B6] text-white'
                : 'text-[#7C4D33] hover:text-[#4A2511]'
            }`}
          >
            {defaultHint}
          </button>
          <button
            type="button"
            onClick={enableCustomMode}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isCustom
                ? 'bg-[#DB2777] text-white'
                : 'text-[#9D174D] hover:bg-white/70'
            }`}
          >
            กำหนดวันเอง
          </button>
        </div>
      </div>

      {!isCustom && systemRuleNote && (
        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-2 text-[11px] text-[#78350F] flex items-start gap-1.5 leading-snug">
          <Info className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
          <span>{systemRuleNote}</span>
        </div>
      )}

      {/* Quick Presets */}
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => {
          const active = isCustom && isPresetActive(preset.days);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.days)}
              className={`min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#FDF2F8] border-[#F472B6] text-[#9D174D]'
                  : 'bg-[#FFFBEB]/70 hover:bg-[#FEF3C7] border-[#FDE68A] text-[#7C4D33]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Day Chips: Mon - Sun + Public Holiday (wrap cleanly so text is never clipped) */}
      <div className="flex flex-wrap gap-1.5">
        {ACTION_SCHEDULE_DAY_OPTIONS.map((opt) => {
          const checked = effectiveDays.includes(opt.key);
          const isHoliday = opt.key === 'holiday';
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => toggleDay(opt.key)}
              title={opt.fullLabel}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border-2 text-xs font-display font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap ${
                isHoliday ? 'px-3' : 'min-w-[46px]'
              } ${
                checked
                  ? !isCustom
                    ? 'bg-[#FDF2F8] border-dashed border-[#F472B6] text-[#9D174D]'
                    : isHoliday
                    ? 'bg-[#EA580C] border-[#C2410C] text-white'
                    : 'bg-[#F472B6] border-[#DB2777] text-white'
                  : 'bg-white border-[#FCE7F3] text-[#7C4D33] hover:bg-[#FDF2F8]'
              }`}
            >
              {checked ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : isHoliday ? (
                <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#EA580C]" />
              ) : null}
              <span>{opt.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Active Summary */}
      <p className="text-[11px] text-[#7C4D33]">
        <span className="font-semibold text-[#4A2511]">
          {isCustom ? 'กำหนดเปิดเฉพาะวัน: ' : 'ตัวอย่างวันปกติ: '}
        </span>
        <span
          className={
            effectiveDays.length === 0
              ? 'text-[#BE123C] font-semibold'
              : 'text-[#9D174D] font-semibold'
          }
        >
          {formatScheduleDaysLabel(effectiveDays)}
        </span>
        {!isCustom && (
          <span className="opacity-85"> (โหมดระบบอัตโนมัติ · แตะ &quot;กำหนดวันเอง&quot; เพื่อล็อกเฉพาะวันที่เลือก)</span>
        )}
      </p>
    </div>
  );
};
