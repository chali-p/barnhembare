import { TEAM_META } from '../data/initialData';
import { AppStateData, FaqItem, Member, PhoneStatus, TeamId } from '../types/routine';
import { resolveActiveBearFestival } from './bearFestivals';
import {
  BirthdayCelebrant,
  calculateAgeOnDate,
  formatThaiBirthDate,
} from './birthdayUtils';
import {
  CAREGIVER_SHIFTS,
  evaluateCaregiverStatuses,
  formatCountdownHHMM,
  WEEKLY_CAREGIVER_SCHEDULE,
} from './caregiverSchedule';
import { getLaundryScheduleForDate, getNextDayDateKey } from './laundrySchedule';
import {
  ActiveScheduleContext,
  BUILTIN_RULE_WINDOWS,
  EffectiveClock,
  getMemberTodayLogs,
  resolveBuiltInFineConfig,
} from './scheduleEngine';
import { formatThaiDateDisplay, parseDateKey } from './thaiHolidays';

export interface QuickQaContext {
  state: AppStateData;
  clock: EffectiveClock;
  schedule: ActiveScheduleContext;
  birthdayCelebrants: BirthdayCelebrant[];
}

export interface QuickQaReply {
  answer: string;
  sourceLabel?: string;
  matchedFaqId?: string;
}

const PHONE_STATUS_THAI: Record<PhoneStatus, string> = {
  stored: 'เก็บอยู่กับพี่เลี้ยงเรียบร้อยแล้ว',
  with_kid: 'กำลังถือใช้งานอยู่',
  charging_deposit: 'ฝากคืน/ฝากชาร์จแบตไว้กับพี่เลี้ยง',
};

const THAI_MONTH_MAP: { month: number; names: string[]; label: string }[] = [
  { month: 1, names: ['มกราคม', 'ม.ค.', 'มค'], label: 'มกราคม' },
  { month: 2, names: ['กุมภาพันธ์', 'ก.พ.', 'กพ'], label: 'กุมภาพันธ์' },
  { month: 3, names: ['มีนาคม', 'มี.ค.', 'มีค'], label: 'มีนาคม' },
  { month: 4, names: ['เมษายน', 'เม.ย.', 'เมย'], label: 'เมษายน' },
  { month: 5, names: ['พฤษภาคม', 'พ.ค.', 'พค'], label: 'พฤษภาคม' },
  { month: 6, names: ['มิถุนายน', 'มิ.ย.', 'มิย'], label: 'มิถุนายน' },
  { month: 7, names: ['กรกฎาคม', 'ก.ค.', 'กค'], label: 'กรกฎาคม' },
  { month: 8, names: ['สิงหาคม', 'ส.ค.', 'สค'], label: 'สิงหาคม' },
  { month: 9, names: ['กันยายน', 'ก.ย.', 'กย'], label: 'กันยายน' },
  { month: 10, names: ['ตุลาคม', 'ต.ค.', 'ตค'], label: 'ตุลาคม' },
  { month: 11, names: ['พฤศจิกายน', 'พ.ย.', 'พย'], label: 'พฤศจิกายน' },
  { month: 12, names: ['ธันวาคม', 'ธ.ค.', 'ธค'], label: 'ธันวาคม' },
];

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[?!.,ฯ"'()[\]{}\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function includesAny(text: string, terms: string[]): boolean {
  return terms.some((t) => text.includes(t));
}

function daysUntilNextBirthday(birthDate: string, currentDateKey: string): { days: number; nextAge: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !/^\d{4}-\d{2}-\d{2}$/.test(currentDateKey)) {
    return null;
  }
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const current = parseDateKey(currentDateKey);
  const currentYear = current.getFullYear();

  const todayNoon = new Date(currentYear, current.getMonth(), current.getDate(), 12, 0, 0);
  let target = new Date(currentYear, bm - 1, bd, 12, 0, 0);
  let targetYear = currentYear;

  if (target.getTime() < todayNoon.getTime()) {
    targetYear = currentYear + 1;
    target = new Date(targetYear, bm - 1, bd, 12, 0, 0);
  }

  const diffDays = Math.round((target.getTime() - todayNoon.getTime()) / (1000 * 60 * 60 * 24));
  return {
    days: Math.max(0, diffDays),
    nextAge: Math.max(1, targetYear - by),
  };
}

function findMentionedMembers(query: string, members: Member[]): Member[] {
  const norm = normalizeText(query);
  // Sort longest names first so partial matches don't shadow longer names
  const sorted = [...members].sort((a, b) => b.nickname.length - a.nickname.length);
  const matched: Member[] = [];

  for (const m of sorted) {
    const nick = m.nickname.toLowerCase();
    const full = m.fullName.toLowerCase();
    if (!nick) continue;

    // Avoid false positives for very short 2-char Thai nicknames when embedded in unrelated common words
    if (nick === 'ฟา') {
      // Only match "ฟา" if not part of "ฟ้า" or "ไฟฟ้า" or "สีฟ้า" or "ฟาร์ม"
      const cleaned = norm.replace(/ไฟฟ้า|สีฟ้า|ฟ้า|ฟาร์ม|โซฟา/g, ' ');
      if (cleaned.includes('ฟา') || (full && norm.includes(full))) {
        matched.push(m);
      }
      continue;
    }
    if (nick === 'ฟ้า') {
      const cleaned = norm.replace(/ไฟฟ้า|สีฟ้า/g, ' ');
      if (cleaned.includes('ฟ้า') || (full && norm.includes(full))) {
        matched.push(m);
      }
      continue;
    }

    if (norm.includes(nick) || (full && norm.includes(full))) {
      matched.push(m);
    }
  }
  return matched;
}

