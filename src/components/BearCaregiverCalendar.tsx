import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import {
  CaregiverLeaveRequest,
  CaregiverLeaveStatus,
  CaregiverShiftLog,
} from '../types/routine';
import {
  formatThaiMonthYear,
  getCaregiverWeeklyOffInfo,
  getLeaveStatusMeta,
  isWeeklyOffDate,
} from '../utils/caregiverLeaveEngine';
import { formatDateKey, parseDateKey } from '../utils/thaiHolidays';

const WEEKDAY_HEADERS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

interface BearCaregiverCalendarProps {
  todayDateKey: string;
  mode: 'attendance' | 'leave_picker';
  /** In attendance mode: single selected date */
  selectedDateKey?: string;
  onSelectDate?: (dateKey: string) => void;
  /** In leave_picker mode: multi/range selected dates */
  selectedLeaveDates?: string[];
  rangeAnchorDate?: string | null;
  leaveCaregiverId?: string;
  onTapLeaveDate?: (dateKey: string) => void;
  /** Optional attendance logs & leave requests to paint cute indicators */
  caregiverLogs?: CaregiverShiftLog[];
  caregiverLeaves?: CaregiverLeaveRequest[];
  /** Optional subtitle inside the cute bear header */
  headerTitle?: string;
  headerSubtitle?: string;
  /** Optional integrated annual leave quota summary inside the calendar */
  quotaSummary?: {
    year: number;
    remaining: number;
    quota: number;
    usedApproved: number;
    usedPending: number;
  };
  onClearSelectedDates?: () => void;
  onSwitchCaregiver?: () => void;
}

