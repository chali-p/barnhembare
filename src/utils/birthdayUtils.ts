import { BirthdayCakeDesign, Member } from '../types/routine';

export interface BirthdayCelebrant {
  member: Member;
  age: number;
  year: number;
  cakeKey: string; // `${member.id}-${year}`
}

const THAI_MONTHS_SHORT = [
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

export function createDefaultWhiteCake(): BirthdayCakeDesign {
  return {
    baseColor: '#FFFFFF',
    frostingColor: 'none',
    candleColor: '#F472B6',
    sprinkles: false,
    toppings: [],
    decoratedByOwner: false,
  };
}

/**
 * Formats a Gregorian YYYY-MM-DD birth date into a clean Thai Buddhist Era label (e.g. "12 ต.ค. 2549").
 */
export function formatThaiBirthDate(birthDate?: string): string {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return '—';
  const [y, m, d] = birthDate.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return '—';
  return `${d} ${THAI_MONTHS_SHORT[m - 1]} ${y + 543}`;
}

/**
 * Calculates age on a given YYYY-MM-DD dateKey.
 */
export function calculateAgeOnDate(birthDate: string | undefined, dateKey: string): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [cy, cm, cd] = dateKey.split('-').map(Number);
  if (!by || !cy) return null;
  let age = cy - by;
  if (cm < bm || (cm === bm && cd < bd)) {
    age -= 1;
  }
  return Math.max(0, age);
}

/**
 * Returns all members whose birthday matches the MM-DD of the active dateKey (valid all 24 hours).
 */
export function getBirthdayMembersForDate(
  dateKey: string,
  members: Member[]
): BirthdayCelebrant[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return [];
  const currentYear = Number(dateKey.slice(0, 4));
  const currentMMDD = dateKey.slice(5, 10); // "MM-DD"

  const celebrants: BirthdayCelebrant[] = [];
  for (const member of members) {
    if (!member.birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(member.birthDate)) continue;
    if (member.birthDate.slice(5, 10) === currentMMDD) {
      const birthYear = Number(member.birthDate.slice(0, 4));
      const age = Math.max(1, currentYear - birthYear);
      celebrants.push({
        member,
        age,
        year: currentYear,
        cakeKey: `${member.id}-${currentYear}`,
      });
    }
  }
  return celebrants;
}
