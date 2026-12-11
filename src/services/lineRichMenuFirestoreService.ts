import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  HealthLogV2Record,
  MorningCheckInV2Record,
  SupplyRequestV2Record,
  SupplyRequestV2Status,
  SystemSettingsV2,
  UserV2Record,
  UserV2Role,
  WakeupAllowedMode,
} from '../types/routine';

export const SYSTEM_SETTINGS_DOC_ID = 'kid_controls';

export const DEFAULT_SYSTEM_SETTINGS_V2: SystemSettingsV2 = {
  id: 'kid_controls',
  wakeupAllowedMode: 'sunday_only',
  wakeupAllowedDays: [0], // 0 = Sunday only by default
  wakeupEnabled: true,
  shoppingEnabled: true,
  healthEnabled: true,
};

function clip(val: string | undefined, maxLen: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function sanitizeId(raw: string, maxLen = 80): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || `v2_${Date.now()}`;
}

function sanitizePin(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 4);
}

function sanitizeTimeHHMM(raw: string | undefined, fallback = '07:00'): string {
  const s = (raw ?? '').trim();
  return /^[0-2][0-9]:[0-5][0-9]$/.test(s) ? s : fallback;
}

function sanitizeDateKey(raw: string | undefined): string {
  const s = (raw ?? '').trim();
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)) return s;
  return new Date().toISOString().slice(0, 10);
}

function sanitizeMonthKey(raw: string | undefined, dateKeyFallback: string): string {
  const s = (raw ?? '').trim();
  if (/^[0-9]{4}-[0-9]{2}$/.test(s)) return s;
  return dateKeyFallback.slice(0, 7);
}

function timestampToMs(val: unknown): number | undefined {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return undefined;
}

export function normalizeAllowedDays(
  mode: WakeupAllowedMode,
  days: number[] | undefined
): number[] {
  if (mode === 'sunday_only') return [0];
  if (mode === 'everyday') return [0, 1, 2, 3, 4, 5, 6];
  const valid = Array.from(
    new Set(
      (Array.isArray(days) ? days : [])
        .map((n) => Math.round(Number(n)))
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    )
  ).sort((a, b) => a - b);
  return valid;
}

function parseSystemSettingsDoc(raw: Record<string, unknown> | undefined): SystemSettingsV2 {
  if (!raw) return DEFAULT_SYSTEM_SETTINGS_V2;
  const mode: WakeupAllowedMode =
    raw.wakeupAllowedMode === 'everyday' ||
    raw.wakeupAllowedMode === 'custom_days' ||
    raw.wakeupAllowedMode === 'sunday_only'
      ? raw.wakeupAllowedMode
      : 'sunday_only';

  const rawDays = Array.isArray(raw.wakeupAllowedDays)
    ? raw.wakeupAllowedDays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    : [0];

  return {
    id: 'kid_controls',
    wakeupAllowedMode: mode,
    wakeupAllowedDays: normalizeAllowedDays(mode, rawDays),
    wakeupEnabled: typeof raw.wakeupEnabled === 'boolean' ? raw.wakeupEnabled : true,
    shoppingEnabled: typeof raw.shoppingEnabled === 'boolean' ? raw.shoppingEnabled : true,
    healthEnabled: typeof raw.healthEnabled === 'boolean' ? raw.healthEnabled : true,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
    updatedAtMs: timestampToMs(raw.updatedAt),
  };
}

// ---------------------------------------------------------------------------
// Users v2 (Registration & 4-Digit PIN Lookup)
// ---------------------------------------------------------------------------

