import React from 'react';
import { Clock, RotateCcw, X } from 'lucide-react';
import { AppSettings } from '../types/routine';
import { EffectiveClock, pad2, THAI_DAY_SHORT } from '../utils/scheduleEngine';

interface MockTimeModalProps {
  open: boolean;
  settings: AppSettings;
  clock: EffectiveClock;
  onClose: () => void;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
}

const QUICK_PRESETS: {
  label: string;
  dateString: string;
  dayOfWeek: number;
  hour: number;
  minute: number;
}[] = [
  { label: 'วันธรรมดา 06:35 กินข้าวเช้า', dateString: '2026-12-08', dayOfWeek: 2, hour: 6, minute: 35 },
  { label: 'วันธรรมดา 06:45 เด็กเล็กไป รร.', dateString: '2026-12-08', dayOfWeek: 2, hour: 6, minute: 45 },
  { label: 'วันธรรมดา 06:48 เด็กเล็กสาย 3 น.', dateString: '2026-12-08', dayOfWeek: 2, hour: 6, minute: 48 },
  { label: 'วันธรรมดา 07:10 เด็กโตไป รร.', dateString: '2026-12-08', dayOfWeek: 2, hour: 7, minute: 10 },
  { label: 'วันธรรมดา 07:16 เด็กโตสาย 6 น.', dateString: '2026-12-08', dayOfWeek: 2, hour: 7, minute: 16 },
  { label: 'วันธรรมดา 16:00 กลับบ้าน', dateString: '2026-12-08', dayOfWeek: 2, hour: 16, minute: 0 },
  { label: 'วันธรรมดา 19:00 ตรวจชุด/การ์ตูน', dateString: '2026-12-08', dayOfWeek: 2, hour: 19, minute: 0 },
  { label: 'ศุกร์ 19:00 งดตรวจชุด', dateString: '2026-12-11', dayOfWeek: 5, hour: 19, minute: 0 },
  { label: 'วันธรรมดา 20:35 ขอขยายเวลา', dateString: '2026-12-08', dayOfWeek: 2, hour: 20, minute: 35 },
  { label: 'วันธรรมดา 20:55 คืนมือถือ', dateString: '2026-12-08', dayOfWeek: 2, hour: 20, minute: 55 },
  { label: 'เสาร์ 14:00 Free Day', dateString: '2026-12-12', dayOfWeek: 6, hour: 14, minute: 0 },
  { label: 'อาทิตย์ 08:10 ตื่นนอน', dateString: '2026-12-13', dayOfWeek: 0, hour: 8, minute: 10 },
  { label: 'อาทิตย์ 19:00 รีดผ้าตรวจชุด', dateString: '2026-12-13', dayOfWeek: 0, hour: 19, minute: 0 },
  { label: 'นักขัตฤกษ์ 10 ธ.ค. 19:00', dateString: '2026-12-10', dayOfWeek: 4, hour: 19, minute: 0 },
  { label: 'หยุดยาว 5 ธ.ค. 19:00 (วันพ่อ)', dateString: '2026-12-05', dayOfWeek: 6, hour: 19, minute: 0 },
  { label: 'ชดเชย 7 ธ.ค. 19:00 (คืนก่อนเปิดเรียน)', dateString: '2026-12-07', dayOfWeek: 1, hour: 19, minute: 0 },
];

