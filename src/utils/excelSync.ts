import * as XLSX from 'xlsx';
import { ACTION_CATALOG, TEAM_META } from '../data/initialData';
import {
  ActionPermission,
  AppSettings,
  AppStateData,
  BuiltInActionId,
  CaregiverShiftCode,
  CaregiverShiftLog,
  CheckInLog,
  CustomAction,
  CustomActionScheduleType,
  CustomHoliday,
  DayMode,
  FaqItem,
  Gender,
  HolidaySubMode,
  Member,
  PhoneStatus,
  TeamId,
} from '../types/routine';

const SHEET_MEMBERS = 'สมาชิกและPIN';
const SHEET_LOGS = 'ประวัติเช็คอิน';
const SHEET_FINES = 'สรุปค่าปรับ';
const SHEET_CUSTOM_ACTIONS = 'ปุ่มคำสั่งเพิ่มเติม';
const SHEET_PERMISSIONS = 'สิทธิ์ปุ่มคำสั่ง';
const SHEET_HOLIDAYS = 'วันหยุดพิเศษ';
const SHEET_SETTINGS = 'ตั้งค่าระบบ';
const SHEET_FAQ = 'คำถามยอดฮิต';
const SHEET_CAREGIVER_LOGS = 'เข้า-ออกงานพี่เลี้ยง';

const PHONE_STATUS_THAI: Record<PhoneStatus, string> = {
  stored: 'เก็บมือถือแล้ว',
  with_kid: 'กำลังใช้มือถือ',
  charging_deposit: 'ฝากคืน / ชาร์จแบต',
};

function parseTeamId(raw: unknown): TeamId {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'elder' || s.includes('พี่ใหญ่')) return 'elder';
  if (s === 'senior' || s.includes('พี่โต')) return 'senior';
  return 'junior';
}

function parseGender(raw: unknown): Gender {
  const s = String(raw ?? '').trim();
  return s === 'ชาย' || s.toLowerCase() === 'male' ? 'ชาย' : 'หญิง';
}

function parsePhoneStatus(raw: unknown): PhoneStatus {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'with_kid' || s.includes('กำลังใช้')) return 'with_kid';
  if (s === 'charging_deposit' || s.includes('ฝาก') || s.includes('ชาร์จ')) return 'charging_deposit';
  return 'stored';
}

function parseBool(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  const s = String(raw ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'ใช่' || s === 'yes' || s === 'ชำระแล้ว';
}

function parsePin4(raw: unknown, fallbackIndex: number): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length >= 4) return digits.slice(-4);
  if (digits.length > 0) return digits.padStart(4, '0');
  return String(fallbackIndex + 1).padStart(4, '0');
}

function parseScheduleType(raw: unknown): CustomActionScheduleType {
  const s = String(raw ?? '').trim();
  if (s === 'everyday' || s === 'school_weekdays' || s === 'weekends_holidays' || s === 'always') {
    return s;
  }
  return 'always';
}

function autoFitCols(rows: Record<string, unknown>[], minWidth = 12, maxWidth = 42): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = String(row[key] ?? '');
      if (val.length > maxLen) maxLen = val.length;
    }
    return { wch: Math.min(maxWidth, Math.max(minWidth, maxLen + 4)) };
  });
}

function appendJsonSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  rows: Record<string, unknown>[],
  headers: string[],
  textColumnIndices: number[] = []
) {
  const ws =
    rows.length > 0
      ? XLSX.utils.json_to_sheet(rows, { header: headers })
      : XLSX.utils.aoa_to_sheet([headers]);

  // Force text cell type on PIN / date columns so Excel preserves leading zeros
  if (rows.length > 0 && textColumnIndices.length > 0) {
    for (let r = 1; r <= rows.length; r++) {
      for (const c of textColumnIndices) {
        const addr = XLSX.utils.encode_cell({ r, c });
        const cell = ws[addr];
        if (cell) {
          cell.t = 's';
          cell.v = String(cell.v ?? '');
          cell.z = '@';
        }
      }
    }
  }

  ws['!cols'] =
    rows.length > 0
      ? autoFitCols(rows)
      : headers.map((h) => ({ wch: Math.max(14, h.length + 4) }));

  XLSX.utils.book_append_sheet(wb, ws, sheetName);
}

/**
 * Exports all app tables (members, check-in logs, fine summary, custom actions,
 * permissions, custom holidays, and settings) into a multi-sheet .xlsx file.
 */
