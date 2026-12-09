import { ACTION_CATALOG, TEAM_META } from '../data/initialData';
import {
  ActionDefinition,
  ActionFineConfig,
  ActionId,
  ActionPenaltyType,
  ActionPermission,
  ActionScheduleDayKey,
  AppSettings,
  BuiltInActionId,
  CheckInLog,
  CustomAction,
  CustomActionScheduleType,
  HolidaySubMode,
  Member,
} from '../types/routine';
import {
  addDays,
  analyzeThaiCalendarDay,
  AutoCalendarAnalysis,
  formatDateKey,
  formatThaiDateDisplay,
  getHolidayName,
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

export const ACTION_SCHEDULE_DAY_OPTIONS: {
  key: ActionScheduleDayKey;
  shortLabel: string;
  fullLabel: string;
}[] = [
  { key: 'mon', shortLabel: 'จ.', fullLabel: 'จันทร์' },
  { key: 'tue', shortLabel: 'อ.', fullLabel: 'อังคาร' },
  { key: 'wed', shortLabel: 'พ.', fullLabel: 'พุธ' },
  { key: 'thu', shortLabel: 'พฤ.', fullLabel: 'พฤหัสบดี' },
  { key: 'fri', shortLabel: 'ศ.', fullLabel: 'ศุกร์' },
  { key: 'sat', shortLabel: 'ส.', fullLabel: 'เสาร์' },
  { key: 'sun', shortLabel: 'อา.', fullLabel: 'อาทิตย์' },
  { key: 'holiday', shortLabel: 'วันนักขัตฤกษ์', fullLabel: 'วันนักขัตฤกษ์ / วันหยุดพิเศษ' },
];

export const ALL_ACTION_SCHEDULE_DAY_KEYS: ActionScheduleDayKey[] = [
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
  'holiday',
];

const WEEKDAY_ONLY_KEYS: ActionScheduleDayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const BUILTIN_DEFAULT_SCHEDULE_DAYS: Record<BuiltInActionId, ActionScheduleDayKey[]> = {
  breakfast: ['mon', 'tue', 'wed', 'thu', 'fri'],
  go_school_junior: ['mon', 'tue', 'wed', 'thu', 'fri'],
  go_school_senior: ['mon', 'tue', 'wed', 'thu', 'fri'],
  return_home: ['mon', 'tue', 'wed', 'thu', 'fri'],
  uniform_and_phone: ['mon', 'tue', 'wed', 'thu'],
  cartoon_register: ['mon', 'tue', 'wed', 'thu'],
  friday_phone: ['fri'],
  homework_extend: ['mon', 'tue', 'wed', 'thu', 'fri', 'sun', 'holiday'],
  bedtime_return: ['mon', 'tue', 'wed', 'thu', 'fri', 'holiday'],
  sunday_wakeup: ['sun'],
  sunday_prep_phone: ['sun'],
  sunday_bedtime: ['sun'],
  holiday_phone: ['holiday'],
  deposit_charge: [...ALL_ACTION_SCHEDULE_DAY_KEYS],
};

export function getBuiltInDefaultDayRuleNote(actionId: BuiltInActionId): string {
  switch (actionId) {
    case 'friday_phone':
      return 'ค่าเริ่มต้นระบบ: เปิดวันศุกร์ และคืนก่อนวันหยุดนักขัตฤกษ์ (งดตรวจชุดเย็น) · หากต้องการเฉพาะวันศุกร์เท่านั้น ให้กด "กำหนดวันเอง"';
    case 'uniform_and_phone':
    case 'cartoon_register':
      return 'ค่าเริ่มต้นระบบ: เปิด จ.–พฤ. ยกเว้นคืนก่อนวันหยุดนักขัตฤกษ์';
    case 'holiday_phone':
      return 'ค่าเริ่มต้นระบบ: เปิดในวันหยุดนักขัตฤกษ์ / วันหยุดยาว (ช่วงมีหรือไม่มีพี่เลี้ยง)';
    case 'sunday_prep_phone':
    case 'sunday_bedtime':
      return 'ค่าเริ่มต้นระบบ: เปิดวันอาทิตย์ และคืนสุดท้ายก่อนเปิดเรียนของวันหยุดยาว';
    case 'homework_extend':
      return 'ค่าเริ่มต้นระบบ: เปิดทุกวันที่มีเรียน/วันหยุด ยกเว้นวันเสาร์ Free Day';
    case 'bedtime_return':
      return 'ค่าเริ่มต้นระบบ: เปิด จ.–ศ., วันหยุดนักขัตฤกษ์ (วันเสาร์เฉพาะคนติดโทษ)';
    default:
      return 'ค่าเริ่มต้นระบบ: เปิดใช้งานอัตโนมัติตามโหมดปฏิทินของบ้านน้องหมี';
  }
}

export function getCustomActionDefaultScheduleDays(
  scheduleType: CustomActionScheduleType
): ActionScheduleDayKey[] {
  if (scheduleType === 'school_weekdays') {
    return ['mon', 'tue', 'wed', 'thu', 'fri'];
  }
  if (scheduleType === 'weekends_holidays') {
    return ['sat', 'sun', 'holiday'];
  }
  return [...ALL_ACTION_SCHEDULE_DAY_KEYS];
}

export function sanitizeActionScheduleDays(raw: unknown): ActionScheduleDayKey[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const validSet = new Set<ActionScheduleDayKey>();
  for (const item of raw) {
    if (
      typeof item === 'string' &&
      (ALL_ACTION_SCHEDULE_DAY_KEYS as string[]).includes(item)
    ) {
      validSet.add(item as ActionScheduleDayKey);
    }
  }
  return ALL_ACTION_SCHEDULE_DAY_KEYS.filter((k) => validSet.has(k));
}

export function formatScheduleDaysLabel(days: ActionScheduleDayKey[]): string {
  const clean = sanitizeActionScheduleDays(days) ?? [];
  if (clean.length === 0) return 'ปิดใช้งานชั่วคราว';
  if (clean.length === ALL_ACTION_SCHEDULE_DAY_KEYS.length) {
    return 'ทุกวัน (จ.–อา. + นักขัตฤกษ์)';
  }
  if (
    clean.length === WEEKDAY_ONLY_KEYS.length &&
    WEEKDAY_ONLY_KEYS.every((k) => clean.includes(k))
  ) {
    return 'ทุกวัน (จ.–อา.)';
  }
  const hasHoliday = clean.includes('holiday');
  const dayOnly: ActionScheduleDayKey[] = clean.filter((k) => k !== 'holiday');
  const labelMap = new Map(ACTION_SCHEDULE_DAY_OPTIONS.map((o) => [o.key, o.shortLabel]));

  const MON_FRI_KEYS: ActionScheduleDayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
  const MON_THU_KEYS: ActionScheduleDayKey[] = ['mon', 'tue', 'wed', 'thu'];

  let dayPart = '';
  if (dayOnly.length === 5 && MON_FRI_KEYS.every((k) => dayOnly.includes(k))) {
    dayPart = 'จ.–ศ.';
  } else if (dayOnly.length === 4 && MON_THU_KEYS.every((k) => dayOnly.includes(k))) {
    dayPart = 'จ.–พฤ.';
  } else if (dayOnly.length === 2 && dayOnly.includes('sat') && dayOnly.includes('sun')) {
    dayPart = 'ส.–อา.';
  } else {
    dayPart = dayOnly.map((k) => labelMap.get(k) || k).join(', ');
  }

  if (dayPart && hasHoliday) return `${dayPart}, วันนักขัตฤกษ์`;
  if (hasHoliday) return 'เฉพาะวันนักขัตฤกษ์';
  return `${dayPart} (ยกเว้นวันนักขัตฤกษ์)`;
}

export function isDayMatchedByScheduleDays(
  days: ActionScheduleDayKey[],
  clock: EffectiveClock,
  settings: AppSettings
): boolean {
  const dowToKey: ActionScheduleDayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const weekdayKey = dowToKey[clock.dayOfWeek];
  const isHolidayToday =
    settings.dayMode === 'holiday'
      ? true
      : settings.dayMode === 'auto'
      ? clock.calendarInfo.category === 'public_holiday' ||
        clock.calendarInfo.category === 'long_weekend' ||
        clock.calendarInfo.category === 'holiday_last_night'
      : false;

  if (isHolidayToday) {
    return days.includes('holiday');
  }
  return days.includes(weekdayKey);
}

export interface HolidayBannerInfo {
  isHolidayToday: boolean;
  isTomorrowHoliday: boolean;
  badgeLabel: string;
  shortTag: string;
}

export function getHolidayBannerInfo(
  clock: EffectiveClock,
  settings: AppSettings
): HolidayBannerInfo | null {
  if (settings.dayMode === 'normal') return null;

  const info = clock.calendarInfo;
  const hasHolidayName = Boolean(info.holidayName);
  const isHolidayCat =
    info.category === 'public_holiday' ||
    info.category === 'long_weekend' ||
    info.category === 'holiday_last_night';

  if (settings.dayMode === 'holiday' || hasHolidayName || isHolidayCat) {
    if (info.holidayName) {
      const lastNightSuffix =
        info.category === 'holiday_last_night' ? ' (คืนสุดท้ายก่อนเปิดเรียน)' : '';
      return {
        isHolidayToday: true,
        isTomorrowHoliday: false,
        badgeLabel: `วันนี้วันนักขัตฤกษ์ · ${info.holidayName}${lastNightSuffix}`,
        shortTag: `(วันนักขัตฤกษ์: ${info.holidayName})`,
      };
    }
    if (info.isLongWeekend) {
      return {
        isHolidayToday: true,
        isTomorrowHoliday: false,
        badgeLabel:
          info.category === 'holiday_last_night'
            ? 'วันหยุดยาว / นักขัตฤกษ์ (คืนสุดท้ายก่อนเปิดเรียน)'
            : 'วันหยุดยาว / วันนักขัตฤกษ์',
        shortTag: '(วันหยุดยาว / นักขัตฤกษ์)',
      };
    }
    return {
      isHolidayToday: true,
      isTomorrowHoliday: false,
      badgeLabel: 'วันหยุดนักขัตฤกษ์ / วันหยุดพิเศษ',
      shortTag: '(วันนักขัตฤกษ์)',
    };
  }

  const tomorrowHoliday = getHolidayName(
    addDays(clock.dateObj, 1),
    settings.customHolidays
  );
  if (tomorrowHoliday) {
    return {
      isHolidayToday: false,
      isTomorrowHoliday: true,
      badgeLabel: `พรุ่งนี้วันนักขัตฤกษ์ (${tomorrowHoliday}) · งดตรวจชุดเย็นนี้`,
      shortTag: `(พรุ่งนี้วันนักขัตฤกษ์: ${tomorrowHoliday})`,
    };
  }

  return null;
}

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
  go_school_senior: { startTime: '07:10', endTime: '07:25' },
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

export const BUILTIN_DEFAULT_FINE_CONFIG: Record<BuiltInActionId, ActionFineConfig> = {
  breakfast: { enabled: false, penaltyType: 'none', startTime: '06:40', perMinute: 5, cap: 0 },
  go_school_junior: { enabled: true, penaltyType: 'money', startTime: '06:46', perMinute: 5, cap: 20 },
  go_school_senior: { enabled: true, penaltyType: 'money', startTime: '07:21', perMinute: 5, cap: 50 },
  return_home: { enabled: false, penaltyType: 'none', startTime: '18:30', perMinute: 5, cap: 0 },
  uniform_and_phone: { enabled: false, penaltyType: 'none', startTime: '21:00', perMinute: 5, cap: 0 },
  cartoon_register: { enabled: false, penaltyType: 'none', startTime: '20:20', perMinute: 5, cap: 0 },
  friday_phone: { enabled: false, penaltyType: 'none', startTime: '20:00', perMinute: 5, cap: 0 },
  homework_extend: { enabled: false, penaltyType: 'none', startTime: '20:45', perMinute: 5, cap: 0 },
  bedtime_return: { enabled: false, penaltyType: 'none', startTime: '22:46', perMinute: 5, cap: 0 },
  sunday_wakeup: { enabled: false, penaltyType: 'none', startTime: '08:20', perMinute: 5, cap: 0 },
  sunday_prep_phone: { enabled: false, penaltyType: 'none', startTime: '20:20', perMinute: 5, cap: 0 },
  sunday_bedtime: { enabled: false, penaltyType: 'none', startTime: '22:46', perMinute: 5, cap: 0 },
  holiday_phone: { enabled: false, penaltyType: 'none', startTime: '20:20', perMinute: 5, cap: 0 },
  deposit_charge: { enabled: false, penaltyType: 'none', startTime: '23:59', perMinute: 5, cap: 0 },
};

export function addMinutesToHHMM(hhmm: string, deltaMinutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const base = (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
  const next = ((base + deltaMinutes) % 1440 + 1440) % 1440;
  return `${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`;
}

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

export function resolveActionPenaltyType(
  enabled?: boolean,
  penaltyType?: ActionPenaltyType
): ActionPenaltyType {
  if (penaltyType === 'free_day' || penaltyType === 'money' || penaltyType === 'none') {
    if (enabled === false && penaltyType !== 'none') return 'none';
    return penaltyType;
  }
  return enabled ? 'money' : 'none';
}

export function resolveBuiltInFineConfig(
  actionId: BuiltInActionId,
  perm?: ActionPermission
): ActionFineConfig {
  const def = BUILTIN_DEFAULT_FINE_CONFIG[actionId] ?? {
    enabled: false,
    penaltyType: 'none' as ActionPenaltyType,
    startTime: '08:00',
    perMinute: 5,
    cap: 0,
  };
  const customFineStart = perm?.customFineStartTime?.trim();
  const startTime =
    customFineStart && /^[0-2][0-9]:[0-5][0-9]$/.test(customFineStart)
      ? customFineStart
      : def.startTime;
  const penaltyType: ActionPenaltyType = perm?.customPenaltyType
    ? perm.customPenaltyType
    : typeof perm?.customFineEnabled === 'boolean'
    ? perm.customFineEnabled
      ? def.penaltyType === 'free_day'
        ? 'free_day'
        : 'money'
      : 'none'
    : def.penaltyType;
  const enabled = penaltyType !== 'none';
  const perMinute =
    typeof perm?.customFinePerMinute === 'number' &&
    Number.isFinite(perm.customFinePerMinute) &&
    perm.customFinePerMinute >= 1
      ? Math.min(500, Math.round(perm.customFinePerMinute))
      : def.perMinute;
  const cap =
    typeof perm?.customFineCap === 'number' &&
    Number.isFinite(perm.customFineCap) &&
    perm.customFineCap >= 0
      ? Math.min(5000, Math.round(perm.customFineCap))
      : def.cap;

  return { enabled, penaltyType, startTime, perMinute, cap };
}

export function resolveActionDefinition(
  base: ActionDefinition,
  perm?: ActionPermission
): ActionDefinition {
  const builtInId = base.id as BuiltInActionId;
  const defaultWin = BUILTIN_DEFAULT_TIME_WINDOWS[builtInId] ?? {
    startTime: '08:00',
    endTime: '20:00',
  };
  const customStart = perm?.customStartTime?.trim();
  const customEnd = perm?.customEndTime?.trim();
  const resolvedStartTime =
    customStart && /^[0-2][0-9]:[0-5][0-9]$/.test(customStart)
      ? customStart
      : defaultWin.startTime;
  const resolvedEndTime =
    customEnd && /^[0-2][0-9]:[0-5][0-9]$/.test(customEnd) ? customEnd : defaultWin.endTime;
  const fineConfig = resolveBuiltInFineConfig(builtInId, perm);

  if (!perm) {
    return {
      ...base,
      fineConfig,
      resolvedStartTime,
      resolvedEndTime,
    };
  }
  const customLabel = perm.customLabel?.trim();
  const customDescription = perm.customDescription?.trim();
  const customTimeWindowLabel = perm.customTimeWindowLabel?.trim();
  const hasCustomDays = Array.isArray(perm.customScheduleDays);

  const resolvedLabel = customLabel || base.label;
  const resolvedShortLabel = customLabel
    ? customLabel.replace(/^[\p{Extended_Pictographic}\s]+/u, '').trim() || customLabel
    : base.shortLabel;
  const resolvedDescription = customDescription || base.description;
  const resolvedTimeWindowLabel =
    customTimeWindowLabel ||
    (customStart && customEnd ? `${customStart}–${customEnd} น.` : base.timeWindowLabel);
  const scheduleDaysLabel = hasCustomDays
    ? formatScheduleDaysLabel(perm.customScheduleDays!)
    : undefined;

  return {
    ...base,
    label: resolvedLabel,
    shortLabel: resolvedShortLabel,
    description: resolvedDescription,
    timeWindowLabel: resolvedTimeWindowLabel,
    scheduleDaysLabel,
    fineConfig,
    resolvedStartTime,
    resolvedEndTime,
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
  if (isBuiltInActiveNow(m, 'go_school_senior', 7, 10, 7, 25, permissions)) activeIds.push('go_school_senior');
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
    upcomingHint = 'กิจกรรมถัดไป: กินข้าวเช้า (06:30–06:40 น.) · เด็กเล็กไปโรงเรียน (06:45–07:01 น.) · เด็กโตไปโรงเรียน (07:10–07:25 น.)';
  else if (m > 6 * 60 + 40 && m < 6 * 60 + 45)
    upcomingHint = 'เตรียมตัวกด "เด็กเล็กไปโรงเรียน" เวลา 06:45–07:01 น.';
  else if (m > 7 * 60 + 1 && m < 7 * 60 + 10)
    upcomingHint = 'เตรียมตัวกด "เด็กโตไปโรงเรียน" เวลา 07:10–07:25 น.';
  else if (m > 7 * 60 + 25 && m < 15 * 60)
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
  const hasCustomDays = Array.isArray(ca.scheduleDays);
  const daysLabel = hasCustomDays ? formatScheduleDaysLabel(ca.scheduleDays!) : undefined;

  const scheduleLabels: Record<CustomAction['scheduleType'], string> = {
    always: 'แสดงตลอดเวลา',
    everyday: `ทุกวัน ${ca.startTime}–${ca.endTime} น.`,
    school_weekdays: `วันเรียนปกติ ${ca.startTime}–${ca.endTime} น.`,
    weekends_holidays: `วันหยุด/เสาร์-อาทิตย์ ${ca.startTime}–${ca.endTime} น.`,
  };

  const timeWindowLabel = hasCustomDays
    ? ca.scheduleType === 'always'
      ? `แสดงตลอดเวลา (${daysLabel})`
      : `${daysLabel} · ${ca.startTime}–${ca.endTime} น.`
    : scheduleLabels[ca.scheduleType];

  const fineStartTime =
    ca.fineStartTime && /^[0-2][0-9]:[0-5][0-9]$/.test(ca.fineStartTime.trim())
      ? ca.fineStartTime.trim()
      : ca.endTime;
  const penaltyType: ActionPenaltyType = ca.penaltyType
    ? ca.penaltyType
    : ca.fineEnabled
    ? 'money'
    : 'none';
  const fineConfig: ActionFineConfig = {
    enabled: penaltyType !== 'none',
    penaltyType,
    startTime: fineStartTime,
    perMinute:
      typeof ca.finePerMinute === 'number' &&
      Number.isFinite(ca.finePerMinute) &&
      ca.finePerMinute >= 1
        ? Math.min(500, Math.round(ca.finePerMinute))
        : 5,
    cap:
      typeof ca.fineCap === 'number' && Number.isFinite(ca.fineCap) && ca.fineCap >= 0
        ? Math.min(5000, Math.round(ca.fineCap))
        : 0,
  };

  return {
    id: ca.id,
    label: ca.emoji ? `${ca.emoji} ${ca.label}` : ca.label,
    shortLabel: ca.label,
    emoji: ca.emoji || '✨',
    description: ca.description || 'ปุ่มคำสั่งเพิ่มเติมที่พี่เลี้ยงสร้างไว้',
    timeWindowLabel,
    scheduleDaysLabel: daysLabel,
    category: ca.phoneEffect !== 'none' ? 'phone' : 'routine',
    isCustom: true,
    isAlwaysAvailable: ca.scheduleType === 'always',
    fineConfig,
    resolvedStartTime: ca.startTime,
    resolvedEndTime: ca.endTime,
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
      if (Array.isArray(ca.scheduleDays)) {
        if (!isDayMatchedByScheduleDays(ca.scheduleDays, clock, settings)) return false;
        if (ca.scheduleType === 'always') return true;
        const start = parseMinutes(ca.startTime);
        const end = parseMinutes(ca.endTime);
        return start <= end ? m >= start && m <= end : m >= start || m <= end;
      }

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
    if (Array.isArray(ca.scheduleDays)) {
      return isDayMatchedByScheduleDays(ca.scheduleDays, clock, settings);
    }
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
  ): ActiveScheduleContext => {
    // 1. Keep default built-in actions unless overridden by customScheduleDays that excludes today
    const filteredActiveIds: BuiltInActionId[] = ctx.activeActions
      .map((a) => a.id as BuiltInActionId)
      .filter((id) => {
        const customDays = permissions[id]?.customScheduleDays;
        if (!Array.isArray(customDays)) return true;
        return isDayMatchedByScheduleDays(customDays, clock, settings);
      });

    const filteredTimelineIds: BuiltInActionId[] = builtInTimelineIds.filter((id) => {
      const customDays = permissions[id]?.customScheduleDays;
      if (!Array.isArray(customDays)) return true;
      return isDayMatchedByScheduleDays(customDays, clock, settings);
    });

    // 2. Include any built-in action explicitly scheduled for today via customScheduleDays
    (Object.keys(ACTION_CATALOG) as BuiltInActionId[]).forEach((id) => {
      if (id === 'deposit_charge') return;
      const customDays = permissions[id]?.customScheduleDays;
      if (!Array.isArray(customDays)) return;
      if (!isDayMatchedByScheduleDays(customDays, clock, settings)) return;

      if (!filteredTimelineIds.includes(id)) {
        filteredTimelineIds.push(id);
      }

      if (!filteredActiveIds.includes(id)) {
        const win = BUILTIN_DEFAULT_TIME_WINDOWS[id];
        const [defStartH, defStartM] = win.startTime.split(':').map(Number);
        const [defEndH, defEndM] = win.endTime.split(':').map(Number);
        if (isBuiltInActiveNow(m, id, defStartH, defStartM, defEndH, defEndM, permissions)) {
          filteredActiveIds.push(id);
        }
      }
    });

    const resolvedBuiltInActions = filteredActiveIds.map((id) =>
      resolveActionDefinition(ACTION_CATALOG[id], permissions[id])
    );

    return {
      ...ctx,
      activeActions: [...resolvedBuiltInActions, ...activeCustomDefs],
      nextActivityAnnouncement: buildNextActivityAnnouncement(
        clock,
        settings,
        customActions,
        permissions,
        filteredTimelineIds,
        ctx.isSaturdayFreeDay,
        hasPenaltyMembers
      ),
    };
  };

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
  const perm = permissions[actionId];
  // On Saturday Free Day, only penalty kids use bedtime_return (unless customScheduleDays explicitly overrides)
  if (isSaturdayFreeDay && actionId === 'bedtime_return' && !Array.isArray(perm?.customScheduleDays)) {
    return member.noFreeDayPenalty;
  }

  if (!perm) return true;

  if (perm.mode === 'individual') {
    return perm.allowedMemberIds.includes(member.id);
  }
  return perm.allowedTeams.includes(member.team);
}

export function calculateActionLateFee(
  clock: EffectiveClock,
  _member: Member,
  fineConfig?: ActionFineConfig,
  actionStartTime?: string,
  actionEndTime?: string
): {
  lateMinutes: number;
  fineAmount: number;
  perMinute: number;
  cap: number;
  penaltyType: ActionPenaltyType;
  deductFreeDay: boolean;
} {
  const penaltyType = resolveActionPenaltyType(fineConfig?.enabled, fineConfig?.penaltyType);
  if (penaltyType === 'none' || !fineConfig) {
    return {
      lateMinutes: 0,
      fineAmount: 0,
      perMinute: 0,
      cap: 0,
      penaltyType: 'none',
      deductFreeDay: false,
    };
  }

  const fineStartTotal = parseMinutes(fineConfig.startTime);
  const nowTotal = clock.totalMinutes;
  const isOvernight =
    Boolean(actionStartTime && actionEndTime) &&
    parseMinutes(actionStartTime!) > parseMinutes(actionEndTime!);

  let diff: number;
  if (isOvernight && actionStartTime) {
    const startTotal = parseMinutes(actionStartTime);
    const relNow = (nowTotal - startTotal + 1440) % 1440;
    const relFine = (fineStartTotal - startTotal + 1440) % 1440;
    diff = relNow - relFine;
  } else {
    diff = nowTotal - fineStartTotal;
  }

  const perMinute = Math.max(1, Math.round(fineConfig.perMinute || 5));
  const cap = typeof fineConfig.cap === 'number' && fineConfig.cap > 0 ? Math.round(fineConfig.cap) : 0;

  if (diff < 0) {
    return {
      lateMinutes: 0,
      fineAmount: 0,
      perMinute: penaltyType === 'money' ? perMinute : 0,
      cap: penaltyType === 'money' ? cap : 0,
      penaltyType,
      deductFreeDay: false,
    };
  }

  const lateMinutes = diff + 1; // At exact startTime (e.g. 07:21), penalty starts with 1 late minute
  if (penaltyType === 'free_day') {
    return {
      lateMinutes,
      fineAmount: 0,
      perMinute: 0,
      cap: 0,
      penaltyType: 'free_day',
      deductFreeDay: true,
    };
  }

  const rawFine = lateMinutes * perMinute;
  return {
    lateMinutes,
    fineAmount: cap > 0 ? Math.min(rawFine, cap) : rawFine,
    perMinute,
    cap,
    penaltyType: 'money',
    deductFreeDay: false,
  };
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
