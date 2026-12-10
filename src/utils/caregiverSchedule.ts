import {
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverShiftCode,
  CaregiverShiftLog,
} from '../types/routine';
import { EffectiveClock, pad2 } from './scheduleEngine';

export const CAREGIVER_SHIFT_DURATION_HOURS = 8;
export const CAREGIVER_SHIFT_DURATION_MS = CAREGIVER_SHIFT_DURATION_HOURS * 60 * 60 * 1000;
export const CAREGIVER_PRE_OPEN_MINUTES = 15;
export const CAREGIVER_PRE_OPEN_MS = CAREGIVER_PRE_OPEN_MINUTES * 60 * 1000;

export interface CaregiverShiftDefinition {
  code: CaregiverShiftCode;
  label: string;
  timeRange: string;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

export const CAREGIVER_SHIFTS: Record<CaregiverShiftCode, CaregiverShiftDefinition> = {
  A: {
    code: 'A',
    label: 'กะ A',
    timeRange: '05:30–13:30 น.',
    startHour: 5,
    startMinute: 30,
    endHour: 13,
    endMinute: 30,
    accentBg: 'bg-[#F1F5F9]',
    accentText: 'text-[#334155]',
    accentBorder: 'border-[#CBD5E1]',
  },
  B: {
    code: 'B',
    label: 'กะ B',
    timeRange: '07:00–15:00 น.',
    startHour: 7,
    startMinute: 0,
    endHour: 15,
    endMinute: 0,
    accentBg: 'bg-[#FFF7ED]',
    accentText: 'text-[#9A3412]',
    accentBorder: 'border-[#FDBA74]',
  },
  C: {
    code: 'C',
    label: 'กะ C',
    timeRange: '09:00–17:00 น.',
    startHour: 9,
    startMinute: 0,
    endHour: 17,
    endMinute: 0,
    accentBg: 'bg-[#FEFCE8]',
    accentText: 'text-[#854D0E]',
    accentBorder: 'border-[#FDE047]',
  },
  D: {
    code: 'D',
    label: 'กะ D',
    timeRange: '15:00–23:00 น.',
    startHour: 15,
    startMinute: 0,
    endHour: 23,
    endMinute: 0,
    accentBg: 'bg-[#FEF3C7]',
    accentText: 'text-[#92400E]',
    accentBorder: 'border-[#F59E0B]',
  },
};

export const SHIFT_CODES_ORDER: CaregiverShiftCode[] = ['A', 'B', 'C', 'D'];

export const INITIAL_CAREGIVERS: Caregiver[] = [
  { id: 'cg-kuk', nickname: 'พี่กุ๊ก', englishName: "P'Kuk", emoji: '🌻', pin: '1111' },
  { id: 'cg-ek', nickname: 'พี่เอก', englishName: "P'Ek", emoji: '🌿', pin: '2222' },
  { id: 'cg-kade', nickname: 'พี่เกด', englishName: "P'Kade", emoji: '🌸', pin: '3333' },
  { id: 'cg-kik', nickname: 'พี่กิ๊ก', englishName: "P'Kik", emoji: '🦋', pin: '4444' },
];

export interface WeeklyCaregiverDaySchedule {
  dayOfWeek: number; // 0=Sun, 1=Mon, ..., 6=Sat
  thaiDay: string;
  shortDay: string;
  shifts: Record<CaregiverShiftCode, string[]>; // Caregiver IDs
  offIds: string[];
  nightWatchId: string;
}

/**
 * Official Regular Working Hours Schedule & Night Watch (Caregivers ONLY — Driving excluded)
 * Source: ตารางงานวันเวลาทำงานปกติ & ตารางไนท์วอช
 */
export const WEEKLY_CAREGIVER_SCHEDULE: WeeklyCaregiverDaySchedule[] = [
  {
    dayOfWeek: 1,
    thaiDay: 'จันทร์',
    shortDay: 'จ.',
    shifts: {
      A: ['cg-kuk'],
      B: [],
      C: [],
      D: ['cg-ek', 'cg-kade', 'cg-kik'],
    },
    offIds: [],
    nightWatchId: 'cg-ek',
  },
  {
    dayOfWeek: 2,
    thaiDay: 'อังคาร',
    shortDay: 'อ.',
    shifts: {
      A: ['cg-ek'],
      B: [],
      C: [],
      D: ['cg-kade', 'cg-kuk', 'cg-kik'],
    },
    offIds: [],
    nightWatchId: 'cg-kade',
  },
  {
    dayOfWeek: 3,
    thaiDay: 'พุธ',
    shortDay: 'พ.',
    shifts: {
      A: ['cg-kade'],
      B: [],
      C: [],
      D: ['cg-ek', 'cg-kuk', 'cg-kik'],
    },
    offIds: [],
    nightWatchId: 'cg-kik',
  },
  {
    dayOfWeek: 4,
    thaiDay: 'พฤหัสบดี',
    shortDay: 'พฤ.',
    shifts: {
      A: ['cg-kik'],
      B: [],
      C: [],
      D: ['cg-ek', 'cg-kuk'],
    },
    offIds: ['cg-kade'],
    nightWatchId: 'cg-kuk',
  },
  {
    dayOfWeek: 5,
    thaiDay: 'ศุกร์',
    shortDay: 'ศ.',
    shifts: {
      A: ['cg-kuk'],
      B: [],
      C: [],
      D: ['cg-ek', 'cg-kade'],
    },
    offIds: ['cg-kik'],
    nightWatchId: 'cg-ek',
  },
  {
    dayOfWeek: 6,
    thaiDay: 'เสาร์',
    shortDay: 'ส.',
    shifts: {
      A: [],
      B: ['cg-ek'],
      C: ['cg-kik'],
      D: ['cg-kade'],
    },
    offIds: ['cg-kuk'],
    nightWatchId: 'cg-kade',
  },
  {
    dayOfWeek: 0,
    thaiDay: 'อาทิตย์',
    shortDay: 'อา.',
    shifts: {
      A: [],
      B: ['cg-kade'],
      C: ['cg-kik'],
      D: ['cg-kuk'],
    },
    offIds: ['cg-ek'],
    nightWatchId: 'cg-kuk',
  },
];

/**
 * Returns the exact effective timestamp (ms) matching clock.dateKey + clock.hour/minute/second.
 * Works identically for both real authoritative internet time and Mock Time simulation.
 */
export function getEffectiveTimestampMs(clock: EffectiveClock): number {
  const [y, m, d] = clock.dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, clock.hour, clock.minute, clock.second).getTime();
}

