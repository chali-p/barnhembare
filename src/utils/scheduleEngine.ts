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
      return 'แสดงเฉพาะวันศุกร์เท่านั้น (ช่วงเย็นในโหมดวันไปโรงเรียน)';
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
      : settings.dayMode === 'school'
      ? false
      : settings.dayMode === 'auto'
      ? clock.calendarInfo.category === 'public_holiday' ||
        clock.calendarInfo.category === 'long_weekend' ||
        clock.calendarInfo.category === 'holiday_last_night'
      : false;

  if (isHolidayToday) {
    return days.includes('holiday');
  }
  if (settings.dayMode === 'school' && (clock.dayOfWeek === 0 || clock.dayOfWeek === 6)) {
    return days.some(
      (d) => d === 'mon' || d === 'tue' || d === 'wed' || d === 'thu' || d === 'fri'
    );
  }
  return days.includes(weekdayKey);
}

export function isBuiltInActionEnabled(
  actionId: BuiltInActionId,
  permissions?: Record<string, ActionPermission>
): boolean {
  return permissions?.[actionId]?.enabled !== false;
}

export function isCustomActionEnabled(
  action: CustomAction,
  permissions?: Record<string, ActionPermission>
): boolean {
  return action.enabled !== false && permissions?.[action.id]?.enabled !== false;
}

export interface HolidayBannerInfo {
  isHolidayToday: boolean;
  isTomorrowHoliday: boolean;
  badgeLabel: string;
  shortTag: string;
}

export type ActiveScheduleMode = 'school' | 'holiday' | 'weekend';

export function resolveActiveScheduleMode(settings: AppSettings): ActiveScheduleMode {
  if (settings.dayMode === 'holiday') {
    return settings.holidaySubMode === 'last_night' ? 'weekend' : 'holiday';
  }
  return 'school';
}

export function isEffectiveHolidayMode(
  _clock: EffectiveClock,
  settings: AppSettings
): boolean {
  return settings.dayMode === 'holiday';
}

