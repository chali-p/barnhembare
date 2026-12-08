import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Dices,
  History,
  KeyRound,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  Timer,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  buildOffHoursDailySummaryId,
  buildOffHoursPersonKey,
  CREATOR_DEFAULT_PIN,
  getAdminOrCreatorRole,
} from '../data/initialData';
import {
  ActionDefinition,
  AppSettings,
  Caregiver,
  Member,
  OffHoursAuthMethod,
  OffHoursDailySummary,
  OffHoursLog,
  OffHoursOtp,
  OffHoursPersonRole,
} from '../types/routine';
import { formatDurationThai, getEffectiveTimestampMs } from '../utils/caregiverSchedule';
import { EffectiveClock } from '../utils/scheduleEngine';
import { CameraCheckInView } from './CameraCheckInView';
import { PinPad } from './PinPad';

export interface OffHoursSubmissionPayload {
  personRole: OffHoursPersonRole;
  personId?: string;
  personName: string;
  mode: 'start_active' | 'single_completed';
  reason: string;
  note?: string;
  authMethod: OffHoursAuthMethod;
  authOtpCode?: string;
  authorizedByRole: 'admin' | 'creator';
  verificationMethod: 'pin' | 'camera';
  photoDataUrl?: string;
}

export interface OffHoursSummaryLockPayload {
  dateKey: string;
  personRole: OffHoursPersonRole;
  personId?: string;
  personName: string;
  sessionIds: string[];
  totalMinutes: number;
  note?: string;
  authMethod: OffHoursAuthMethod;
  authOtpCode?: string;
  authorizedByRole: 'admin' | 'creator';
}

interface OffHoursModalProps {
  open: boolean;
  members: Member[];
  caregivers: Caregiver[];
  offHoursLogs: OffHoursLog[];
  offHoursSummaries: OffHoursDailySummary[];
  offHoursOtps: OffHoursOtp[];
  clock: EffectiveClock;
  settings: AppSettings;
  internetTimeOffsetMs: number;
  internetTimeSynced: boolean;
  onClose: () => void;
  onAddOffHoursLog: (payload: OffHoursSubmissionPayload) => Promise<void> | void;
  onCompleteOffHoursLog: (
    logId: string,
    note?: string,
    photoDataUrl?: string
  ) => Promise<void> | void;
  onLockDailySummary: (payload: OffHoursSummaryLockPayload) => Promise<void> | void;
  onCreateOtp: (role: 'admin' | 'creator') => OffHoursOtp;
  onConsumeOtp: (otpId: string, usedByName: string, usedAtMs: number) => void;
  onDeleteOtp: (otpId: string) => void;
}

type ModalTab = 'record' | 'history' | 'remote_otp';

interface PendingOffHoursDraft {
  personRole: OffHoursPersonRole;
  personId?: string;
  personName: string;
  mode: 'start_active' | 'single_completed';
  reason: string;
  note?: string;
  wantCamera: boolean;
  verifiedAuth?: {
    authMethod: OffHoursAuthMethod;
    authOtpCode?: string;
    authorizedByRole: 'admin' | 'creator';
  };
}

interface PendingSummaryLockDraft {
  personKey: string;
  dateKey: string;
  personRole: OffHoursPersonRole;
  personId?: string;
  personName: string;
  sessionIds: string[];
  totalMinutes: number;
  note?: string;
}

type SubView =
  | { kind: 'main' }
  | { kind: 'pin_verify'; draft: PendingOffHoursDraft }
  | { kind: 'pin_verify_summary'; draft: PendingSummaryLockDraft }
  | { kind: 'camera_create'; draft: PendingOffHoursDraft }
  | { kind: 'camera_complete'; log: OffHoursLog; noteDraft?: string };

const REASON_PRESETS = [
  'ขับรถนอกเวลางาน',
  'รับ–ส่งนอกเวลา',
  'พาไปหาหมอ / ฉุกเฉิน',
  'ซื้อของ / ธุระด่วน',
  'งานล่วงเวลา',
];

const ROLE_OPTIONS: { id: OffHoursPersonRole; label: string; emoji: string; hint: string }[] = [
  { id: 'driver', label: 'คนขับรถ', emoji: '🚗', hint: 'ขับรถนอกเวลา / รับ-ส่ง' },
  { id: 'caregiver', label: 'พี่เลี้ยง', emoji: '💼', hint: 'ดูแลงานนอกเวลา' },
  { id: 'member', label: 'สมาชิก/เด็ก', emoji: '🎒', hint: 'กิจกรรมนอกเวลา' },
  { id: 'other', label: 'อื่นๆ', emoji: '✨', hint: 'ระบุชื่อผู้ปฏิบัติงาน' },
];

function getRoleBadgeText(role: OffHoursPersonRole): string {
  switch (role) {
    case 'driver':
      return 'คนขับรถ';
    case 'caregiver':
      return 'พี่เลี้ยง';
    case 'member':
      return 'สมาชิก/เด็ก';
    default:
      return 'อื่นๆ';
  }
}

function getAuthBadgeText(log: OffHoursLog): string {
  if (log.authMethod === 'creator_otp') {
    return `เลขสุ่ม 4 ตัว (ผู้สร้าง${log.authOtpCode ? `: ${log.authOtpCode}` : ''})`;
  }
  if (log.authMethod === 'admin_otp') {
    return `เลขสุ่ม 4 ตัว (ผู้จัดการ${log.authOtpCode ? `: ${log.authOtpCode}` : ''})`;
  }
  if (log.authMethod === 'creator_pin') {
    return 'รหัสผู้สร้าง';
  }
  return 'รหัสผู้จัดการ';
}