export function isSchoolHolidayForCaregivers(clock: EffectiveClock, settings: AppSettings): boolean {
  if (settings.dayMode === 'holiday') return true;
  if (settings.dayMode === 'auto') {
    const cat = clock.calendarInfo.category;
    return cat === 'public_holiday' || cat === 'long_weekend' || cat === 'holiday_last_night';
  }
  return false;
}

export interface ResolvedDayCaregiverSchedule extends WeeklyCaregiverDaySchedule {
  adjustmentNote: string | null;
}

/**
 * Resolves the caregiver schedule for a given day-of-week applying official rules:
 * 1. วันหยุดนักขัตฤกษ์ / ปิดเทอม / วันหยุดโรงเรียน (Mon-Fri): กะ A -> กะ B
 * 2. มีเด็กไปโรงเรียนวันเสาร์-อาทิตย์ (caregiverWeekendSchoolDay): กะ B -> กะ A
 */
export function getEffectiveDaySchedule(
  dayOfWeek: number,
  isHolidayWeekday: boolean,
  weekendSchoolDay: boolean
): ResolvedDayCaregiverSchedule {
  const base =
    WEEKLY_CAREGIVER_SCHEDULE.find((d) => d.dayOfWeek === dayOfWeek) ??
    WEEKLY_CAREGIVER_SCHEDULE[0];

  const shifts: Record<CaregiverShiftCode, string[]> = {
    A: [...base.shifts.A],
    B: [...base.shifts.B],
    C: [...base.shifts.C],
    D: [...base.shifts.D],
  };

  let adjustmentNote: string | null = null;
  const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  if (isWeekday && isHolidayWeekday && shifts.A.length > 0) {
    shifts.B = [...shifts.B, ...shifts.A];
    shifts.A = [];
    adjustmentNote = 'วันหยุดนักขัตฤกษ์/ปิดเทอม: กะ A (05:30–13:30) ปรับเป็นกะ B (07:00–15:00) อัตโนมัติ';
  } else if (isWeekend && weekendSchoolDay && shifts.B.length > 0) {
    shifts.A = [...shifts.A, ...shifts.B];
    shifts.B = [];
    adjustmentNote = 'มีเด็กไปโรงเรียนวันเสาร์–อาทิตย์: กะ B (07:00–15:00) ย้ายมาเป็นกะ A (05:30–13:30) อัตโนมัติ';
  }

  return {
    ...base,
    shifts,
    adjustmentNote,
  };
}

