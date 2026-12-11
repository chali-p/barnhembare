import { FestivalThemeOverride } from '../types/routine';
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

export interface FestivalColorPalette {
  canvasGradient: string;
  canvasBgHex: string;
  primaryBgHex: string;
  primaryHoverHex: string;
  primaryTextHex: string;
  cardBorderHex: string;
  dividerHex: string;
  softBgHex: string;
  softBorderHex: string;
  accentTextHex: string;
  pendingBgHex: string;
  pendingBorderHex: string;
  pendingRingRgba: string;
  ambientSymbols: string[];
  ambientTintHex: string;
}

export interface BearFestivalTheme {
  id: BearFestivalId;
  name: string;
  shortName: string;
  dateWindowLabel: string;
  greeting: string;
  emoji: string;
  palette: FestivalColorPalette;
}

const FESTIVAL_THEMES: Record<BearFestivalId, BearFestivalTheme> = {
  normal: {
    id: 'normal',
    name: 'ชุดประจำวัน',
    shortName: 'ปกติ',
    dateWindowLabel: 'ทุกวันทั่วไป',
    greeting: '',
    emoji: '🐻',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 86% 12%, #CBEBDD 0%, #E5F4EC 38%, #F7F3EA 74%, #EFEAE0 100%)',
      canvasBgHex: '#F4F5EE',
      primaryBgHex: '#48826C',
      primaryHoverHex: '#3C6E5B',
      primaryTextHex: '#336350',
      cardBorderHex: '#B6DACA',
      dividerHex: '#E7E4D8',
      softBgHex: '#F5F0E6',
      softBorderHex: '#DFD4BE',
      accentTextHex: '#8D5F44',
      pendingBgHex: '#FBF0E8',
      pendingBorderHex: '#C98765',
      pendingRingRgba: 'rgba(201, 135, 101, 0.24)',
      ambientSymbols: [],
      ambientTintHex: '#84BDA5',
    },
  },
  new_year: {
    id: 'new_year',
    name: 'เทศกาลปีใหม่',
    shortName: 'ปีใหม่',
    dateWindowLabel: '29 ธ.ค. – 3 ม.ค.',
    greeting: 'สวัสดีปีใหม่ ขอให้เด็กๆ มีความสุขตลอดปีนะ',
    emoji: '🎉',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 84% 12%, #FEF3C7 0%, #FFFBEB 38%, #FDF2F8 76%, #FCE7F3 100%)',
      canvasBgHex: '#FFFBEB',
      primaryBgHex: '#92400E',
      primaryHoverHex: '#78350F',
      primaryTextHex: '#92400E',
      cardBorderHex: '#FCD34D',
      dividerHex: '#FEF3C7',
      softBgHex: '#FFFBEB',
      softBorderHex: '#FDE68A',
      accentTextHex: '#BE185D',
      pendingBgHex: '#FEF3C7',
      pendingBorderHex: '#D97706',
      pendingRingRgba: 'rgba(217, 119, 6, 0.25)',
      ambientSymbols: ['✨', '🎉', '🎊'],
      ambientTintHex: '#D97706',
    },
  },
  childrens_day: {
    id: 'childrens_day',
    name: 'วันเด็กแห่งชาติ',
    shortName: 'วันเด็ก',
    dateWindowLabel: 'เสาร์ที่ 2 ของ ม.ค.',
    greeting: 'สุขสันต์วันเด็กแห่งชาติ ขอให้สนุกและสดใสนะ',
    emoji: '🎈',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 85% 14%, #BAE6FD 0%, #E0F2FE 36%, #FEFCE8 74%, #FCE7F3 100%)',
      canvasBgHex: '#F0F9FF',
      primaryBgHex: '#0369A1',
      primaryHoverHex: '#075985',
      primaryTextHex: '#0369A1',
      cardBorderHex: '#7DD3FC',
      dividerHex: '#E0F2FE',
      softBgHex: '#F0F9FF',
      softBorderHex: '#BAE6FD',
      accentTextHex: '#DB2777',
      pendingBgHex: '#FFE4EC',
      pendingBorderHex: '#E11D48',
      pendingRingRgba: 'rgba(225, 29, 72, 0.24)',
      ambientSymbols: ['🎈', '⭐', '☁️'],
      ambientTintHex: '#0284C7',
    },
  },
  chinese_new_year: {
    id: 'chinese_new_year',
    name: 'เทศกาลตรุษจีน',
    shortName: 'ตรุษจีน',
    dateWindowLabel: 'ช่วงตรุษจีน (ม.ค.–ก.พ.)',
    greeting: 'ซินเจียยู่อี่ ซินนี้ฮวดไช้ เฮงๆ รวยๆ นะ',
    emoji: '🧧',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 86% 12%, #FECDD3 0%, #FFF1F2 38%, #FEF3C7 76%, #FFFBEB 100%)',
      canvasBgHex: '#FFF1F2',
      primaryBgHex: '#9F1239',
      primaryHoverHex: '#881337',
      primaryTextHex: '#9F1239',
      cardBorderHex: '#FDA4AF',
      dividerHex: '#FFE4E6',
      softBgHex: '#FFFBEB',
      softBorderHex: '#FDE68A',
      accentTextHex: '#B45309',
      pendingBgHex: '#FFE4E6',
      pendingBorderHex: '#E11D48',
      pendingRingRgba: 'rgba(225, 29, 72, 0.26)',
      ambientSymbols: ['🏮', '🧧', '✨'],
      ambientTintHex: '#E11D48',
    },
  },
  valentine: {
    id: 'valentine',
    name: 'วันวาเลนไทน์',
    shortName: 'วาเลนไทน์',
    dateWindowLabel: '12–15 ก.พ.',
    greeting: 'สุขสันต์วันแห่งความรัก แบ่งปันรอยยิ้มให้กันนะ',
    emoji: '💝',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 84% 12%, #FBCFE8 0%, #FDF2F8 40%, #FFE4E6 78%, #FFF5F7 100%)',
      canvasBgHex: '#FDF2F8',
      primaryBgHex: '#BE185D',
      primaryHoverHex: '#9D174D',
      primaryTextHex: '#9D174D',
      cardBorderHex: '#F9A8D4',
      dividerHex: '#FCE7F3',
      softBgHex: '#FDF2F8',
      softBorderHex: '#FBCFE8',
      accentTextHex: '#E11D48',
      pendingBgHex: '#FFE4EC',
      pendingBorderHex: '#DB2777',
      pendingRingRgba: 'rgba(219, 39, 119, 0.26)',
      ambientSymbols: ['💗', '🌸', '✨'],
      ambientTintHex: '#EC4899',
    },
  },
  songkran: {
    id: 'songkran',
    name: 'เทศกาลสงกรานต์',
    shortName: 'สงกรานต์',
    dateWindowLabel: '11–16 เม.ย.',
    greeting: 'สุขสันต์วันสงกรานต์ สวัสดีปีใหม่ไทยนะ',
    emoji: '💦',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 86% 12%, #A5F3FC 0%, #ECFEFF 38%, #E0F2FE 74%, #F0FDF4 100%)',
      canvasBgHex: '#ECFEFF',
      primaryBgHex: '#0E7490',
      primaryHoverHex: '#155E75',
      primaryTextHex: '#0E7490',
      cardBorderHex: '#67E8F9',
      dividerHex: '#CFFAFE',
      softBgHex: '#ECFEFF',
      softBorderHex: '#A5F3FC',
      accentTextHex: '#0369A1',
      pendingBgHex: '#FFE4EC',
      pendingBorderHex: '#E11D48',
      pendingRingRgba: 'rgba(225, 29, 72, 0.24)',
      ambientSymbols: ['💧', '🫧', '🌸'],
      ambientTintHex: '#06B6D4',
    },
  },
  mothers_day: {
    id: 'mothers_day',
    name: 'วันแม่แห่งชาติ',
    shortName: 'วันแม่',
    dateWindowLabel: '10–13 ส.ค.',
    greeting: 'สุขสันต์วันแม่แห่งชาติ รักและดูแลกันนะ',
    emoji: '🌼',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 85% 12%, #BFDBFE 0%, #EFF6FF 40%, #F8FAFC 76%, #ECFDF5 100%)',
      canvasBgHex: '#EFF6FF',
      primaryBgHex: '#1D4ED8',
      primaryHoverHex: '#1E40AF',
      primaryTextHex: '#1E40AF',
      cardBorderHex: '#93C5FD',
      dividerHex: '#DBEAFE',
      softBgHex: '#EFF6FF',
      softBorderHex: '#BFDBFE',
      accentTextHex: '#0369A1',
      pendingBgHex: '#FFE4EC',
      pendingBorderHex: '#E11D48',
      pendingRingRgba: 'rgba(225, 29, 72, 0.24)',
      ambientSymbols: ['🌼', '🩵', '✨'],
      ambientTintHex: '#2563EB',
    },
  },
  halloween: {
    id: 'halloween',
    name: 'วันฮาโลวีน',
    shortName: 'ฮาโลวีน',
    dateWindowLabel: '28 ต.ค. – 1 พ.ย.',
    greeting: 'แฮปปี้ฮาโลวีน น้องหมีแปลงร่างเป็นพ่อมดน้อย',
    emoji: '🎃',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 86% 12%, #E9D5FF 0%, #FAF5FF 38%, #FFEDD5 76%, #FFF7ED 100%)',
      canvasBgHex: '#FAF5FF',
      primaryBgHex: '#6B21A8',
      primaryHoverHex: '#581C87',
      primaryTextHex: '#6B21A8',
      cardBorderHex: '#D8B4FE',
      dividerHex: '#F3E8FF',
      softBgHex: '#FFF7ED',
      softBorderHex: '#FED7AA',
      accentTextHex: '#C2410C',
      pendingBgHex: '#FFEDD5',
      pendingBorderHex: '#EA580C',
      pendingRingRgba: 'rgba(234, 88, 12, 0.26)',
      ambientSymbols: ['🎃', '✨', '🦇'],
      ambientTintHex: '#9333EA',
    },
  },
  loy_krathong: {
    id: 'loy_krathong',
    name: 'วันลอยกระทง',
    shortName: 'ลอยกระทง',
    dateWindowLabel: 'วันเพ็ญเดือน 12 (พ.ย.)',
    greeting: 'สุขสันต์วันลอยกระทง คืนพระจันทร์เต็มดวงนะ',
    emoji: '🪷',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 85% 12%, #FEF08A 0%, #FEFCE8 34%, #E0E7FF 72%, #FDF2F8 100%)',
      canvasBgHex: '#EEF2FF',
      primaryBgHex: '#3730A3',
      primaryHoverHex: '#312E81',
      primaryTextHex: '#3730A3',
      cardBorderHex: '#A5B4FC',
      dividerHex: '#E0E7FF',
      softBgHex: '#FEFCE8',
      softBorderHex: '#FDE68A',
      accentTextHex: '#BE185D',
      pendingBgHex: '#FFE4EC',
      pendingBorderHex: '#DB2777',
      pendingRingRgba: 'rgba(219, 39, 119, 0.25)',
      ambientSymbols: ['🪷', '🌕', '✨'],
      ambientTintHex: '#4F46E5',
    },
  },
  fathers_day: {
    id: 'fathers_day',
    name: 'วันพ่อแห่งชาติ',
    shortName: 'วันพ่อ',
    dateWindowLabel: '4–6 ธ.ค.',
    greeting: 'สุขสันต์วันพ่อแห่งชาติ ขอให้เป็นวันหยุดที่อบอุ่นนะ',
    emoji: '💛',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 86% 12%, #FEF08A 0%, #FEFCE8 38%, #FFFBEB 74%, #ECFDF5 100%)',
      canvasBgHex: '#FEFCE8',
      primaryBgHex: '#92400E',
      primaryHoverHex: '#78350F',
      primaryTextHex: '#78350F',
      cardBorderHex: '#FDE047',
      dividerHex: '#FEF9C3',
      softBgHex: '#FEFCE8',
      softBorderHex: '#FDE68A',
      accentTextHex: '#B45309',
      pendingBgHex: '#FFE4EC',
      pendingBorderHex: '#E11D48',
      pendingRingRgba: 'rgba(225, 29, 72, 0.24)',
      ambientSymbols: ['💛', '🌼', '✨'],
      ambientTintHex: '#CA8A04',
    },
  },
  christmas: {
    id: 'christmas',
    name: 'เทศกาลคริสต์มาส',
    shortName: 'คริสต์มาส',
    dateWindowLabel: '20–28 ธ.ค.',
    greeting: 'เมอร์รี่คริสต์มาส น้องหมีซานต้ามาแจกรอยยิ้มแล้ว',
    emoji: '🎄',
    palette: {
      canvasGradient:
        'radial-gradient(circle at 86% 12%, #C5EBD8 0%, #E5F4EC 36%, #F8F0EC 74%, #F3EBE6 100%)',
      canvasBgHex: '#EFF6F1',
      primaryBgHex: '#48826C',
      primaryHoverHex: '#3C6E5B',
      primaryTextHex: '#336350',
      cardBorderHex: '#A7D8C2',
      dividerHex: '#E0ECE4',
      softBgHex: '#F9EFEA',
      softBorderHex: '#E7CFC6',
      accentTextHex: '#A6545B',
      pendingBgHex: '#FBECEB',
      pendingBorderHex: '#C97B7E',
      pendingRingRgba: 'rgba(201, 123, 126, 0.25)',
      ambientSymbols: ['❄️', '✨', '🎄'],
      ambientTintHex: '#84BDA5',
    },
  },
};

