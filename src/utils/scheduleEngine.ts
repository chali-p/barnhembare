import { ACTION_CATALOG, TEAM_META } from '../data/initialData';
import {
  ActionDefinition,
  ActionId,
  ActionPermission,
  AppSettings,
  BuiltInActionId,
  CheckInLog,
  CustomAction,
  HolidaySubMode,
  Member,
} from '../types/routine';
import {
  analyzeThaiCalendarDay,
  AutoCalendarAnalysis,
  formatDateKey,
  formatThaiDateDisplay,
  parseDateKey,
} from './thaiHolidays';

export const THAI_DAY_NAMES = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];

export const THAI_DAY_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

export interface EffectiveClock {
  dateObj: Date;
  dayOfWeek: number; // 0-6
  hour: number;
  minute: number;
  second: number;
  totalMinutes: number;
  timeString: string; // HH:MM
  timeWithSeconds: string; // HH:MM:SS
  dateKey: string; // YYYY-MM-DD
  thaiDateDisplay: string; // e.g. 6 ธ.ค. 2569
  dayName: string;
  isMocked: boolean;
  calendarInfo: AutoCalendarAnalysis;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getEffectiveClock(now: Date, settings: AppSettings): EffectiveClock {
  const second = now.getSeconds();

  if (settings.mockTime.enabled) {
    const { dateString, dayOfWeek, hour, minute } = settings.mockTime;
    let baseDate: Date;

    if (dateString && /^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      baseDate = parseDateKey(dateString);
    } else {
      baseDate = new Date(now);
      const diff = dayOfWeek - baseDate.getDay();
      baseDate.setDate(baseDate.getDate() + diff);
    }

    const effectiveDow = baseDate.getDay();
    const dateKey = formatDateKey(baseDate);
    const calendarInfo = analyzeThaiCalendarDay(baseDate, settings.customHolidays);

    return {
      dateObj: baseDate,
      dayOfWeek: effectiveDow,
      hour,
      minute,
      second,
      totalMinutes: hour * 60 + minute,
      timeString: `${pad2(hour)}:${pad2(minute)}`,
      timeWithSeconds: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
      dateKey,
      thaiDateDisplay: formatThaiDateDisplay(baseDate),
      dayName: THAI_DAY_NAMES[effectiveDow],
      isMocked: true,
      calendarInfo,
    };
  }

  const dayOfWeek = now.getDay();
  const hour = now.getHours();
  const minute = now.getMinutes();
  const dateKey = formatDateKey(now);
  const calendarInfo = analyzeThaiCalendarDay(now, settings.customHolidays);

  return {
    dateObj: now,
    dayOfWeek,
    hour,
    minute,
    second,
    totalMinutes: hour * 60 + minute,
    timeString: `${pad2(hour)}:${pad2(minute)}`,
    timeWithSeconds: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    dateKey,
    thaiDateDisplay: formatThaiDateDisplay(now),
    dayName: THAI_DAY_NAMES[dayOfWeek],
    isMocked: false,
    calendarInfo,
  };
}

function inRange(totalMinutes: number, startH: number, startM: number, endH: number, endM: number): boolean {
  const start = startH * 60 + startM;
  const end = endH * 60 + endM;
  return totalMinutes >= start && totalMinutes <= end;
}

export interface ActiveScheduleContext {
  title: string;
  ruleBanner: string;
  isSaturdayFreeDay: boolean;
  activeActions: ActionDefinition[];
  alwaysAvailableActions: ActionDefinition[];
  upcomingHint: string;
}

function buildHolidaySchedule(
  m: number,
  subMode: HolidaySubMode,
  titlePrefix: string,
  alwaysAvailableActions: ActionDefinition[]
): ActiveScheduleContext {
  const activeIds: BuiltInActionId[] = [];

  if (subMode === 'with_caretaker') {
    if (inRange(m, 8, 0, 20, 20)) activeIds.push('holiday_phone');
    if (inRange(m, 18, 0, 20, 45)) activeIds.push('homework_extend');
    if (inRange(m, 18, 0, 23, 59)) activeIds.push('bedtime_return');

    return {
      title: `${titlePrefix} · มีพี่เลี้ยงอยู่`,
      ruleBanner:
        'วันหยุดนักขัตฤกษ์/วันหยุดยาว (มีพี่เลี้ยงอยู่) สามารถขอขยายเวลาได้ถึง 22:45 น. โดยต้องกดขอก่อน 20:45 น.',
      isSaturdayFreeDay: false,
      activeActions: activeIds.map((id) => ACTION_CATALOG[id]),
      alwaysAvailableActions,
      upcomingHint:
        activeIds.length === 0
          ? 'ช่วงเช้าก่อน 08:00 น. พักผ่อนได้ตามสบาย ปุ่มรับมือถือวันหยุดเปิดเวลา 08:00 น.'
          : 'อย่าลืมคืนมือถือก่อน 21:00 น. (หรือ 22:45 น. หากได้รับสิทธิ์ขยายเวลา)',
    };
  }

  if (subMode === 'no_caretaker') {
    if (inRange(m, 8, 0, 20, 20)) activeIds.push('holiday_phone');
    if (inRange(m, 18, 0, 23, 59)) activeIds.push('bedtime_return');

    return {
      title: `${titlePrefix} · ไม่มีพี่เลี้ยง`,
      ruleBanner: 'วันหยุดกรณีไม่มีพี่เลี้ยงอยู่ คืนมือถือเวลา 21:00 น. ทุกคน (งดขอขยายเวลา)',
      isSaturdayFreeDay: false,
      activeActions: activeIds.map((id) => ACTION_CATALOG[id]),
      alwaysAvailableActions,
      upcomingHint:
        activeIds.length === 0
          ? 'ปุ่มรับมือถือวันหยุดจะเปิดตั้งแต่ 08:00 น. และคืนมือถือภายใน 21:00 น.'
          : 'ทุกคนคืนมือถือและเข้านอนภายในเวลา 21:00 น. ตรงเวลา',
    };
  }

  // subMode === 'last_night'
  if (inRange(m, 18, 15, 20, 20)) activeIds.push('sunday_prep_phone');
  if (inRange(m, 18, 15, 23, 59)) activeIds.push('sunday_bedtime');

  return {
    title: `${titlePrefix} (คืนสุดท้ายก่อนเปิดเรียน)`,
    ruleBanner:
      'พรุ่งนี้เปิดเรียน! เตรียมรีดผ้า อาบน้ำ ตรวจชุด 18:15–20:20 น. และคืนมือถือภายใน 21:00 น. ทุกคน (งดขอขยายเวลา)',
    isSaturdayFreeDay: false,
    activeActions: activeIds.map((id) => ACTION_CATALOG[id]),
    alwaysAvailableActions,
    upcomingHint:
      activeIds.length === 0
        ? 'ช่วงเย็น 18:15–20:20 น. เตรียมตรวจชุด + รับมือถือ และคืนภายใน 21:00 น.'
        : 'คืนก่อนเปิดเรียน งดขอขยายเวลาทุกคน ส่งคืนมือถือก่อน 21:00 น.',
  };
}

function buildSaturdayFreeDaySchedule(
  m: number,
  members: Member[],
  alwaysAvailableActions: ActionDefinition[]
): ActiveScheduleContext {
  const activeIds: BuiltInActionId[] = [];
  const hasPenaltyMembers = members.some((kid) => kid.noFreeDayPenalty);

  if (hasPenaltyMembers && inRange(m, 18, 0, 23, 59)) {
    activeIds.push('bedtime_return');
  }

  return {
    title: 'วันเสาร์ Free Day',
    ruleBanner: hasPenaltyMembers
      ? 'วันนี้วันเสาร์ Free Day พักผ่อนตามอัธยาศัย ยกเว้นสมาชิกที่ติดสถานะ "งด Free Day" ต้องปฏิบัติตามกติกาคืนมือถือตามเวลา'
      : 'วันเสาร์ Free Day ปิดระบบเช็คอินประจำวัน พักผ่อนตามอัธยาศัยได้เลยนะเด็กๆ',
    isSaturdayFreeDay: true,
    activeActions: activeIds.map((id) => ACTION_CATALOG[id]),
    alwaysAvailableActions,
    upcomingHint: 'พรุ่งนี้วันอาทิตย์ เช็คอินตื่นนอนเวลา 08:00–08:20 น.',
  };
}

function buildSundaySchedule(
  m: number,
  alwaysAvailableActions: ActionDefinition[]
): ActiveScheduleContext {
  const activeIds: BuiltInActionId[] = [];
  if (inRange(m, 8, 0, 8, 20)) activeIds.push('sunday_wakeup');
  if (inRange(m, 18, 15, 20, 20)) activeIds.push('sunday_prep_phone');
  if (inRange(m, 18, 15, 23, 59)) activeIds.push('sunday_bedtime');

  let upcomingHint = 'เช็คอินตื่นนอน 08:00–08:20 น. · รีดผ้าตรวจชุด 18:15–20:20 น. · คืนมือถือ 21:00 น.';
  if (m < 8 * 60) upcomingHint = 'กิจกรรมถัดไป: เช็คอินตื่นนอน เวลา 08:00–08:20 น.';
  else if (m > 8 * 60 + 20 && m < 18 * 60 + 15)
    upcomingHint = 'กิจกรรมถัดไป: รีดผ้า อาบน้ำ ตรวจชุด + รับมือถือ เวลา 18:15–20:20 น.';

  return {
    title: 'วันอาทิตย์ (เตรียมตัวก่อนเปิดเรียน)',
    ruleBanner:
      'วันอาทิตย์ตื่นนอน 08:00–08:20 น. ตอนเย็นรีดผ้า อาบน้ำ ตรวจชุด 18:15–20:20 น. และเก็บมือถือเข้านอน 21:00 น.',
    isSaturdayFreeDay: false,
    activeActions: activeIds.map((id) => ACTION_CATALOG[id]),
    alwaysAvailableActions,
    upcomingHint,
  };
}

function buildSchoolWeekdaySchedule(
  clock: EffectiveClock,
  isNoUniformEvening: boolean,
  customTitle: string,
  alwaysAvailableActions: ActionDefinition[]
): ActiveScheduleContext {
  const m = clock.totalMinutes;
  const activeIds: BuiltInActionId[] = [];

  if (inRange(m, 6, 30, 6, 40)) activeIds.push('breakfast');
  if (inRange(m, 6, 45, 7, 1)) activeIds.push('go_school_junior');
  if (inRange(m, 7, 10, 7, 21)) activeIds.push('go_school_senior');
  if (inRange(m, 15, 0, 18, 0)) activeIds.push('return_home');

  if (!isNoUniformEvening) {
    // Mon - Thu before a school day
    if (inRange(m, 18, 30, 20, 20)) {
      activeIds.push('uniform_and_phone');
      activeIds.push('cartoon_register');
    }
  } else {
    // Friday OR weekday evening right before a holiday (no uniform needed tomorrow)
    if (inRange(m, 18, 15, 20, 0)) {
      activeIds.push('friday_phone');
    }
  }

  if (inRange(m, 20, 30, 20, 45)) {
    activeIds.push('homework_extend');
  }

  if (inRange(m, 18, isNoUniformEvening ? 15 : 30, 23, 59)) {
    activeIds.push('bedtime_return');
  }

  let upcomingHint = 'ทำกิจวัตรให้ตรงเวลาและดูแลมือถือตามจุดทำการบ้านนะ';
  if (m < 6 * 60 + 30)
    upcomingHint = 'กิจกรรมถัดไป: กินข้าวเช้า (06:30–06:40 น.) · เด็กเล็กไปโรงเรียน (06:45–07:01 น.) · เด็กโตไปโรงเรียน (07:10–07:21 น.)';
  else if (m > 6 * 60 + 40 && m < 6 * 60 + 45)
    upcomingHint = 'เตรียมตัวกด "เด็กเล็กไปโรงเรียน" เวลา 06:45–07:01 น.';
  else if (m > 7 * 60 + 1 && m < 7 * 60 + 10)
    upcomingHint = 'เตรียมตัวกด "เด็กโตไปโรงเรียน" เวลา 07:10–07:21 น.';
  else if (m > 7 * 60 + 21 && m < 15 * 60)
    upcomingHint = 'ตั้งใจเรียนนะเด็กๆ ปุ่มกลับบ้าน + เก็บมือถือเปิดเวลา 15:00–18:00 น.';
  else if (m > 18 * 60 && m < (isNoUniformEvening ? 18 * 60 + 15 : 18 * 60 + 30))
    upcomingHint = isNoUniformEvening
      ? 'กิจกรรมถัดไป: รับมือถือ (งดตรวจชุดก่อนวันหยุด) เวลา 18:15–20:00 น.'
      : 'กิจกรรมถัดไป: ตรวจชุด + รับมือถือ เวลา 18:30–20:20 น.';

  return {
    title: customTitle,
    ruleBanner: isNoUniformEvening
      ? 'พรุ่งนี้วันหยุด! ตอนเย็นงดตรวจชุด รับมือถือได้ 18:15–20:00 น. และคืนมือถือก่อน 21:00 น. (ขอขยายเวลาได้ 20:30–20:45 น.)'
      : 'ตอนเย็นตรวจชุด 18:30–20:20 น. ดูการ์ตูน 19:45–20:00 น. ขอขยายเวลา 20:30–20:45 น. และคืนมือถือก่อน 21:00 น.',
    isSaturdayFreeDay: false,
    activeActions: activeIds.map((id) => ACTION_CATALOG[id]),
    alwaysAvailableActions,
    upcomingHint,
  };
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function customActionToDefinition(ca: CustomAction): ActionDefinition {
  const scheduleLabels: Record<CustomAction['scheduleType'], string> = {
    always: 'แสดงตลอดเวลา',
    everyday: `ทุกวัน ${ca.startTime}–${ca.endTime} น.`,
    school_weekdays: `วันเรียนปกติ ${ca.startTime}–${ca.endTime} น.`,
    weekends_holidays: `วันหยุด/เสาร์-อาทิตย์ ${ca.startTime}–${ca.endTime} น.`,
  };

  return {
    id: ca.id,
    label: ca.emoji ? `${ca.emoji} ${ca.label}` : ca.label,
    shortLabel: ca.label,
    emoji: ca.emoji || '✨',
    description: ca.description || 'ปุ่มคำสั่งเพิ่มเติมที่พี่เลี้ยงสร้างไว้',
    timeWindowLabel: scheduleLabels[ca.scheduleType],
    category: ca.phoneEffect !== 'none' ? 'phone' : 'routine',
    isCustom: true,
    isAlwaysAvailable: ca.scheduleType === 'always',
  };
}

function getActiveCustomActions(
  clock: EffectiveClock,
  settings: AppSettings,
  customActions: CustomAction[]
): ActionDefinition[] {
  const m = clock.totalMinutes;
  const isSchoolDayToday =
    settings.dayMode === 'holiday'
      ? false
      : settings.dayMode === 'auto'
      ? clock.calendarInfo.category === 'weekday_school' ||
        clock.calendarInfo.category === 'friday_school'
      : clock.dayOfWeek >= 1 && clock.dayOfWeek <= 5;

  return customActions
    .filter((ca) => {
      if (ca.scheduleType === 'always') return true;
      const start = parseMinutes(ca.startTime);
      const end = parseMinutes(ca.endTime);
      const timeMatch = start <= end ? m >= start && m <= end : m >= start || m <= end;
      if (!timeMatch) return false;

      if (ca.scheduleType === 'everyday') return true;
      if (ca.scheduleType === 'school_weekdays') return isSchoolDayToday;
      if (ca.scheduleType === 'weekends_holidays') return !isSchoolDayToday;
      return true;
    })
    .map(customActionToDefinition);
}

export function getActiveSchedule(
  clock: EffectiveClock,
  settings: AppSettings,
  members: Member[],
  customActions: CustomAction[] = []
): ActiveScheduleContext {
  const m = clock.totalMinutes;
  const day = clock.dayOfWeek;
  const alwaysAvailableActions: ActionDefinition[] = [];
  const activeCustomDefs = getActiveCustomActions(clock, settings, customActions);

  const attachCustom = (ctx: ActiveScheduleContext): ActiveScheduleContext => ({
    ...ctx,
    activeActions: [...ctx.activeActions, ...activeCustomDefs],
  });

  // 1. Manual Holiday Override (Admin explicitly forced Holiday mode)
  if (settings.dayMode === 'holiday') {
    return attachCustom(
      buildHolidaySchedule(
        m,
        settings.holidaySubMode,
        'โหมดวันหยุดยาว (ตั้งค่าโดยพี่เลี้ยง)',
        alwaysAvailableActions
      )
    );
  }

  // 2. Automatic Thai Calendar Mode (Default — automatically detects Weekdays excluding Public Holidays, Sat, Sun, and Long Weekends!)
  if (settings.dayMode === 'auto') {
    const info = clock.calendarInfo;

    if (info.category === 'saturday_freeday') {
      return attachCustom(buildSaturdayFreeDaySchedule(m, members, alwaysAvailableActions));
    }

    if (info.category === 'sunday_pre_school') {
      return attachCustom(buildSundaySchedule(m, alwaysAvailableActions));
    }

    if (info.category === 'holiday_last_night') {
      const label = info.holidayName
        ? info.holidayName
        : `วันหยุดยาว ${info.consecutiveOffDays} วัน`;
      return attachCustom(buildHolidaySchedule(m, 'last_night', label, alwaysAvailableActions));
    }

    if (info.category === 'public_holiday' || info.category === 'long_weekend') {
      const subMode: HolidaySubMode = settings.autoHolidayHasCaretaker
        ? 'with_caretaker'
        : 'no_caretaker';
      return attachCustom(buildHolidaySchedule(m, subMode, info.badgeText, alwaysAvailableActions));
    }

    // Regular school day (Mon–Fri, automatically excluding public holidays & custom school breaks)
    const isFridayOrEveOfHoliday = info.category === 'friday_school' || !info.isTomorrowSchoolDay;
    const title =
      info.category === 'friday_school'
        ? 'วันศุกร์ (วันเรียนปกติ · งดตรวจชุดเย็น)'
        : !info.isTomorrowSchoolDay
        ? `${clock.dayName} (วันเรียนปกติ · พรุ่งนี้วันหยุดงดตรวจชุด)`
        : `${clock.dayName} (วันไปโรงเรียนปกติ)`;

    return attachCustom(
      buildSchoolWeekdaySchedule(clock, isFridayOrEveOfHoliday, title, alwaysAvailableActions)
    );
  }

  // 3. Manual Normal Mode (strictly by day-of-week Mon–Sun ignoring holiday calendar)
  if (day === 6) {
    return attachCustom(buildSaturdayFreeDaySchedule(m, members, alwaysAvailableActions));
  }
  if (day === 0) {
    return attachCustom(buildSundaySchedule(m, alwaysAvailableActions));
  }
  const isFriday = day === 5;
  return attachCustom(
    buildSchoolWeekdaySchedule(
      clock,
      isFriday,
      isFriday ? 'วันศุกร์ (วันเรียนปกติ · งดตรวจชุดเย็น)' : `${clock.dayName} (วันไปโรงเรียนปกติ)`,
      alwaysAvailableActions
    )
  );
}

export function isMemberAllowedForAction(
  member: Member,
  actionId: ActionId,
  permissions: Record<string, ActionPermission>,
  isSaturdayFreeDay: boolean
): boolean {
  // On Saturday Free Day, only penalty kids use bedtime_return (deposit_charge is open to all)
  if (isSaturdayFreeDay && actionId === 'bedtime_return') {
    return member.noFreeDayPenalty;
  }

  const perm = permissions[actionId];
  if (!perm) return true;

  if (perm.mode === 'individual') {
    return perm.allowedMemberIds.includes(member.id);
  }
  return perm.allowedTeams.includes(member.team);
}

export function calculateSchoolLateFee(
  clock: EffectiveClock,
  member: Member,
  schoolOnTimeCutoff: string
): { lateMinutes: number; fineAmount: number; cap: number } {
  const [cutH, cutM] = schoolOnTimeCutoff.split(':').map((x) => Number(x));
  const cutoffTotal = (Number.isFinite(cutH) ? cutH : 7) * 60 + (Number.isFinite(cutM) ? cutM : 10);
  const diff = clock.totalMinutes - cutoffTotal;
  const cap = TEAM_META[member.team].fineCap;

  if (diff <= 0) {
    return { lateMinutes: 0, fineAmount: 0, cap };
  }
  const rawFine = diff * 5;
  return {
    lateMinutes: diff,
    fineAmount: Math.min(rawFine, cap),
    cap,
  };
}

export function hasDoneActionToday(
  logs: CheckInLog[],
  memberId: string,
  actionId: ActionId,
  dateKey: string
): boolean {
  return logs.some((l) => l.memberId === memberId && l.actionId === actionId && l.dateKey === dateKey);
}

export function getMemberTodayLogs(logs: CheckInLog[], memberId: string, dateKey: string): CheckInLog[] {
  return logs.filter((l) => l.memberId === memberId && l.dateKey === dateKey);
}
