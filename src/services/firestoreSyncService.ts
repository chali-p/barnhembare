import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ActionPenaltyType,
  ActionPermission,
  AppSettings,
  BearEyeQuickLinks,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverLeaveStatus,
  CaregiverLeaveType,
  CaregiverLeaveUpdatePatch,
  CaregiverShiftCode,
  CaregiverShiftLog,
  CaregiverUrgentPeriod,
  CheckInLog,
  CustomAction,
  DrivingOtDriverId,
  DrivingOtLog,
  DrivingOtLogStatus,
  DrivingOtRedemption,
  DrivingOtRedemptionStatus,
  FestivalThemeOverride,
  KidExtraCategory,
  KidExtraRecord,
  KidExtraStatus,
  Member,
  OffHoursAuthMethod,
  OffHoursDailySummary,
  OffHoursLog,
  OffHoursOtp,
  OffHoursPersonRole,
  PhoneStatus,
  TeamId,
  VerificationMode,
} from '../types/routine';
import {
  BEAR_EYE_FIRESTORE_FIELD_MAP,
  BEAR_EYE_QUICK_LINK_KEYS,
  sanitizeQuickLinkUrl,
} from '../utils/quickLinks';
import { sanitizeActionScheduleDays } from '../utils/scheduleEngine';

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
    dayMode: ['auto', 'normal', 'holiday', 'school'].includes(settings.dayMode) ? settings.dayMode : 'auto',
    holidaySubMode: ['with_caretaker', 'no_caretaker', 'last_night'].includes(
      settings.holidaySubMode
    )
      ? settings.holidaySubMode
      : 'with_caretaker',
    autoHolidayHasCaretaker: Boolean(settings.autoHolidayHasCaretaker),
    schoolJuniorCutoff: sanitizeTimeHHMM(settings.schoolJuniorCutoff, '06:45'),
    schoolSeniorCutoff: sanitizeTimeHHMM(settings.schoolSeniorCutoff, '07:20'),
    adminPin: sanitizePin(settings.adminPin, '9292'),
    cameraWatermarkText: clip(settings.cameraWatermarkText, 40, 'barnhem') || 'barnhem',
    cameraFrameStyle: ['bear_pink', 'lemon_cream', 'sky_mint'].includes(settings.cameraFrameStyle)
      ? settings.cameraFrameStyle
      : 'bear_pink',
    festivalThemeOverride: [
      'auto',
      'normal',
      'new_year',
      'childrens_day',
      'chinese_new_year',
      'valentine',
      'songkran',
      'mothers_day',
      'halloween',
      'loy_krathong',
      'fathers_day',
      'christmas',
    ].includes(settings.festivalThemeOverride)
      ? settings.festivalThemeOverride
      : 'auto',
    caregiverWeekendSchoolDay: false,
    caregiverAttendanceEnabled: settings.caregiverAttendanceEnabled !== false,
    caregiverRequirePin: Boolean(settings.caregiverRequirePin),
    caregiverRequireCamera: Boolean(settings.caregiverRequireCamera),
    caregiverEarlyUnlockDateKey: clip(settings.caregiverEarlyUnlockDateKey, 10),
    caregiverEarlyUnlockIds: Array.isArray(settings.caregiverEarlyUnlockIds)
      ? settings.caregiverEarlyUnlockIds.slice(0, 20).map((id) => sanitizeId(String(id), 64))
      : [],
    caregiverBlockedLeaveDates: Array.isArray(settings.caregiverBlockedLeaveDates)
      ? Array.from(
          new Set(
            settings.caregiverBlockedLeaveDates
              .map(String)
              .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
          )
        )
          .sort()
          .slice(0, 120)
      : [],
    caregiverBlockedLeaveNote: clip(settings.caregiverBlockedLeaveNote, 120),
    googleSheetTitle: clip(settings.googleSheetTitle, 120),
    googleSheetUrl: clip(settings.googleSheetUrl, 300),
    googleSheetWebhookUrl: clip(settings.googleSheetWebhookUrl, 300),
    ...Object.fromEntries(
      BEAR_EYE_QUICK_LINK_KEYS.map((key) => [
        BEAR_EYE_FIRESTORE_FIELD_MAP[key],
        sanitizeQuickLinkUrl(settings.bearEyeQuickLinks?.[key]),
      ])
    ),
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
  if (log.penaltyType && ['none', 'money', 'free_day'].includes(log.penaltyType)) {
    payload.penaltyType = log.penaltyType;
  }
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