export const ALL_FESTIVAL_THEMES: BearFestivalTheme[] = [
  FESTIVAL_THEMES.normal,
  FESTIVAL_THEMES.christmas,
  FESTIVAL_THEMES.new_year,
  FESTIVAL_THEMES.childrens_day,
  FESTIVAL_THEMES.chinese_new_year,
  FESTIVAL_THEMES.valentine,
  FESTIVAL_THEMES.songkran,
  FESTIVAL_THEMES.mothers_day,
  FESTIVAL_THEMES.halloween,
  FESTIVAL_THEMES.loy_krathong,
  FESTIVAL_THEMES.fathers_day,
];

export function getFestivalThemeById(id: BearFestivalId): BearFestivalTheme {
  return FESTIVAL_THEMES[id] ?? FESTIVAL_THEMES.normal;
}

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
function getSecondSaturdayOfJan(year: number): number {
  let saturdays = 0;
  for (let d = 1; d <= 14; d++) {
    const dt = new Date(year, 0, d);
    if (dt.getDay() === 6) {
      saturdays++;
      if (saturdays === 2) {
        return d;
      }
    }
  }
  return 14;
}

function isThaiChildrensDayWindow(date: Date): boolean {
  if (date.getMonth() !== 0) return false; // January = 0
  const secondSaturdayDay = getSecondSaturdayOfJan(date.getFullYear());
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

/**
 * Resolves the active bear & screen festival theme, respecting pre-festival manual selection.
 */
export function resolveActiveBearFestival(
  dateKey: string,
  override?: FestivalThemeOverride
): {
  theme: BearFestivalTheme;
  autoTheme: BearFestivalTheme;
  isManualOverride: boolean;
} {
  const autoTheme = getBearFestivalForDate(dateKey);
  if (!override || override === 'auto') {
    return {
      theme: autoTheme,
      autoTheme,
      isManualOverride: false,
    };
  }
  return {
    theme: getFestivalThemeById(override),
    autoTheme,
    isManualOverride: true,
  };
}

function getNextStartDateForFestival(id: BearFestivalId, refDate: Date): Date | null {
  if (id === 'normal') return null;
  const year = refDate.getFullYear();
  const refNoon = new Date(year, refDate.getMonth(), refDate.getDate(), 12, 0, 0);

  const pickUpcomingFixed = (month: number, day: number): Date => {
    const candidate = new Date(year, month - 1, day, 12, 0, 0);
    if (candidate.getTime() < refNoon.getTime()) {
      return new Date(year + 1, month - 1, day, 12, 0, 0);
    }
    return candidate;
  };

  if (id === 'new_year') return pickUpcomingFixed(12, 29);
  if (id === 'valentine') return pickUpcomingFixed(2, 12);
  if (id === 'songkran') return pickUpcomingFixed(4, 11);
  if (id === 'mothers_day') return pickUpcomingFixed(8, 10);
  if (id === 'halloween') return pickUpcomingFixed(10, 28);
  if (id === 'fathers_day') return pickUpcomingFixed(12, 4);
  if (id === 'christmas') return pickUpcomingFixed(12, 20);

  if (id === 'childrens_day') {
    const dayThisYear = getSecondSaturdayOfJan(year) - 1;
    const cand = new Date(year, 0, dayThisYear, 12, 0, 0);
    if (cand.getTime() < refNoon.getTime()) {
      return new Date(year + 1, 0, getSecondSaturdayOfJan(year + 1) - 1, 12, 0, 0);
    }
    return cand;
  }

  const ranges = id === 'chinese_new_year' ? CHINESE_NEW_YEAR_RANGES : LOY_KRATHONG_RANGES;
  for (const [startStr] of ranges) {
    const dt = parseDateKey(startStr);
    const noon = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 12, 0, 0);
    if (noon.getTime() >= refNoon.getTime()) {
      return noon;
    }
  }
  return null;
}