export function getHolidayBannerInfo(
  clock: EffectiveClock,
  settings: AppSettings
): HolidayBannerInfo | null {
  const mode = resolveActiveScheduleMode(settings);
  if (mode === 'school') return null;

  if (mode === 'weekend') {
    return {
      isHolidayToday: true,
      isTomorrowHoliday: false,
      badgeLabel: 'โหมดวันหยุดสุดสัปดาห์',
      shortTag: '(วันหยุดสุดสัปดาห์)',
    };
  }

  const info = clock.calendarInfo;
  if (info.holidayName) {
    return {
      isHolidayToday: true,
      isTomorrowHoliday: false,
      badgeLabel: `โหมดวันหยุด · ${info.holidayName}`,
      shortTag: `(วันหยุด: ${info.holidayName})`,
    };
  }
  return {
    isHolidayToday: true,
    isTomorrowHoliday: false,
    badgeLabel: 'โหมดวันหยุด',
    shortTag: '(โหมดวันหยุด)',
  };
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

function getBangkokDateParts(now: Date): {
  hour: number;
  minute: number;
  second: number;
  bangkokDateObj: Date;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(now);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const year = get('year') || now.getFullYear();
  const month = get('month') || now.getMonth() + 1;
  const day = get('day') || now.getDate();
  const hour = get('hour') % 24;
  const minute = get('minute');
  const second = get('second');
  const bangkokDateObj = new Date(year, month - 1, day, hour, minute, second);

  return { hour, minute, second, bangkokDateObj };
}

export function getEffectiveClock(now: Date, settings: AppSettings): EffectiveClock {
  const bangkok = getBangkokDateParts(now);
  const second = bangkok.second;

  if (settings.mockTime.enabled) {
    const { dateString, dayOfWeek, hour, minute } = settings.mockTime;
    let baseDate: Date;

    if (dateString && /^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      baseDate = parseDateKey(dateString);
    } else {
      baseDate = new Date(bangkok.bangkokDateObj);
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

  const dayOfWeek = bangkok.bangkokDateObj.getDay();
  const hour = bangkok.hour;
  const minute = bangkok.minute;
  const dateKey = formatDateKey(bangkok.bangkokDateObj);
  const calendarInfo = analyzeThaiCalendarDay(bangkok.bangkokDateObj, settings.customHolidays);

  return {
    dateObj: bangkok.bangkokDateObj,
    dayOfWeek,
    hour,
    minute,
    second,
    totalMinutes: hour * 60 + minute,
    timeString: `${pad2(hour)}:${pad2(minute)}`,
    timeWithSeconds: `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`,
    dateKey,
    thaiDateDisplay: formatThaiDateDisplay(bangkok.bangkokDateObj),
    dayName: THAI_DAY_NAMES[dayOfWeek],
    isMocked: false,
    calendarInfo,
  };
}

export const BUILTIN_DEFAULT_TIME_WINDOWS: Record<
  BuiltInActionId,
  { startTime: string; endTime: string }
> = {
  breakfast: { startTime: '06:00', endTime: '07:10' },
  go_school_junior: { startTime: '06:15', endTime: '07:31' },
  go_school_senior: { startTime: '06:40', endTime: '07:51' },
  return_home: { startTime: '14:30', endTime: '19:00' },
  uniform_and_phone: { startTime: '18:00', endTime: '21:30' },
  cartoon_register: { startTime: '19:15', endTime: '20:30' },
  friday_phone: { startTime: '17:45', endTime: '20:30' },
  homework_extend: { startTime: '20:00', endTime: '21:15' },
  bedtime_return: { startTime: '22:15', endTime: '23:15' },
  sunday_wakeup: { startTime: '07:30', endTime: '08:50' },
  sunday_prep_phone: { startTime: '17:45', endTime: '21:30' },
  sunday_bedtime: { startTime: '20:30', endTime: '21:30' },
  holiday_phone: { startTime: '20:15', endTime: '21:15' },
  deposit_charge: { startTime: '00:00', endTime: '23:59' },
};

export const BUILTIN_RULE_WINDOWS: Partial<
  Record<BuiltInActionId, { ruleStart: string; ruleEnd: string; ruleLabel: string }>
> = {
  breakfast: { ruleStart: '06:30', ruleEnd: '06:40', ruleLabel: '06:30 – 06:40 น.' },
  go_school_junior: { ruleStart: '06:45', ruleEnd: '07:01', ruleLabel: '06:45 – 07:01 น.' },
  go_school_senior: { ruleStart: '07:10', ruleEnd: '07:21', ruleLabel: '07:10 – 07:21 น.' },
  return_home: { ruleStart: '15:00', ruleEnd: '18:30', ruleLabel: '15:00 – 18:30 น.' },
  sunday_prep_phone: { ruleStart: '18:15', ruleEnd: '21:00', ruleLabel: '18:15 – 21:00 น.' },
  friday_phone: { ruleStart: '18:15', ruleEnd: '20:00', ruleLabel: '18:15 – 20:00 น.' },
  uniform_and_phone: { ruleStart: '18:30', ruleEnd: '21:00', ruleLabel: '18:30 – 21:00 น.' },
  cartoon_register: { ruleStart: '19:45', ruleEnd: '20:00', ruleLabel: '19:45 – 20:00 น.' },
  homework_extend: { ruleStart: '20:30', ruleEnd: '20:45', ruleLabel: '20:30 – 20:45 น.' },
  sunday_bedtime: { ruleStart: '20:30', ruleEnd: '21:00', ruleLabel: 'ไม่เกิน 21:00 น.' },
  bedtime_return: { ruleStart: '22:15', ruleEnd: '22:45', ruleLabel: 'ไม่เกิน 22:45 น.' },
  sunday_wakeup: { ruleStart: '08:00', ruleEnd: '08:20', ruleLabel: '08:00 – 08:20 น.' },
  holiday_phone: { ruleStart: '20:15', ruleEnd: '20:45', ruleLabel: 'ไม่เกิน 20:45 น.' },
};

export const BUILTIN_DEFAULT_FINE_CONFIG: Record<BuiltInActionId, ActionFineConfig> = {
  breakfast: { enabled: false, penaltyType: 'none', startTime: '06:41', perMinute: 5, cap: 0 },
  go_school_junior: { enabled: true, penaltyType: 'money', startTime: '07:02', perMinute: 5, cap: 20 },
  go_school_senior: { enabled: true, penaltyType: 'money', startTime: '07:22', perMinute: 5, cap: 50 },
  return_home: { enabled: false, penaltyType: 'none', startTime: '18:31', perMinute: 5, cap: 0 },
  uniform_and_phone: { enabled: false, penaltyType: 'none', startTime: '21:01', perMinute: 5, cap: 0 },
  cartoon_register: { enabled: false, penaltyType: 'none', startTime: '20:01', perMinute: 5, cap: 0 },
  friday_phone: { enabled: false, penaltyType: 'none', startTime: '20:01', perMinute: 5, cap: 0 },
  homework_extend: { enabled: false, penaltyType: 'none', startTime: '20:46', perMinute: 5, cap: 0 },
  bedtime_return: { enabled: false, penaltyType: 'none', startTime: '22:46', perMinute: 5, cap: 0 },
  sunday_wakeup: { enabled: false, penaltyType: 'none', startTime: '08:21', perMinute: 5, cap: 0 },
  sunday_prep_phone: { enabled: false, penaltyType: 'none', startTime: '21:01', perMinute: 5, cap: 0 },
  sunday_bedtime: { enabled: false, penaltyType: 'none', startTime: '21:01', perMinute: 5, cap: 0 },
  holiday_phone: { enabled: false, penaltyType: 'none', startTime: '20:46', perMinute: 5, cap: 0 },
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

  const ruleWin = BUILTIN_RULE_WINDOWS[builtInId];

  if (!perm) {
    return {
      ...base,
      fineConfig,
      resolvedStartTime,
      resolvedEndTime,
      ruleStartTime: ruleWin?.ruleStart,
      ruleEndTime: ruleWin?.ruleEnd,
      ruleWindowLabel: ruleWin?.ruleLabel,
    };
  }
  const rawCustomLabel = perm.customLabel?.trim();
  const customLabel =
    rawCustomLabel &&
    rawCustomLabel !== '📱 รับมือถือวันหยุด (งดตรวจชุด)' &&
    rawCustomLabel !== '📱 รับมือถือวันหยุด'
      ? rawCustomLabel
      : '';
  const customDescription = perm.customDescription?.trim();
  const customTimeWindowLabel = perm.customTimeWindowLabel?.trim();

  const resolvedLabel = customLabel || base.label;
  const resolvedShortLabel = customLabel
    ? customLabel.replace(/^[\p{Extended_Pictographic}\s]+/u, '').trim() || customLabel
    : base.shortLabel;
  const resolvedDescription = customDescription || base.description;
  const resolvedTimeWindowLabel =
    customTimeWindowLabel ||
    (customStart && customEnd ? `${customStart} – ${customEnd} น.` : ruleWin?.ruleLabel ?? base.timeWindowLabel);

  const customDays = sanitizeActionScheduleDays(perm.customScheduleDays);

  return {
    ...base,
    label: resolvedLabel,
    shortLabel: resolvedShortLabel,
    description: resolvedDescription,
    timeWindowLabel: resolvedTimeWindowLabel,
    scheduleDaysLabel: customDays ? formatScheduleDaysLabel(customDays) : undefined,
    fineConfig,
    resolvedStartTime,
    resolvedEndTime,
    ruleStartTime: ruleWin?.ruleStart,
    ruleEndTime: ruleWin?.ruleEnd,
    ruleWindowLabel: ruleWin?.ruleLabel,
  };
}

export function evaluateActionCheckInTiming(
  clock: EffectiveClock,
  action: ActionDefinition
): {
  hasRuleWindow: boolean;
  isLateGrace: boolean;
  statusLabel: 'ตรงเวลา' | 'เกินเวลา / ย้อนหลัง';
  lateMinutes: number;
} {
  if (!action.ruleEndTime) {
    return {
      hasRuleWindow: false,
      isLateGrace: false,
      statusLabel: 'ตรงเวลา',
      lateMinutes: 0,
    };
  }
  const ruleEndMin = parseMinutes(action.ruleEndTime);
  const diff = clock.totalMinutes - ruleEndMin;
  if (diff <= 0) {
    return {
      hasRuleWindow: true,
      isLateGrace: false,
      statusLabel: 'ตรงเวลา',
      lateMinutes: 0,
    };
  }
  return {
    hasRuleWindow: true,
    isLateGrace: true,
    statusLabel: 'เกินเวลา / ย้อนหลัง',
    lateMinutes: diff,
  };
}

export type SchoolTimePeriod = 'morning' | 'evening' | 'night';

export interface SchoolPeriodMeta {
  id: SchoolTimePeriod;
  emoji: string;
  label: string;
  totalButtons: number;
}

export interface ActiveScheduleContext {
  title: string;
  ruleBanner: string;
  nextActivityAnnouncement: string;
  isSaturdayFreeDay: boolean;
  activeActions: ActionDefinition[];
  alwaysAvailableActions: ActionDefinition[];
  upcomingHint: string;
  schoolPeriodMeta?: SchoolPeriodMeta;
}

function getBuiltInStartEndMinutes(
  actionId: BuiltInActionId,
  permissions?: Record<string, ActionPermission>
): { start: number; end: number } {
  const perm = permissions?.[actionId];
  const fallback = BUILTIN_DEFAULT_TIME_WINDOWS[actionId] ?? { startTime: '08:00', endTime: '20:00' };
  const cs = perm?.customStartTime?.trim();
  const ce = perm?.customEndTime?.trim();
  const startStr = cs && /^[0-2][0-9]:[0-5][0-9]$/.test(cs) ? cs : fallback.startTime;
  const endStr = ce && /^[0-2][0-9]:[0-5][0-9]$/.test(ce) ? ce : fallback.endTime;
  return {
    start: parseMinutes(startStr),
    end: parseMinutes(endStr),
  };
}

function isBuiltInIdActiveNow(
  totalMinutes: number,
  actionId: BuiltInActionId,
  permissions?: Record<string, ActionPermission>
): boolean {
  const { start, end } = getBuiltInStartEndMinutes(actionId, permissions);
  return start <= end
    ? totalMinutes >= start && totalMinutes <= end
    : totalMinutes >= start || totalMinutes <= end;
}

const SCHOOL_MODE_BUILTIN_TIMELINE: BuiltInActionId[] = [
  'breakfast',
  'go_school_junior',
  'go_school_senior',
  'return_home',
  'friday_phone',
  'uniform_and_phone',
  'cartoon_register',
  'homework_extend',
  'bedtime_return',
];

export const SCHOOL_PERIOD_GROUPS: Record<
  SchoolTimePeriod,
  { emoji: string; label: string; timeHint: string; actionIds: BuiltInActionId[] }
> = {
  morning: {
    emoji: '☀️',
    label: 'ช่วงเช้า',
    timeHint: '06:30 – 07:21 น.',
    actionIds: ['breakfast', 'go_school_junior', 'go_school_senior'],
  },
  evening: {
    emoji: '🌤️',
    label: 'ช่วงเย็น',
    timeHint: '15:00 – 21:00 น.',
    actionIds: ['return_home', 'friday_phone', 'uniform_and_phone'],
  },
  night: {
    emoji: '🌙',
    label: 'ช่วงค่ำ',
    timeHint: '19:45 – 22:45 น.',
    actionIds: ['cartoon_register', 'homework_extend', 'bedtime_return'],
  },
};

export function getSchoolTimePeriod(totalMinutes: number): SchoolTimePeriod {
  if (totalMinutes < 12 * 60) {
    return 'morning';
  }
  if (totalMinutes < 19 * 60 + 15) {
    return 'evening';
  }
  return 'night';
}

export function getActionSchoolPeriod(
  def: ActionDefinition,
  customAction?: CustomAction
): SchoolTimePeriod | 'always' {
  if (!def.isCustom) {
    const id = def.id as BuiltInActionId;
    if (SCHOOL_PERIOD_GROUPS.morning.actionIds.includes(id)) return 'morning';
    if (SCHOOL_PERIOD_GROUPS.evening.actionIds.includes(id)) return 'evening';
    if (SCHOOL_PERIOD_GROUPS.night.actionIds.includes(id)) return 'night';
  }
  if (customAction?.scheduleType === 'always' || def.isAlwaysAvailable) {
    return 'always';
  }
  const startStr = customAction?.startTime || def.resolvedStartTime || '08:00';
  return getSchoolTimePeriod(parseMinutes(startStr));
}

function doesBuiltInScheduleDaysMatch(
  actionId: BuiltInActionId,
  clock: EffectiveClock,
  settings: AppSettings,
  permissions?: Record<string, ActionPermission>
): boolean {
  const customDays = sanitizeActionScheduleDays(permissions?.[actionId]?.customScheduleDays);
  if (customDays) {
    if (customDays.length === 1 && customDays[0] === 'fri') {
      return clock.dayOfWeek === 5;
    }
    return isDayMatchedByScheduleDays(customDays, clock, settings);
  }
  if (actionId === 'friday_phone') {
    return clock.dayOfWeek === 5;
  }
  return true;
}

const WEEKEND_MODE_BUILTIN_TIMELINE: BuiltInActionId[] = [
  'sunday_prep_phone',
  'sunday_bedtime',
];

const HOLIDAY_MODE_BUILTIN_TIMELINE: BuiltInActionId[] = [
  'sunday_wakeup',
  'holiday_phone',
];

export function isWeekendPreSchoolNight(
  clock: EffectiveClock,
  settings: AppSettings
): boolean {
  if (settings.dayMode === 'school') {
    return false;
  }
  if (settings.dayMode === 'holiday' && settings.holidaySubMode === 'last_night') {
    return true;
  }
  return (
    clock.calendarInfo.category === 'sunday_pre_school' ||
    clock.calendarInfo.category === 'holiday_last_night'
  );
}

export function doesSchoolPrepActionMatchDay(
  actionId: BuiltInActionId,
  clock: EffectiveClock,
  settings: AppSettings
): boolean {
  const weekendPrep = isWeekendPreSchoolNight(clock, settings);

  if (actionId === 'sunday_prep_phone' || actionId === 'sunday_bedtime') {
    return weekendPrep;
  }

  const isHolidayToday = isEffectiveHolidayMode(clock, settings);
  if (isHolidayToday || weekendPrep) {
    return false;
  }

  // School day: check Mon-Thu vs Fri
  const isFriday = clock.dayOfWeek === 5;
  const isMonToThu =
    (clock.dayOfWeek >= 1 && clock.dayOfWeek <= 4) ||
    (settings.dayMode === 'school' && (clock.dayOfWeek === 0 || clock.dayOfWeek === 6));
  const isMonToFri = isFriday || isMonToThu;

  switch (actionId) {
    case 'breakfast':
    case 'go_school_junior':
    case 'go_school_senior':
    case 'return_home':
    case 'homework_extend':
    case 'bedtime_return':
      return isMonToFri;
    case 'friday_phone':
      return isFriday;
    case 'uniform_and_phone':
    case 'cartoon_register':
      return isMonToThu;
    default:
      return false;
  }
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function customActionToDefinition(ca: CustomAction): ActionDefinition {
  const scheduleLabels: Record<CustomAction['scheduleType'], string> = {
    always: 'แสดงตลอด 24 ชม.',
    everyday: `ทุกโหมดวัน · ${ca.startTime}–${ca.endTime} น.`,
    school_weekdays: `วันไปโรงเรียน · ${ca.startTime}–${ca.endTime} น.`,
    weekends_holidays: `วันหยุด · ${ca.startTime}–${ca.endTime} น.`,
  };

  const timeWindowLabel = scheduleLabels[ca.scheduleType];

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

  const customDays = sanitizeActionScheduleDays(ca.scheduleDays);

  return {
    id: ca.id,
    label: ca.emoji ? `${ca.emoji} ${ca.label}` : ca.label,
    shortLabel: ca.label,
    emoji: ca.emoji || '✨',
    description: ca.description || 'ปุ่มคำสั่งเพิ่มเติมที่พี่เลี้ยงสร้างไว้',
    timeWindowLabel,
    scheduleDaysLabel: customDays ? formatScheduleDaysLabel(customDays) : undefined,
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
  customActions: CustomAction[],
  permissions: Record<string, ActionPermission> = {}
): ActionDefinition[] {
  const m = clock.totalMinutes;
  const isHolidayMode = isEffectiveHolidayMode(clock, settings);

  return customActions
    .filter((ca) => {
      if (!isCustomActionEnabled(ca, permissions)) return false;

      const customDays = sanitizeActionScheduleDays(ca.scheduleDays);
      if (customDays && !isDayMatchedByScheduleDays(customDays, clock, settings)) {
        return false;
      }

      if (ca.scheduleType === 'school_weekdays' && isHolidayMode) return false;
      if (ca.scheduleType === 'weekends_holidays' && !isHolidayMode) return false;
      if (ca.scheduleType === 'always') return true;

      const start = parseMinutes(ca.startTime);
      const end = parseMinutes(ca.endTime);
      return start <= end ? m >= start && m <= end : m >= start || m <= end;
    })
    .map(customActionToDefinition);
}

function getScheduledCustomActionsForToday(
  clock: EffectiveClock,
  settings: AppSettings,
  customActions: CustomAction[],
  permissions: Record<string, ActionPermission> = {}
): CustomAction[] {
  const isHolidayMode = isEffectiveHolidayMode(clock, settings);

  return customActions.filter((ca) => {
    if (!isCustomActionEnabled(ca, permissions)) return false;

    const customDays = sanitizeActionScheduleDays(ca.scheduleDays);
    if (customDays && !isDayMatchedByScheduleDays(customDays, clock, settings)) {
      return false;
    }

    if (ca.scheduleType === 'always') return false;
    if (ca.scheduleType === 'school_weekdays') return !isHolidayMode;
    if (ca.scheduleType === 'weekends_holidays') return isHolidayMode;
    return true;
  });
}

function buildNextActivityAnnouncement(
  clock: EffectiveClock,
  settings: AppSettings,
  customActions: CustomAction[],
  permissions: Record<string, ActionPermission>,
  builtInTimelineIds: BuiltInActionId[]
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
    if (!isBuiltInActionEnabled(id, permissions)) return;
    const def = resolveActionDefinition(ACTION_CATALOG[id], permissions[id]);
    const perm = permissions[id];
    const cs = perm?.customStartTime?.trim();
    const ce = perm?.customEndTime?.trim();
    const fallback = BUILTIN_DEFAULT_TIME_WINDOWS[id];
    const ruleWin = BUILTIN_RULE_WINDOWS[id];
    const compareStartStr =
      cs && /^[0-2][0-9]:[0-5][0-9]$/.test(cs)
        ? cs
        : ruleWin?.ruleStart ?? fallback.startTime;
    const startMin = parseMinutes(compareStartStr);
    const windowText =
      perm?.customTimeWindowLabel?.trim() ||
      (cs && ce && /^[0-2][0-9]:[0-5][0-9]$/.test(cs) && /^[0-2][0-9]:[0-5][0-9]$/.test(ce)
        ? `${cs} – ${ce} น.`
        : def.ruleWindowLabel || def.timeWindowLabel);

    if (startMin > m) {
      candidates.push({
        startMin,
        priority: idx,
        label: def.shortLabel,
        windowText,
      });
    }
  });

  const todayCustom = getScheduledCustomActionsForToday(clock, settings, customActions, permissions);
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

  const activeMode = resolveActiveScheduleMode(settings);
  if (activeMode === 'weekend') {
    return 'เก็บมือถือ & เข้านอนไม่เกิน 21:00 น.';
  }
  return activeMode === 'holiday'
    ? 'ขอขยายเวลาใช้มือถือไม่เกิน 20:45 น.'
    : 'คืนมือถือไม่เกิน 22:45 น.';
}

export function getActiveSchedule(
  clock: EffectiveClock,
  settings: AppSettings,
  _members: Member[],
  customActions: CustomAction[] = [],
  permissions: Record<string, ActionPermission> = {}
): ActiveScheduleContext {
  const m = clock.totalMinutes;
  const activeMode = resolveActiveScheduleMode(settings);
  const alwaysAvailableActions: ActionDefinition[] = [];
  const activeCustomDefs = getActiveCustomActions(clock, settings, customActions, permissions);

  if (activeMode === 'weekend') {
    const weekendIds = WEEKEND_MODE_BUILTIN_TIMELINE.filter(
      (id) =>
        isBuiltInActionEnabled(id, permissions) &&
        doesBuiltInScheduleDaysMatch(id, clock, settings, permissions)
    );
    const resolvedWeekendActions = weekendIds.map((id) => {
      const def = resolveActionDefinition(ACTION_CATALOG[id], permissions[id]);
      return {
        ...def,
        isLockedOutsideWindow: !isBuiltInIdActiveNow(m, id, permissions),
      };
    });

    const nextActivityAnnouncement = buildNextActivityAnnouncement(
      clock,
      settings,
      customActions,
      permissions,
      weekendIds
    );

    return {
      title: 'โหมดวันหยุดสุดสัปดาห์',
      ruleBanner:
        'โหมดวันหยุดสุดสัปดาห์ · ปุ่มกดได้เฉพาะช่วงเวลากติกาของแต่ละรายการ (นอกเวลาล็อกสีเทากดไม่ได้)',
      nextActivityAnnouncement,
      isSaturdayFreeDay: false,
      activeActions: [...resolvedWeekendActions, ...activeCustomDefs],
      alwaysAvailableActions,
      upcomingHint:
        'เวลากติกาวันหยุดสุดสัปดาห์: เตรียมชุด + ขอรับมือถือ (18:15 – 21:00 น.) · เก็บมือถือ & เข้านอน (ไม่เกิน 21:00 น.)',
    };
  }

  if (activeMode === 'holiday') {
    const holidayIds = HOLIDAY_MODE_BUILTIN_TIMELINE.filter(
      (id) =>
        isBuiltInActionEnabled(id, permissions) &&
        doesBuiltInScheduleDaysMatch(id, clock, settings, permissions)
    );
    const resolvedHolidayActions = holidayIds.map((id) => {
      const def = resolveActionDefinition(ACTION_CATALOG[id], permissions[id]);
      return {
        ...def,
        isLockedOutsideWindow: !isBuiltInIdActiveNow(m, id, permissions),
      };
    });

    const nextActivityAnnouncement = buildNextActivityAnnouncement(
      clock,
      settings,
      customActions,
      permissions,
      holidayIds
    );

    return {
      title: 'โหมดวันหยุด',
      ruleBanner:
        'โหมดวันหยุด · ปุ่มกดได้เฉพาะช่วงเวลากติกาของแต่ละรายการ (นอกเวลาล็อกสีเทากดไม่ได้)',
      nextActivityAnnouncement,
      isSaturdayFreeDay: false,
      activeActions: [...resolvedHolidayActions, ...activeCustomDefs],
      alwaysAvailableActions,
      upcomingHint:
        'เวลากติกาโหมดวันหยุด: เช็คอินตื่นนอนวันอาทิตย์ (08:00 – 08:20 น.) · ขอขยายเวลาใช้มือถือ (ไม่เกิน 20:45 น.)',
    };
  }

  const isFriday = clock.dayOfWeek === 5;
  const allEnabledSchoolIds = SCHOOL_MODE_BUILTIN_TIMELINE.filter(
    (id) =>
      isBuiltInActionEnabled(id, permissions) &&
      doesBuiltInScheduleDaysMatch(id, clock, settings, permissions)
  );

  const activePeriod = getSchoolTimePeriod(m);
  const periodGroup = SCHOOL_PERIOD_GROUPS[activePeriod];
  const periodActionIds = periodGroup.actionIds.filter(
    (id) =>
      isBuiltInActionEnabled(id, permissions) &&
      doesBuiltInScheduleDaysMatch(id, clock, settings, permissions)
  );
  const periodIdSet = new Set<BuiltInActionId>(periodActionIds);

  // Include buttons in the active time period (open or locked outside rule window),
  // plus any still-open button from an earlier period (e.g., uniform_and_phone / friday_phone open past 19:15)
  // so nothing disappears while its check-in window is actively open.
  const visibleSchoolIds = allEnabledSchoolIds.filter(
    (id) => periodIdSet.has(id) || isBuiltInIdActiveNow(m, id, permissions)
  );

  const resolvedSchoolActions = visibleSchoolIds.map((id) => {
    const def = resolveActionDefinition(ACTION_CATALOG[id], permissions[id]);
    return {
      ...def,
      isLockedOutsideWindow: !isBuiltInIdActiveNow(m, id, permissions),
    };
  });

  const nextActivityAnnouncement = buildNextActivityAnnouncement(
    clock,
    settings,
    customActions,
    permissions,
    allEnabledSchoolIds
  );

  const schoolTitle = `${clock.dayName} (โหมดวันไปโรงเรียน · ${periodGroup.label})`;

  let upcomingHint = 'ปุ่มจะเปิดให้กดตามเวลากติกาของแต่ละรายการ (อ้างอิงเวลาประเทศไทย)';
  if (activePeriod === 'morning') {
    upcomingHint =
      'ช่วงเช้ามี 3 ปุ่ม: เด็กเล็กกินข้าวเช้า (06:30 – 06:40 น.) · เด็กเล็กไปโรงเรียน (06:45 – 07:01 น.) · เด็กโตไปโรงเรียน (07:10 – 07:21 น.)';
  } else if (activePeriod === 'evening') {
    upcomingHint = isFriday
      ? 'ช่วงเย็นมี 3 ปุ่ม: กลับบ้าน + เก็บมือถือ (15:00 – 18:30 น.) · ขอรับมือถือ วันศุกร์ (18:15 – 20:00 น.) · ตรวจชุด + ขอรับมือถือ จ.–พฤ. (18:30 – 21:00 น.)'
      : 'ช่วงเย็นมี 2 ปุ่ม: กลับบ้าน + เก็บมือถือ (15:00 – 18:30 น.) · ตรวจชุด + ขอรับมือถือ จ.–พฤ. (18:30 – 21:00 น.)';
  } else {
    upcomingHint =
      'ช่วงค่ำมี 3 ปุ่ม: ลงทะเบียนดูการ์ตูน (19:45 – 20:00 น.) · ขอขยายเวลาทำการบ้าน (20:30 – 20:45 น.) · เก็บมือถือ & เข้านอน (ไม่เกิน 22:45 น.)';
  }

  return {
    title: schoolTitle,
    ruleBanner: `โหมดวันไปโรงเรียน · ${periodGroup.label} (${periodActionIds.length} ปุ่ม) · กดได้เฉพาะช่วงเวลากติกาของแต่ละรายการ`,
    nextActivityAnnouncement,
    isSaturdayFreeDay: false,
    activeActions: [...resolvedSchoolActions, ...activeCustomDefs],
    alwaysAvailableActions,
    upcomingHint,
    schoolPeriodMeta: {
      id: activePeriod,
      emoji: periodGroup.emoji,
      label: periodGroup.label,
      totalButtons: periodActionIds.length,
    },
  };
}

export function isMemberAllowedForAction(
  member: Member,
  actionId: ActionId,
  permissions: Record<string, ActionPermission>,
  _isSaturdayFreeDay: boolean
): boolean {
  const perm = permissions[actionId];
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

export type ActionSettingsZone = 'school' | 'holiday' | 'weekend';

export interface ActionSettingsZoneMeta {
  id: ActionSettingsZone;
  emoji: string;
  title: string;
  subtitle: string;
  shortLabel: string;
}

export const ACTION_SETTINGS_ZONE_LIST: ActionSettingsZoneMeta[] = [
  {
    id: 'school',
    emoji: '🏫',
    title: 'วันไปโรงเรียน',
    subtitle: 'แบ่งตาม 3 ช่วงเวลาเหมือนหน้าเด็ก (☀️ เช้า · 🌤️ เย็น · 🌙 ค่ำ) · เลือกเปิด/ปิด เลือกชื่อ เลือกวัน และบทลงโทษได้ทุกปุ่ม',
    shortLabel: 'วันไปโรงเรียน',
  },
  {
    id: 'holiday',
    emoji: '🏖️',
    title: 'วันหยุด',
    subtitle: 'ปุ่มคำสั่งสำหรับโหมดวันหยุด · เลือกเปิด/ปิด เลือกชื่อ เลือกวัน และบทลงโทษได้ทันที',
    shortLabel: 'วันหยุด',
  },
  {
    id: 'weekend',
    emoji: '🌙',
    title: 'วันหยุดสุดสัปดาห์',
    subtitle: 'ปุ่มคำสั่งสำหรับคืนเตรียมไปโรงเรียน / วันหยุดสุดสัปดาห์ · เลือกเปิด/ปิด เลือกชื่อ เลือกวัน และบทลงโทษได้ทันที',
    shortLabel: 'วันหยุดสุดสัปดาห์',
  },
];

const SCHOOL_ONLY_BUILTIN_IDS = new Set<BuiltInActionId>([
  'breakfast',
  'go_school_junior',
  'go_school_senior',
  'return_home',
  'friday_phone',
  'uniform_and_phone',
  'cartoon_register',
  'homework_extend',
  'bedtime_return',
]);

const HOLIDAY_ONLY_BUILTIN_IDS = new Set<BuiltInActionId>([
  'sunday_wakeup',
  'holiday_phone',
]);

const WEEKEND_ONLY_BUILTIN_IDS = new Set<BuiltInActionId>([
  'sunday_prep_phone',
  'sunday_bedtime',
]);

export function classifyActionSettingsZones(
  def: ActionDefinition,
  customAction?: CustomAction,
  _perm?: ActionPermission
): ActionSettingsZone[] {
  if (def.isCustom && customAction) {
    if (customAction.scheduleType === 'school_weekdays') return ['school'];
    if (customAction.scheduleType === 'weekends_holidays') return ['holiday', 'weekend'];
    return ['school', 'holiday', 'weekend'];
  }

  const builtInId = def.id as BuiltInActionId;
  if (SCHOOL_ONLY_BUILTIN_IDS.has(builtInId)) return ['school'];
  if (HOLIDAY_ONLY_BUILTIN_IDS.has(builtInId)) return ['holiday'];
  if (WEEKEND_ONLY_BUILTIN_IDS.has(builtInId)) return ['weekend'];
  return ['school', 'holiday', 'weekend'];
}


