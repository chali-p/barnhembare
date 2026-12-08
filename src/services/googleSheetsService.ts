import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { TEAM_META } from '../data/initialData';
import {
  CaregiverLeaveRequest,
  CaregiverLeaveStatus,
  CaregiverLeaveType,
  CaregiverShiftLog,
  CheckInLog,
  KidExtraCategory,
  KidExtraRecord,
  OffHoursAuthMethod,
  OffHoursDailySummary,
  OffHoursLog,
  OffHoursPersonRole,
} from '../types/routine';
import { CAREGIVER_SHIFTS } from '../utils/caregiverSchedule';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

export const SHEET_TAB_UNIFIED = 'รวมทุกรายการบ้านน้องหมี';
export const SHEET_TAB_KIDS = 'บันทึกเช็คอินเด็ก';
export const SHEET_TAB_KID_EXTRAS = 'บันทึกเพิ่มเติมเด็ก';
export const SHEET_TAB_CAREGIVERS = 'เข้า-ออกงานพี่เลี้ยง';
export const SHEET_TAB_CAREGIVER_LEAVES = 'แจ้งลางานพี่เลี้ยง';
export const SHEET_TAB_OFF_HOURS = 'นอกเวลางาน';

const UNIFIED_HEADERS = [
  'วันที่',
  'เวลา',
  'กลุ่ม',
  'ประเภทกิจกรรม',
  'ชื่อผู้บันทึก',
  'รายละเอียดหลัก',
  'รายละเอียดเพิ่มเติม / เวลาออกงาน / วันลา',
  'จำนวนเงิน / ค่าปรับ / จำนวนวันลา',
  'สถานะ',
  'วิธีบันทึก / คนแทนกะ',
  'ลิงก์ภาพถ่าย',
  'รหัสอ้างอิง',
];

const CAREGIVER_LEAVE_HEADERS = [
  'วันที่เริ่มลา',
  'ถึงวันที่',
  'ชื่อพี่เลี้ยง',
  'รูปแบบการลา',
  'ประเภทการลา',
  'จำนวนวันลา (หักโควต้า)',
  'รายการวันที่ลาทั้งหมด',
  'เหตุผล',
  'คนแทนกะ',
  'สถานะ',
  'หมายเหตุแอดมิน',
  'รหัสใบลา',
];

const KIDS_HEADERS = [
  'วันที่',
  'เวลา',
  'ชื่อเล่น',
  'ทีม',
  'กิจกรรม / ปุ่มคำสั่ง',
  'วิธีเช็คอิน',
  'สาย (นาที)',
  'ค่าปรับ (บาท)',
  'ส่ง LINE แล้ว',
  'หมายเหตุ',
  'เวลาบันทึก (ISO)',
  'ภาพเช็คอิน',
];

const CAREGIVER_HEADERS = [
  'วันที่',
  'ชื่อพี่เลี้ยง',
  'กะ',
  'เวลาเข้างาน',
  'เวลาออกงาน',
  'รวมเวลา (นาที)',
  'สถานะ',
  'วิธีลงเวลา',
  'แลกกะ',
  'ส่ง LINE แล้ว',
  'หมายเหตุ',
  'ภาพเข้างาน',
  'ภาพออกงาน',
];

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

// Strict in-memory token cache (NEVER persisted to localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initGoogleSheetsAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleSheets(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('ไม่ได้รับสิทธิ์เข้าถึง Google Sheets จากบัญชี Google กรุณาลองใหม่อีกครั้ง');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleSheets(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
}

export function getGoogleSheetsAccessToken(): string | null {
  return cachedAccessToken;
}

export function getCurrentGoogleSheetsUser(): User | null {
  return auth.currentUser;
}

export function parseSpreadsheetIdFromInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }
  return trimmed.replace(/[^a-zA-Z0-9-_]/g, '');
}

export function buildSpreadsheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
}

async function sheetsFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('กรุณาลงชื่อเข้าใช้ด้วย Google ก่อนเชื่อมต่อ Google Sheets');
  }

  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('เซสชัน Google หมดอายุ กรุณากดลงชื่อเข้าใช้ด้วย Google ใหม่อีกครั้ง');
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (json as { error?: { message?: string } })?.error?.message ||
      `Google Sheets API ตอบกลับสถานะ ${res.status}`;
    throw new Error(msg);
  }
  return json as T;
}

/**
 * Creates a brand-new Google Spreadsheet with two pre-formatted tabs:
 * 1) บันทึกเช็คอินเด็ก (Kids routine check-ins)
 * 2) เข้า-ออกงานพี่เลี้ยง (Caregiver clock-in/clock-out logs)
 * Caller MUST present an explicit user confirmation dialog before invoking.
 */
export async function createBaanNongMeeSpreadsheet(
  customTitle?: string
): Promise<{ spreadsheetId: string; spreadsheetUrl: string; title: string }> {
  const title = (customTitle || 'บ้านน้องหมี — บันทึกเวลาเด็กและพี่เลี้ยง').trim();

  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: { properties?: { sheetId?: number; title?: string } }[];
  }>('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    body: JSON.stringify({
      properties: { title, locale: 'th_TH', timeZone: 'Asia/Bangkok' },
      sheets: [
        {
          properties: {
            title: SHEET_TAB_UNIFIED,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: SHEET_TAB_KIDS,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: SHEET_TAB_KID_EXTRAS,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: SHEET_TAB_CAREGIVERS,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: SHEET_TAB_CAREGIVER_LEAVES,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: SHEET_TAB_OFF_HOURS,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const spreadsheetUrl = created.spreadsheetUrl || buildSpreadsheetUrl(spreadsheetId);

  // Write header rows to all tabs inside the single unified spreadsheet
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `'${SHEET_TAB_UNIFIED}'!A1:L1`,
            values: [UNIFIED_HEADERS],
          },
          {
            range: `'${SHEET_TAB_KIDS}'!A1:L1`,
            values: [KIDS_HEADERS],
          },
          {
            range: `'${SHEET_TAB_KID_EXTRAS}'!A1:L1`,
            values: [KID_EXTRAS_HEADERS],
          },
          {
            range: `'${SHEET_TAB_CAREGIVERS}'!A1:M1`,
            values: [CAREGIVER_HEADERS],
          },
          {
            range: `'${SHEET_TAB_CAREGIVER_LEAVES}'!A1:L1`,
            values: [CAREGIVER_LEAVE_HEADERS],
          },
          {
            range: `'${SHEET_TAB_OFF_HOURS}'!A1:M1`,
            values: [OFF_HOURS_HEADERS],
          },
        ],
      }),
    }
  );

  // Apply bold pastel header styling to both tabs
  const sheetIds = (created.sheets ?? [])
    .map((s) => s.properties?.sheetId)
    .filter((id): id is number => typeof id === 'number');

  if (sheetIds.length > 0) {
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: sheetIds.map((sheetId) => ({
            repeatCell: {
              range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.99, green: 0.95, blue: 0.97 },
                  textFormat: { bold: true, foregroundColor: { red: 0.29, green: 0.15, blue: 0.07 } },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          })),
        }),
      }
    ).catch(() => {
      // Non-fatal styling error
    });
  }

  return {
    spreadsheetId,
    spreadsheetUrl,
    title: created.properties?.title || title,
  };
}