export async function deleteCaregiverLogsBatchFromCloud(logIds: string[]): Promise<void> {
  if (logIds.length === 0) return;
  const path = `households/${HOUSEHOLD_ID}/caregiverLogs`;
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < logIds.length; i += CHUNK_SIZE) {
      const chunk = logIds.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((rawId) => {
        const safeId = sanitizeId(rawId, 80);
        batch.delete(subDocRef('caregiverLogs', safeId));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

export async function saveCaregiverLeaveToCloud(leave: CaregiverLeaveRequest): Promise<void> {
  const safeId = sanitizeId(leave.id, 80);
  const path = `households/${HOUSEHOLD_ID}/caregiverLeaves/${safeId}`;
  const validDates = (Array.isArray(leave.dates) ? leave.dates : [])
    .map((d) => sanitizeDateKey(d))
    .slice(0, 31);
  if (validDates.length === 0) {
    validDates.push(sanitizeDateKey(leave.startDate));
  }
  const sortedDates = Array.from(new Set(validDates)).sort();
  const payload: Record<string, unknown> = {
    id: safeId,
    formKind: leave.formKind === 'urgent' ? 'urgent' : 'advance',
    caregiverId: sanitizeId(leave.caregiverId, 64),
    caregiverNickname: clip(leave.caregiverNickname, 40, 'พี่เลี้ยง') || 'พี่เลี้ยง',
    leaveType: [
      'quota_30',
      'personal',
      'sick_cert',
      'sick_no_cert',
      'sudden',
      'sick',
      'swap_shift',
    ].includes(leave.leaveType)
      ? leave.leaveType
      : 'quota_30',
    dates: sortedDates,
    startDate: sortedDates[0],
    endDate: sortedDates[sortedDates.length - 1],
    quotaDays: Math.max(0, Math.min(31, Number(leave.quotaDays) || 0)),
    year: Math.max(2020, Math.min(2100, Math.round(Number(leave.year) || new Date().getFullYear()))),
    noticeDays: Math.max(-365, Math.min(730, Math.round(Number(leave.noticeDays) || 0))),
    status: ['pending', 'approved', 'admin_recorded', 'cancelled'].includes(leave.status)
      ? leave.status
      : 'pending',
    createdAtIso: clip(leave.createdAtIso, 40, new Date().toISOString()) || new Date().toISOString(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (leave.reason && leave.reason.trim()) {
    payload.reason = clip(leave.reason, 200);
  }
  if (leave.urgentPeriod && ['full_day', 'half_morning', 'from_time'].includes(leave.urgentPeriod)) {
    payload.urgentPeriod = leave.urgentPeriod;
  }
  if (leave.urgentFromTime && /^[0-2][0-9]:[0-5][0-9]$/.test(leave.urgentFromTime.trim())) {
    payload.urgentFromTime = leave.urgentFromTime.trim();
  }
  if (leave.replacementCaregiverId && leave.replacementCaregiverId.trim()) {
    payload.replacementCaregiverId = clip(leave.replacementCaregiverId, 64);
  }
  if (leave.replacementCaregiverName && leave.replacementCaregiverName.trim()) {
    payload.replacementCaregiverName = clip(leave.replacementCaregiverName, 60);
  }
  if (leave.affectedShiftCode && ['A', 'B', 'C', 'D', 'OFF'].includes(leave.affectedShiftCode)) {
    payload.affectedShiftCode = leave.affectedShiftCode;
  }
  if (typeof leave.affectsNightWatch === 'boolean') {
    payload.affectsNightWatch = leave.affectsNightWatch;
  }
  if (leave.updatedAtIso && leave.updatedAtIso.trim()) {
    payload.updatedAtIso = clip(leave.updatedAtIso, 40);
  }
  if (leave.adminNote && leave.adminNote.trim()) {
    payload.adminNote = clip(leave.adminNote, 200);
  }

  try {
    await setDoc(subDocRef('caregiverLeaves', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
  }
}

export async function updateCaregiverLeaveInCloud(
  leaveId: string,
  patch: CaregiverLeaveUpdatePatch
): Promise<void> {
  const safeId = sanitizeId(leaveId, 80);
  const path = `households/${HOUSEHOLD_ID}/caregiverLeaves/${safeId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
    updatedAtIso: clip(patch.updatedAtIso, 40, new Date().toISOString()) || new Date().toISOString(),
  };
  if (
    patch.leaveType &&
    ['quota_30', 'personal', 'sick_cert', 'sick_no_cert', 'sudden', 'sick', 'swap_shift'].includes(
      patch.leaveType
    )
  ) {
    payload.leaveType = patch.leaveType;
  }
  if (Array.isArray(patch.dates) && patch.dates.length > 0) {
    const sortedDates = Array.from(
      new Set(patch.dates.map((d) => sanitizeDateKey(d)).slice(0, 31))
    ).sort();
    payload.dates = sortedDates;
    payload.startDate = sortedDates[0];
    payload.endDate = sortedDates[sortedDates.length - 1];
  } else {
    if (patch.startDate) payload.startDate = sanitizeDateKey(patch.startDate);
    if (patch.endDate) payload.endDate = sanitizeDateKey(patch.endDate);
  }
  if (typeof patch.quotaDays === 'number' && Number.isFinite(patch.quotaDays)) {
    payload.quotaDays = Math.max(0, Math.min(31, patch.quotaDays));
  }
  if (typeof patch.year === 'number' && Number.isFinite(patch.year)) {
    payload.year = Math.max(2020, Math.min(2100, Math.round(patch.year)));
  }
  if (typeof patch.noticeDays === 'number' && Number.isFinite(patch.noticeDays)) {
    payload.noticeDays = Math.max(-365, Math.min(730, Math.round(patch.noticeDays)));
  }
  if (typeof patch.reason === 'string') {
    payload.reason = clip(patch.reason, 200);
  }
  if (patch.status && ['pending', 'approved', 'admin_recorded', 'cancelled'].includes(patch.status)) {
    payload.status = patch.status;
  }
  if (typeof patch.replacementCaregiverId === 'string') {
    payload.replacementCaregiverId = clip(patch.replacementCaregiverId, 64);
  }
  if (typeof patch.replacementCaregiverName === 'string') {
    payload.replacementCaregiverName = clip(patch.replacementCaregiverName, 60);
  }
  if (typeof patch.adminNote === 'string') {
    payload.adminNote = clip(patch.adminNote, 200);
  }

  try {
    await updateDoc(subDocRef('caregiverLeaves', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function deleteCaregiverLeaveFromCloud(leaveId: string): Promise<void> {
  const safeId = sanitizeId(leaveId, 80);
  const path = `households/${HOUSEHOLD_ID}/caregiverLeaves/${safeId}`;
  try {
    await deleteDoc(subDocRef('caregiverLeaves', safeId));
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

  const payload: Record<string, unknown> = {
    actionId: safeId,
    allowedTeams,
    mode: perm.mode === 'individual' ? 'individual' : 'team',
    allowedMemberIds,
    verificationMode,
    updatedAt: serverTimestamp(),
  };

  if (perm.customLabel && perm.customLabel.trim()) {
    payload.customLabel = clip(perm.customLabel, 100);
  }
  if (perm.customDescription && perm.customDescription.trim()) {
    payload.customDescription = clip(perm.customDescription, 200);
  }
  if (perm.customStartTime && /^[0-2][0-9]:[0-5][0-9]$/.test(perm.customStartTime.trim())) {
    payload.customStartTime = perm.customStartTime.trim();
  }
  if (perm.customEndTime && /^[0-2][0-9]:[0-5][0-9]$/.test(perm.customEndTime.trim())) {
    payload.customEndTime = perm.customEndTime.trim();
  }
  if (perm.customTimeWindowLabel && perm.customTimeWindowLabel.trim()) {
    payload.customTimeWindowLabel = clip(perm.customTimeWindowLabel, 80);
  }
  const customScheduleDays = sanitizeActionScheduleDays(perm.customScheduleDays);
  if (customScheduleDays) {
    payload.customScheduleDays = customScheduleDays;
  }
  if (typeof perm.customFineEnabled === 'boolean') {
    payload.customFineEnabled = perm.customFineEnabled;
  }
  if (
    perm.customPenaltyType &&
    ['none', 'money', 'free_day'].includes(perm.customPenaltyType)
  ) {
    payload.customPenaltyType = perm.customPenaltyType;
  }
  if (
    perm.customFineStartTime &&
    /^[0-2][0-9]:[0-5][0-9]$/.test(perm.customFineStartTime.trim())
  ) {
    payload.customFineStartTime = perm.customFineStartTime.trim();
  }
  if (
    typeof perm.customFinePerMinute === 'number' &&
    Number.isFinite(perm.customFinePerMinute)
  ) {
    payload.customFinePerMinute = Math.min(500, Math.max(1, Math.round(perm.customFinePerMinute)));
  }
  if (typeof perm.customFineCap === 'number' && Number.isFinite(perm.customFineCap)) {
    payload.customFineCap = Math.min(5000, Math.max(0, Math.round(perm.customFineCap)));
  }
  if (typeof perm.enabled === 'boolean') {
    payload.enabled = perm.enabled;
  }

  try {
    await setDoc(subDocRef('permissions', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, { rethrow: false });
  }
}

export async function saveCustomActionToCloud(action: CustomAction): Promise<void> {
  const safeId = sanitizeId(action.id, 64);
  const path = `households/${HOUSEHOLD_ID}/customActions/${safeId}`;
  const scheduleDays = sanitizeActionScheduleDays(action.scheduleDays);
  const payload: Record<string, unknown> = {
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
  if (scheduleDays) {
    payload.scheduleDays = scheduleDays;
  }
  if (typeof action.fineEnabled === 'boolean') {
    payload.fineEnabled = action.fineEnabled;
  }
  if (action.penaltyType && ['none', 'money', 'free_day'].includes(action.penaltyType)) {
    payload.penaltyType = action.penaltyType;
  }
  if (action.fineStartTime && /^[0-2][0-9]:[0-5][0-9]$/.test(action.fineStartTime.trim())) {
    payload.fineStartTime = action.fineStartTime.trim();
  }
  if (typeof action.finePerMinute === 'number' && Number.isFinite(action.finePerMinute)) {
    payload.finePerMinute = Math.min(500, Math.max(1, Math.round(action.finePerMinute)));
  }
  if (typeof action.fineCap === 'number' && Number.isFinite(action.fineCap)) {
    payload.fineCap = Math.min(5000, Math.max(0, Math.round(action.fineCap)));
  }
  if (typeof action.enabled === 'boolean') {
    payload.enabled = action.enabled;
  }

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

const VALID_KID_EXTRA_CATEGORIES: KidExtraCategory[] = [
  'illness',
  'lost_item',
  'purchase_request',
  'receipt',
  'clothing_size',
  'health_metrics',
];

export async function saveKidExtraRecordToCloud(record: KidExtraRecord): Promise<void> {
  const safeId = sanitizeId(record.id, 80);
  const path = `households/${HOUSEHOLD_ID}/kidExtraRecords/${safeId}`;
  const payload: Record<string, unknown> = {
    id: safeId,
    category: VALID_KID_EXTRA_CATEGORIES.includes(record.category) ? record.category : 'illness',
    memberId: sanitizeId(record.memberId, 64),
    memberNickname: clip(record.memberNickname, 40, 'น้อง') || 'น้อง',
    memberTeam: (['elder', 'senior', 'junior', 'house'] as const).includes(record.memberTeam)
      ? record.memberTeam
      : 'junior',
    dateKey: sanitizeDateKey(record.dateKey),
    timeString: sanitizeTimeHHMM(record.timeString, '07:00'),
    title: clip(record.title, 120, 'รายการเพิ่มเติม') || 'รายการเพิ่มเติม',
    status: record.status === 'resolved' ? 'resolved' : 'pending',
    sheetSynced: Boolean(record.sheetSynced),
    createdAtIso: clip(record.createdAtIso, 40, new Date().toISOString()) || new Date().toISOString(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (record.details && record.details.trim()) {
    payload.details = clip(record.details, 300);
  }
  if (record.severity && ['low', 'medium', 'high'].includes(record.severity)) {
    payload.severity = record.severity;
  }
  if (
    typeof record.temperatureC === 'number' &&
    Number.isFinite(record.temperatureC) &&
    record.temperatureC >= 30 &&
    record.temperatureC <= 45
  ) {
    payload.temperatureC = Math.round(record.temperatureC * 10) / 10;
  }
  if (record.location && record.location.trim()) {
    payload.location = clip(record.location, 120);
  }
  if (
    typeof record.amountBaht === 'number' &&
    Number.isFinite(record.amountBaht) &&
    record.amountBaht >= 0 &&
    record.amountBaht <= 1000000
  ) {
    payload.amountBaht = Math.round(record.amountBaht * 100) / 100;
  }
  if (record.shirtSize && record.shirtSize.trim()) {
    payload.shirtSize = clip(record.shirtSize, 30);
  }
  if (record.pantsSize && record.pantsSize.trim()) {
    payload.pantsSize = clip(record.pantsSize, 30);
  }
  if (record.shoeSize && record.shoeSize.trim()) {
    payload.shoeSize = clip(record.shoeSize, 30);
  }
  if (
    typeof record.weightKg === 'number' &&
    Number.isFinite(record.weightKg) &&
    record.weightKg >= 0 &&
    record.weightKg <= 250
  ) {
    payload.weightKg = Math.round(record.weightKg * 10) / 10;
  }
  if (
    typeof record.heightCm === 'number' &&
    Number.isFinite(record.heightCm) &&
    record.heightCm >= 0 &&
    record.heightCm <= 250
  ) {
    payload.heightCm = Math.round(record.heightCm * 10) / 10;
  }
  if (record.healthNote && record.healthNote.trim()) {
    payload.healthNote = clip(record.healthNote, 300);
  }
  if (record.handledBy && record.handledBy.trim()) {
    payload.handledBy = clip(record.handledBy, 40);
  }
  if (record.handledNote && record.handledNote.trim()) {
    payload.handledNote = clip(record.handledNote, 200);
  }

  try {
    await setDoc(subDocRef('kidExtraRecords', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
  }
}

export async function updateKidExtraRecordInCloud(
  recordId: string,
  patch: {
    status?: KidExtraStatus;
    handledBy?: string;
    handledNote?: string;
    sheetSynced?: boolean;
  }
): Promise<void> {
  const safeId = sanitizeId(recordId, 80);
  const path = `households/${HOUSEHOLD_ID}/kidExtraRecords/${safeId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.status === 'pending' || patch.status === 'resolved') {
    payload.status = patch.status;
  }
  if (typeof patch.handledBy === 'string') {
    payload.handledBy = clip(patch.handledBy, 40);
  }
  if (typeof patch.handledNote === 'string') {
    payload.handledNote = clip(patch.handledNote, 200);
  }
  if (typeof patch.sheetSynced === 'boolean') {
    payload.sheetSynced = patch.sheetSynced;
  }

  try {
    await updateDoc(subDocRef('kidExtraRecords', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function deleteKidExtraRecordFromCloud(recordId: string): Promise<void> {
  const safeId = sanitizeId(recordId, 80);
  const path = `households/${HOUSEHOLD_ID}/kidExtraRecords/${safeId}`;
  try {
    await deleteDoc(subDocRef('kidExtraRecords', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

export async function saveOffHoursLogToCloud(log: OffHoursLog): Promise<void> {
  const safeId = sanitizeId(log.id, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursLogs/${safeId}`;
  const startMs = Number.isFinite(log.startMs) && log.startMs > 0 ? log.startMs : Date.now();
  const payload: Record<string, unknown> = {
    id: safeId,
    personRole: (['driver', 'caregiver', 'member', 'other'] as OffHoursPersonRole[]).includes(
      log.personRole
    )
      ? log.personRole
      : 'driver',
    personName: clip(log.personName, 60, 'ผู้ปฏิบัติงาน') || 'ผู้ปฏิบัติงาน',
    dateKey: sanitizeDateKey(log.dateKey),
    startTime: sanitizeTimeHHMM(log.startTime, '00:00'),
    startMs,
    status: log.status === 'completed' ? 'completed' : 'active',
    reason: clip(log.reason, 160, 'ปฏิบัติงานนอกเวลางาน') || 'ปฏิบัติงานนอกเวลางาน',
    authMethod: (['admin_pin', 'creator_pin', 'admin_otp', 'creator_otp'] as OffHoursAuthMethod[]).includes(
      log.authMethod
    )
      ? log.authMethod
      : 'admin_pin',
    authorizedByRole: log.authorizedByRole === 'creator' ? 'creator' : 'admin',
    sheetSynced: Boolean(log.sheetSynced),
    createdAtIso: clip(log.createdAtIso, 40, new Date().toISOString()) || new Date().toISOString(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (log.personId && log.personId.trim()) {
    payload.personId = sanitizeId(log.personId, 64);
  }
  if (log.endTime && log.endTime.trim()) {
    payload.endTime = clip(log.endTime, 8);
  }
  if (typeof log.endMs === 'number' && Number.isFinite(log.endMs) && log.endMs >= startMs) {
    payload.endMs = log.endMs;
  }
  if (typeof log.durationMinutes === 'number' && Number.isFinite(log.durationMinutes)) {
    payload.durationMinutes = Math.max(0, Math.min(2880, Math.round(log.durationMinutes)));
  }
  if (log.note && log.note.trim()) {
    payload.note = clip(log.note, 200);
  }
  if (log.authOtpCode && /^[0-9]{4}$/.test(log.authOtpCode.trim())) {
    payload.authOtpCode = log.authOtpCode.trim();
  }
  if (log.verificationMethod === 'pin' || log.verificationMethod === 'camera') {
    payload.verificationMethod = log.verificationMethod;
  }

  try {
    await setDoc(subDocRef('offHoursLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
  }
}

export async function completeOffHoursLogInCloud(
  logId: string,
  patch: {
    endTime: string;
    endMs: number;
    durationMinutes: number;
    note?: string;
  }
): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursLogs/${safeId}`;
  const payload: Record<string, unknown> = {
    status: 'completed',
    endTime: clip(patch.endTime, 8, '00:00'),
    endMs: patch.endMs,
    durationMinutes: Math.max(0, Math.min(2880, Math.round(patch.durationMinutes))),
    sheetSynced: false,
    updatedAt: serverTimestamp(),
  };
  if (typeof patch.note === 'string' && patch.note.trim()) {
    payload.note = clip(patch.note, 200);
  }

  try {
    await updateDoc(subDocRef('offHoursLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function markOffHoursLogSheetSyncedInCloud(logId: string): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursLogs/${safeId}`;
  try {
    await updateDoc(subDocRef('offHoursLogs', safeId), {
      sheetSynced: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function deleteOffHoursLogFromCloud(logId: string): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursLogs/${safeId}`;
  try {
    await deleteDoc(subDocRef('offHoursLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

export async function saveOffHoursOtpToCloud(otp: OffHoursOtp): Promise<void> {
  const safeId = sanitizeId(otp.id, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursOtps/${safeId}`;
  const createdAtMs =
    Number.isFinite(otp.createdAtMs) && otp.createdAtMs > 0 ? otp.createdAtMs : Date.now();
  const expiresAtMs =
    Number.isFinite(otp.expiresAtMs) && otp.expiresAtMs >= createdAtMs
      ? otp.expiresAtMs
      : createdAtMs + 15 * 60 * 1000;

  const payload = {
    id: safeId,
    code: sanitizePin(otp.code, '0000'),
    issuedByRole: otp.issuedByRole === 'creator' ? 'creator' : 'admin',
    createdAtMs,
    expiresAtMs,
    used: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(subDocRef('offHoursOtps', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
  }
}

export async function markOffHoursOtpUsedInCloud(
  otpId: string,
  usedByName: string,
  usedAtMs: number
): Promise<void> {
  const safeId = sanitizeId(otpId, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursOtps/${safeId}`;
  try {
    await updateDoc(subDocRef('offHoursOtps', safeId), {
      used: true,
      usedByName: clip(usedByName, 60, 'ผู้ใช้งาน') || 'ผู้ใช้งาน',
      usedAtMs: Math.max(0, Math.round(usedAtMs)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function deleteOffHoursOtpFromCloud(otpId: string): Promise<void> {
  const safeId = sanitizeId(otpId, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursOtps/${safeId}`;
  try {
    await deleteDoc(subDocRef('offHoursOtps', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

export async function saveOffHoursDailySummaryToCloud(
  summary: OffHoursDailySummary
): Promise<void> {
  const safeId = sanitizeId(summary.id, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursSummaries/${safeId}`;
  const ref = subDocRef('offHoursSummaries', safeId);

  const validSessionIds = (Array.isArray(summary.sessionIds) ? summary.sessionIds : [])
    .map((sid) => sanitizeId(String(sid), 80))
    .slice(0, 100);
  if (validSessionIds.length === 0) {
    validSessionIds.push(`round_${Date.now()}`);
  }

  const mutableFields: Record<string, unknown> = {
    id: safeId,
    dateKey: sanitizeDateKey(summary.dateKey),
    personRole: ['driver', 'caregiver', 'member', 'other'].includes(summary.personRole)
      ? summary.personRole
      : 'driver',
    personName: clip(summary.personName, 60, 'ผู้ปฏิบัติงาน') || 'ผู้ปฏิบัติงาน',
    sessionCount: Math.max(1, Math.min(100, Math.round(Number(summary.sessionCount) || 1))),
    sessionIds: validSessionIds,
    totalMinutes: Math.max(0, Math.min(2880, Math.round(Number(summary.totalMinutes) || 0))),
    lockedTime: sanitizeTimeHHMM(summary.lockedTime, '00:00'),
    lockedAtMs:
      Number.isFinite(summary.lockedAtMs) && summary.lockedAtMs > 0
        ? summary.lockedAtMs
        : Date.now(),
    authMethod: (
      ['admin_pin', 'creator_pin', 'admin_otp', 'creator_otp'].includes(summary.authMethod)
        ? summary.authMethod
        : 'admin_pin'
    ) as OffHoursAuthMethod,
    authorizedByRole: summary.authorizedByRole === 'creator' ? 'creator' : 'admin',
    sheetSynced: Boolean(summary.sheetSynced),
    createdAtIso:
      clip(summary.createdAtIso, 40, new Date().toISOString()) || new Date().toISOString(),
    updatedAt: serverTimestamp(),
  };

  if (summary.personId && summary.personId.trim()) {
    mutableFields.personId = sanitizeId(summary.personId, 64);
  }
  if (summary.authOtpCode && /^[0-9]{4}$/.test(summary.authOtpCode.trim())) {
    mutableFields.authOtpCode = summary.authOtpCode.trim();
  }
  if (summary.note && summary.note.trim()) {
    mutableFields.note = clip(summary.note, 200);
  }

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        sessionCount: mutableFields.sessionCount,
        sessionIds: mutableFields.sessionIds,
        totalMinutes: mutableFields.totalMinutes,
        lockedTime: mutableFields.lockedTime,
        lockedAtMs: mutableFields.lockedAtMs,
        authMethod: mutableFields.authMethod,
        ...(mutableFields.authOtpCode ? { authOtpCode: mutableFields.authOtpCode } : {}),
        authorizedByRole: mutableFields.authorizedByRole,
        ...(mutableFields.note ? { note: mutableFields.note } : {}),
        sheetSynced: mutableFields.sheetSynced,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path, { rethrow: false });
  }
}

export async function markOffHoursDailySummarySheetSyncedInCloud(summaryId: string): Promise<void> {
  const safeId = sanitizeId(summaryId, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursSummaries/${safeId}`;
  try {
    await updateDoc(subDocRef('offHoursSummaries', safeId), {
      sheetSynced: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function deleteOffHoursDailySummaryFromCloud(summaryId: string): Promise<void> {
  const safeId = sanitizeId(summaryId, 80);
  const path = `households/${HOUSEHOLD_ID}/offHoursSummaries/${safeId}`;
  try {
    await deleteDoc(subDocRef('offHoursSummaries', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

export async function saveDrivingOtLogToCloud(log: DrivingOtLog): Promise<void> {
  const safeId = sanitizeId(log.id, 80);
  const path = `households/${HOUSEHOLD_ID}/drivingOtLogs/${safeId}`;
  const driverId: DrivingOtDriverId = log.driverId === 'cg-kuk' ? 'cg-kuk' : 'cg-kik';
  const payload: Record<string, unknown> = {
    id: safeId,
    driverId,
    driverName: clip(log.driverName, 40, driverId === 'cg-kuk' ? 'พี่กุ๊ก' : 'พี่กิ๊ก') || 'พี่กิ๊ก',
    destination: clip(log.destination, 160, 'ขับรถปฏิบัติภารกิจ') || 'ขับรถปฏิบัติภารกิจ',
    dateKey: sanitizeDateKey(log.dateKey),
    startTime: sanitizeTimeHHMM(log.startTime, '08:00'),
    startMs: Math.max(1, Number(log.startMs) || Date.now()),
    status: 'driving',
    createdAtIso: clip(log.createdAtIso, 40, new Date().toISOString()) || new Date().toISOString(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (log.note && log.note.trim()) {
    payload.note = clip(log.note, 240);
  }
  try {
    await setDoc(subDocRef('drivingOtLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
  }
}

export async function completeDrivingOtLogInCloud(
  logId: string,
  patch: {
    endTime: string;
    endMs: number;
    durationMinutes: number;
    hoursNet: number;
    note?: string;
  }
): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/drivingOtLogs/${safeId}`;
  const payload: Record<string, unknown> = {
    status: 'pending',
    endTime: sanitizeTimeHHMM(patch.endTime, '17:00'),
    endMs: Math.max(0, Number(patch.endMs) || Date.now()),
    durationMinutes: Math.min(2880, Math.max(0, Math.round(patch.durationMinutes))),
    hoursNet: Math.min(48, Math.max(0, Number(patch.hoursNet) || 0)),
    updatedAt: serverTimestamp(),
  };
  if (patch.note !== undefined && patch.note.trim()) {
    payload.note = clip(patch.note, 240);
  }
  try {
    await updateDoc(subDocRef('drivingOtLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function reviewDrivingOtLogInCloud(
  logId: string,
  patch: {
    status: 'approved' | 'rejected';
    reviewedBy: string;
    reviewedAtIso: string;
    reviewNote?: string;
  }
): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/drivingOtLogs/${safeId}`;
  const payload: Record<string, unknown> = {
    status: patch.status,
    reviewedBy: clip(patch.reviewedBy, 60, 'พี่เหว่า (ผู้จัดการ)'),
    reviewedAtIso: clip(patch.reviewedAtIso, 40, new Date().toISOString()),
    updatedAt: serverTimestamp(),
  };
  if (patch.reviewNote && patch.reviewNote.trim()) {
    payload.reviewNote = clip(patch.reviewNote, 200);
  }
  try {
    await updateDoc(subDocRef('drivingOtLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function deleteDrivingOtLogFromCloud(logId: string): Promise<void> {
  const safeId = sanitizeId(logId, 80);
  const path = `households/${HOUSEHOLD_ID}/drivingOtLogs/${safeId}`;
  try {
    await deleteDoc(subDocRef('drivingOtLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path, { rethrow: false });
  }
}

export async function saveDrivingOtRedemptionToCloud(
  redemption: DrivingOtRedemption
): Promise<void> {
  const safeId = sanitizeId(redemption.id, 80);
  const path = `households/${HOUSEHOLD_ID}/drivingOtRedemptions/${safeId}`;
  const driverId: DrivingOtDriverId = redemption.driverId === 'cg-kuk' ? 'cg-kuk' : 'cg-kik';
  const daysRequested = Math.min(30, Math.max(1, Math.round(redemption.daysRequested || 1)));
  const hoursDeducted = Math.min(240, Math.max(8, Math.round(redemption.hoursDeducted || daysRequested * 8)));
  const payload: Record<string, unknown> = {
    id: safeId,
    driverId,
    driverName: clip(redemption.driverName, 40, driverId === 'cg-kuk' ? 'พี่กุ๊ก' : 'พี่กิ๊ก') || 'พี่กิ๊ก',
    leaveDate: sanitizeDateKey(redemption.leaveDate),
    daysRequested,
    hoursDeducted,
    status: 'pending',
    createdAtIso:
      clip(redemption.createdAtIso, 40, new Date().toISOString()) || new Date().toISOString(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (redemption.reason && redemption.reason.trim()) {
    payload.reason = clip(redemption.reason, 240);
  }
  try {
    await setDoc(subDocRef('drivingOtRedemptions', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path, { rethrow: false });
  }
}

export async function reviewDrivingOtRedemptionInCloud(
  redemptionId: string,
  patch: {
    status: 'approved' | 'rejected';
    reviewedBy: string;
    reviewedAtIso: string;
    reviewNote?: string;
  }
): Promise<void> {
  const safeId = sanitizeId(redemptionId, 80);
  const path = `households/${HOUSEHOLD_ID}/drivingOtRedemptions/${safeId}`;
  const payload: Record<string, unknown> = {
    status: patch.status,
    reviewedBy: clip(patch.reviewedBy, 60, 'พี่เหว่า (ผู้จัดการ)'),
    reviewedAtIso: clip(patch.reviewedAtIso, 40, new Date().toISOString()),
    updatedAt: serverTimestamp(),
  };
  if (patch.reviewNote && patch.reviewNote.trim()) {
    payload.reviewNote = clip(patch.reviewNote, 200);
  }
  try {
    await updateDoc(subDocRef('drivingOtRedemptions', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path, { rethrow: false });
  }
}

export async function deleteDrivingOtRedemptionFromCloud(redemptionId: string): Promise<void> {
  const safeId = sanitizeId(redemptionId, 80);
  const path = `households/${HOUSEHOLD_ID}/drivingOtRedemptions/${safeId}`;
  try {
    await deleteDoc(subDocRef('drivingOtRedemptions', safeId));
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
  onCaregiverLeaves: (leaves: CaregiverLeaveRequest[]) => void;
  onKidExtraRecords?: (records: KidExtraRecord[]) => void;
  onOffHoursLogs?: (logs: OffHoursLog[]) => void;
  onOffHoursOtps?: (otps: OffHoursOtp[]) => void;
  onOffHoursSummaries?: (summaries: OffHoursDailySummary[]) => void;
  onDrivingOtLogs?: (logs: DrivingOtLog[]) => void;
  onDrivingOtRedemptions?: (redemptions: DrivingOtRedemption[]) => void;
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
        if (
          d.dayMode === 'auto' ||
          d.dayMode === 'normal' ||
          d.dayMode === 'holiday' ||
          d.dayMode === 'school'
        ) {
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
        if (
          typeof d.festivalThemeOverride === 'string' &&
          [
            'auto',
            'normal',
            'new_year',
            'childrens_day',
            'chinese_new_year',
            'valentine',
            'songkran',
            'mothers_day',
            'halloween',
            'loy_krathong',
            'fathers_day',
            'christmas',
          ].includes(d.festivalThemeOverride)
        ) {
          patch.festivalThemeOverride = d.festivalThemeOverride as FestivalThemeOverride;
        }
        if (typeof d.caregiverWeekendSchoolDay === 'boolean') {
          patch.caregiverWeekendSchoolDay = false;
        }
        if (typeof d.caregiverAttendanceEnabled === 'boolean') {
          patch.caregiverAttendanceEnabled = d.caregiverAttendanceEnabled;
        }
        if (typeof d.caregiverRequirePin === 'boolean') {
          patch.caregiverRequirePin = d.caregiverRequirePin;
        }
        if (typeof d.caregiverRequireCamera === 'boolean') {
          patch.caregiverRequireCamera = d.caregiverRequireCamera;
        }
        if (typeof d.caregiverEarlyUnlockDateKey === 'string') {
          patch.caregiverEarlyUnlockDateKey = d.caregiverEarlyUnlockDateKey;
        }
        if (Array.isArray(d.caregiverEarlyUnlockIds)) {
          patch.caregiverEarlyUnlockIds = d.caregiverEarlyUnlockIds.map(String);
        }
        if (Array.isArray(d.caregiverBlockedLeaveDates)) {
          patch.caregiverBlockedLeaveDates = Array.from(
            new Set(
              d.caregiverBlockedLeaveDates
                .map(String)
                .filter((dt) => /^\d{4}-\d{2}-\d{2}$/.test(dt))
            )
          ).sort();
        }
        if (typeof d.caregiverBlockedLeaveNote === 'string') {
          patch.caregiverBlockedLeaveNote = d.caregiverBlockedLeaveNote;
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
        const loadedLinks: BearEyeQuickLinks = {};
        let hasAnyQuickLinkField = false;
        for (const key of BEAR_EYE_QUICK_LINK_KEYS) {
          const firestoreField = BEAR_EYE_FIRESTORE_FIELD_MAP[key];
          if (typeof d[firestoreField] === 'string') {
            hasAnyQuickLinkField = true;
            const cleaned = sanitizeQuickLinkUrl(d[firestoreField]);
            if (cleaned) {
              loadedLinks[key] = cleaned;
            }
          }
        }
        if (hasAnyQuickLinkField) {
          patch.bearEyeQuickLinks = loadedLinks;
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
            penaltyType:
              v.penaltyType === 'none' || v.penaltyType === 'money' || v.penaltyType === 'free_day'
                ? (v.penaltyType as ActionPenaltyType)
                : undefined,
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
            customLabel: typeof v.customLabel === 'string' && v.customLabel.trim() ? v.customLabel : undefined,
            customDescription:
              typeof v.customDescription === 'string' && v.customDescription.trim()
                ? v.customDescription
                : undefined,
            customStartTime:
              typeof v.customStartTime === 'string' && /^[0-2][0-9]:[0-5][0-9]$/.test(v.customStartTime)
                ? v.customStartTime
                : undefined,
            customEndTime:
              typeof v.customEndTime === 'string' && /^[0-2][0-9]:[0-5][0-9]$/.test(v.customEndTime)
                ? v.customEndTime
                : undefined,
            customTimeWindowLabel:
              typeof v.customTimeWindowLabel === 'string' && v.customTimeWindowLabel.trim()
                ? v.customTimeWindowLabel
                : undefined,
            customScheduleDays: sanitizeActionScheduleDays(v.customScheduleDays),
            customFineEnabled:
              typeof v.customFineEnabled === 'boolean' ? v.customFineEnabled : undefined,
            customPenaltyType:
              v.customPenaltyType === 'none' ||
              v.customPenaltyType === 'money' ||
              v.customPenaltyType === 'free_day'
                ? (v.customPenaltyType as ActionPenaltyType)
                : undefined,
            customFineStartTime:
              typeof v.customFineStartTime === 'string' &&
              /^[0-2][0-9]:[0-5][0-9]$/.test(v.customFineStartTime)
                ? v.customFineStartTime
                : undefined,
            customFinePerMinute:
              typeof v.customFinePerMinute === 'number' && Number.isFinite(v.customFinePerMinute)
                ? v.customFinePerMinute
                : undefined,
            customFineCap:
              typeof v.customFineCap === 'number' && Number.isFinite(v.customFineCap)
                ? v.customFineCap
                : undefined,
            enabled: typeof v.enabled === 'boolean' ? v.enabled : undefined,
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
            scheduleDays: sanitizeActionScheduleDays(v.scheduleDays),
            startTime: String(v.startTime ?? '08:00'),
            endTime: String(v.endTime ?? '20:00'),
            phoneEffect: (['none', 'stored', 'with_kid', 'charging_deposit'].includes(v.phoneEffect)
              ? v.phoneEffect
              : 'none') as CustomAction['phoneEffect'],
            fineEnabled: typeof v.fineEnabled === 'boolean' ? v.fineEnabled : undefined,
            penaltyType:
              v.penaltyType === 'none' || v.penaltyType === 'money' || v.penaltyType === 'free_day'
                ? (v.penaltyType as ActionPenaltyType)
                : undefined,
            fineStartTime:
              typeof v.fineStartTime === 'string' && /^[0-2][0-9]:[0-5][0-9]$/.test(v.fineStartTime)
                ? v.fineStartTime
                : undefined,
            finePerMinute:
              typeof v.finePerMinute === 'number' && Number.isFinite(v.finePerMinute)
                ? v.finePerMinute
                : undefined,
            fineCap:
              typeof v.fineCap === 'number' && Number.isFinite(v.fineCap) ? v.fineCap : undefined,
            enabled: typeof v.enabled === 'boolean' ? v.enabled : undefined,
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

  // 8. Caregiver Leave Requests (Advance 30-day quota & Urgent 10s leaves)
  unsubs.push(
    onSnapshot(
      query(subColRef('caregiverLeaves'), orderBy('createdAtIso', 'desc'), limit(200)),
      (snap) => {
        const leaves: CaregiverLeaveRequest[] = snap.docs.map((d) => {
          const v = d.data();
          const rawDates = Array.isArray(v.dates) ? v.dates.map(String) : [];
          return {
            id: String(v.id ?? d.id),
            formKind: v.formKind === 'urgent' ? 'urgent' : 'advance',
            caregiverId: String(v.caregiverId ?? ''),
            caregiverNickname: String(v.caregiverNickname ?? ''),
            leaveType: (
              [
                'quota_30',
                'personal',
                'sick_cert',
                'sick_no_cert',
                'sudden',
                'sick',
                'swap_shift',
              ].includes(v.leaveType)
                ? v.leaveType
                : 'quota_30'
            ) as CaregiverLeaveType,
            dates: rawDates,
            startDate: String(v.startDate ?? rawDates[0] ?? ''),
            endDate: String(v.endDate ?? rawDates[rawDates.length - 1] ?? ''),
            quotaDays: Number(v.quotaDays ?? rawDates.length),
            year: Number(v.year ?? new Date().getFullYear()),
            noticeDays: Number(v.noticeDays ?? 0),
            status: (
              ['pending', 'approved', 'admin_recorded', 'cancelled'].includes(v.status)
                ? v.status
                : 'pending'
            ) as CaregiverLeaveStatus,
            reason: typeof v.reason === 'string' ? v.reason : undefined,
            urgentPeriod:
              v.urgentPeriod === 'full_day' ||
              v.urgentPeriod === 'half_morning' ||
              v.urgentPeriod === 'from_time'
                ? (v.urgentPeriod as CaregiverUrgentPeriod)
                : undefined,
            urgentFromTime: typeof v.urgentFromTime === 'string' ? v.urgentFromTime : undefined,
            replacementCaregiverId:
              typeof v.replacementCaregiverId === 'string' ? v.replacementCaregiverId : undefined,
            replacementCaregiverName:
              typeof v.replacementCaregiverName === 'string'
                ? v.replacementCaregiverName
                : undefined,
            affectedShiftCode: ['A', 'B', 'C', 'D', 'OFF'].includes(v.affectedShiftCode)
              ? (v.affectedShiftCode as CaregiverShiftCode | 'OFF')
              : undefined,
            affectsNightWatch:
              typeof v.affectsNightWatch === 'boolean' ? v.affectsNightWatch : undefined,
            createdAtIso: String(v.createdAtIso ?? ''),
            updatedAtIso: typeof v.updatedAtIso === 'string' ? v.updatedAtIso : undefined,
            adminNote: typeof v.adminNote === 'string' ? v.adminNote : undefined,
          };
        });
        handlers.onCaregiverLeaves(leaves);
      },
      (err) => {
        handleFirestoreError(
          err,
          OperationType.LIST,
          `households/${HOUSEHOLD_ID}/caregiverLeaves`,
          { rethrow: false }
        );
      }
    )
  );

  // 9. Kid Extra Records (Illness, Lost items, Purchases, Receipts, Clothing/Shoe sizes, Health metrics)
  if (handlers.onKidExtraRecords) {
    unsubs.push(
      onSnapshot(
        query(subColRef('kidExtraRecords'), orderBy('createdAtIso', 'desc'), limit(250)),
        (snap) => {
          const records: KidExtraRecord[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: String(v.id ?? d.id),
              category: (VALID_KID_EXTRA_CATEGORIES.includes(v.category)
                ? v.category
                : 'illness') as KidExtraCategory,
              memberId: String(v.memberId ?? ''),
              memberNickname: String(v.memberNickname ?? ''),
              memberTeam: (['elder', 'senior', 'junior', 'house'].includes(v.memberTeam)
                ? v.memberTeam
                : 'junior') as TeamId | 'house',
              dateKey: String(v.dateKey ?? ''),
              timeString: String(v.timeString ?? '00:00'),
              title: String(v.title ?? ''),
              details: typeof v.details === 'string' ? v.details : undefined,
              severity:
                v.severity === 'low' || v.severity === 'medium' || v.severity === 'high'
                  ? v.severity
                  : undefined,
              temperatureC: typeof v.temperatureC === 'number' ? v.temperatureC : undefined,
              location: typeof v.location === 'string' ? v.location : undefined,
              amountBaht: typeof v.amountBaht === 'number' ? v.amountBaht : undefined,
              shirtSize: typeof v.shirtSize === 'string' ? v.shirtSize : undefined,
              pantsSize: typeof v.pantsSize === 'string' ? v.pantsSize : undefined,
              shoeSize: typeof v.shoeSize === 'string' ? v.shoeSize : undefined,
              weightKg: typeof v.weightKg === 'number' ? v.weightKg : undefined,
              heightCm: typeof v.heightCm === 'number' ? v.heightCm : undefined,
              healthNote: typeof v.healthNote === 'string' ? v.healthNote : undefined,
              status: v.status === 'resolved' ? 'resolved' : 'pending',
              handledBy: typeof v.handledBy === 'string' ? v.handledBy : undefined,
              handledNote: typeof v.handledNote === 'string' ? v.handledNote : undefined,
              sheetSynced: Boolean(v.sheetSynced),
              createdAtIso: String(v.createdAtIso ?? ''),
            };
          });
          handlers.onKidExtraRecords?.(records);
        },
        (err) => {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `households/${HOUSEHOLD_ID}/kidExtraRecords`,
            { rethrow: false }
          );
        }
      )
    );
  }

  // 10. Off-Hours Work/Driving Logs
  if (handlers.onOffHoursLogs) {
    unsubs.push(
      onSnapshot(
        query(subColRef('offHoursLogs'), orderBy('startMs', 'desc'), limit(120)),
        (snap) => {
          const logs: OffHoursLog[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: String(v.id ?? d.id),
              personRole: (['driver', 'caregiver', 'member', 'other'].includes(v.personRole)
                ? v.personRole
                : 'driver') as OffHoursPersonRole,
              personId: typeof v.personId === 'string' ? v.personId : undefined,
              personName: String(v.personName ?? ''),
              dateKey: String(v.dateKey ?? ''),
              startTime: String(v.startTime ?? '00:00'),
              startMs: Number(v.startMs ?? 0),
              endTime: typeof v.endTime === 'string' ? v.endTime : undefined,
              endMs: typeof v.endMs === 'number' ? v.endMs : undefined,
              durationMinutes: typeof v.durationMinutes === 'number' ? v.durationMinutes : undefined,
              status: v.status === 'completed' ? 'completed' : 'active',
              reason: String(v.reason ?? ''),
              note: typeof v.note === 'string' ? v.note : undefined,
              authMethod: (['admin_pin', 'creator_pin', 'admin_otp', 'creator_otp'].includes(
                v.authMethod
              )
                ? v.authMethod
                : 'admin_pin') as OffHoursAuthMethod,
              authOtpCode: typeof v.authOtpCode === 'string' ? v.authOtpCode : undefined,
              authorizedByRole: v.authorizedByRole === 'creator' ? 'creator' : 'admin',
              verificationMethod:
                v.verificationMethod === 'camera' || v.verificationMethod === 'pin'
                  ? v.verificationMethod
                  : undefined,
              sheetSynced: Boolean(v.sheetSynced),
              createdAtIso: String(v.createdAtIso ?? ''),
            };
          });
          handlers.onOffHoursLogs?.(logs);
        },
        (err) => {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `households/${HOUSEHOLD_ID}/offHoursLogs`,
            { rethrow: false }
          );
        }
      )
    );
  }

  // 11. Remote 4-digit Random OTPs issued by Manager or Creator
  if (handlers.onOffHoursOtps) {
    unsubs.push(
      onSnapshot(
        query(subColRef('offHoursOtps'), orderBy('createdAtMs', 'desc'), limit(20)),
        (snap) => {
          const otps: OffHoursOtp[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: String(v.id ?? d.id),
              code: String(v.code ?? '0000'),
              issuedByRole: v.issuedByRole === 'creator' ? 'creator' : 'admin',
              createdAtMs: Number(v.createdAtMs ?? 0),
              expiresAtMs: Number(v.expiresAtMs ?? 0),
              used: Boolean(v.used),
              usedByName: typeof v.usedByName === 'string' ? v.usedByName : undefined,
              usedAtMs: typeof v.usedAtMs === 'number' ? v.usedAtMs : undefined,
            };
          });
          handlers.onOffHoursOtps?.(otps);
        },
        (err) => {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `households/${HOUSEHOLD_ID}/offHoursOtps`,
            { rethrow: false }
          );
        }
      )
    );
  }

  // 12. Daily Off-Hours Locked Summaries
  if (handlers.onOffHoursSummaries) {
    unsubs.push(
      onSnapshot(
        query(subColRef('offHoursSummaries'), orderBy('lockedAtMs', 'desc'), limit(60)),
        (snap) => {
          const summaries: OffHoursDailySummary[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: String(v.id ?? d.id),
              dateKey: String(v.dateKey ?? ''),
              personRole: (['driver', 'caregiver', 'member', 'other'].includes(v.personRole)
                ? v.personRole
                : 'driver') as OffHoursPersonRole,
              personId: typeof v.personId === 'string' ? v.personId : undefined,
              personName: String(v.personName ?? ''),
              sessionCount: Number(v.sessionCount ?? 1),
              sessionIds: Array.isArray(v.sessionIds) ? v.sessionIds.map(String) : [],
              totalMinutes: Number(v.totalMinutes ?? 0),
              lockedTime: String(v.lockedTime ?? '00:00'),
              lockedAtMs: Number(v.lockedAtMs ?? 0),
              authMethod: (['admin_pin', 'creator_pin', 'admin_otp', 'creator_otp'].includes(
                v.authMethod
              )
                ? v.authMethod
                : 'admin_pin') as OffHoursAuthMethod,
              authOtpCode: typeof v.authOtpCode === 'string' ? v.authOtpCode : undefined,
              authorizedByRole: v.authorizedByRole === 'creator' ? 'creator' : 'admin',
              note: typeof v.note === 'string' ? v.note : undefined,
              sheetSynced: Boolean(v.sheetSynced),
              createdAtIso: String(v.createdAtIso ?? ''),
            };
          });
          handlers.onOffHoursSummaries?.(summaries);
        },
        (err) => {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `households/${HOUSEHOLD_ID}/offHoursSummaries`,
            { rethrow: false }
          );
        }
      )
    );
  }

  // 13. Driving OT Logs (cg-kik & cg-kuk)
  if (handlers.onDrivingOtLogs) {
    unsubs.push(
      onSnapshot(
        query(subColRef('drivingOtLogs'), orderBy('startMs', 'desc'), limit(200)),
        (snap) => {
          const logs: DrivingOtLog[] = snap.docs.map((d) => {
            const v = d.data();
            const driverId: DrivingOtDriverId = v.driverId === 'cg-kuk' ? 'cg-kuk' : 'cg-kik';
            const status: DrivingOtLogStatus =
              v.status === 'driving' ||
              v.status === 'pending' ||
              v.status === 'approved' ||
              v.status === 'rejected'
                ? v.status
                : 'pending';
            return {
              id: String(v.id ?? d.id),
              driverId,
              driverName: String(v.driverName ?? (driverId === 'cg-kuk' ? 'พี่กุ๊ก' : 'พี่กิ๊ก')),
              destination: String(v.destination ?? ''),
              note: typeof v.note === 'string' ? v.note : undefined,
              dateKey: String(v.dateKey ?? ''),
              startTime: String(v.startTime ?? '00:00'),
              startMs: Number(v.startMs ?? 0),
              endTime: typeof v.endTime === 'string' ? v.endTime : undefined,
              endMs: typeof v.endMs === 'number' ? v.endMs : undefined,
              durationMinutes:
                typeof v.durationMinutes === 'number' ? v.durationMinutes : undefined,
              hoursNet: typeof v.hoursNet === 'number' ? v.hoursNet : undefined,
              status,
              reviewedBy: typeof v.reviewedBy === 'string' ? v.reviewedBy : undefined,
              reviewedAtIso: typeof v.reviewedAtIso === 'string' ? v.reviewedAtIso : undefined,
              reviewNote: typeof v.reviewNote === 'string' ? v.reviewNote : undefined,
              createdAtIso: String(v.createdAtIso ?? ''),
            };
          });
          handlers.onDrivingOtLogs?.(logs);
        },
        (err) => {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `households/${HOUSEHOLD_ID}/drivingOtLogs`,
            { rethrow: false }
          );
        }
      )
    );
  }

  // 14. Driving OT Holiday Redemptions (8 hours = 1 holiday day)
  if (handlers.onDrivingOtRedemptions) {
    unsubs.push(
      onSnapshot(
        query(subColRef('drivingOtRedemptions'), orderBy('createdAtIso', 'desc'), limit(120)),
        (snap) => {
          const redemptions: DrivingOtRedemption[] = snap.docs.map((d) => {
            const v = d.data();
            const driverId: DrivingOtDriverId = v.driverId === 'cg-kuk' ? 'cg-kuk' : 'cg-kik';
            const status: DrivingOtRedemptionStatus =
              v.status === 'approved' || v.status === 'rejected' ? v.status : 'pending';
            return {
              id: String(v.id ?? d.id),
              driverId,
              driverName: String(v.driverName ?? (driverId === 'cg-kuk' ? 'พี่กุ๊ก' : 'พี่กิ๊ก')),
              leaveDate: String(v.leaveDate ?? ''),
              daysRequested: Number(v.daysRequested ?? 1),
              hoursDeducted: Number(v.hoursDeducted ?? 8),
              reason: typeof v.reason === 'string' ? v.reason : undefined,
              status,
              reviewedBy: typeof v.reviewedBy === 'string' ? v.reviewedBy : undefined,
              reviewedAtIso: typeof v.reviewedAtIso === 'string' ? v.reviewedAtIso : undefined,
              reviewNote: typeof v.reviewNote === 'string' ? v.reviewNote : undefined,
              createdAtIso: String(v.createdAtIso ?? ''),
            };
          });
          handlers.onDrivingOtRedemptions?.(redemptions);
        },
        (err) => {
          handleFirestoreError(
            err,
            OperationType.LIST,
            `households/${HOUSEHOLD_ID}/drivingOtRedemptions`,
            { rethrow: false }
          );
        }
      )
    );
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}
