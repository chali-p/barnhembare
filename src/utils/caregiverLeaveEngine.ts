import {
  AppSettings,
  Caregiver,
  CaregiverAdvanceLeaveType,
  CaregiverLeaveRequest,
  CaregiverLeaveStatus,
  CaregiverLeaveType,
  CaregiverShiftCode,
  CaregiverUrgentLeaveType,
  CaregiverUrgentPeriod,
} from '../types/routine';
import {
  CAREGIVER_SHIFTS,
  getEffectiveDaySchedule,
  getScheduledShiftForCaregiver,
  WEEKLY_CAREGIVER_SCHEDULE,
} from './caregiverSchedule';
import { analyzeThaiCalendarDay, formatDateKey, parseDateKey } from './thaiHolidays';

export const ANNUAL_LEAVE_QUOTA_DAYS = 30;
export const MAX_CONSECUTIVE_LEAVE_DAYS_PER_MONTH = 14;
export const RECOMMENDED_ADVANCE_NOTICE_DAYS = 15;

export const THAI_MONTH_NAMES = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const THAI_MONTH_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export const ADVANCE_LEAVE_TYPE_OPTIONS: {
  id: CaregiverAdvanceLeaveType;
  label: string;
  shortLabel: string;
  emoji: string;
}[] = [
  { id: 'quota_30', label: 'ลาหยุดยาว', shortLabel: 'ลาหยุดยาว', emoji: '🌴' },
  { id: 'personal', label: 'ลากิจ', shortLabel: 'ลากิจ', emoji: '📝' },
  {
    id: 'sick_cert',
    label: 'ลาป่วย (มีใบรับรองแพทย์)',
    shortLabel: 'ลาป่วย (มีใบรับรอง)',
    emoji: '🏥',
  },
  {
    id: 'sick_no_cert',
    label: 'ลาป่วย (ไม่มีใบรับรองแพทย์)',
    shortLabel: 'ลาป่วย (ไม่มีใบรับรอง)',
    emoji: '🤒',
  },
];

export const URGENT_LEAVE_TYPE_OPTIONS: {
  id: CaregiverUrgentLeaveType;
  label: string;
  emoji: string;
}[] = [
  { id: 'sudden', label: 'ลากะทันหัน', emoji: '⚡' },
  { id: 'sick', label: 'ลาป่วย', emoji: '🤒' },
  { id: 'personal', label: 'ลากิจ', emoji: '📝' },
  { id: 'swap_shift', label: 'แลกกะ', emoji: '🔄' },
];

export const URGENT_PERIOD_OPTIONS: {
  id: CaregiverUrgentPeriod;
  label: string;
}[] = [
  { id: 'full_day', label: 'ทั้งวัน' },
  { id: 'half_morning', label: 'ครึ่งเช้า' },
  { id: 'from_time', label: 'ตั้งแต่เวลา...' },
];

export const URGENT_FROM_TIME_SHORTCUTS = ['11:00', '13:00', '15:00', '17:00'];

export const URGENT_REASON_SHORTCUTS = [
  'ไม่สบายกะทันหัน',
  'ธุระครอบครัวด่วน',
  'ไปหาหมอ',
  'แลกกะกับเพื่อน',
];

export function getLeaveTypeLabel(type: CaregiverLeaveType): string {
  if (type === 'early_exit') return 'ลาด่วน 10 วิ (ขอออกก่อนเวลา)';
  const adv = ADVANCE_LEAVE_TYPE_OPTIONS.find((o) => o.id === type);
  if (adv) return adv.label;
  const urg = URGENT_LEAVE_TYPE_OPTIONS.find((o) => o.id === type);
  if (urg) return urg.label;
  return type;
}

export function formatCalendarLeaveBadgeText(leave: CaregiverLeaveRequest): string {
  const rawName = (leave.caregiverNickname || '').trim();
  const shortName = rawName.replace(/^พี่/, '').trim() || rawName;
  const totalDays = leave.quotaDays > 0 ? leave.quotaDays : Math.max(1, leave.dates.length);
  const daysStr = `${totalDays}`;

  if (leave.leaveType === 'swap_shift') {
    return `${shortName}แลกกะ`;
  }
  if (leave.leaveType === 'early_exit') {
    return `${shortName}ลาด่วน 10 วิ`;
  }
  if (leave.formKind === 'urgent') {
    return `${shortName}ลาด่วน ${daysStr} วัน`;
  }
  return `${shortName}ลาล่วงหน้า ${daysStr} วัน`;
}