export interface FestivalCountdownInfo {
  theme: BearFestivalTheme;
  daysUntil: number | null; // 0 = currently inside festival window
  statusLabel: string;
}

/**
 * Returns all 10 seasonal festivals sorted by closest upcoming date, with days-until countdowns
 * so users can easily pick an upcoming festival ahead of time.
 */
export function getUpcomingFestivalsPreview(dateKey: string): FestivalCountdownInfo[] {
  const autoTheme = getBearFestivalForDate(dateKey);
  const refDate = parseDateKey(dateKey);
  const refNoon = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 12, 0, 0);

  return ALL_FESTIVAL_THEMES.filter((t) => t.id !== 'normal')
    .map((theme) => {
      if (autoTheme.id === theme.id) {
        return {
          theme,
          daysUntil: 0,
          statusLabel: 'ตรงวันเทศกาลวันนี้',
        };
      }
      const nextDate = getNextStartDateForFestival(theme.id, refDate);
      if (!nextDate) {
        return {
          theme,
          daysUntil: null,
          statusLabel: theme.dateWindowLabel,
        };
      }
      const diffDays = Math.max(
        1,
        Math.round((nextDate.getTime() - refNoon.getTime()) / (1000 * 60 * 60 * 24))
      );
      return {
        theme,
        daysUntil: diffDays,
        statusLabel: diffDays === 1 ? 'พรุ่งนี้เริ่มเทศกาล' : `อีก ${diffDays} วัน`,
      };
    })
    .sort((a, b) => {
      const da = a.daysUntil ?? 9999;
      const db = b.daysUntil ?? 9999;
      return da - db;
    });
}
