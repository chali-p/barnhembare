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

export const BUILTIN_DEFAULT_TIME_WINDOWS: Record<
  BuiltInActionId,
  { startTime: string; endTime: string }
> = {
  breakfast: { startTime: '06:30', endTime: '06:40' },
  go_school_junior: { startTime: '06:45', endTime: '07:01' },
  go_school_senior: { startTime: '07:10', endTime: '07:21' },
  return_home: { startTime: '15:00', endTime: '18:30' },
  uniform_and_phone: { startTime: '18:30', endTime: '21:00' },
  cartoon_register: { startTime: '18:30', endTime: '20:20' },
  friday_phone: { startTime: '18:15', endTime: '20:00' },
  homework_extend: { startTime: '20:30', endTime: '20:45' },
  bedtime_return: { startTime: '18:30', endTime: '23:59' },
  sunday_wakeup: { startTime: '08:00', endTime: '08:20' },
  sunday_prep_phone: { startTime: '18:15', endTime: '20:20' },
  sunday_bedtime: { startTime: '18:15', endTime: '23:59' },
  holiday_phone: { startTime: '08:00', endTime: '20:20' },
  deposit_charge: { startTime: '00:00', endTime: '23:59' },
};

function inRange(totalMinutes: number, startH: number, startM: number, endH: number, endM: number): boolean {
  const start = startH * 60 + startM;
  const end = endH * 60 + endM;
  return totalMinutes >= start && totalMinutes <= end;
}

function isBuiltInActiveNow(
  totalMinutes: number,
  actionId: BuiltInActionId,
  defaultStartH: number,
  defaultStartM: number,
  defaultEndH: number,
  defaultEndM: number,
  permissions?: Record<string, ActionPermission>
): boolean {
  const perm = permissions?.[actionId];
  const cs = perm?.customStartTime?.trim();
  const ce = perm?.customEndTime?.trim();
  if (cs && ce && /^[0-2][0-9]:[0-5][0-9]$/.test(cs) && /^[0-2][0-9]:[0-5][0-9]$/.test(ce)) {
    const start = parseMinutes(cs);
    const end = parseMinutes(ce);
    return start <= end
      ? totalMinutes >= start && totalMinutes <= end
      : totalMinutes >= start || totalMinutes <= end;
  }
  return inRange(totalMinutes, defaultStartH, defaultStartM, defaultEndH, defaultEndM);
}

export function resolveActionDefinition(
  base: ActionDefinition,
  perm?: ActionPermission
): ActionDefinition {
  if (!perm) return base;
  const customLabel = perm.customLabel?.trim();
  const customDescription = perm.customDescription?.trim();
  const customTimeWindowLabel = perm.customTimeWindowLabel?.trim();
  const customStart = perm.customStartTime?.trim();
  const customEnd = perm.customEndTime?.trim();

  const resolvedLabel = customLabel || base.label;
  const resolvedShortLabel = customLabel
    ? customLabel.replace(/^[\p{Extended_Pictographic}\s]+/u, '').trim() || customLabel
    : base.shortLabel;
  const resolvedDescription = customDescription || base.description;
  const resolvedTimeWindowLabel =
    customTimeWindowLabel ||
    (customStart && customEnd ? `${customStart}–${customEnd} น.` : base.timeWindowLabel);

  return {
    ...base,
    label: resolvedLabel,
    shortLabel: resolvedShortLabel,
    description: resolvedDescription,
    timeWindowLabel: resolvedTimeWindowLabel,
  };
}

export interface ActiveScheduleContext {
  title: string;
  ruleBanner: string;
  nextActivityAnnouncement: string;
  isSaturdayFreeDay: boolean;
  activeActions: ActionDefinition[];
  alwaysAvailableActions: ActionDefinition[];
  upcomingHint: string;
}