export const OffHoursModal: React.FC<OffHoursModalProps> = ({
  open,
  members,
  caregivers,
  offHoursLogs,
  offHoursSummaries,
  offHoursOtps,
  clock,
  settings,
  internetTimeOffsetMs,
  internetTimeSynced,
  onClose,
  onAddOffHoursLog,
  onCompleteOffHoursLog,
  onLockDailySummary,
  onCreateOtp,
  onConsumeOtp,
  onDeleteOtp,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('record');
  const [subView, setSubView] = useState<SubView>({ kind: 'main' });

  // Form fields
  const [personRole, setPersonRole] = useState<OffHoursPersonRole>('driver');
  const [selectedPersonId, setSelectedPersonId] = useState<string>('');
  const [personName, setPersonName] = useState<string>('คนขับรถ');
  const [recordMode, setRecordMode] = useState<'start_active' | 'single_completed'>('start_active');
  const [reason, setReason] = useState<string>('ขับรถนอกเวลางาน');
  const [note, setNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [completeNotes, setCompleteNotes] = useState<Record<string, string>>({});
  const [summaryNotes, setSummaryNotes] = useState<Record<string, string>>({});

  // Verification PIN / OTP input
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinShakeKey, setPinShakeKey] = useState(0);
  const [isSubmittingCamera, setIsSubmittingCamera] = useState(false);

  // Remote OTP generator sub-tab (for Manager/Creator on remote phone)
  const [remoteRole, setRemoteRole] = useState<'admin' | 'creator' | null>(null);
  const [remotePinValue, setRemotePinValue] = useState('');
  const [remotePinError, setRemotePinError] = useState('');
  const [remotePinShakeKey, setRemotePinShakeKey] = useState(0);
  const [copiedOtpId, setCopiedOtpId] = useState<string | null>(null);

  // Lightbox & banner
  const [previewPhoto, setPreviewPhoto] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab('record');
      setSubView({ kind: 'main' });
      setPersonRole('driver');
      setSelectedPersonId('');
      setPersonName('คนขับรถ');
      setRecordMode('start_active');
      setReason('ขับรถนอกเวลางาน');
      setNote('');
      setFormError('');
      setCompleteNotes({});
      setSummaryNotes({});
      setPinValue('');
      setPinError('');
      setIsSubmittingCamera(false);
      setRemoteRole(null);
      setRemotePinValue('');
      setRemotePinError('');
      setCopiedOtpId(null);
      setPreviewPhoto(null);
      setBannerMessage(null);
    }
  }, [open]);

  const realNowMs = Date.now() + internetTimeOffsetMs;
  const effectiveNowMs = getEffectiveTimestampMs(clock);

  const activeLogs = useMemo(
    () => offHoursLogs.filter((l) => l.status === 'active'),
    [offHoursLogs]
  );

  const recentLogs = useMemo(() => offHoursLogs.slice(0, 60), [offHoursLogs]);

  const activeOtpsCount = useMemo(
    () => offHoursOtps.filter((o) => !o.used && realNowMs <= o.expiresAtMs).length,
    [offHoursOtps, realNowMs]
  );

  // Assign chronological round number (รอบที่ 1, รอบที่ 2, ...) per person per day
  const roundNumberByLogId = useMemo(() => {
    const groups = new Map<string, OffHoursLog[]>();
    offHoursLogs.forEach((l) => {
      const pKey = buildOffHoursPersonKey(l.personRole, l.personName, l.personId);
      const mapKey = `${l.dateKey}|${pKey}`;
      const list = groups.get(mapKey) ?? [];
      list.push(l);
      groups.set(mapKey, list);
    });
    const result: Record<string, number> = {};
    groups.forEach((list) => {
      const sorted = [...list].sort((a, b) => a.startMs - b.startMs);
      sorted.forEach((item, idx) => {
        result[item.id] = idx + 1;
      });
    });
    return result;
  }, [offHoursLogs]);

  const summaryById = useMemo(() => {
    const map: Record<string, OffHoursDailySummary> = {};
    offHoursSummaries.forEach((sum) => {
      map[sum.id] = sum;
    });
    return map;
  }, [offHoursSummaries]);

  // Group today's off-hours sessions by person so each person can lock daily total
  const todayPersonGroups = useMemo(() => {
    const todayLogs = offHoursLogs.filter((l) => l.dateKey === clock.dateKey);
    const map = new Map<
      string,
      {
        personKey: string;
        personRole: OffHoursPersonRole;
        personId?: string;
        personName: string;
        sessions: OffHoursLog[];
      }
    >();

    todayLogs.forEach((l) => {
      const personKey = buildOffHoursPersonKey(l.personRole, l.personName, l.personId);
      const existing = map.get(personKey);
      if (existing) {
        existing.sessions.push(l);
      } else {
        map.set(personKey, {
          personKey,
          personRole: l.personRole,
          personId: l.personId,
          personName: l.personName,
          sessions: [l],
        });
      }
    });

    return Array.from(map.values()).map((g) => {
      const sessions = [...g.sessions].sort((a, b) => a.startMs - b.startMs);
      const completedSessions = sessions.filter((s) => s.status === 'completed');
      const activeSessions = sessions.filter((s) => s.status === 'active');
      const totalCompletedMinutes = completedSessions.reduce((acc, s) => {
        if (typeof s.durationMinutes === 'number') return acc + s.durationMinutes;
        if (typeof s.endMs === 'number') {
          return acc + Math.max(0, Math.round((s.endMs - s.startMs) / 60000));
        }
        return acc;
      }, 0);
      const summaryId = buildOffHoursDailySummaryId(
        clock.dateKey,
        g.personRole,
        g.personName,
        g.personId
      );
      const existingSummary = summaryById[summaryId];
      const needsRelock = Boolean(
        existingSummary &&
          (existingSummary.sessionCount !== completedSessions.length ||
            existingSummary.totalMinutes !== totalCompletedMinutes)
      );

      return {
        ...g,
        sessions,
        completedSessions,
        activeSessions,
        totalCompletedMinutes,
        summaryId,
        existingSummary,
        needsRelock,
      };
    });
  }, [offHoursLogs, clock.dateKey, summaryById]);

  const selectedPersonTodayCount = useMemo(() => {
    const cleanName = personName.trim();
    if (!cleanName) return 0;
    const targetKey = buildOffHoursPersonKey(
      personRole,
      cleanName,
      selectedPersonId || undefined
    );
    return offHoursLogs.filter(
      (l) =>
        l.dateKey === clock.dateKey &&
        buildOffHoursPersonKey(l.personRole, l.personName, l.personId) === targetKey
    ).length;
  }, [offHoursLogs, clock.dateKey, personRole, personName, selectedPersonId]);

  if (!open) return null;

  const handleSelectRole = (role: OffHoursPersonRole) => {
    setPersonRole(role);
    setSelectedPersonId('');
    setFormError('');
    if (role === 'driver') {
      setPersonName('คนขับรถ');
      setReason('ขับรถนอกเวลางาน');
    } else if (role === 'caregiver') {
      const firstCg = caregivers[0];
      if (firstCg) {
        setSelectedPersonId(firstCg.id);
        setPersonName(firstCg.nickname);
      } else {
        setPersonName('');
      }
      setReason('งานล่วงเวลา');
    } else if (role === 'member') {
      const firstMember = members[0];
      if (firstMember) {
        setSelectedPersonId(firstMember.id);
        setPersonName(firstMember.nickname);
      } else {
        setPersonName('');
      }
      setReason('รับ–ส่งนอกเวลา');
    } else {
      setPersonName('');
      setReason('ธุระนอกเวลางาน');
    }
  };

  const handleStartVerification = (wantCamera: boolean) => {
    const cleanName = personName.trim();
    const cleanReason = reason.trim() || 'ปฏิบัติงานนอกเวลางาน';
    if (!cleanName) {
      setFormError('กรุณาระบุชื่อผู้ปฏิบัติงานก่อนยืนยันนะคะ');
      return;
    }
    setFormError('');
    setBannerMessage(null);
    setPinValue('');
    setPinError('');
    setSubView({
      kind: 'pin_verify',
      draft: {
        personRole,
        personId: selectedPersonId || undefined,
        personName: cleanName.slice(0, 60),
        mode: recordMode,
        reason: cleanReason.slice(0, 160),
        note: note.trim() ? note.trim().slice(0, 200) : undefined,
        wantCamera,
      },
    });
  };

  const handleVerifyPinOrOtp = async (code: string) => {
    if (subView.kind !== 'pin_verify' && subView.kind !== 'pin_verify_summary') return;
    const nowEpoch = Date.now() + internetTimeOffsetMs;

    let resolvedAuthMethod: OffHoursAuthMethod | null = null;
    let resolvedRole: 'admin' | 'creator' = 'admin';
    let resolvedOtp: OffHoursOtp | null = null;

    if (code === settings.adminPin) {
      resolvedAuthMethod = 'admin_pin';
      resolvedRole = 'admin';
    } else if (code === CREATOR_DEFAULT_PIN) {
      resolvedAuthMethod = 'creator_pin';
      resolvedRole = 'creator';
    } else {
      const validOtp = offHoursOtps.find(
        (o) => o.code === code && !o.used && nowEpoch <= o.expiresAtMs
      );
      if (validOtp) {
        resolvedOtp = validOtp;
        resolvedRole = validOtp.issuedByRole;
        resolvedAuthMethod = validOtp.issuedByRole === 'creator' ? 'creator_otp' : 'admin_otp';
      } else {
        const matchedAlreadyUsed = offHoursOtps.find((o) => o.code === code && o.used);
        const matchedExpired = offHoursOtps.find(
          (o) => o.code === code && !o.used && nowEpoch > o.expiresAtMs
        );
        if (matchedAlreadyUsed) {
          setPinError(
            'เลขสุ่ม 4 ตัวนี้ถูกใช้งานแล้ว กรุณาขอเลขสุ่มชุดใหม่จากผู้จัดการหรือผู้สร้างนะคะ'
          );
        } else if (matchedExpired) {
          setPinError(
            'เลขสุ่ม 4 ตัวนี้หมดอายุแล้ว (เกิน 15 นาที) กรุณาขอเลขสุ่มชุดใหม่จากผู้จัดการหรือผู้สร้างค่ะ'
          );
        } else {
          setPinError(
            'รหัสผู้จัดการ/ผู้สร้าง หรือเลขสุ่ม 4 ตัวไม่ถูกต้อง ลองใหม่อีกครั้งนะคะ'
          );
        }
        setPinShakeKey((k) => k + 1);
        setPinValue('');
        return;
      }
    }

    setPinValue('');
    setPinError('');

    const verifiedAuth = {
      authMethod: resolvedAuthMethod,
      authOtpCode: resolvedOtp?.code,
      authorizedByRole: resolvedRole,
    };

    if (subView.kind === 'pin_verify_summary') {
      const { draft } = subView;
      if (resolvedOtp) {
        onConsumeOtp(resolvedOtp.id, `${draft.personName} (สรุปเวลายึดค่า)`, nowEpoch);
      }
      await onLockDailySummary({
        dateKey: draft.dateKey,
        personRole: draft.personRole,
        personId: draft.personId,
        personName: draft.personName,
        sessionIds: draft.sessionIds,
        totalMinutes: draft.totalMinutes,
        note: draft.note,
        authMethod: verifiedAuth.authMethod,
        authOtpCode: verifiedAuth.authOtpCode,
        authorizedByRole: verifiedAuth.authorizedByRole,
      });
      const roleText = verifiedAuth.authorizedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ';
      setBannerMessage(
        `สรุปเวลาเพื่อยึดค่าประจำวันของ ${draft.personName} (${draft.sessionIds.length} รอบ · รวม ${formatDurationThai(draft.totalMinutes * 60000)}) สำเร็จแล้ว (ยืนยันโดย ${roleText})`
      );
      setSummaryNotes((prev) => {
        const next = { ...prev };
        delete next[draft.personKey];
        return next;
      });
      setSubView({ kind: 'main' });
      return;
    }

    const { draft } = subView;

    if (draft.wantCamera) {
      if (resolvedOtp) {
        // Consume single-use OTP immediately upon successful verification so no duplicate reuse occurs
        onConsumeOtp(resolvedOtp.id, draft.personName, nowEpoch);
      }
      setSubView({
        kind: 'camera_create',
        draft: {
          ...draft,
          verifiedAuth,
        },
      });
      return;
    }

    if (resolvedOtp) {
      onConsumeOtp(resolvedOtp.id, draft.personName, nowEpoch);
    }

    await onAddOffHoursLog({
      personRole: draft.personRole,
      personId: draft.personId,
      personName: draft.personName,
      mode: draft.mode,
      reason: draft.reason,
      note: draft.note,
      authMethod: verifiedAuth.authMethod,
      authOtpCode: verifiedAuth.authOtpCode,
      authorizedByRole: verifiedAuth.authorizedByRole,
      verificationMethod: 'pin',
    });

    const roleText = verifiedAuth.authorizedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ';
    setBannerMessage(
      `บันทึกนอกเวลางานของ ${draft.personName} สำเร็จแล้ว (ยืนยันโดย ${roleText})`
    );
    setSubView({ kind: 'main' });
    setNote('');
  };

  const handleConfirmCreateCamera = async (photoDataUrl: string) => {
    if (subView.kind !== 'camera_create' || isSubmittingCamera || !subView.draft.verifiedAuth) {
      return;
    }
    const { draft } = subView;
    const auth = draft.verifiedAuth!;
    setIsSubmittingCamera(true);
    try {
      await onAddOffHoursLog({
        personRole: draft.personRole,
        personId: draft.personId,
        personName: draft.personName,
        mode: draft.mode,
        reason: draft.reason,
        note: draft.note,
        authMethod: auth.authMethod,
        authOtpCode: auth.authOtpCode,
        authorizedByRole: auth.authorizedByRole,
        verificationMethod: 'camera',
        photoDataUrl,
      });
      const roleText = auth.authorizedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ';
      setBannerMessage(
        `ถ่ายภาพและบันทึกนอกเวลางานของ ${draft.personName} สำเร็จแล้ว (ยืนยันโดย ${roleText})`
      );
      setSubView({ kind: 'main' });
      setNote('');
    } finally {
      setIsSubmittingCamera(false);
    }
  };

  const handleConfirmCompleteCamera = async (photoDataUrl: string) => {
    if (subView.kind !== 'camera_complete' || isSubmittingCamera) return;
    setIsSubmittingCamera(true);
    try {
      await onCompleteOffHoursLog(subView.log.id, subView.noteDraft, photoDataUrl);
      setBannerMessage(`บันทึกเสร็จสิ้นนอกเวลางานของ ${subView.log.personName} เรียบร้อยแล้ว`);
      setSubView({ kind: 'main' });
    } finally {
      setIsSubmittingCamera(false);
    }
  };

  const handleUnlockRemoteOtp = (code: string) => {
    const role = getAdminOrCreatorRole(code, settings.adminPin);
    if (role) {
      setRemoteRole(role);
      setRemotePinValue('');
      setRemotePinError('');
    } else {
      setRemotePinError('รหัส PIN ผู้จัดการ หรือ ผู้สร้าง ไม่ถูกต้อง ลองใหม่อีกครั้งนะคะ');
      setRemotePinShakeKey((k) => k + 1);
      setRemotePinValue('');
    }
  };

  const handleCopyOtp = async (otp: OffHoursOtp) => {
    const issuerText = otp.issuedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ';
    const text = `รหัสยืนยัน "นอกเวลางาน" บ้านน้องหมี (${issuerText}): ${otp.code} (ใช้ได้ 1 ครั้ง ภายใน 15 นาที)`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedOtpId(otp.id);
      window.setTimeout(() => setCopiedOtpId((cur) => (cur === otp.id ? null : cur)), 2000);
    } catch {
      // Clipboard blocked in restricted browser; visual code stays clearly visible
    }
  };

  const buildCameraAdapterMember = (name: string, role: OffHoursPersonRole, id?: string): Member => ({
    id: id || `offhours-${role}`,
    nickname: name,
    fullName: `${name} (${getRoleBadgeText(role)})`,
    gender: 'ชาย',
    team: 'elder',
    pin: '0000',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  });

  const buildCameraAdapterAction = (labelText: string, reasonText: string): ActionDefinition => ({
    id: 'off_hours_work',
    label: labelText,
    shortLabel: 'นอกเวลางาน',
    emoji: '🚗',
    description: reasonText,
    timeWindowLabel: 'ตลอด 24 ชม.',
    category: 'routine',
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end @tablet:items-center justify-center bg-[#4A2511]/50 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="off-hours-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-2xl bg-white border-2 border-[#FDBA74] rounded-t-3xl @tablet:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2.5 px-4 @tablet:px-6 py-3.5 @tablet:py-4 bg-gradient-to-r from-[#FFF7ED] via-[#FFFBEB] to-[#FDF2F8] border-b border-[#FED7AA]">
          <div className="flex items-center gap-2.5 min-w-0">
            {subView.kind !== 'main' && (
              <button
                type="button"
                onClick={() => {
                  setSubView({ kind: 'main' });
                  setPinValue('');
                  setPinError('');
                }}
                aria-label="ย้อนกลับ"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white border border-[#FED7AA] hover:bg-[#FFEDD5] text-[#4A2511] flex items-center justify-center cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="off-hours-modal-title"
                className="font-display font-bold text-base @tablet:text-xl text-[#4A2511] flex items-center gap-2 truncate"
              >
                <Car className="w-5 h-5 text-[#EA580C] shrink-0" />
                <span>นอกเวลางาน · ปุ่มพิเศษ (ทุกคนกดได้)</span>
              </h2>
              <p className="text-xs text-[#7C4D33] mt-0.5 tabular-nums truncate">
                {clock.dayName} {clock.thaiDateDisplay} · {clock.timeString} น. · ยืนยันด้วยรหัสผู้จัดการ / ผู้สร้าง หรือเลขสุ่ม 4 ตัว
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างนอกเวลางาน"
            className="min-h-[40px] min-w-[40px] rounded-2xl hover:bg-[#FFEDD5] text-[#7C4D33] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs (Visible in Main View) */}
        {subView.kind === 'main' && (
          <div className="px-4 @tablet:px-6 pt-3 pb-2 bg-[#FFFBEB]/60 border-b border-[#FED7AA]/70 flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('record')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-display font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'record'
                  ? 'bg-[#EA580C] text-white'
                  : 'bg-white border border-[#FED7AA] text-[#7C4D33] hover:text-[#4A2511]'
              }`}
            >
              <Car className="w-3.5 h-3.5 shrink-0" />
              <span>บันทึกนอกเวลางาน</span>
              {activeLogs.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                    activeTab === 'record'
                      ? 'bg-white/25 text-white'
                      : 'bg-[#FFEDD5] text-[#C2410C]'
                  }`}
                >
                  {activeLogs.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-display font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'history'
                  ? 'bg-[#EA580C] text-white'
                  : 'bg-white border border-[#FED7AA] text-[#7C4D33] hover:text-[#4A2511]'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>ประวัตินอกเวลางาน ({offHoursLogs.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('remote_otp')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-display font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeTab === 'remote_otp'
                  ? 'bg-[#7C3AED] text-white'
                  : 'bg-white border border-[#DDD6FE] text-[#6D28D9] hover:bg-[#F5F3FF]'
              }`}
            >
              <Dices className="w-3.5 h-3.5 shrink-0" />
              <span>สุ่มเลข 4 ตัวทางไกล (ผู้จัดการ/ผู้สร้าง)</span>
              {activeOtpsCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                    activeTab === 'remote_otp'
                      ? 'bg-white/25 text-white'
                      : 'bg-[#EDE9FE] text-[#6D28D9]'
                  }`}
                >
                  {activeOtpsCount}
                </span>
              )}
            </button>
          </div>
        )}

        {/* SUB-VIEW: Unified 4-Digit Verification (Manager PIN, Creator PIN, or Single-Use Random 4-Digit OTP) */}
        {(subView.kind === 'pin_verify' || subView.kind === 'pin_verify_summary') && (
          <div className="p-5 @tablet:p-7 overflow-y-auto">
            <div className="max-w-sm mx-auto space-y-5 text-center">
              <div className="space-y-1.5">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF7ED] border-2 border-[#FDBA74] text-[#EA580C] flex items-center justify-center mx-auto">
                  {subView.kind === 'pin_verify_summary' ? (
                    <Lock className="w-6 h-6" />
                  ) : (
                    <ShieldCheck className="w-6 h-6" />
                  )}
                </div>
                <h3 className="font-display font-bold text-lg text-[#4A2511]">
                  {subView.kind === 'pin_verify_summary'
                    ? 'ยืนยัน "สรุปเวลาเพื่อยึดค่า" ประจำวัน'
                    : 'ยืนยันสิทธิ์อนุมัติ "นอกเวลางาน"'}
                </h3>
                {subView.kind === 'pin_verify_summary' ? (
                  <p className="text-xs text-[#7C4D33] tabular-nums">
                    ผู้ปฏิบัติงาน: <strong className="text-[#4A2511]">{subView.draft.personName}</strong>{' '}
                    ({getRoleBadgeText(subView.draft.personRole)}) · สรุป{' '}
                    <strong className="text-[#4A2511]">{subView.draft.sessionIds.length} รอบ</strong> ·
                    รวม <strong className="text-[#047857]">{formatDurationThai(subView.draft.totalMinutes * 60000)}</strong>
                  </p>
                ) : (
                  <p className="text-xs text-[#7C4D33]">
                    ผู้บันทึก: <strong className="text-[#4A2511]">{subView.draft.personName}</strong>{' '}
                    ({getRoleBadgeText(subView.draft.personRole)}) · {subView.draft.reason}
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] p-3 text-left text-xs text-[#5B21B6] space-y-1">
                <p className="font-display font-bold flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                  <span>เลือกใช้รหัส 4 หลักแบบใดแบบหนึ่ง:</span>
                </p>
                <p>1. รหัส PIN ของ <strong>ผู้จัดการ</strong> หรือ <strong>ผู้สร้าง</strong> (กรณีกดด้วยตนเอง)</p>
                <p>2. <strong>เลขสุ่ม 4 ตัว (ใช้ได้ 1 ครั้ง)</strong> จากผู้จัดการหรือผู้สร้าง (กรณีอยู่ไกลกัน)</p>
              </div>

              <PinPad
                value={pinValue}
                shakeKey={pinShakeKey}
                onChange={(next) => {
                  setPinValue(next);
                  setPinError('');
                  if (next.length === 4) {
                    void handleVerifyPinOrOtp(next);
                  }
                }}
                errorMessage={pinError}
              />
            </div>
          </div>
        )}

        {/* SUB-VIEW: Camera Capture for New Off-Hours Entry */}
        {subView.kind === 'camera_create' && (
          <div className="p-4 @tablet:p-6 overflow-y-auto">
            <CameraCheckInView
              member={buildCameraAdapterMember(
                subView.draft.personName,
                subView.draft.personRole,
                subView.draft.personId
              )}
              action={buildCameraAdapterAction(
                subView.draft.mode === 'start_active'
                  ? 'ถ่ายรูปเริ่มงานนอกเวลา'
                  : 'ถ่ายรูปบันทึกนอกเวลางาน',
                subView.draft.reason
              )}
              watermarkText={settings.cameraWatermarkText}
              frameStyle={settings.cameraFrameStyle}
              internetTimeOffsetMs={internetTimeOffsetMs}
              internetTimeSynced={internetTimeSynced}
              lineNotifyEnabled={false}
              isSubmitting={isSubmittingCamera}
              customAvatarEmoji={
                subView.draft.personRole === 'driver'
                  ? '🚗'
                  : subView.draft.personRole === 'caregiver'
                  ? '💼'
                  : '✨'
              }
              customBadgeSubtitle={`นอกเวลางาน · ${getRoleBadgeText(subView.draft.personRole)}`}
              confirmButtonLabel="ยืนยันภาพนอกเวลางาน"
              onConfirmPhoto={(photoDataUrl) => {
                void handleConfirmCreateCamera(photoDataUrl);
              }}
            />
          </div>
        )}

        {/* SUB-VIEW: Camera Capture for Completing Active Off-Hours Entry */}
        {subView.kind === 'camera_complete' && (
          <div className="p-4 @tablet:p-6 overflow-y-auto">
            <CameraCheckInView
              member={buildCameraAdapterMember(
                subView.log.personName,
                subView.log.personRole,
                subView.log.personId
              )}
              action={buildCameraAdapterAction('ถ่ายรูปเสร็จสิ้นนอกเวลางาน', subView.log.reason)}
              watermarkText={settings.cameraWatermarkText}
              frameStyle={settings.cameraFrameStyle}
              internetTimeOffsetMs={internetTimeOffsetMs}
              internetTimeSynced={internetTimeSynced}
              lineNotifyEnabled={false}
              isSubmitting={isSubmittingCamera}
              customAvatarEmoji="🏁"
              customBadgeSubtitle={`เสร็จสิ้นนอกเวลางาน · เริ่ม ${subView.log.startTime} น.`}
              confirmButtonLabel="ยืนยันภาพเสร็จสิ้นงาน"
              onConfirmPhoto={(photoDataUrl) => {
                void handleConfirmCompleteCamera(photoDataUrl);
              }}
            />
          </div>
        )}

        {/* MAIN VIEW CONTENT */}
        {subView.kind === 'main' && (
          <div className="p-4 @tablet:p-6 overflow-y-auto space-y-5">
            {bannerMessage && (
              <div
                role="status"
                className="rounded-2xl bg-[#ECFDF5] border-2 border-[#6EE7B7] px-4 py-3 text-xs @tablet:text-sm font-semibold text-[#065F46] flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669]" />
                <span>{bannerMessage}</span>
              </div>
            )}

            {/* TAB 1: RECORD OFF-HOURS */}
            {activeTab === 'record' && (
              <div className="space-y-5">
                {/* Active On-Going Off-Hours Sessions */}
                {activeLogs.length > 0 && (
                  <section className="rounded-3xl bg-[#ECFDF5]/90 border-2 border-[#6EE7B7] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-sm @tablet:text-base text-[#065F46] flex items-center gap-2">
                        <Timer className="w-4 h-4 text-[#059669] shrink-0" />
                        <span>กำลังปฏิบัติงานนอกเวลาขณะนี้ ({activeLogs.length} รายการ)</span>
                      </h3>
                    </div>

                    <div className="space-y-2.5">
                      {activeLogs.map((log) => {
                        const elapsedMs = Math.max(0, effectiveNowMs - log.startMs);
                        const noteDraft = completeNotes[log.id] ?? '';
                        const roundNum = roundNumberByLogId[log.id] ?? 1;
                        return (
                          <div
                            key={log.id}
                            className="rounded-2xl bg-white border border-[#A7F3D0] p-3.5 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="font-display font-bold text-sm text-[#4A2511] flex flex-wrap items-center gap-1.5">
                                  <span>{log.personName}</span>
                                  <span className="px-2 py-0.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] text-[10px] font-semibold">
                                    {getRoleBadgeText(log.personRole)}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] text-[10px] font-bold">
                                    รอบที่ {roundNum}
                                  </span>
                                </div>
                                <p className="text-xs text-[#065F46] mt-0.5 tabular-nums">
                                  {log.reason} · กดเข้า {log.startTime} น. (ผ่านมาแล้ว{' '}
                                  {formatDurationThai(elapsedMs)})
                                </p>
                                <p className="text-[11px] text-[#7C4D33] mt-0.5">
                                  อนุมัติแล้วโดย: {getAuthBadgeText(log)}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-col @tablet:flex-row items-stretch @tablet:items-center gap-2">
                              <input
                                type="text"
                                value={noteDraft}
                                onChange={(e) =>
                                  setCompleteNotes((prev) => ({
                                    ...prev,
                                    [log.id]: e.target.value,
                                  }))
                                }
                                maxLength={120}
                                placeholder="หมายเหตุตอนกดออก (ไม่บังคับ)"
                                className="flex-1 h-10 px-3 rounded-xl border border-[#D1FAE5] bg-[#F0FDF4]/50 text-xs text-[#4A2511] focus:outline-none focus:border-[#059669]"
                              />
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSubView({
                                      kind: 'camera_complete',
                                      log,
                                      noteDraft: noteDraft.trim() || undefined,
                                    })
                                  }
                                  className="min-h-[40px] px-3 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-[#9D174D] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>ถ่ายรูป + กดออก</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void Promise.resolve(
                                      onCompleteOffHoursLog(
                                        log.id,
                                        noteDraft.trim() || undefined
                                      )
                                    ).then(() => {
                                      setBannerMessage(
                                        `กดออกนอกเวลางานของ ${log.personName} (รอบที่ ${roundNum}) เรียบร้อยแล้ว`
                                      );
                                    });
                                  }}
                                  className="min-h-[40px] px-3.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>กดออกนอกเวลางาน</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* New Off-Hours Registration Form */}
                <section className="rounded-3xl bg-[#FFFBEB]/70 border-2 border-[#FED7AA] p-4 @tablet:p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511]">
                        กดเข้านอกเวลางาน (กดเข้า–ออกได้ไม่จำกัดครั้ง/วัน)
                      </h3>
                      <p className="text-xs text-[#7C4D33] mt-0.5">
                        ทุกคนกดเข้าและกดออกกี่ครั้งก็ได้ตลอด 24 ชม. จากนั้นกดปุ่ม &ldquo;สรุปเวลาเพื่อยึดค่า&rdquo; ด้านล่างเพื่อยืนยันยอดรวมประจำวัน
                      </p>
                    </div>
                    {personName.trim() && (
                      <span className="px-2.5 py-1 rounded-xl bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] text-[11px] font-display font-bold shrink-0">
                        กำลังลงรอบที่ {selectedPersonTodayCount + 1} ของวันนี้
                      </span>
                    )}
                  </div>

                  {/* Step 1: Role Picker */}
                  <div>
                    <label className="block text-xs font-semibold text-[#7C4D33] mb-1.5">
                      1. ประเภทผู้ปฏิบัติงาน
                    </label>
                    <div className="grid grid-cols-2 @tablet:grid-cols-4 gap-2">
                      {ROLE_OPTIONS.map((opt) => {
                        const active = personRole === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectRole(opt.id)}
                            className={`min-h-[54px] p-2.5 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#EA580C] border-[#EA580C] text-white shadow-xs'
                                : 'bg-white border-[#FED7AA] text-[#4A2511] hover:bg-[#FFF7ED]'
                            }`}
                          >
                            <div className="font-display font-bold text-xs @tablet:text-sm flex items-center gap-1.5">
                              <span>{opt.emoji}</span>
                              <span>{opt.label}</span>
                            </div>
                            <div
                              className={`text-[10px] mt-0.5 truncate ${
                                active ? 'text-white/90' : 'text-[#7C4D33]'
                              }`}
                            >
                              {opt.hint}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Name Selection / Input */}
                  <div className="space-y-2">
                    <label
                      htmlFor="offhours-person-name"
                      className="block text-xs font-semibold text-[#7C4D33]"
                    >
                      2. ชื่อผู้ปฏิบัติงาน (เลือกหรือพิมพ์ชื่อ)
                    </label>

                    {personRole === 'caregiver' && caregivers.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {caregivers.map((cg) => (
                          <button
                            key={cg.id}
                            type="button"
                            onClick={() => {
                              setSelectedPersonId(cg.id);
                              setPersonName(cg.nickname);
                              setFormError('');
                            }}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-display font-semibold cursor-pointer transition-colors ${
                              selectedPersonId === cg.id && personName === cg.nickname
                                ? 'bg-[#4A2511] border-[#4A2511] text-white'
                                : 'bg-white border-[#FDE68A] text-[#4A2511] hover:bg-[#FEF3C7]'
                            }`}
                          >
                            {cg.emoji} {cg.nickname}
                          </button>
                        ))}
                      </div>
                    )}

                    {personRole === 'member' && members.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {members.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setSelectedPersonId(m.id);
                              setPersonName(m.nickname);
                              setFormError('');
                            }}
                            className={`px-2.5 py-1 rounded-xl border text-xs font-display font-semibold cursor-pointer transition-colors ${
                              selectedPersonId === m.id && personName === m.nickname
                                ? 'bg-[#4A2511] border-[#4A2511] text-white'
                                : 'bg-white border-[#FBCFE8] text-[#4A2511] hover:bg-[#FDF2F8]'
                            }`}
                          >
                            {m.nickname}
                          </button>
                        ))}
                      </div>
                    )}

                    {personRole === 'driver' && (
                      <div className="flex flex-wrap gap-1.5">
                        {['คนขับรถ', 'พี่เลี้ยงขับรถ'].map((presetName) => (
                          <button
                            key={presetName}
                            type="button"
                            onClick={() => {
                              setSelectedPersonId('');
                              setPersonName(presetName);
                              setFormError('');
                            }}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-display font-semibold cursor-pointer ${
                              personName === presetName
                                ? 'bg-[#4A2511] border-[#4A2511] text-white'
                                : 'bg-white border-[#FED7AA] text-[#4A2511] hover:bg-[#FFF7ED]'
                            }`}
                          >
                            {presetName}
                          </button>
                        ))}
                      </div>
                    )}

                    <input
                      id="offhours-person-name"
                      type="text"
                      value={personName}
                      onChange={(e) => {
                        setPersonName(e.target.value);
                        setFormError('');
                      }}
                      maxLength={60}
                      placeholder="พิมพ์ชื่อเล่น หรือชื่อผู้ขับรถ / ผู้ปฏิบัติงาน"
                      className="w-full h-11 px-3.5 rounded-xl border-2 border-[#FED7AA] bg-white text-sm font-medium text-[#4A2511] focus:outline-none focus:border-[#EA580C]"
                    />
                  </div>

                  {/* Step 3: Reason / Task */}
                  <div className="space-y-2">
                    <label
                      htmlFor="offhours-reason"
                      className="block text-xs font-semibold text-[#7C4D33]"
                    >
                      3. งาน / เหตุผลนอกเวลางาน
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {REASON_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setReason(preset)}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                            reason === preset
                              ? 'bg-[#EA580C] border-[#EA580C] text-white font-semibold'
                              : 'bg-white border-[#FED7AA] text-[#7C4D33] hover:bg-[#FFF7ED]'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <input
                      id="offhours-reason"
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      maxLength={160}
                      placeholder="ระบุเหตุผลหรือรายละเอียดงานนอกเวลา"
                      className="w-full h-10 px-3.5 rounded-xl border border-[#FED7AA] bg-white text-xs @tablet:text-sm text-[#4A2511] focus:outline-none focus:border-[#EA580C]"
                    />
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      maxLength={200}
                      placeholder="หมายเหตุเพิ่มเติม (เช่น เส้นทาง / เวลาโดยประมาณ / ทะเบียนรถ · ไม่บังคับ)"
                      className="w-full h-10 px-3.5 rounded-xl border border-[#FDE68A] bg-white text-xs text-[#4A2511] focus:outline-none focus:border-[#EA580C]"
                    />
                  </div>

                  {/* Step 4: Mode Selector */}
                  <div>
                    <label className="block text-xs font-semibold text-[#7C4D33] mb-1.5">
                      4. รูปแบบการลงเวลา
                    </label>
                    <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRecordMode('start_active')}
                        className={`min-h-[46px] px-3 py-2 rounded-2xl border-2 text-left text-xs font-display font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                          recordMode === 'start_active'
                            ? 'bg-[#ECFDF5] border-[#34D399] text-[#065F46]'
                            : 'bg-white border-[#FED7AA] text-[#7C4D33]'
                        }`}
                      >
                        <Play className="w-4 h-4 shrink-0" />
                        <span>กดเข้านอกเวลางาน (กดออกทีหลังได้)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecordMode('single_completed')}
                        className={`min-h-[46px] px-3 py-2 rounded-2xl border-2 text-left text-xs font-display font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                          recordMode === 'single_completed'
                            ? 'bg-[#FFF7ED] border-[#FB923C] text-[#9A3412]'
                            : 'bg-white border-[#FED7AA] text-[#7C4D33]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>บันทึกครั้งเดียวจบ</span>
                      </button>
                    </div>
                  </div>

                  {formError && (
                    <p className="text-xs font-semibold text-[#BE123C]">{formError}</p>
                  )}

                  {/* Submit Buttons (Always require Manager/Creator PIN or 4-digit OTP) */}
                  <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleStartVerification(false)}
                      className="min-h-[52px] px-4 py-3 rounded-2xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      <KeyRound className="w-4 h-4 shrink-0" />
                      <span>ยืนยันด้วยรหัสผู้จัดการ/ผู้สร้าง หรือ เลขสุ่ม 4 ตัว</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartVerification(true)}
                      className="min-h-[52px] px-4 py-3 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>ถ่ายรูป + ยืนยันรหัส / เลขสุ่ม 4 ตัว</span>
                    </button>
                  </div>
                </section>

                {/* Daily Summary & Lock Section ("สรุปเวลาเพื่อยึดค่าที่ได้ในวันนั้น") */}
                {todayPersonGroups.length > 0 && (
                  <section className="rounded-3xl bg-[#F0F9FF] border-2 border-[#7DD3FC] p-4 @tablet:p-5 space-y-3.5">
                    <div>
                      <h3 className="font-display font-bold text-sm @tablet:text-base text-[#0C4A6E] flex items-center gap-2">
                        <Lock className="w-4 h-4 text-[#0284C7] shrink-0" />
                        <span>สรุปเวลาเพื่อยึดค่าที่ได้ในวันนั้น ({clock.thaiDateDisplay})</span>
                      </h3>
                      <p className="text-xs text-[#0369A1] mt-0.5">
                        รวมเวลาทุกรอบที่กดเข้า–ออกเสร็จสิ้นแล้วของวันนี้เพื่อยึดค่าเป็นยอดประจำวัน (หากกดเข้า–ออกเพิ่มภายหลัง สามารถกดอัปเดตสรุปใหม่ได้)
                      </p>
                    </div>

                    <div className="space-y-3">
                      {todayPersonGroups.map((group) => {
                        const hasActive = group.activeSessions.length > 0;
                        const summaryNoteDraft =
                          summaryNotes[group.personKey] ?? group.existingSummary?.note ?? '';
                        const canLock = !hasActive && group.completedSessions.length > 0;

                        return (
                          <div
                            key={group.personKey}
                            className="rounded-2xl bg-white border border-[#BAE6FD] p-3.5 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-display font-bold text-sm text-[#4A2511]">
                                    {group.personName}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] text-[10px] font-semibold">
                                    {getRoleBadgeText(group.personRole)}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-lg bg-[#E0F2FE] text-[#0369A1] text-[10px] font-bold">
                                    วันนี้ {group.sessions.length} รอบ
                                  </span>
                                  {group.existingSummary ? (
                                    group.needsRelock ? (
                                      <span className="px-2 py-0.5 rounded-lg bg-[#FEF3C7] border border-[#FCD34D] text-[#B45309] text-[10px] font-bold">
                                        มีรอบใหม่เพิ่มมา · ยอดล่าสุด {formatDurationThai(group.totalCompletedMinutes * 60000)}
                                      </span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] text-[10px] font-bold">
                                        ยึดค่าแล้ว ✓ ({group.existingSummary.sessionCount} รอบ ·{' '}
                                        {formatDurationThai(group.existingSummary.totalMinutes * 60000)} ·{' '}
                                        {group.existingSummary.lockedTime} น.)
                                      </span>
                                    )
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] text-[10px] font-bold">
                                      ยังไม่สรุปยึดค่า
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                  {group.sessions.map((sess, idx) => (
                                    <span
                                      key={sess.id}
                                      className={`px-2 py-0.5 rounded-lg text-[11px] tabular-nums border ${
                                        sess.status === 'active'
                                          ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46] font-semibold'
                                          : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
                                      }`}
                                    >
                                      รอบที่ {idx + 1}: {sess.startTime}
                                      {sess.endTime ? `–${sess.endTime} น.` : '–กำลังทำ'}
                                      {typeof sess.durationMinutes === 'number'
                                        ? ` (${sess.durationMinutes} น.)`
                                        : ''}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <div className="text-[11px] text-[#0369A1]">เวลาที่นับรวมวันนี้</div>
                                <div className="font-display font-extrabold text-base text-[#0C4A6E] tabular-nums">
                                  {formatDurationThai(group.totalCompletedMinutes * 60000)}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-col @tablet:flex-row items-stretch @tablet:items-center gap-2 pt-1">
                              <input
                                type="text"
                                value={summaryNoteDraft}
                                onChange={(e) =>
                                  setSummaryNotes((prev) => ({
                                    ...prev,
                                    [group.personKey]: e.target.value,
                                  }))
                                }
                                maxLength={200}
                                placeholder="หมายเหตุสรุปเวลายึดค่าวันนี้ (ไม่บังคับ)"
                                className="flex-1 h-10 px-3 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF]/60 text-xs text-[#4A2511] focus:outline-none focus:border-[#0284C7]"
                              />

                              {hasActive ? (
                                <button
                                  type="button"
                                  disabled
                                  className="min-h-[42px] px-4 rounded-xl bg-[#E2E8F0] text-[#64748B] font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-not-allowed shrink-0"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>กรุณากด &quot;กดออกนอกเวลางาน&quot; ให้ครบก่อนสรุป</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canLock}
                                  onClick={() => {
                                    setBannerMessage(null);
                                    setPinValue('');
                                    setPinError('');
                                    setSubView({
                                      kind: 'pin_verify_summary',
                                      draft: {
                                        personKey: group.personKey,
                                        dateKey: clock.dateKey,
                                        personRole: group.personRole,
                                        personId: group.personId,
                                        personName: group.personName,
                                        sessionIds: group.completedSessions.map((s) => s.id),
                                        totalMinutes: group.totalCompletedMinutes,
                                        note: summaryNoteDraft.trim()
                                          ? summaryNoteDraft.trim().slice(0, 200)
                                          : undefined,
                                      },
                                    });
                                  }}
                                  className={`min-h-[42px] px-4 rounded-xl text-white font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0 ${
                                    group.needsRelock
                                      ? 'bg-[#D97706] hover:bg-[#B45309]'
                                      : group.existingSummary
                                      ? 'bg-[#0369A1] hover:bg-[#075985]'
                                      : 'bg-[#0284C7] hover:bg-[#0369A1]'
                                  }`}
                                >
                                  {group.needsRelock ? (
                                    <>
                                      <RefreshCw className="w-3.5 h-3.5" />
                                      <span>อัปเดตสรุปเวลายึดค่าใหม่</span>
                                    </>
                                  ) : group.existingSummary ? (
                                    <>
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>อัปเดตสรุปเวลายึดค่า</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>สรุปเวลาเพื่อยึดค่าวันนี้</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* TAB 2: OFF-HOURS HISTORY */}
            {activeTab === 'history' && (
              <div className="space-y-4">
                {offHoursSummaries.length > 0 && (
                  <section className="rounded-3xl bg-[#F0F9FF] border-2 border-[#BAE6FD] p-3.5 space-y-2.5">
                    <div className="text-xs font-display font-bold text-[#0C4A6E] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#0284C7]" />
                      <span>สรุปเวลายึดค่าประจำวัน ({offHoursSummaries.length} รายการ)</span>
                    </div>
                    <div className="space-y-2">
                      {offHoursSummaries.slice(0, 30).map((sum) => (
                        <div
                          key={sum.id}
                          className="rounded-2xl bg-white border border-[#BAE6FD] p-3 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display font-bold text-sm text-[#4A2511]">
                                {sum.personName}
                              </span>
                              <span className="px-2 py-0.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] text-[10px] font-semibold">
                                {getRoleBadgeText(sum.personRole)}
                              </span>
                              <span className="px-2 py-0.5 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] text-[10px] font-bold">
                                ยึดค่าแล้ว ✓
                              </span>
                              {sum.sheetSynced && (
                                <span className="text-[10px] font-semibold text-[#059669]">
                                  Sheet ✓
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#0369A1] tabular-nums">
                              วันที่ {sum.dateKey} · สรุป {sum.sessionCount} รอบ · ยึดค่าเวลา {sum.lockedTime} น.
                              {sum.note ? ` · ${sum.note}` : ''}
                            </p>
                          </div>
                          <div className="font-display font-extrabold text-sm text-[#0C4A6E] tabular-nums shrink-0">
                            {formatDurationThai(sum.totalMinutes * 60000)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {recentLogs.length === 0 ? (
                  <div className="rounded-3xl bg-[#FFFBEB]/60 border border-[#FDE68A] p-8 text-center text-sm text-[#7C4D33]">
                    ยังไม่มีประวัติการลงเวลานอกเวลางาน
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {recentLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-2xl bg-white border-2 border-[#FED7AA]/70 p-3.5 flex flex-col @tablet:flex-row @tablet:items-center justify-between gap-2.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display font-bold text-sm text-[#4A2511]">
                              {log.personName}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] text-[10px] font-semibold">
                              {getRoleBadgeText(log.personRole)}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-[#E0F2FE] text-[#0369A1] text-[10px] font-bold">
                              รอบที่ {roundNumberByLogId[log.id] ?? 1}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold ${
                                log.status === 'active'
                                  ? 'bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857]'
                                  : 'bg-[#F8FAFC] border border-[#CBD5E1] text-[#475569]'
                              }`}
                            >
                              {log.status === 'active' ? 'กำลังปฏิบัติงาน' : 'เสร็จสิ้นแล้ว'}
                            </span>
                            {log.sheetSynced && (
                              <span className="text-[10px] font-semibold text-[#059669]">
                                Sheet ✓
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#4A2511]">
                            <strong>{log.reason}</strong>
                            {log.note ? ` · ${log.note}` : ''}
                          </p>
                          <p className="text-[11px] text-[#7C4D33] tabular-nums">
                            {log.dateKey} · เข้า {log.startTime} น.
                            {log.endTime ? ` – ออก ${log.endTime} น.` : ''}
                            {typeof log.durationMinutes === 'number'
                              ? ` (${formatDurationThai(log.durationMinutes * 60000)})`
                              : ''}
                            {' · '}ยืนยัน: {getAuthBadgeText(log)}
                          </p>
                        </div>

                        {log.photoDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPhoto({
                                src: log.photoDataUrl!,
                                title: `${log.personName} · นอกเวลางาน`,
                                subtitle: `${log.dateKey} · ${log.startTime} น.`,
                              })
                            }
                            className="self-start @tablet:self-center inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FDF2F8] border border-[#F9A8D4] text-[#9D174D] text-xs font-semibold cursor-pointer shrink-0"
                          >
                            <img
                              src={log.photoDataUrl}
                              alt="ภาพนอกเวลางาน"
                              className="w-6 h-6 rounded object-cover"
                            />
                            <span>ดูรูป</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: REMOTE MANAGER/CREATOR 4-DIGIT OTP GENERATOR */}
            {activeTab === 'remote_otp' && (
              <div className="space-y-4">
                {!remoteRole ? (
                  <div className="max-w-sm mx-auto py-2 space-y-4 text-center">
                    <div className="space-y-1">
                      <div className="w-12 h-12 rounded-2xl bg-[#F5F3FF] border-2 border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center mx-auto">
                        <Dices className="w-6 h-6" />
                      </div>
                      <h3 className="font-display font-bold text-base text-[#4A2511]">
                        สุ่มเลข 4 ตัวสำหรับอนุญาตทางไกล
                      </h3>
                      <p className="text-xs text-[#7C4D33]">
                        ใส่รหัส PIN ของ <strong>ผู้จัดการ</strong> หรือ <strong>ผู้สร้าง</strong>{' '}
                        เพื่อสร้างเลขสุ่ม 4 ตัวส่งให้คนขับรถ/ผู้ใช้งานที่อยู่คนละที่
                      </p>
                    </div>

                    <PinPad
                      value={remotePinValue}
                      shakeKey={remotePinShakeKey}
                      onChange={(next) => {
                        setRemotePinValue(next);
                        setRemotePinError('');
                        if (next.length === 4) {
                          handleUnlockRemoteOtp(next);
                        }
                      }}
                      errorMessage={remotePinError}
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-[#F5F3FF] border-2 border-[#C4B5FD] p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-display font-bold text-sm text-[#4C1D95] flex items-center gap-1.5">
                          <UserCheck className="w-4 h-4 shrink-0" />
                          <span>
                            ยืนยันสิทธิ์แล้ว: {remoteRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ'}
                          </span>
                        </div>
                        <p className="text-xs text-[#6D28D9] mt-0.5">
                          กดสุ่มเลข 4 ตัวเพื่อส่งให้ผู้ที่อยู่ไกลนำไปกรอกยืนยันนอกเวลางาน (ใช้ได้ 1 ครั้ง อายุ 15 นาที)
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onCreateOtp(remoteRole)}
                        className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center gap-2 cursor-pointer shadow-xs"
                      >
                        <Dices className="w-4 h-4 shrink-0" />
                        <span>สุ่มเลข 4 ตัวใหม่</span>
                      </button>
                    </div>

                    {offHoursOtps.length === 0 ? (
                      <div className="rounded-2xl bg-[#FFFBEB]/60 border border-[#FDE68A] p-6 text-center text-xs text-[#7C4D33]">
                        ยังไม่มีเลขสุ่ม 4 ตัว · กดปุ่ม &quot;สุ่มเลข 4 ตัวใหม่&quot; ด้านบนเพื่อสร้างรหัสทันที
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {offHoursOtps.slice(0, 10).map((otp) => {
                          const remainingMs = otp.expiresAtMs - realNowMs;
                          const isExpired = !otp.used && remainingMs <= 0;
                          const isActive = !otp.used && remainingMs > 0;
                          const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));

                          return (
                            <div
                              key={otp.id}
                              className={`rounded-2xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                                isActive
                                  ? 'bg-white border-[#A78BFA]'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] opacity-75'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <div
                                  className={`px-3.5 py-2 rounded-xl font-mono font-extrabold text-xl tracking-[0.2em] tabular-nums ${
                                    isActive
                                      ? 'bg-[#F5F3FF] border border-[#C4B5FD] text-[#5B21B6]'
                                      : 'bg-white border border-[#CBD5E1] text-[#64748B] line-through'
                                  }`}
                                >
                                  {otp.code}
                                </div>
                                <div className="space-y-0.5 text-xs">
                                  <div className="font-display font-bold text-[#4A2511]">
                                    ออกโดย:{' '}
                                    {otp.issuedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ'}
                                  </div>
                                  {otp.used ? (
                                    <div className="text-[#059669] font-semibold">
                                      ใช้งานแล้วโดย {otp.usedByName || 'ผู้ใช้งาน'}
                                    </div>
                                  ) : isExpired ? (
                                    <div className="text-[#BE123C] font-semibold">
                                      หมดอายุแล้ว (เกิน 15 นาที)
                                    </div>
                                  ) : (
                                    <div className="text-[#6D28D9] font-semibold inline-flex items-center gap-1 tabular-nums">
                                      <Clock className="w-3 h-3" />
                                      <span>รอใช้งาน · เหลือประมาณ {remainingMinutes} นาที</span>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isActive && (
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyOtp(otp)}
                                    className="min-h-[36px] px-3 rounded-xl bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#C4B5FD] text-[#5B21B6] text-xs font-display font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    {copiedOtpId === otp.id ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                                        <span>คัดลอกแล้ว</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>คัดลอกส่ง LINE</span>
                                      </>
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onDeleteOtp(otp.id)}
                                  aria-label="ลบเลขสุ่ม 4 ตัวนี้"
                                  className="min-h-[36px] min-w-[36px] rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#BE123C] flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Lightbox Modal for Off-Hours Photo */}
        {previewPhoto && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#4A2511]/65 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewPhoto(null)}
          >
            <div
              className="w-full max-w-sm bg-white border-2 border-[#FDBA74] rounded-3xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 bg-[#FFF7ED] border-b border-[#FED7AA]">
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm text-[#4A2511] truncate">
                    {previewPhoto.title}
                  </p>
                  <p className="text-[11px] text-[#7C4D33] font-mono">{previewPhoto.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(null)}
                  aria-label="ปิดภาพตัวอย่าง"
                  className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#7C4D33] hover:bg-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 bg-[#FFFBEB]">
                <img
                  src={previewPhoto.src}
                  alt={previewPhoto.title}
                  className="w-full h-auto rounded-2xl border border-[#FED7AA]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