function matchAdminFaq(normQuery: string, faqItems: FaqItem[]): { faq: FaqItem; score: number } | null {
  if (!normQuery || faqItems.length === 0) return null;

  let best: { faq: FaqItem; score: number } | null = null;
  const compactQuery = normQuery.replace(/\s+/g, '');

  for (const faq of faqItems) {
    const normQ = normalizeText(faq.question);
    const compactQ = normQ.replace(/\s+/g, '');
    let score = 0;

    // Exact or near-exact question match (highest priority, e.g., when clicking a popular chip)
    if (compactQuery === compactQ) {
      score += 100;
    } else if (compactQuery.length >= 4 && (compactQ.includes(compactQuery) || compactQuery.includes(compactQ))) {
      score += 65;
    }

    // Keyword matches configured by Admin
    const keywords = faq.keywords ?? [];
    for (const kw of keywords) {
      const nkw = normalizeText(kw);
      if (!nkw) continue;
      if (normQuery.includes(nkw) || compactQuery.includes(nkw.replace(/\s+/g, ''))) {
        score += nkw.length >= 4 ? 26 : 16;
      }
    }

    // Word overlap with question text
    const qTokens = normQ.split(' ').filter((w) => w.length >= 2);
    let tokenHits = 0;
    for (const token of qTokens) {
      if (normQuery.includes(token)) tokenHits += 1;
    }
    if (qTokens.length > 0 && tokenHits > 0) {
      const ratio = tokenHits / qTokens.length;
      if (ratio >= 0.5) {
        score += Math.round(ratio * 40);
      }
    }

    if (score >= 30 && (!best || score > best.score)) {
      best = { faq, score };
    }
  }

  return best;
}

function getMemberFineSummary(memberId: string, state: AppStateData) {
  const lateLogs = state.logs.filter((l) => l.memberId === memberId && l.fineAmount > 0);
  const unpaidLogs = lateLogs.filter((l) => !l.finePaid);
  return {
    totalCount: lateLogs.length,
    totalMinutes: lateLogs.reduce((sum, l) => sum + l.lateMinutes, 0),
    unpaidAmount: unpaidLogs.reduce((sum, l) => sum + l.fineAmount, 0),
    totalAmount: lateLogs.reduce((sum, l) => sum + l.fineAmount, 0),
  };
}

/**
 * Natural Thai instant auto-answer engine that pulls live context from EVERY part of the app
 * while strictly protecting all 4-digit PINs and the Admin PIN.
 */