export function getScheduledShiftForCaregiver(
  caregiverId: string,
  daySchedule: ResolvedDayCaregiverSchedule
): CaregiverShiftCode | null {
  for (const code of SHIFT_CODES_ORDER) {
    if (daySchedule.shifts[code].includes(caregiverId)) {
      return code;
    }
  }
  return null;
}

export function getShiftWindowMsForDate(
  dateKey: string,
  shiftCode: CaregiverShiftCode
): { openAtMs: number; startMs: number; endMs: number } {
  const [y, m, d] = dateKey.split('-').map(Number);
  const def = CAREGIVER_SHIFTS[shiftCode];
  const startMs = new Date(y, (m || 1) - 1, d || 1, def.startHour, def.startMinute, 0).getTime();
  const endMs = new Date(y, (m || 1) - 1, d || 1, def.endHour, def.endMinute, 0).getTime();
  const openAtMs = startMs - CAREGIVER_PRE_OPEN_MS;
  return { openAtMs, startMs, endMs };
}

/**
 * Unlock time for clock-out:
 * - Normal schedule window: at least 8 hours after clock-in AND not before scheduled shift end.
 * - Early-unlocked by Admin/Creator (arriving many hours early): strictly 8 hours after clock-in.
 */
export function computeCaregiverUnlockClockOutMs(
  clockInMs: number,
  dateKey: string,
  shiftCode: CaregiverShiftCode,
  isEarlyUnlocked = false
): number {
  const eightHoursAfterInMs = clockInMs + CAREGIVER_SHIFT_DURATION_MS;
  if (isEarlyUnlocked) {
    return eightHoursAfterInMs;
  }
  const shiftEndMs = getShiftWindowMsForDate(dateKey, shiftCode).endMs;
  return Math.max(eightHoursAfterInMs, shiftEndMs);
}

export function isCaregiverEarlyUnlockedForDate(
  caregiverId: string,
  dateKey: string,
  settings: AppSettings
): boolean {
  return (
    settings.caregiverEarlyUnlockDateKey === dateKey &&
    Array.isArray(settings.caregiverEarlyUnlockIds) &&
    settings.caregiverEarlyUnlockIds.includes(caregiverId)
  );
}

export function getCaregiverDayLog(
  caregiverId: string,
  dateKey: string,
  caregiverLogs: CaregiverShiftLog[]
): CaregiverShiftLog | null {
  return (
    caregiverLogs.find((l) => l.caregiverId === caregiverId && l.dateKey === dateKey) ?? null
  );
}

export function getCaregiverReplacementInfo(
  caregiverId: string,
  dateKey: string,
  daySchedule: ResolvedDayCaregiverSchedule,
  caregiverLeaves: CaregiverLeaveRequest[]
): { shiftCode: CaregiverShiftCode; replacingNickname: string } | null {
  for (const lv of caregiverLeaves) {
    if (lv.status !== 'approved' && lv.status !== 'admin_recorded') continue;
    if (!lv.dates.includes(dateKey)) continue;
    if (lv.replacementCaregiverId !== caregiverId) continue;
    const replacedShift = getScheduledShiftForCaregiver(lv.caregiverId, daySchedule);
    if (replacedShift) {
      return {
        shiftCode: replacedShift,
        replacingNickname: lv.caregiverNickname,
      };
    }
  }
  return null;
}

export function formatTimeFromMs(ms: number): string {
  const dt = new Date(ms);
  return `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
}

export function formatDurationThai(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} นาที`;
  if (minutes === 0) return `${hours} ชม.`;
  return `${hours} ชม. ${minutes} น.`;
}