export const BearCaregiverCalendar: React.FC<BearCaregiverCalendarProps> = ({
  todayDateKey,
  mode,
  selectedDateKey,
  onSelectDate,
  selectedLeaveDates = [],
  rangeAnchorDate = null,
  leaveCaregiverId,
  onTapLeaveDate,
  caregiverLogs = [],
  caregiverLeaves = [],
  headerTitle,
  headerSubtitle,
  quotaSummary,
  onClearSelectedDates,
  onSwitchCaregiver,
}) => {
  const initialDate = useMemo(() => parseDateKey(selectedDateKey || todayDateKey), [selectedDateKey, todayDateKey]);
  const [viewYear, setViewYear] = useState<number>(() => initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => initialDate.getMonth());

  const weeklyOffInfo = useMemo(
    () => (leaveCaregiverId ? getCaregiverWeeklyOffInfo(leaveCaregiverId) : null),
    [leaveCaregiverId]
  );

  // Map dateKey -> leave statuses (filtered by leaveCaregiverId in leave_picker mode, or all caregivers in attendance mode)
  const leavesByDate = useMemo(() => {
    const map = new Map<string, { status: CaregiverLeaveStatus; nickname: string }[]>();
    caregiverLeaves.forEach((l) => {
      if (l.status === 'cancelled') return;
      if (mode === 'leave_picker' && leaveCaregiverId && l.caregiverId !== leaveCaregiverId) return;
      l.dates.forEach((d) => {
        const list = map.get(d) ?? [];
        list.push({ status: l.status, nickname: l.caregiverNickname });
        map.set(d, list);
      });
    });
    return map;
  }, [caregiverLeaves, mode, leaveCaregiverId]);

  const logsCountByDate = useMemo(() => {
    const map = new Map<string, { total: number; onDuty: number }>();
    caregiverLogs.forEach((l) => {
      const cur = map.get(l.dateKey) ?? { total: 0, onDuty: 0 };
      cur.total += 1;
      if (l.status === 'on_duty') cur.onDuty += 1;
      map.set(l.dateKey, cur);
    });
    return map;
  }, [caregiverLogs]);

  const selectedLeaveSet = useMemo(() => new Set(selectedLeaveDates), [selectedLeaveDates]);

  // Build calendar grid cells (leading nulls + days of month)
  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startDow = firstDay.getDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const result: (string | null)[] = [];
    for (let i = 0; i < startDow; i++) result.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      result.push(formatDateKey(new Date(viewYear, viewMonth, day)));
    }
    return result;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const t = parseDateKey(todayDateKey);
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth());
    if (mode === 'attendance' && onSelectDate) {
      onSelectDate(todayDateKey);
    }
  };

  return (
    <div className="relative pt-5">
      {/* Cute Bear Ears & Snout Emblem perched atop the Calendar Frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 flex items-end gap-16 z-0"
      >
        <div className="w-11 h-11 rounded-full bg-[#C68B59] border-[3px] border-[#7C4D33] flex items-center justify-center shadow-xs">
          <div className="w-5 h-5 rounded-full bg-[#FBCFE8]" />
        </div>
        <div className="w-11 h-11 rounded-full bg-[#C68B59] border-[3px] border-[#7C4D33] flex items-center justify-center shadow-xs">
          <div className="w-5 h-5 rounded-full bg-[#FBCFE8]" />
        </div>
      </div>

      {/* Main Cute Bear Calendar Card */}
      <div className="relative z-10 rounded-3xl bg-white border-2 border-[#C68B59] shadow-[0_8px_24px_rgba(124,77,51,0.12)] overflow-hidden">
        {/* Bear-themed Top Header */}
        <div className="bg-gradient-to-r from-[#FFFBEB] via-[#FDF2F8] to-[#FFFBEB] border-b-2 border-[#FDE68A] px-3.5 @tablet:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mini Bear Face SVG Badge */}
            <div className="w-10 h-10 rounded-2xl bg-white border-2 border-[#FBCFE8] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 64 64" className="w-8 h-8" aria-hidden="true">
                <circle cx="16" cy="18" r="10" fill="#C68B59" stroke="#7C4D33" strokeWidth="2.5" />
                <circle cx="16" cy="18" r="5" fill="#FBCFE8" />
                <circle cx="48" cy="18" r="10" fill="#C68B59" stroke="#7C4D33" strokeWidth="2.5" />
                <circle cx="48" cy="18" r="5" fill="#FBCFE8" />
                <ellipse cx="32" cy="36" rx="22" ry="19" fill="#C68B59" stroke="#7C4D33" strokeWidth="2.5" />
                <ellipse cx="32" cy="41" rx="9.5" ry="7" fill="#FFFBEB" />
                <ellipse cx="32" cy="38.5" rx="3.4" ry="2.4" fill="#4A2511" />
                <circle cx="23" cy="33" r="2.7" fill="#4A2511" />
                <circle cx="41" cy="33" r="2.7" fill="#4A2511" />
                <ellipse cx="17" cy="40" rx="4" ry="2.5" fill="#F9A8D4" opacity="0.7" />
                <ellipse cx="47" cy="40" rx="4" ry="2.5" fill="#F9A8D4" opacity="0.7" />
              </svg>
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] truncate">
                {headerTitle || 'ปฏิทินน้องหมี · เลือกวันทำงาน'}
              </h3>
              <p className="text-[11px] text-[#7C4D33] truncate">
                {headerSubtitle ||
                  (mode === 'attendance'
                    ? 'แตะวันที่ต้องการเพื่อดูตารางเวรและลงเวลาเข้า–ออกงาน'
                    : weeklyOffInfo
                    ? `ล็อกวันหยุดประจำสัปดาห์ (${weeklyOffInfo.thaiDay}) ไม่หักโควต้าอัตโนมัติ`
                    : 'แตะวันที่ต้องการแจ้งลาบนปฏิทิน')}
              </p>
            </div>
          </div>

          {/* Month Navigation */}
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="เดือนก่อนหน้า"
              className="w-8 h-8 rounded-xl bg-white hover:bg-[#FEF3C7] border border-[#FDE68A] text-[#4A2511] flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="min-w-[116px] text-center font-display font-bold text-xs @tablet:text-sm text-[#4A2511] tabular-nums">
              {formatThaiMonthYear(viewYear, viewMonth)}
            </div>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="เดือนถัดไป"
              className="w-8 h-8 rounded-xl bg-white hover:bg-[#FEF3C7] border border-[#FDE68A] text-[#4A2511] flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleJumpToday}
              className="h-8 px-2.5 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-[#9D174D] text-[11px] font-display font-bold cursor-pointer whitespace-nowrap"
            >
              วันนี้
            </button>
            {onSwitchCaregiver && (
              <button
                type="button"
                onClick={onSwitchCaregiver}
                className="h-8 px-2.5 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#F9A8D4] text-[#7C4D33] text-[11px] font-display font-semibold cursor-pointer whitespace-nowrap"
              >
                ออกจากระบบ
              </button>
            )}
          </div>
        </div>

        {/* Integrated Compact Quota Summary Strip inside Calendar */}
        {quotaSummary && (
          <div className="px-3.5 @tablet:px-5 py-2.5 bg-[#FFFDF7] border-b border-[#FEF3C7] flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] font-display font-bold">
                <span className="text-[11px] font-medium text-[#115E59]">
                  คงเหลือปี {quotaSummary.year + 543}:
                </span>
                <span>
                  {quotaSummary.remaining}/{quotaSummary.quota} วัน
                </span>
              </span>
              <span className="text-[#047857] font-semibold">
                อนุมัติแล้ว <strong>{quotaSummary.usedApproved}</strong> วัน
              </span>
              <span className="text-[#C2410C] font-semibold">
                รออนุมัติ <strong>{quotaSummary.usedPending}</strong> วัน
              </span>
            </div>

            {selectedLeaveDates.length > 0 && onClearSelectedDates && (
              <button
                type="button"
                onClick={onClearSelectedDates}
                className="text-[11px] font-display font-semibold text-[#BE123C] hover:underline cursor-pointer"
              >
                ล้างวันที่เลือก ({selectedLeaveDates.length} วัน)
              </button>
            )}
          </div>
        )}

        {/* Calendar Grid */}
        <div className="p-3 @tablet:p-4">
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
            {WEEKDAY_HEADERS.map((label, idx) => (
              <div
                key={label}
                className={`text-[11px] font-display font-bold py-1 rounded-lg ${
                  idx === 0
                    ? 'text-[#BE123C] bg-[#FFF1F2]/70'
                    : idx === 6
                    ? 'text-[#B45309] bg-[#FFFBEB]'
                    : 'text-[#7C4D33]'
                }`}
              >
                {label}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 gap-1 @tablet:gap-1.5">
            {cells.map((dateKey, idx) => {
              if (!dateKey) {
                return <div key={`empty-${idx}`} className="h-12 @tablet:h-14" />;
              }

              const dayNum = Number(dateKey.slice(8, 10));
              const isToday = dateKey === todayDateKey;
              const isAttendanceSelected = mode === 'attendance' && dateKey === selectedDateKey;
              const isLeaveSelected = mode === 'leave_picker' && selectedLeaveSet.has(dateKey);
              const isRangeAnchor = mode === 'leave_picker' && rangeAnchorDate === dateKey;
              const isLockedWeeklyOff =
                mode === 'leave_picker' && Boolean(leaveCaregiverId && isWeeklyOffDate(leaveCaregiverId, dateKey));

              const dayLeaves = leavesByDate.get(dateKey) ?? [];
              const dayLogs = logsCountByDate.get(dateKey);

              // Priority status color for existing leave on this day:
              // admin_recorded (blue) > approved (green) > pending (orange)
              let existingStatus: CaregiverLeaveStatus | null = null;
              if (dayLeaves.some((d) => d.status === 'admin_recorded')) existingStatus = 'admin_recorded';
              else if (dayLeaves.some((d) => d.status === 'approved')) existingStatus = 'approved';
              else if (dayLeaves.some((d) => d.status === 'pending')) existingStatus = 'pending';

              const statusMeta = existingStatus ? getLeaveStatusMeta(existingStatus) : null;

              let cellStyle =
                'bg-white hover:bg-[#FFFBEB] border-[#FDE68A]/70 text-[#4A2511]';
              if (isLockedWeeklyOff) {
                cellStyle =
                  'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed';
              } else if (isLeaveSelected || isRangeAnchor) {
                cellStyle =
                  'bg-[#F472B6] border-[#DB2777] text-white shadow-sm';
              } else if (isAttendanceSelected) {
                cellStyle =
                  'bg-[#4A2511] border-[#4A2511] text-white shadow-sm';
              } else if (statusMeta && mode === 'leave_picker') {
                cellStyle = statusMeta.cellClass;
              } else if (isToday) {
                cellStyle =
                  'bg-[#FDF2F8] border-[#F472B6] text-[#9D174D]';
              }

              return (
                <button
                  key={dateKey}
                  type="button"
                  disabled={isLockedWeeklyOff}
                  onClick={() => {
                    if (isLockedWeeklyOff) return;
                    if (mode === 'attendance') {
                      onSelectDate?.(dateKey);
                    } else {
                      onTapLeaveDate?.(dateKey);
                    }
                  }}
                  title={
                    isLockedWeeklyOff
                      ? 'วันหยุดประจำสัปดาห์ (ล็อกไม่หักโควต้า 30 วัน)'
                      : dayLeaves.length > 0
                      ? dayLeaves.map((l) => `${l.nickname}: ${getLeaveStatusMeta(l.status).label}`).join(', ')
                      : dateKey
                  }
                  className={`relative h-12 @tablet:h-14 rounded-2xl border-2 p-1 flex flex-col items-center justify-between transition-all tabular-nums ${
                    isLockedWeeklyOff ? '' : 'cursor-pointer active:scale-95'
                  } ${cellStyle}`}
                >
                  <div className="flex items-center justify-center gap-0.5 leading-none pt-0.5">
                    <span className="font-display font-bold text-xs @tablet:text-sm">
                      {dayNum}
                    </span>
                    {isToday && (
                      <span
                        className={`text-[9px] font-bold ${
                          isAttendanceSelected || isLeaveSelected ? 'text-[#FDE68A]' : 'text-[#DB2777]'
                        }`}
                      >
                        •
                      </span>
                    )}
                  </div>

                  {/* Bottom Indicator Row */}
                  <div className="flex items-center justify-center gap-1 min-h-[14px]">
                    {isLockedWeeklyOff ? (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-[#64748B]">
                        <Lock className="w-2.5 h-2.5" />
                        <span>หยุด</span>
                      </span>
                    ) : isLeaveSelected ? (
                      <span className="text-[9px] font-bold text-white">เลือก</span>
                    ) : (
                      <>
                        {/* Colored Leave Status Dots: Orange=Pending, Green=Approved, Blue=Admin Recorded */}
                        {dayLeaves.some((l) => l.status === 'pending') && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#F97316] ring-1 ring-white"
                            title="รออนุมัติ"
                          />
                        )}
                        {dayLeaves.some((l) => l.status === 'approved') && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#10B981] ring-1 ring-white"
                            title="อนุมัติแล้ว"
                          />
                        )}
                        {dayLeaves.some((l) => l.status === 'admin_recorded') && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#3B82F6] ring-1 ring-white"
                            title="แอดมินบันทึกโดยตรง"
                          />
                        )}
                        {mode === 'attendance' && dayLogs && dayLogs.total > 0 && (
                          <span
                            className={`text-[9px] font-bold px-1 rounded ${
                              isAttendanceSelected
                                ? 'bg-white/20 text-[#FDE68A]'
                                : dayLogs.onDuty > 0
                                ? 'bg-[#CCFBF1] text-[#0F766E]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                            }`}
                          >
                            {dayLogs.onDuty > 0 ? `เข้า ${dayLogs.onDuty}` : `✓${dayLogs.total}`}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Calendar Status Color Legend */}
          <div className="mt-3 pt-2.5 border-t border-[#FEF3C7] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7C4D33]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" />
                <span>สีส้ม = รออนุมัติ</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                <span>สีเขียว = อนุมัติแล้ว</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />
                <span>สีน้ำเงิน = แอดมินบันทึกโดยตรง</span>
              </span>
              {mode === 'leave_picker' && (
                <span className="inline-flex items-center gap-1 text-[#64748B]">
                  <Lock className="w-3 h-3" />
                  <span>หยุดประจำสัปดาห์ (ไม่หักโควต้า)</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
