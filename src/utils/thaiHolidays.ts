import { CustomHoliday } from '../types/routine';

const FIXED_THAI_HOLIDAYS: Record<string, string> = {
  '01-01': 'วันขึ้นปีใหม่',
  '04-06': 'วันจักรี',
  '04-13': 'วันสงกรานต์',
  '04-14': 'วันสงกรานต์',
  '04-15': 'วันสงกรานต์',
  '05-01': 'วันแรงงานแห่งชาติ',
  '05-04': 'วันฉัตรมงคล',
  '06-03': 'วันเฉลิมพระชนมพรรษาพระราชินี',
  '07-28': 'วันเฉลิมพระชนมพรรษา ร.10',
  '08-12': 'วันแม่แห่งชาติ',
  '10-13': 'วันนวมินทรมหาราช',
  '10-23': 'วันปิยมหาราช',
  '12-05': 'วันพ่อแห่งชาติ',
  '12-10': 'วันรัฐธรรมนูญ',
  '12-31': 'วันสิ้นปี',
};

// Lunar Thai Buddhist public holidays (2025–2028)
const LUNAR_THAI_HOLIDAYS: Record<string, string> = {
  // 2025 (พ.ศ. 2568)
  '2025-02-12': 'วันมาฆบูชา',
  '2025-05-11': 'วันวิสาขบูชา',
  '2025-07-10': 'วันอาสาฬหบูชา',
  '2025-07-11': 'วันเข้าพรรษา',
  // 2026 (พ.ศ. 2569)
  '2026-03-03': 'วันมาฆบูชา',
  '2026-05-31': 'วันวิสาขบูชา',
  '2026-07-29': 'วันอาสาฬหบูชา',
  '2026-07-30': 'วันเข้าพรรษา',
  // 2027 (พ.ศ. 2570)
  '2027-02-21': 'วันมาฆบูชา',
  '2027-05-20': 'วันวิสาขบูชา',
  '2027-07-18': 'วันอาสาฬหบูชา',
  '2027-07-19': 'วันเข้าพรรษา',
  // 2028 (พ.ศ. 2571)
  '2028-02-10': 'วันมาฆบูชา',
  '2028-05-08': 'วันวิสาขบูชา',
  '2028-07-06': 'วันอาสาฬหบูชา',
  '2028-07-07': 'วันเข้าพรรษา',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Returns the base Thai public holiday name (before substitute calculation) for a Date.
 */
function getBasePublicHolidayName(date: Date): string | null {
  const fullKey = formatDateKey(date);
  if (LUNAR_THAI_HOLIDAYS[fullKey]) {
    return LUNAR_THAI_HOLIDAYS[fullKey];
  }
  const mmdd = `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  if (FIXED_THAI_HOLIDAYS[mmdd]) {
    return FIXED_THAI_HOLIDAYS[mmdd];
  }
  return null;
}

/**
 * Checks if a date is a Thai public holiday, automatic substitute holiday (วันหยุดชดเชย),
 * or custom school/long holiday configured by Admin.
 */
export function getHolidayName(date: Date, customHolidays: CustomHoliday[] = []): string | null {
  const dateKey = formatDateKey(date);

  // 1. Custom holidays / school breaks defined by Admin
  for (const h of customHolidays) {
    if (dateKey >= h.startDate && dateKey <= h.endDate) {
      return h.name;
    }
  }

  // 2. Direct Thai public holiday (fixed or lunar)
  const direct = getBasePublicHolidayName(date);
  if (direct) return direct;

  // 3. Automatic substitute Monday (or Tuesday if Monday is also a holiday)
  const dow = date.getDay();
  if (dow === 1) {
    const sunday = addDays(date, -1);
    const saturday = addDays(date, -2);
    const sunHoliday = getBasePublicHolidayName(sunday);
    if (sunHoliday) return `วันหยุดชดเชย${sunHoliday}`;
    const satHoliday = getBasePublicHolidayName(saturday);
    if (satHoliday) return `วันหยุดชดเชย${satHoliday}`;
  } else if (dow === 2) {
    // If both Sat and Sun were holidays, or Mon was already a holiday while Sat/Sun was a holiday
    const monday = addDays(date, -1);
    const sunday = addDays(date, -2);
    const saturday = addDays(date, -3);
    const monHoliday = getBasePublicHolidayName(monday);
    const sunHoliday = getBasePublicHolidayName(sunday);
    const satHoliday = getBasePublicHolidayName(saturday);
    if (monHoliday && (sunHoliday || satHoliday)) {
      return `วันหยุดชดเชย${sunHoliday || satHoliday}`;
    }
    if (satHoliday && sunHoliday) {
      return `วันหยุดชดเชย${sunHoliday}`;
    }
  }

  return null;
}

/**
 * True if date is a non-school day (Saturday, Sunday, Public Holiday, Substitute Holiday, or Custom Break).
 */
export function isOffDay(date: Date, customHolidays: CustomHoliday[] = []): boolean {
  const dow = date.getDay();
  if (dow === 0 || dow === 6) return true;
  return getHolidayName(date, customHolidays) !== null;
}

export type AutoDayCategory =
  | 'weekday_school'
  | 'friday_school'
  | 'saturday_freeday'
  | 'sunday_pre_school'
  | 'public_holiday'
  | 'long_weekend'
  | 'holiday_last_night';

export interface AutoCalendarAnalysis {
  category: AutoDayCategory;
  holidayName: string | null;
  consecutiveOffDays: number; // Length of the surrounding consecutive off-day block (0 if school day)
  isTomorrowSchoolDay: boolean;
  isLongWeekend: boolean;
  badgeText: string;
}

/**
 * Automatically classifies any date into:
 * - Regular school weekday (Mon–Thu) excluding public holidays
 * - Friday school day excluding public holidays
 * - Regular Saturday Free Day
 * - Regular Sunday (before school day)
 * - Public Holiday / Long Weekend (3+ consecutive off days)
 * - Last night of a Public Holiday / Long Weekend before returning to school
 */
export function analyzeThaiCalendarDay(
  date: Date,
  customHolidays: CustomHoliday[] = []
): AutoCalendarAnalysis {
  const dow = date.getDay();
  const holidayName = getHolidayName(date, customHolidays);
  const offToday = isOffDay(date, customHolidays);
  const tomorrow = addDays(date, 1);
  const isTomorrowSchoolDay = !isOffDay(tomorrow, customHolidays);

  if (!offToday) {
    // School day (Mon–Fri, excluding public/custom holidays)
    if (dow === 5) {
      return {
        category: 'friday_school',
        holidayName: null,
        consecutiveOffDays: 0,
        isTomorrowSchoolDay: false,
        isLongWeekend: false,
        badgeText: 'วันศุกร์ (วันเรียนปกติ)',
      };
    }
    return {
      category: 'weekday_school',
      holidayName: null,
      consecutiveOffDays: 0,
      isTomorrowSchoolDay,
      isLongWeekend: false,
      badgeText: 'วันเรียนปกติ (จ.–พฤ.)',
    };
  }

  // Count total consecutive off days around this date (bounded ±15 days)
  let back = 0;
  while (back < 15 && isOffDay(addDays(date, -(back + 1)), customHolidays)) {
    back++;
  }
  let forward = 0;
  while (forward < 15 && isOffDay(addDays(date, forward + 1), customHolidays)) {
    forward++;
  }
  const consecutiveOffDays = back + 1 + forward;
  const isLongWeekend = consecutiveOffDays >= 3;

  // Case A: Long Weekend (>= 3 consecutive off days) OR Weekday Public Holiday
  if (isLongWeekend || holidayName !== null) {
    // If tomorrow is back to school -> Last night before school!
    if (isTomorrowSchoolDay) {
      // If it's a normal Sunday with no holiday block >= 3, handled below; here it's a holiday/long weekend's last night
      return {
        category: 'holiday_last_night',
        holidayName,
        consecutiveOffDays,
        isTomorrowSchoolDay: true,
        isLongWeekend,
        badgeText: holidayName
          ? `${holidayName} (คืนสุดท้ายก่อนเปิดเรียน)`
          : `วันหยุดยาว ${consecutiveOffDays} วัน (คืนสุดท้ายก่อนเปิดเรียน)`,
      };
    }

    return {
      category: isLongWeekend ? 'long_weekend' : 'public_holiday',
      holidayName,
      consecutiveOffDays,
      isTomorrowSchoolDay: false,
      isLongWeekend,
      badgeText: holidayName
        ? isLongWeekend
          ? `${holidayName} · วันหยุดยาว ${consecutiveOffDays} วัน`
          : `${holidayName} (วันหยุดนักขัตฤกษ์)`
        : `วันหยุดยาว ${consecutiveOffDays} วัน`,
    };
  }

  // Case B: Regular 2-day weekend (Saturday / Sunday)
  if (dow === 6) {
    return {
      category: 'saturday_freeday',
      holidayName: null,
      consecutiveOffDays,
      isTomorrowSchoolDay: false,
      isLongWeekend: false,
      badgeText: 'วันเสาร์ Free Day',
    };
  }

  // Regular Sunday before Monday school day
  return {
    category: 'sunday_pre_school',
    holidayName: null,
    consecutiveOffDays,
    isTomorrowSchoolDay: true,
    isLongWeekend: false,
    badgeText: 'วันอาทิตย์ (ก่อนเปิดเรียน)',
  };
}

export function formatThaiDateDisplay(date: Date): string {
  const thaiMonths = [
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
  const buddhistYear = date.getFullYear() + 543;
  return `${date.getDate()} ${thaiMonths[date.getMonth()]} ${buddhistYear}`;
}
