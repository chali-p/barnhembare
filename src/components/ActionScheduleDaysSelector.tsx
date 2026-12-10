import React from 'react';
import { CalendarDays, RotateCcw } from 'lucide-react';
import { ActionScheduleDayKey } from '../types/routine';
import {
  ACTION_SCHEDULE_DAY_OPTIONS,
  ALL_ACTION_SCHEDULE_DAY_KEYS,
  formatScheduleDaysLabel,
  sanitizeActionScheduleDays,
} from '../utils/scheduleEngine';

interface ActionScheduleDaysSelectorProps {
  scheduleDays?: ActionScheduleDayKey[];
  defaultNote?: string;
  onChange: (next?: ActionScheduleDayKey[]) => void;
}

const PRESET_MON_FRI: ActionScheduleDayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
const PRESET_MON_THU: ActionScheduleDayKey[] = ['mon', 'tue', 'wed', 'thu'];
const PRESET_FRI_ONLY: ActionScheduleDayKey[] = ['fri'];

export const ActionScheduleDaysSelector: React.FC<ActionScheduleDaysSelectorProps> = ({
  scheduleDays,
  defaultNote,
  onChange,
}) => {
  const cleanDays = sanitizeActionScheduleDays(scheduleDays);
  const isCustomMode = cleanDays !== undefined;

  const toggleDay = (dayKey: ActionScheduleDayKey) => {
    const base = cleanDays ?? [...ALL_ACTION_SCHEDULE_DAY_KEYS];
    const exists = base.includes(dayKey);
    const next = exists ? base.filter((k) => k !== dayKey) : [...base, dayKey];
    onChange(sanitizeActionScheduleDays(next) ?? []);
  };

  return (
    <div className="rounded-xl bg-white/95 border border-[#B7E4CE] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-display font-bold text-[#0E5A44] inline-flex items-center gap-1.5">
          <CalendarDays className="w-3.5 h-3.5 text-[#059669] shrink-0" />
          <span>เลือกวันที่ปุ่มนี้จะแสดงให้เด็กกด</span>
        </span>
        {isCustomMode && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="text-[11px] font-semibold text-[#0E5A44] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>ใช้ค่าเริ่มต้นระบบ</span>
          </button>
        )}
      </div>

      {/* Auto vs Custom Days Mode */}
      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[#E6F4ED] border border-[#B7E4CE]">
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer text-center ${
            !isCustomMode
              ? 'bg-[#0E5A44] text-white'
              : 'text-[#0E5A44]/80 hover:text-[#0E5A44]'
          }`}
        >
          ตามค่าเริ่มต้นของโหมดวัน
        </button>
        <button
          type="button"
          onClick={() => onChange(cleanDays ?? [...PRESET_MON_FRI])}
          className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer text-center ${
            isCustomMode
              ? 'bg-[#0E5A44] text-white'
              : 'text-[#0E5A44]/80 hover:text-[#0E5A44]'
          }`}
        >
          กำหนดวันเอง (เลือกวัน)
        </button>
      </div>

      {!isCustomMode ? (
        <p className="text-[11px] text-[#33413A] leading-relaxed">
          {defaultNote || 'แสดงอัตโนมัติตามโหมดวันที่พี่เลี้ยงเลือกไว้ด้านบน'}
        </p>
      ) : (
        <div className="space-y-2">
          {/* Day Chips */}
          <div className="grid grid-cols-4 gap-1.5">
            {ACTION_SCHEDULE_DAY_OPTIONS.map((opt) => {
              const selected = (cleanDays ?? []).includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleDay(opt.key)}
                  className={`min-h-[34px] px-2 py-1 rounded-xl border text-[11px] font-display font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0E5A44] border-[#0E5A44] text-white'
                      : 'bg-[#F4FBF7] border-[#B7E4CE] text-[#0E5A44]/80 hover:bg-[#E6F4ED]'
                  }`}
                >
                  {selected ? '✓ ' : ''}
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-semibold text-[#52645B]">เลือกด่วน:</span>
            <button
              type="button"
              onClick={() => onChange([...PRESET_MON_FRI])}
              className="px-2 py-0.5 rounded-lg bg-[#E6F4ED] hover:bg-[#D1FAE5] text-[10px] font-semibold text-[#0E5A44] cursor-pointer"
            >
              จ.–ศ.
            </button>
            <button
              type="button"
              onClick={() => onChange([...PRESET_MON_THU])}
              className="px-2 py-0.5 rounded-lg bg-[#E6F4ED] hover:bg-[#D1FAE5] text-[10px] font-semibold text-[#0E5A44] cursor-pointer"
            >
              จ.–พฤ.
            </button>
            <button
              type="button"
              onClick={() => onChange([...PRESET_FRI_ONLY])}
              className="px-2 py-0.5 rounded-lg bg-[#E6F4ED] hover:bg-[#D1FAE5] text-[10px] font-semibold text-[#0E5A44] cursor-pointer"
            >
              เฉพาะศุกร์
            </button>
            <button
              type="button"
              onClick={() => onChange([...ALL_ACTION_SCHEDULE_DAY_KEYS])}
              className="px-2 py-0.5 rounded-lg bg-[#E6F4ED] hover:bg-[#D1FAE5] text-[10px] font-semibold text-[#0E5A44] cursor-pointer"
            >
              ทุกวัน
            </button>
          </div>

          <p className="text-[11px] font-medium text-[#047857]">
            สรุปวันใช้งาน: {formatScheduleDaysLabel(cleanDays ?? [])}
          </p>
        </div>
      )}
    </div>
  );
};