export function getUrgentPeriodLabel(
  period?: CaregiverUrgentPeriod,
  fromTime?: string
): string {
  if (period === 'half_morning') return 'ครึ่งเช้า';
  if (period === 'from_time') return `ตั้งแต่ ${fromTime || '13:00'} น.`;
  return 'ทั้งวัน';
}

export function getLeaveStatusMeta(status: CaregiverLeaveStatus): {
  label: string;
  badgeClass: string;
  dotColor: string;
  cellClass: string;
} {
  switch (status) {
    case 'approved':
      return {
        label: 'อนุมัติแล้ว',
        badgeClass: 'bg-[#ECFDF5] border-[#34D399] text-[#047857]',
        dotColor: '#10B981',
        cellClass: 'bg-[#ECFDF5] border-[#34D399] text-[#065F46]',
      };
    case 'admin_recorded':
      return {
        label: 'แอดมินบันทึกโดยตรง',
        badgeClass: 'bg-[#EFF6FF] border-[#60A5FA] text-[#1D4ED8]',
        dotColor: '#3B82F6',
        cellClass: 'bg-[#EFF6FF] border-[#60A5FA] text-[#1E40AF]',
      };
    case 'cancelled':
      return {
        label: 'ยกเลิกแล้ว',
        badgeClass: 'bg-[#F8FAFC] border-[#CBD5E1] text-[#64748B]',
        dotColor: '#94A3B8',
        cellClass: 'bg-[#F8FAFC] border-[#CBD5E1] text-[#94A3B8]',
      };
    case 'pending':
    default:
      return {
        label: 'รออนุมัติ',
        badgeClass: 'bg-[#FFF7ED] border-[#FB923C] text-[#C2410C]',
        dotColor: '#F97316',
        cellClass: 'bg-[#FFF7ED] border-[#FB923C] text-[#9A3412]',
      };
  }
}

export function getCaregiverWeeklyOffInfo(caregiverId: string): {
  dayOfWeek: number;
  thaiDay: string;
  shortDay: string;
} | null {
  const found = WEEKLY_CAREGIVER_SCHEDULE.find((d) => d.offIds.includes(caregiverId));
  if (!found) return null;
  return {
    dayOfWeek: found.dayOfWeek,
    thaiDay: `วัน${found.thaiDay}`,
    shortDay: found.shortDay,
  };
}

export function isWeeklyOffDate(caregiverId: string, dateKey: string): boolean {
  const off = getCaregiverWeeklyOffInfo(caregiverId);
  if (!off) return false;
  const dt = parseDateKey(dateKey);
  return dt.getDay() === off.dayOfWeek;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKey(dt);
}

export function getDateRangeKeys(startKey: string, endKey: string, maxSpan = 45): string[] {
  const a = startKey <= endKey ? startKey : endKey;
  const b = startKey <= endKey ? endKey : startKey;
  const out: string[] = [];
  const cur = parseDateKey(a);
  const end = parseDateKey(b);
  let safety = 0;
  while (cur.getTime() <= end.getTime() && safety < maxSpan) {
    out.push(formatDateKey(cur));
    cur.setDate(cur.getDate() + 1);
    safety += 1;
  }
  return out;
}

export function calculateNoticeDays(todayDateKey: string, targetStartDateKey: string): number {
  const today = parseDateKey(todayDateKey);
  const start = parseDateKey(targetStartDateKey);
  const diffMs = start.getTime() - today.getTime();
  return Math.round(diffMs / (24 * 60 * 60 * 1000));
}

export function formatThaiShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return `${d} ${THAI_MONTH_SHORT[(m - 1) % 12]} ${y + 543}`;
}

export function formatThaiMonthYear(year: number, monthIndex0: number): string {
  return `${THAI_MONTH_NAMES[monthIndex0 % 12]} ${year + 543}`;
}

export interface ConsecutiveLeaveCheck {
  maxConsecutiveInMonth: number;
  exceedsLimit: boolean;
  violatingYearMonth: string | null;
}

