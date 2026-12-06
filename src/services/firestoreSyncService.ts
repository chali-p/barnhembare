import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ActionPermission,
  AppSettings,
  Caregiver,
  CaregiverShiftLog,
  CheckInLog,
  CustomAction,
  Member,
  PhoneStatus,
  TeamId,
  VerificationMode,
} from '../types/routine';

export const HOUSEHOLD_ID = 'baan-nong-mee';

function clip(val: string | undefined, maxLen: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function sanitizeId(raw: string, maxLen = 80): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned || `id_${Date.now()}`;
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

function sanitizePin(raw: string | undefined, fallback = '0000'): string {
  const digits = (raw ?? '').replace(/\D/g, '').slice(0, 4);
  return digits.length === 4 ? digits : fallback;
}

function householdDocRef() {
  return doc(db, 'households', HOUSEHOLD_ID);
}

function subColRef(sub: string) {
  return collection(db, 'households', HOUSEHOLD_ID, sub);
}

function subDocRef(sub: string, docId: string) {
  return doc(db, 'households', HOUSEHOLD_ID, sub, sanitizeId(docId));
}

// ---------------------------------------------------------------------------
// Outgoing Cloud Writes (strictly matched to firebase-blueprint.json & rules)
// ---------------------------------------------------------------------------

export async function saveHouseConfigToCloud(settings: AppSettings): Promise<void> {
  const path = `households/${HOUSEHOLD_ID}`;
  const payload: Record<string, unknown> = {
    dayMode: ['auto', 'normal', 'holiday'].includes(settings.dayMode) ? settings.dayMode : 'auto',
    holidaySubMode: ['with_caretaker', 'no_caretaker', 'last_night'].includes(
      settings.holidaySubMode
    )
      ? settings.holidaySubMode
      : 'with_caretaker',
    autoHolidayHasCaretaker: Boolean(settings.autoHolidayHasCaretaker),
    schoolJuniorCutoff: sanitizeTimeHHMM(settings.schoolJuniorCutoff, '06:45'),
    schoolSeniorCutoff: sanitizeTimeHHMM(settings.schoolSeniorCutoff, '07:10'),
    adminPin: sanitizePin(settings.adminPin, '9292'),
    cameraWatermarkText: clip(settings.cameraWatermarkText, 40, 'barnhem') || 'barnhem',
    cameraFrameStyle: ['bear_pink', 'lemon_cream', 'sky_mint'].includes(settings.cameraFrameStyle)
      ? settings.cameraFrameStyle
      : 'bear_pink',
    caregiverWeekendSchoolDay: Boolean(settings.caregiverWeekendSchoolDay),
    caregiverRequirePin: Boolean(settings.caregiverRequirePin),
    googleSheetTitle: clip(settings.googleSheetTitle, 120),
    googleSheetUrl: clip(settings.googleSheetUrl, 300),
    googleSheetWebhookUrl: clip(settings.googleSheetWebhookUrl, 300),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(householdDocRef(), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, { rethrow: false });
  }
}

export async function saveMemberToCloud(member: Member): Promise<void> {
  const safeId = sanitizeId(member.id, 64);
  const path = `households/${HOUSEHOLD_ID}/members/${safeId}`;
  const payload: Record<string, unknown> = {
    id: safeId,
    nickname: clip(member.nickname, 40, 'น้อง') || 'น้อง',
    fullName: clip(member.fullName, 100, member.nickname || 'น้อง') || 'น้อง',
    gender: member.gender === 'หญิง' ? 'หญิง' : 'ชาย',
    team: (['elder', 'senior', 'junior'] as TeamId[]).includes(member.team) ? member.team : 'junior',
    pin: sanitizePin(member.pin, '0000'),
    phoneStatus: (['stored', 'with_kid', 'charging_deposit'] as PhoneStatus[]).includes(
      member.phoneStatus
    )
      ? member.phoneStatus
      : 'stored',
    noFreeDayPenalty: Boolean(member.noFreeDayPenalty),
    updatedAt: serverTimestamp(),
  };
  if (member.birthDate && member.birthDate.trim()) {
    payload.birthDate = clip(member.birthDate, 16);
  }
  if (member.penaltyNote && member.penaltyNote.trim()) {
    payload.penaltyNote = clip(member.penaltyNote, 120);
  }

  try {
    await setDoc(subDocRef('members', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, { rethrow: false });
  }
}

export async function deleteMemberFromCloud(memberId: string): Promise<void> {
  const safeId = sanitizeId(memberId, 64);
  const path = `households/${HOUSEHOLD_ID}/members/${safeId}`;
  try {
    await deleteDoc(subDocRef('members', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

export async function saveCheckInLogToCloud(log: CheckInLog): Promise<void> {
  const safeId = sanitizeId(log.id, 80);
  const path = `households/${HOUSEHOLD_ID}/checkinLogs/${safeId}`;
  const payload: Record<string, unknown> = {
    id: safeId,
    memberId: sanitizeId(log.memberId, 64),
    memberNickname: clip(log.memberNickname, 40, 'น้อง') || 'น้อง',
    memberTeam: (['elder', 'senior', 'junior'] as TeamId[]).includes(log.memberTeam)
      ? log.memberTeam
      : 'junior',
    actionId: sanitizeId(String(log.actionId), 64),
    actionLabel: clip(log.actionLabel, 100, 'เช็คอิน') || 'เช็คอิน',
    dateKey: sanitizeDateKey(log.dateKey),
    timeString: sanitizeTimeHHMM(log.timeString, '07:00'),
    timestamp: clip(log.timestamp, 40, new Date().toISOString()) || new Date().toISOString(),
    lateMinutes: Math.max(0, Math.min(1440, Math.round(Number(log.lateMinutes) || 0))),
    fineAmount: Math.max(0, Math.min(5000, Math.round(Number(log.fineAmount) || 0))),
    finePaid: Boolean(log.finePaid),
    verifiedByAdmin: Boolean(log.verifiedByAdmin),
    sheetSynced: Boolean(log.sheetSynced),
    createdAt: serverTimestamp(),
  };
  if (log.verificationMethod && ['no_pin', 'pin', 'camera'].includes(log.verificationMethod)) {
    payload.verificationMethod = log.verificationMethod;
  }
  if (log.note && log.note.trim()) {
    payload.note = clip(log.note, 160);
  }

  try {
    await setDoc(subDocRef('checkinLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
  }
}

export async function updateCheckInLogFinePaidInCloud(
  logId: string,
  finePaid: boolean
): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/checkinLogs/${safeId}`;
  try {
    await updateDoc(subDocRef('checkinLogs', safeId), { finePaid: Boolean(finePaid) });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function markCheckInLogSheetSyncedInCloud(logId: string): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/checkinLogs/${safeId}`;
  try {
    await updateDoc(subDocRef('checkinLogs', safeId), { sheetSynced: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function deleteCheckInLogFromCloud(logId: string): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/checkinLogs/${safeId}`;
  try {
    await deleteDoc(subDocRef('checkinLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

export async function saveCaregiverToCloud(caregiver: Caregiver): Promise<void> {
  const safeId = sanitizeId(caregiver.id, 64);
  const path = `households/${HOUSEHOLD_ID}/caregivers/${safeId}`;
  const payload = {
    id: safeId,
    nickname: clip(caregiver.nickname, 40, 'พี่เลี้ยง') || 'พี่เลี้ยง',
    englishName: clip(caregiver.englishName, 40, 'Caregiver') || 'Caregiver',
    emoji: clip(caregiver.emoji, 16, '🌻') || '🌻',
    pin: sanitizePin(caregiver.pin, '1111'),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(subDocRef('caregivers', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, { rethrow: false });
  }
}

export async function saveCaregiverClockInToCloud(log: CaregiverShiftLog): Promise<void> {
  const safeId = sanitizeId(log.id, 80);
  const path = `households/${HOUSEHOLD_ID}/caregiverLogs/${safeId}`;
  const clockInMs = Number.isFinite(log.clockInMs) && log.clockInMs > 0 ? log.clockInMs : Date.now();
  const unlockClockOutMs =
    Number.isFinite(log.unlockClockOutMs) && log.unlockClockOutMs >= clockInMs
      ? log.unlockClockOutMs
      : clockInMs + 8 * 60 * 60 * 1000;

  const payload: Record<string, unknown> = {
    id: safeId,
    caregiverId: sanitizeId(log.caregiverId, 64),
    caregiverNickname: clip(log.caregiverNickname, 40, 'พี่เลี้ยง') || 'พี่เลี้ยง',
    shiftCode: ['A', 'B', 'C', 'D'].includes(log.shiftCode) ? log.shiftCode : 'B',
    dateKey: sanitizeDateKey(log.dateKey),
    clockInTime: sanitizeTimeHHMM(log.clockInTime, '07:00'),
    clockInMs,
    unlockClockOutMs,
    status: 'on_duty',
    isSwapShift: Boolean(log.isSwapShift),
    sheetSynced: Boolean(log.sheetSynced),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (log.verificationMethod && ['pin', 'camera'].includes(log.verificationMethod)) {
    payload.verificationMethod = log.verificationMethod;
  }
  if (log.note && log.note.trim()) {
    payload.note = clip(log.note, 160);
  }

  try {
    await setDoc(subDocRef('caregiverLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
  }
}

export async function saveCaregiverClockOutToCloud(
  logId: string,
  patch: {
    clockOutTime: string;
    clockOutMs: number;
    workedMinutes: number;
    note?: string;
  }
): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/caregiverLogs/${safeId}`;
  const payload: Record<string, unknown> = {
    status: 'completed',
    clockOutTime: clip(patch.clockOutTime, 8, '00:00'),
    clockOutMs: patch.clockOutMs,
    workedMinutes: Math.max(0, Math.min(2880, Math.round(patch.workedMinutes))),
    sheetSynced: false,
    updatedAt: serverTimestamp(),
  };
  if (patch.note && patch.note.trim()) {
    payload.note = clip(patch.note, 160);
  }

  try {
    await updateDoc(subDocRef('caregiverLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function markCaregiverLogSheetSyncedInCloud(logId: string): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/caregiverLogs/${safeId}`;
  try {
    await updateDoc(subDocRef('caregiverLogs', safeId), {
      sheetSynced: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function deleteCaregiverLogFromCloud(logId: string): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/caregiverLogs/${safeId}`;
  try {
    await deleteDoc(subDocRef('caregiverLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

export async function savePermissionToCloud(perm: ActionPermission): Promise<void> {
  const safeId = sanitizeId(String(perm.actionId), 64);
  const path = `households/${HOUSEHOLD_ID}/permissions/${safeId}`;
  const allowedTeams = perm.allowedTeams.filter((t): t is TeamId =>
    ['elder', 'senior', 'junior'].includes(t)
  );
  const allowedMemberIds = perm.allowedMemberIds.slice(0, 60).map((id) => sanitizeId(id, 64));
  const verificationMode: VerificationMode =
    perm.verificationMode && ['no_pin', 'pin', 'both', 'camera'].includes(perm.verificationMode)
      ? perm.verificationMode
      : 'pin';

  const payload = {
    actionId: safeId,
    allowedTeams,
    mode: perm.mode === 'individual' ? 'individual' : 'team',
    allowedMemberIds,
    verificationMode,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(subDocRef('permissions', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, { rethrow: false });
  }
}

export async function saveCustomActionToCloud(action: CustomAction): Promise<void> {
  const safeId = sanitizeId(action.id, 64);
  const path = `households/${HOUSEHOLD_ID}/customActions/${safeId}`;
  const payload = {
    id: safeId,
    label: clip(action.label, 80, 'กิจกรรมเพิ่มเติม') || 'กิจกรรมเพิ่มเติม',
    emoji: clip(action.emoji, 16, '⭐') || '⭐',
    description: clip(action.description, 160),
    scheduleType: ['always', 'everyday', 'school_weekdays', 'weekends_holidays'].includes(
      action.scheduleType
    )
      ? action.scheduleType
      : 'everyday',
    startTime: sanitizeTimeHHMM(action.startTime, '08:00'),
    endTime: sanitizeTimeHHMM(action.endTime, '20:00'),
    phoneEffect: ['none', 'stored', 'with_kid', 'charging_deposit'].includes(action.phoneEffect)
      ? action.phoneEffect
      : 'none',
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(subDocRef('customActions', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, { rethrow: false });
  }
}

export async function deleteCustomActionFromCloud(actionId: string): Promise<void> {
  const safeId = sanitizeId(actionId, 64);
  const path = `households/${HOUSEHOLD_ID}/customActions/${safeId}`;
  try {
    await deleteDoc(subDocRef('customActions', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

// ---------------------------------------------------------------------------
// Real-Time Multi-Device Subscriptions (bounded, zero write-back inside callbacks)
// ---------------------------------------------------------------------------

export interface HouseholdRealtimeHandlers {
  onConfig: (patch: Partial<AppSettings>) => void;
  onMembers: (members: Member[]) => void;
  onCheckInLogs: (logs: CheckInLog[]) => void;
  onCaregivers: (caregivers: Caregiver[]) => void;
  onCaregiverLogs: (logs: CaregiverShiftLog[]) => void;
  onPermissions: (permissions: Record<string, ActionPermission>) => void;
  onCustomActions: (actions: CustomAction[]) => void;
  onSyncStatus?: (connected: boolean) => void;
}

export function subscribeToHouseholdRealtime(handlers: HouseholdRealtimeHandlers): () => void {
  const unsubs: Unsubscribe[] = [];

  // 1. Household Config
  unsubs.push(
    onSnapshot(
      householdDocRef(),
      (snap) => {
        handlers.onSyncStatus?.(true);
        if (!snap.exists()) return;
        const d = snap.data();
        const patch: Partial<AppSettings> = {};
        if (d.dayMode === 'auto' || d.dayMode === 'normal' || d.dayMode === 'holiday') {
          patch.dayMode = d.dayMode;
        }
        if (
          d.holidaySubMode === 'with_caretaker' ||
          d.holidaySubMode === 'no_caretaker' ||
          d.holidaySubMode === 'last_night'
        ) {
          patch.holidaySubMode = d.holidaySubMode;
        }
        if (typeof d.autoHolidayHasCaretaker === 'boolean') {
          patch.autoHolidayHasCaretaker = d.autoHolidayHasCaretaker;
        }
        if (typeof d.schoolJuniorCutoff === 'string') {
          patch.schoolJuniorCutoff = d.schoolJuniorCutoff;
        }
        if (typeof d.schoolSeniorCutoff === 'string') {
          patch.schoolSeniorCutoff = d.schoolSeniorCutoff;
        }
        if (typeof d.adminPin === 'string' && /^\d{4}$/.test(d.adminPin)) {
          patch.adminPin = d.adminPin;
        }
        if (typeof d.cameraWatermarkText === 'string') {
          patch.cameraWatermarkText = d.cameraWatermarkText;
        }
        if (
          d.cameraFrameStyle === 'bear_pink' ||
          d.cameraFrameStyle === 'lemon_cream' ||
          d.cameraFrameStyle === 'sky_mint'
        ) {
          patch.cameraFrameStyle = d.cameraFrameStyle;
        }
        if (typeof d.caregiverWeekendSchoolDay === 'boolean') {
          patch.caregiverWeekendSchoolDay = d.caregiverWeekendSchoolDay;
        }
        if (typeof d.caregiverRequirePin === 'boolean') {
          patch.caregiverRequirePin = d.caregiverRequirePin;
        }
        if (typeof d.googleSheetTitle === 'string') {
          patch.googleSheetTitle = d.googleSheetTitle;
        }
        if (typeof d.googleSheetUrl === 'string') {
          patch.googleSheetUrl = d.googleSheetUrl;
        }
        if (typeof d.googleSheetWebhookUrl === 'string') {
          patch.googleSheetWebhookUrl = d.googleSheetWebhookUrl;
        }
        handlers.onConfig(patch);
      },
      (err) => {
        handlers.onSyncStatus?.(false);
        handleFirestoreError(err, OperationType.GET, `households/${HOUSEHOLD_ID}`, {
          rethrow: false,
        });
      }
    )
  );

  // 2. Caregiver Shift Logs (Live on-duty status & clock-out sync across all phones/tablets!)
  unsubs.push(
    onSnapshot(
      query(subColRef('caregiverLogs'), orderBy('clockInMs', 'desc'), limit(120)),
      (snap) => {
        handlers.onSyncStatus?.(true);
        const logs: CaregiverShiftLog[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: String(v.id ?? d.id),
            caregiverId: String(v.caregiverId ?? ''),
            caregiverNickname: String(v.caregiverNickname ?? ''),
            shiftCode: (['A', 'B', 'C', 'D'].includes(v.shiftCode) ? v.shiftCode : 'B') as
              | 'A'
              | 'B'
              | 'C'
              | 'D',
            dateKey: String(v.dateKey ?? ''),
            clockInTime: String(v.clockInTime ?? '00:00'),
            clockInMs: Number(v.clockInMs ?? 0),
            unlockClockOutMs: Number(v.unlockClockOutMs ?? 0),
            clockOutTime: typeof v.clockOutTime === 'string' ? v.clockOutTime : undefined,
            clockOutMs: typeof v.clockOutMs === 'number' ? v.clockOutMs : undefined,
            workedMinutes: typeof v.workedMinutes === 'number' ? v.workedMinutes : undefined,
            status: v.status === 'completed' ? 'completed' : 'on_duty',
            isSwapShift: Boolean(v.isSwapShift),
            verificationMethod:
              v.verificationMethod === 'camera' || v.verificationMethod === 'pin'
                ? v.verificationMethod
                : undefined,
            sheetSynced: Boolean(v.sheetSynced),
            note: typeof v.note === 'string' ? v.note : undefined,
          };
        });
        handlers.onCaregiverLogs(logs);
      },
      (err) => {
        handlers.onSyncStatus?.(false);
        handleFirestoreError(err, OperationType.LIST, `households/${HOUSEHOLD_ID}/caregiverLogs`, {
          rethrow: false,
        });
      }
    )
  );

  // 3. Kids Check-In Logs (Live routine check-ins across all devices!)
  unsubs.push(
    onSnapshot(
      query(subColRef('checkinLogs'), orderBy('timestamp', 'desc'), limit(250)),
      (snap) => {
        const logs: CheckInLog[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: String(v.id ?? d.id),
            memberId: String(v.memberId ?? ''),
            memberNickname: String(v.memberNickname ?? ''),
            memberTeam: (['elder', 'senior', 'junior'].includes(v.memberTeam)
              ? v.memberTeam
              : 'junior') as TeamId,
            actionId: String(v.actionId ?? ''),
            actionLabel: String(v.actionLabel ?? ''),
            dateKey: String(v.dateKey ?? ''),
            timeString: String(v.timeString ?? '00:00'),
            timestamp: String(v.timestamp ?? ''),
            lateMinutes: Number(v.lateMinutes ?? 0),
            fineAmount: Number(v.fineAmount ?? 0),
            finePaid: Boolean(v.finePaid),
            verifiedByAdmin: Boolean(v.verifiedByAdmin),
            verificationMethod:
              v.verificationMethod === 'camera' ||
              v.verificationMethod === 'pin' ||
              v.verificationMethod === 'no_pin'
                ? v.verificationMethod
                : undefined,
            sheetSynced: Boolean(v.sheetSynced),
            note: typeof v.note === 'string' ? v.note : undefined,
          };
        });
        handlers.onCheckInLogs(logs);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `households/${HOUSEHOLD_ID}/checkinLogs`, {
          rethrow: false,
        });
      }
    )
  );

  // 4. Members (Live phone statuses & member edits)
  unsubs.push(
    onSnapshot(
      query(subColRef('members'), limit(60)),
      (snap) => {
        if (snap.empty) return;
        const members: Member[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: String(v.id ?? d.id),
            nickname: String(v.nickname ?? ''),
            fullName: String(v.fullName ?? ''),
            gender: v.gender === 'หญิง' ? 'หญิง' : 'ชาย',
            team: (['elder', 'senior', 'junior'].includes(v.team) ? v.team : 'junior') as TeamId,
            birthDate: typeof v.birthDate === 'string' ? v.birthDate : undefined,
            pin: String(v.pin ?? '0000'),
            phoneStatus: (['stored', 'with_kid', 'charging_deposit'].includes(v.phoneStatus)
              ? v.phoneStatus
              : 'stored') as PhoneStatus,
            noFreeDayPenalty: Boolean(v.noFreeDayPenalty),
            penaltyNote: typeof v.penaltyNote === 'string' ? v.penaltyNote : undefined,
          };
        });
        handlers.onMembers(members);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `households/${HOUSEHOLD_ID}/members`, {
          rethrow: false,
        });
      }
    )
  );

  // 5. Caregivers (Live PIN updates across devices)
  unsubs.push(
    onSnapshot(
      query(subColRef('caregivers'), limit(20)),
      (snap) => {
        if (snap.empty) return;
        const caregivers: Caregiver[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: String(v.id ?? d.id),
            nickname: String(v.nickname ?? ''),
            englishName: String(v.englishName ?? ''),
            emoji: String(v.emoji ?? '🌻'),
            pin: String(v.pin ?? '1111'),
          };
        });
        handlers.onCaregivers(caregivers);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `households/${HOUSEHOLD_ID}/caregivers`, {
          rethrow: false,
        });
      }
    )
  );

  // 6. Action Permissions (Live verification mode & eligibility changes)
  unsubs.push(
    onSnapshot(
      query(subColRef('permissions'), limit(50)),
      (snap) => {
        if (snap.empty) return;
        const map: Record<string, ActionPermission> = {};
        snap.docs.forEach((d) => {
          const v = d.data();
          const actionId = String(v.actionId ?? d.id);
          map[actionId] = {
            actionId,
            allowedTeams: Array.isArray(v.allowedTeams) ? (v.allowedTeams as TeamId[]) : [],
            mode: v.mode === 'individual' ? 'individual' : 'team',
            allowedMemberIds: Array.isArray(v.allowedMemberIds)
              ? v.allowedMemberIds.map(String)
              : [],
            verificationMode:
              v.verificationMode === 'no_pin' ||
              v.verificationMode === 'pin' ||
              v.verificationMode === 'both' ||
              v.verificationMode === 'camera'
                ? v.verificationMode
                : 'pin',
          };
        });
        handlers.onPermissions(map);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `households/${HOUSEHOLD_ID}/permissions`, {
          rethrow: false,
        });
      }
    )
  );

  // 7. Custom Actions
  unsubs.push(
    onSnapshot(
      query(subColRef('customActions'), limit(50)),
      (snap) => {
        const actions: CustomAction[] = snap.docs.map((d) => {
          const v = d.data();
          return {
            id: String(v.id ?? d.id),
            label: String(v.label ?? ''),
            emoji: String(v.emoji ?? '⭐'),
            description: String(v.description ?? ''),
            scheduleType: (['always', 'everyday', 'school_weekdays', 'weekends_holidays'].includes(
              v.scheduleType
            )
              ? v.scheduleType
              : 'everyday') as CustomAction['scheduleType'],
            startTime: String(v.startTime ?? '08:00'),
            endTime: String(v.endTime ?? '20:00'),
            phoneEffect: (['none', 'stored', 'with_kid', 'charging_deposit'].includes(v.phoneEffect)
              ? v.phoneEffect
              : 'none') as CustomAction['phoneEffect'],
          };
        });
        handlers.onCustomActions(actions);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `households/${HOUSEHOLD_ID}/customActions`, {
          rethrow: false,
        });
      }
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}
