import React from 'react';
import { CalendarDays, Shirt, Users, X } from 'lucide-react';
import { TEAM_META } from '../data/initialData';
import { Member } from '../types/routine';
import {
  getLaundryScheduleForDate,
  getNextDayDateKey,
  LaundryScheduleInfo,
} from '../utils/laundrySchedule';
import { EffectiveClock } from '../utils/scheduleEngine';
import { formatThaiDateDisplay, parseDateKey } from '../utils/thaiHolidays';

interface LaundryScheduleModalProps {
  open: boolean;
  clock: EffectiveClock;
  members: Member[];
  todayLaundry: LaundryScheduleInfo;
  onClose: () => void;
}

export const LaundryScheduleModal: React.FC<LaundryScheduleModalProps> = ({
  open,
  clock,
  members,
  todayLaundry,
  onClose,
}) => {
  if (!open) return null;

  const tomorrowKey = getNextDayDateKey(clock.dateKey);
  const tomorrowLaundry = getLaundryScheduleForDate(tomorrowKey, members);
  const tomorrowDateLabel = formatThaiDateDisplay(parseDateKey(tomorrowKey));

  const boys = members.filter((m) => m.gender === 'ชาย');
  const girls = members.filter((m) => m.gender === 'หญิง');

  const accentCardClass =
    todayLaundry.type === 'male'
      ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
      : todayLaundry.type === 'female'
      ? 'bg-[#FDF2F8] border-[#FBCFE8] text-[#9D174D]'
      : 'bg-[#FEF9C3] border-[#FDE047] text-[#854D0E]';

  const memberBadgeClass =
    todayLaundry.type === 'male'
      ? 'bg-white border-[#BFDBFE] text-[#1E40AF]'
      : todayLaundry.type === 'female'
      ? 'bg-white border-[#F9A8D4] text-[#9D174D]'
      : 'bg-white border-[#FDE047] text-[#4A2511]';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#4A2511]/40 backdrop-blur-xs flex items-end @tablet:items-center justify-center p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="laundry-schedule-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-lg max-h-[90%] bg-white border-2 border-[#FCE7F3] rounded-t-3xl @tablet:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#FFFBEB] via-[#FDF2F8] to-[#FCE7F3]/70 border-b border-[#FCE7F3] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white border-2 border-[#FBCFE8] flex items-center justify-center text-[#DB2777] shrink-0">
              <Shirt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="laundry-schedule-title"
                className="font-display font-bold text-base sm:text-lg text-[#4A2511] truncate"
              >
                ตารางซักผ้าบ้านน้องหมี
              </h2>
              <p className="text-xs text-[#7C4D33] truncate">
                {clock.dayName} {clock.thaiDateDisplay}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดตารางซักผ้า"
            className="w-10 h-10 rounded-xl bg-white/80 hover:bg-white border border-[#FBCFE8] text-[#7C4D33] hover:text-[#4A2511] flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Today's Highlight Card */}
          <div className={`rounded-2xl border-2 p-4 space-y-3 ${accentCardClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display font-bold text-base sm:text-lg">
                🧺 {todayLaundry.fullTitle}
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-xl bg-white/80 tabular-nums">
                {todayLaundry.eligibleMembers.length} คน
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {todayLaundry.eligibleMembers.map((m) => (
                <div
                  key={m.id}
                  className={`px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-display font-semibold inline-flex items-center gap-1.5 ${memberBadgeClass}`}
                >
                  <span>{m.nickname}</span>
                  <span className="text-[11px] font-sans font-normal opacity-75">
                    ({TEAM_META[m.team].shortName})
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Tomorrow Preview */}
          <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 flex items-center gap-3">
            <CalendarDays className="w-4 h-4 text-[#B45309] shrink-0" />
            <p className="text-xs sm:text-sm text-[#4A2511]">
              <span className="font-semibold">พรุ่งนี้ ({tomorrowDateLabel}):</span>{' '}
              {tomorrowLaundry.fullTitle} ({tomorrowLaundry.eligibleMembers.length} คน)
            </p>
          </div>

          {/* Rules Summary & Gender Breakdown */}
          <div className="space-y-3 pt-1">
            <h3 className="font-display font-bold text-sm text-[#4A2511] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#DB2777]" />
              <span>กติกาตารางซักผ้าประจำบ้าน</span>
            </h3>

            <div className="grid grid-cols-1 gap-2.5 text-xs sm:text-sm">
              <div className="rounded-2xl bg-[#EFF6FF]/70 border border-[#BFDBFE] p-3.5 space-y-1">
                <div className="font-display font-bold text-[#1E40AF]">
                  วันคู่ (วันที่ 2, 4, 6, ... , 30) · ผู้ชายซักผ้า ({boys.length} คน)
                </div>
                <p className="text-[#4A2511]/85 leading-relaxed">
                  {boys.map((m) => m.nickname).join(', ')}
                </p>
              </div>

              <div className="rounded-2xl bg-[#FDF2F8] border border-[#FBCFE8] p-3.5 space-y-1">
                <div className="font-display font-bold text-[#9D174D]">
                  วันคี่ (วันที่ 1, 3, 5, ... , 29) · ผู้หญิงซักผ้า ({girls.length} คน)
                </div>
                <p className="text-[#4A2511]/85 leading-relaxed">
                  {girls.map((m) => m.nickname).join(', ')}
                </p>
              </div>

              <div className="rounded-2xl bg-[#FEF9C3]/70 border border-[#FDE047] p-3.5 space-y-1">
                <div className="font-display font-bold text-[#854D0E]">
                  วันที่ 31 ของเดือน · ซักรวม ชาย-หญิง ({members.length} คน)
                </div>
                <p className="text-[#7C4D33]">
                  เดือนไหนมีวันที่ 31 สามารถซักรวมกันได้ทั้งผู้ชายและผู้หญิงเลยจ้า
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