async function ensureSheetTabWithHeaders(
  spreadsheetId: string,
  tabName: string,
  headers: string[]
): Promise<void> {
  // Always inspect actual sheet metadata first rather than assuming tab names
  const meta = await sheetsFetch<{
    sheets?: { properties?: { title?: string } }[];
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`
  );

  const existingTitles = (meta.sheets ?? [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));

  if (!existingTitles.includes(tabName)) {
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              addSheet: {
                properties: {
                  title: tabName,
                  gridProperties: { frozenRowCount: 1 },
                },
              },
            },
          ],
        }),
      }
    );

    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
        `'${tabName}'!A1`
      )}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [headers] }),
      }
    );
  }
}

function formatKidLogRow(log: CheckInLog): (string | number)[] {
  const methodThai =
    log.verificationMethod === 'camera'
      ? 'ถ่ายรูปกล้อง barnhem'
      : log.verificationMethod === 'no_pin'
      ? 'กดชื่ออย่างเดียว (NO-PIN)'
      : 'กดชื่อ + PIN';
  const lineThai =
    log.lineDeliveryStatus === 'sent'
      ? 'ส่งแล้ว'
      : log.lineDeliveryStatus === 'failed'
      ? 'ส่งไม่สำเร็จ'
      : '-';

  return [
    log.dateKey,
    log.timeString,
    log.memberNickname,
    TEAM_META[log.memberTeam]?.shortName || log.memberTeam,
    log.actionLabel,
    methodThai,
    log.lateMinutes,
    log.fineAmount,
    lineThai,
    log.note ?? '',
    log.timestamp,
    log.photoDataUrl ? 'มีภาพถ่าย' : '-',
  ];
}

function formatCaregiverLogRow(log: CaregiverShiftLog): (string | number)[] {
  const shiftLabel = CAREGIVER_SHIFTS[log.shiftCode]
    ? `${CAREGIVER_SHIFTS[log.shiftCode].label} (${CAREGIVER_SHIFTS[log.shiftCode].timeRange})`
    : log.shiftCode;
  const methodThai =
    log.verificationMethod === 'camera' || log.photoDataUrl || log.clockOutPhotoDataUrl
      ? 'PIN + กล้อง barnhem'
      : 'ยืนยันด้วย PIN';
  const lineThai =
    log.lineDeliveryStatus === 'sent'
      ? 'ส่งแล้ว'
      : log.lineDeliveryStatus === 'failed'
      ? 'ส่งไม่สำเร็จ'
      : '-';

  return [
    log.dateKey,
    log.caregiverNickname,
    shiftLabel,
    log.clockInTime,
    log.clockOutTime ?? '-',
    log.workedMinutes ?? '',
    log.status === 'on_duty' ? 'กำลังเข้างาน' : 'ออกงานแล้ว',
    methodThai,
    log.isSwapShift ? 'แลกกะ' : 'ตามตาราง',
    lineThai,
    log.note ?? '',
    log.photoDataUrl ? 'มีภาพเข้างาน' : '-',
    log.clockOutPhotoDataUrl ? 'มีภาพออกงาน' : '-',
  ];
}

/**
 * Appends kid check-in logs to the บันทึกเช็คอินเด็ก tab.
 * Caller MUST confirm with user before invoking.
 */
export async function appendKidLogsToGoogleSheet(
  spreadsheetId: string,
  logs: CheckInLog[]
): Promise<number> {
  if (logs.length === 0) return 0;
  await ensureSheetTabWithHeaders(spreadsheetId, SHEET_TAB_KIDS, KIDS_HEADERS);

  const values = logs.map(formatKidLogRow);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `'${SHEET_TAB_KIDS}'!A1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
  return values.length;
}

/**
 * Appends caregiver shift logs to the เข้า-ออกงานพี่เลี้ยง tab.
 * Caller MUST confirm with user before invoking.
 */
export async function appendCaregiverLogsToGoogleSheet(
  spreadsheetId: string,
  logs: CaregiverShiftLog[]
): Promise<number> {
  if (logs.length === 0) return 0;
  await ensureSheetTabWithHeaders(spreadsheetId, SHEET_TAB_CAREGIVERS, CAREGIVER_HEADERS);

  const values = logs.map(formatCaregiverLogRow);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `'${SHEET_TAB_CAREGIVERS}'!A1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
  return values.length;
}

const LEAVE_TYPE_THAI: Record<CaregiverLeaveType, string> = {
  quota_30: 'ใช้วันหยุด 30 วัน',
  personal: 'ลากิจ',
  sick_cert: 'ลาป่วย (มีใบรับรองแพทย์)',
  sick_no_cert: 'ลาป่วย (ไม่มีใบรับรองแพทย์)',
  sudden: 'ลากะทันหัน',
  sick: 'ลาป่วย',
  swap_shift: 'แลกกะ',
  early_exit: 'ลาด่วน 10 วิ (ขอออกก่อนเวลา)',
};

const LEAVE_STATUS_THAI: Record<CaregiverLeaveStatus, string> = {
  pending: 'รออนุมัติ',
  approved: 'อนุมัติแล้ว',
  admin_recorded: 'แอดมินบันทึกแล้ว',
  cancelled: 'ยกเลิกแล้ว',
};

function formatCaregiverLeaveRow(leave: CaregiverLeaveRequest): (string | number)[] {
  const formKindThai = leave.formKind === 'urgent' ? 'ลาเร่งด่วน' : 'ลาล่วงหน้า';
  const periodSuffix =
    leave.formKind === 'urgent' && leave.urgentPeriod === 'half_morning'
      ? ' (ครึ่งเช้า)'
      : leave.formKind === 'urgent' && leave.urgentPeriod === 'from_time' && leave.urgentFromTime
      ? ` (ตั้งแต่ ${leave.urgentFromTime} น.)`
      : '';
  return [
    leave.startDate,
    leave.endDate,
    leave.caregiverNickname,
    `${formKindThai}${periodSuffix}`,
    LEAVE_TYPE_THAI[leave.leaveType] || leave.leaveType,
    leave.quotaDays,
    leave.dates.join(', '),
    leave.reason ?? '',
    leave.replacementCaregiverName ?? '-',
    LEAVE_STATUS_THAI[leave.status] || leave.status,
    leave.adminNote ?? '',
    leave.id,
  ];
}

function formatKidExtraDetailRow(record: KidExtraRecord): (string | number)[] {
  const teamLabel =
    record.memberTeam === 'house'
      ? 'ส่วนกลางบ้าน'
      : TEAM_META[record.memberTeam]?.name || record.memberTeam;

  const detailParts: string[] = [];
  if (record.details) detailParts.push(record.details);
  if (record.temperatureC) detailParts.push(`อุณหภูมิ ${record.temperatureC}°C`);
  if (record.location) detailParts.push(`สถานที่: ${record.location}`);
  if (record.healthNote) detailParts.push(`สุขภาพ: ${record.healthNote}`);

  const sizeParts: string[] = [];
  if (record.shirtSize) sizeParts.push(`เสื้อ ${record.shirtSize}`);
  if (record.pantsSize) sizeParts.push(`กางเกง ${record.pantsSize}`);
  if (record.shoeSize) sizeParts.push(`รองเท้า ${record.shoeSize}`);

  const metricParts: string[] = [];
  if (typeof record.weightKg === 'number') metricParts.push(`${record.weightKg} กก.`);
  if (typeof record.heightCm === 'number') metricParts.push(`${record.heightCm} ซม.`);

  return [
    record.dateKey,
    `${record.timeString} น.`,
    KID_EXTRA_CATEGORY_THAI[record.category] || record.category,
    record.memberNickname,
    teamLabel,
    record.title,
    detailParts.join(' · '),
    typeof record.amountBaht === 'number' ? record.amountBaht : '',
    sizeParts.join(' / '),
    metricParts.join(' / '),
    record.status === 'resolved'
      ? `ดำเนินการแล้ว${record.handledBy ? ` (${record.handledBy})` : ''}`
      : 'รอดำเนินการ',
    record.photoDataUrl ? 'มีภาพแนบ' : '-',
  ];
}

function formatUnifiedKidLogRow(log: CheckInLog): (string | number)[] {
  const methodThai =
    log.verificationMethod === 'camera'
      ? 'กล้อง barnhem'
      : log.verificationMethod === 'no_pin'
      ? 'กดชื่อ (NO-PIN)'
      : 'PIN 4 หลัก';
  const extraParts: string[] = [];
  if (log.lateMinutes > 0) extraParts.push(`สาย ${log.lateMinutes} นาที`);
  if (log.note) extraParts.push(log.note);

  return [
    log.dateKey,
    `${log.timeString} น.`,
    'เด็ก',
    'เช็คอินกิจวัตร',
    `${log.memberNickname} (${TEAM_META[log.memberTeam]?.shortName || log.memberTeam})`,
    log.actionLabel,
    extraParts.join(' · ') || '-',
    log.fineAmount > 0 ? `ค่าปรับ ${log.fineAmount} บ.${log.finePaid ? ' (จ่ายแล้ว)' : ''}` : '-',
    log.lateMinutes > 0 ? `สาย ${log.lateMinutes} นาที` : 'ตรงเวลา',
    methodThai,
    log.photoDataUrl ? 'มีภาพถ่าย' : '-',
    `kid:${log.id}`,
  ];
}

function formatUnifiedKidExtraRow(record: KidExtraRecord): (string | number)[] {
  const extraParts: string[] = [];
  if (record.details) extraParts.push(record.details);
  if (typeof record.temperatureC === 'number') extraParts.push(`ไข้ ${record.temperatureC}°C`);
  if (record.location) extraParts.push(`สถานที่: ${record.location}`);
  if (record.shirtSize || record.pantsSize || record.shoeSize) {
    const s = [
      record.shirtSize ? `เสื้อ ${record.shirtSize}` : '',
      record.pantsSize ? `กางเกง ${record.pantsSize}` : '',
      record.shoeSize ? `รองเท้า ${record.shoeSize}` : '',
    ]
      .filter(Boolean)
      .join(' / ');
    if (s) extraParts.push(s);
  }
  if (typeof record.weightKg === 'number' || typeof record.heightCm === 'number') {
    const m = [
      typeof record.weightKg === 'number' ? `${record.weightKg} กก.` : '',
      typeof record.heightCm === 'number' ? `${record.heightCm} ซม.` : '',
    ]
      .filter(Boolean)
      .join(' / ');
    if (m) extraParts.push(m);
  }
  if (record.healthNote) extraParts.push(record.healthNote);

  return [
    record.dateKey,
    `${record.timeString} น.`,
    'เด็ก',
    `เพิ่มเติม: ${KID_EXTRA_CATEGORY_THAI[record.category] || record.category}`,
    record.memberNickname,
    record.title,
    extraParts.join(' · ') || '-',
    typeof record.amountBaht === 'number' ? `${record.amountBaht} บาท` : '-',
    record.status === 'resolved'
      ? `ดำเนินการแล้ว${record.handledBy ? ` (${record.handledBy})` : ''}`
      : 'รอดำเนินการ',
    record.handledBy ? `ผู้รับเรื่อง: ${record.handledBy}` : '-',
    record.photoDataUrl ? 'มีภาพแนบ' : '-',
    `extra:${record.id}`,
  ];
}

function formatUnifiedCaregiverShiftRow(log: CaregiverShiftLog): (string | number)[] {
  const shiftLabel = CAREGIVER_SHIFTS[log.shiftCode]
    ? `${CAREGIVER_SHIFTS[log.shiftCode].label} (${CAREGIVER_SHIFTS[log.shiftCode].timeRange})`
    : `กะ ${log.shiftCode}`;
  const timeInfo = log.clockOutTime
    ? `เข้า ${log.clockInTime} น. · ออก ${log.clockOutTime} น.${
        typeof log.workedMinutes === 'number'
          ? ` (${Math.floor(log.workedMinutes / 60)} ชม. ${log.workedMinutes % 60} น.)`
          : ''
      }`
    : `เข้างาน ${log.clockInTime} น. (ยังไม่ลงเวลาออก)`;
  const methodThai =
    log.verificationMethod === 'camera' || log.photoDataUrl || log.clockOutPhotoDataUrl
      ? 'PIN + กล้อง barnhem'
      : 'PIN 4 หลัก';

  return [
    log.dateKey,
    `${log.clockInTime} น.`,
    'พี่เลี้ยง',
    'เข้า–ออกงานพี่เลี้ยง',
    log.caregiverNickname,
    `${shiftLabel}${log.isSwapShift ? ' (แลกกะ)' : ''}`,
    `${timeInfo}${log.note ? ` · ${log.note}` : ''}`,
    typeof log.workedMinutes === 'number' ? `${log.workedMinutes} นาที` : '-',
    log.status === 'on_duty' ? 'กำลังเข้างาน' : 'ออกงานแล้ว',
    methodThai,
    log.clockOutPhotoDataUrl || log.photoDataUrl ? 'มีภาพถ่าย' : '-',
    `shift:${log.id}`,
  ];
}

function formatUnifiedCaregiverLeaveRow(leave: CaregiverLeaveRequest): (string | number)[] {
  const leaveTypeText = LEAVE_TYPE_THAI[leave.leaveType] || leave.leaveType;
  const formKindThai = leave.formKind === 'urgent' ? 'ลาเร่งด่วน' : 'ลาล่วงหน้า';
  const dateRangeText =
    leave.startDate === leave.endDate
      ? leave.startDate
      : `${leave.startDate} ถึง ${leave.endDate}`;
  const createdTime = leave.createdAtIso && leave.createdAtIso.length >= 16
    ? `${leave.createdAtIso.slice(11, 16)} น.`
    : '-';

  return [
    leave.startDate,
    createdTime,
    'พี่เลี้ยง',
    `แจ้งลางาน (${formKindThai})`,
    leave.caregiverNickname,
    `${leaveTypeText} (${dateRangeText})`,
    `${leave.reason || '-'}${leave.adminNote ? ` · หมายเหตุ: ${leave.adminNote}` : ''}`,
    `${leave.quotaDays} วัน`,
    LEAVE_STATUS_THAI[leave.status] || leave.status,
    leave.replacementCaregiverName ? `คนแทนกะ: ${leave.replacementCaregiverName}` : '-',
    '-',
    `leave:${leave.id}`,
  ];
}

export async function appendKidExtrasToGoogleSheet(
  spreadsheetId: string,
  records: KidExtraRecord[]
): Promise<number> {
  if (records.length === 0) return 0;
  await ensureSheetTabWithHeaders(spreadsheetId, SHEET_TAB_KID_EXTRAS, KID_EXTRAS_HEADERS);
  const values = records.map(formatKidExtraDetailRow);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `'${SHEET_TAB_KID_EXTRAS}'!A1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
  return values.length;
}

export async function appendCaregiverLeavesToGoogleSheet(
  spreadsheetId: string,
  leaves: CaregiverLeaveRequest[]
): Promise<number> {
  if (leaves.length === 0) return 0;
  await ensureSheetTabWithHeaders(
    spreadsheetId,
    SHEET_TAB_CAREGIVER_LEAVES,
    CAREGIVER_LEAVE_HEADERS
  );
  const values = leaves.map(formatCaregiverLeaveRow);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `'${SHEET_TAB_CAREGIVER_LEAVES}'!A1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
  return values.length;
}

export async function appendUnifiedRecordsToGoogleSheet(
  spreadsheetId: string,
  rows: (string | number)[][]
): Promise<number> {
  if (rows.length === 0) return 0;
  await ensureSheetTabWithHeaders(spreadsheetId, SHEET_TAB_UNIFIED, UNIFIED_HEADERS);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `'${SHEET_TAB_UNIFIED}'!A1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values: rows }),
    }
  );
  return rows.length;
}