const FESTIVAL_PRESETS: {
  label: string;
  dateString: string;
  dayOfWeek: number;
}[] = [
  { label: '🎉 ปีใหม่ (1 ม.ค.)', dateString: '2026-01-01', dayOfWeek: 4 },
  { label: '🎈 วันเด็ก (10 ม.ค.)', dateString: '2026-01-10', dayOfWeek: 6 },
  { label: '🧧 ตรุษจีน (17 ก.พ.)', dateString: '2026-02-17', dayOfWeek: 2 },
  { label: '💝 วาเลนไทน์ (14 ก.พ.)', dateString: '2026-02-14', dayOfWeek: 6 },
  { label: '💦 สงกรานต์ (13 เม.ย.)', dateString: '2026-04-13', dayOfWeek: 1 },
  { label: '🌼 วันแม่ (12 ส.ค.)', dateString: '2026-08-12', dayOfWeek: 3 },
  { label: '🎃 ฮาโลวีน (31 ต.ค.)', dateString: '2026-10-31', dayOfWeek: 6 },
  { label: '🪷 ลอยกระทง (24 พ.ย.)', dateString: '2026-11-24', dayOfWeek: 2 },
  { label: '💛 วันพ่อ (5 ธ.ค.)', dateString: '2026-12-05', dayOfWeek: 6 },
  { label: '🎄 คริสต์มาส (25 ธ.ค.)', dateString: '2026-12-25', dayOfWeek: 5 },
  { label: '🐻 ชุดปกติ (15 ก.ย.)', dateString: '2026-09-15', dayOfWeek: 2 },
  { label: '🎂 วันเกิดหยก (12 ธ.ค.)', dateString: '2026-12-12', dayOfWeek: 6 },
  { label: '🎂 วันเกิดลีโอ (23 ธ.ค.)', dateString: '2026-12-23', dayOfWeek: 3 },
  { label: '🎂 วันเกิดเสือ (12 ต.ค.)', dateString: '2026-10-12', dayOfWeek: 1 },
];

