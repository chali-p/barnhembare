import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import {
  CaregiverLeaveRequest,
  CaregiverLeaveStatus,
  CaregiverShiftLog,
} from '../types/routine';
import {
  formatCalendarLeaveBadgeText,
  formatThaiMonthYear,
  formatThaiShortDate,
  getCaregiverWeeklyOffInfo,
  getLeaveStatusMeta,
  isWeeklyOffDate,
} from '../utils/caregiverLeaveEngine';
import { formatDateKey, parseDateKey } from '../utils/thaiHolidays';

const WEEKDAY_HEADERS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

interface BearCaregiverCalendarProps {
  todayDateKey: string;
  mode: 'attendance' | 'leave_picker' | 'manager';
  /** In attendance/manager mode: single selected date */
  selectedDateKey?: string;
  onSelectDate?: (dateKey: string) => void;
  /** In leave_picker mode: multi/range selected dates */
  selectedLeaveDates?: string[];
  rangeAnchorDate?: string | null;
  leaveCaregiverId?: string;
  onTapLeaveDate?: (dateKey: string) => void;
  /** Manager-locked dates where employees should not take leave */
  blockedDates?: string[];
  blockedDatesNote?: string;
  /** In manager mode: approve pending leave directly from calendar */
  onApproveLeave?: (leaveId: string) => void;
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
  blockedDates = [],
  blockedDatesNote,
  onApproveLeave,
  caregiverLogs = [],
  caregiverLeaves = [],
  headerTitle,
  headerSubtitle,
  quotaSummary,
  onClearSelectedDates,
  onSwitchCaregiver,
}) => {
  const initialDate = useMemo(
    () => parseDateKey(selectedDateKey || todayDateKey),
    [selectedDateKey, todayDateKey]
  );
  const [viewYear, setViewYear] = useState<number>(() => initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => initialDate.getMonth());

  const weeklyOffInfo = useMemo(
    () => (leaveCaregiverId ? getCaregiverWeeklyOffInfo(leaveCaregiverId) : null),
    [leaveCaregiverId]
  );

  const blockedDatesSet = useMemo(() => new Set(blockedDates), [blockedDates]);

  // Map dateKey -> leave statuses + readable name/duration labels
  const leavesByDate = useMemo(() => {
    const map = new Map<
      string,
      { id: string; status: CaregiverLeaveStatus; nickname: string; badgeText: string }[]
    >();
    caregiverLeaves.forEach((l) => {
      if (l.status === 'cancelled') return;
      if (mode === 'leave_picker' && leaveCaregiverId && l.caregiverId !== leaveCaregiverId) return;
      const badgeText = formatCalendarLeaveBadgeText(l);
      l.dates.forEach((d) => {
        const list = map.get(d) ?? [];
        list.push({
          id: l.id,
          status: l.status,
          nickname: l.caregiverNickname,
          badgeText,
        });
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

  const viewedMonthPrefix = useMemo(
    () => `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`,
    [viewYear, viewMonth]
  );

  const pendingLeavesInViewedMonth = useMemo(() => {
    if (mode !== 'manager') return [];
    return caregiverLeaves
      .filter(
        (l) =>
          l.status === 'pending' &&
          l.dates.some((d) => d.startsWith(viewedMonthPrefix))
      )
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [caregiverLeaves, mode, viewedMonthPrefix]);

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
    if ((mode === 'attendance' || mode === 'manager') && onSelectDate) {
      onSelectDate(todayDateKey);
    }
  };

  const isDateSelectableMode = mode === 'attendance' || mode === 'manager';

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
                  (mode === 'manager'
                    ? 'แตะวันที่เพื่อดูวันลาพนักงานทั้งหมด และล็อควันที่ไม่สมควรหยุด'
                    : mode === 'attendance'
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

        {/* Manager Locked Dates Notice Strip inside Calendar */}
        {blockedDates.length > 0 && blockedDatesNote && blockedDatesNote.trim().length > 0 && (
          <div className="px-3.5 @tablet:px-5 py-2 bg-[#FFF1F2] border-b border-[#FECDD3] flex items-center gap-2 text-xs text-[#9F1239]">
            <Lock className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
            <span className="font-semibold">
              หมายเหตุผู้จัดการ ({blockedDates.length} วันงดลา): {blockedDatesNote}
            </span>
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
                return <div key={`empty-${idx}`} className="min-h-[72px] @tablet:min-h-[88px]" />;
              }

              const dayNum = Number(dateKey.slice(8, 10));
              const isToday = dateKey === todayDateKey;
              const isAttendanceSelected = isDateSelectableMode && dateKey === selectedDateKey;
              const isLeaveSelected = mode === 'leave_picker' && selectedLeaveSet.has(dateKey);
              const isRangeAnchor = mode === 'leave_picker' && rangeAnchorDate === dateKey;
              const isLockedWeeklyOff =
                mode === 'leave_picker' && Boolean(leaveCaregiverId && isWeeklyOffDate(leaveCaregiverId, dateKey));
              const isManagerBlocked = blockedDatesSet.has(dateKey);
              const isDisabledCell =
                mode === 'leave_picker' && (isLockedWeeklyOff || isManagerBlocked);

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
              if (isAttendanceSelected) {
                cellStyle = isManagerBlocked
                  ? 'bg-[#9F1239] border-[#881337] text-white shadow-sm'
                  : 'bg-[#4A2511] border-[#4A2511] text-white shadow-sm';
              } else if (isLockedWeeklyOff) {
                cellStyle =
                  'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed';
              } else if (isManagerBlocked) {
                cellStyle =
                  mode === 'leave_picker'
                    ? 'bg-[#FFF1F2] border-[#FDA4AF] text-[#BE123C] cursor-not-allowed'
                    : 'bg-[#FFF1F2] hover:bg-[#FFE4E6] border-[#FB7185] text-[#BE123C]';
              } else if (isLeaveSelected || isRangeAnchor) {
                cellStyle =
                  'bg-[#F472B6] border-[#DB2777] text-white shadow-sm';
              } else if (statusMeta && mode === 'leave_picker') {
                cellStyle = statusMeta.cellClass;
              } else if (isToday) {
                cellStyle =
                  'bg-[#FDF2F8] border-[#F472B6] text-[#9D174D]';
              }

              const visibleLeaves = dayLeaves.slice(0, 2);
              const extraLeavesCount = dayLeaves.length - visibleLeaves.length;

              const canApproveInline = mode === 'manager' && Boolean(onApproveLeave);

              const handleCellActivate = () => {
                if (isDisabledCell) return;
                if (isDateSelectableMode) {
                  onSelectDate?.(dateKey);
                } else {
                  onTapLeaveDate?.(dateKey);
                }
              };

              const cellTitle = isLockedWeeklyOff
                ? 'วันหยุดประจำสัปดาห์ (ล็อกไม่หักโควต้า 30 วัน)'
                : isManagerBlocked
                ? 'ผู้จัดการล็อควันนี้ (ไม่สมควรหยุด / งดแจ้งลา)'
                : dayLeaves.length > 0
                ? dayLeaves
                    .map((l) => `${l.badgeText} (${getLeaveStatusMeta(l.status).label})`)
                    .join(', ')
                : dateKey;

              const cellClassName = `relative min-h-[72px] @tablet:min-h-[88px] rounded-2xl border-2 p-1 @tablet:p-1.5 flex flex-col items-stretch justify-between gap-1 transition-all tabular-nums ${
                isDisabledCell ? '' : 'cursor-pointer active:scale-[0.98]'
              } ${cellStyle}`;

              const cellInner = (
                <>
                  <div className="flex items-center justify-between gap-0.5 leading-none pt-0.5 px-0.5">
                    <div className="flex items-center gap-0.5">
                      <span className="font-display font-bold text-xs @tablet:text-sm">
                        {dayNum}
                      </span>
                      {isToday && (
                        <span
                          className={`text-[10px] font-bold ${
                            isAttendanceSelected || isLeaveSelected ? 'text-[#FDE68A]' : 'text-[#DB2777]'
                          }`}
                        >
                          •
                        </span>
                      )}
                    </div>
                    {isManagerBlocked && mode !== 'leave_picker' && (
                      <span
                        className={`inline-flex items-center gap-0.5 text-[8px] @tablet:text-[9px] font-bold px-1 py-0.5 rounded ${
                          isAttendanceSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-[#FFE4E6] text-[#BE123C]'
                        }`}
                        title="ผู้จัดการล็อคงดลา"
                      >
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  {/* Labeled Leave Tags & Status Indicators */}
                  <div className="flex flex-col items-stretch justify-end gap-0.5 w-full min-h-[20px]">
                    {isLockedWeeklyOff ? (
                      <span className="inline-flex items-center justify-center gap-0.5 text-[9px] @tablet:text-[10px] font-semibold text-[#64748B]">
                        <Lock className="w-2.5 h-2.5 shrink-0" />
                        <span>หยุด</span>
                      </span>
                    ) : isManagerBlocked && mode === 'leave_picker' ? (
                      <span className="inline-flex items-center justify-center gap-0.5 text-[9px] @tablet:text-[10px] font-bold text-[#BE123C]">
                        <Lock className="w-2.5 h-2.5 shrink-0" />
                        <span>งดลา</span>
                      </span>
                    ) : isLeaveSelected ? (
                      <span className="text-[10px] font-bold text-white text-center">เลือก</span>
                    ) : (
                      <>
                        {visibleLeaves.map((lv) => {
                          const lvMeta = getLeaveStatusMeta(lv.status);
                          const showDirectApprove = canApproveInline && lv.status === 'pending';
                          return (
                            <div
                              key={`${dateKey}-${lv.id}`}
                              className={`w-full rounded-md border px-1 py-0.5 text-[8.5px] @tablet:text-[10px] font-display font-bold leading-[1.15] flex flex-col gap-0.5 text-left ${lvMeta.badgeClass}`}
                              title={`${lv.badgeText} · ${lvMeta.label}`}
                            >
                              <div className="flex items-start gap-1">
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0 mt-[3px]"
                                  style={{ backgroundColor: lvMeta.dotColor }}
                                />
                                <span className="break-words min-w-0">{lv.badgeText}</span>
                              </div>
                              {showDirectApprove && onApproveLeave && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onApproveLeave(lv.id);
                                  }}
                                  className="w-full rounded bg-[#10B981] hover:bg-[#059669] text-white font-display font-bold text-[8.5px] @tablet:text-[10px] py-0.5 px-1 inline-flex items-center justify-center gap-0.5 cursor-pointer shadow-2xs"
                                  title={`กดอนุมัติ ${lv.badgeText}`}
                                >
                                  <Check className="w-2.5 h-2.5 shrink-0" />
                                  <span>อนุมัติ</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                        {extraLeavesCount > 0 && (
                          <span
                            className={`text-[8.5px] @tablet:text-[9px] font-bold text-center ${
                              isAttendanceSelected ? 'text-[#FDE68A]' : 'text-[#7C4D33]'
                            }`}
                          >
                            +{extraLeavesCount} คน
                          </span>
                        )}
                        {mode === 'attendance' && dayLogs && dayLogs.total > 0 && (
                          <span
                            className={`text-[9px] font-bold px-1 rounded text-center ${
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
                </>
              );

              if (canApproveInline) {
                return (
                  <div
                    key={dateKey}
                    role="button"
                    tabIndex={0}
                    onClick={handleCellActivate}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleCellActivate();
                      }
                    }}
                    title={cellTitle}
                    className={cellClassName}
                  >
                    {cellInner}
                  </div>
                );
              }

              return (
                <button
                  key={dateKey}
                  type="button"
                  disabled={isDisabledCell}
                  onClick={handleCellActivate}
                  title={cellTitle}
                  className={cellClassName}
                >
                  {cellInner}
                </button>
              );
            })}
          </div>

          {/* Quick Approve Pending Leaves Strip inside Manager Calendar */}
          {mode === 'manager' && onApproveLeave && pendingLeavesInViewedMonth.length > 0 && (
            <div className="mt-3 rounded-2xl bg-[#FFF7ED] border-2 border-[#FDBA74] p-3 space-y-2">
              <div className="font-display font-bold text-xs text-[#9A3412] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#F97316] shrink-0" />
                <span>รออนุมัติในเดือนนี้ ({pendingLeavesInViewedMonth.length} รายการ) — กดอนุมัติได้ทันที</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {pendingLeavesInViewedMonth.map((lv) => {
                  const dateLabel =
                    lv.startDate === lv.endDate
                      ? formatThaiShortDate(lv.startDate)
                      : `${formatThaiShortDate(lv.startDate)}–${formatThaiShortDate(lv.endDate)}`;
                  return (
                    <div
                      key={`quick-app-${lv.id}`}
                      className="rounded-xl bg-white border border-[#FDBA74] pl-3 pr-1.5 py-1.5 inline-flex items-center gap-2 text-xs"
                    >
                      <span className="font-display font-bold text-[#4A2511]">
                        {formatCalendarLeaveBadgeText(lv)}
                      </span>
                      <span className="text-[11px] text-[#7C4D33] tabular-nums">({dateLabel})</span>
                      <button
                        type="button"
                        onClick={() => onApproveLeave(lv.id)}
                        className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white font-display font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3 shrink-0" />
                        <span>อนุมัติ</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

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
                <span>สีน้ำเงิน = ผู้จัดการบันทึกโดยตรง</span>
              </span>
              {(blockedDates.length > 0 || mode === 'manager') && (
                <span className="inline-flex items-center gap-1 text-[#BE123C] font-semibold">
                  <Lock className="w-3 h-3" />
                  <span>สีแดง = ผู้จัดการล็อค (ไม่สมควรหยุด)</span>
                </span>
              )}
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