const OFF_HOURS_HEADERS = [
  'วันที่',
  'ผู้ปฏิบัติงาน',
  'บทบาท',
  'เวลาเริ่ม',
  'เวลาเสร็จ',
  'รวมเวลา (นาที)',
  'สถานะ',
  'งาน / เหตุผล',
  'วิธียืนยันสิทธิ์',
  'ผู้อนุมัติ / เลขสุ่ม 4 ตัว',
  'ภาพถ่าย',
  'หมายเหตุ',
  'รหัสอ้างอิง',
];

const OFF_HOURS_ROLE_THAI: Record<OffHoursPersonRole, string> = {
  driver: 'คนขับรถ',
  caregiver: 'พี่เลี้ยง',
  member: 'สมาชิก/เด็ก',
  other: 'อื่นๆ',
};

const OFF_HOURS_AUTH_THAI: Record<OffHoursAuthMethod, string> = {
  admin_pin: 'รหัส PIN ผู้จัดการ',
  creator_pin: 'รหัส PIN ผู้สร้าง',
  admin_otp: 'เลขสุ่ม 4 ตัว (ผู้จัดการ)',
  creator_otp: 'เลขสุ่ม 4 ตัว (ผู้สร้าง)',
};

function formatOffHoursDetailRow(log: OffHoursLog): (string | number)[] {
  const roleLabel = OFF_HOURS_ROLE_THAI[log.personRole] || log.personRole;
  const authLabel = OFF_HOURS_AUTH_THAI[log.authMethod] || log.authMethod;
  const approverText =
    log.authOtpCode && (log.authMethod === 'admin_otp' || log.authMethod === 'creator_otp')
      ? `${log.authorizedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ'} (รหัส ${log.authOtpCode})`
      : log.authorizedByRole === 'creator'
      ? 'ผู้สร้าง'
      : 'ผู้จัดการ';

  return [
    log.dateKey,
    log.personName,
    roleLabel,
    `${log.startTime} น.`,
    log.endTime ? `${log.endTime} น.` : '-',
    typeof log.durationMinutes === 'number' ? log.durationMinutes : '',
    log.status === 'active' ? 'กำลังปฏิบัติงาน' : 'เสร็จสิ้นแล้ว',
    log.reason,
    `${authLabel}${log.verificationMethod === 'camera' ? ' + กล้อง barnhem' : ''}`,
    approverText,
    log.photoDataUrl ? 'มีภาพถ่าย' : '-',
    log.note ?? '',
    log.id,
  ];
}

