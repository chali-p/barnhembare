import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  CalendarCheck2,
  CalendarDays,
  Camera,
  Car,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  History,
  Info,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import { isAdminOrCreatorPin } from '../data/initialData';
import {
  ActionDefinition,
  ActionId,
  ActionPermission,
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverLeaveUpdatePatch,
  CaregiverShiftCode,
  CaregiverShiftLog,
  CustomAction,
  Member,
} from '../types/routine';
import {
  formatThaiShortDate,
  getLeaveStatusMeta,
  getLeaveTypeLabel,
} from '../utils/caregiverLeaveEngine';
import {
  CAREGIVER_PRE_OPEN_MINUTES,
  CAREGIVER_SHIFT_DURATION_HOURS,
  CAREGIVER_SHIFTS,
  computeCaregiverUnlockClockOutMs,
  evaluateCaregiverStatuses,
  formatCountdownHHMM,
  formatDurationThai,
  formatTimeFromMs,
  getEffectiveDaySchedule,
  getEffectiveTimestampMs,
  isSchoolHolidayForCaregivers,
  SHIFT_CODES_ORDER,
  WEEKLY_CAREGIVER_SCHEDULE,
} from '../utils/caregiverSchedule';
import { EffectiveClock } from '../utils/scheduleEngine';
import { buildSpreadsheetUrl } from '../services/googleSheetsService';
import { AddCustomActionModal } from './AddCustomActionModal';
import { AdminCaregiverLeaveSection } from './AdminCaregiverLeaveSection';
import { BearCaregiverCalendar } from './BearCaregiverCalendar';
import { CameraCheckInView } from './CameraCheckInView';
import { CaregiverActionPermissionsTab } from './CaregiverActionPermissionsTab';
import { CaregiverAdvanceLeaveForm } from './CaregiverAdvanceLeaveForm';
import { CaregiverUrgentLeaveForm } from './CaregiverUrgentLeaveForm';
import { PinPad } from './PinPad';

export interface CaregiverAttendanceSubmissionMeta {
  method: 'pin' | 'camera';
  photoDataUrl?: string;
  internetTimeText?: string;
  targetDateKey?: string;
}

export interface CaregiverAttendanceSyncResult {
  sheetAttempted: boolean;
  sheetOk: boolean;
  photosSaved: number;
  needsScriptUpdateForPhotos: boolean;
  sheetMessage: string;
}

interface CaregiverShiftModalProps {
  open: boolean;
  members: Member[];
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  permissions: Record<string, ActionPermission>;
  customActions: CustomAction[];
  clock: EffectiveClock;
  settings: AppSettings;
  internetTimeOffsetMs: number;
  internetTimeSynced: boolean;
  isGoogleConnected: boolean;
  isGoogleSigningIn: boolean;
  hasZeroLoginWebhook: boolean;
  sharedSheetViewUrl: string;
  googleUserEmail: string | null;
  onClose: () => void;
  onClockIn: (
    caregiver: Caregiver,
    shiftCode: CaregiverShiftCode,
    isSwapShift: boolean,
    meta: CaregiverAttendanceSubmissionMeta
  ) => Promise<CaregiverAttendanceSyncResult | void> | void;
  onClockOut: (
    logId: string,
    meta?: CaregiverAttendanceSubmissionMeta
  ) => Promise<CaregiverAttendanceSyncResult | void> | void;
  onUpdateCaregiver: (caregiverId: string, patch: Partial<Caregiver>) => void;
  onToggleCaregiverEarlyUnlock: (caregiverId: string, dateKey: string, unlocked: boolean) => void;
  onDeleteCaregiverLog: (logId: string) => void;
  onClearCaregiverLogs: (mode: 'on_duty' | 'today' | 'all') => void;
  onAddCaregiverLeave: (leave: CaregiverLeaveRequest) => void;
  onUpdateCaregiverLeave: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
  onDeleteCaregiverLeave: (leaveId: string) => void;
  onUpdatePermission: (actionId: ActionId, next: ActionPermission) => void;
  onAddCustomAction: (
    action: Omit<CustomAction, 'id'>,
    permission: Omit<ActionPermission, 'actionId'>
  ) => void;
  onUpdateCustomAction: (updated: CustomAction) => void;
  onDeleteCustomAction: (actionId: ActionId) => void;
  onGoogleSignIn: () => void;
  onRequestCreateSheet: (customTitle?: string) => void;
  onRequestSyncCaregivers: (onlyUnsynced: boolean) => void;
  activeOffHoursCount?: number;
  onOpenOffHours?: () => void;
}

type ModalTab =
  | 'attendance'
  | 'leave_advance'
  | 'leave_urgent'
  | 'schedule'
  | 'history'
  | 'action_perms'
  | 'admin_clear';

interface PendingAction {
  type: 'clock_in' | 'clock_out';
  mode: 'pin' | 'camera';
  caregiver: Caregiver;
  shiftCode?: CaregiverShiftCode;
  isSwapShift?: boolean;
  logId?: string;
  targetDateKey?: string;
}

type ModalSubView =
  | { kind: 'main' }
  | {
      kind: 'quick_pin_identify';
      chosenDateKey: string;
      identifiedCaregiver: Caregiver | null;
      shiftCode: CaregiverShiftCode;
    }
  | { kind: 'pin_verify'; action: PendingAction }
  | { kind: 'camera_capture'; action: PendingAction }
  | {
      kind: 'change_pin';
      step: 'pick_caregiver' | 'verify_old' | 'enter_new' | 'confirm_new' | 'done';
      caregiver: Caregiver | null;
      newPinDraft: string;
    }
  | {
      kind: 'unlock_early';
      caregiver: Caregiver;
      shiftCode: CaregiverShiftCode;
      returnToQuickPin?: boolean;
    };

function buildCaregiverAdapterMember(cg: Caregiver): Member {
  return {
    id: cg.id,
    nickname: cg.nickname,
    fullName: cg.englishName,
    gender: cg.id === 'cg-ek' ? 'ชาย' : 'หญิง',
    team: 'elder',
    pin: cg.pin,
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  };
}

function buildCaregiverAdapterAction(action: PendingAction): ActionDefinition {
  const shiftLabel = action.shiftCode ? CAREGIVER_SHIFTS[action.shiftCode].label : 'เข้าเวร';
  const shiftRange = action.shiftCode ? CAREGIVER_SHIFTS[action.shiftCode].timeRange : '';
  const isOut = action.type === 'clock_out';
  return {
    id: `cg-${action.type}`,
    label: isOut ? `ออกงานพี่เลี้ยง (${shiftLabel})` : `เข้างานพี่เลี้ยง ${shiftLabel}`,
    shortLabel: isOut ? 'ออกงานพี่เลี้ยง' : `เข้างาน ${shiftLabel}`,
    emoji: isOut ? '👋' : '💼',
    description: shiftRange || 'ลงเวลาพี่เลี้ยงบ้านน้องหมี',
    timeWindowLabel: shiftRange || '8 ชั่วโมง',
    category: 'routine',
  };
}