export function formatCountdownHHMM(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.ceil(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return `${pad2(hours)}:${pad2(minutes)}`;
}

export interface CaregiverLiveStatus {
  caregiver: Caregiver;
  scheduledShift: CaregiverShiftCode | null;
  replacementShift: CaregiverShiftCode | null;
  replacingNickname: string | null;
  authorizedShift: CaregiverShiftCode | null;
  activeLeaveToday: CaregiverLeaveRequest | null;
  isOffToday: boolean;
  isNightWatchTonight: boolean;
  activeLog: CaregiverShiftLog | null;
  completedLogsToday: CaregiverShiftLog[];
  hasCompletedToday: boolean;
  // Auto-duty when attendance clock-in/out mode is turned OFF:
  isAutoDuty: boolean;
  autoShiftStartLabel: string | null;
  autoShiftEndLabel: string | null;
  // When activeLog exists (or auto-duty active):
  elapsedMs: number;
  remainingMs: number;
  progressPercent: number;
  canClockOut: boolean;
  unlockClockOutTimeLabel: string | null;
  // When not clocked in yet:
  isEarlyUnlockedToday: boolean;
  clockInWindowOpen: boolean;
  clockInBeforeOpen: boolean;
  clockInAfterEnd: boolean;
  clockInOpensAtLabel: string | null;
  clockInEndsAtLabel: string | null;
  isWithinScheduledShiftNow: boolean;
}

export function evaluateCaregiverStatuses(
  caregivers: Caregiver[],
  caregiverLogs: CaregiverShiftLog[],
  clock: EffectiveClock,
  settings: AppSettings,
  caregiverLeaves: CaregiverLeaveRequest[] = []
): {
  daySchedule: ResolvedDayCaregiverSchedule;
  statuses: CaregiverLiveStatus[];
  onDutyList: CaregiverLiveStatus[];
  readyToClockOutList: CaregiverLiveStatus[];
  scheduledNowIds: string[];
  nightWatchCaregiver: Caregiver | null;
  effectiveNowMs: number;
} {
  const effectiveNowMs = getEffectiveTimestampMs(clock);
  const attendanceEnabled = settings.caregiverAttendanceEnabled !== false;
  const holidayWeekday = isSchoolHolidayForCaregivers(clock, settings);
  const daySchedule = getEffectiveDaySchedule(
    clock.dayOfWeek,
    holidayWeekday,
    false
  );

  const statuses: CaregiverLiveStatus[] = caregivers.map((caregiver) => {
    const scheduledShift = getScheduledShiftForCaregiver(caregiver.id, daySchedule);
    const replacementInfo = getCaregiverReplacementInfo(
      caregiver.id,
      clock.dateKey,
      daySchedule,
      caregiverLeaves
    );
    const replacementShift = replacementInfo?.shiftCode ?? null;
    const replacingNickname = replacementInfo?.replacingNickname ?? null;
    const authorizedShift = replacementShift ?? scheduledShift;

    const activeLeaveToday =
      caregiverLeaves.find(
        (l) =>
          l.caregiverId === caregiver.id &&
          (l.status === 'approved' || l.status === 'admin_recorded') &&
          l.dates.includes(clock.dateKey)
      ) ?? null;

    const isOffToday = daySchedule.offIds.includes(caregiver.id);
    const isNightWatchTonight = daySchedule.nightWatchId === caregiver.id;

    // Most recent active 'on_duty' log for this caregiver (ignored when attendance mode is OFF)
    const rawActiveLog =
      caregiverLogs.find(
        (l) => l.caregiverId === caregiver.id && l.status === 'on_duty'
      ) ?? null;
    const activeLog = attendanceEnabled ? rawActiveLog : null;

    const completedLogsToday = caregiverLogs.filter(
      (l) =>
        l.caregiverId === caregiver.id &&
        l.status === 'completed' &&
        l.dateKey === clock.dateKey
    );
    const hasCompletedToday = completedLogsToday.length > 0;

    const isEarlyUnlockedToday = isCaregiverEarlyUnlockedForDate(
      caregiver.id,
      clock.dateKey,
      settings
    );

    let clockInWindowOpen = false;
    let clockInBeforeOpen = false;
    let clockInAfterEnd = false;
    let clockInOpensAtLabel: string | null = null;
    let clockInEndsAtLabel: string | null = null;
    let isWithinScheduledShiftNow = false;
    let autoShiftStartLabel: string | null = null;
    let autoShiftEndLabel: string | null = null;
    let shiftWin: { openAtMs: number; startMs: number; endMs: number } | null = null;

    if (authorizedShift) {
      shiftWin = getShiftWindowMsForDate(clock.dateKey, authorizedShift);
      autoShiftStartLabel = formatTimeFromMs(shiftWin.startMs);
      autoShiftEndLabel = formatTimeFromMs(shiftWin.endMs);
      clockInOpensAtLabel = formatTimeFromMs(shiftWin.openAtMs);
      clockInEndsAtLabel = autoShiftEndLabel;
      clockInBeforeOpen = !isEarlyUnlockedToday && effectiveNowMs < shiftWin.openAtMs;
      clockInAfterEnd = effectiveNowMs > shiftWin.endMs;
      clockInWindowOpen =
        attendanceEnabled &&
        !activeLeaveToday &&
        !activeLog &&
        !hasCompletedToday &&
        (isEarlyUnlockedToday || effectiveNowMs >= shiftWin.openAtMs) &&
        effectiveNowMs <= shiftWin.endMs;
      isWithinScheduledShiftNow =
        !activeLeaveToday &&
        effectiveNowMs >= shiftWin.startMs &&
        effectiveNowMs <= shiftWin.endMs;
    }

    const isAutoDuty =
      !attendanceEnabled &&
      Boolean(authorizedShift) &&
      !activeLeaveToday;

    let elapsedMs = 0;
    let remainingMs = 0;
    let progressPercent = 0;
    let canClockOut = false;
    let unlockClockOutTimeLabel: string | null = null;

    if (activeLog) {
      elapsedMs = Math.max(0, effectiveNowMs - activeLog.clockInMs);
      remainingMs = Math.max(0, activeLog.unlockClockOutMs - effectiveNowMs);
      progressPercent = Math.min(100, Math.round((elapsedMs / CAREGIVER_SHIFT_DURATION_MS) * 100));
      canClockOut = effectiveNowMs >= activeLog.unlockClockOutMs;
      unlockClockOutTimeLabel = formatTimeFromMs(activeLog.unlockClockOutMs);
    } else if (isAutoDuty && shiftWin) {
      unlockClockOutTimeLabel = autoShiftEndLabel;
      if (effectiveNowMs >= shiftWin.startMs) {
        elapsedMs = Math.min(
          CAREGIVER_SHIFT_DURATION_MS,
          Math.max(0, effectiveNowMs - shiftWin.startMs)
        );
        remainingMs = Math.max(0, shiftWin.endMs - effectiveNowMs);
        progressPercent = Math.min(
          100,
          Math.round((elapsedMs / CAREGIVER_SHIFT_DURATION_MS) * 100)
        );
        canClockOut = effectiveNowMs >= shiftWin.endMs;
      } else {
        elapsedMs = 0;
        remainingMs = CAREGIVER_SHIFT_DURATION_MS;
        progressPercent = 0;
        canClockOut = false;
      }
    }

    return {
      caregiver,
      scheduledShift,
      replacementShift,
      replacingNickname,
      authorizedShift,
      activeLeaveToday,
      isOffToday,
      isNightWatchTonight,
      activeLog,
      completedLogsToday,
      hasCompletedToday,
      isAutoDuty,
      autoShiftStartLabel,
      autoShiftEndLabel,
      elapsedMs,
      remainingMs,
      progressPercent,
      canClockOut,
      unlockClockOutTimeLabel,
      isEarlyUnlockedToday,
      clockInWindowOpen,
      clockInBeforeOpen,
      clockInAfterEnd,
      clockInOpensAtLabel,
      clockInEndsAtLabel,
      isWithinScheduledShiftNow,
    };
  });

  const onDutyList = statuses.filter((s) => s.activeLog !== null || s.isAutoDuty);
  const readyToClockOutList = onDutyList.filter((s) => s.canClockOut);
  const scheduledNowIds = statuses
    .filter((s) => s.isWithinScheduledShiftNow)
    .map((s) => s.caregiver.id);
  const nightWatchCaregiver =
    caregivers.find((c) => c.id === daySchedule.nightWatchId) ?? null;

  return {
    daySchedule,
    statuses,
    onDutyList,
    readyToClockOutList,
    scheduledNowIds,
    nightWatchCaregiver,
    effectiveNowMs,
  };
}