function formatUnifiedOffHoursRow(log: OffHoursLog): (string | number)[] {
  const roleLabel = OFF_HOURS_ROLE_THAI[log.personRole] || log.personRole;
  const authLabel = OFF_HOURS_AUTH_THAI[log.authMethod] || log.authMethod;
  const timeInfo = log.endTime
    ? `เริ่ม ${log.startTime} น. · เสร็จ ${log.endTime} น.${
        typeof log.durationMinutes === 'number'
          ? ` (${Math.floor(log.durationMinutes / 60)} ชม. ${log.durationMinutes % 60} น.)`
          : ''
      }`
    : `เริ่มนอกเวลา ${log.startTime} น.`;

  return [
    log.dateKey,
    `${log.startTime} น.`,
    `นอกเวลางาน (${roleLabel})`,
    'นอกเวลางาน',
    log.personName,
    log.reason,
    `${timeInfo}${log.note ? ` · ${log.note}` : ''}`,
    typeof log.durationMinutes === 'number' ? `${log.durationMinutes} นาที` : '-',
    log.status === 'active' ? 'กำลังปฏิบัติงาน' : 'เสร็จสิ้นแล้ว',
    `${authLabel}${log.authOtpCode ? ` (${log.authOtpCode})` : ''}`,
    log.photoDataUrl ? 'มีภาพถ่าย' : '-',
    `offhours:${log.id}`,
  ];
}

export async function appendOffHoursLogsToGoogleSheet(
  spreadsheetId: string,
  logs: OffHoursLog[]
): Promise<number> {
  if (logs.length === 0) return 0;
  await ensureSheetTabWithHeaders(spreadsheetId, SHEET_TAB_OFF_HOURS, OFF_HOURS_HEADERS);
  const values = logs.map(formatOffHoursDetailRow);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `'${SHEET_TAB_OFF_HOURS}'!A1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
  return values.length;
}

function formatOffHoursSummaryDetailRow(sum: OffHoursDailySummary): (string | number)[] {
  const roleLabel = OFF_HOURS_ROLE_THAI[sum.personRole] || sum.personRole;
  const authLabel = OFF_HOURS_AUTH_THAI[sum.authMethod] || sum.authMethod;
  const approverText =
    sum.authOtpCode && (sum.authMethod === 'admin_otp' || sum.authMethod === 'creator_otp')
      ? `${sum.authorizedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ'} (รหัส ${sum.authOtpCode})`
      : sum.authorizedByRole === 'creator'
      ? 'ผู้สร้าง'
      : 'ผู้จัดการ';
  const hrs = Math.floor(sum.totalMinutes / 60);
  const mins = sum.totalMinutes % 60;

  return [
    sum.dateKey,
    sum.personName,
    roleLabel,
    `สรุป ${sum.sessionCount} รอบ`,
    `ยึดค่า ${sum.lockedTime} น.`,
    sum.totalMinutes,
    `สรุปเวลายึดค่าแล้ว (${hrs} ชม. ${mins} น.)`,
    `สรุปเวลานอกเวลางานประจำวัน (${sum.sessionCount} รอบ)`,
    authLabel,
    approverText,
    '-',
    sum.note ?? '',
    sum.id,
  ];
}

function formatUnifiedOffHoursSummaryRow(sum: OffHoursDailySummary): (string | number)[] {
  const roleLabel = OFF_HOURS_ROLE_THAI[sum.personRole] || sum.personRole;
  const authLabel = OFF_HOURS_AUTH_THAI[sum.authMethod] || sum.authMethod;
  const hrs = Math.floor(sum.totalMinutes / 60);
  const mins = sum.totalMinutes % 60;

  return [
    sum.dateKey,
    `${sum.lockedTime} น.`,
    `สรุปนอกเวลางาน (${roleLabel})`,
    'สรุปเวลายึดค่าประจำวัน',
    sum.personName,
    `สรุป ${sum.sessionCount} รอบ (${hrs} ชม. ${mins} น.)`,
    `ยึดค่าเวลา ${sum.lockedTime} น.${sum.note ? ` · ${sum.note}` : ''}`,
    `${sum.totalMinutes} นาที`,
    'สรุปเวลายึดค่าแล้ว',
    `${authLabel}${sum.authOtpCode ? ` (${sum.authOtpCode})` : ''}`,
    '-',
    `ohsum:${sum.id}`,
  ];
}

export async function appendOffHoursDailySummariesToGoogleSheet(
  spreadsheetId: string,
  summaries: OffHoursDailySummary[]
): Promise<number> {
  if (summaries.length === 0) return 0;
  await ensureSheetTabWithHeaders(spreadsheetId, SHEET_TAB_OFF_HOURS, OFF_HOURS_HEADERS);
  const values = summaries.map(formatOffHoursSummaryDetailRow);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      `'${SHEET_TAB_OFF_HOURS}'!A1`
    )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    }
  );
  return values.length;
}