function buildHolidaySchedule(
  m: number,
  subMode: HolidaySubMode,
  titlePrefix: string,
  alwaysAvailableActions: ActionDefinition[],
  permissions: Record<string, ActionPermission>
): ActiveScheduleContext {
  const activeIds: BuiltInActionId[] = [];

  if (subMode === 'with_caretaker') {
    if (isBuiltInActiveNow(m, 'holiday_phone', 8, 0, 20, 20, permissions)) activeIds.push('holiday_phone');
    if (isBuiltInActiveNow(m, 'homework_extend', 20, 30, 20, 45, permissions)) activeIds.push('homework_extend');
    if (isBuiltInActiveNow(m, 'bedtime_return', 18, 0, 23, 59, permissions)) activeIds.push('bedtime_return');

    return {
      title: `${titlePrefix} · มีพี่เลี้ยงอยู่`,
      ruleBanner:
        'วันหยุดนักขัตฤกษ์/วันหยุดยาว (มีพี่เลี้ยงอยู่) · ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.',
      nextActivityAnnouncement: '',
      isSaturdayFreeDay: false,
      activeActions: activeIds.map((id) => resolveActionDefinition(ACTION_CATALOG[id], permissions[id])),
      alwaysAvailableActions,
      upcomingHint:
        activeIds.length === 0
          ? 'ช่วงเช้าก่อน 08:00 น. พักผ่อนได้ตามสบาย ปุ่มรับมือถือวันหยุดเปิดเวลา 08:00 น.'
          : 'ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.',
    };
  }

  if (subMode === 'no_caretaker') {
    if (isBuiltInActiveNow(m, 'holiday_phone', 8, 0, 20, 20, permissions)) activeIds.push('holiday_phone');
    if (isBuiltInActiveNow(m, 'homework_extend', 20, 30, 20, 45, permissions)) activeIds.push('homework_extend');
    if (isBuiltInActiveNow(m, 'bedtime_return', 18, 0, 23, 59, permissions)) activeIds.push('bedtime_return');

    return {
      title: `${titlePrefix} · ไม่มีพี่เลี้ยง`,
      ruleBanner:
        'วันหยุด (ไม่มีพี่เลี้ยง) · ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.',
      nextActivityAnnouncement: '',
      isSaturdayFreeDay: false,
      activeActions: activeIds.map((id) => resolveActionDefinition(ACTION_CATALOG[id], permissions[id])),
      alwaysAvailableActions,
      upcomingHint:
        activeIds.length === 0
          ? 'ปุ่มรับมือถือวันหยุดจะเปิดตั้งแต่ 08:00 น. · คืนมือถือไม่เกิน 22:45 น.'
          : 'ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.',
    };
  }

  // subMode === 'last_night'
  if (isBuiltInActiveNow(m, 'sunday_prep_phone', 18, 15, 20, 20, permissions)) activeIds.push('sunday_prep_phone');
  if (isBuiltInActiveNow(m, 'homework_extend', 20, 30, 20, 45, permissions)) activeIds.push('homework_extend');
  if (isBuiltInActiveNow(m, 'sunday_bedtime', 18, 15, 23, 59, permissions)) activeIds.push('sunday_bedtime');

  return {
    title: `${titlePrefix} (คืนสุดท้ายก่อนเปิดเรียน)`,
    ruleBanner:
      'พรุ่งนี้เปิดเรียน! เตรียมรีดผ้า อาบน้ำ ตรวจชุด 18:15–20:20 น. · ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.',
    nextActivityAnnouncement: '',
    isSaturdayFreeDay: false,
    activeActions: activeIds.map((id) => resolveActionDefinition(ACTION_CATALOG[id], permissions[id])),
    alwaysAvailableActions,
    upcomingHint:
      activeIds.length === 0
        ? 'ช่วงเย็น 18:15–20:20 น. เตรียมตรวจชุด + รับมือถือ · คืนมือถือไม่เกิน 22:45 น.'
        : 'ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.',
  };
}