export const CaregiverShiftModal: React.FC<CaregiverShiftModalProps> = ({
  open,
  members,
  caregivers,
  caregiverLogs,
  caregiverLeaves,
  permissions,
  customActions,
  clock,
  settings,
  internetTimeOffsetMs,
  internetTimeSynced,
  isGoogleConnected,
  isGoogleSigningIn: _isGoogleSigningIn,
  hasZeroLoginWebhook,
  sharedSheetViewUrl,
  googleUserEmail: _googleUserEmail,
  onClose,
  onClockIn,
  onClockOut,
  onUpdateCaregiver,
  onToggleCaregiverEarlyUnlock,
  onDeleteCaregiverLog,
  onClearCaregiverLogs,
  onAddCaregiverLeave,
  onUpdateCaregiverLeave,
  onDeleteCaregiverLeave,
  onUpdatePermission,
  onAddCustomAction,
  onUpdateCustomAction,
  onDeleteCustomAction,
  onGoogleSignIn,
  onRequestCreateSheet,
  onRequestSyncCaregivers,
  activeOffHoursCount = 0,
  onOpenOffHours,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('attendance');
  const [addActionOpenInHub, setAddActionOpenInHub] = useState(false);
  const [selectedAttendanceDate, setSelectedAttendanceDate] = useState<string>(clock.dateKey);
  const [subView, setSubView] = useState<ModalSubView>({ kind: 'main' });
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinShakeKey, setPinShakeKey] = useState(0);
  const [isSubmittingCamera, setIsSubmittingCamera] = useState(false);

  // History tab filters & lightbox
  const [historyCaregiverFilter, setHistoryCaregiverFilter] = useState<string>('all');
  const [previewPhoto, setPreviewPhoto] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);
  const [lastCompletedBanner, setLastCompletedBanner] = useState<string | null>(null);
  const [lastSheetSyncResult, setLastSheetSyncResult] =
    useState<CaregiverAttendanceSyncResult | null>(null);

  // Admin Tab state (always locked on modal open)
  const [adminClearUnlocked, setAdminClearUnlocked] = useState(false);
  const [adminSubSection, setAdminSubSection] = useState<'leaves' | 'clear_logs'>('leaves');
  const [adminClearPin, setAdminClearPin] = useState('');
  const [adminClearPinError, setAdminClearPinError] = useState('');
  const [adminClearShakeKey, setAdminClearShakeKey] = useState(0);
  const [clearCaregiverFilter, setClearCaregiverFilter] = useState<string>('all');
  const [confirmDeleteLogId, setConfirmDeleteLogId] = useState<string | null>(null);
  const [confirmBulkClearMode, setConfirmBulkClearMode] = useState<'on_duty' | 'today' | 'all' | null>(null);

  const summary = useMemo(
    () =>
      evaluateCaregiverStatuses(
        caregivers,
        caregiverLogs,
        clock,
        settings,
        caregiverLeaves
      ),
    [caregivers, caregiverLogs, clock, settings, caregiverLeaves]
  );

  const pendingLeaveCount = useMemo(
    () => caregiverLeaves.filter((l) => l.status === 'pending').length,
    [caregiverLeaves]
  );

  const leavesOnSelectedDate = useMemo(
    () =>
      caregiverLeaves.filter(
        (l) => l.status !== 'cancelled' && l.dates.includes(selectedAttendanceDate)
      ),
    [caregiverLeaves, selectedAttendanceDate]
  );

  // Reset modal state when opened
  useEffect(() => {
    if (open) {
      setActiveTab('attendance');
      setSelectedAttendanceDate(clock.dateKey);
      setSubView({ kind: 'main' });
      setPinValue('');
      setPinError('');
      setIsSubmittingCamera(false);
      setPreviewPhoto(null);
      setLastCompletedBanner(null);
      setLastSheetSyncResult(null);
      setAdminClearUnlocked(false);
      setAdminSubSection('leaves');
      setAdminClearPin('');
      setAdminClearPinError('');
      setClearCaregiverFilter('all');
      setConfirmDeleteLogId(null);
      setConfirmBulkClearMode(null);
      setAddActionOpenInHub(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, clock.dateKey]);

  const holidayWeekday = isSchoolHolidayForCaregivers(clock, settings);

  const caregiverNameById = useMemo(() => {
    const map: Record<string, string> = {};
    caregivers.forEach((c) => {
      map[c.id] = c.nickname;
    });
    return map;
  }, [caregivers]);

  const filteredHistoryLogs = useMemo(() => {
    if (historyCaregiverFilter === 'all') return caregiverLogs;
    return caregiverLogs.filter((l) => l.caregiverId === historyCaregiverFilter);
  }, [caregiverLogs, historyCaregiverFilter]);

  const filteredClearLogs = useMemo(() => {
    if (clearCaregiverFilter === 'all') return caregiverLogs;
    return caregiverLogs.filter((l) => l.caregiverId === clearCaregiverFilter);
  }, [caregiverLogs, clearCaregiverFilter]);

  const todayCaregiverLogsCount = useMemo(
    () => caregiverLogs.filter((l) => l.dateKey === clock.dateKey).length,
    [caregiverLogs, clock.dateKey]
  );

  const unsyncedCaregiverCount = useMemo(
    () => caregiverLogs.filter((l) => !l.sheetSynced).length,
    [caregiverLogs]
  );

  const handleAdminClearPinChange = (nextVal: string) => {
    setAdminClearPin(nextVal);
    if (adminClearPinError) setAdminClearPinError('');
    if (nextVal.length === 4) {
      if (isAdminOrCreatorPin(nextVal, settings.adminPin)) {
        setAdminClearUnlocked(true);
        setAdminClearPin('');
        setAdminClearPinError('');
      } else {
        setAdminClearPinError('รหัสแอดมินไม่ถูกต้อง กรุณาลองใหม่อีกครั้งนะคะ');
        setAdminClearShakeKey((k) => k + 1);
        setAdminClearPin('');
      }
    }
  };

  if (!open) return null;

  // Respect caregiverRequirePin setting (default true; Admin can toggle OFF for quick 1-tap clock-in!)
  const triggerClockIn = (
    caregiver: Caregiver,
    shiftCode: CaregiverShiftCode,
    isSwapShift: boolean,
    mode: 'pin' | 'camera',
    targetDateKey?: string
  ) => {
    const resolvedDateKey = targetDateKey || clock.dateKey;
    const cgStatus = summary.statuses.find((s) => s.caregiver.id === caregiver.id);
    if (!cgStatus || !cgStatus.clockInWindowOpen || cgStatus.authorizedShift !== shiftCode) {
      return;
    }
    setLastCompletedBanner(null);
    setPinValue('');
    setPinError('');
    const action: PendingAction = {
      type: 'clock_in',
      mode,
      caregiver,
      shiftCode,
      isSwapShift,
      targetDateKey: resolvedDateKey,
    };
    if (settings.caregiverRequirePin) {
      setSubView({ kind: 'pin_verify', action });
      return;
    }
    if (mode === 'camera') {
      setSubView({ kind: 'camera_capture', action });
      return;
    }
    void Promise.resolve(
      onClockIn(caregiver, shiftCode, isSwapShift, {
        method: 'pin',
        targetDateKey: resolvedDateKey,
      })
    ).then((syncRes) => {
      setLastSheetSyncResult(syncRes ?? null);
      const clockOutAtText = formatTimeFromMs(
        computeCaregiverUnlockClockOutMs(
          getEffectiveTimestampMs(clock),
          resolvedDateKey,
          shiftCode,
          Boolean(cgStatus?.isEarlyUnlockedToday)
        )
      );
      setLastCompletedBanner(
        `${caregiver.nickname} เข้างาน${CAREGIVER_SHIFTS[shiftCode].label}สำเร็จ · เวลาออกงานครบ ${CAREGIVER_SHIFT_DURATION_HOURS} ชม.: ${clockOutAtText} น.`
      );
    });
  };

  // Bear Calendar date-first PIN flow: tap today -> enter 4-digit PIN -> choose Camera or Submit!
  const handleQuickPinIdentifyComplete = (code: string) => {
    if (subView.kind !== 'quick_pin_identify') return;
    const matched = caregivers.find((cg) => cg.pin === code);
    if (!matched) {
      setPinError('ไม่พบรหัส PIN พี่เลี้ยงนี้ กรุณาลองใหม่อีกครั้งนะคะ');
      setPinShakeKey((k) => k + 1);
      setPinValue('');
      return;
    }
    const cgStatus = summary.statuses.find((s) => s.caregiver.id === matched.id);
    const defaultShift = cgStatus?.authorizedShift ?? 'B';
    setPinValue('');
    setPinError('');
    setSubView({
      kind: 'quick_pin_identify',
      chosenDateKey: clock.dateKey,
      identifiedCaregiver: matched,
      shiftCode: defaultShift,
    });
  };

  // Clock-out: respects caregiverRequirePin (default true) and supports PIN or Camera
  const triggerClockOut = (
    caregiver: Caregiver,
    logId: string,
    shiftCode: CaregiverShiftCode,
    mode: 'pin' | 'camera'
  ) => {
    setLastCompletedBanner(null);
    setPinValue('');
    setPinError('');
    const action: PendingAction = { type: 'clock_out', mode, caregiver, shiftCode, logId };
    if (settings.caregiverRequirePin) {
      setSubView({ kind: 'pin_verify', action });
      return;
    }
    if (mode === 'camera') {
      setSubView({ kind: 'camera_capture', action });
      return;
    }
    void Promise.resolve(onClockOut(logId, { method: 'pin' })).then((syncRes) => {
      setLastSheetSyncResult(syncRes ?? null);
    });
    setLastCompletedBanner(`บันทึกออกงานของ ${caregiver.nickname} เรียบร้อยแล้ว`);
  };

  const handleAttendancePinComplete = async (code: string) => {
    if (subView.kind !== 'pin_verify') return;
    const { action } = subView;
    if (code === action.caregiver.pin || isAdminOrCreatorPin(code, settings.adminPin)) {
      setPinValue('');
      setPinError('');
      // If camera mode selected, proceed straight into barnhem camera viewfinder after PIN verification
      if (action.mode === 'camera') {
        setSubView({ kind: 'camera_capture', action });
        return;
      }
      if (action.type === 'clock_in' && action.shiftCode) {
        const syncRes = await onClockIn(action.caregiver, action.shiftCode, Boolean(action.isSwapShift), {
          method: 'pin',
          targetDateKey: action.targetDateKey,
        });
        setLastSheetSyncResult(syncRes ?? null);
        const cgSt = summary.statuses.find((s) => s.caregiver.id === action.caregiver.id);
        const clockOutAtText = formatTimeFromMs(
          computeCaregiverUnlockClockOutMs(
            getEffectiveTimestampMs(clock),
            action.targetDateKey || clock.dateKey,
            action.shiftCode,
            Boolean(cgSt?.isEarlyUnlockedToday)
          )
        );
        setLastCompletedBanner(
          `${action.caregiver.nickname} เข้างาน${CAREGIVER_SHIFTS[action.shiftCode].label}สำเร็จ · เวลาออกงานครบ ${CAREGIVER_SHIFT_DURATION_HOURS} ชม.: ${clockOutAtText} น.`
        );
      } else if (action.type === 'clock_out' && action.logId) {
        const syncRes = await onClockOut(action.logId, { method: 'pin' });
        setLastSheetSyncResult(syncRes ?? null);
        setLastCompletedBanner(`${action.caregiver.nickname} บันทึกออกงานสำเร็จ`);
      }
      setSubView({ kind: 'main' });
    } else {
      setPinError('รหัส PIN ไม่ถูกต้อง ลองใหม่อีกครั้งนะ');
      setPinShakeKey((k) => k + 1);
      setPinValue('');
    }
  };

  const handleConfirmCameraPhoto = async (
    photoDataUrl: string,
    internetTimeText: string,
    clockOutTimeText?: string
  ) => {
    if (subView.kind !== 'camera_capture' || isSubmittingCamera) return;
    const { action } = subView;
    setIsSubmittingCamera(true);
    try {
      if (action.type === 'clock_in' && action.shiftCode) {
        const syncRes = await onClockIn(
          action.caregiver,
          action.shiftCode,
          Boolean(action.isSwapShift),
          {
            method: 'camera',
            photoDataUrl,
            internetTimeText,
            targetDateKey: action.targetDateKey,
          }
        );
        setLastSheetSyncResult(syncRes ?? null);
        const cgSt = summary.statuses.find((s) => s.caregiver.id === action.caregiver.id);
        const fallbackClockOutText = `${formatTimeFromMs(
          computeCaregiverUnlockClockOutMs(
            getEffectiveTimestampMs(clock),
            action.targetDateKey || clock.dateKey,
            action.shiftCode,
            Boolean(cgSt?.isEarlyUnlockedToday)
          )
        )} น.`;
        setLastCompletedBanner(
          `${action.caregiver.nickname} ถ่ายภาพเข้างาน${CAREGIVER_SHIFTS[action.shiftCode].label}สำเร็จ · เวลาออกงานครบ ${CAREGIVER_SHIFT_DURATION_HOURS} ชม.: ${clockOutTimeText || fallbackClockOutText}`
        );
      } else if (action.type === 'clock_out' && action.logId) {
        const syncRes = await onClockOut(action.logId, {
          method: 'camera',
          photoDataUrl,
          internetTimeText,
        });
        setLastSheetSyncResult(syncRes ?? null);
        setLastCompletedBanner(`${action.caregiver.nickname} ถ่ายภาพออกงานสำเร็จ`);
      }
      setSubView({ kind: 'main' });
    } finally {
      setIsSubmittingCamera(false);
    }
  };

  // Self-service Change PIN flow for Caregivers
  const handleChangePinComplete = (code: string) => {
    if (subView.kind !== 'change_pin' || !subView.caregiver) return;

    if (subView.step === 'verify_old') {
      if (code === subView.caregiver.pin || isAdminOrCreatorPin(code, settings.adminPin)) {
        setPinValue('');
        setPinError('');
        setSubView({
          ...subView,
          step: 'enter_new',
          newPinDraft: '',
        });
      } else {
        setPinError('รหัส PIN เดิมไม่ถูกต้อง ลองใหม่อีกครั้งนะ');
        setPinShakeKey((k) => k + 1);
        setPinValue('');
      }
      return;
    }

    if (subView.step === 'enter_new') {
      setPinValue('');
      setPinError('');
      setSubView({
        ...subView,
        step: 'confirm_new',
        newPinDraft: code,
      });
      return;
    }

    if (subView.step === 'confirm_new') {
      if (code !== subView.newPinDraft) {
        setPinError('รหัส PIN ใหม่ทั้ง 2 ครั้งไม่ตรงกัน กรุณาตั้งใหม่อีกครั้ง');
        setPinShakeKey((k) => k + 1);
        setPinValue('');
        setSubView({
          ...subView,
          step: 'enter_new',
          newPinDraft: '',
        });
        return;
      }
      onUpdateCaregiver(subView.caregiver.id, { pin: code });
      setPinValue('');
      setPinError('');
      setSubView({
        ...subView,
        step: 'done',
      });
    }
  };

  const handleEarlyUnlockPinComplete = (code: string) => {
    if (subView.kind !== 'unlock_early') return;
    if (isAdminOrCreatorPin(code, settings.adminPin)) {
      onToggleCaregiverEarlyUnlock(subView.caregiver.id, clock.dateKey, true);
      setPinValue('');
      setPinError('');
      setLastCompletedBanner(
        `ปลดล็อคเข้างานก่อนเวลาให้ ${subView.caregiver.nickname} เรียบร้อยแล้ว สามารถกดเข้างานได้ทันทีค่ะ (นับทำงานครบ ${CAREGIVER_SHIFT_DURATION_HOURS} ชม.)`
      );
      if (subView.returnToQuickPin) {
        setSubView({
          kind: 'quick_pin_identify',
          chosenDateKey: clock.dateKey,
          identifiedCaregiver: subView.caregiver,
          shiftCode: subView.shiftCode,
        });
      } else {
        setSubView({ kind: 'main' });
      }
    } else {
      setPinError('รหัส PIN ผู้จัดการ หรือ ผู้สร้าง ไม่ถูกต้อง ลองใหม่อีกครั้งนะคะ');
      setPinShakeKey((k) => k + 1);
      setPinValue('');
    }
  };

  const resetToMainView = () => {
    setSubView({ kind: 'main' });
    setPinValue('');
    setPinError('');
    setIsSubmittingCamera(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end @tablet:items-center justify-center bg-[#4A2511]/45 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="caregiver-shift-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-3xl bg-white border-2 border-[#FCD34D] rounded-t-3xl @tablet:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 px-4 @tablet:px-6 py-3.5 @tablet:py-4 bg-[#FFFBEB] border-b border-[#FDE68A]">
          <div className="flex items-center gap-2.5 min-w-0">
            {subView.kind !== 'main' && (
              <button
                type="button"
                onClick={resetToMainView}
                aria-label="ย้อนกลับ"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white border border-[#FDE68A] hover:bg-[#FEF3C7] text-[#4A2511] flex items-center justify-center cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="caregiver-shift-modal-title"
                className="font-display font-bold text-base @tablet:text-xl text-[#4A2511] flex items-center gap-2 truncate"
              >
                <Briefcase className="w-5 h-5 text-[#B45309] shrink-0" />
                <span>ลงเวลาพี่เลี้ยง · เข้างาน / ออกงาน</span>
              </h2>
              <p className="text-xs text-[#7C4D33] mt-0.5 tabular-nums truncate">
                {clock.dayName} {clock.thaiDateDisplay} · {clock.timeString} น.
                {summary.nightWatchCaregiver &&
                  ` · ไนท์วอชคืนนี้: ${summary.nightWatchCaregiver.nickname}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {subView.kind === 'main' && onOpenOffHours && (
              <button
                type="button"
                onClick={onOpenOffHours}
                className="min-h-[40px] px-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Car className="w-3.5 h-3.5 shrink-0" />
                <span>นอกเวลางาน</span>
                {activeOffHoursCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-white/25 text-white text-[10px] font-bold">
                    {activeOffHoursCount}
                  </span>
                )}
              </button>
            )}

            {subView.kind === 'main' && (
              <button
                type="button"
                onClick={() => {
                  setPinValue('');
                  setPinError('');
                  setSubView({
                    kind: 'change_pin',
                    step: 'pick_caregiver',
                    caregiver: null,
                    newPinDraft: '',
                  });
                }}
                className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>เปลี่ยนรหัส PIN</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างลงเวลาพี่เลี้ยง"
              className="min-h-[40px] min-w-[40px] rounded-2xl hover:bg-[#FEF3C7] text-[#7C4D33] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* SUB-VIEW 0: Bear Calendar Date -> PIN -> Camera or Quick Submit */}
        {subView.kind === 'quick_pin_identify' && (
          <div className="p-5 @tablet:p-7 overflow-y-auto">
            {!subView.identifiedCaregiver ? (
              <div className="max-w-sm mx-auto space-y-5 text-center">
                <div className="space-y-1">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-2xl flex items-center justify-center mx-auto">
                    🐻
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#4A2511]">
                    ใส่รหัสผ่าน (PIN) เข้างาน
                  </h3>
                  <p className="text-xs text-[#7C4D33]">
                    วันที่เลือก:{' '}
                    <strong className="text-[#B45309]">
                      {formatThaiShortDate(subView.chosenDateKey)}
                    </strong>{' '}
                    · ใส่รหัส PIN 4 หลักของพี่เลี้ยงเพื่อไปหน้าถ่ายรูปเข้างานหรือกดส่ง
                  </p>
                </div>

                <PinPad
                  value={pinValue}
                  shakeKey={pinShakeKey}
                  onChange={(next) => {
                    setPinValue(next);
                    setPinError('');
                    if (next.length === 4) {
                      handleQuickPinIdentifyComplete(next);
                    }
                  }}
                  errorMessage={pinError}
                />
              </div>
            ) : (
              (() => {
                const cg = subView.identifiedCaregiver!;
                const cgStatus = summary.statuses.find((s) => s.caregiver.id === cg.id);
                const authorizedShift = cgStatus?.authorizedShift ?? null;
                const authorizedDef = authorizedShift ? CAREGIVER_SHIFTS[authorizedShift] : null;
                const isReplacement = Boolean(cgStatus?.replacementShift && !cgStatus?.scheduledShift);
                const completedToday = cgStatus?.completedLogsToday[0] ?? null;

                return (
                  <div className="max-w-md mx-auto space-y-5">
                    <div className="rounded-3xl bg-[#FFFBEB] border-2 border-[#FDE68A] p-4 flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-[#FCD34D] flex items-center justify-center text-2xl shrink-0">
                        {cg.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-base text-[#4A2511]">
                          ยืนยันตัวตนสำเร็จ: {cg.nickname} ({cg.englishName})
                        </div>
                        <div className="text-xs text-[#7C4D33] tabular-nums">
                          วันที่ลงเวลา: <strong>{formatThaiShortDate(clock.dateKey)}</strong> (เข้า–ออกวันละ 1 ครั้ง · 8 ชม.)
                        </div>
                      </div>
                    </div>

                    {cgStatus?.activeLog ? (
                      <div className="rounded-3xl bg-[#F0FDFA] border-2 border-[#5EEAD4] p-4 space-y-3 text-center">
                        <p className="text-sm font-display font-bold text-[#0F766E]">
                          {cg.nickname} กำลังเข้างานอยู่ ({CAREGIVER_SHIFTS[cgStatus.activeLog.shiftCode].label})
                        </p>
                        <p className="text-xs text-[#5C321A] tabular-nums">
                          เข้างานเวลา {cgStatus.activeLog.clockInTime} น. · ทำงานแล้ว{' '}
                          {formatDurationThai(cgStatus.elapsedMs)}
                        </p>
                        {cgStatus.canClockOut ? (
                          <div className="grid grid-cols-2 gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setSubView({
                                  kind: 'camera_capture',
                                  action: {
                                    type: 'clock_out',
                                    mode: 'camera',
                                    caregiver: cg,
                                    shiftCode: cgStatus.activeLog!.shiftCode,
                                    logId: cgStatus.activeLog!.id,
                                  },
                                })
                              }
                              className="min-h-[48px] px-3 py-2.5 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Camera className="w-4 h-4 shrink-0" />
                              <span>ถ่ายรูปออกงาน</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const syncRes = await onClockOut(cgStatus.activeLog!.id, {
                                  method: 'pin',
                                });
                                setLastSheetSyncResult(syncRes ?? null);
                                setLastCompletedBanner(`${cg.nickname} บันทึกออกงานเรียบร้อยแล้ว`);
                                setSubView({ kind: 'main' });
                              }}
                              className="min-h-[48px] px-3 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <LogOut className="w-4 h-4 shrink-0" />
                              <span>กดส่งออกงาน</span>
                            </button>
                          </div>
                        ) : (
                          <p className="text-xs font-semibold text-[#B45309] bg-white rounded-xl px-3 py-2 border border-[#FDE68A] tabular-nums">
                            ยังไม่ครบ 8 ชั่วโมง · ออกงานได้เวลา {cgStatus.unlockClockOutTimeLabel} น.
                          </p>
                        )}
                      </div>
                    ) : completedToday ? (
                      <div className="rounded-3xl bg-[#ECFDF5] border-2 border-[#34D399] p-4 space-y-2 text-center">
                        <div className="inline-flex items-center gap-1.5 text-sm font-display font-bold text-[#047857]">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>ลงเวลาเข้า–ออกงานวันนี้ครบ 1 ครั้งแล้ว</span>
                        </div>
                        <p className="text-xs text-[#065F46] tabular-nums">
                          {CAREGIVER_SHIFTS[completedToday.shiftCode].label} · เข้า {completedToday.clockInTime} – ออก{' '}
                          {completedToday.clockOutTime} น. (
                          {formatDurationThai((completedToday.workedMinutes ?? 480) * 60000)})
                        </p>
                      </div>
                    ) : cgStatus?.activeLeaveToday ? (
                      <div className="rounded-3xl bg-[#EFF6FF] border-2 border-[#93C5FD] p-4 space-y-1.5 text-center">
                        <p className="text-sm font-display font-bold text-[#1D4ED8]">
                          วันนี้ได้รับอนุมัติลางานแล้ว ({getLeaveTypeLabel(cgStatus.activeLeaveToday.leaveType)})
                        </p>
                        <p className="text-xs text-[#1E40AF]">
                          งดลงเวลาเข้างานตามตารางงานในวันลาค่ะ
                        </p>
                      </div>
                    ) : !authorizedShift || !authorizedDef ? (
                      <div className="rounded-3xl bg-[#F8FAFC] border-2 border-[#CBD5E1] p-4 space-y-1.5 text-center">
                        <p className="text-sm font-display font-bold text-[#475569]">
                          วันนี้เป็นวันหยุดประจำสัปดาห์ตามตารางงาน
                        </p>
                        <p className="text-xs text-[#64748B]">
                          พนักงานลงเวลาเข้า–ออกงานได้เฉพาะวันที่มีตารางกะทำงานของตนเองค่ะ
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] p-3.5 space-y-1">
                          <div className="text-xs font-display font-bold text-[#4A2511]">
                            ตารางงานวันนี้: {authorizedDef.label} ({authorizedDef.timeRange})
                          </div>
                          <div className="text-xs text-[#7C4D33]">
                            {isReplacement && cgStatus?.replacingNickname
                              ? `เข้าแทนกะของ ${cgStatus.replacingNickname} · ทำงานวันละ 8 ชั่วโมง`
                              : 'ตรงตามตารางกะประจำสัปดาห์ · วันละ 8 ชั่วโมง (เข้า–ออกวันละ 1 ครั้ง)'}
                          </div>
                        </div>

                        {cgStatus?.clockInBeforeOpen ? (
                          <div className="space-y-2.5">
                            <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 text-center text-xs font-semibold text-[#92400E] tabular-nums">
                              ยังไม่ถึงเวลาเข้ากะ · เปิดกดเข้างานเวลา {cgStatus.clockInOpensAtLabel} น. (ก่อนเข้ากะ{' '}
                              {CAREGIVER_PRE_OPEN_MINUTES} นาที)
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setPinValue('');
                                setPinError('');
                                setSubView({
                                  kind: 'unlock_early',
                                  caregiver: cg,
                                  shiftCode: authorizedShift,
                                  returnToQuickPin: true,
                                });
                              }}
                              className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                            >
                              <Unlock className="w-4 h-4 shrink-0" />
                              <span>ปลดล็อคเข้างานก่อนเวลา (ผู้จัดการ / ผู้สร้าง)</span>
                            </button>
                          </div>
                        ) : cgStatus?.clockInAfterEnd ? (
                          <div className="rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] p-3.5 text-center text-xs font-semibold text-[#BE123C] tabular-nums">
                            หมดเวลาลงเวลาเข้า{authorizedDef.label} ของวันนี้แล้ว ({authorizedDef.timeRange})
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {cgStatus?.isEarlyUnlockedToday && (
                              <div className="rounded-xl bg-[#F5F3FF] border border-[#C4B5FD] px-3 py-2 text-center text-xs font-semibold text-[#6D28D9] inline-flex w-full items-center justify-center gap-1.5">
                                <Unlock className="w-3.5 h-3.5 shrink-0" />
                                <span>ปลดล็อคเข้างานก่อนเวลาแล้ว (นับทำงานครบ 8 ชม.)</span>
                              </div>
                            )}
                            <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setSubView({
                                    kind: 'camera_capture',
                                    action: {
                                      type: 'clock_in',
                                      mode: 'camera',
                                      caregiver: cg,
                                      shiftCode: authorizedShift,
                                      isSwapShift: isReplacement,
                                      targetDateKey: clock.dateKey,
                                    },
                                  })
                                }
                                className="min-h-[52px] px-4 py-3 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                              >
                                <Camera className="w-4 h-4 shrink-0" />
                                <span>ถ่ายรูปเข้างาน</span>
                              </button>

                              <button
                                type="button"
                                onClick={async () => {
                                  const syncRes = await onClockIn(cg, authorizedShift, isReplacement, {
                                    method: 'pin',
                                    targetDateKey: clock.dateKey,
                                  });
                                  setLastSheetSyncResult(syncRes ?? null);
                                  const clockOutAtText = formatTimeFromMs(
                                    computeCaregiverUnlockClockOutMs(
                                      getEffectiveTimestampMs(clock),
                                      clock.dateKey,
                                      authorizedShift,
                                      Boolean(cgStatus?.isEarlyUnlockedToday)
                                    )
                                  );
                                  setLastCompletedBanner(
                                    `${cg.nickname} เข้างาน${authorizedDef.label}สำเร็จ · เวลาออกงานครบ ${CAREGIVER_SHIFT_DURATION_HOURS} ชม.: ${clockOutAtText} น.`
                                  );
                                  setSubView({ kind: 'main' });
                                }}
                                className="min-h-[52px] px-4 py-3 rounded-2xl bg-[#D97706] hover:bg-[#B45309] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                              >
                                <Send className="w-4 h-4 shrink-0" />
                                <span>กดส่งเข้างานเลย</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* SUB-VIEW 1: Mandatory PIN Verification */}
        {subView.kind === 'pin_verify' && (
          <div className="p-5 @tablet:p-7 overflow-y-auto">
            <div className="max-w-sm mx-auto space-y-5 text-center">
              <div className="space-y-1">
                <div className="w-12 h-12 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] flex items-center justify-center mx-auto">
                  {subView.action.mode === 'camera' ? (
                    <Camera className="w-6 h-6" />
                  ) : (
                    <KeyRound className="w-6 h-6" />
                  )}
                </div>
                <h3 className="font-display font-bold text-lg text-[#4A2511]">
                  ยืนยันรหัส PIN ของ {subView.action.caregiver.nickname}
                </h3>
                <p className="text-xs text-[#7C4D33]">
                  {subView.action.type === 'clock_in' && subView.action.shiftCode
                    ? `กำลังบันทึกเข้างาน ${CAREGIVER_SHIFTS[subView.action.shiftCode].label} (${
                        CAREGIVER_SHIFTS[subView.action.shiftCode].timeRange
                      })`
                    : 'กำลังบันทึกออกงาน (ครบ 8 ชั่วโมงแล้ว)'}
                  {subView.action.mode === 'camera'
                    ? ' · ใส่รหัส PIN เสร็จแล้วจะเปิดกล้อง barnhem อัตโนมัติ'
                    : ''}
                </p>
              </div>

              <PinPad
                value={pinValue}
                shakeKey={pinShakeKey}
                onChange={(next) => {
                  setPinValue(next);
                  setPinError('');
                  if (next.length === 4) {
                    void handleAttendancePinComplete(next);
                  }
                }}
                errorMessage={pinError}
              />
            </div>
          </div>
        )}

        {/* SUB-VIEW 2: Cute barnhem Camera Capture for Caregiver (Clock-In & Clock-Out) */}
        {subView.kind === 'camera_capture' && (() => {
          const activeStatusForClockOut =
            subView.action.type === 'clock_out'
              ? summary.statuses.find((s) => s.caregiver.id === subView.action.caregiver.id)
              : undefined;
          const clockOutSecondaryStamp =
            subView.action.type === 'clock_out' && activeStatusForClockOut?.activeLog
              ? `⏱️ เข้างาน ${activeStatusForClockOut.activeLog.clockInTime} น. · รวม ${formatDurationThai(
                  activeStatusForClockOut.elapsedMs
                )}`
              : undefined;

          return (
            <div className="p-4 @tablet:p-6 overflow-y-auto">
              <CameraCheckInView
                member={buildCaregiverAdapterMember(subView.action.caregiver)}
                action={buildCaregiverAdapterAction(subView.action)}
                watermarkText={settings.cameraWatermarkText}
                frameStyle={settings.cameraFrameStyle}
                internetTimeOffsetMs={internetTimeOffsetMs}
                internetTimeSynced={internetTimeSynced}
                lineNotifyEnabled={false}
                isSubmitting={isSubmittingCamera}
                customAvatarEmoji={subView.action.caregiver.emoji}
                customBadgeSubtitle={`พี่เลี้ยงบ้านน้องหมี · ${
                  subView.action.shiftCode
                    ? CAREGIVER_SHIFTS[subView.action.shiftCode].label
                    : 'ลงเวลาทำงาน'
                }`}
                confirmButtonLabel={
                  subView.action.type === 'clock_out'
                    ? 'ยืนยันภาพออกงาน'
                    : 'ยืนยันภาพเข้างาน'
                }
                switchToPinLabel="บันทึกแบบไม่ใช้รูปถ่ายแทน"
                clockOutAfterHours={
                  subView.action.type === 'clock_in' ? CAREGIVER_SHIFT_DURATION_HOURS : undefined
                }
                photoTimePrefix={subView.action.type === 'clock_out' ? 'ออกงาน' : 'เข้างาน'}
                secondaryStampLine={clockOutSecondaryStamp}
                onConfirmPhoto={(dataUrl, timeText, clockOutText) =>
                  void handleConfirmCameraPhoto(dataUrl, timeText, clockOutText)
                }
                onSwitchToPin={() => {
                  const act = subView.action;
                  void (async () => {
                    if (act.type === 'clock_in' && act.shiftCode) {
                      const syncRes = await onClockIn(
                        act.caregiver,
                        act.shiftCode,
                        Boolean(act.isSwapShift),
                        {
                          method: 'pin',
                          targetDateKey: act.targetDateKey,
                        }
                      );
                      setLastSheetSyncResult(syncRes ?? null);
                      const cgSt = summary.statuses.find((s) => s.caregiver.id === act.caregiver.id);
                      const clockOutAtText = formatTimeFromMs(
                        computeCaregiverUnlockClockOutMs(
                          getEffectiveTimestampMs(clock),
                          act.targetDateKey || clock.dateKey,
                          act.shiftCode,
                          Boolean(cgSt?.isEarlyUnlockedToday)
                        )
                      );
                      setLastCompletedBanner(
                        `${act.caregiver.nickname} เข้างาน${CAREGIVER_SHIFTS[act.shiftCode].label}สำเร็จ · เวลาออกงานครบ ${CAREGIVER_SHIFT_DURATION_HOURS} ชม.: ${clockOutAtText} น.`
                      );
                    } else if (act.type === 'clock_out' && act.logId) {
                      const syncRes = await onClockOut(act.logId, { method: 'pin' });
                      setLastSheetSyncResult(syncRes ?? null);
                      setLastCompletedBanner(`${act.caregiver.nickname} บันทึกออกงานสำเร็จ`);
                    }
                    setSubView({ kind: 'main' });
                  })();
                }}
              />
            </div>
          );
        })()}

        {/* SUB-VIEW 2.5: Admin / Creator PIN Verification to Unlock Early Clock-In */}
        {subView.kind === 'unlock_early' && (
          <div className="p-5 @tablet:p-7 overflow-y-auto">
            <div className="max-w-sm mx-auto space-y-5 text-center">
              <div className="space-y-1.5">
                <div className="w-12 h-12 rounded-2xl bg-[#F5F3FF] border border-[#C4B5FD] text-[#7C3AED] flex items-center justify-center mx-auto">
                  <Unlock className="w-6 h-6" />
                </div>
                <h3 className="font-display font-bold text-lg text-[#4A2511]">
                  ปลดล็อคเข้างานก่อนเวลาให้ {subView.caregiver.nickname}
                </h3>
                <p className="text-xs text-[#7C4D33] leading-relaxed">
                  {CAREGIVER_SHIFTS[subView.shiftCode].label} ({CAREGIVER_SHIFTS[subView.shiftCode].timeRange}) · กรอกรหัส PIN 4 หลักของ <strong>ผู้จัดการ หรือ ผู้สร้าง</strong> เพื่อเปิดปุ่มเข้างานให้กดก่อนเวลาได้ทันที (นับครบ 8 ชม. จากเวลาเข้างานจริง)
                </p>
              </div>

              <PinPad
                value={pinValue}
                shakeKey={pinShakeKey}
                onChange={(next) => {
                  setPinValue(next);
                  setPinError('');
                  if (next.length === 4) {
                    handleEarlyUnlockPinComplete(next);
                  }
                }}
                errorMessage={pinError}
              />
            </div>
          </div>
        )}

        {/* SUB-VIEW 3: Caregiver Self-Service Change PIN */}
        {subView.kind === 'change_pin' && (
          <div className="p-5 @tablet:p-7 overflow-y-auto">
            {subView.step === 'pick_caregiver' && (
              <div className="max-w-lg mx-auto space-y-4">
                <div className="text-center space-y-1">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] flex items-center justify-center mx-auto">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#4A2511]">
                    เปลี่ยนรหัส PIN พี่เลี้ยงด้วยตนเอง
                  </h3>
                  <p className="text-xs text-[#7C4D33]">
                    เลือกชื่อพี่เลี้ยงที่ต้องการเปลี่ยนรหัสผ่าน 4 หลัก (แอดมินสามารถดูรหัสผ่านทั้งหมดได้ในหน้าผู้ดูแล)
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {caregivers.map((cg) => (
                    <button
                      key={cg.id}
                      type="button"
                      onClick={() => {
                        setPinValue('');
                        setPinError('');
                        setSubView({
                          kind: 'change_pin',
                          step: 'verify_old',
                          caregiver: cg,
                          newPinDraft: '',
                        });
                      }}
                      className="p-4 rounded-2xl bg-[#FFFBEB]/80 hover:bg-[#FEF3C7] border-2 border-[#FDE68A] text-left flex items-center gap-3 cursor-pointer transition-colors"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-white border border-[#FCD34D] flex items-center justify-center text-xl shrink-0">
                        {cg.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm text-[#4A2511] truncate">
                          {cg.nickname}
                        </div>
                        <div className="text-xs text-[#7C4D33]">{cg.englishName}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(subView.step === 'verify_old' ||
              subView.step === 'enter_new' ||
              subView.step === 'confirm_new') &&
              subView.caregiver && (
                <div className="max-w-sm mx-auto space-y-5 text-center">
                  <div className="space-y-1">
                    <div className="w-12 h-12 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-2xl flex items-center justify-center mx-auto">
                      {subView.caregiver.emoji}
                    </div>
                    <h3 className="font-display font-bold text-lg text-[#4A2511]">
                      {subView.step === 'verify_old' &&
                        `กรอกรหัส PIN เดิมของ ${subView.caregiver.nickname}`}
                      {subView.step === 'enter_new' &&
                        `ตั้งรหัส PIN ใหม่ 4 หลัก (${subView.caregiver.nickname})`}
                      {subView.step === 'confirm_new' &&
                        `ยืนยันรหัส PIN ใหม่อีกครั้ง (${subView.caregiver.nickname})`}
                    </h3>
                    <p className="text-xs text-[#7C4D33]">
                      {subView.step === 'verify_old' &&
                        'กรอกรหัสปัจจุบัน 4 หลัก (หรือรหัสแอดมินหากลืมรหัสเดิม)'}
                      {subView.step === 'enter_new' && 'เลือกตัวเลข 4 หลักที่จำง่ายสำหรับเข้างาน'}
                      {subView.step === 'confirm_new' && 'พิมพ์รหัสใหม่ 4 หลักเดิมซ้ำอีกครั้งเพื่อยืนยัน'}
                    </p>
                  </div>

                  <PinPad
                    value={pinValue}
                    shakeKey={pinShakeKey}
                    onChange={(next) => {
                      setPinValue(next);
                      setPinError('');
                      if (next.length === 4) {
                        handleChangePinComplete(next);
                      }
                    }}
                    errorMessage={pinError}
                  />
                </div>
              )}

            {subView.step === 'done' && subView.caregiver && (
              <div className="max-w-sm mx-auto py-6 text-center space-y-4">
                <div className="w-14 h-14 rounded-full bg-[#ECFDF5] border-2 border-[#34D399] text-[#059669] flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display font-bold text-lg text-[#4A2511]">
                    เปลี่ยนรหัส PIN เรียบร้อยแล้ว!
                  </h3>
                  <p className="text-xs text-[#7C4D33]">
                    รหัสผ่านใหม่ของ <strong>{subView.caregiver.nickname}</strong> พร้อมใช้งานทันทีในการกดเข้างานครั้งถัดไป
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetToMainView}
                  className="min-h-[44px] px-6 rounded-2xl bg-[#4A2511] hover:bg-[#3A1B0C] text-white font-display font-bold text-sm cursor-pointer"
                >
                  กลับหน้าลงเวลาพี่เลี้ยง
                </button>
              </div>
            )}
          </div>
        )}

        {/* MAIN VIEW (6 Tabs: ปฏิทินเข้า–ออกงาน | แจ้งลาล่วงหน้า | ลางานด่วน | ตารางเวร | ประวัติเวลา | แอดมิน) */}
        {subView.kind === 'main' && (
          <>
            {/* Segmented Navigation Tabs */}
            <div className="px-4 @tablet:px-6 pt-3 pb-2 bg-white border-b border-[#FEF3C7] flex flex-col gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl w-full overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('attendance')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'attendance'
                      ? 'bg-[#4A2511] text-white'
                      : 'text-[#7C4D33] hover:text-[#4A2511]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>ปฏิทินเข้า–ออกงาน</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('leave_advance')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'leave_advance'
                      ? 'bg-[#D97706] text-white'
                      : 'text-[#92400E] hover:bg-[#FEF3C7]'
                  }`}
                >
                  <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
                  <span>แจ้งลาล่วงหน้า (30 วัน)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('leave_urgent')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'leave_urgent'
                      ? 'bg-[#DB2777] text-white'
                      : 'text-[#9D174D] hover:bg-[#FCE7F3]'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>ลางานด่วน (10 วิ)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'schedule'
                      ? 'bg-[#4A2511] text-white'
                      : 'text-[#7C4D33] hover:text-[#4A2511]'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                  <span>ตารางเวร</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'history'
                      ? 'bg-[#4A2511] text-white'
                      : 'text-[#7C4D33] hover:text-[#4A2511]'
                  }`}
                >
                  <History className="w-3.5 h-3.5 shrink-0" />
                  <span>ประวัติเวลา</span>
                  {caregiverLogs.length > 0 && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                        activeTab === 'history'
                          ? 'bg-white/20 text-white'
                          : 'bg-[#FDE68A] text-[#4A2511]'
                      }`}
                    >
                      {caregiverLogs.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('action_perms')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'action_perms'
                      ? 'bg-[#DB2777] text-white'
                      : 'text-[#9D174D] hover:bg-[#FCE7F3]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>สิทธิ์ปุ่มคำสั่ง</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('admin_clear');
                    setConfirmDeleteLogId(null);
                    setConfirmBulkClearMode(null);
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'admin_clear'
                      ? 'bg-[#BE123C] text-white'
                      : 'text-[#9F1239] hover:text-[#881337] hover:bg-[#FFF1F2]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>แอดมิน (อนุมัติ/เคลียร์)</span>
                  {pendingLeaveCount > 0 && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md font-bold ${
                        activeTab === 'admin_clear'
                          ? 'bg-white text-[#BE123C]'
                          : 'bg-[#F97316] text-white'
                      }`}
                    >
                      {pendingLeaveCount}
                    </span>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7C4D33] tabular-nums">
                <div>
                  กำลังเข้างาน:{' '}
                  <strong className="text-[#0F766E] font-bold">
                    {summary.onDutyList.length} คน
                  </strong>
                  {summary.readyToClockOutList.length > 0 && (
                    <span className="text-[#047857] font-semibold">
                      {' '}
                      · ครบ 8 ชม. แล้ว {summary.readyToClockOutList.length} คน
                    </span>
                  )}
                </div>
                {pendingLeaveCount > 0 && (
                  <span className="text-[#C2410C] font-semibold">
                    มีใบลารออนุมัติ {pendingLeaveCount} รายการ
                  </span>
                )}
              </div>
            </div>

            {/* Body */}
            <div className="p-4 @tablet:p-6 overflow-y-auto space-y-4">
              {/* Post-action Quick Google Sheet Sync Banner (reflects real Sheet & photo upload result) */}
              {lastCompletedBanner && (
                <div
                  className={`rounded-2xl border-2 px-4 py-3 space-y-2 ${
                    lastSheetSyncResult?.sheetAttempted && !lastSheetSyncResult.sheetOk
                      ? 'bg-[#FFF1F2] border-[#FDA4AF]'
                      : lastSheetSyncResult?.needsScriptUpdateForPhotos
                      ? 'bg-[#FFFBEB] border-[#FCD34D]'
                      : 'bg-[#F0FDF4] border-[#86EFAC]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 text-xs @tablet:text-sm font-semibold text-[#14532D]">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                      <span>{lastCompletedBanner}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {hasZeroLoginWebhook ? (
                        lastSheetSyncResult?.sheetAttempted ? (
                          lastSheetSyncResult.sheetOk && !lastSheetSyncResult.needsScriptUpdateForPhotos ? (
                            <span className="min-h-[34px] px-3 rounded-xl bg-white border border-[#86EFAC] text-[#15803D] font-display font-semibold text-xs inline-flex items-center gap-1.5">
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              <span>
                                {lastSheetSyncResult.photosSaved > 0
                                  ? 'ส่งเข้า Google Sheet พร้อมภาพแล้ว'
                                  : 'ส่งเข้า Google Sheet อัตโนมัติแล้ว'}
                              </span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onRequestSyncCaregivers(true)}
                              className="min-h-[34px] px-3 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5" />
                              <span>ส่งเข้า Google Sheet ใหม่</span>
                            </button>
                          )
                        ) : (
                          <span className="min-h-[34px] px-3 rounded-xl bg-white border border-[#86EFAC] text-[#15803D] font-display font-semibold text-xs inline-flex items-center gap-1.5">
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>ซิงก์เข้า Google Sheet แล้ว</span>
                          </span>
                        )
                      ) : (
                        isGoogleConnected && settings.googleSheetId && (
                          <button
                            type="button"
                            onClick={() => onRequestSyncCaregivers(true)}
                            className="min-h-[34px] px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>ส่งลง Google Sheet</span>
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        className="min-h-[34px] px-2.5 rounded-xl bg-white border border-[#BBF7D0] text-[#15803D] text-xs font-semibold cursor-pointer"
                      >
                        ดูประวัติ
                      </button>
                    </div>
                  </div>
                  {lastSheetSyncResult?.sheetAttempted &&
                    (!lastSheetSyncResult.sheetOk ||
                      lastSheetSyncResult.needsScriptUpdateForPhotos) &&
                    lastSheetSyncResult.sheetMessage && (
                      <p
                        className={`text-xs font-medium leading-relaxed ${
                          !lastSheetSyncResult.sheetOk ? 'text-[#BE123C]' : 'text-[#92400E]'
                        }`}
                      >
                        {lastSheetSyncResult.sheetMessage}
                      </p>
                    )}
                </div>
              )}

              {/* ================= TAB 1: BEAR CALENDAR + CLOCK IN / CLOCK OUT ================= */}
              {activeTab === 'attendance' && (
                <>
                  {/* Cute Bear Calendar: Tap work date -> Enter PIN -> Photo or Quick Submit */}
                  <BearCaregiverCalendar
                    todayDateKey={clock.dateKey}
                    mode="attendance"
                    selectedDateKey={selectedAttendanceDate}
                    onSelectDate={(dateKey) => setSelectedAttendanceDate(dateKey)}
                    caregiverLogs={caregiverLogs}
                    caregiverLeaves={caregiverLeaves}
                    headerTitle="ปฏิทินน้องหมี · ลงเวลาเข้า–ออกงานพี่เลี้ยง"
                    headerSubtitle="แตะวันที่เข้างาน แล้วกดใส่รหัสผ่าน (PIN) เพื่อถ่ายรูปเข้างาน หรือเลือกชื่อพี่เลี้ยงด้านล่าง"
                  />

                  {/* Selected Date Quick Action Bar */}
                  <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-display font-bold text-sm text-[#4A2511]">
                        วันที่เลือก: {formatThaiShortDate(selectedAttendanceDate)}
                        {selectedAttendanceDate === clock.dateKey && (
                          <span className="ml-1.5 text-xs text-[#DB2777]">(วันนี้)</span>
                        )}
                      </div>
                      {leavesOnSelectedDate.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {leavesOnSelectedDate.map((lv) => {
                            const meta = getLeaveStatusMeta(lv.status);
                            return (
                              <span
                                key={lv.id}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${meta.badgeClass}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
                                {lv.caregiverNickname}: {getLeaveTypeLabel(lv.leaveType)}
                                {lv.replacementCaregiverName && ` (คนแทนกะ: ${lv.replacementCaregiverName})`}
                              </span>
                            );
                          })}
                        </div>
                      ) : selectedAttendanceDate !== clock.dateKey ? (
                        <p className="text-xs text-[#92400E]">
                          กำลังดูปฏิทินวันที่อื่น · การกดเข้า–ออกงานเปิดเฉพาะวันปัจจุบันตามตารางงาน
                        </p>
                      ) : (
                        <p className="text-xs text-[#7C4D33]">
                          กดใส่รหัส PIN 4 หลักเพื่อไปหน้าเข้า–ออกงานตามตารางกะของตนเอง (วันละ 1 ครั้ง · 8 ชม.)
                        </p>
                      )}
                    </div>

                    {selectedAttendanceDate === clock.dateKey ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPinValue('');
                          setPinError('');
                          setSubView({
                            kind: 'quick_pin_identify',
                            chosenDateKey: clock.dateKey,
                            identifiedCaregiver: null,
                            shiftCode: 'B',
                          });
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center gap-2 cursor-pointer shrink-0 shadow-xs"
                      >
                        <KeyRound className="w-4 h-4 shrink-0" />
                        <span>ใส่รหัสผ่าน (PIN) เข้างาน</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedAttendanceDate(clock.dateKey)}
                        className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#4A2511] hover:bg-[#3A1B0C] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center gap-2 cursor-pointer shrink-0 shadow-xs"
                      >
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>กลับไปลงเวลาวันนี้</span>
                      </button>
                    )}
                  </div>

                  {summary.daySchedule.adjustmentNote && (
                    <div className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] px-4 py-3 text-xs @tablet:text-sm text-[#92400E] flex items-start gap-2.5">
                      <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                      <span>{summary.daySchedule.adjustmentNote}</span>
                    </div>
                  )}

                  {/* Quick Name Picker Label */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7C4D33]">
                    <span className="font-display font-bold text-[#4A2511]">
                      ลงเวลาเข้า–ออกงานได้วันละ 1 ครั้ง · กะละ 8 ชั่วโมง ตามตารางงาน (เปิดก่อนเข้ากะ{' '}
                      {CAREGIVER_PRE_OPEN_MINUTES} นาที)
                    </span>
                  </div>

                  {/* Caregiver Cards Grid */}
                  <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3.5">
                    {summary.statuses.map((st) => {
                      const cg = st.caregiver;
                      const authorizedShift = st.authorizedShift;
                      const authorizedDef = authorizedShift
                        ? CAREGIVER_SHIFTS[authorizedShift]
                        : null;
                      const isReplacement = Boolean(st.replacementShift && !st.scheduledShift);
                      const completedToday = st.completedLogsToday[0] ?? null;

                      // Case 1: Currently ON DUTY (1st half of today's single shift)
                      if (st.activeLog) {
                        const activeDef = CAREGIVER_SHIFTS[st.activeLog.shiftCode];
                        return (
                          <div
                            key={cg.id}
                            className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3.5 ${
                              st.canClockOut
                                ? 'bg-[#ECFDF5] border-[#34D399]'
                                : 'bg-[#F0FDFA] border-[#5EEAD4]'
                            }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-11 h-11 rounded-2xl bg-white border border-[#99F6E4] flex items-center justify-center text-xl shrink-0">
                                    {cg.emoji}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-display font-bold text-base text-[#4A2511] flex items-center gap-1.5">
                                      <span>{cg.nickname}</span>
                                      <span className="text-xs font-normal text-[#7C4D33]">
                                        ({cg.englishName})
                                      </span>
                                    </div>
                                    <div className="text-xs text-[#0F766E] font-semibold tabular-nums">
                                      กำลังเข้างาน · {activeDef.label} ({activeDef.timeRange})
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div className="text-xs text-[#5C321A] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                                <span>เข้างานเวลา {st.activeLog.clockInTime} น.</span>
                                <span aria-hidden="true">·</span>
                                <span>ทำงานแล้ว {formatDurationThai(st.elapsedMs)}</span>
                                {st.isNightWatchTonight && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#B45309] font-semibold inline-flex items-center gap-1">
                                      <Moon className="w-3 h-3" />
                                      ไนท์วอชคืนนี้
                                    </span>
                                  </>
                                )}
                              </div>

                              {/* 8-Hour Progress Bar */}
                              <div className="space-y-1.5 pt-1">
                                <div className="w-full h-2.5 rounded-full bg-white/90 border border-[#99F6E4] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-transform duration-300 origin-left ${
                                      st.canClockOut ? 'bg-[#10B981]' : 'bg-[#14B8A6]'
                                    }`}
                                    style={{
                                      transform: `scaleX(${Math.max(0.03, st.progressPercent / 100)})`,
                                    }}
                                  />
                                </div>
                                <div className="flex items-center justify-between text-[11px] tabular-nums">
                                  <span className="text-[#0F766E] font-medium">
                                    {st.progressPercent}% ของ 8 ชม.
                                  </span>
                                  {st.canClockOut ? (
                                    <span className="text-[#047857] font-bold">
                                      ครบ 8 ชม. แล้ว (ตั้งแต่ {st.unlockClockOutTimeLabel} น.)
                                    </span>
                                  ) : (
                                    <span className="text-[#7C4D33]">
                                      เหลือ {formatCountdownHHMM(st.remainingMs)} ชม. (ออกได้{' '}
                                      {st.unlockClockOutTimeLabel} น.)
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Clock-Out buttons ONLY appear once 8 hours + scheduled end have elapsed */}
                            {st.canClockOut ? (
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    triggerClockOut(
                                      cg,
                                      st.activeLog!.id,
                                      st.activeLog!.shiftCode,
                                      'pin'
                                    )
                                  }
                                  className="min-h-[46px] px-3 py-2 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98]"
                                >
                                  <LogOut className="w-4 h-4 shrink-0" />
                                  <span>กดออกงาน</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    triggerClockOut(
                                      cg,
                                      st.activeLog!.id,
                                      st.activeLog!.shiftCode,
                                      'camera'
                                    )
                                  }
                                  className="min-h-[46px] px-3 py-2 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98]"
                                >
                                  <Camera className="w-4 h-4 shrink-0" />
                                  <span>กล้องออกงาน</span>
                                </button>
                              </div>
                            ) : (
                              <div className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white/80 border border-[#CCFBF1] text-[#0F766E] text-xs font-medium flex items-center justify-center gap-1.5 text-center tabular-nums">
                                <Clock className="w-4 h-4 shrink-0 text-[#0D9488]" />
                                <span>
                                  ปุ่มกดออกงานจะขึ้นเวลา {st.unlockClockOutTimeLabel} น. (เมื่อครบ 8 ชม.)
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      }

                      // Case 2: Already completed today's 1x clock-in & clock-out
                      if (completedToday) {
                        const doneDef = CAREGIVER_SHIFTS[completedToday.shiftCode];
                        return (
                          <div
                            key={cg.id}
                            className="rounded-2xl bg-[#ECFDF5] border-2 border-[#6EE7B7] p-4 flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-11 h-11 rounded-2xl bg-white border border-[#A7F3D0] flex items-center justify-center text-xl shrink-0">
                                  {cg.emoji}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-base text-[#4A2511] flex items-center gap-1.5">
                                    <span>{cg.nickname}</span>
                                    <span className="text-xs font-normal text-[#7C4D33]">
                                      ({cg.englishName})
                                    </span>
                                  </div>
                                  <div className="text-xs font-bold text-[#047857] inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>ลงเวลาเข้า–ออกงานวันนี้ครบ 1 ครั้งแล้ว</span>
                                  </div>
                                </div>
                              </div>

                              <div className="rounded-xl bg-white/90 border border-[#A7F3D0] px-3 py-2 text-xs text-[#065F46] space-y-0.5 tabular-nums">
                                <div>
                                  {doneDef.label} ({doneDef.timeRange}) · เข้า {completedToday.clockInTime} – ออก{' '}
                                  {completedToday.clockOutTime} น.
                                </div>
                                <div className="font-semibold">
                                  รวมทำงาน {formatDurationThai((completedToday.workedMinutes ?? 480) * 60000)}
                                </div>
                              </div>
                            </div>

                            <div className="w-full min-h-[40px] px-3 py-2 rounded-2xl bg-white/80 border border-[#A7F3D0] text-[#047857] text-xs font-semibold flex items-center justify-center gap-1.5 text-center">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>บันทึกครบโควต้า 1 ครั้ง/วัน (วันละ 8 ชม.)</span>
                            </div>
                          </div>
                        );
                      }

                      // Case 3: Approved / Admin-recorded leave today
                      if (st.activeLeaveToday) {
                        return (
                          <div
                            key={cg.id}
                            className="rounded-2xl bg-[#EFF6FF] border-2 border-[#BFDBFE] p-4 flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-11 h-11 rounded-2xl bg-white border border-[#BFDBFE] flex items-center justify-center text-xl shrink-0">
                                  {cg.emoji}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-base text-[#4A2511] flex items-center gap-1.5">
                                    <span>{cg.nickname}</span>
                                    <span className="text-xs font-normal text-[#7C4D33]">
                                      ({cg.englishName})
                                    </span>
                                  </div>
                                  <div className="text-xs font-semibold text-[#1D4ED8]">
                                    ลางานวันนี้ ({getLeaveTypeLabel(st.activeLeaveToday.leaveType)})
                                  </div>
                                </div>
                              </div>
                              {st.activeLeaveToday.replacementCaregiverName && (
                                <p className="text-xs text-[#1E40AF]">
                                  ผู้เข้าเวรแทน: <strong>{st.activeLeaveToday.replacementCaregiverName}</strong>
                                </p>
                              )}
                            </div>

                            <div className="w-full min-h-[42px] px-3 py-2 rounded-2xl bg-white/85 border border-[#BFDBFE] text-[#1D4ED8] text-xs font-medium flex items-center justify-center gap-1.5 text-center">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>ได้รับอนุมัติลางานแล้ว — งดลงเวลาเข้างานวันนี้</span>
                            </div>
                          </div>
                        );
                      }

                      // Case 4: Weekly Day Off (no scheduled shift & not assigned as replacement)
                      if (!authorizedShift || !authorizedDef) {
                        return (
                          <div
                            key={cg.id}
                            className="rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] p-4 flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-11 h-11 rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-center text-xl shrink-0">
                                  {cg.emoji}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-base text-[#4A2511] flex items-center gap-1.5">
                                    <span>{cg.nickname}</span>
                                    <span className="text-xs font-normal text-[#7C4D33]">
                                      ({cg.englishName})
                                    </span>
                                  </div>
                                  <div className="text-xs font-semibold text-[#9F1239]">
                                    วันหยุดประจำสัปดาห์ตามตารางงาน
                                  </div>
                                </div>
                              </div>
                              {st.isNightWatchTonight && (
                                <p className="text-xs text-[#B45309] font-semibold inline-flex items-center gap-1">
                                  <Moon className="w-3.5 h-3.5" />
                                  เวรไนท์วอชคืนนี้
                                </p>
                              )}
                            </div>

                            <div className="w-full min-h-[42px] px-3 py-2 rounded-2xl bg-white border border-[#E2E8F0] text-[#64748B] text-xs font-medium flex items-center justify-center gap-1.5 text-center">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>วันหยุดตามตาราง — ไม่เปิดให้กดเข้างาน</span>
                            </div>
                          </div>
                        );
                      }

                      // Case 5: Scheduled / Assigned Replacement Today — Strictly Follows Schedule
                      return (
                        <div
                          key={cg.id}
                          className="rounded-2xl bg-white border-2 border-[#FEF3C7] hover:border-[#FCD34D] p-4 flex flex-col justify-between gap-3 transition-colors"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-11 h-11 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-xl shrink-0">
                                  {cg.emoji}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-base text-[#4A2511] flex items-center gap-1.5">
                                    <span>{cg.nickname}</span>
                                    <span className="text-xs font-normal text-[#7C4D33]">
                                      ({cg.englishName})
                                    </span>
                                  </div>
                                  <div className="text-xs text-[#7C4D33]">
                                    <span>
                                      {isReplacement && st.replacingNickname
                                        ? `เข้าแทนกะ (${st.replacingNickname}): `
                                        : 'ตารางวันนี้: '}
                                      <strong className="text-[#B45309]">
                                        {authorizedDef.label} ({authorizedDef.timeRange})
                                      </strong>
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="rounded-xl bg-[#FFFBEB]/80 border border-[#FDE68A] px-3 py-2 text-xs text-[#5C321A] flex flex-wrap items-center justify-between gap-1.5 tabular-nums">
                              <span className="font-semibold text-[#4A2511]">
                                กะตามตาราง: {authorizedDef.label} · 8 ชั่วโมง
                              </span>
                              <span>กดเข้า–ออกได้ 1 ครั้ง/วัน</span>
                            </div>

                            {st.isNightWatchTonight && (
                              <div className="text-xs text-[#B45309] font-semibold inline-flex items-center gap-1">
                                <Moon className="w-3.5 h-3.5" />
                                เวรไนท์วอชคืนนี้
                              </div>
                            )}
                          </div>

                          {/* Clock-In Buttons: Strictly within [openAtMs, endMs] of the scheduled shift, unless unlocked early by Admin/Creator */}
                          {st.clockInBeforeOpen ? (
                            <div className="space-y-2">
                              <div className="w-full min-h-[44px] px-3.5 py-2 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-medium text-center flex items-center justify-center gap-1.5 tabular-nums">
                                <Clock className="w-4 h-4 shrink-0 text-[#D97706]" />
                                <span>
                                  เปิดกดเข้างานเวลา {st.clockInOpensAtLabel} น. (ก่อนเข้ากะ{' '}
                                  {CAREGIVER_PRE_OPEN_MINUTES} นาที)
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setPinValue('');
                                  setPinError('');
                                  setSubView({
                                    kind: 'unlock_early',
                                    caregiver: cg,
                                    shiftCode: authorizedShift,
                                  });
                                }}
                                className="w-full min-h-[40px] px-3 py-2 rounded-2xl bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#C4B5FD] text-[#6D28D9] font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Unlock className="w-3.5 h-3.5 shrink-0" />
                                <span>ปลดล็อคเข้างานก่อนเวลา (ผู้จัดการ / ผู้สร้าง)</span>
                              </button>
                            </div>
                          ) : st.clockInAfterEnd ? (
                            <div className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] text-xs font-medium text-center flex items-center justify-center gap-1.5 tabular-nums">
                              <Lock className="w-4 h-4 shrink-0" />
                              <span>
                                หมดเวลาเข้า{authorizedDef.label} ของวันนี้แล้ว ({authorizedDef.timeRange})
                              </span>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {st.isEarlyUnlockedToday && (
                                <div className="rounded-xl bg-[#F5F3FF] border border-[#C4B5FD] px-3 py-1.5 text-[11px] font-semibold text-[#6D28D9] flex items-center justify-center gap-1.5">
                                  <Unlock className="w-3.5 h-3.5 shrink-0" />
                                  <span>ปลดล็อคเข้างานก่อนเวลาแล้ว (นับทำงานครบ 8 ชม.)</span>
                                </div>
                              )}
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    triggerClockIn(
                                      cg,
                                      authorizedShift,
                                      isReplacement,
                                      'pin',
                                      clock.dateKey
                                    )
                                  }
                                  className="min-h-[46px] px-3 py-2 rounded-2xl bg-[#D97706] hover:bg-[#B45309] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98]"
                                >
                                  <LogIn className="w-4 h-4 shrink-0" />
                                  <span>เข้างาน (PIN)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    triggerClockIn(
                                      cg,
                                      authorizedShift,
                                      isReplacement,
                                      'camera',
                                      clock.dateKey
                                    )
                                  }
                                  className="min-h-[46px] px-3 py-2 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98]"
                                >
                                  <Camera className="w-4 h-4 shrink-0" />
                                  <span>กล้องเข้างาน</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* ================= TAB 2: ADVANCE LEAVE FORM (30-DAY QUOTA) ================= */}
              {activeTab === 'leave_advance' && (
                <CaregiverAdvanceLeaveForm
                  caregivers={caregivers}
                  caregiverLeaves={caregiverLeaves}
                  clock={clock}
                  onSubmitLeave={onAddCaregiverLeave}
                  onUpdateLeave={onUpdateCaregiverLeave}
                  onDeleteLeave={onDeleteCaregiverLeave}
                />
              )}

              {/* ================= TAB 3: URGENT / SUDDEN LEAVE FORM (10 SECONDS) ================= */}
              {activeTab === 'leave_urgent' && (
                <CaregiverUrgentLeaveForm
                  caregivers={caregivers}
                  clock={clock}
                  settings={settings}
                  onSubmitLeave={onAddCaregiverLeave}
                />
              )}

              {/* ================= TAB 2: WEEKLY CAREGIVER SCHEDULE ================= */}
              {activeTab === 'schedule' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display font-bold text-base text-[#4A2511]">
                      ตารางงานเวลาทำงานปกติ &amp; ไนท์วอช (เฉพาะพี่เลี้ยง)
                    </h3>
                    <p className="text-xs text-[#7C4D33]">
                      กะทำงานปกติกะละ 8 ชั่วโมง · แถบสีเหลืองอ่อนคือวันปัจจุบัน ({clock.dayName})
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border-2 border-[#FEF3C7]">
                    <table className="w-full text-left border-collapse min-w-[620px] text-xs">
                      <thead>
                        <tr className="bg-[#FFFBEB] border-b border-[#FDE68A] text-[#4A2511] font-display">
                          <th className="py-2.5 px-3 font-bold">วัน</th>
                          <th className="py-2.5 px-2.5 font-bold tabular-nums">
                            กะ A<div className="text-[10px] font-normal text-[#7C4D33]">05:30–13:30</div>
                          </th>
                          <th className="py-2.5 px-2.5 font-bold tabular-nums">
                            กะ B<div className="text-[10px] font-normal text-[#7C4D33]">07:00–15:00</div>
                          </th>
                          <th className="py-2.5 px-2.5 font-bold tabular-nums">
                            กะ C<div className="text-[10px] font-normal text-[#7C4D33]">09:00–17:00</div>
                          </th>
                          <th className="py-2.5 px-2.5 font-bold tabular-nums">
                            กะ D<div className="text-[10px] font-normal text-[#7C4D33]">15:00–23:00</div>
                          </th>
                          <th className="py-2.5 px-2.5 font-bold text-[#9F1239]">วันหยุด</th>
                          <th className="py-2.5 px-3 font-bold text-[#B45309]">ไนท์วอช</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FEF3C7]">
                        {WEEKLY_CAREGIVER_SCHEDULE.map((row) => {
                          const isToday = row.dayOfWeek === clock.dayOfWeek;
                          const resolved = isToday
                            ? getEffectiveDaySchedule(
                                row.dayOfWeek,
                                holidayWeekday,
                                settings.caregiverWeekendSchoolDay
                              )
                            : row;
                          const renderNames = (ids: string[]) =>
                            ids.length > 0
                              ? ids.map((id) => caregiverNameById[id] || id).join(', ')
                              : '—';

                          return (
                            <tr
                              key={row.dayOfWeek}
                              className={isToday ? 'bg-[#FFFBEB] font-semibold' : 'bg-white'}
                            >
                              <td className="py-2.5 px-3 text-[#4A2511] whitespace-nowrap">
                                {row.thaiDay}
                                {isToday && (
                                  <span className="ml-1.5 text-[10px] text-[#DB2777] font-bold">
                                    (วันนี้)
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5 text-[#334155]">
                                {renderNames(resolved.shifts.A)}
                              </td>
                              <td className="py-2.5 px-2.5 text-[#9A3412]">
                                {renderNames(resolved.shifts.B)}
                              </td>
                              <td className="py-2.5 px-2.5 text-[#854D0E]">
                                {renderNames(resolved.shifts.C)}
                              </td>
                              <td className="py-2.5 px-2.5 text-[#92400E]">
                                {renderNames(resolved.shifts.D)}
                              </td>
                              <td className="py-2.5 px-2.5 text-[#9F1239]">
                                {renderNames(resolved.offIds)}
                              </td>
                              <td className="py-2.5 px-3 text-[#B45309] font-semibold whitespace-nowrap">
                                {caregiverNameById[resolved.nightWatchId] || resolved.nightWatchId}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="rounded-2xl bg-[#FFFBEB]/80 border border-[#FDE68A] p-4 space-y-2 text-xs text-[#5C321A] leading-relaxed">
                    <div className="font-display font-bold text-sm text-[#4A2511]">
                      ข้อกำหนดการเปลี่ยนกะและการลาของพี่เลี้ยง
                    </div>
                    <p>
                      <strong>1. การเปลี่ยนกะช่วงหยุดเรียน:</strong> วันหยุดนักขัตฤกษ์ / ปิดเทอม /
                      วันหยุดโรงเรียน คนเข้า <strong>กะ A (05:30–13:30)</strong> ต้องเปลี่ยนเป็น{' '}
                      <strong>กะ B (07:00–15:00)</strong> · ถ้ามีเด็กไปโรงเรียนวันเสาร์–อาทิตย์
                      คนเข้า <strong>กะ B</strong> ต้องย้ายมา <strong>กะ A</strong>{' '}
                      เพื่อสอดคล้องกับตารางไนท์วอช
                    </p>
                    <p>
                      <strong>2. การลาและการแลกกะ:</strong> ลากะทันหันทำได้เพราะมีพี่เลี้ยงทำงานทุกวัน
                      (แจ้งหัวหน้างานและเพื่อนร่วมงานที่ทำงานกะเดียวกันในวันนั้น · หากมีพนักงานลาหยุดยาว
                      ต้องเช็คว่าวันนั้นมีคนเข้าบ่ายหรือไม่ งดหยุดวันที่ไม่มีคนทำงาน)
                      หากมีธุระและไม่อยากใช้วันหยุด สามารถตกลงแลกกะกันเองได้
                    </p>
                  </div>
                </div>
              )}

              {/* ================= TAB 3: ประวัติบันทึกเวลา (Time History + Photo + Google Sheet) ================= */}
              {activeTab === 'history' && (
                <div className="space-y-4">
                  {/* Zero-Login Google Sheet Auto-Sync Status Bar (No Gmail login needed for caregivers!) */}
                  <div className="rounded-2xl bg-[#F0FDF4] border-2 border-[#86EFAC] p-3.5 @tablet:p-4 flex flex-col @tablet:flex-row @tablet:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-display font-bold text-sm text-[#14532D] flex items-center gap-1.5">
                        <FileSpreadsheet className="w-4 h-4 text-[#16A34A] shrink-0" />
                        <span>
                          {hasZeroLoginWebhook
                            ? 'ส่งเข้า Google Sheet อัตโนมัติ (ไม่ต้องล็อกอิน Gmail)'
                            : 'เชื่อมต่อ Google Sheet อัตโนมัติ'}
                        </span>
                      </div>
                      <p className="text-xs text-[#166534] leading-relaxed">
                        {hasZeroLoginWebhook
                          ? 'เปิดใช้งานแล้ว · พี่เลี้ยงทุกคนกดเข้า–ออกงานจากมือถือตัวเอง ข้อมูลจะวิ่งเข้า Google Sheet กลางทันที'
                          : 'ให้แอดมินวางลิงก์ส่งอัตโนมัติครั้งเดียวในหน้าผู้ดูแล (แท็บ กล้อง & ซิงก์ / Sheet) แล้วมือถือทุกเครื่องจะส่งเข้า Sheet กลางทันทีโดยไม่ต้องล็อกอิน Gmail'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {hasZeroLoginWebhook ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onRequestSyncCaregivers(unsyncedCaregiverCount > 0)}
                            disabled={caregiverLogs.length === 0}
                            className="min-h-[40px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-45 text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {unsyncedCaregiverCount > 0
                                ? `ส่งรายการค้าง (${unsyncedCaregiverCount})`
                                : `ส่งทั้งหมด (${caregiverLogs.length})`}
                            </span>
                          </button>
                          {(sharedSheetViewUrl || settings.googleSheetUrl || settings.googleSheetId) && (
                            <a
                              href={
                                sharedSheetViewUrl ||
                                settings.googleSheetUrl ||
                                buildSpreadsheetUrl(settings.googleSheetId)
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#DCFCE7] border border-[#86EFAC] text-[#14532D] font-display font-semibold text-xs inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>เปิดดู Sheet</span>
                            </a>
                          )}
                        </>
                      ) : (
                        (sharedSheetViewUrl || settings.googleSheetUrl || settings.googleSheetId) && (
                          <a
                            href={
                              sharedSheetViewUrl ||
                              settings.googleSheetUrl ||
                              buildSpreadsheetUrl(settings.googleSheetId)
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#DCFCE7] border border-[#86EFAC] text-[#14532D] font-display font-semibold text-xs inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>เปิดดู Sheet</span>
                          </a>
                        )
                      )}
                    </div>
                  </div>

                  {/* Caregiver Filter Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setHistoryCaregiverFilter('all')}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-display font-semibold cursor-pointer border transition-colors ${
                          historyCaregiverFilter === 'all'
                            ? 'bg-[#4A2511] text-white border-[#4A2511]'
                            : 'bg-[#FFFBEB] text-[#7C4D33] border-[#FDE68A] hover:bg-[#FEF3C7]'
                        }`}
                      >
                        ทุกคน ({caregiverLogs.length})
                      </button>
                      {caregivers.map((cg) => {
                        const count = caregiverLogs.filter((l) => l.caregiverId === cg.id).length;
                        const active = historyCaregiverFilter === cg.id;
                        return (
                          <button
                            key={cg.id}
                            type="button"
                            onClick={() => setHistoryCaregiverFilter(cg.id)}
                            className={`min-h-[36px] px-3 rounded-xl text-xs font-display font-semibold cursor-pointer border transition-colors inline-flex items-center gap-1 ${
                              active
                                ? 'bg-[#4A2511] text-white border-[#4A2511]'
                                : 'bg-white text-[#7C4D33] border-[#FEF3C7] hover:bg-[#FFFBEB]'
                            }`}
                          >
                            <span>{cg.emoji}</span>
                            <span>
                              {cg.nickname} ({count})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Attendance Records List */}
                  {filteredHistoryLogs.length === 0 ? (
                    <div className="rounded-2xl bg-[#FDF2F8]/60 border border-[#FCE7F3] p-8 text-center space-y-1.5">
                      <History className="w-7 h-7 text-[#DB2777] mx-auto opacity-70" />
                      <p className="font-display font-semibold text-sm text-[#4A2511]">
                        ยังไม่มีประวัติบันทึกเวลาพี่เลี้ยง
                      </p>
                      <p className="text-xs text-[#7C4D33]">
                        เมื่อพี่เลี้ยงกดเข้างานหรือออกงาน รายการเวลา รูปถ่ายกล้อง และสถานะ LINE / Google Sheet จะมาแสดงที่นี่อัตโนมัติ
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredHistoryLogs.slice(0, 80).map((log) => {
                        const cg = caregivers.find((c) => c.id === log.caregiverId);
                        return (
                          <div
                            key={log.id}
                            className="rounded-2xl bg-white border-2 border-[#FEF3C7] p-3.5 flex flex-col @tablet:flex-row @tablet:items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-lg shrink-0">
                                {cg?.emoji || '💼'}
                              </div>
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="font-display font-bold text-sm text-[#4A2511]">
                                    {log.caregiverNickname}
                                  </span>
                                  <span className="text-xs font-semibold text-[#B45309]">
                                    {CAREGIVER_SHIFTS[log.shiftCode]?.label || `กะ ${log.shiftCode}`}
                                  </span>
                                  {log.isSwapShift && (
                                    <span className="text-[11px] font-medium text-[#9D174D]">
                                      (แลกกะ)
                                    </span>
                                  )}
                                  <span className="text-[11px] font-mono text-[#7C4D33]">
                                    {log.dateKey}
                                  </span>
                                </div>

                                <div className="text-xs text-[#5C321A] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span>
                                    เข้า <strong>{log.clockInTime} น.</strong>
                                  </span>
                                  <span aria-hidden="true">→</span>
                                  {log.status === 'completed' && log.clockOutTime ? (
                                    <span className="text-[#047857] font-semibold">
                                      ออก {log.clockOutTime} น. (
                                      {formatDurationThai((log.workedMinutes ?? 0) * 60000)})
                                    </span>
                                  ) : (
                                    <span className="text-[#0F766E] font-semibold">
                                      กำลังเข้างานอยู่
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="text-[#7C4D33]">
                                    {log.verificationMethod === 'camera'
                                      ? '📷 PIN + กล้อง barnhem'
                                      : '🔑 ยืนยันด้วย PIN'}
                                  </span>
                                  {log.lineDeliveryStatus === 'sent' && (
                                    <span className="px-2 py-0.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] font-semibold">
                                      ส่ง LINE แล้ว
                                    </span>
                                  )}
                                  {log.sheetSynced && (
                                    <span className="px-2 py-0.5 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] font-semibold">
                                      ซิงก์ Sheet แล้ว
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Framed Photo Thumbnails (Clock-in & Clock-out) */}
                            {(log.photoDataUrl || log.clockOutPhotoDataUrl) && (
                              <div className="flex items-center gap-2 shrink-0">
                                {log.photoDataUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewPhoto({
                                        src: log.photoDataUrl!,
                                        title: `${log.caregiverNickname} · เข้างาน (${CAREGIVER_SHIFTS[log.shiftCode].label})`,
                                        subtitle: `${log.dateKey} · เวลาเข้า ${log.clockInTime} น.`,
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-xs font-semibold text-[#9D174D] cursor-pointer"
                                  >
                                    <img
                                      src={log.photoDataUrl}
                                      alt={`ภาพเข้างานของ ${log.caregiverNickname}`}
                                      className="w-7 h-9 rounded object-cover border border-white"
                                    />
                                    <span>ภาพเข้างาน</span>
                                  </button>
                                )}
                                {log.clockOutPhotoDataUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewPhoto({
                                        src: log.clockOutPhotoDataUrl!,
                                        title: `${log.caregiverNickname} · ออกงาน (${CAREGIVER_SHIFTS[log.shiftCode].label})`,
                                        subtitle: `${log.dateKey} · เวลาออก ${log.clockOutTime || '-'} น.`,
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#6EE7B7] text-xs font-semibold text-[#047857] cursor-pointer"
                                  >
                                    <img
                                      src={log.clockOutPhotoDataUrl}
                                      alt={`ภาพออกงานของ ${log.caregiverNickname}`}
                                      className="w-7 h-9 rounded object-cover border border-white"
                                    />
                                    <span>ภาพออกงาน</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ================= TAB 6: ADMIN (LEAVE APPROVALS + CLEAR LOGS) ================= */}
              {activeTab === 'admin_clear' && (
                <div className="space-y-4">
                  {!adminClearUnlocked ? (
                    <div className="max-w-sm mx-auto rounded-3xl bg-[#FFF1F2]/70 border-2 border-[#FECDD3] p-5 @tablet:p-6 space-y-4 text-center">
                      <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FFE4E6] border border-[#FDA4AF] flex items-center justify-center">
                        <Lock className="w-6 h-6 text-[#BE123C]" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511]">
                          ศูนย์ควบคุมแอดมิน (อนุมัติวันลา &amp; เคลียร์ข้อมูล)
                        </h3>
                        <p className="text-xs text-[#7C4D33] leading-relaxed">
                          สำหรับอนุมัติใบลา จัดคนเข้าเวรแทน บันทึกวันลาโดยตรง ดูสถิติประจำเดือน
                          และยกเลิกเข้างานกรณีกดพลาด กรุณาใส่รหัสผ่านแอดมิน 4 หลักค่ะ
                        </p>
                      </div>

                      <PinPad
                        value={adminClearPin}
                        onChange={handleAdminClearPinChange}
                        errorMessage={adminClearPinError}
                        shakeKey={adminClearShakeKey}
                      />
                    </div>
                  ) : (
                    <>
                      {/* Admin Unlocked Header Banner + Sub-section Toggle */}
                      <div className="rounded-2xl bg-[#FFF1F2] border-2 border-[#FDA4AF] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 text-xs @tablet:text-sm font-semibold text-[#881337]">
                          <ShieldCheck className="w-4 h-4 text-[#BE123C] shrink-0" />
                          <span>
                            โหมดแอดมินปลดล็อกแล้ว · ซิงก์ข้อมูลทุกเครื่องแบบเรียลไทม์
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminClearUnlocked(false);
                            setConfirmDeleteLogId(null);
                            setConfirmBulkClearMode(null);
                          }}
                          className="min-h-[34px] px-3 rounded-xl bg-white hover:bg-[#FFE4E6] border border-[#FDA4AF] text-[#9F1239] text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>ล็อกหน้านี้</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setAdminSubSection('leaves')}
                          className={`min-h-[42px] px-3 py-2 rounded-2xl text-xs font-display font-bold border-2 transition-colors cursor-pointer ${
                            adminSubSection === 'leaves'
                              ? 'bg-[#2563EB] border-[#2563EB] text-white'
                              : 'bg-white border-[#BFDBFE] text-[#1D4ED8]'
                          }`}
                        >
                          อนุมัติวันลา / สถิติ ({pendingLeaveCount} รอ)
                        </button>
                        <button
                          type="button"
                          onClick={() => setAdminSubSection('clear_logs')}
                          className={`min-h-[42px] px-3 py-2 rounded-2xl text-xs font-display font-bold border-2 transition-colors cursor-pointer ${
                            adminSubSection === 'clear_logs'
                              ? 'bg-[#BE123C] border-[#BE123C] text-white'
                              : 'bg-white border-[#FECDD3] text-[#BE123C]'
                          }`}
                        >
                          เคลียร์เข้า–ออกงาน (กดพลาด)
                        </button>
                      </div>

                      {adminSubSection === 'leaves' && (
                        <AdminCaregiverLeaveSection
                          caregivers={caregivers}
                          caregiverLeaves={caregiverLeaves}
                          clock={clock}
                          settings={settings}
                          onAddLeave={onAddCaregiverLeave}
                          onUpdateLeave={onUpdateCaregiverLeave}
                          onDeleteLeave={onDeleteCaregiverLeave}
                        />
                      )}

                      {adminSubSection === 'clear_logs' && (
                        <>

                      {/* Section 0: Early Clock-In Unlock Control inside Caregiver Hub Admin */}
                      {(() => {
                        const earlyCandidates = summary.statuses.filter(
                          (st) =>
                            !st.activeLog &&
                            !st.hasCompletedToday &&
                            !st.activeLeaveToday &&
                            Boolean(st.authorizedShift) &&
                            !st.clockInAfterEnd &&
                            (st.clockInBeforeOpen || st.isEarlyUnlockedToday)
                        );
                        if (earlyCandidates.length === 0) return null;
                        return (
                          <div className="rounded-2xl bg-white border-2 border-[#C4B5FD] p-4 space-y-3">
                            <div>
                              <h3 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] flex items-center gap-1.5">
                                <Unlock className="w-4 h-4 text-[#7C3AED] shrink-0" />
                                <span>ปลดล็อคเข้างานก่อนเวลา (กรณีเข้าก่อนเวลามากๆ)</span>
                              </h3>
                              <p className="text-xs text-[#7C4D33]">
                                เปิดให้พี่เลี้ยงกดเข้างานก่อนเวลากะได้ทันที และนับครบ 8 ชม. จากเวลาที่กดเข้างานจริง
                              </p>
                            </div>
                            <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2.5">
                              {earlyCandidates.map((st) => {
                                const shiftDef = CAREGIVER_SHIFTS[st.authorizedShift!];
                                return (
                                  <div
                                    key={st.caregiver.id}
                                    className="rounded-2xl bg-[#F5F3FF]/70 border border-[#C4B5FD] p-3 flex flex-wrap items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-display font-bold text-sm text-[#4A2511]">
                                        {st.caregiver.emoji} {st.caregiver.nickname}{' '}
                                        <span className="text-xs font-normal text-[#7C4D33]">
                                          ({shiftDef.label})
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-[#6D28D9] tabular-nums">
                                        {st.isEarlyUnlockedToday
                                          ? 'ปลดล็อคแล้ววันนี้'
                                          : `ปกติเปิดเวลา ${st.clockInOpensAtLabel} น.`}
                                      </div>
                                    </div>
                                    {st.isEarlyUnlockedToday ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onToggleCaregiverEarlyUnlock(
                                            st.caregiver.id,
                                            clock.dateKey,
                                            false
                                          )
                                        }
                                        className="min-h-[34px] px-3 rounded-xl bg-white border border-[#C4B5FD] text-[#6D28D9] text-xs font-display font-semibold cursor-pointer"
                                      >
                                        ล็อคกลับ
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onToggleCaregiverEarlyUnlock(
                                            st.caregiver.id,
                                            clock.dateKey,
                                            true
                                          )
                                        }
                                        className="min-h-[34px] px-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-display font-bold cursor-pointer"
                                      >
                                        ปลดล็อคเข้างาน
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Section A: Currently On-Duty Caregivers (Cancel Accidental Clock-In) */}
                      <div className="rounded-2xl bg-white border-2 border-[#FECDD3] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511]">
                              กำลังเข้างานอยู่ตอนนี้ ({summary.onDutyList.length} คน)
                            </h3>
                            <p className="text-xs text-[#7C4D33]">
                              หากพี่เลี้ยงกดเข้างานผิดกะหรือไม่ได้ตั้งใจกด กดปุ่มยกเลิกด้านล่างเพื่อลบออกและคืนสถานะทันที
                            </p>
                          </div>
                        </div>

                        {summary.onDutyList.length === 0 ? (
                          <p className="text-xs text-[#7C4D33] bg-[#FFFBEB]/60 border border-[#FEF3C7] rounded-xl px-3.5 py-3">
                            ขณะนี้ไม่มีพี่เลี้ยงที่กำลังเข้างานค้างอยู่
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2.5">
                            {summary.onDutyList.map((st) => {
                              const activeLog = st.activeLog!;
                              const shiftDef = CAREGIVER_SHIFTS[activeLog.shiftCode];
                              const isConfirming = confirmDeleteLogId === activeLog.id;
                              return (
                                <div
                                  key={activeLog.id}
                                  className="rounded-2xl bg-[#F0FDFA] border border-[#5EEAD4] p-3.5 flex flex-col justify-between gap-2.5"
                                >
                                  <div className="space-y-1">
                                    <div className="font-display font-bold text-sm text-[#4A2511] flex items-center gap-1.5">
                                      <span>{st.caregiver.emoji}</span>
                                      <span>{st.caregiver.nickname}</span>
                                      <span className="text-xs font-normal text-[#0F766E]">
                                        ({shiftDef.label} · {shiftDef.timeRange})
                                      </span>
                                    </div>
                                    <div className="text-xs text-[#5C321A] tabular-nums">
                                      กดเข้างานเมื่อ {activeLog.clockInTime} น. ({activeLog.dateKey}) · ผ่านไป{' '}
                                      {formatDurationThai(st.elapsedMs)}
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#CCFBF1]">
                                    {isConfirming ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onDeleteCaregiverLog(activeLog.id);
                                            setConfirmDeleteLogId(null);
                                          }}
                                          className="min-h-[36px] px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-display font-bold cursor-pointer"
                                        >
                                          ยืนยันลบเข้างานนี้
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteLogId(null)}
                                          className="min-h-[36px] px-2.5 rounded-xl bg-white border border-[#FECDD3] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                                        >
                                          ไม่ลบ
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteLogId(activeLog.id)}
                                        className="min-h-[36px] px-3 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FDA4AF] text-[#BE123C] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>ยกเลิกเข้างาน (ลบออก)</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Section B: Quick Bulk Clear Controls */}
                      <div className="rounded-2xl bg-[#FFFBEB]/80 border border-[#FDE68A] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="font-display font-bold text-sm text-[#4A2511]">
                              เคลียร์ข้อมูลแบบรวดเร็ว
                            </h3>
                            <p className="text-[11px] text-[#7C4D33]">
                              เลือกเคลียร์เฉพาะสถานะที่กำลังเข้างาน เคลียร์ข้อมูลวันนี้ หรือล้างประวัติพี่เลี้ยงทั้งหมด
                            </p>
                          </div>
                        </div>

                        {confirmBulkClearMode ? (
                          <div className="rounded-xl bg-[#FFF1F2] border border-[#FDA4AF] p-3 flex flex-wrap items-center justify-between gap-2.5">
                            <span className="text-xs font-semibold text-[#881337]">
                              ยืนยันการ
                              {confirmBulkClearMode === 'on_duty'
                                ? `ล้างรายการที่กำลังเข้างานอยู่ทั้งหมด (${summary.onDutyList.length} รายการ)`
                                : confirmBulkClearMode === 'today'
                                ? `ล้างประวัติพี่เลี้ยงวันนี้ทั้งหมด (${todayCaregiverLogsCount} รายการ)`
                                : `ล้างประวัติพี่เลี้ยงทั้งหมด (${caregiverLogs.length} รายการ)`}
                              ใช่ไหมคะ?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onClearCaregiverLogs(confirmBulkClearMode);
                                  setConfirmBulkClearMode(null);
                                }}
                                className="min-h-[36px] px-3.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-display font-bold cursor-pointer"
                              >
                                ยืนยันลบเลย
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmBulkClearMode(null)}
                                className="min-h-[36px] px-3 rounded-xl bg-white border border-[#FECDD3] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={summary.onDutyList.length === 0}
                              onClick={() => setConfirmBulkClearMode('on_duty')}
                              className="min-h-[38px] px-3.5 rounded-xl bg-white hover:bg-[#FFE4E6] disabled:opacity-40 border border-[#FDA4AF] text-[#BE123C] text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>ล้างเฉพาะที่กำลังเข้างาน ({summary.onDutyList.length})</span>
                            </button>
                            <button
                              type="button"
                              disabled={todayCaregiverLogsCount === 0}
                              onClick={() => setConfirmBulkClearMode('today')}
                              className="min-h-[38px] px-3.5 rounded-xl bg-white hover:bg-[#FEF3C7] disabled:opacity-40 border border-[#FCD34D] text-[#92400E] text-xs font-display font-semibold cursor-pointer disabled:cursor-not-allowed"
                            >
                              ล้างข้อมูลวันนี้ ({todayCaregiverLogsCount})
                            </button>
                            <button
                              type="button"
                              disabled={caregiverLogs.length === 0}
                              onClick={() => setConfirmBulkClearMode('all')}
                              className="min-h-[38px] px-3.5 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] disabled:opacity-40 border border-[#FB7185] text-[#9F1239] text-xs font-display font-semibold cursor-pointer disabled:cursor-not-allowed"
                            >
                              ล้างประวัติทั้งหมด ({caregiverLogs.length})
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Section C: Delete Individual Caregiver Logs */}
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display font-bold text-sm text-[#4A2511]">
                            เลือกลบประวัติการลงเวลารายรายการ ({filteredClearLogs.length} รายการ)
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setClearCaregiverFilter('all')}
                              className={`min-h-[32px] px-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                                clearCaregiverFilter === 'all'
                                  ? 'bg-[#4A2511] text-white'
                                  : 'bg-[#FFFBEB] border border-[#FDE68A] text-[#7C4D33]'
                              }`}
                            >
                              ทุกคน ({caregiverLogs.length})
                            </button>
                            {caregivers.map((cg) => (
                              <button
                                key={cg.id}
                                type="button"
                                onClick={() => setClearCaregiverFilter(cg.id)}
                                className={`min-h-[32px] px-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                                  clearCaregiverFilter === cg.id
                                    ? 'bg-[#4A2511] text-white'
                                    : 'bg-[#FFFBEB] border border-[#FDE68A] text-[#7C4D33]'
                                }`}
                              >
                                {cg.emoji} {cg.nickname}
                              </button>
                            ))}
                          </div>
                        </div>

                        {filteredClearLogs.length === 0 ? (
                          <div className="rounded-2xl bg-[#FFFBEB]/60 border border-[#FEF3C7] p-5 text-center text-xs text-[#7C4D33]">
                            ไม่มีประวัติการลงเวลาพี่เลี้ยงในรายการที่เลือก
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {filteredClearLogs.slice(0, 60).map((log) => {
                              const cgObj = caregivers.find((c) => c.id === log.caregiverId);
                              const isConfirming = confirmDeleteLogId === log.id;
                              return (
                                <div
                                  key={log.id}
                                  className="rounded-2xl bg-white border border-[#FCE7F3] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-base shrink-0">
                                      {cgObj?.emoji || '💼'}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                        <span className="font-display font-bold text-[#4A2511]">
                                          {log.caregiverNickname}
                                        </span>
                                        <span className="text-[#B45309] font-semibold">
                                          {CAREGIVER_SHIFTS[log.shiftCode]?.label || `กะ ${log.shiftCode}`}
                                        </span>
                                        <span className="font-mono text-[11px] text-[#7C4D33]">
                                          {log.dateKey}
                                        </span>
                                        {log.status === 'on_duty' ? (
                                          <span className="px-1.5 py-0.5 rounded-md bg-[#F0FDFA] border border-[#5EEAD4] text-[#0F766E] text-[10px] font-bold">
                                            กำลังเข้างาน
                                          </span>
                                        ) : (
                                          <span className="px-1.5 py-0.5 rounded-md bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] text-[10px] font-semibold">
                                            ออกงานแล้ว
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-[#5C321A] tabular-nums">
                                        เข้า {log.clockInTime} น.{' '}
                                        {log.clockOutTime ? `→ ออก ${log.clockOutTime} น.` : '→ ยังไม่ออกงาน'}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="shrink-0">
                                    {isConfirming ? (
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onDeleteCaregiverLog(log.id);
                                            setConfirmDeleteLogId(null);
                                          }}
                                          className="min-h-[34px] px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-display font-bold cursor-pointer"
                                        >
                                          ยืนยันลบ
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteLogId(null)}
                                          className="min-h-[34px] px-2.5 rounded-xl bg-[#FDF2F8] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                                        >
                                          ยกเลิก
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteLogId(log.id)}
                                        className="min-h-[34px] px-3 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FECDD3] text-[#BE123C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>ลบ</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
              {/* ================= TAB: ACTION BUTTON PERMISSIONS (ALL CAREGIVERS) ================= */}
              {activeTab === 'action_perms' && (
                <CaregiverActionPermissionsTab
                  members={members}
                  caregivers={caregivers}
                  permissions={permissions}
                  customActions={customActions}
                  adminPin={settings.adminPin}
                  onUpdatePermission={onUpdatePermission}
                  onUpdateCustomAction={onUpdateCustomAction}
                  onDeleteCustomAction={onDeleteCustomAction}
                  onOpenAddCustomAction={() => setAddActionOpenInHub(true)}
                  activeOffHoursCount={activeOffHoursCount}
                  onOpenOffHours={onOpenOffHours}
                />
              )}
            </div>
          </>
        )}
      </div>

      {/* Add Custom Action Modal triggered from Caregiver Action Permissions Tab (already PIN-unlocked) */}
      <AddCustomActionModal
        open={addActionOpenInHub}
        members={members}
        caregivers={caregivers}
        adminPin={settings.adminPin}
        skipPinCheck
        onClose={() => setAddActionOpenInHub(false)}
        onCreateAction={onAddCustomAction}
      />

      {/* Lightbox Modal to inspect Caregiver Camera Photo */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#4A2511]/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="w-full max-w-sm bg-white border-2 border-[#F9A8D4] rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#FDF2F8] border-b border-[#FCE7F3]">
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-[#4A2511] truncate">
                  {previewPhoto.title}
                </p>
                <p className="text-[11px] text-[#7C4D33] font-mono">{previewPhoto.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                aria-label="ปิดภาพถ่าย"
                className="min-h-[36px] min-w-[36px] rounded-xl hover:bg-white text-[#7C4D33] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#FFFBEB]">
              <img
                src={previewPhoto.src}
                alt={previewPhoto.title}
                className="w-full h-auto rounded-2xl border border-[#FBCFE8]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
