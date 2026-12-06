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
import { CaregiverShiftLog, CheckInLog } from '../types/routine';
import { CAREGIVER_SHIFTS } from '../utils/caregiverSchedule';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

export const SHEET_TAB_KIDS = 'บันทึกเช็คอินเด็ก';
export const SHEET_TAB_CAREGIVERS = 'เข้า-ออกงานพี่เลี้ยง';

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
            title: SHEET_TAB_KIDS,
            gridProperties: { frozenRowCount: 1 },
          },
        },
        {
          properties: {
            title: SHEET_TAB_CAREGIVERS,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const spreadsheetUrl = created.spreadsheetUrl || buildSpreadsheetUrl(spreadsheetId);

  // Write header rows to both tabs
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: `'${SHEET_TAB_KIDS}'!A1:K1`,
            values: [KIDS_HEADERS],
          },
          {
            range: `'${SHEET_TAB_CAREGIVERS}'!A1:K1`,
            values: [CAREGIVER_HEADERS],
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
  ];
}

function formatCaregiverLogRow(log: CaregiverShiftLog): (string | number)[] {
  const shiftLabel = CAREGIVER_SHIFTS[log.shiftCode]
    ? `${CAREGIVER_SHIFTS[log.shiftCode].label} (${CAREGIVER_SHIFTS[log.shiftCode].timeRange})`
    : log.shiftCode;
  const methodThai =
    log.verificationMethod === 'camera' ? 'PIN + กล้อง barnhem' : 'ยืนยันด้วย PIN';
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

/**
 * Zero-login auto-push to a shared Google Sheet via Google Apps Script Web App URL.
 * Works from any caregiver's or kid's phone without requiring Gmail sign-in!
 */
export async function pushKidLogsViaWebhook(
  webhookUrl: string,
  logs: CheckInLog[]
): Promise<{ ok: boolean; appended: number; message: string }> {
  if (logs.length === 0) return { ok: true, appended: 0, message: 'ไม่มีรายการใหม่' };
  try {
    const res = await fetch('/api/sheets/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: webhookUrl.trim(),
        tabName: SHEET_TAB_KIDS,
        headers: KIDS_HEADERS,
        rows: logs.map(formatKidLogRow),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      appended?: number;
      message?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      appended: data.appended ?? 0,
      message: data.message || (res.ok ? 'ส่งข้อมูลแล้ว' : 'ส่งข้อมูลไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, appended: 0, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

export async function pushCaregiverLogsViaWebhook(
  webhookUrl: string,
  logs: CaregiverShiftLog[]
): Promise<{ ok: boolean; appended: number; message: string }> {
  if (logs.length === 0) return { ok: true, appended: 0, message: 'ไม่มีรายการใหม่' };
  try {
    const res = await fetch('/api/sheets/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl: webhookUrl.trim(),
        tabName: SHEET_TAB_CAREGIVERS,
        headers: CAREGIVER_HEADERS,
        rows: logs.map(formatCaregiverLogRow),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      appended?: number;
      message?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      appended: data.appended ?? 0,
      message: data.message || (res.ok ? 'ส่งข้อมูลแล้ว' : 'ส่งข้อมูลไม่สำเร็จ'),
    };
  } catch {
    return { ok: false, appended: 0, message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ' };
  }
}

/**
 * Ready-to-paste Google Apps Script code for the user's shared Google Sheet.
 * Paste in Extensions -> Apps Script -> Deploy -> Web App (Execute as: Me, Who has access: Anyone).
 */
export const BAAN_NONG_MEE_APPS_SCRIPT = `function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tabName = payload.tabName || 'บันทึกเช็คอินเด็ก';
    var sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      sheet = ss.insertSheet(tabName);
      if (payload.headers && payload.headers.length > 0) {
        sheet.appendRow(payload.headers);
        sheet.setFrozenRows(1);
      }
    } else if (sheet.getLastRow() === 0 && payload.headers && payload.headers.length > 0) {
      sheet.appendRow(payload.headers);
      sheet.setFrozenRows(1);
    }
    var rows = payload.rows || [];
    if (rows.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, appended: rows.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