function buildSaturdayFreeDaySchedule(
  m: number,
  members: Member[],
  alwaysAvailableActions: ActionDefinition[],
  permissions: Record<string, ActionPermission>
): ActiveScheduleContext {
  const activeIds: BuiltInActionId[] = [];
  const hasPenaltyMembers = members.some((kid) => kid.noFreeDayPenalty);

  if (hasPenaltyMembers && isBuiltInActiveNow(m, 'bedtime_return', 18, 0, 23, 59, permissions)) {
    activeIds.push('bedtime_return');
  }

  return {
    title: 'วันเสาร์ Free Day',
    ruleBanner: hasPenaltyMembers
      ? 'วันนี้วันเสาร์ Free Day พักผ่อนตามอัธยาศัย ยกเว้นสมาชิกที่ติดสถานะ "งด Free Day" ต้องปฏิบัติตามกติกาคืนมือถือตามเวลา'
      : 'วันเสาร์ Free Day ปิดระบบเช็คอินประจำวัน พักผ่อนตามอัธยาศัยได้เลยนะเด็กๆ',
    nextActivityAnnouncement: '',
    isSaturdayFreeDay: true,
    activeActions: activeIds.map((id) => resolveActionDefinition(ACTION_CATALOG[id], permissions[id])),
    alwaysAvailableActions,
    upcomingHint: 'พรุ่งนี้วันอาทิตย์ เช็คอินตื่นนอนเวลา 08:00–08:20 น.',
  };
}

function buildSundaySchedule(
  m: number,
  alwaysAvailableActions: ActionDefinition[],
  permissions: Record<string, ActionPermission>
): ActiveScheduleContext {
  const activeIds: BuiltInActionId[] = [];
  if (isBuiltInActiveNow(m, 'sunday_wakeup', 8, 0, 8, 20, permissions)) activeIds.push('sunday_wakeup');
  if (isBuiltInActiveNow(m, 'sunday_prep_phone', 18, 15, 20, 20, permissions)) activeIds.push('sunday_prep_phone');
  if (isBuiltInActiveNow(m, 'homework_extend', 20, 30, 20, 45, permissions)) activeIds.push('homework_extend');
  if (isBuiltInActiveNow(m, 'sunday_bedtime', 18, 15, 23, 59, permissions)) activeIds.push('sunday_bedtime');

  let upcomingHint =
    'เช็คอินตื่นนอน 08:00–08:20 น. · รีดผ้าตรวจชุด 18:15–20:20 น. · ลงทะเบียนขอขยายเวลา 20:30–20:45 น. · คืนมือถือไม่เกิน 22:45 น.';
  if (m < 8 * 60) upcomingHint = 'กิจกรรมถัดไป: เช็คอินตื่นนอน เวลา 08:00–08:20 น.';
  else if (m > 8 * 60 + 20 && m < 18 * 60 + 15)
    upcomingHint = 'กิจกรรมถัดไป: รีดผ้า อาบน้ำ ตรวจชุด + รับมือถือ เวลา 18:15–20:20 น.';

  return {
    title: 'วันอาทิตย์ (เตรียมตัวก่อนเปิดเรียน)',
    ruleBanner:
      'วันอาทิตย์ตื่นนอน 08:00–08:20 น. · เย็นรีดผ้า อาบน้ำ ตรวจชุด 18:15–20:20 น. · ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.',
    nextActivityAnnouncement: '',
    isSaturdayFreeDay: false,
    activeActions: activeIds.map((id) => resolveActionDefinition(ACTION_CATALOG[id], permissions[id])),
    alwaysAvailableActions,
    upcomingHint,
  };
}