/**
 * Checks consecutive leave days within each calendar month (YYYY-MM).
 * Combines selected dates + existing non-cancelled leave dates for that caregiver.
 * Note: Weekly off days between leave days do NOT break or add to quota,
 * while calendar consecutive leave days in the same month cannot exceed 14 days.
 */
export function checkMaxConsecutiveLeaveInMonth(
  caregiverId: string,
  candidateDates: string[],
  existingLeaves: CaregiverLeaveRequest[],
  excludeLeaveId?: string
): ConsecutiveLeaveCheck {
  const allDatesSet = new Set<string>(candidateDates);
  existingLeaves
    .filter(
      (l) =>
        l.caregiverId === caregiverId &&
        l.status !== 'cancelled' &&
        (!excludeLeaveId || l.id !== excludeLeaveId)
    )
    .forEach((l) => {
      l.dates.forEach((d) => allDatesSet.add(d));
    });

  // Group dates by YYYY-MM
  const byMonth = new Map<string, string[]>();
  Array.from(allDatesSet)
    .sort()
    .forEach((d) => {
      const ym = d.slice(0, 7);
      const list = byMonth.get(ym) ?? [];
      list.push(d);
      byMonth.set(ym, list);
    });

  let maxRun = 0;
  let violatingYearMonth: string | null = null;

  byMonth.forEach((datesInMonth, ym) => {
    let run = 0;
    let prevDateKey: string | null = null;

    datesInMonth.forEach((dateKey) => {
      if (!prevDateKey) {
        run = 1;
      } else {
        const diff = calculateNoticeDays(prevDateKey, dateKey);
        if (diff === 1) {
          run += 1;
        } else if (diff === 2) {
          // If the single gap day in between is the caregiver's weekly off day,
          // treat the stretch as continuous leave (don't count the off day itself, keep run continuing)
          const midDateKey = addDaysToDateKey(prevDateKey, 1);
          if (isWeeklyOffDate(caregiverId, midDateKey)) {
            run += 1;
          } else {
            run = 1;
          }
        } else {
          run = 1;
        }
      }
      if (run > maxRun) {
        maxRun = run;
        if (run > MAX_CONSECUTIVE_LEAVE_DAYS_PER_MONTH) {
          violatingYearMonth = ym;
        }
      }
      prevDateKey = dateKey;
    });
  });

  return {
    maxConsecutiveInMonth: maxRun,
    exceedsLimit: maxRun > MAX_CONSECUTIVE_LEAVE_DAYS_PER_MONTH,
    violatingYearMonth,
  };
}

export interface CaregiverAnnualQuotaSummary {
  year: number;
  totalQuota: number;
  usedApproved: number;
  usedPending: number;
  totalUsed: number;
  remaining: number;
}

export function getCaregiverAnnualQuotaSummary(
  caregiverId: string,
  year: number,
  leaves: CaregiverLeaveRequest[],
  excludeLeaveId?: string
): CaregiverAnnualQuotaSummary {
  let usedApproved = 0;
  let usedPending = 0;

  leaves.forEach((l) => {
    if (l.caregiverId !== caregiverId) return;
    if (excludeLeaveId && l.id === excludeLeaveId) return;
    if (l.status === 'cancelled') return;
    if (l.year !== year) return;
    const days = Number(l.quotaDays) || 0;
    if (l.status === 'approved' || l.status === 'admin_recorded') {
      usedApproved += days;
    } else if (l.status === 'pending') {
      usedPending += days;
    }
  });

  const totalUsed = Math.round((usedApproved + usedPending) * 10) / 10;
  const remaining = Math.max(0, Math.round((ANNUAL_LEAVE_QUOTA_DAYS - totalUsed) * 10) / 10);

  return {
    year,
    totalQuota: ANNUAL_LEAVE_QUOTA_DAYS,
    usedApproved: Math.round(usedApproved * 10) / 10,
    usedPending: Math.round(usedPending * 10) / 10,
    totalUsed,
    remaining,
  };
}

export interface CaregiverMonthlyLeaveStat {
  caregiver: Caregiver;
  yearMonth: string;
  monthLeaveDays: number;
  monthUrgentCount: number;
  monthPendingCount: number;
  annualUsed: number;
  annualRemaining: number;
  weeklyOffLabel: string;
}