export function buildAllUnifiedRows(data: {
  kidLogs: CheckInLog[];
  kidExtras: KidExtraRecord[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  offHoursLogs?: OffHoursLog[];
  offHoursSummaries?: OffHoursDailySummary[];
}): (string | number)[][] {
  const combined: { sortKey: string; row: (string | number)[] }[] = [];
  data.kidLogs.forEach((l) =>
    combined.push({
      sortKey: `${l.dateKey}T${l.timeString}`,
      row: formatUnifiedKidLogRow(l),
    })
  );
  data.kidExtras.forEach((r) =>
    combined.push({
      sortKey: `${r.dateKey}T${r.timeString}`,
      row: formatUnifiedKidExtraRow(r),
    })
  );
  data.caregiverLogs.forEach((c) =>
    combined.push({
      sortKey: `${c.dateKey}T${c.clockInTime}`,
      row: formatUnifiedCaregiverShiftRow(c),
    })
  );
  data.caregiverLeaves.forEach((lv) =>
    combined.push({
      sortKey: `${lv.startDate}T00:00`,
      row: formatUnifiedCaregiverLeaveRow(lv),
    })
  );
  (data.offHoursLogs ?? []).forEach((oh) =>
    combined.push({
      sortKey: `${oh.dateKey}T${oh.startTime}`,
      row: formatUnifiedOffHoursRow(oh),
    })
  );
  (data.offHoursSummaries ?? []).forEach((sum) =>
    combined.push({
      sortKey: `${sum.dateKey}T${sum.lockedTime}`,
      row: formatUnifiedOffHoursSummaryRow(sum),
    })
  );
  combined.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  return combined.map((c) => c.row);
}

export function isValidAppsScriptWebhookUrl(raw: string): boolean {
  return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,180}\/exec$/.test(
    raw.trim()
  );
}

export interface SharedSheetConfigStatus {
  configured: boolean;
  source: 'saved' | 'env' | 'none';
  sheetViewUrl: string;
  sheetTitle: string;
}

export async function fetchSharedSheetConfig(): Promise<SharedSheetConfigStatus> {
  try {
    const res = await fetch('/api/sheets/config');
    if (!res.ok) {
      return { configured: false, source: 'none', sheetViewUrl: '', sheetTitle: '' };
    }
    const data = (await res.json()) as Partial<SharedSheetConfigStatus>;
    return {
      configured: Boolean(data.configured),
      source: data.source === 'saved' || data.source === 'env' ? data.source : 'none',
      sheetViewUrl: typeof data.sheetViewUrl === 'string' ? data.sheetViewUrl : '',
      sheetTitle: typeof data.sheetTitle === 'string' ? data.sheetTitle : '',
    };
  } catch {
    return { configured: false, source: 'none', sheetViewUrl: '', sheetTitle: '' };
  }
}