function buildSchoolWeekdaySchedule(
  clock: EffectiveClock,
  isNoUniformEvening: boolean,
  customTitle: string,
  alwaysAvailableActions: ActionDefinition[],
  permissions: Record<string, ActionPermission>
): ActiveScheduleContext {
  const m = clock.totalMinutes;
  const activeIds: BuiltInActionId[] = [];

  if (isBuiltInActiveNow(m, 'breakfast', 6, 30, 6, 40, permissions)) activeIds.push('breakfast');
  if (isBuiltInActiveNow(m, 'go_school_junior', 6, 45, 7, 1, permissions)) activeIds.push('go_school_junior');
  if (isBuiltInActiveNow(m, 'go_school_senior', 7, 10, 7, 21, permissions)) activeIds.push('go_school_senior');
  if (isBuiltInActiveNow(m, 'return_home', 15, 0, 18, 30, permissions)) activeIds.push('return_home');

  if (!isNoUniformEvening) {
    // Mon - Thu before a school day
    if (isBuiltInActiveNow(m, 'uniform_and_phone', 18, 30, 21, 0, permissions)) {
      activeIds.push('uniform_and_phone');
    }
    if (isBuiltInActiveNow(m, 'cartoon_register', 18, 30, 20, 20, permissions)) {
      activeIds.push('cartoon_register');
    }
  } else {
    // Friday OR weekday evening right before a holiday (no uniform needed tomorrow)
    if (isBuiltInActiveNow(m, 'friday_phone', 18, 15, 20, 0, permissions)) {
      activeIds.push('friday_phone');
    }
  }

  if (isBuiltInActiveNow(m, 'homework_extend', 20, 30, 20, 45, permissions)) {
    activeIds.push('homework_extend');
  }

  if (isBuiltInActiveNow(m, 'bedtime_return', 18, isNoUniformEvening ? 15 : 30, 23, 59, permissions)) {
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
    upcomingHint = 'ตั้งใจเรียนนะเด็กๆ ปุ่มกลับบ้าน + เก็บมือถือเปิดเวลา 15:00–18:30 น.';
  else if (m >= 15 * 60 && m < (isNoUniformEvening ? 18 * 60 + 15 : 18 * 60 + 30))
    upcomingHint = isNoUniformEvening
      ? 'กิจกรรมถัดไป: รับมือถือ (งดตรวจชุดก่อนวันหยุด) เวลา 18:15–20:00 น.'
      : 'กิจกรรมถัดไป: ตรวจชุด + ขอรับมือถือ เวลา 18:30–21:00 น.';

  return {
    title: customTitle,
    ruleBanner: isNoUniformEvening
      ? 'พรุ่งนี้วันหยุด! ตอนเย็นกลับบ้านเก็บมือถือ 15:00–18:30 น. · งดตรวจชุด รับมือถือได้ 18:15–20:00 น. · ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.'
      : 'ตอนเย็นกลับบ้านเก็บมือถือ 15:00–18:30 น. · ตรวจชุด + ขอรับมือถือ 18:30–21:00 น. · ดูการ์ตูน 19:45–20:00 น. · ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.',
    nextActivityAnnouncement: '',
    isSaturdayFreeDay: false,
    activeActions: activeIds.map((id) => resolveActionDefinition(ACTION_CATALOG[id], permissions[id])),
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

function getScheduledCustomActionsForToday(
  clock: EffectiveClock,
  settings: AppSettings,
  customActions: CustomAction[]
): CustomAction[] {
  const isSchoolDayToday =
    settings.dayMode === 'holiday'
      ? false
      : settings.dayMode === 'auto'
      ? clock.calendarInfo.category === 'weekday_school' ||
        clock.calendarInfo.category === 'friday_school'
      : clock.dayOfWeek >= 1 && clock.dayOfWeek <= 5;

  return customActions.filter((ca) => {
    if (ca.scheduleType === 'always') return false;
    if (ca.scheduleType === 'everyday') return true;
    if (ca.scheduleType === 'school_weekdays') return isSchoolDayToday;
    if (ca.scheduleType === 'weekends_holidays') return !isSchoolDayToday;
    return true;
  });
}

function buildNextActivityAnnouncement(
  clock: EffectiveClock,
  settings: AppSettings,
  customActions: CustomAction[],
  permissions: Record<string, ActionPermission>,
  builtInTimelineIds: BuiltInActionId[],
  isSaturdayFreeDay: boolean,
  hasPenaltyMembers: boolean
): string {
  const m = clock.totalMinutes;
  interface UpcomingCandidate {
    startMin: number;
    priority: number;
    label: string;
    windowText: string;
  }

  const candidates: UpcomingCandidate[] = [];

  builtInTimelineIds.forEach((id, idx) => {
    const def = resolveActionDefinition(ACTION_CATALOG[id], permissions[id]);
    const perm = permissions[id];
    const cs = perm?.customStartTime?.trim();
    const ce = perm?.customEndTime?.trim();
    const fallback = BUILTIN_DEFAULT_TIME_WINDOWS[id];
    const startStr = cs && /^[0-2][0-9]:[0-5][0-9]$/.test(cs) ? cs : fallback.startTime;
    const endStr = ce && /^[0-2][0-9]:[0-5][0-9]$/.test(ce) ? ce : fallback.endTime;
    const startMin = parseMinutes(startStr);
    if (startMin > m) {
      candidates.push({
        startMin,
        priority: idx,
        label: def.shortLabel,
        windowText: `${startStr}–${endStr} น.`,
      });
    }
  });

  const todayCustom = getScheduledCustomActionsForToday(clock, settings, customActions);
  todayCustom.forEach((ca, idx) => {
    const startMin = parseMinutes(ca.startTime);
    if (startMin > m) {
      candidates.push({
        startMin,
        priority: 100 + idx,
        label: ca.label,
        windowText: `${ca.startTime}–${ca.endTime} น.`,
      });
    }
  });

  candidates.sort((a, b) => a.startMin - b.startMin || a.priority - b.priority);

  if (candidates.length > 0) {
    const next = candidates[0];
    return `กิจกรรมต่อไป: ${next.label} (${next.windowText})`;
  }

  if (isSaturdayFreeDay && !hasPenaltyMembers) {
    return 'วันเสาร์ Free Day · พักผ่อนตามอัธยาศัย';
  }
  return 'คืนมือถือไม่เกิน 22:45 น.';
}

export function getActiveSchedule(
  clock: EffectiveClock,
  settings: AppSettings,
  members: Member[],
  customActions: CustomAction[] = [],
  permissions: Record<string, ActionPermission> = {}
): ActiveScheduleContext {
  const m = clock.totalMinutes;
  const day = clock.dayOfWeek;
  const alwaysAvailableActions: ActionDefinition[] = [];
  const activeCustomDefs = getActiveCustomActions(clock, settings, customActions);
  const hasPenaltyMembers = members.some((kid) => kid.noFreeDayPenalty);

  const attachCustomAndNext = (
    ctx: ActiveScheduleContext,
    builtInTimelineIds: BuiltInActionId[]
  ): ActiveScheduleContext => ({
    ...ctx,
    activeActions: [...ctx.activeActions, ...activeCustomDefs],
    nextActivityAnnouncement: buildNextActivityAnnouncement(
      clock,
      settings,
      customActions,
      permissions,
      builtInTimelineIds,
      ctx.isSaturdayFreeDay,
      hasPenaltyMembers
    ),
  });

  const weekdayTimeline = (isNoUniform: boolean): BuiltInActionId[] =>
    isNoUniform
      ? ['breakfast', 'go_school_junior', 'go_school_senior', 'return_home', 'friday_phone', 'homework_extend', 'bedtime_return']
      : ['breakfast', 'go_school_junior', 'go_school_senior', 'return_home', 'uniform_and_phone', 'cartoon_register', 'homework_extend', 'bedtime_return'];

  const holidayTimeline = (subMode: HolidaySubMode): BuiltInActionId[] =>
    subMode === 'last_night'
      ? ['sunday_prep_phone', 'homework_extend', 'sunday_bedtime']
      : ['holiday_phone', 'homework_extend', 'bedtime_return'];

  const sundayTimeline: BuiltInActionId[] = ['sunday_wakeup', 'sunday_prep_phone', 'homework_extend', 'sunday_bedtime'];
  const saturdayTimeline: BuiltInActionId[] = hasPenaltyMembers ? ['bedtime_return'] : [];

  // 1. Manual Holiday Override (Admin explicitly forced Holiday mode)
  if (settings.dayMode === 'holiday') {
    return attachCustomAndNext(
      buildHolidaySchedule(
        m,
        settings.holidaySubMode,
        'โหมดวันหยุดยาว (ตั้งค่าโดยพี่เลี้ยง)',
        alwaysAvailableActions,
        permissions
      ),
      holidayTimeline(settings.holidaySubMode)
    );
  }

  // 2. Automatic Thai Calendar Mode (Default — automatically detects Weekdays excluding Public Holidays, Sat, Sun, and Long Weekends!)
  if (settings.dayMode === 'auto') {
    const info = clock.calendarInfo;

    if (info.category === 'saturday_freeday') {
      return attachCustomAndNext(
        buildSaturdayFreeDaySchedule(m, members, alwaysAvailableActions, permissions),
        saturdayTimeline
      );
    }

    if (info.category === 'sunday_pre_school') {
      return attachCustomAndNext(
        buildSundaySchedule(m, alwaysAvailableActions, permissions),
        sundayTimeline
      );
    }

    if (info.category === 'holiday_last_night') {
      const label = info.holidayName
        ? info.holidayName
        : `วันหยุดยาว ${info.consecutiveOffDays} วัน`;
      return attachCustomAndNext(
        buildHolidaySchedule(m, 'last_night', label, alwaysAvailableActions, permissions),
        holidayTimeline('last_night')
      );
    }

    if (info.category === 'public_holiday' || info.category === 'long_weekend') {
      const subMode: HolidaySubMode = settings.autoHolidayHasCaretaker
        ? 'with_caretaker'
        : 'no_caretaker';
      return attachCustomAndNext(
        buildHolidaySchedule(m, subMode, info.badgeText, alwaysAvailableActions, permissions),
        holidayTimeline(subMode)
      );
    }

    // Regular school day (Mon–Fri, automatically excluding public holidays & custom school breaks)
    const isFridayOrEveOfHoliday = info.category === 'friday_school' || !info.isTomorrowSchoolDay;
    const title =
      info.category === 'friday_school'
        ? 'วันศุกร์ (วันเรียนปกติ · งดตรวจชุดเย็น)'
        : !info.isTomorrowSchoolDay
        ? `${clock.dayName} (วันเรียนปกติ · พรุ่งนี้วันหยุดงดตรวจชุด)`
        : `${clock.dayName} (วันไปโรงเรียนปกติ)`;

    return attachCustomAndNext(
      buildSchoolWeekdaySchedule(clock, isFridayOrEveOfHoliday, title, alwaysAvailableActions, permissions),
      weekdayTimeline(isFridayOrEveOfHoliday)
    );
  }

  // 3. Manual Normal Mode (strictly by day-of-week Mon–Sun ignoring holiday calendar)
  if (day === 6) {
    return attachCustomAndNext(
      buildSaturdayFreeDaySchedule(m, members, alwaysAvailableActions, permissions),
      saturdayTimeline
    );
  }
  if (day === 0) {
    return attachCustomAndNext(
      buildSundaySchedule(m, alwaysAvailableActions, permissions),
      sundayTimeline
    );
  }
  const isFriday = day === 5;
  return attachCustomAndNext(
    buildSchoolWeekdaySchedule(
      clock,
      isFriday,
      isFriday ? 'วันศุกร์ (วันเรียนปกติ · งดตรวจชุดเย็น)' : `${clock.dayName} (วันไปโรงเรียนปกติ)`,
      alwaysAvailableActions,
      permissions
    ),
    weekdayTimeline(isFriday)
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