export function getCaregiversMonthlyLeaveStats(
  caregivers: Caregiver[],
  yearMonth: string, // YYYY-MM
  leaves: CaregiverLeaveRequest[]
): CaregiverMonthlyLeaveStat[] {
  const year = Number(yearMonth.slice(0, 4)) || new Date().getFullYear();

  return caregivers.map((caregiver) => {
    const quota = getCaregiverAnnualQuotaSummary(caregiver.id, year, leaves);
    const offInfo = getCaregiverWeeklyOffInfo(caregiver.id);

    let monthLeaveDays = 0;
    let monthUrgentCount = 0;
    let monthPendingCount = 0;

    leaves.forEach((l) => {
      if (l.caregiverId !== caregiver.id || l.status === 'cancelled') return;
      const daysInMonth = l.dates.filter((d) => d.startsWith(yearMonth)).length;
      if (daysInMonth === 0) return;

      if (l.leaveType === 'swap_shift' || l.leaveType === 'early_exit' || l.quotaDays === 0) {
        // Swap shift or company-permitted 0-quota urgent exit doesn't deduct leave days
      } else if (l.formKind === 'urgent' && l.urgentPeriod === 'half_morning' && daysInMonth === 1) {
        monthLeaveDays += 0.5;
      } else {
        monthLeaveDays += daysInMonth;
      }

      if (l.formKind === 'urgent') monthUrgentCount += 1;
      if (l.status === 'pending') monthPendingCount += 1;
    });

    return {
      caregiver,
      yearMonth,
      monthLeaveDays: Math.round(monthLeaveDays * 10) / 10,
      monthUrgentCount,
      monthPendingCount,
      annualUsed: quota.totalUsed,
      annualRemaining: quota.remaining,
      weeklyOffLabel: offInfo ? offInfo.thaiDay : '-',
    };
  });
}

export interface UrgentLeaveImpact {
  dateKey: string;
  thaiDayName: string;
  affectedShiftCode: CaregiverShiftCode | 'OFF';
  affectedShiftLabel: string;
  affectsNightWatch: boolean;
  nightWatchCaregiverId: string;
  coworkerOptions: {
    caregiver: Caregiver;
    shiftLabel: string;
    isOffThatDay: boolean;
  }[];
}

export function evaluateUrgentLeaveImpact(
  caregiverId: string,
  dateKey: string,
  caregivers: Caregiver[],
  settings: AppSettings
): UrgentLeaveImpact {
  const dt = parseDateKey(dateKey);
  const calInfo = analyzeThaiCalendarDay(dt, settings.customHolidays);
  const isHolidayWeekday =
    settings.dayMode === 'holiday' ||
    (settings.dayMode === 'auto' &&
      (calInfo.category === 'public_holiday' ||
        calInfo.category === 'long_weekend' ||
        calInfo.category === 'holiday_last_night'));

  const daySchedule = getEffectiveDaySchedule(
    dt.getDay(),
    isHolidayWeekday,
    false
  );

  const shiftCode = getScheduledShiftForCaregiver(caregiverId, daySchedule);
  const affectedShiftCode: CaregiverShiftCode | 'OFF' = shiftCode ?? 'OFF';
  const affectedShiftLabel = shiftCode
    ? `${CAREGIVER_SHIFTS[shiftCode].label} (${CAREGIVER_SHIFTS[shiftCode].timeRange})`
    : 'วันหยุดประจำสัปดาห์';
  const affectsNightWatch = daySchedule.nightWatchId === caregiverId;

  const coworkerOptions = caregivers
    .filter((c) => c.id !== caregiverId)
    .map((c) => {
      const cShift = getScheduledShiftForCaregiver(c.id, daySchedule);
      const isOffThatDay = daySchedule.offIds.includes(c.id);
      return {
        caregiver: c,
        shiftLabel: cShift
          ? `${CAREGIVER_SHIFTS[cShift].label} (${CAREGIVER_SHIFTS[cShift].timeRange})`
          : 'วันหยุดประจำสัปดาห์ (ว่าง)',
        isOffThatDay,
      };
    });

  return {
    dateKey,
    thaiDayName: `วัน${daySchedule.thaiDay}`,
    affectedShiftCode,
    affectedShiftLabel,
    affectsNightWatch,
    nightWatchCaregiverId: daySchedule.nightWatchId,
    coworkerOptions,
  };
}
