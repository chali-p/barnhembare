import { parseDateKey } from './thaiHolidays';

export type BearFestivalId =
  | 'normal'
  | 'new_year'
  | 'childrens_day'
  | 'chinese_new_year'
  | 'valentine'
  | 'songkran'
  | 'mothers_day'
  | 'halloween'
  | 'loy_krathong'
  | 'fathers_day'
  | 'christmas';

export interface BearFestivalTheme {
  id: BearFestivalId;
  name: string;
  greeting: string;
  emoji: string;
}

const FESTIVAL_THEMES: Record<BearFestivalId, BearFestivalTheme> = {
  normal: {
    id: 'normal',
    name: 'ชุดประจำวัน',
    greeting: '',
    emoji: '🐻',
  },
  new_year: {
    id: 'new_year',
    name: 'เทศกาลปีใหม่',
    greeting: 'สวัสดีปีใหม่ ขอให้เด็กๆ มีความสุขตลอดปีนะ',
    emoji: '🎉',
  },
  childrens_day: {
    id: 'childrens_day',
    name: 'วันเด็กแห่งชาติ',
    greeting: 'สุขสันต์วันเด็กแห่งชาติ ขอให้สนุกและสดใสนะ',
    emoji: '🎈',
  },
  chinese_new_year: {
    id: 'chinese_new_year',
    name: 'เทศกาลตรุษจีน',
    greeting: 'ซินเจียยู่อี่ ซินนี้ฮวดไช้ เฮงๆ รวยๆ นะ',
    emoji: '🧧',
  },
  valentine: {
    id: 'valentine',
    name: 'วันวาเลนไทน์',
    greeting: 'สุขสันต์วันแห่งความรัก แบ่งปันรอยยิ้มให้กันนะ',
    emoji: '💝',
  },
  songkran: {
    id: 'songkran',
    name: 'เทศกาลสงกรานต์',
    greeting: 'สุขสันต์วันสงกรานต์ สวัสดีปีใหม่ไทยนะ',
    emoji: '💦',
  },
  mothers_day: {
    id: 'mothers_day',
    name: 'วันแม่แห่งชาติ',
    greeting: 'สุขสันต์วันแม่แห่งชาติ รักและดูแลกันนะ',
    emoji: '🌼',
  },
  halloween: {
    id: 'halloween',
    name: 'วันฮาโลวีน',
    greeting: 'แฮปปี้ฮาโลวีน น้องหมีแปลงร่างเป็นพ่อมดน้อย',
    emoji: '🎃',
  },
  loy_krathong: {
    id: 'loy_krathong',
    name: 'วันลอยกระทง',
    greeting: 'สุขสันต์วันลอยกระทง คืนพระจันทร์เต็มดวงนะ',
    emoji: '🪷',
  },
  fathers_day: {
    id: 'fathers_day',
    name: 'วันพ่อแห่งชาติ',
    greeting: 'สุขสันต์วันพ่อแห่งชาติ ขอให้เป็นวันหยุดที่อบอุ่นนะ',
    emoji: '💛',
  },
  christmas: {
    id: 'christmas',
    name: 'เทศกาลคริสต์มาส',
    greeting: 'เมอร์รี่คริสต์มาส น้องหมีซานต้ามาแจกรอยยิ้มแล้ว',
    emoji: '🎄',
  },
};

// Lunar Chinese New Year windows (2025–2028)
const CHINESE_NEW_YEAR_RANGES: [string, string][] = [
  ['2025-01-28', '2025-01-31'],
  ['2026-02-16', '2026-02-19'],
  ['2027-02-05', '2027-02-08'],
  ['2028-01-25', '2028-01-28'],
];

// Lunar Loy Krathong windows (2025–2028)
const LOY_KRATHONG_RANGES: [string, string][] = [
  ['2025-11-04', '2025-11-06'],
  ['2026-11-23', '2026-11-25'],
  ['2027-11-12', '2027-11-14'],
  ['2028-11-01', '2028-11-03'],
];

function isInDateRanges(dateKey: string, ranges: [string, string][]): boolean {
  return ranges.some(([start, end]) => dateKey >= start && dateKey <= end);
}

/**
 * Thai Children's Day is always the 2nd Saturday of January.
 */
function isThaiChildrensDayWindow(date: Date): boolean {
  if (date.getMonth() !== 0) return false; // January = 0
  const year = date.getFullYear();
  // Find 2nd Saturday of January
  let saturdays = 0;
  let secondSaturdayDay = 14;
  for (let d = 1; d <= 14; d++) {
    const dt = new Date(year, 0, d);
    if (dt.getDay() === 6) {
      saturdays++;
      if (saturdays === 2) {
        secondSaturdayDay = d;
        break;
      }
    }
  }
  const day = date.getDate();
  return day === secondSaturdayDay || day === secondSaturdayDay - 1;
}

/**
 * Automatically detects the active Thai/international festival costume for the bear
 * based on any YYYY-MM-DD dateKey (works with both real time and Mock Time).
 */
export function getBearFestivalForDate(dateKey: string): BearFestivalTheme {
  const date = parseDateKey(dateKey);
  const month = date.getMonth() + 1; // 1–12
  const day = date.getDate();

  // 1. New Year (Dec 29 – Jan 3)
  if ((month === 12 && day >= 29) || (month === 1 && day <= 3)) {
    return FESTIVAL_THEMES.new_year;
  }

  // 2. Thai Children's Day (2nd Saturday of January + Friday eve)
  if (isThaiChildrensDayWindow(date)) {
    return FESTIVAL_THEMES.childrens_day;
  }

  // 3. Chinese New Year (lunar calendar 2025–2028)
  if (isInDateRanges(dateKey, CHINESE_NEW_YEAR_RANGES)) {
    return FESTIVAL_THEMES.chinese_new_year;
  }

  // 4. Valentine's Day (Feb 12 – Feb 15)
  if (month === 2 && day >= 12 && day <= 15) {
    return FESTIVAL_THEMES.valentine;
  }

  // 5. Songkran Thai New Year (Apr 11 – Apr 16)
  if (month === 4 && day >= 11 && day <= 16) {
    return FESTIVAL_THEMES.songkran;
  }

  // 6. Mother's Day (Aug 10 – Aug 13)
  if (month === 8 && day >= 10 && day <= 13) {
    return FESTIVAL_THEMES.mothers_day;
  }

  // 7. Halloween (Oct 28 – Nov 1)
  if ((month === 10 && day >= 28) || (month === 11 && day === 1)) {
    return FESTIVAL_THEMES.halloween;
  }

  // 8. Loy Krathong (lunar calendar 2025–2028)
  if (isInDateRanges(dateKey, LOY_KRATHONG_RANGES)) {
    return FESTIVAL_THEMES.loy_krathong;
  }

  // 9. Father's Day (Dec 4 – Dec 6)
  if (month === 12 && day >= 4 && day <= 6) {
    return FESTIVAL_THEMES.fathers_day;
  }

  // 10. Christmas (Dec 20 – Dec 28)
  if (month === 12 && day >= 20 && day <= 28) {
    return FESTIVAL_THEMES.christmas;
  }

  return FESTIVAL_THEMES.normal;
}