export const MockTimeModal: React.FC<MockTimeModalProps> = ({
  open,
  settings,
  clock,
  onClose,
  onUpdateSettings,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end @tablet:items-center justify-center bg-[#4A2511]/40 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mock-time-modal-title"
    >
      <div className="w-full @tablet:max-w-xl bg-white border-2 border-[#FCE7F3] rounded-t-3xl @tablet:rounded-3xl shadow-2xl max-h-[92%] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 @tablet:px-5 py-3.5 @tablet:py-4 border-b border-[#FCE7F3] bg-[#FDF2F8]/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <Clock className="w-5 h-5 text-[#DB2777] shrink-0" />
            <div className="min-w-0">
              <h2
                id="mock-time-modal-title"
                className="font-display font-bold text-base @tablet:text-lg text-[#4A2511]"
              >
                ทดลองเวลา (Mock Time)
              </h2>
              <p className="text-xs text-[#7C4D33] tabular-nums truncate">
                {clock.dayName} {clock.thaiDateDisplay} · {clock.timeWithSeconds} น. · {clock.calendarInfo.badgeText}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างทดลองเวลา"
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-[#7C4D33] hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {/* Mode Toggle: Real Time vs Mock Time */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#FDF2F8] border border-[#FBCFE8]">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    mockTime: { ...prev.mockTime, enabled: false },
                  }))
                }
                className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  !settings.mockTime.enabled
                    ? 'bg-[#F472B6] text-white'
                    : 'text-[#7C4D33] hover:text-[#4A2511]'
                }`}
              >
                ใช้เวลาจริง
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    mockTime: { ...prev.mockTime, enabled: true },
                  }))
                }
                className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  settings.mockTime.enabled
                    ? 'bg-[#F472B6] text-white'
                    : 'text-[#7C4D33] hover:text-[#4A2511]'
                }`}
              >
                เปิดจำลองเวลา
              </button>
            </div>

            {settings.mockTime.enabled && (
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    mockTime: { ...prev.mockTime, enabled: false, dateString: '' },
                  }))
                }
                className="text-xs font-semibold text-[#DB2777] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>กลับเวลาจริง</span>
              </button>
            )}
          </div>

          {/* Date + Day + Time Controls */}
          <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="quick-mock-date"
                className="block text-xs font-semibold text-[#7C4D33] mb-1.5"
              >
                เลือกวันที่จำลอง
              </label>
              <input
                id="quick-mock-date"
                type="date"
                value={settings.mockTime.dateString || clock.dateKey}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  const [y, m, d] = val.split('-').map(Number);
                  const picked = new Date(y, m - 1, d, 12, 0, 0);
                  onUpdateSettings((prev) => ({
                    ...prev,
                    dayMode: 'auto',
                    mockTime: {
                      ...prev.mockTime,
                      enabled: true,
                      dateString: val,
                      dayOfWeek: picked.getDay(),
                    },
                  }));
                }}
                className="w-full h-11 px-3 rounded-xl border-2 border-[#FCE7F3] bg-[#FDF2F8]/50 font-mono font-semibold text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
              />
            </div>

            <div>
              <label
                htmlFor="quick-mock-time"
                className="block text-xs font-semibold text-[#7C4D33] mb-1.5"
              >
                เลือกเวลาจำลอง (HH:MM)
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  id="quick-mock-time"
                  type="time"
                  value={`${pad2(settings.mockTime.hour)}:${pad2(settings.mockTime.minute)}`}
                  onChange={(e) => {
                    const [h, m] = e.target.value.split(':').map(Number);
                    if (!Number.isFinite(h) || !Number.isFinite(m)) return;
                    onUpdateSettings((prev) => ({
                      ...prev,
                      mockTime: { ...prev.mockTime, enabled: true, hour: h, minute: m },
                    }));
                  }}
                  className="h-11 px-3 rounded-xl border-2 border-[#FCE7F3] bg-[#FDF2F8]/50 font-mono font-semibold text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                />
                <input
                  type="range"
                  min={0}
                  max={1439}
                  step={5}
                  value={settings.mockTime.hour * 60 + settings.mockTime.minute}
                  onChange={(e) => {
                    const total = Number(e.target.value);
                    onUpdateSettings((prev) => ({
                      ...prev,
                      mockTime: {
                        ...prev.mockTime,
                        enabled: true,
                        hour: Math.floor(total / 60),
                        minute: total % 60,
                      },
                    }));
                  }}
                  aria-label="เลื่อนเวลาจำลอง"
                  className="flex-1 accent-[#F472B6] cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Day of week buttons */}
          <div>
            <p className="text-xs font-semibold text-[#7C4D33] mb-1.5">เลือกวันในสัปดาห์</p>
            <div className="grid grid-cols-7 gap-1.5">
              {THAI_DAY_SHORT.map((dayLabel, idx) => {
                const active = settings.mockTime.enabled && clock.dayOfWeek === idx;
                return (
                  <button
                    key={dayLabel}
                    type="button"
                    onClick={() =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        mockTime: {
                          ...prev.mockTime,
                          enabled: true,
                          dateString: '',
                          dayOfWeek: idx,
                        },
                      }))
                    }
                    className={`min-h-[40px] rounded-xl text-xs font-display font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F472B6] text-white'
                        : 'bg-[#FFFBEB] border border-[#FDE68A] text-[#4A2511] hover:bg-[#FEF3C7]'
                    }`}
                  >
                    {dayLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Festival Costume Preview Presets */}
          <div>
            <p className="text-xs font-semibold text-[#7C4D33] mb-2">
              ลองดูชุดน้องหมีตามเทศกาล (เปลี่ยนอัตโนมัติตามวันที่):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FESTIVAL_PRESETS.map((fest) => (
                <button
                  key={fest.label}
                  type="button"
                  onClick={() =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      dayMode: 'auto',
                      mockTime: {
                        ...prev.mockTime,
                        enabled: true,
                        dateString: fest.dateString,
                        dayOfWeek: fest.dayOfWeek,
                      },
                    }))
                  }
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FDE68A] text-xs font-medium text-[#4A2511] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {fest.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Presets */}
          <div>
            <p className="text-xs font-semibold text-[#7C4D33] mb-2">
              ทางลัดทดสอบทุกช่วงเวลาและวันหยุด:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      dayMode: 'auto',
                      mockTime: {
                        enabled: true,
                        dateString: preset.dateString,
                        dayOfWeek: preset.dayOfWeek,
                        hour: preset.hour,
                        minute: preset.minute,
                      },
                    }))
                  }
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#FBCFE8] text-xs font-medium text-[#4A2511] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#FCE7F3] bg-[#FFFBEB]/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-sm transition-colors cursor-pointer"
          >
            ตกลง
          </button>
        </div>
      </div>
    </div>
  );
};