export async function saveSharedSheetConfigOnServer(
  adminPin: string,
  payload: { webhookUrl: string; sheetViewUrl?: string; sheetTitle?: string }
): Promise<{ ok: boolean; configured: boolean; message: string }> {
  try {
    const res = await fetch('/api/sheets/config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': adminPin,
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      configured?: boolean;
      message?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      configured: Boolean(data.configured),
      message: data.message || (res.ok ? 'บันทึกสำเร็จ' : 'บันทึกไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, configured: false, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

export async function testSharedSheetWebhook(
  adminPin: string,
  webhookUrl?: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch('/api/sheets/webhook-test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-pin': adminPin,
      },
      body: JSON.stringify({ webhookUrl: (webhookUrl || '').trim() }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    return {
      ok: Boolean(res.ok && data.ok),
      message: data.message || (res.ok ? 'ทดสอบส่งข้อมูลสำเร็จ' : 'ทดสอบส่งข้อมูลไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

export interface SheetWebhookPushResult {
  ok: boolean;
  appended: number;
  photosSaved?: number;
  scriptVersion?: number;
  needsScriptUpdateForPhotos?: boolean;
  needsScriptUpdateForUnified?: boolean;
  message: string;
}

interface SheetPhotoUploadItem {
  rowIndex: number;
  columnIndex: number;
  fileName: string;
  dataUrl: string;
}

function safeFileSegment(input: string): string {
  return (input || 'barnhem')
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/_+/g, '_')
    .slice(0, 32);
}

/**
 * Zero-login auto-push to a shared Google Sheet via Google Apps Script Web App URL.
 * Works from any caregiver's or kid's phone without requiring Gmail sign-in!
 * Supports uploading framed check-in photos directly into Google Drive and linking them in the Sheet.
 */
export async function pushKidLogsViaWebhook(
  webhookUrl: string,
  logs: CheckInLog[],
  fullPhotoByLogId?: Record<string, string>
): Promise<SheetWebhookPushResult> {
  if (logs.length === 0) return { ok: true, appended: 0, message: 'ไม่มีรายการใหม่' };
  const photos: SheetPhotoUploadItem[] = [];
  logs.forEach((log, idx) => {
    const photoUrl = fullPhotoByLogId?.[log.id] || log.photoDataUrl;
    if (photoUrl && photoUrl.startsWith('data:image/')) {
      photos.push({
        rowIndex: idx,
        columnIndex: 11, // Column L: ภาพเช็คอิน
        fileName: `kid_${log.dateKey}_${safeFileSegment(log.memberNickname)}_${log.timeString.replace(':', '')}.jpg`,
        dataUrl: photoUrl,
      });
    }
  });

  try {
    const res = await fetch('/api/sheets/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: webhookUrl.trim(),
        tabName: SHEET_TAB_KIDS,
        headers: KIDS_HEADERS,
        rows: logs.map(formatKidLogRow),
        photos,
        mode: 'kid_checkin',
        unifiedTabName: SHEET_TAB_UNIFIED,
        unifiedHeaders: UNIFIED_HEADERS,
        unifiedRows: logs.map(formatUnifiedKidLogRow),
        unifiedPhotoColumnIndex: 10,
        unifiedKeyColumnIndex: 11,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<SheetWebhookPushResult>;
    return {
      ok: Boolean(res.ok && data.ok),
      appended: data.appended ?? 0,
      photosSaved: data.photosSaved ?? 0,
      scriptVersion: data.scriptVersion,
      needsScriptUpdateForPhotos: Boolean(data.needsScriptUpdateForPhotos),
      needsScriptUpdateForUnified: Boolean(data.needsScriptUpdateForUnified),
      message: data.message || (res.ok ? 'ส่งข้อมูลแล้ว' : 'ส่งข้อมูลไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, appended: 0, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

const KID_EXTRAS_HEADERS = [
  'วันที่',
  'เวลา',
  'หมวดหมู่',
  'ชื่อเล่น',
  'ทีม',
  'หัวข้อ / รายการ',
  'รายละเอียด / อาการ / สถานที่',
  'จำนวนเงิน (บาท)',
  'ไซส์เสื้อ / กางเกง / รองเท้า',
  'น้ำหนัก (กก.) / ส่วนสูง (ซม.)',
  'สถานะ',
  'ภาพแนบ',
];

const KID_EXTRA_CATEGORY_THAI: Record<KidExtraCategory, string> = {
  illness: 'แจ้งเจ็บป่วย',
  lost_item: 'แจ้งของหาย',
  purchase_request: 'เบิกซื้อของ/ใบเสร็จ',
  receipt: 'ใบเสร็จต่างๆ',
  clothing_size: 'อัพเดทไซส์เสื้อผ้ารองเท้า',
  health_metrics: 'อัพเดทสุขภาพ น้ำหนัก ส่วนสูง',
};

export async function pushKidExtraRecordViaWebhook(
  webhookUrl: string,
  record: KidExtraRecord,
  sheetPhotoDataUrl?: string
): Promise<SheetWebhookPushResult> {
  return pushKidExtrasBatchViaWebhook(
    webhookUrl,
    [record],
    sheetPhotoDataUrl ? { [record.id]: sheetPhotoDataUrl } : undefined
  );
}

export async function pushKidExtrasBatchViaWebhook(
  webhookUrl: string,
  records: KidExtraRecord[],
  fullPhotoByRecordId?: Record<string, string>
): Promise<SheetWebhookPushResult> {
  if (records.length === 0) return { ok: true, appended: 0, message: 'ไม่มีรายการใหม่' };
  const photos: SheetPhotoUploadItem[] = [];
  records.forEach((record, idx) => {
    const photoUrl = fullPhotoByRecordId?.[record.id] || record.photoDataUrl;
    if (photoUrl && photoUrl.startsWith('data:image/')) {
      photos.push({
        rowIndex: idx,
        columnIndex: 11, // Column L: ภาพแนบ
        fileName: `extra_${record.category}_${record.dateKey}_${safeFileSegment(record.memberNickname)}.jpg`,
        dataUrl: photoUrl,
      });
    }
  });

  try {
    const res = await fetch('/api/sheets/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: webhookUrl.trim(),
        tabName: SHEET_TAB_KID_EXTRAS,
        headers: KID_EXTRAS_HEADERS,
        rows: records.map(formatKidExtraDetailRow),
        photos,
        mode: 'kid_extra',
        unifiedTabName: SHEET_TAB_UNIFIED,
        unifiedHeaders: UNIFIED_HEADERS,
        unifiedRows: records.map(formatUnifiedKidExtraRow),
        unifiedPhotoColumnIndex: 10,
        unifiedKeyColumnIndex: 11,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<SheetWebhookPushResult>;
    return {
      ok: Boolean(res.ok && data.ok),
      appended: data.appended ?? 0,
      photosSaved: data.photosSaved ?? 0,
      scriptVersion: data.scriptVersion,
      needsScriptUpdateForPhotos: Boolean(data.needsScriptUpdateForPhotos),
      needsScriptUpdateForUnified: Boolean(data.needsScriptUpdateForUnified),
      message: data.message || (res.ok ? 'ส่งข้อมูลแล้ว' : 'ส่งข้อมูลไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, appended: 0, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

export async function pushCaregiverLogsViaWebhook(
  webhookUrl: string,
  logs: CaregiverShiftLog[],
  options?: {
    mode?: 'caregiver_clock_in' | 'caregiver_clock_out';
    fullInPhotoByLogId?: Record<string, string>;
    fullOutPhotoByLogId?: Record<string, string>;
  }
): Promise<SheetWebhookPushResult> {
  if (logs.length === 0) return { ok: true, appended: 0, message: 'ไม่มีรายการใหม่' };

  const photos: SheetPhotoUploadItem[] = [];
  logs.forEach((log, idx) => {
    const inPhoto = options?.fullInPhotoByLogId?.[log.id] || log.photoDataUrl;
    const outPhoto = options?.fullOutPhotoByLogId?.[log.id] || log.clockOutPhotoDataUrl;
    if (inPhoto && inPhoto.startsWith('data:image/') && options?.mode !== 'caregiver_clock_out') {
      photos.push({
        rowIndex: idx,
        columnIndex: 11, // Column L: ภาพเข้างาน
        fileName: `cg_in_${log.dateKey}_${safeFileSegment(log.caregiverNickname)}_${log.clockInTime.replace(':', '')}.jpg`,
        dataUrl: inPhoto,
      });
    }
    if (outPhoto && outPhoto.startsWith('data:image/')) {
      photos.push({
        rowIndex: idx,
        columnIndex: 12, // Column M: ภาพออกงาน
        fileName: `cg_out_${log.dateKey}_${safeFileSegment(log.caregiverNickname)}_${(log.clockOutTime || 'out').replace(':', '')}.jpg`,
        dataUrl: outPhoto,
      });
    }
  });

  const upsertKeys = logs.map((log) => ({
    dateKey: log.dateKey,
    name: log.caregiverNickname,
    clockInTime: log.clockInTime,
  }));

  try {
    const res = await fetch('/api/sheets/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: webhookUrl.trim(),
        tabName: SHEET_TAB_CAREGIVERS,
        headers: CAREGIVER_HEADERS,
        rows: logs.map(formatCaregiverLogRow),
        photos,
        mode: options?.mode,
        upsertKeys,
        unifiedTabName: SHEET_TAB_UNIFIED,
        unifiedHeaders: UNIFIED_HEADERS,
        unifiedRows: logs.map(formatUnifiedCaregiverShiftRow),
        unifiedPhotoColumnIndex: 10,
        unifiedKeyColumnIndex: 11,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<SheetWebhookPushResult>;
    return {
      ok: Boolean(res.ok && data.ok),
      appended: data.appended ?? 0,
      photosSaved: data.photosSaved ?? 0,
      scriptVersion: data.scriptVersion,
      needsScriptUpdateForPhotos: Boolean(data.needsScriptUpdateForPhotos),
      needsScriptUpdateForUnified: Boolean(data.needsScriptUpdateForUnified),
      message: data.message || (res.ok ? 'ส่งข้อมูลแล้ว' : 'ส่งข้อมูลไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, appended: 0, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

export async function pushCaregiverLeavesViaWebhook(
  webhookUrl: string,
  leaves: CaregiverLeaveRequest[]
): Promise<SheetWebhookPushResult> {
  if (leaves.length === 0) return { ok: true, appended: 0, message: 'ไม่มีรายการแจ้งลา' };
  try {
    const res = await fetch('/api/sheets/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: webhookUrl.trim(),
        tabName: SHEET_TAB_CAREGIVER_LEAVES,
        headers: CAREGIVER_LEAVE_HEADERS,
        rows: leaves.map(formatCaregiverLeaveRow),
        mode: 'caregiver_leave',
        detailKeyColumnIndex: 11, // Column L: รหัสใบลา (upsert in place when status updates!)
        unifiedTabName: SHEET_TAB_UNIFIED,
        unifiedHeaders: UNIFIED_HEADERS,
        unifiedRows: leaves.map(formatUnifiedCaregiverLeaveRow),
        unifiedKeyColumnIndex: 11,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<SheetWebhookPushResult>;
    return {
      ok: Boolean(res.ok && data.ok),
      appended: data.appended ?? 0,
      photosSaved: data.photosSaved ?? 0,
      scriptVersion: data.scriptVersion,
      needsScriptUpdateForPhotos: Boolean(data.needsScriptUpdateForPhotos),
      needsScriptUpdateForUnified: Boolean(data.needsScriptUpdateForUnified),
      message: data.message || (res.ok ? 'ส่งข้อมูลแจ้งลาแล้ว' : 'ส่งข้อมูลแจ้งลาไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, appended: 0, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

export async function pushOffHoursLogsViaWebhook(
  webhookUrl: string,
  logs: OffHoursLog[],
  fullPhotoByLogId?: Record<string, string>
): Promise<SheetWebhookPushResult> {
  if (logs.length === 0) return { ok: true, appended: 0, message: 'ไม่มีรายการนอกเวลางาน' };
  const photos: SheetPhotoUploadItem[] = [];
  logs.forEach((log, idx) => {
    const photoUrl = fullPhotoByLogId?.[log.id] || log.photoDataUrl;
    if (photoUrl && photoUrl.startsWith('data:image/')) {
      photos.push({
        rowIndex: idx,
        columnIndex: 10, // Column K: ภาพถ่าย
        fileName: `offhours_${log.dateKey}_${safeFileSegment(log.personName)}_${log.startTime.replace(':', '')}.jpg`,
        dataUrl: photoUrl,
      });
    }
  });

  try {
    const res = await fetch('/api/sheets/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: webhookUrl.trim(),
        tabName: SHEET_TAB_OFF_HOURS,
        headers: OFF_HOURS_HEADERS,
        rows: logs.map(formatOffHoursDetailRow),
        photos,
        mode: 'off_hours',
        detailKeyColumnIndex: 12, // Column M: รหัสอ้างอิง
        unifiedTabName: SHEET_TAB_UNIFIED,
        unifiedHeaders: UNIFIED_HEADERS,
        unifiedRows: logs.map(formatUnifiedOffHoursRow),
        unifiedPhotoColumnIndex: 10,
        unifiedKeyColumnIndex: 11,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<SheetWebhookPushResult>;
    return {
      ok: Boolean(res.ok && data.ok),
      appended: data.appended ?? 0,
      photosSaved: data.photosSaved ?? 0,
      scriptVersion: data.scriptVersion,
      needsScriptUpdateForPhotos: Boolean(data.needsScriptUpdateForPhotos),
      needsScriptUpdateForUnified: Boolean(data.needsScriptUpdateForUnified),
      message: data.message || (res.ok ? 'ส่งข้อมูลนอกเวลางานแล้ว' : 'ส่งข้อมูลนอกเวลางานไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, appended: 0, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

export async function pushOffHoursDailySummariesViaWebhook(
  webhookUrl: string,
  summaries: OffHoursDailySummary[]
): Promise<SheetWebhookPushResult> {
  if (summaries.length === 0) return { ok: true, appended: 0, message: 'ไม่มีสรุปเวลายึดค่าใหม่' };
  try {
    const res = await fetch('/api/sheets/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: webhookUrl.trim(),
        tabName: SHEET_TAB_OFF_HOURS,
        headers: OFF_HOURS_HEADERS,
        rows: summaries.map(formatOffHoursSummaryDetailRow),
        photos: [],
        mode: 'off_hours',
        detailKeyColumnIndex: 12, // Column M: รหัสอ้างอิง (upsert summary in place)
        unifiedTabName: SHEET_TAB_UNIFIED,
        unifiedHeaders: UNIFIED_HEADERS,
        unifiedRows: summaries.map(formatUnifiedOffHoursSummaryRow),
        unifiedPhotoColumnIndex: 10,
        unifiedKeyColumnIndex: 11,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<SheetWebhookPushResult>;
    return {
      ok: Boolean(res.ok && data.ok),
      appended: data.appended ?? 0,
      photosSaved: data.photosSaved ?? 0,
      scriptVersion: data.scriptVersion,
      needsScriptUpdateForPhotos: Boolean(data.needsScriptUpdateForPhotos),
      needsScriptUpdateForUnified: Boolean(data.needsScriptUpdateForUnified),
      message:
        data.message ||
        (res.ok ? 'ส่งสรุปเวลายึดค่านอกเวลางานแล้ว' : 'ส่งสรุปเวลายึดค่าไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, appended: 0, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

/**
 * Safely backfills/upserts ALL historical records (kids check-ins, kid extras, caregiver shifts, leaves & off-hours)
 * into the single Master Unified Sheet tab ("รวมทุกรายการบ้านน้องหมี") using unique reference keys
 * so existing rows in detail tabs are never duplicated.
 */
export async function pushUnifiedMasterViaWebhook(
  webhookUrl: string,
  data: {
    kidLogs: CheckInLog[];
    kidExtras: KidExtraRecord[];
    caregiverLogs: CaregiverShiftLog[];
    caregiverLeaves: CaregiverLeaveRequest[];
    offHoursLogs?: OffHoursLog[];
    offHoursSummaries?: OffHoursDailySummary[];
  }
): Promise<SheetWebhookPushResult> {
  const unifiedRows = buildAllUnifiedRows(data);
  if (unifiedRows.length === 0) {
    return { ok: true, appended: 0, message: 'ยังไม่มีรายการสำหรับรวบรวม' };
  }
  try {
    const res = await fetch('/api/sheets/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: webhookUrl.trim(),
        tabName: SHEET_TAB_UNIFIED,
        headers: UNIFIED_HEADERS,
        rows: [],
        mode: 'unified_sync',
        unifiedTabName: SHEET_TAB_UNIFIED,
        unifiedHeaders: UNIFIED_HEADERS,
        unifiedRows,
        unifiedPhotoColumnIndex: 10,
        unifiedKeyColumnIndex: 11,
      }),
    });
    const parsed = (await res.json().catch(() => ({}))) as Partial<SheetWebhookPushResult>;
    return {
      ok: Boolean(res.ok && parsed.ok),
      appended: parsed.appended ?? unifiedRows.length,
      photosSaved: parsed.photosSaved ?? 0,
      scriptVersion: parsed.scriptVersion,
      needsScriptUpdateForPhotos: Boolean(parsed.needsScriptUpdateForPhotos),
      needsScriptUpdateForUnified: Boolean(parsed.needsScriptUpdateForUnified),
      message: parsed.message || (res.ok ? 'รวบรวมข้อมูลเข้าแท็บรวมเรียบร้อยแล้ว' : 'รวบรวมข้อมูลไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, appended: 0, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

/**
 * Ready-to-paste Google Apps Script v3 code for the user's unified Google Sheet.
 * Supports:
 * 1. Keeping EVERYTHING in ONE Google Sheet file:
 *    - Master Unified Tab "รวมทุกรายการบ้านน้องหมี" (every kid check-in, kid extra, caregiver shift & leave in 1 sheet!)
 *    - Plus 4 organized detail tabs: บันทึกเช็คอินเด็ก, บันทึกเพิ่มเติมเด็ก, เข้า-ออกงานพี่เลี้ยง, แจ้งลางานพี่เลี้ยง
 * 2. Uploading photos ONCE to Google Drive folder "ภาพเช็คอินบ้านน้องหมี" and putting clickable links in both tabs
 * 3. Smart upsert on clock-out, leave status updates, and sync-all so rows never duplicate
 * Paste in Extensions -> Apps Script -> Deploy -> Web App (Execute as: Me, Who has access: Anyone).
 */
export const BAAN_NONG_MEE_APPS_SCRIPT = `function getOrCreatePhotoFolder_() {
  var folderName = 'ภาพเช็คอินบ้านน้องหมี';
  var folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(folderName);
}

function savePhotoDataUrlToDrive_(dataUrl, fileName) {
  var match = /^data:(image\\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl || '');
  if (!match) return '';
  var mimeType = match[1];
  var bytes = Utilities.base64Decode(match[2]);
  var blob = Utilities.newBlob(bytes, mimeType, fileName || ('barnhem_' + Date.now() + '.jpg'));
  var folder = getOrCreatePhotoFolder_();
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // Keep private Drive link if domain policy restricts link sharing
  }
  return file.getUrl();
}

function ensureHeaders_(sheet, headers) {
  if (!headers || headers.length === 0) return;
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    return;
  }
  var existingCols = sheet.getLastColumn();
  if (existingCols < headers.length) {
    sheet.getRange(1, existingCols + 1, 1, headers.length - existingCols)
      .setValues([headers.slice(existingCols)]);
  }
}

function upsertRowsByKey_(sheet, headers, rows, keyColIdx, photoColIdx) {
  if (!rows || rows.length === 0) return { appended: 0, updated: 0 };
  var maxCols = Math.max(headers.length || 0, rows[0].length || 0);
  var existingMap = {};
  var existingRows = [];
  if (sheet.getLastRow() > 1 && typeof keyColIdx === 'number' && keyColIdx >= 0) {
    existingRows = sheet.getRange(2, 1, sheet.getLastRow() - 1, Math.max(sheet.getLastColumn(), maxCols)).getDisplayValues();
    for (var r = 0; r < existingRows.length; r++) {
      var k = String(existingRows[r][keyColIdx] || '').trim();
      if (k) existingMap[k] = r + 2;
    }
  }
  var appended = 0;
  var updated = 0;
  var toAppend = [];
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i].slice();
    while (row.length < maxCols) row.push('');
    var rowKey = (typeof keyColIdx === 'number' && keyColIdx >= 0) ? String(row[keyColIdx] || '').trim() : '';
    var matchSheetRow = rowKey && existingMap[rowKey] ? existingMap[rowKey] : -1;
    if (matchSheetRow > 0) {
      if (typeof photoColIdx === 'number' && photoColIdx >= 0) {
        var prevPhoto = String(existingRows[matchSheetRow - 2][photoColIdx] || '').trim();
        var nextPhoto = String(row[photoColIdx] || '').trim();
        if (prevPhoto.indexOf('http') === 0 && nextPhoto.indexOf('http') !== 0) {
          row[photoColIdx] = prevPhoto;
        }
      }
      sheet.getRange(matchSheetRow, 1, 1, row.length).setValues([row]);
      updated++;
    } else {
      toAppend.push(row);
    }
  }
  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, maxCols).setValues(toAppend);
    appended = toAppend.length;
  }
  return { appended: appended, updated: updated };
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tabName = payload.tabName || 'บันทึกเช็คอินเด็ก';
    var headers = payload.headers || [];
    var rows = payload.rows || [];
    var photos = payload.photos || [];
    var mode = payload.mode || '';
    var upsertKeys = payload.upsertKeys || [];
    var detailKeyColumnIndex = payload.detailKeyColumnIndex;
    var unifiedTabName = payload.unifiedTabName || '';
    var unifiedHeaders = payload.unifiedHeaders || [];
    var unifiedRows = payload.unifiedRows || [];
    var unifiedPhotoColumnIndex = payload.unifiedPhotoColumnIndex;
    var unifiedKeyColumnIndex = payload.unifiedKeyColumnIndex;
    var photosSaved = 0;

    var sheet = null;
    if (rows.length > 0) {
      sheet = ss.getSheetByName(tabName);
      if (!sheet) {
        sheet = ss.insertSheet(tabName);
      }
      ensureHeaders_(sheet, headers);
    }

    // Upload incoming photos ONCE to Google Drive and put clickable Drive URLs into both detail & unified rows
    for (var p = 0; p < photos.length; p++) {
      var item = photos[p];
      if (!item || typeof item.rowIndex !== 'number' || typeof item.columnIndex !== 'number') continue;
      if (!rows[item.rowIndex]) continue;
      var driveUrl = savePhotoDataUrlToDrive_(item.dataUrl, item.fileName);
      if (driveUrl) {
        while (rows[item.rowIndex].length <= item.columnIndex) {
          rows[item.rowIndex].push('');
        }
        rows[item.rowIndex][item.columnIndex] = driveUrl;
        if (unifiedRows[item.rowIndex] && typeof unifiedPhotoColumnIndex === 'number') {
          while (unifiedRows[item.rowIndex].length <= unifiedPhotoColumnIndex) {
            unifiedRows[item.rowIndex].push('');
          }
          var existingUnifiedPhoto = String(unifiedRows[item.rowIndex][unifiedPhotoColumnIndex] || '');
          unifiedRows[item.rowIndex][unifiedPhotoColumnIndex] =
            existingUnifiedPhoto.indexOf('http') === 0 ? (existingUnifiedPhoto + ' | ' + driveUrl) : driveUrl;
        }
        photosSaved++;
      }
    }

    var appended = 0;
    var updated = 0;

    if (mode === 'caregiver_clock_out' && rows.length > 0 && sheet.getLastRow() > 1) {
      var existingValues = sheet.getRange(2, 1, sheet.getLastRow() - 1, Math.max(sheet.getLastColumn(), rows[0].length)).getDisplayValues();
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var key = upsertKeys[i] || {};
        var matchedSheetRow = -1;
        for (var r = existingValues.length - 1; r >= 0; r--) {
          var exDate = String(existingValues[r][0] || '').trim();
          var exName = String(existingValues[r][1] || '').trim();
          var exIn = String(existingValues[r][3] || '').trim();
          if (exDate === String(key.dateKey || row[0]).trim() &&
              exName === String(key.name || row[1]).trim() &&
              exIn === String(key.clockInTime || row[3]).trim()) {
            matchedSheetRow = r + 2;
            var prevInPhoto = String(existingValues[r][11] || '').trim();
            if (prevInPhoto && prevInPhoto.indexOf('http') === 0 && String(row[11] || '').indexOf('http') !== 0) {
              row[11] = prevInPhoto;
            }
            break;
          }
        }
        if (matchedSheetRow > 0) {
          sheet.getRange(matchedSheetRow, 1, 1, row.length).setValues([row]);
          updated++;
        } else {
          sheet.getRange(sheet.getLastRow() + 1, 1, 1, row.length).setValues([row]);
          appended++;
        }
      }
    } else if (typeof detailKeyColumnIndex === 'number' && rows.length > 0) {
      var detailRes = upsertRowsByKey_(sheet, headers, rows, detailKeyColumnIndex, -1);
      appended = detailRes.appended;
      updated = detailRes.updated;
    } else if (rows.length > 0) {
      var maxCols = headers.length || rows[0].length;
      var normalized = rows.map(function(row) {
        var copy = row.slice();
        while (copy.length < maxCols) copy.push('');
        return copy;
      });
      sheet.getRange(sheet.getLastRow() + 1, 1, normalized.length, maxCols).setValues(normalized);
      appended = normalized.length;
    }

    // Also upsert into the single Master Unified Sheet tab ("รวมทุกรายการบ้านน้องหมี")
    if (unifiedTabName && unifiedRows.length > 0) {
      var unifiedSheet = ss.getSheetByName(unifiedTabName);
      if (!unifiedSheet) {
        unifiedSheet = ss.insertSheet(unifiedTabName, 0);
      }
      ensureHeaders_(unifiedSheet, unifiedHeaders);
      upsertRowsByKey_(unifiedSheet, unifiedHeaders, unifiedRows, unifiedKeyColumnIndex, unifiedPhotoColumnIndex);
    }

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      scriptVersion: 3,
      appended: appended,
      updated: updated,
      photosSaved: photosSaved
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      scriptVersion: 3,
      error: String(err)
    })).setMimeType(ContentService.MimeType.JSON);
  }
}`;