export async function lookupUserV2ByPin(rawPin: string): Promise<UserV2Record | null> {
  const pin = sanitizePin(rawPin);
  if (pin.length !== 4) return null;

  try {
    const q = query(collection(db, 'users_v2'), where('pin', '==', pin), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const docSnap = snap.docs[0];
    const d = docSnap.data() as Record<string, unknown>;
    return {
      id: typeof d.id === 'string' ? d.id : docSnap.id,
      nickname: typeof d.nickname === 'string' ? d.nickname : 'ผู้ใช้งาน',
      role: d.role === 'staff' ? 'staff' : 'kid',
      pin: typeof d.pin === 'string' ? d.pin : pin,
      createdAtMs: timestampToMs(d.createdAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'users_v2', { rethrow: false });
    return null;
  }
}

export async function registerUserV2(input: {
  nickname: string;
  role: UserV2Role;
  pin: string;
}): Promise<
  | { ok: true; user: UserV2Record }
  | { ok: false; reason: 'invalid' | 'duplicate_pin' | 'error'; message: string }
> {
  const nickname = clip(input.nickname, 40);
  const pin = sanitizePin(input.pin);
  const role: UserV2Role = input.role === 'staff' ? 'staff' : 'kid';

  if (!nickname) {
    return {
      ok: false,
      reason: 'invalid',
      message: 'กรุณากรอกชื่อเล่นก่อนลงทะเบียนนะคะ',
    };
  }
  if (pin.length !== 4) {
    return {
      ok: false,
      reason: 'invalid',
      message: 'กรุณาตั้งรหัส PIN ตัวเลข 4 หลักให้ครบถ้วนค่ะ',
    };
  }

  try {
    const existing = await lookupUserV2ByPin(pin);
    if (existing) {
      return {
        ok: false,
        reason: 'duplicate_pin',
        message: 'รหัส PIN 4 หลักนี้มีผู้ใช้งานแล้ว กรุณาเปลี่ยนรหัสตัวเลขอื่นนะคะ',
      };
    }

    const id = sanitizeId(`u_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, 80);
    const path = `users_v2/${id}`;
    await setDoc(doc(db, 'users_v2', id), {
      id,
      nickname,
      role,
      pin,
      createdAt: serverTimestamp(),
    });

    return {
      ok: true,
      user: {
        id,
        nickname,
        role,
        pin,
        createdAtMs: Date.now(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'users_v2', { rethrow: false });
    return {
      ok: false,
      reason: 'error',
      message: 'ไม่สามารถบันทึกข้อมูลลงฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

// ---------------------------------------------------------------------------
// System Settings v2 (Kid Button Controls & Allowed Morning Days)
// ---------------------------------------------------------------------------

export async function loadSystemSettingsV2(): Promise<SystemSettingsV2> {
  try {
    const snap = await getDoc(doc(db, 'system_settings', SYSTEM_SETTINGS_DOC_ID));
    if (!snap.exists()) return DEFAULT_SYSTEM_SETTINGS_V2;
    return parseSystemSettingsDoc(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `system_settings/${SYSTEM_SETTINGS_DOC_ID}`, {
      rethrow: false,
    });
    return DEFAULT_SYSTEM_SETTINGS_V2;
  }
}

export function subscribeSystemSettingsV2(
  callback: (settings: SystemSettingsV2) => void
): Unsubscribe {
  const ref = doc(db, 'system_settings', SYSTEM_SETTINGS_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        callback(DEFAULT_SYSTEM_SETTINGS_V2);
        return;
      }
      callback(parseSystemSettingsDoc(snap.data() as Record<string, unknown>));
    },
    (error) => {
      handleFirestoreError(
        error,
        OperationType.GET,
        `system_settings/${SYSTEM_SETTINGS_DOC_ID}`,
        { rethrow: false }
      );
      callback(DEFAULT_SYSTEM_SETTINGS_V2);
    }
  );
}

export async function saveSystemSettingsV2(
  settings: SystemSettingsV2,
  updatedBy?: string
): Promise<boolean> {
  const path = `system_settings/${SYSTEM_SETTINGS_DOC_ID}`;
  const mode: WakeupAllowedMode =
    settings.wakeupAllowedMode === 'everyday' ||
    settings.wakeupAllowedMode === 'custom_days' ||
    settings.wakeupAllowedMode === 'sunday_only'
      ? settings.wakeupAllowedMode
      : 'sunday_only';

  const payload: Record<string, unknown> = {
    id: SYSTEM_SETTINGS_DOC_ID,
    wakeupAllowedMode: mode,
    wakeupAllowedDays: normalizeAllowedDays(mode, settings.wakeupAllowedDays),
    wakeupEnabled: Boolean(settings.wakeupEnabled),
    shoppingEnabled: Boolean(settings.shoppingEnabled),
    healthEnabled: Boolean(settings.healthEnabled),
    updatedAt: serverTimestamp(),
  };
  if (updatedBy && updatedBy.trim()) {
    payload.updatedBy = clip(updatedBy, 40);
  }

  try {
    await setDoc(doc(db, 'system_settings', SYSTEM_SETTINGS_DOC_ID), payload);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, { rethrow: false });
    return false;
  }
}

// ---------------------------------------------------------------------------
// Morning Check-Ins v2 (?page=wakeup)
// ---------------------------------------------------------------------------

export async function saveMorningCheckInV2(
  input: Omit<MorningCheckInV2Record, 'id' | 'createdAtMs'>
): Promise<MorningCheckInV2Record | null> {
  const id = sanitizeId(`wk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, 80);
  const path = `morning_checkins_v2/${id}`;
  const dateKey = sanitizeDateKey(input.dateKey);
  const wakeUpTime = sanitizeTimeHHMM(input.wakeUpTime, '07:00');
  const nickname = clip(input.nickname, 40, 'น้อง') || 'น้อง';
  const userId = sanitizeId(input.userId, 80);
  const note = input.note ? clip(input.note, 160) : '';

  const payload: Record<string, unknown> = {
    id,
    userId,
    nickname,
    wakeUpTime,
    dateKey,
    createdAt: serverTimestamp(),
  };
  if (note) {
    payload.note = note;
  }

  try {
    await setDoc(doc(db, 'morning_checkins_v2', id), payload);
    return {
      id,
      userId,
      nickname,
      wakeUpTime,
      dateKey,
      note: note || undefined,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
    return null;
  }
}

export async function deleteMorningCheckInV2(id: string): Promise<void> {
  const safeId = sanitizeId(id, 80);
  try {
    await deleteDoc(doc(db, 'morning_checkins_v2', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `morning_checkins_v2/${safeId}`, {
      rethrow: false,
    });
  }
}

// ---------------------------------------------------------------------------
// Supply Requests v2 (?page=shopping)
// ---------------------------------------------------------------------------

export function compressReceiptImageFile(file: File, maxWidth = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
      img.onload = () => {
        const renderAt = (targetW: number, quality: number): string => {
          const ratio = img.height / Math.max(1, img.width);
          const w = Math.min(targetW, img.width);
          const h = Math.max(1, Math.round(w * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return '';
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL('image/jpeg', quality);
        };

        let result = renderAt(maxWidth, 0.72);
        if (result.length > 125000) {
          result = renderAt(300, 0.56);
        }
        if (result.length > 135000) {
          result = renderAt(220, 0.45);
        }
        resolve(result.slice(0, 140000));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function saveSupplyRequestV2(
  input: Omit<SupplyRequestV2Record, 'id' | 'status' | 'createdAtMs'>
): Promise<SupplyRequestV2Record | null> {
  const id = sanitizeId(`sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, 80);
  const path = `supply_requests_v2/${id}`;
  const dateKey = sanitizeDateKey(input.dateKey);
  const timeString = sanitizeTimeHHMM(input.timeString, '09:00');
  const userId = sanitizeId(input.userId, 80);
  const nickname = clip(input.nickname, 40, 'น้อง') || 'น้อง';
  const itemName = clip(input.itemName, 120, 'รายการของใช้') || 'รายการของใช้';
  const quantity = clip(input.quantity, 40, '1') || '1';
  const note = input.note ? clip(input.note, 300) : '';
  const receiptImageUrl =
    input.receiptImageUrl && input.receiptImageUrl.length <= 140000
      ? input.receiptImageUrl
      : '';

  const payload: Record<string, unknown> = {
    id,
    userId,
    nickname,
    itemName,
    quantity,
    dateKey,
    timeString,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (
    typeof input.estimatedPrice === 'number' &&
    Number.isFinite(input.estimatedPrice) &&
    input.estimatedPrice >= 0 &&
    input.estimatedPrice <= 1000000
  ) {
    payload.estimatedPrice = Math.round(input.estimatedPrice * 100) / 100;
  }
  if (receiptImageUrl) {
    payload.receiptImageUrl = receiptImageUrl;
  }
  if (note) {
    payload.note = note;
  }

  try {
    await setDoc(doc(db, 'supply_requests_v2', id), payload);
    return {
      id,
      userId,
      nickname,
      itemName,
      quantity,
      estimatedPrice:
        typeof payload.estimatedPrice === 'number' ? payload.estimatedPrice : undefined,
      receiptImageUrl: receiptImageUrl || undefined,
      note: note || undefined,
      dateKey,
      timeString,
      status: 'pending',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
    return null;
  }
}

export async function updateSupplyRequestStatusV2(
  requestId: string,
  status: SupplyRequestV2Status
): Promise<boolean> {
  const safeId = sanitizeId(requestId, 80);
  const path = `supply_requests_v2/${safeId}`;
  try {
    await updateDoc(doc(db, 'supply_requests_v2', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
    return false;
  }
}

export async function deleteSupplyRequestV2(id: string): Promise<void> {
  const safeId = sanitizeId(id, 80);
  try {
    await deleteDoc(doc(db, 'supply_requests_v2', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `supply_requests_v2/${safeId}`, {
      rethrow: false,
    });
  }
}

// ---------------------------------------------------------------------------
// Health Logs v2 (?page=health)
// ---------------------------------------------------------------------------

export async function saveHealthLogV2(
  input: Omit<HealthLogV2Record, 'id' | 'createdAtMs'>
): Promise<HealthLogV2Record | null> {
  const id = sanitizeId(`hl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, 80);
  const path = `health_logs_v2/${id}`;
  const dateKey = sanitizeDateKey(input.dateKey);
  const timeString = sanitizeTimeHHMM(input.timeString, '09:00');
  const monthKey = sanitizeMonthKey(input.monthKey, dateKey);
  const userId = sanitizeId(input.userId, 80);
  const nickname = clip(input.nickname, 40, 'น้อง') || 'น้อง';
  const weightKg = Math.min(300, Math.max(1, Math.round(Number(input.weightKg) * 10) / 10));
  const heightCm = Math.min(260, Math.max(30, Math.round(Number(input.heightCm) * 10) / 10));
  const symptoms = input.symptoms ? clip(input.symptoms, 400) : '';

  const payload: Record<string, unknown> = {
    id,
    userId,
    nickname,
    weightKg,
    heightCm,
    monthKey,
    dateKey,
    timeString,
    createdAt: serverTimestamp(),
  };
  if (symptoms) {
    payload.symptoms = symptoms;
  }

  try {
    await setDoc(doc(db, 'health_logs_v2', id), payload);
    return {
      id,
      userId,
      nickname,
      weightKg,
      heightCm,
      symptoms: symptoms || undefined,
      monthKey,
      dateKey,
      timeString,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
    return null;
  }
}

export async function deleteHealthLogV2(id: string): Promise<void> {
  const safeId = sanitizeId(id, 80);
  try {
    await deleteDoc(doc(db, 'health_logs_v2', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `health_logs_v2/${safeId}`, {
      rethrow: false,
    });
  }
}

// ---------------------------------------------------------------------------
// Real-Time Subscriptions for Staff Summary (?page=settings Part 2)
// ---------------------------------------------------------------------------

export function subscribeV2StaffSummary(handlers: {
  onCheckins: (records: MorningCheckInV2Record[]) => void;
  onSupplies: (records: SupplyRequestV2Record[]) => void;
  onHealth: (records: HealthLogV2Record[]) => void;
  onUsers?: (users: UserV2Record[]) => void;
}): () => void {
  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      query(collection(db, 'morning_checkins_v2'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        const list: MorningCheckInV2Record[] = snap.docs.map((d) => {
          const v = d.data() as Record<string, unknown>;
          return {
            id: typeof v.id === 'string' ? v.id : d.id,
            userId: typeof v.userId === 'string' ? v.userId : '',
            nickname: typeof v.nickname === 'string' ? v.nickname : 'น้อง',
            wakeUpTime: typeof v.wakeUpTime === 'string' ? v.wakeUpTime : '07:00',
            dateKey: typeof v.dateKey === 'string' ? v.dateKey : '',
            note: typeof v.note === 'string' ? v.note : undefined,
            createdAtMs: timestampToMs(v.createdAt),
          };
        });
        handlers.onCheckins(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'morning_checkins_v2', { rethrow: false });
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'supply_requests_v2'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        const list: SupplyRequestV2Record[] = snap.docs.map((d) => {
          const v = d.data() as Record<string, unknown>;
          return {
            id: typeof v.id === 'string' ? v.id : d.id,
            userId: typeof v.userId === 'string' ? v.userId : '',
            nickname: typeof v.nickname === 'string' ? v.nickname : 'น้อง',
            itemName: typeof v.itemName === 'string' ? v.itemName : '',
            quantity: typeof v.quantity === 'string' ? v.quantity : '1',
            estimatedPrice:
              typeof v.estimatedPrice === 'number' ? v.estimatedPrice : undefined,
            receiptImageUrl:
              typeof v.receiptImageUrl === 'string' ? v.receiptImageUrl : undefined,
            note: typeof v.note === 'string' ? v.note : undefined,
            dateKey: typeof v.dateKey === 'string' ? v.dateKey : '',
            timeString: typeof v.timeString === 'string' ? v.timeString : '',
            status:
              v.status === 'approved' || v.status === 'purchased' ? v.status : 'pending',
            createdAtMs: timestampToMs(v.createdAt),
          };
        });
        handlers.onSupplies(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'supply_requests_v2', { rethrow: false });
      }
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'health_logs_v2'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        const list: HealthLogV2Record[] = snap.docs.map((d) => {
          const v = d.data() as Record<string, unknown>;
          return {
            id: typeof v.id === 'string' ? v.id : d.id,
            userId: typeof v.userId === 'string' ? v.userId : '',
            nickname: typeof v.nickname === 'string' ? v.nickname : 'น้อง',
            weightKg: typeof v.weightKg === 'number' ? v.weightKg : 0,
            heightCm: typeof v.heightCm === 'number' ? v.heightCm : 0,
            symptoms: typeof v.symptoms === 'string' ? v.symptoms : undefined,
            monthKey: typeof v.monthKey === 'string' ? v.monthKey : '',
            dateKey: typeof v.dateKey === 'string' ? v.dateKey : '',
            timeString: typeof v.timeString === 'string' ? v.timeString : '',
            createdAtMs: timestampToMs(v.createdAt),
          };
        });
        handlers.onHealth(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'health_logs_v2', { rethrow: false });
      }
    )
  );

  if (handlers.onUsers) {
    const onUsersCb = handlers.onUsers;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'users_v2'), orderBy('createdAt', 'desc'), limit(100)),
        (snap) => {
          const list: UserV2Record[] = snap.docs.map((d) => {
            const v = d.data() as Record<string, unknown>;
            return {
              id: typeof v.id === 'string' ? v.id : d.id,
              nickname: typeof v.nickname === 'string' ? v.nickname : '',
              role: v.role === 'staff' ? 'staff' : 'kid',
              pin: typeof v.pin === 'string' ? v.pin : '0000',
              createdAtMs: timestampToMs(v.createdAt),
            };
          });
          onUsersCb(list);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'users_v2', { rethrow: false });
        }
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}