export function answerQuickQuestion(rawQuery: string, ctx: QuickQaContext): QuickQaReply {
  const { state, clock, schedule, birthdayCelebrants } = ctx;
  const trimmed = rawQuery.trim();
  const norm = normalizeText(trimmed);

  if (!norm) {
    return {
      answer:
        'อยากรู้อะไรพิมพ์ถามน้องหมีได้เลยนะ หรือแตะปุ่มคำถามยอดฮิตด้านบนก็ได้จ้า 🐻',
    };
  }

  // 1. STRICT SECURITY GUARD — Never expose any member PIN or Admin PIN
  const mentionsPin = includesAny(norm, ['รหัสผ่าน', 'รหัส pin', 'pin', 'พิน', 'รหัสแอดมิน', 'รหัสพี่เลี้ยง', 'รหัสลับ']);
  const wantsToChangePin = includesAny(norm, ['เปลี่ยน', 'ลืม', 'แก้', 'ตั้งใหม่']);
  if (mentionsPin) {
    if (wantsToChangePin && !includesAny(norm, ['แอดมิน', 'พี่เลี้ยง'])) {
      return {
        answer:
          'ถ้าน้องอยากเปลี่ยนรหัส PIN ของตัวเอง ให้กดปุ่ม "เพิ่มเติมอื่นๆ" ด้านขวาบนของกล่องประกาศ แล้วเลือกหัวข้อ "เปลี่ยนรหัส PIN เด็ก" จากนั้นเลือกชื่อตัวเองพร้อมกรอกรหัสเดิมเพื่อตั้งรหัสใหม่ได้เลยนะ ถ้าน้องลืมรหัสเดิมให้แจ้งพี่เลี้ยงช่วยดูให้นะจ๊ะ 🐻',
        sourceLabel: 'วิธีใช้งานระบบ',
      };
    }
    return {
      answer:
        'อุ๊ย เรื่องรหัส PIN ของสมาชิกและรหัสผู้ดูแลเป็นความลับส่วนตัว น้องหมีบอกไม่ได้นะจ๊ะ ถ้าอยากเปลี่ยนรหัสตัวเอง ให้กดที่ปุ่ม "เพิ่มเติมอื่นๆ" → "เปลี่ยนรหัส PIN เด็ก" หรือถ้าลืมรหัสให้ถามพี่เลี้ยงโดยตรงได้เลย 🐾',
      sourceLabel: 'ความปลอดภัยของบ้านน้องหมี',
    };
  }

  // Detect mentioned members first so member-specific live queries take precedence over generic FAQs
  const mentionedMembers = findMentionedMembers(trimmed, state.members);

  // 2. ADMIN-MANAGED FAQ CHECK (Exact match always wins; high-score match wins when no specific member status is requested)
  const faqMatch = matchAdminFaq(norm, state.faqItems);
  if (faqMatch && (faqMatch.score >= 95 || mentionedMembers.length === 0)) {
    return {
      answer: faqMatch.faq.answer,
      sourceLabel: 'คำตอบจากพี่เลี้ยง',
      matchedFaqId: faqMatch.faq.id,
    };
  }

  // 2.5 CAREGIVER LIVE ON-DUTY / SCHEDULE / NIGHT WATCH (Caregivers only — no drivers)
  const mentionedCaregiver = state.caregivers.find((c) => {
    const nick = c.nickname.toLowerCase();
    const shortNick = nick.replace(/^พี่/, '');
    return norm.includes(nick) || (shortNick.length >= 3 && norm.includes(shortNick));
  });
  const asksCaregiver =
    Boolean(mentionedCaregiver) ||
    includesAny(norm, [
      'พี่เลี้ยง',
      'ใครเข้างาน',
      'ใครทำงาน',
      'ใครอยู่เวร',
      'ใครเข้าเวร',
      'เข้างาน',
      'ออกงาน',
      'ไนท์วอช',
      'night watch',
      'ตารางเวร',
      'กะ a',
      'กะ b',
      'กะ c',
      'กะ d',
    ]);

  if (asksCaregiver) {
    const cgSummary = evaluateCaregiverStatuses(
      state.caregivers,
      state.caregiverLogs,
      clock,
      state.settings,
      state.caregiverLeaves
    );

    if (mentionedCaregiver) {
      const st = cgSummary.statuses.find((s) => s.caregiver.id === mentionedCaregiver.id);
      const offDays = WEEKLY_CAREGIVER_SCHEDULE.filter((d) =>
        d.offIds.includes(mentionedCaregiver.id)
      )
        .map((d) => d.thaiDay)
        .join(', ');
      const nightDays = WEEKLY_CAREGIVER_SCHEDULE.filter(
        (d) => d.nightWatchId === mentionedCaregiver.id
      )
        .map((d) => d.thaiDay)
        .join(', ');

      if (st?.activeLog) {
        const shiftDef = CAREGIVER_SHIFTS[st.activeLog.shiftCode];
        const outHint = st.canClockOut
          ? 'ครบ 8 ชม. แล้ว พร้อมกดออกงานได้เลย'
          : `ปุ่มออกงานจะเปิดเวลา ${st.unlockClockOutTimeLabel} น. (เหลืออีก ${formatCountdownHHMM(st.remainingMs)} ชม.)`;
        return {
          answer: `${mentionedCaregiver.nickname} กำลังเข้างานอยู่ตอนนี้เลยจ้า! (${shiftDef.label} · เข้าเวลา ${st.activeLog.clockInTime} น. · ${outHint}) · วันหยุดประจำสัปดาห์: ${offDays || 'ไม่มี'} · เวรไนท์วอช: ${nightDays}`,
          sourceLabel: 'สถานะพี่เลี้ยงปัจจุบัน',
        };
      }

      if (st?.isAutoDuty && st.authorizedShift) {
        const shiftDef = CAREGIVER_SHIFTS[st.authorizedShift];
        return {
          answer: `${mentionedCaregiver.nickname} ขึ้นเวรเข้างานอัตโนมัติวันนี้อยู่จ้า! (${shiftDef.label} · ${st.autoShiftStartLabel}–${st.autoShiftEndLabel} น.) · วันหยุดประจำสัปดาห์: ${offDays || 'ไม่มี'} · เวรไนท์วอช: ${nightDays}`,
          sourceLabel: 'สถานะขึ้นเวรอัตโนมัติ',
        };
      }

      const todayShiftText = st?.scheduledShift
        ? `วันนี้ตามตารางคือ ${CAREGIVER_SHIFTS[st.scheduledShift].label} (${CAREGIVER_SHIFTS[st.scheduledShift].timeRange})`
        : 'วันนี้เป็นวันหยุดประจำสัปดาห์';
      const nwToday = st?.isNightWatchTonight ? ' และมีเวรไนท์วอชคืนนี้ด้วย' : '';
      return {
        answer: `ตอนนี้ ${mentionedCaregiver.nickname} ยังไม่ได้กดเข้างานจ้า · ${todayShiftText}${nwToday} · วันหยุดประจำสัปดาห์: ${offDays || 'ไม่มี'} · เวรไนท์วอช: ${nightDays}`,
        sourceLabel: 'ตารางเวรพี่เลี้ยง',
      };
    }

    if (includesAny(norm, ['ไนท์วอช', 'night watch', 'กลางคืน', 'นอนเฝ้า'])) {
      const nw = cgSummary.nightWatchCaregiver;
      return {
        answer: `คืนนี้ (${clock.dayName}) พี่เลี้ยงเวรไนท์วอชคือ ${nw ? nw.nickname : '—'} จ้า 🌙 (สามารถกดดูตารางเต็มได้ที่ปุ่มพี่เลี้ยงข้างปุ่มคำสั่งเด็กได้เลยนะ)`,
        sourceLabel: 'ตารางไนท์วอชพี่เลี้ยง',
      };
    }

    const onDutyText =
      cgSummary.onDutyList.length > 0
        ? `ตอนนี้พี่เลี้ยงที่กำลังเข้างานอยู่คือ ${cgSummary.onDutyList
            .map((s) => {
              if (s.activeLog) {
                return `${s.caregiver.nickname} (${CAREGIVER_SHIFTS[s.activeLog.shiftCode].label} · เข้า ${s.activeLog.clockInTime} น.${
                  s.canClockOut ? ' · ครบ 8 ชม.แล้ว' : ` · ออกได้ ${s.unlockClockOutTimeLabel} น.`
                })`;
              }
              const shiftLabel = s.authorizedShift ? CAREGIVER_SHIFTS[s.authorizedShift].label : 'ขึ้นเวร';
              return `${s.caregiver.nickname} (${shiftLabel} · ขึ้นเวรอัตโนมัติ ${s.autoShiftStartLabel ?? '-'}–${s.autoShiftEndLabel ?? '-'} น.)`;
            })
            .join(', ')}`
        : 'ตอนนี้ยังไม่มีพี่เลี้ยงกดเข้างานจ้า';

    const scheduledTodayText = cgSummary.statuses
      .filter((s) => s.scheduledShift !== null)
      .map((s) => `${s.caregiver.nickname} ${CAREGIVER_SHIFTS[s.scheduledShift!].label}`)
      .join(' · ');

    const nwText = cgSummary.nightWatchCaregiver
      ? ` · ไนท์วอชคืนนี้: ${cgSummary.nightWatchCaregiver.nickname}`
      : '';

    return {
      answer: `${onDutyText} · ตารางเวรวันนี้ (${clock.dayName}): ${scheduledTodayText}${nwText}`,
      sourceLabel: 'สถานะและตารางพี่เลี้ยง',
    };
  }

  // 3. SPECIFIC MEMBER LIVE LOOKUP (Birthday, Phone Status, Fines, Today's Check-ins, Profile)
  if (mentionedMembers.length > 0) {
    const member = mentionedMembers[0];
    const teamLabel = TEAM_META[member.team].shortName;
    const fineCap = TEAM_META[member.team].fineCap;
    const todayLogs = getMemberTodayLogs(state.logs, member.id, clock.dateKey);
    const fineStats = getMemberFineSummary(member.id, state);
    const ageNow = calculateAgeOnDate(member.birthDate, clock.dateKey);
    const nextBday = member.birthDate ? daysUntilNextBirthday(member.birthDate, clock.dateKey) : null;

    // 3a. Member birthday / age
    if (includesAny(norm, ['วันเกิด', 'เกิดวันไหน', 'เกิดเดือน', 'เกิดวันที่', 'อายุ', 'กี่ขวบ', 'กี่ปี', 'เค้ก'])) {
      if (!member.birthDate) {
        return {
          answer: `ตอนนี้ในระบบยังไม่ได้บันทึกวันเกิดของ ${member.nickname} ไว้เลยจ้า ให้พี่เลี้ยงเพิ่มในหน้าตั้งค่าสมาชิกได้นะ`,
          sourceLabel: 'ข้อมูลสมาชิก',
        };
      }
      const thaiDate = formatThaiBirthDate(member.birthDate);
      const isToday = nextBday?.days === 0;
      const countdownText = isToday
        ? `วันนี้เป็นวันเกิดของ ${member.nickname} พอดีเลย! อายุครบ ${ageNow ?? nextBday?.nextAge} ปีแล้ว แตะเค้กบนหัวน้องหมีเพื่อแต่งเค้กได้เลยนะ 🎂`
        : nextBday
        ? `ตอนนี้${ageNow !== null ? `อายุ ${ageNow} ปี` : ''} อีก ${nextBday.days} วันก็จะอายุครบ ${nextBday.nextAge} ปีแล้วจ้า 🎂`
        : '';
      return {
        answer: `${member.nickname} (${member.fullName}) เกิดวันที่ ${thaiDate} ${countdownText}`.trim(),
        sourceLabel: 'ฐานข้อมูลวันเกิด',
      };
    }

    // 3b. Member phone status
    if (includesAny(norm, ['มือถือ', 'โทรศัพท์', 'เครื่อง', 'คืนยัง', 'เก็บยัง', 'ชาร์จ'])) {
      const extendedToday = todayLogs.some((l) => l.actionId === 'homework_extend');
      const extendText = extendedToday ? ' (วันนี้กดขอขยายเวลาไว้แล้ว คืนได้ถึง 22:45 น.)' : '';
      return {
        answer: `ตอนนี้น้อง${member.nickname} สถานะมือถือคือ "${PHONE_STATUS_THAI[member.phoneStatus]}"${extendText} นะจ๊ะ`,
        sourceLabel: 'สถานะมือถือปัจจุบัน',
      };
    }

    // 3c. Member fines / late record
    if (includesAny(norm, ['ค่าปรับ', 'สาย', 'ปรับ', 'ค้าง', 'กี่บาท', 'เงิน'])) {
      if (fineStats.totalCount === 0) {
        return {
          answer: `เยี่ยมมากเลย! ${member.nickname} ยังไม่เคยมีประวัติไปโรงเรียนสายหรือค้างค่าปรับเลยนะ (เกณฑ์ทีม${teamLabel} ปรับนาทีละ 5 บ. เพดาน ${fineCap} บ.) 🌟`,
          sourceLabel: 'ประวัติค่าปรับปัจจุบัน',
        };
      }
      const unpaidText =
        fineStats.unpaidAmount > 0
          ? `ตอนนี้มียอดค้างชำระอยู่ ${fineStats.unpaidAmount} บาท`
          : 'ชำระค่าปรับครบหมดแล้ว ไม่มีค้างจ้า';
      return {
        answer: `${member.nickname} มีประวัติไปโรงเรียนสายทั้งหมด ${fineStats.totalCount} ครั้ง (รวม ${fineStats.totalMinutes} นาที / ยอดรวม ${fineStats.totalAmount} บาท) ${unpaidText}`,
        sourceLabel: 'ประวัติค่าปรับปัจจุบัน',
      };
    }

    // 3d. Member today's check-ins
    if (includesAny(norm, ['เช็คอิน', 'กดปุ่ม', 'ทำอะไร', 'ประวัติ', 'วันนี้', 'ไปโรงเรียน', 'กลับบ้าน', 'ตรวจชุด'])) {
      if (todayLogs.length === 0) {
        return {
          answer: `วันนี้ (${clock.thaiDateDisplay}) น้อง${member.nickname} ยังไม่ได้กดเช็คอินกิจกรรมไหนเลยนะ แตะท้องน้องหมีเพื่อเช็คอินได้เลย`,
          sourceLabel: 'บันทึกวันนี้',
        };
      }
      const list = todayLogs
        .slice(0, 6)
        .map((l) => `${l.actionLabel} (${l.timeString} น.)`)
        .join(' · ');
      return {
        answer: `วันนี้ ${member.nickname} เช็คอินไปแล้ว ${todayLogs.length} รายการจ้า: ${list}`,
        sourceLabel: 'บันทึกวันนี้',
      };
    }

    // 3e. Member laundry schedule
    if (includesAny(norm, ['ซักผ้า', 'คิวซัก', 'ตารางซัก', 'เครื่องซักผ้า'])) {
      const todayLaundry = getLaundryScheduleForDate(clock.dateKey, state.members);
      const isTodayForMember =
        todayLaundry.type === 'all' ||
        (todayLaundry.type === 'male' && member.gender === 'ชาย') ||
        (todayLaundry.type === 'female' && member.gender === 'หญิง');
      const genderRule =
        member.gender === 'ชาย'
          ? 'วันคู่ (2, 4, 6, ... , 30)'
          : 'วันคี่ (1, 3, 5, ... , 29)';
      return {
        answer: `${member.nickname} เป็นผู้${member.gender} คิวซักผ้าคือ${genderRule} และวันที่ 31 ซักรวมชาย-หญิงจ้า · สำหรับวันนี้ (${clock.thaiDateDisplay}) ${
          isTodayForMember ? `เป็นคิวของ ${member.nickname} ซักผ้าได้เลยนะ 🧺` : `ยังไม่ใช่คิวของ ${member.nickname} นะ (วันนี้เป็น${todayLaundry.fullTitle})`
        }`,
        sourceLabel: 'ตารางซักผ้า',
      };
    }

    // 3f. Member penalty status
    if (includesAny(norm, ['โทษ', 'ฟรีเดย์', 'free day', 'งด'])) {
      return {
        answer: member.noFreeDayPenalty
          ? `ตอนนี้ ${member.nickname} มีสถานะติดโทษ "งด Free Day วันเสาร์" อยู่นะจ๊ะ ต้องทำตามกติกาคืนมือถือตามเวลาด้วยนะ`
          : `${member.nickname} ไม่ได้ติดโทษงด Free Day จ้า วันเสาร์พักผ่อนได้ตามปกติเลย`,
        sourceLabel: 'สถานะสมาชิก',
      };
    }

    // 3f. General friendly member card summary
    const bdayShort = member.birthDate ? `เกิด ${formatThaiBirthDate(member.birthDate)}` : '';
    const agePart = ageNow !== null ? ` (อายุ ${ageNow} ปี)` : '';
    const penaltyPart = member.noFreeDayPenalty ? ' · ติดโทษงด Free Day วันเสาร์' : '';
    const finePart = fineStats.unpaidAmount > 0 ? ` · ค้างค่าปรับ ${fineStats.unpaidAmount} บ.` : '';
    return {
      answer: `น้อง${member.nickname} (${member.fullName}) อยู่ทีม${teamLabel}${bdayShort ? ` · ${bdayShort}${agePart}` : ''} · มือถือ: ${PHONE_STATUS_THAI[member.phoneStatus]} · วันนี้เช็คอินแล้ว ${todayLogs.length} ครั้ง${finePart}${penaltyPart} จ้า 🐻`,
      sourceLabel: 'ข้อมูลสมาชิกปัจจุบัน',
    };
  }

  // 4. LAUNDRY SCHEDULE (House-wide live calculation)
  if (includesAny(norm, ['ซักผ้า', 'ตารางซัก', 'คิวซัก', 'วันคู่', 'วันคี่', 'เครื่องซักผ้า', 'วันที่ 31'])) {
    const todayLaundry = getLaundryScheduleForDate(clock.dateKey, state.members);
    const tomorrowKey = getNextDayDateKey(clock.dateKey);
    const tomorrowLaundry = getLaundryScheduleForDate(tomorrowKey, state.members);
    const tomorrowLabel = formatThaiDateDisplay(parseDateKey(tomorrowKey));
    const names = todayLaundry.eligibleMembers.map((m) => m.nickname).join(', ');
    return {
      answer: `วันนี้ (${clock.thaiDateDisplay}) เป็น "${todayLaundry.fullTitle}" (${todayLaundry.eligibleMembers.length} คน: ${names}) 🧺 · พรุ่งนี้ (${tomorrowLabel}) คือ "${tomorrowLaundry.fullTitle}" · กติกาบ้านน้องหมี: วันคู่ = ผู้ชาย, วันคี่ = ผู้หญิง และวันที่ 31 = ซักรวมชาย-หญิงจ้า`,
      sourceLabel: 'ตารางซักผ้าปัจจุบัน',
    };
  }

  // 5. HOUSE-WIDE BIRTHDAYS (Today, specific month, nearest upcoming)
  if (includesAny(norm, ['วันเกิด', 'เค้ก', 'ใครเกิด', 'เกิดเดือน', 'เกิดวันไหน', 'อายุ'])) {
    // Check if asking about a specific Thai month
    const matchedMonth = THAI_MONTH_MAP.find((entry) => includesAny(norm, entry.names));
    if (matchedMonth) {
      const inMonth = state.members
        .filter((m) => m.birthDate && Number(m.birthDate.slice(5, 7)) === matchedMonth.month)
        .sort((a, b) => Number(a.birthDate!.slice(8, 10)) - Number(b.birthDate!.slice(8, 10)));

      if (inMonth.length === 0) {
        return {
          answer: `ในเดือน${matchedMonth.label} ไม่มีสมาชิกคนไหนเกิดเลยจ้า`,
          sourceLabel: 'ฐานข้อมูลวันเกิด',
        };
      }
      const names = inMonth
        .map((m) => `${m.nickname} (${formatThaiBirthDate(m.birthDate)})`)
        .join(', ');
      return {
        answer: `สมาชิกที่เกิดเดือน${matchedMonth.label} มี ${inMonth.length} คนจ้า: ${names} 🎂`,
        sourceLabel: 'ฐานข้อมูลวันเกิด',
      };
    }

    // Birthday today?
    const todayBdayText =
      birthdayCelebrants.length > 0
        ? `วันนี้มีวันเกิดของ ${birthdayCelebrants
            .map((c) => `${c.member.nickname} (ครบ ${c.age} ปี)`)
            .join(' และ ')} จ้า! เจ้าของวันเกิดแตะที่เค้กบนหัวน้องหมีเพื่อตกแต่งเค้กของตัวเองได้เลย 🎂`
        : 'วันนี้ยังไม่มีใครเกิดนะจ๊ะ';

    // Find nearest upcoming birthday(s)
    const upcoming = state.members
      .filter((m) => Boolean(m.birthDate))
      .map((m) => {
        const info = daysUntilNextBirthday(m.birthDate!, clock.dateKey);
        return info ? { member: m, ...info } : null;
      })
      .filter((x): x is { member: Member; days: number; nextAge: number } => x !== null && x.days > 0)
      .sort((a, b) => a.days - b.days);

    if (includesAny(norm, ['ใกล้', 'ถัดไป', 'คนต่อไป', 'หน้า'])) {
      if (upcoming.length === 0) {
        return { answer: todayBdayText, sourceLabel: 'ฐานข้อมูลวันเกิด' };
      }
      const top3 = upcoming
        .slice(0, 3)
        .map(
          (u) =>
            `${u.member.nickname} (${formatThaiBirthDate(u.member.birthDate)} · อีก ${u.days} วัน ครบ ${u.nextAge} ปี)`
        )
        .join(' / ');
      return {
        answer: `${
          birthdayCelebrants.length > 0 ? `${todayBdayText} ส่วน` : ''
        }วันเกิดที่ใกล้จะถึงที่สุดคือ ${top3} จ้า 🎂`,
        sourceLabel: 'ฐานข้อมูลวันเกิด',
      };
    }

    const nearest = upcoming[0];
    const nextHint = nearest
      ? ` และวันเกิดที่ใกล้ที่สุดถัดไปคือ ${nearest.member.nickname} วันที่ ${formatThaiBirthDate(
          nearest.member.birthDate
        )} (อีก ${nearest.days} วัน) จ้า`
      : '';

    return {
      answer: `${todayBdayText}${nextHint}`,
      sourceLabel: 'ฐานข้อมูลวันเกิด',
    };
  }

  // 5. CURRENT TIME, DATE, FESTIVAL COSTUME & HOLIDAY / SCHEDULE MODE
  if (
    includesAny(norm, [
      'กี่โมง',
      'เวลาเท่าไร',
      'เวลาเท่าไหร่',
      'วันอะไร',
      'วันที่เท่า',
      'เทศกาล',
      'แต่งตัว',
      'หมวก',
      'วันหยุด',
      'หยุดยาว',
      'นักขัตฤกษ์',
      'ฟรีเดย์',
      'free day',
      'ปิดเทอม',
    ])
  ) {
    const festival = resolveActiveBearFestival(
      clock.dateKey,
      state.settings.festivalThemeOverride
    ).theme;
    const festPart =
      festival.id !== 'normal'
        ? ` วันนี้น้องหมีแต่งตัวชุด${festival.name}ด้วยนะ (${festival.emoji} ${festival.greeting})`
        : '';

    const customHolText =
      state.settings.customHolidays.length > 0 && includesAny(norm, ['ปิดเทอม', 'วันหยุด', 'หยุดยาว'])
        ? ` · วันหยุดพิเศษที่พี่เลี้ยงเพิ่มไว้: ${state.settings.customHolidays
            .map((h) => `${h.name} (${h.startDate}–${h.endDate})`)
            .join(', ')}`
        : '';

    return {
      answer: `ตอนนี้คือ ${clock.dayName} ${clock.thaiDateDisplay} เวลา ${clock.timeString} น. · สถานะวันนี้คือ "${schedule.title}" — ${schedule.ruleBanner}${festPart}${customHolText}`,
      sourceLabel: 'ตารางและเวลาปัจจุบัน',
    };
  }

  // 6. ACTIVE ACTION BUTTONS RIGHT NOW & CUSTOM ACTIONS
  if (
    includesAny(norm, [
      'ปุ่มอะไร',
      'กดอะไร',
      'ทำอะไรได้บ้าง',
      'กิจกรรม',
      'ตาราง',
      'เช็คอินอะไร',
      'เปิดอยู่',
      'ตอนนี้ทำอะไร',
    ])
  ) {
    const activeNames = schedule.activeActions.map((a) => `${a.shortLabel} (${a.timeWindowLabel})`);
    const alwaysNames = schedule.alwaysAvailableActions.map((a) => a.shortLabel);

    const activeSummary =
      activeNames.length > 0
        ? `ตอนนี้ (${clock.timeString} น.) มีปุ่มที่เปิดให้กดคือ: ${activeNames.join(' · ')}`
        : `ตอนนี้ (${clock.timeString} น.) ยังไม่มีปุ่มตามช่วงเวลาเปิดอยู่จ้า`;

    const customNote =
      state.customActions.length > 0
        ? ` (มีปุ่มเพิ่มเติมจากพี่เลี้ยงทั้งหมด ${state.customActions.length} ปุ่ม)`
        : '';

    const alwaysNote =
      alwaysNames.length > 0 ? ` และมีปุ่มกดได้ตลอดคือ "${alwaysNames.join(', ')}"` : '';

    return {
      answer: `${activeSummary}${alwaysNote}${customNote} · ${schedule.upcomingHint} แตะที่ท้องน้องหมีเพื่อเปิดปุ่มกดได้เลยนะ!`,
      sourceLabel: 'ปุ่มคำสั่งปัจจุบัน',
    };
  }

  // 7. PHONE STATUS OVERVIEW & PHONE / BEDROOM / EXTEND RULES
  if (
    includesAny(norm, [
      'มือถือ',
      'โทรศัพท์',
      'ห้องนอน',
      'ห้องน้ำ',
      'ตากผ้า',
      'ขยายเวลา',
      'การบ้าน',
      'ฝากชาร์จ',
      'ชาร์จแบต',
      'กี่เครื่อง',
      'ใครถือ',
    ])
  ) {
    const withKid = state.members.filter((m) => m.phoneStatus === 'with_kid');
    const charging = state.members.filter((m) => m.phoneStatus === 'charging_deposit');

    if (includesAny(norm, ['ใครถือ', 'กี่เครื่อง', 'อยู่กับใคร', 'ตอนนี้', 'สถานะ'])) {
      const withKidText =
        withKid.length > 0
          ? `ตอนนี้มีน้องถือมือถืออยู่ ${withKid.length} คน คือ ${withKid.map((m) => m.nickname).join(', ')}`
          : 'ตอนนี้ไม่มีน้องคนไหนถือมือถืออยู่เลย ทุกคนเก็บไว้กับพี่เลี้ยงเรียบร้อยแล้วจ้า';
      const chargingText =
        charging.length > 0
          ? ` และฝากชาร์จอยู่ ${charging.length} คน (${charging.map((m) => m.nickname).join(', ')})`
          : '';
      return {
        answer: `${withKidText}${chargingText} (เก็บไว้กับพี่เลี้ยง ${
          state.members.length - withKid.length - charging.length
        } เครื่อง)`,
        sourceLabel: 'สถานะมือถือปัจจุบัน',
      };
    }

    if (includesAny(norm, ['ขยายเวลา', 'การบ้าน', '22:45', '20:45'])) {
      return {
        answer:
          'ทุกวัน (ยกเว้นวันเสาร์ Free Day) น้องสามารถลงทะเบียนขอขยายเวลาทำการบ้านได้ไม่เกินช่วง 20:30–20:45 น. และส่งคืนมือถือไม่เกินเวลา 22:45 น. จ้า',
        sourceLabel: 'กติกามือถือ',
      };
    }

    if (includesAny(norm, ['ห้องนอน', 'ห้องน้ำ', 'ตากผ้า', 'วางไว้ไหน'])) {
      return {
        answer:
          'กติกาสำคัญเลยนะ: ห้ามนำมือถือเข้าห้องนอนเด็ดขาด! เวลาไปเข้าห้องน้ำหรือไปตากผ้า ให้วางมือถือไว้ที่ "จุดทำการบ้าน" เท่านั้นจ้า',
        sourceLabel: 'กติกามือถือ',
      };
    }

    return {
      answer: `กติกาค่ำทุกวัน (ยกเว้นวันฟรีเดย์): ลงทะเบียนขอขยายเวลาทำการบ้านได้ไม่เกิน 20:30–20:45 น. คืนมือถือไม่เกิน 22:45 น. และห้ามนำเข้าห้องนอนเด็ดขาด! ตอนนี้มีน้องถือมือถืออยู่ ${withKid.length} คน${
        withKid.length > 0 ? ` (${withKid.map((m) => m.nickname).join(', ')})` : ''
      } จ้า`,
      sourceLabel: 'กติกา & สถานะมือถือ',
    };
  }

  // 8. SCHOOL DEPARTURE TIMES & LATE FINES OVERVIEW
  if (includesAny(norm, ['ไปโรงเรียน', 'ไปสาย', 'ค่าปรับ', 'ปรับกี่บาท', 'เด็กเล็ก', 'เด็กโต', 'กินข้าวเช้า', 'กลับบ้าน'])) {
    const unpaidByMember = state.members
      .map((m) => ({
        nickname: m.nickname,
        unpaid: getMemberFineSummary(m.id, state).unpaidAmount,
      }))
      .filter((x) => x.unpaid > 0);

    const fineOverview =
      unpaidByMember.length > 0
        ? ` ตอนนี้มียอดค่าปรับค้างชำระอยู่ ${unpaidByMember.length} คน: ${unpaidByMember
            .map((x) => `${x.nickname} (${x.unpaid} บ.)`)
            .join(', ')}`
        : ' ตอนนี้ยังไม่มีใครค้างค่าปรับเลยนะ เก่งมากทุกคน!';

    const juniorFine = resolveBuiltInFineConfig(
      'go_school_junior',
      state.permissions['go_school_junior']
    );
    const seniorFine = resolveBuiltInFineConfig(
      'go_school_senior',
      state.permissions['go_school_senior']
    );
    const breakfastRule =
      state.permissions['breakfast']?.customTimeWindowLabel ||
      BUILTIN_RULE_WINDOWS.breakfast?.ruleLabel ||
      '06:30 – 06:40 น.';
    const juniorRule =
      state.permissions['go_school_junior']?.customTimeWindowLabel ||
      BUILTIN_RULE_WINDOWS.go_school_junior?.ruleLabel ||
      '06:45 – 07:01 น.';
    const seniorRule =
      state.permissions['go_school_senior']?.customTimeWindowLabel ||
      BUILTIN_RULE_WINDOWS.go_school_senior?.ruleLabel ||
      '07:10 – 07:21 น.';

    const formatSchoolRule = (fine: ReturnType<typeof resolveBuiltInFineConfig>) => {
      if (!fine.enabled || fine.penaltyType === 'none') return 'ไม่ปรับสาย';
      if (fine.penaltyType === 'free_day') {
        return `เริ่มหักวันฟรีเดย์ตั้งแต่ ${fine.startTime} น. (ไม่หักเงิน)`;
      }
      return `เริ่มปรับตั้งแต่ ${fine.startTime} น. (${fine.perMinute} บ./นาที สูงสุด ${fine.cap || 'ไม่จำกัด'} บ.)`;
    };

    if (includesAny(norm, ['ค่าปรับ', 'ค้าง', 'ใครสาย', 'ปรับ'])) {
      return {
        answer: `กติกาไปโรงเรียนสาย: เด็กเล็ก ${formatSchoolRule(juniorFine)} และเด็กโต/พี่ใหญ่ ${formatSchoolRule(seniorFine)} จ้า ·${fineOverview}`,
        sourceLabel: 'กติกาและยอดค่าปรับ',
      };
    }

    return {
      answer: `ตารางวันไปโรงเรียน: เด็กเล็กกินข้าวเช้า (${breakfastRule}) · เด็กเล็กไปโรงเรียน (${juniorRule} · ${formatSchoolRule(juniorFine)}) · เด็กโตไปโรงเรียน (${seniorRule} · ${formatSchoolRule(seniorFine)}) · กลับบ้าน + เก็บมือถือ (15:00 – 18:30 น.) จ้า`,
      sourceLabel: 'ตารางไปโรงเรียน',
    };
  }

  // 9. CARTOON & UNIFORM CHECK
  if (includesAny(norm, ['การ์ตูน', 'ตรวจชุด', 'รีดผ้า', 'อาบน้ำ'])) {
    return {
      answer:
        'ตรวจชุด + ขอรับมือถือ (จ.–พฤ.) เวลา 18:30–21:00 น. · ลงทะเบียนดูการ์ตูน 19:45–20:00 น. · ขอรับมือถือ (วันศุกร์) 18:15–20:00 น. · เตรียมชุด + ขอรับมือถือ (วันหยุดสุดสัปดาห์) 18:15–21:00 น. จ้า',
      sourceLabel: 'ตารางช่วงเย็น',
    };
  }

  // 10. PENALTIES LIST
  if (includesAny(norm, ['ติดโทษ', 'ลงโทษ', 'โดนโทษ', 'งดฟรีเดย์', 'งด free day'])) {
    const penalized = state.members.filter((m) => m.noFreeDayPenalty);
    if (penalized.length === 0) {
      return {
        answer: 'ตอนนี้ยังไม่มีสมาชิกคนไหนติดโทษงด Free Day วันเสาร์เลยจ้า เด็กๆ น่ารักกันทุกคนเลย 🌟',
        sourceLabel: 'สถานะบทลงโทษ',
      };
    }
    return {
      answer: `ตอนนี้มีสมาชิกที่ติดโทษ "งด Free Day วันเสาร์" อยู่ ${penalized.length} คน คือ ${penalized
        .map((m) => m.nickname)
        .join(', ')} ต้องคืนมือถือตามเวลาในวันเสาร์นะจ๊ะ`,
      sourceLabel: 'สถานะบทลงโทษ',
    };
  }

  // 11. MEMBERS & TEAMS LIST
  if (includesAny(norm, ['สมาชิก', 'กี่คน', 'มีใครบ้าง', 'รายชื่อ', 'พี่ใหญ่', 'พี่โต', 'น้องเล็ก', 'ทีม'])) {
    const byTeam = (team: TeamId) =>
      state.members
        .filter((m) => m.team === team)
        .map((m) => m.nickname)
        .join(', ');

    if (norm.includes('พี่ใหญ่')) {
      return {
        answer: `ทีมพี่ใหญ่มี ${state.members.filter((m) => m.team === 'elder').length} คน คือ ${byTeam('elder')} จ้า`,
        sourceLabel: 'รายชื่อสมาชิก',
      };
    }
    if (norm.includes('พี่โต')) {
      return {
        answer: `ทีมพี่โตมี ${state.members.filter((m) => m.team === 'senior').length} คน คือ ${byTeam('senior')} จ้า`,
        sourceLabel: 'รายชื่อสมาชิก',
      };
    }
    if (norm.includes('น้องเล็ก')) {
      return {
        answer: `ทีมน้องเล็กมี ${state.members.filter((m) => m.team === 'junior').length} คน คือ ${byTeam('junior')} จ้า`,
        sourceLabel: 'รายชื่อสมาชิก',
      };
    }

    return {
      answer: `บ้านน้องหมีมีสมาชิกทั้งหมด ${state.members.length} คน แบ่งเป็น 3 ทีมจ้า — พี่ใหญ่: ${byTeam(
        'elder'
      )} · พี่โต: ${byTeam('senior')} · น้องเล็ก: ${byTeam('junior')}`,
      sourceLabel: 'รายชื่อสมาชิก',
    };
  }

  // 12. TODAY'S CHECK-IN SUMMARY
  if (includesAny(norm, ['วันนี้ใครเช็คอิน', 'สรุปวันนี้', 'บันทึกวันนี้', 'เช็คอินแล้วกี่คน', 'ใครกดแล้ว'])) {
    const todayLogs = state.logs.filter((l) => l.dateKey === clock.dateKey);
    if (todayLogs.length === 0) {
      return {
        answer: `วันนี้ (${clock.thaiDateDisplay}) ยังไม่มีใครกดเช็คอินเลยจ้า แตะท้องน้องหมีเพื่อเริ่มเช็คอินกันได้เลย!`,
        sourceLabel: 'สรุปวันนี้',
      };
    }
    const uniqueKids = Array.from(new Set(todayLogs.map((l) => l.memberNickname)));
    return {
      answer: `วันนี้ (${clock.thaiDateDisplay}) มีการเช็คอินไปแล้วทั้งหมด ${todayLogs.length} รายการ จากน้องๆ ${uniqueKids.length} คน (${uniqueKids.join(
        ', '
      )}) จ้า`,
      sourceLabel: 'สรุปวันนี้',
    };
  }

  // 13. HOW TO USE BEAR TOUCH ZONES (Safe kid-facing controls only)
  if (includesAny(norm, ['ใช้งานยังไง', 'กดตรงไหน', 'แตะตรงไหน', 'วิธีใช้', 'ทำยังไง'])) {
    return {
      answer:
        'วิธีใช้งานน้องหมีง่ายมากเลยจ้า: แตะที่ "ท้องน้องหมี" เพื่อเปิดประกาศและปุ่มคำสั่งเช็คอิน · กดปุ่ม "เพิ่มเติมอื่นๆ" เพื่อแจ้งเจ็บป่วย ของหาย ใบเสร็จ อัปเดตไซส์/น้ำหนักส่วนสูง หรือเปลี่ยนรหัส PIN ของตัวเอง · แตะที่ "อุ้งเท้าขวา" เพื่อมาคุยถามไวตอบไวกับน้องหมี · และในวันเกิดของน้อง แตะ "เค้กบนหัวน้องหมี" เพื่อตกแต่งเค้กของตัวเองได้ตลอด 24 ชั่วโมงเลยนะ 🐻',
      sourceLabel: 'วิธีใช้งานบ้านน้องหมี',
    };
  }

  // 14. Secondary Admin FAQ check if something matched moderately
  if (faqMatch) {
    return {
      answer: faqMatch.faq.answer,
      sourceLabel: 'คำตอบจากพี่เลี้ยง',
      matchedFaqId: faqMatch.faq.id,
    };
  }

  // 15. WARM GREETINGS / THANKS
  if (includesAny(norm, ['สวัสดี', 'หวัดดี', 'ดีจ้า', 'ดีครับ', 'ดีค่ะ', 'ฮัลโหล', 'hello', 'hi'])) {
    const bdayNote =
      birthdayCelebrants.length > 0
        ? ` วันนี้สุขสันต์วันเกิด ${birthdayCelebrants.map((c) => c.member.nickname).join(' และ ')} ด้วยนะ 🎂`
        : '';
    return {
      answer: `สวัสดีจ้า! น้องหมีพร้อมตอบคำถามทุกเรื่องในบ้านแล้วนะ${bdayNote} อยากถามเรื่องเวลา ปุ่มเช็คอิน วันเกิด ค่าปรับ หรือสถานะมือถือของใคร พิมพ์ถามมาได้เลย 🐻`,
    };
  }

  if (includesAny(norm, ['ขอบคุณ', 'ขอบใจ', 'เก่งมาก', 'น่ารัก', 'รักน้องหมี'])) {
    return {
      answer: 'ยินดีเสมอเลยจ้า! มีอะไรสงสัยแวะมาแตะอุ้งเท้าขวาถามน้องหมีได้ตลอด 24 ชั่วโมงเลยนะ 🐻💖',
    };
  }

  // 16. FRIENDLY NATURAL FALLBACK
  return {
    answer:
      'อืมม น้องหมียังไม่แน่ใจคำถามนี้ ลองถามแบบสั้นๆ เช่น "ตอนนี้มีปุ่มอะไรให้กดบ้าง", "วันเกิดใครใกล้ที่สุด", "เสือเกิดวันไหน", "ตอนนี้ใครถือมือถืออยู่บ้าง", หรือ "ไปโรงเรียนสายปรับกี่บาท" หรือแตะคำถามยอดฮิตด้านบนได้เลยนะจ๊ะ 🐻',
  };
}
