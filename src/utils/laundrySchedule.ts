import { Member } from '../types/routine';
import { formatDateKey, parseDateKey } from './thaiHolidays';

export type LaundryDutyType = 'male' | 'female' | 'all';

export interface LaundryScheduleInfo {
  dayOfMonth: number;
  type: LaundryDutyType;
  badgeText: string;
  fullTitle: string;
  ruleSummary: string;
  eligibleMembers: Member[];
}

/**
 * Calculates the house laundry schedule for any YYYY-MM-DD dateKey:
 * - Day 31: Combined (Boys & Girls together)
 * - Even day (2, 4, ..., 30): Boys (ชาย)
 * - Odd day (1, 3, ..., 29): Girls (หญิง)
 */
export function getLaundryScheduleForDate(
  dateKey: string,
  members: Member[]
): LaundryScheduleInfo {
  const date = parseDateKey(dateKey);
  const dayOfMonth = date.getDate();

  if (dayOfMonth === 31) {
    return {
      dayOfMonth,
      type: 'all',
      badgeText: 'ซักผ้าวันนี้: รวมชาย-หญิง (วันที่ 31)',
      fullTitle: 'วันที่ 31 · ซักผ้ารวม ชาย-หญิง',
      ruleSummary: 'วันที่ 31 ของเดือน ซักรวมกันทั้งผู้ชายและผู้หญิง',
      eligibleMembers: members,
    };
  }

  if (dayOfMonth % 2 === 0) {
    return {
      dayOfMonth,
      type: 'male',
      badgeText: 'ซักผ้าวันนี้: ผู้ชาย (วันคู่)',
      fullTitle: `วันที่ ${dayOfMonth} (วันคู่) · คิวผู้ชายซักผ้า`,
      ruleSummary: 'วันคู่ (2, 4, 6, ... , 30) เป็นคิวผู้ชายซักผ้า',
      eligibleMembers: members.filter((m) => m.gender === 'ชาย'),
    };
  }

  return {
    dayOfMonth,
    type: 'female',
    badgeText: 'ซักผ้าวันนี้: ผู้หญิง (วันคี่)',
    fullTitle: `วันที่ ${dayOfMonth} (วันคี่) · คิวผู้หญิงซักผ้า`,
    ruleSummary: 'วันคี่ (1, 3, 5, ... , 29) เป็นคิวผู้หญิงซักผ้า',
    eligibleMembers: members.filter((m) => m.gender === 'หญิง'),
  };
}

export function getNextDayDateKey(dateKey: string): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + 1);
  return formatDateKey(date);
}