export function exportAppStateToExcel(state: AppStateData, fileDateKey: string): string {
  const wb = XLSX.utils.book_new();

  // 1. Members & PINs
  const memberHeaders = [
    'รหัสสมาชิก',
    'ชื่อเล่น',
    'ชื่อ-นามสกุล',
    'เพศ',
    'ทีม',
    'วันเกิด',
    'รหัส PIN',
    'สถานะมือถือ',
    'งด Free Day วันเสาร์',
    'หมายเหตุบทลงโทษ',
  ];
  const memberRows = state.members.map((m) => ({
    'รหัสสมาชิก': m.id,
    'ชื่อเล่น': m.nickname,
    'ชื่อ-นามสกุล': m.fullName,
    'เพศ': m.gender,
    'ทีม': TEAM_META[m.team].shortName,
    'วันเกิด': m.birthDate ?? '',
    'รหัส PIN': m.pin,
    'สถานะมือถือ': PHONE_STATUS_THAI[m.phoneStatus],
    'งด Free Day วันเสาร์': m.noFreeDayPenalty ? 'ใช่' : 'ไม่ใช่',
    'หมายเหตุบทลงโทษ': m.penaltyNote ?? '',
  }));
  appendJsonSheet(wb, SHEET_MEMBERS, memberRows, memberHeaders, [0, 5, 6]);

  // 2. Check-In Logs
  const logHeaders = [
    'รหัสรายการ',
    'วันที่',
    'เวลา',
    'รหัสสมาชิก',
    'ชื่อเล่น',
    'ทีม',
    'รหัสปุ่มคำสั่ง',
    'ชื่อปุ่มคำสั่ง',
    'สาย (นาที)',
    'ค่าปรับ (บาท)',
    'ชำระค่าปรับแล้ว',
    'พี่เลี้ยงช่วยกด',
    'หมายเหตุ',
    'เวลาบันทึก (ISO)',
  ];
  const logRows = state.logs.map((l) => ({
    'รหัสรายการ': l.id,
    'วันที่': l.dateKey,
    'เวลา': l.timeString,
    'รหัสสมาชิก': l.memberId,
    'ชื่อเล่น': l.memberNickname,
    'ทีม': TEAM_META[l.memberTeam].shortName,
    'รหัสปุ่มคำสั่ง': l.actionId,
    'ชื่อปุ่มคำสั่ง': l.actionLabel,
    'สาย (นาที)': l.lateMinutes,
    'ค่าปรับ (บาท)': l.fineAmount,
    'ชำระค่าปรับแล้ว': l.finePaid ? 'ใช่' : 'ไม่ใช่',
    'พี่เลี้ยงช่วยกด': l.verifiedByAdmin ? 'ใช่' : 'ไม่ใช่',
    'หมายเหตุ': l.note ?? '',
    'เวลาบันทึก (ISO)': l.timestamp,
  }));
  appendJsonSheet(wb, SHEET_LOGS, logRows, logHeaders, [0, 1, 2, 3, 6]);

  // 3. Fine Summary (Read-friendly report sheet)
  const fineHeaders = [
    'ชื่อเล่น',
    'ชื่อ-นามสกุล',
    'ทีม',
    'จำนวนครั้งที่สาย',
    'รวมนาทีที่สาย',
    'ค่าปรับค้างชำระ (บาท)',
    'ค่าปรับสะสมทั้งหมด (บาท)',
  ];
  const fineRows = state.members.map((m) => {
    const lateLogs = state.logs.filter((l) => l.memberId === m.id && l.fineAmount > 0);
    const unpaid = lateLogs.filter((l) => !l.finePaid).reduce((sum, l) => sum + l.fineAmount, 0);
    const total = lateLogs.reduce((sum, l) => sum + l.fineAmount, 0);
    const mins = lateLogs.reduce((sum, l) => sum + l.lateMinutes, 0);
    return {
      'ชื่อเล่น': m.nickname,
      'ชื่อ-นามสกุล': m.fullName,
      'ทีม': TEAM_META[m.team].shortName,
      'จำนวนครั้งที่สาย': lateLogs.length,
      'รวมนาทีที่สาย': mins,
      'ค่าปรับค้างชำระ (บาท)': unpaid,
      'ค่าปรับสะสมทั้งหมด (บาท)': total,
    };
  });
  appendJsonSheet(wb, SHEET_FINES, fineRows, fineHeaders);

  // 4. Custom Actions
  const customActionHeaders = [
    'รหัสปุ่ม',
    'ไอคอน',
    'ชื่อปุ่ม',
    'คำอธิบาย',
    'รูปแบบตารางเวลา',
    'เวลาเริ่ม',
    'เวลาสิ้นสุด',
    'ผลต่อสถานะมือถือ',
  ];
  const customActionRows = state.customActions.map((ca) => ({
    'รหัสปุ่ม': ca.id,
    'ไอคอน': ca.emoji,
    'ชื่อปุ่ม': ca.label,
    'คำอธิบาย': ca.description,
    'รูปแบบตารางเวลา': ca.scheduleType,
    'เวลาเริ่ม': ca.startTime,
    'เวลาสิ้นสุด': ca.endTime,
    'ผลต่อสถานะมือถือ': ca.phoneEffect,
  }));
  appendJsonSheet(wb, SHEET_CUSTOM_ACTIONS, customActionRows, customActionHeaders, [0, 5, 6]);

  // 5. Action Permissions
  const permHeaders = ['รหัสปุ่ม', 'โหมดสิทธิ์', 'ทีมที่อนุญาต', 'รหัสสมาชิกที่อนุญาต'];
  const permRows = Object.values(state.permissions).map((p) => ({
    'รหัสปุ่ม': p.actionId,
    'โหมดสิทธิ์': p.mode,
    'ทีมที่อนุญาต': p.allowedTeams.join(','),
    'รหัสสมาชิกที่อนุญาต': p.allowedMemberIds.join(','),
  }));
  appendJsonSheet(wb, SHEET_PERMISSIONS, permRows, permHeaders, [0, 2, 3]);

  // 6. Custom Holidays
  const holidayHeaders = ['รหัสวันหยุด', 'ชื่อวันหยุด', 'วันเริ่มต้น', 'วันสิ้นสุด'];
  const holidayRows = state.settings.customHolidays.map((h) => ({
    'รหัสวันหยุด': h.id,
    'ชื่อวันหยุด': h.name,
    'วันเริ่มต้น': h.startDate,
    'วันสิ้นสุด': h.endDate,
  }));
  appendJsonSheet(wb, SHEET_HOLIDAYS, holidayRows, holidayHeaders, [0, 2, 3]);

  // 7. System Settings
  const settingHeaders = ['คีย์ตั้งค่า', 'ค่า'];
  const settingRows = [
    { 'คีย์ตั้งค่า': 'dayMode', 'ค่า': state.settings.dayMode },
    { 'คีย์ตั้งค่า': 'holidaySubMode', 'ค่า': state.settings.holidaySubMode },
    {
      'คีย์ตั้งค่า': 'autoHolidayHasCaretaker',
      'ค่า': state.settings.autoHolidayHasCaretaker ? 'true' : 'false',
    },
    { 'คีย์ตั้งค่า': 'schoolJuniorCutoff', 'ค่า': state.settings.schoolJuniorCutoff },
    { 'คีย์ตั้งค่า': 'schoolSeniorCutoff', 'ค่า': state.settings.schoolSeniorCutoff },
    { 'คีย์ตั้งค่า': 'adminPin', 'ค่า': state.settings.adminPin },
  ];
  appendJsonSheet(wb, SHEET_SETTINGS, settingRows, settingHeaders, [0, 1]);

  // 8. Popular FAQ Items
  const faqHeaders = ['รหัสคำถาม', 'คำถาม', 'คำตอบ', 'คำค้นหาเพิ่มเติม', 'แสดงยอดฮิต'];
  const faqRows = state.faqItems.map((f) => ({
    'รหัสคำถาม': f.id,
    'คำถาม': f.question,
    'คำตอบ': f.answer,
    'คำค้นหาเพิ่มเติม': (f.keywords ?? []).join(','),
    'แสดงยอดฮิต': f.isPopular ? 'ใช่' : 'ไม่ใช่',
  }));
  appendJsonSheet(wb, SHEET_FAQ, faqRows, faqHeaders, [0]);

  // 9. Caregiver Attendance Logs (Caregivers only — no drivers)
  const cgLogHeaders = [
    'รหัสรายการ',
    'วันที่',
    'รหัสพี่เลี้ยง',
    'ชื่อพี่เลี้ยง',
    'กะ',
    'เวลาเข้างาน',
    'เวลาออกงาน',
    'รวมเวลา (นาที)',
    'สถานะ',
    'แลกกะ',
    'หมายเหตุ',
    'clockInMs',
    'unlockClockOutMs',
    'clockOutMs',
  ];
  const cgLogRows = (state.caregiverLogs ?? []).map((cl) => ({
    'รหัสรายการ': cl.id,
    'วันที่': cl.dateKey,
    'รหัสพี่เลี้ยง': cl.caregiverId,
    'ชื่อพี่เลี้ยง': cl.caregiverNickname,
    'กะ': cl.shiftCode,
    'เวลาเข้างาน': cl.clockInTime,
    'เวลาออกงาน': cl.clockOutTime ?? '',
    'รวมเวลา (นาที)': cl.workedMinutes ?? '',
    'สถานะ': cl.status === 'on_duty' ? 'กำลังเข้างาน' : 'ออกงานแล้ว',
    'แลกกะ': cl.isSwapShift ? 'ใช่' : 'ไม่ใช่',
    'หมายเหตุ': cl.note ?? '',
    clockInMs: cl.clockInMs,
    unlockClockOutMs: cl.unlockClockOutMs,
    clockOutMs: cl.clockOutMs ?? '',
  }));
  appendJsonSheet(wb, SHEET_CAREGIVER_LOGS, cgLogRows, cgLogHeaders, [0, 1, 2, 5, 6]);

  const fileName = `บ้านน้องหมี-ข้อมูลทั้งหมด-${fileDateKey}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export interface ParsedExcelImport {
  fileName: string;
  detectedSheets: string[];
  members: Member[] | null;
  logs: CheckInLog[] | null;
  customActions: CustomAction[] | null;
  permissions: Record<string, ActionPermission> | null;
  customHolidays: CustomHoliday[] | null;
  settingsPatch: Partial<AppSettings> | null;
  faqItems: FaqItem[] | null;
  caregiverLogs: CaregiverShiftLog[] | null;
}

/**
 * Parses an uploaded .xlsx / .xls file and extracts any recognized data sheets
 * without mutating current state until the Admin confirms import.
 */
export async function parseExcelFile(file: File): Promise<ParsedExcelImport> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const detectedSheets: string[] = [];
  let members: Member[] | null = null;
  let logs: CheckInLog[] | null = null;
  let customActions: CustomAction[] | null = null;
  let permissions: Record<string, ActionPermission> | null = null;
  let customHolidays: CustomHoliday[] | null = null;
  let settingsPatch: Partial<AppSettings> | null = null;
  let faqItems: FaqItem[] | null = null;
  let caregiverLogs: CaregiverShiftLog[] | null = null;

  // Helper to locate sheet by primary Thai name or fallback substring
  const findSheet = (exactName: string, fallbackKeywords: string[]) => {
    if (wb.Sheets[exactName]) return { name: exactName, sheet: wb.Sheets[exactName] };
    const matchedName = wb.SheetNames.find((n) =>
      fallbackKeywords.some((kw) => n.toLowerCase().includes(kw.toLowerCase()))
    );
    return matchedName ? { name: matchedName, sheet: wb.Sheets[matchedName] } : null;
  };

  // 1. Parse Members
  const memFound = findSheet(SHEET_MEMBERS, ['สมาชิก', 'member']);
  if (memFound) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(memFound.sheet, { defval: '' });
    const parsed: Member[] = [];
    rawRows.forEach((row, idx) => {
      const nickname = String(row['ชื่อเล่น'] ?? row['nickname'] ?? '').trim();
      const fullName = String(row['ชื่อ-นามสกุล'] ?? row['fullName'] ?? nickname).trim();
      if (!nickname) return;
      const id = String(row['รหัสสมาชิก'] ?? row['id'] ?? `m-imp-${idx + 1}`).trim() || `m-imp-${idx + 1}`;
      const penaltyNote = String(row['หมายเหตุบทลงโทษ'] ?? row['penaltyNote'] ?? '').trim();
      const rawBirthDate = String(row['วันเกิด'] ?? row['birthDate'] ?? '').trim();
      const birthDate = /^\d{4}-\d{2}-\d{2}$/.test(rawBirthDate) ? rawBirthDate : undefined;
      parsed.push({
        id,
        nickname,
        fullName: fullName || nickname,
        gender: parseGender(row['เพศ'] ?? row['gender']),
        team: parseTeamId(row['ทีม'] ?? row['team']),
        birthDate,
        pin: parsePin4(row['รหัส PIN'] ?? row['pin'], idx),
        phoneStatus: parsePhoneStatus(row['สถานะมือถือ'] ?? row['phoneStatus']),
        noFreeDayPenalty: parseBool(row['งด Free Day วันเสาร์'] ?? row['noFreeDayPenalty']),
        penaltyNote: penaltyNote || undefined,
      });
    });
    if (parsed.length > 0) {
      members = parsed;
      detectedSheets.push(memFound.name);
    }
  }

  // 2. Parse Check-In Logs
  const logFound = findSheet(SHEET_LOGS, ['ประวัติ', 'เช็คอิน', 'log']);
  if (logFound) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(logFound.sheet, { defval: '' });
    const parsed: CheckInLog[] = [];
    rawRows.forEach((row, idx) => {
      const memberNickname = String(row['ชื่อเล่น'] ?? row['memberNickname'] ?? '').trim();
      const actionLabel = String(row['ชื่อปุ่มคำสั่ง'] ?? row['actionLabel'] ?? '').trim();
      if (!memberNickname && !actionLabel) return;
      const dateKey = String(row['วันที่'] ?? row['dateKey'] ?? '').trim() || new Date().toISOString().slice(0, 10);
      const timeString = String(row['เวลา'] ?? row['timeString'] ?? '00:00').trim() || '00:00';
      const lateMinutes = Math.max(0, Number(row['สาย (นาที)'] ?? row['lateMinutes'] ?? 0) || 0);
      const fineAmount = Math.max(0, Number(row['ค่าปรับ (บาท)'] ?? row['fineAmount'] ?? 0) || 0);
      parsed.push({
        id: String(row['รหัสรายการ'] ?? row['id'] ?? `log-imp-${Date.now()}-${idx}`).trim(),
        memberId: String(row['รหัสสมาชิก'] ?? row['memberId'] ?? '').trim(),
        memberNickname: memberNickname || 'ไม่ระบุชื่อ',
        memberTeam: parseTeamId(row['ทีม'] ?? row['memberTeam']),
        actionId: String(row['รหัสปุ่มคำสั่ง'] ?? row['actionId'] ?? 'deposit_charge').trim(),
        actionLabel: actionLabel || 'เช็คอิน',
        dateKey,
        timeString,
        timestamp: String(row['เวลาบันทึก (ISO)'] ?? row['timestamp'] ?? new Date().toISOString()).trim(),
        lateMinutes,
        fineAmount,
        finePaid: parseBool(row['ชำระค่าปรับแล้ว'] ?? row['finePaid']),
        verifiedByAdmin: parseBool(row['พี่เลี้ยงช่วยกด'] ?? row['verifiedByAdmin']),
        note: String(row['หมายเหตุ'] ?? row['note'] ?? '').trim() || undefined,
      });
    });
    logs = parsed;
    detectedSheets.push(logFound.name);
  }

  // 3. Parse Custom Actions
  const caFound = findSheet(SHEET_CUSTOM_ACTIONS, ['ปุ่มคำสั่งเพิ่มเติม', 'custom']);
  if (caFound) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(caFound.sheet, { defval: '' });
    const parsed: CustomAction[] = [];
    rawRows.forEach((row, idx) => {
      const label = String(row['ชื่อปุ่ม'] ?? row['label'] ?? '').trim();
      if (!label) return;
      const rawPhoneEffect = String(row['ผลต่อสถานะมือถือ'] ?? row['phoneEffect'] ?? 'none').trim();
      const phoneEffect: 'none' | PhoneStatus =
        rawPhoneEffect === 'with_kid' ||
        rawPhoneEffect === 'stored' ||
        rawPhoneEffect === 'charging_deposit'
          ? rawPhoneEffect
          : 'none';
      parsed.push({
        id: String(row['รหัสปุ่ม'] ?? row['id'] ?? `custom-imp-${Date.now()}-${idx}`).trim(),
        emoji: String(row['ไอคอน'] ?? row['emoji'] ?? '⭐').trim() || '⭐',
        label,
        description: String(row['คำอธิบาย'] ?? row['description'] ?? 'เช็คอินทำกิจวัตร').trim(),
        scheduleType: parseScheduleType(row['รูปแบบตารางเวลา'] ?? row['scheduleType']),
        startTime: String(row['เวลาเริ่ม'] ?? row['startTime'] ?? '17:00').trim() || '17:00',
        endTime: String(row['เวลาสิ้นสุด'] ?? row['endTime'] ?? '18:30').trim() || '18:30',
        phoneEffect,
      });
    });
    customActions = parsed;
    detectedSheets.push(caFound.name);
  }

  // 4. Parse Permissions
  const permFound = findSheet(SHEET_PERMISSIONS, ['สิทธิ์ปุ่มคำสั่ง', 'permission']);
  if (permFound) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(permFound.sheet, { defval: '' });
    const map: Record<string, ActionPermission> = {};
    rawRows.forEach((row) => {
      const actionId = String(row['รหัสปุ่ม'] ?? row['actionId'] ?? '').trim();
      if (!actionId) return;
      const modeRaw = String(row['โหมดสิทธิ์'] ?? row['mode'] ?? 'team').trim();
      const mode: 'team' | 'individual' = modeRaw === 'individual' ? 'individual' : 'team';
      const teamsRaw = String(row['ทีมที่อนุญาต'] ?? row['allowedTeams'] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((t) => parseTeamId(t));
      const memberIdsRaw = String(row['รหัสสมาชิกที่อนุญาต'] ?? row['allowedMemberIds'] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      map[actionId] = {
        actionId,
        mode,
        allowedTeams: Array.from(new Set(teamsRaw)),
        allowedMemberIds: Array.from(new Set(memberIdsRaw)),
      };
    });
    if (Object.keys(map).length > 0) {
      permissions = map;
      detectedSheets.push(permFound.name);
    }
  }

  // 5. Parse Custom Holidays
  const holFound = findSheet(SHEET_HOLIDAYS, ['วันหยุดพิเศษ', 'holiday']);
  if (holFound) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(holFound.sheet, { defval: '' });
    const parsed: CustomHoliday[] = [];
    rawRows.forEach((row, idx) => {
      const name = String(row['ชื่อวันหยุด'] ?? row['name'] ?? '').trim();
      const startDate = String(row['วันเริ่มต้น'] ?? row['startDate'] ?? '').trim();
      if (!name || !startDate) return;
      const endDate = String(row['วันสิ้นสุด'] ?? row['endDate'] ?? startDate).trim() || startDate;
      parsed.push({
        id: String(row['รหัสวันหยุด'] ?? row['id'] ?? `ch-imp-${idx + 1}`).trim(),
        name,
        startDate,
        endDate: endDate >= startDate ? endDate : startDate,
      });
    });
    customHolidays = parsed;
    detectedSheets.push(holFound.name);
  }

  // 6. Parse System Settings
  const setFound = findSheet(SHEET_SETTINGS, ['ตั้งค่าระบบ', 'setting']);
  if (setFound) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(setFound.sheet, { defval: '' });
    const patch: Partial<AppSettings> = {};
    rawRows.forEach((row) => {
      const key = String(row['คีย์ตั้งค่า'] ?? row['key'] ?? '').trim();
      const val = String(row['ค่า'] ?? row['value'] ?? '').trim();
      if (!key || !val) return;
      if (
        key === 'dayMode' &&
        (val === 'auto' || val === 'normal' || val === 'holiday' || val === 'school')
      ) {
        patch.dayMode = val as DayMode;
      } else if (
        key === 'holidaySubMode' &&
        (val === 'with_caretaker' || val === 'no_caretaker' || val === 'last_night')
      ) {
        patch.holidaySubMode = val as HolidaySubMode;
      } else if (key === 'autoHolidayHasCaretaker') {
        patch.autoHolidayHasCaretaker = parseBool(val);
      } else if (key === 'schoolJuniorCutoff' && /^\d{2}:\d{2}$/.test(val)) {
        patch.schoolJuniorCutoff = val;
      } else if (key === 'schoolSeniorCutoff' && /^\d{2}:\d{2}$/.test(val)) {
        patch.schoolSeniorCutoff = val;
      } else if (key === 'adminPin' && /^\d{4}$/.test(val)) {
        patch.adminPin = val;
      }
    });
    if (Object.keys(patch).length > 0) {
      settingsPatch = patch;
      detectedSheets.push(setFound.name);
    }
  }

  // 7. Parse FAQ Items
  const faqFound = findSheet(SHEET_FAQ, ['คำถามยอดฮิต', 'faq']);
  if (faqFound) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(faqFound.sheet, { defval: '' });
    const parsed: FaqItem[] = [];
    rawRows.forEach((row, idx) => {
      const question = String(row['คำถาม'] ?? row['question'] ?? '').trim();
      const answer = String(row['คำตอบ'] ?? row['answer'] ?? '').trim();
      if (!question || !answer) return;
      const kwRaw = String(row['คำค้นหาเพิ่มเติม'] ?? row['keywords'] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      parsed.push({
        id: String(row['รหัสคำถาม'] ?? row['id'] ?? `faq-imp-${idx + 1}`).trim(),
        question,
        answer,
        keywords: kwRaw,
        isPopular: parseBool(row['แสดงยอดฮิต'] ?? row['isPopular'] ?? true),
      });
    });
    faqItems = parsed;
    detectedSheets.push(faqFound.name);
  }

  // 8. Parse Caregiver Shift Logs
  const cgFound = findSheet(SHEET_CAREGIVER_LOGS, ['พี่เลี้ยง', 'caregiver']);
  if (cgFound) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(cgFound.sheet, { defval: '' });
    const parsed: CaregiverShiftLog[] = [];
    rawRows.forEach((row, idx) => {
      const nickname = String(row['ชื่อพี่เลี้ยง'] ?? row['caregiverNickname'] ?? '').trim();
      if (!nickname) return;
      const rawShift = String(row['กะ'] ?? row['shiftCode'] ?? 'B').trim().toUpperCase();
      const shiftCode: CaregiverShiftCode =
        rawShift === 'A' || rawShift === 'B' || rawShift === 'C' || rawShift === 'D'
          ? rawShift
          : 'B';
      const dateKey = String(row['วันที่'] ?? row['dateKey'] ?? '').trim() || new Date().toISOString().slice(0, 10);
      const clockInTime = String(row['เวลาเข้างาน'] ?? row['clockInTime'] ?? '07:00').trim() || '07:00';
      const clockOutTime = String(row['เวลาออกงาน'] ?? row['clockOutTime'] ?? '').trim() || undefined;
      const rawStatus = String(row['สถานะ'] ?? row['status'] ?? '').trim();
      const status: 'on_duty' | 'completed' =
        rawStatus === 'on_duty' || rawStatus.includes('กำลังเข้างาน') ? 'on_duty' : 'completed';
      const clockInMs = Number(row['clockInMs']) || Date.now();
      const unlockClockOutMs = Number(row['unlockClockOutMs']) || clockInMs + 8 * 60 * 60 * 1000;
      const clockOutMs = Number(row['clockOutMs']) || undefined;
      const workedMinutes =
        row['รวมเวลา (นาที)'] !== '' && Number.isFinite(Number(row['รวมเวลา (นาที)']))
          ? Number(row['รวมเวลา (นาที)'])
          : undefined;
      parsed.push({
        id: String(row['รหัสรายการ'] ?? row['id'] ?? `cglog-imp-${Date.now()}-${idx}`).trim(),
        caregiverId: String(row['รหัสพี่เลี้ยง'] ?? row['caregiverId'] ?? '').trim(),
        caregiverNickname: nickname,
        shiftCode,
        dateKey,
        clockInTime,
        clockInMs,
        unlockClockOutMs,
        clockOutTime,
        clockOutMs,
        workedMinutes,
        status,
        isSwapShift: parseBool(row['แลกกะ'] ?? row['isSwapShift']),
        note: String(row['หมายเหตุ'] ?? row['note'] ?? '').trim() || undefined,
      });
    });
    caregiverLogs = parsed;
    detectedSheets.push(cgFound.name);
  }

  if (detectedSheets.length === 0) {
    throw new Error(
      'ไม่พบตารางข้อมูลที่รองรับในไฟล์ Excel นี้ (กรุณาใช้ไฟล์ที่ส่งออกจากระบบ หรือมีชื่อชีต "สมาชิกและPIN" / "ประวัติเช็คอิน")'
    );
  }

  return {
    fileName: file.name,
    detectedSheets,
    members,
    logs,
    customActions,
    permissions,
    customHolidays,
    settingsPatch,
    faqItems,
    caregiverLogs,
  };
}

/**
 * Merges or replaces current AppStateData with parsed Excel data safely.
 */
export function applyParsedExcelImport(
  current: AppStateData,
  parsed: ParsedExcelImport,
  mode: 'replace' | 'merge'
): AppStateData {
  // Members
  let nextMembers = current.members;
  if (parsed.members) {
    if (mode === 'replace') {
      nextMembers = parsed.members;
    } else {
      const byId = new Map(current.members.map((m) => [m.id, m]));
      for (const imp of parsed.members) {
        byId.set(imp.id, imp);
      }
      nextMembers = Array.from(byId.values());
    }
  }

  // Logs
  let nextLogs = current.logs;
  if (parsed.logs) {
    if (mode === 'replace') {
      nextLogs = parsed.logs;
    } else {
      const existingIds = new Set(current.logs.map((l) => l.id));
      const newOnes = parsed.logs.filter((l) => !existingIds.has(l.id));
      nextLogs = [...newOnes, ...current.logs];
    }
  }

  // Custom actions
  let nextCustomActions = current.customActions;
  if (parsed.customActions) {
    if (mode === 'replace') {
      nextCustomActions = parsed.customActions;
    } else {
      const byId = new Map(current.customActions.map((c) => [c.id, c]));
      for (const ca of parsed.customActions) {
        byId.set(ca.id, ca);
      }
      nextCustomActions = Array.from(byId.values());
    }
  }

  // Permissions
  let nextPermissions = current.permissions;
  if (parsed.permissions) {
    nextPermissions = {
      ...current.permissions,
      ...parsed.permissions,
    };
  }

  // Settings & Custom Holidays
  const nextSettings: AppSettings = {
    ...current.settings,
    ...(parsed.settingsPatch ?? {}),
    customHolidays:
      parsed.customHolidays !== null
        ? mode === 'replace'
          ? parsed.customHolidays
          : [
              ...current.settings.customHolidays.filter(
                (h) => !parsed.customHolidays!.some((imp) => imp.id === h.id)
              ),
              ...parsed.customHolidays,
            ]
        : current.settings.customHolidays,
  };

  const nextFaqItems =
    parsed.faqItems !== null
      ? mode === 'replace'
        ? parsed.faqItems
        : [
            ...current.faqItems.filter((f) => !parsed.faqItems!.some((imp) => imp.id === f.id)),
            ...parsed.faqItems,
          ]
      : current.faqItems;

  const nextCaregiverLogs =
    parsed.caregiverLogs !== null
      ? mode === 'replace'
        ? parsed.caregiverLogs
        : [
            ...parsed.caregiverLogs.filter(
              (imp) => !current.caregiverLogs.some((existing) => existing.id === imp.id)
            ),
            ...current.caregiverLogs,
          ]
      : current.caregiverLogs;

  return {
    members: nextMembers,
    logs: nextLogs,
    permissions: nextPermissions,
    customActions: nextCustomActions,
    birthdayCakes: current.birthdayCakes,
    faqItems: nextFaqItems,
    caregivers: current.caregivers,
    caregiverLogs: nextCaregiverLogs,
    caregiverLeaves: current.caregiverLeaves,
    kidExtraRecords: current.kidExtraRecords,
    offHoursLogs: current.offHoursLogs,
    offHoursOtps: current.offHoursOtps,
    offHoursSummaries: current.offHoursSummaries,
    drivingOtLogs: current.drivingOtLogs,
    drivingOtRedemptions: current.drivingOtRedemptions,
    settings: nextSettings,
  };
}

// ============================================================================
// DEDICATED ACTION BUTTONS BATCH EXCEL EXPORT & IMPORT (ชื่อปุ่ม + ผู้มีสิทธิ์กด)
// ============================================================================

const SHEET_ACTION_BATCH = 'ปุ่มคำสั่ง';
const SHEET_MEMBER_REF = 'รายชื่อสมาชิกอ้างอิง';

const SCHEDULE_TYPE_THAI: Record<CustomActionScheduleType, string> = {
  always: 'แสดงตลอดเวลา',
  everyday: 'ทุกวัน',
  school_weekdays: 'วันเรียนปกติ',
  weekends_holidays: 'วันหยุด',
};

const PHONE_EFFECT_THAI: Record<'none' | PhoneStatus, string> = {
  none: 'ไม่เปลี่ยน',
  with_kid: 'รับมือถือ',
  stored: 'เก็บมือถือ',
  charging_deposit: 'ฝากชาร์จ',
};

function stripLeadingEmoji(text: string): string {
  return text
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/gu, '')
    .trim();
}

function normalizeButtonKey(text: string): string {
  return stripLeadingEmoji(text).toLowerCase().replace(/\s+/g, ' ').trim();
}

function parseThaiScheduleType(raw: unknown): CustomActionScheduleType | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'always' || s.includes('ตลอดเวลา') || s.includes('ตลอด')) return 'always';
  if (s === 'everyday' || s.includes('ทุกวัน')) return 'everyday';
  if (s === 'school_weekdays' || s.includes('วันเรียน') || s.includes('วันธรรมดา')) return 'school_weekdays';
  if (s === 'weekends_holidays' || s.includes('วันหยุด') || s.includes('เสาร์')) return 'weekends_holidays';
  return null;
}

function parseThaiPhoneEffect(raw: unknown): 'none' | PhoneStatus | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'none' || s.includes('ไม่เปลี่ยน')) return 'none';
  if (s === 'with_kid' || s.includes('รับมือถือ') || s.includes('อยู่กับเด็ก')) return 'with_kid';
  if (s === 'stored' || s.includes('เก็บมือถือ') || s.includes('คืนมือถือ')) return 'stored';
  if (s === 'charging_deposit' || s.includes('ฝาก') || s.includes('ชาร์จ')) return 'charging_deposit';
  return null;
}

function parseTimeHHMM(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  const match = s.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatAllowedMembersForExport(
  perm: ActionPermission | undefined,
  members: Member[]
): string {
  if (!perm) return 'ทุกคน';
  if (perm.mode === 'team') {
    if (perm.allowedTeams.length >= 3) return 'ทุกคน';
    if (perm.allowedTeams.length === 0) return '';
    return perm.allowedTeams.map((t) => TEAM_META[t].shortName).join(', ');
  }
  const byId = new Map(members.map((m) => [m.id, m]));
  const names = perm.allowedMemberIds
    .map((id) => byId.get(id)?.nickname)
    .filter((n): n is string => Boolean(n));
  if (names.length === members.length && members.length > 0) return 'ทุกคน';
  return names.join(', ');
}

/**
 * Exports all current action buttons (custom + built-in) into a clean, human-editable Excel file
 * focusing on Button Name ("ชื่อปุ่ม") and Allowed Members ("ผู้มีสิทธิ์กด"), plus a member reference sheet.
 */
export function exportActionButtonsToExcel(state: AppStateData, fileDateKey: string): string {
  const wb = XLSX.utils.book_new();

  const headers = [
    'ชื่อปุ่ม',
    'ผู้มีสิทธิ์กด',
    'อิโมจิ',
    'ช่วงเวลาแสดง',
    'เวลาเริ่ม',
    'เวลาสิ้นสุด',
    'คำอธิบาย',
    'ผลต่อสถานะมือถือ',
    'รหัสปุ่ม',
  ];

  const customRows = state.customActions.map((ca) => ({
    'ชื่อปุ่ม': ca.label,
    'ผู้มีสิทธิ์กด': formatAllowedMembersForExport(state.permissions[ca.id], state.members),
    'อิโมจิ': ca.emoji,
    'ช่วงเวลาแสดง': SCHEDULE_TYPE_THAI[ca.scheduleType],
    'เวลาเริ่ม': ca.scheduleType === 'always' ? '' : ca.startTime,
    'เวลาสิ้นสุด': ca.scheduleType === 'always' ? '' : ca.endTime,
    'คำอธิบาย': ca.description,
    'ผลต่อสถานะมือถือ': PHONE_EFFECT_THAI[ca.phoneEffect],
    'รหัสปุ่ม': ca.id,
  }));

  const builtInRows = (Object.keys(ACTION_CATALOG) as BuiltInActionId[]).map((id) => {
    const def = ACTION_CATALOG[id];
    return {
      'ชื่อปุ่ม': def.shortLabel,
      'ผู้มีสิทธิ์กด': formatAllowedMembersForExport(state.permissions[id], state.members),
      'อิโมจิ': def.emoji,
      'ช่วงเวลาแสดง': def.timeWindowLabel,
      'เวลาเริ่ม': '',
      'เวลาสิ้นสุด': '',
      'คำอธิบาย': def.description,
      'ผลต่อสถานะมือถือ': 'ตามค่าเริ่มต้นของระบบ',
      'รหัสปุ่ม': id,
    };
  });

  appendJsonSheet(wb, SHEET_ACTION_BATCH, [...customRows, ...builtInRows], headers, [4, 5, 8]);

  // Helper Sheet 2: Member Reference so caretakers can copy exact nicknames easily
  const refHeaders = ['ชื่อเล่น', 'ชื่อ-นามสกุล', 'เพศ', 'ทีม', 'คำแนะนำการกรอกช่อง ผู้มีสิทธิ์กด'];
  const refRows = state.members.map((m, idx) => ({
    'ชื่อเล่น': m.nickname,
    'ชื่อ-นามสกุล': m.fullName,
    'เพศ': m.gender,
    'ทีม': TEAM_META[m.team].shortName,
    'คำแนะนำการกรอกช่อง ผู้มีสิทธิ์กด':
      idx === 0
        ? 'ใส่ชื่อเล่นคั่นด้วย , เช่น เสือ, โบว์, กวาง'
        : idx === 1
        ? 'หรือพิมพ์คำว่า ทุกคน / พี่ใหญ่ / พี่โต / น้องเล็ก'
        : idx === 2
        ? 'หรือพิมพ์คำว่า ผู้ชาย / ผู้หญิง ได้เลย'
        : idx === 3
        ? 'หากเพิ่มแถวชื่อปุ่มใหม่ (เว้นรหัสปุ่มว่างไว้) ระบบจะสร้างปุ่มใหม่ให้เป็นชุดอัตโนมัติ'
        : '',
  }));
  appendJsonSheet(wb, SHEET_MEMBER_REF, refRows, refHeaders);

  const fileName = `บ้านน้องหมี-ปุ่มคำสั่ง-${fileDateKey}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export interface ParsedActionButtonRow {
  rowNumber: number;
  kind: 'update_builtin' | 'update_custom' | 'create_custom';
  actionId: string;
  label: string;
  emoji: string;
  description: string;
  scheduleType: CustomActionScheduleType;
  startTime: string;
  endTime: string;
  phoneEffect: 'none' | PhoneStatus;
  permission: ActionPermission;
  resolvedSummary: string;
  unknownNames: string[];
  // Flags to preserve existing custom action fields when importing a minimal 2-column sheet
  hasCustomEmoji: boolean;
  hasCustomDescription: boolean;
  hasCustomSchedule: boolean;
  hasCustomStart: boolean;
  hasCustomEnd: boolean;
  hasCustomPhoneEffect: boolean;
}

export interface ParsedActionButtonsBatch {
  fileName: string;
  sheetName: string;
  rows: ParsedActionButtonRow[];
  createCount: number;
  updateCount: number;
  unknownNamesCount: number;
}

function readColumnByAliases(row: Record<string, unknown>, aliases: string[]): string {
  for (const alias of aliases) {
    if (alias in row && String(row[alias] ?? '').trim() !== '') {
      return String(row[alias]).trim();
    }
  }
  const keys = Object.keys(row);
  for (const key of keys) {
    const cleanKey = key.trim().toLowerCase();
    if (aliases.some((a) => cleanKey === a.toLowerCase() || cleanKey.includes(a.toLowerCase()))) {
      const val = String(row[key] ?? '').trim();
      if (val !== '') return val;
    }
  }
  return '';
}

function resolveAllowedMembersInput(
  rawText: string,
  actionId: string,
  members: Member[]
): { permission: ActionPermission; summary: string; unknownNames: string[] } {
  const allTeams: TeamId[] = ['elder', 'senior', 'junior'];
  const allIds = members.map((m) => m.id);
  const trimmed = rawText.trim();

  if (!trimmed || /^(ทุกคน|ทั้งหมด|ทุกทีม|all|everyone)$/i.test(trimmed)) {
    return {
      permission: {
        actionId,
        mode: 'team',
        allowedTeams: [...allTeams],
        allowedMemberIds: [...allIds],
      },
      summary: `ทุกคน (${members.length} คน)`,
      unknownNames: [],
    };
  }

  // Split by common separators (comma, Thai/Japanese comma, slash, semicolon, pipe, newline)
  let tokens = trimmed
    .split(/[,،、/;|+\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  // If user typed space-separated names in a single chunk (e.g. "เสือ โบว์ กวาง")
  if (tokens.length === 1 && /\s+/.test(tokens[0])) {
    const exactMemberMatch = members.some(
      (m) =>
        m.nickname.toLowerCase() === tokens[0].toLowerCase() ||
        m.fullName.toLowerCase() === tokens[0].toLowerCase()
    );
    if (!exactMemberMatch) {
      tokens = tokens[0].split(/\s+/).map((t) => t.trim()).filter(Boolean);
    }
  }

  const matchedTeams = new Set<TeamId>();
  const matchedMemberIds = new Set<string>();
  const unknownNames: string[] = [];
  let hasIndividualOrGenderToken = false;

  for (const token of tokens) {
    const lower = token.toLowerCase();

    if (/^(ทุกคน|ทั้งหมด|ทุกทีม|all)$/i.test(lower)) {
      allTeams.forEach((t) => matchedTeams.add(t));
      allIds.forEach((id) => matchedMemberIds.add(id));
      continue;
    }
    if (lower === 'พี่ใหญ่' || lower === 'ทีมพี่ใหญ่' || lower === 'elder') {
      matchedTeams.add('elder');
      members.filter((m) => m.team === 'elder').forEach((m) => matchedMemberIds.add(m.id));
      continue;
    }
    if (lower === 'พี่โต' || lower === 'ทีมพี่โต' || lower === 'senior') {
      matchedTeams.add('senior');
      members.filter((m) => m.team === 'senior').forEach((m) => matchedMemberIds.add(m.id));
      continue;
    }
    if (lower === 'น้องเล็ก' || lower === 'ทีมน้องเล็ก' || lower === 'เด็กเล็ก' || lower === 'junior') {
      matchedTeams.add('junior');
      members.filter((m) => m.team === 'junior').forEach((m) => matchedMemberIds.add(m.id));
      continue;
    }
    if (lower === 'เด็กโต') {
      matchedTeams.add('elder');
      matchedTeams.add('senior');
      members
        .filter((m) => m.team === 'elder' || m.team === 'senior')
        .forEach((m) => matchedMemberIds.add(m.id));
      continue;
    }
    if (lower === 'ผู้ชาย' || lower === 'ชาย' || lower === 'เด็กผู้ชาย' || lower === 'male') {
      hasIndividualOrGenderToken = true;
      members.filter((m) => m.gender === 'ชาย').forEach((m) => matchedMemberIds.add(m.id));
      continue;
    }
    if (lower === 'ผู้หญิง' || lower === 'หญิง' || lower === 'เด็กผู้หญิง' || lower === 'female') {
      hasIndividualOrGenderToken = true;
      members.filter((m) => m.gender === 'หญิง').forEach((m) => matchedMemberIds.add(m.id));
      continue;
    }

    // Individual member lookup by nickname, fullName, or id
    const found = members.find(
      (m) =>
        m.nickname.toLowerCase() === lower ||
        m.fullName.toLowerCase() === lower ||
        m.id.toLowerCase() === lower ||
        `น้อง${m.nickname.toLowerCase()}` === lower ||
        `พี่${m.nickname.toLowerCase()}` === lower
    );

    if (found) {
      hasIndividualOrGenderToken = true;
      matchedMemberIds.add(found.id);
    } else {
      unknownNames.push(token);
    }
  }

  // If ONLY pure team selectors matched, store cleanly in 'team' mode
  if (!hasIndividualOrGenderToken && matchedTeams.size > 0) {
    const teamsArr = Array.from(matchedTeams);
    const idsArr = Array.from(matchedMemberIds);
    const label =
      teamsArr.length >= 3
        ? `ทุกคน (${members.length} คน)`
        : `${teamsArr.map((t) => TEAM_META[t].shortName).join(', ')} (${idsArr.length} คน)`;
    return {
      permission: {
        actionId,
        mode: 'team',
        allowedTeams: teamsArr,
        allowedMemberIds: idsArr,
      },
      summary: label,
      unknownNames,
    };
  }

  const idsArr = Array.from(matchedMemberIds);
  const byId = new Map(members.map((m) => [m.id, m]));
  const derivedTeams = Array.from(
    new Set(idsArr.map((id) => byId.get(id)?.team).filter((t): t is TeamId => Boolean(t)))
  );
  const resolvedNames = idsArr
    .map((id) => byId.get(id)?.nickname)
    .filter((n): n is string => Boolean(n));

  const summary =
    resolvedNames.length === 0
      ? 'ยังไม่พบรายชื่อที่ตรงกัน (0 คน)'
      : resolvedNames.length === members.length
      ? `ทุกคน (${members.length} คน)`
      : `${resolvedNames.join(', ')} (${resolvedNames.length} คน)`;

  return {
    permission: {
      actionId,
      mode: 'individual',
      allowedTeams: derivedTeams,
      allowedMemberIds: idsArr,
    },
    summary,
    unknownNames,
  };
}

/**
 * Parses an Excel/CSV file of Action Buttons & Allowed Members for batch creation/update.
 * Works seamlessly with full exported sheets OR simple 2-column sheets ("ชื่อปุ่ม", "ผู้มีสิทธิ์กด").
 */
export async function parseActionButtonsExcelFile(
  file: File,
  currentState: AppStateData
): Promise<ParsedActionButtonsBatch> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  if (wb.SheetNames.length === 0) {
    throw new Error('ไฟล์ Excel นี้ไม่มีชีตข้อมูล');
  }

  // Prefer "ปุ่มคำสั่ง" or a sheet containing button/permission columns, otherwise use the first sheet
  let chosenName = wb.SheetNames[0];
  if (wb.Sheets[SHEET_ACTION_BATCH]) {
    chosenName = SHEET_ACTION_BATCH;
  } else {
    const matched = wb.SheetNames.find((name) => {
      const lower = name.toLowerCase();
      return lower.includes('ปุ่ม') || lower.includes('action') || lower.includes('คำสั่ง');
    });
    if (matched) chosenName = matched;
  }

  const sheet = wb.Sheets[chosenName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (rawRows.length === 0) {
    throw new Error(`ไม่พบข้อมูลในตาราง "${chosenName}" กรุณาเพิ่มอย่างน้อย 1 แถว`);
  }

  const builtInIds = Object.keys(ACTION_CATALOG) as BuiltInActionId[];
  const rows: ParsedActionButtonRow[] = [];
  const baseTs = Date.now();
  let newCounter = 0;

  rawRows.forEach((rawRow, idx) => {
    const rawName = readColumnByAliases(rawRow, [
      'ชื่อปุ่ม',
      'ชื่อปุ่มคำสั่ง',
      'ปุ่มคำสั่ง',
      'ปุ่ม',
      'คำสั่ง',
      'label',
      'action',
      'name',
    ]);
    if (!rawName) return;

    const rawId = readColumnByAliases(rawRow, ['รหัสปุ่ม', 'รหัสปุ่มคำสั่ง', 'actionId', 'id']);
    const rawAllowed = readColumnByAliases(rawRow, [
      'ผู้มีสิทธิ์กด',
      'ผู้มีสิทธิ์',
      'รายชื่อผู้มีสิทธิ์',
      'ใครกดได้',
      'ชื่อผู้กด',
      'รายชื่อ',
      'สมาชิก',
      'allowed',
      'members',
    ]);
    const rawEmoji = readColumnByAliases(rawRow, ['อิโมจิ', 'ไอคอน', 'emoji']);
    const rawSchedule = readColumnByAliases(rawRow, [
      'ช่วงเวลาแสดง',
      'รูปแบบตารางเวลา',
      'ตารางเวลา',
      'scheduleType',
    ]);
    const rawStart = readColumnByAliases(rawRow, ['เวลาเริ่ม', 'startTime']);
    const rawEnd = readColumnByAliases(rawRow, ['เวลาสิ้นสุด', 'endTime']);
    const rawDesc = readColumnByAliases(rawRow, ['คำอธิบาย', 'รายละเอียด', 'description']);
    const rawPhone = readColumnByAliases(rawRow, ['ผลต่อสถานะมือถือ', 'สถานะมือถือ', 'phoneEffect']);

    const normName = normalizeButtonKey(rawName);
    const cleanLabel = stripLeadingEmoji(rawName) || rawName;

    // 1. Check built-in match by ID or label/shortLabel
    const matchedBuiltInId = builtInIds.find((id) => {
      if (rawId && id === rawId) return true;
      const def = ACTION_CATALOG[id];
      return (
        normalizeButtonKey(def.shortLabel) === normName ||
        normalizeButtonKey(def.label) === normName
      );
    });

    // 2. Check existing custom action match by ID or label
    const matchedCustom = !matchedBuiltInId
      ? currentState.customActions.find(
          (ca) => (rawId && ca.id === rawId) || normalizeButtonKey(ca.label) === normName
        )
      : undefined;

    let kind: ParsedActionButtonRow['kind'];
    let actionId: string;
    let finalLabel: string;

    if (matchedBuiltInId) {
      kind = 'update_builtin';
      actionId = matchedBuiltInId;
      finalLabel = ACTION_CATALOG[matchedBuiltInId].shortLabel;
    } else if (matchedCustom) {
      kind = 'update_custom';
      actionId = matchedCustom.id;
      finalLabel = cleanLabel;
    } else {
      kind = 'create_custom';
      newCounter += 1;
      actionId = `custom-batch-${baseTs}-${newCounter}`;
      finalLabel = cleanLabel;
    }

    const parsedSchedule = parseThaiScheduleType(rawSchedule);
    const parsedStart = parseTimeHHMM(rawStart);
    const parsedEnd = parseTimeHHMM(rawEnd);
    const parsedPhone = parseThaiPhoneEffect(rawPhone);

    const { permission, summary, unknownNames } = resolveAllowedMembersInput(
      rawAllowed,
      actionId,
      currentState.members
    );

    rows.push({
      rowNumber: idx + 2, // 1-based Excel row including header
      kind,
      actionId,
      label: finalLabel,
      emoji: rawEmoji || matchedCustom?.emoji || '✨',
      description: rawDesc || matchedCustom?.description || 'เช็คอินทำกิจวัตรตามปุ่มคำสั่ง',
      scheduleType: parsedSchedule ?? matchedCustom?.scheduleType ?? 'always',
      startTime: parsedStart ?? matchedCustom?.startTime ?? '17:00',
      endTime: parsedEnd ?? matchedCustom?.endTime ?? '19:00',
      phoneEffect: parsedPhone ?? matchedCustom?.phoneEffect ?? 'none',
      permission,
      resolvedSummary: summary,
      unknownNames,
      hasCustomEmoji: Boolean(rawEmoji),
      hasCustomDescription: Boolean(rawDesc),
      hasCustomSchedule: parsedSchedule !== null,
      hasCustomStart: parsedStart !== null,
      hasCustomEnd: parsedEnd !== null,
      hasCustomPhoneEffect: parsedPhone !== null,
    });
  });

  if (rows.length === 0) {
    throw new Error(
      'ไม่พบคอลัมน์ "ชื่อปุ่ม" ในไฟล์ Excel นี้ กรุณาตรวจสอบหัวตาราง (ต้องมีคอลัมน์ "ชื่อปุ่ม" และ "ผู้มีสิทธิ์กด")'
    );
  }

  return {
    fileName: file.name,
    sheetName: chosenName,
    rows,
    createCount: rows.filter((r) => r.kind === 'create_custom').length,
    updateCount: rows.filter((r) => r.kind !== 'create_custom').length,
    unknownNamesCount: rows.reduce((sum, r) => sum + r.unknownNames.length, 0),
  };
}

/**
 * Applies a confirmed batch import of Action Buttons and Permissions atomically.
 */
export function applyParsedActionButtonsBatch(
  current: AppStateData,
  batch: ParsedActionButtonsBatch,
  replaceCustomActions: boolean
): AppStateData {
  const nextPermissions: Record<string, ActionPermission> = { ...current.permissions };
  const existingCustomById = new Map(current.customActions.map((ca) => [ca.id, ca]));
  const updatedCustomMap = new Map<string, CustomAction>();

  if (!replaceCustomActions) {
    current.customActions.forEach((ca) => updatedCustomMap.set(ca.id, ca));
  }

  const newlyCreatedCustoms: CustomAction[] = [];

  for (const row of batch.rows) {
    nextPermissions[row.actionId] = row.permission;

    if (row.kind === 'update_custom') {
      const prev = existingCustomById.get(row.actionId);
      const merged: CustomAction = {
        id: row.actionId,
        label: row.label,
        emoji: row.hasCustomEmoji ? row.emoji : prev?.emoji ?? row.emoji,
        description: row.hasCustomDescription ? row.description : prev?.description ?? row.description,
        scheduleType: row.hasCustomSchedule ? row.scheduleType : prev?.scheduleType ?? row.scheduleType,
        scheduleDays: prev?.scheduleDays,
        startTime: row.hasCustomStart ? row.startTime : prev?.startTime ?? row.startTime,
        endTime: row.hasCustomEnd ? row.endTime : prev?.endTime ?? row.endTime,
        phoneEffect: row.hasCustomPhoneEffect ? row.phoneEffect : prev?.phoneEffect ?? row.phoneEffect,
      };
      updatedCustomMap.set(row.actionId, merged);
    } else if (row.kind === 'create_custom') {
      const created: CustomAction = {
        id: row.actionId,
        label: row.label,
        emoji: row.emoji,
        description: row.description,
        scheduleType: row.scheduleType,
        startTime: row.startTime,
        endTime: row.endTime,
        phoneEffect: row.phoneEffect,
      };
      newlyCreatedCustoms.push(created);
    }
  }

  const nextCustomActions = [...newlyCreatedCustoms, ...Array.from(updatedCustomMap.values())];

  // Clean up orphaned permissions if replacing custom actions
  if (replaceCustomActions) {
    const validCustomIds = new Set(nextCustomActions.map((ca) => ca.id));
    Object.keys(nextPermissions).forEach((key) => {
      if (!(key in ACTION_CATALOG) && !validCustomIds.has(key)) {
        delete nextPermissions[key];
      }
    });
  }

  return {
    ...current,
    customActions: nextCustomActions,
    permissions: nextPermissions,
  };
}

