import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Eye,
  HeartPulse,
  Link2,
  LogIn,
  LogOut,
  Save,
  Settings,
  ShoppingBag,
  Sun,
  Trash2,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import {
  deleteHealthLogV2,
  deleteMorningCheckInV2,
  deleteSupplyRequestV2,
  normalizeAllowedDays,
  saveSystemSettingsV2,
  subscribeV2StaffSummary,
  updateSupplyRequestStatusV2,
} from '../../services/lineRichMenuFirestoreService';
import {
  ActionDefinition,
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverLeaveUpdatePatch,
  CaregiverShiftCode,
  CaregiverShiftLog,
  CaregiverUrgentLeaveType,
  CaregiverUrgentPeriod,
  HealthLogV2Record,
  LinePageParam,
  Member,
  MorningCheckInV2Record,
  SupplyRequestV2Record,
  SupplyRequestV2Status,
  SystemSettingsV2,
  UserV2Record,
  WakeupAllowedMode,
} from '../../types/routine';
import {
  calculateNoticeDays,
  evaluateUrgentLeaveImpact,
  formatThaiShortDate,
  getLeaveTypeLabel,
  getUrgentPeriodLabel,
  URGENT_FROM_TIME_SHORTCUTS,
  URGENT_LEAVE_TYPE_OPTIONS,
  URGENT_PERIOD_OPTIONS,
  URGENT_REASON_SHORTCUTS,
} from '../../utils/caregiverLeaveEngine';
import {
  CAREGIVER_PRE_OPEN_MINUTES,
  CAREGIVER_SHIFT_DURATION_HOURS,
  CAREGIVER_SHIFTS,
  computeCaregiverUnlockClockOutMs,
  evaluateCaregiverStatuses,
  formatDurationThai,
  formatTimeFromMs,
  getEffectiveTimestampMs,
  SHIFT_CODES_ORDER,
} from '../../utils/caregiverSchedule';
import { LIVE_ONLINE_APP_URL } from '../../utils/quickLinks';
import { EffectiveClock } from '../../utils/scheduleEngine';
import { CameraCheckInView } from '../CameraCheckInView';
import { CaregiverAdvanceLeaveForm } from '../CaregiverAdvanceLeaveForm';
import {
  CaregiverAttendanceSubmissionMeta,
  CaregiverAttendanceSyncResult,
} from '../CaregiverShiftModal';

function normalizeStaffNickname(raw: string): string {
  return raw.trim().replace(/^พี่/, '').trim().toLowerCase();
}

export function resolveStaffCaregiver(
  user: UserV2Record,
  caregivers: Caregiver[]
): { caregiver: Caregiver; isMatchedInRoster: boolean } {
  const exact = caregivers.find(
    (c) => c.nickname.trim().toLowerCase() === user.nickname.trim().toLowerCase()
  );
  if (exact) return { caregiver: exact, isMatchedInRoster: true };

  const normUser = normalizeStaffNickname(user.nickname);
  const fuzzy = caregivers.find(
    (c) => normUser && normalizeStaffNickname(c.nickname) === normUser
  );
  if (fuzzy) return { caregiver: fuzzy, isMatchedInRoster: true };

  return {
    caregiver: {
      id: user.id,
      nickname: user.nickname,
      englishName: user.nickname,
      emoji: '🌿',
      pin: user.pin,
    },
    isMatchedInRoster: false,
  };
}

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

function buildCaregiverAdapterAction(
  type: 'clock_in' | 'clock_out',
  shiftCode?: CaregiverShiftCode
): ActionDefinition {
  const shiftLabel = shiftCode ? CAREGIVER_SHIFTS[shiftCode].label : 'เข้าเวร';
  const shiftRange = shiftCode ? CAREGIVER_SHIFTS[shiftCode].timeRange : '';
  const isOut = type === 'clock_out';
  return {
    id: `cg-${type}`,
    label: isOut ? `ออกงานพี่เลี้ยง (${shiftLabel})` : `เข้างานพี่เลี้ยง ${shiftLabel}`,
    shortLabel: isOut ? 'ออกงานพี่เลี้ยง' : `เข้างาน ${shiftLabel}`,
    emoji: isOut ? '👋' : '💼',
    description: shiftRange || 'ลงเวลาพี่เลี้ยงบ้านน้องหมี',
    timeWindowLabel: shiftRange || '8 ชั่วโมง',
    category: 'routine',
  };
}

// ---------------------------------------------------------------------------
// 4. Staff Page: Attendance Clock-In / Clock-Out (?page=attendance)
// ---------------------------------------------------------------------------

interface LineStaffAttendancePageProps {
  user: UserV2Record;
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  clock: EffectiveClock;
  settings: AppSettings;
  internetTimeOffsetMs: number;
  internetTimeSynced: boolean;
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
  onSuccessAutoReset: (title: string, subtitle?: string) => void;
}

export const LineStaffAttendancePage: React.FC<LineStaffAttendancePageProps> = ({
  user,
  caregivers,
  caregiverLogs,
  caregiverLeaves,
  clock,
  settings,
  internetTimeOffsetMs,
  internetTimeSynced,
  onClockIn,
  onClockOut,
  onSuccessAutoReset,
}) => {
  const { caregiver, isMatchedInRoster } = useMemo(
    () => resolveStaffCaregiver(user, caregivers),
    [user, caregivers]
  );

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

  const rosterStatus = useMemo(
    () =>
      isMatchedInRoster
        ? summary.statuses.find((s) => s.caregiver.id === caregiver.id) ?? null
        : null,
    [isMatchedInRoster, summary.statuses, caregiver.id]
  );

  // Fallback status for newly registered staff not in the 4-person fixed weekly roster
  const customActiveLog = useMemo(
    () =>
      !isMatchedInRoster
        ? caregiverLogs.find((l) => l.caregiverId === caregiver.id && l.status === 'on_duty') ??
          null
        : null,
    [isMatchedInRoster, caregiverLogs, caregiver.id]
  );
  const customCompletedToday = useMemo(
    () =>
      !isMatchedInRoster
        ? caregiverLogs.find(
            (l) =>
              l.caregiverId === caregiver.id &&
              l.status === 'completed' &&
              l.dateKey === clock.dateKey
          ) ?? null
        : null,
    [isMatchedInRoster, caregiverLogs, caregiver.id, clock.dateKey]
  );

  const effectiveNowMs = summary.effectiveNowMs;
  const activeLog = isMatchedInRoster ? rosterStatus?.activeLog ?? null : customActiveLog;
  const completedToday = isMatchedInRoster
    ? rosterStatus?.completedLogsToday[0] ?? null
    : customCompletedToday;

  const customElapsedMs = activeLog ? Math.max(0, effectiveNowMs - activeLog.clockInMs) : 0;
  const customRemainingMs = activeLog
    ? Math.max(0, activeLog.unlockClockOutMs - effectiveNowMs)
    : 0;
  const customCanClockOut = activeLog ? effectiveNowMs >= activeLog.unlockClockOutMs : false;

  const [selectedShift, setSelectedShift] = useState<CaregiverShiftCode>('B');
  const [cameraMode, setCameraMode] = useState<{
    type: 'clock_in' | 'clock_out';
    shiftCode: CaregiverShiftCode;
    isSwapShift?: boolean;
    logId?: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const attendanceEnabled = settings.caregiverAttendanceEnabled !== false;
  const requireCamera = Boolean(settings.caregiverRequireCamera);

  const handleDirectClockIn = async (
    shiftCode: CaregiverShiftCode,
    isSwapShift: boolean,
    meta: CaregiverAttendanceSubmissionMeta
  ) => {
    if (isSubmitting) return;
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const syncRes = await onClockIn(caregiver, shiftCode, isSwapShift, meta);
      if (syncRes && syncRes.sheetMessage && !syncRes.sheetAttempted && !syncRes.sheetOk) {
        // Notice: failResult returns sheetAttempted: false with error message in sheetMessage
        if (
          syncRes.sheetMessage.includes('ไม่สามารถ') ||
          syncRes.sheetMessage.includes('ยังไม่ถึง') ||
          syncRes.sheetMessage.includes('หมดเวลา') ||
          syncRes.sheetMessage.includes('วันหยุด') ||
          syncRes.sheetMessage.includes('ครบ') ||
          syncRes.sheetMessage.includes('ไม่พบ')
        ) {
          setErrorMsg(syncRes.sheetMessage);
          return;
        }
      }
      const unlockText = formatTimeFromMs(
        computeCaregiverUnlockClockOutMs(
          getEffectiveTimestampMs(clock),
          clock.dateKey,
          shiftCode,
          Boolean(rosterStatus?.isEarlyUnlockedToday)
        )
      );
      setCameraMode(null);
      onSuccessAutoReset(
        `${caregiver.nickname} บันทึกเข้างาน (${CAREGIVER_SHIFTS[shiftCode].label}) สำเร็จ!`,
        `เข้างานเวลา ${clock.timeString} น. · ออกงานครบ 8 ชม. เวลา ${unlockText} น.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDirectClockOut = async (
    logId: string,
    meta: CaregiverAttendanceSubmissionMeta
  ) => {
    if (isSubmitting) return;
    setErrorMsg('');
    setIsSubmitting(true);
    try {
      const syncRes = await onClockOut(logId, meta);
      if (syncRes && !syncRes.sheetAttempted && syncRes.sheetMessage) {
        if (
          syncRes.sheetMessage.includes('ยังไม่ครบ') ||
          syncRes.sheetMessage.includes('ไม่พบ') ||
          syncRes.sheetMessage.includes('ไปแล้ว')
        ) {
          setErrorMsg(syncRes.sheetMessage);
          return;
        }
      }
      setCameraMode(null);
      onSuccessAutoReset(
        `${caregiver.nickname} บันทึกออกงานสำเร็จ!`,
        `ออกงานเวลา ${clock.timeString} น. · ขอบคุณที่ดูแลน้องๆ วันนี้นะคะ`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cameraMode) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setCameraMode(null)}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs font-display font-semibold text-[#7C4D33] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>ย้อนกลับ</span>
        </button>

        <CameraCheckInView
          member={buildCaregiverAdapterMember(caregiver)}
          action={buildCaregiverAdapterAction(cameraMode.type, cameraMode.shiftCode)}
          watermarkText={settings.cameraWatermarkText}
          frameStyle={settings.cameraFrameStyle}
          internetTimeOffsetMs={internetTimeOffsetMs}
          internetTimeSynced={internetTimeSynced}
          lineNotifyEnabled={settings.caregiverLineNotifyEnabled}
          isSubmitting={isSubmitting}
          customBadgeSubtitle={
            cameraMode.type === 'clock_in'
              ? `เข้างาน ${CAREGIVER_SHIFTS[cameraMode.shiftCode].label}`
              : 'บันทึกออกงาน'
          }
          customAvatarEmoji={caregiver.emoji}
          confirmButtonLabel={
            cameraMode.type === 'clock_in' ? 'ยืนยันถ่ายภาพเข้างาน' : 'ยืนยันถ่ายภาพออกงาน'
          }
          clockOutAfterHours={
            cameraMode.type === 'clock_in' ? CAREGIVER_SHIFT_DURATION_HOURS : undefined
          }
          onConfirmPhoto={(photoDataUrl, internetTimeText) => {
            if (cameraMode.type === 'clock_in') {
              void handleDirectClockIn(
                cameraMode.shiftCode,
                Boolean(cameraMode.isSwapShift),
                {
                  method: 'camera',
                  photoDataUrl,
                  internetTimeText,
                  targetDateKey: clock.dateKey,
                }
              );
            } else if (cameraMode.logId) {
              void handleDirectClockOut(cameraMode.logId, {
                method: 'camera',
                photoDataUrl,
                internetTimeText,
              });
            }
          }}
          onSwitchToPin={
            !requireCamera
              ? () => setCameraMode(null)
              : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Live Shift Header */}
      <div className="rounded-3xl bg-[#FFFDF9] border-2 border-[#FDE68A] p-4 @tablet:p-5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs text-[#7C4D33]">
            {clock.dayName} {clock.thaiDateDisplay}
          </div>
          <div className="font-mono font-bold text-2xl text-[#4A2511] tabular-nums">
            {clock.timeString} น.
          </div>
        </div>
        <div className="text-right text-xs text-[#7C4D33]">
          <div className="font-display font-bold text-[#4A2511]">
            {caregiver.emoji} {caregiver.nickname}
          </div>
          <div>
            {isMatchedInRoster
              ? rosterStatus?.authorizedShift
                ? `${CAREGIVER_SHIFTS[rosterStatus.authorizedShift].label} (${CAREGIVER_SHIFTS[rosterStatus.authorizedShift].timeRange})`
                : 'วันหยุดประจำสัปดาห์'
              : 'พนักงานลงทะเบียน LINE'}
          </div>
        </div>
      </div>

      {!attendanceEnabled && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] p-4 text-sm text-[#92400E]">
          ขณะนี้ผู้ดูแลตั้งค่าโหมดขึ้นเวรอัตโนมัติ (ปิดการกดเข้า-ออกงานรายวัน)
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FFF1F2] border-2 border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#BE123C] flex items-center gap-2"
        >
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Case 1: Currently On Duty */}
      {attendanceEnabled && activeLog ? (
        <div className="rounded-3xl bg-[#EEF7F2] border-2 border-[#6EE7B7] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-display font-bold text-base text-[#065F46]">
                กำลังปฏิบัติงาน ({CAREGIVER_SHIFTS[activeLog.shiftCode].label})
              </p>
              <p className="text-xs text-[#047857] tabular-nums">
                เข้างานเวลา {activeLog.clockInTime} น. · ทำงานแล้ว{' '}
                {formatDurationThai(isMatchedInRoster ? rosterStatus?.elapsedMs ?? 0 : customElapsedMs)}
              </p>
            </div>
            <span className="font-mono font-bold text-lg text-[#059669] tabular-nums">
              {isMatchedInRoster
                ? `${rosterStatus?.progressPercent ?? 0}%`
                : `${Math.min(100, Math.round((customElapsedMs / (8 * 3600000)) * 100))}%`}
            </span>
          </div>

          <div className="h-3 rounded-full bg-white overflow-hidden border border-[#A7F3D0]">
            <div
              className="h-full bg-[#059669] transition-all duration-500"
              style={{
                width: `${
                  isMatchedInRoster
                    ? rosterStatus?.progressPercent ?? 0
                    : Math.min(100, Math.round((customElapsedMs / (8 * 3600000)) * 100))
                }%`,
              }}
            />
          </div>

          {(isMatchedInRoster ? rosterStatus?.canClockOut : customCanClockOut) ? (
            <div className={`grid grid-cols-1 ${requireCamera ? '' : '@tablet:grid-cols-2'} gap-2.5`}>
              {!requireCamera && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleDirectClockOut(activeLog.id, { method: 'pin' })}
                  className="min-h-[56px] px-4 py-3 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <LogOut className="w-5 h-5 shrink-0" />
                  <span>{isSubmitting ? 'กำลังบันทึก...' : 'กดออกงานเลย'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  setCameraMode({
                    type: 'clock_out',
                    shiftCode: activeLog.shiftCode,
                    logId: activeLog.id,
                  })
                }
                className="min-h-[56px] px-4 py-3 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Camera className="w-5 h-5 shrink-0" />
                <span>ถ่ายภาพออกงาน</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-[#A7F3D0] p-4 text-center text-xs @tablet:text-sm font-semibold text-[#065F46] tabular-nums">
              ยังไม่ครบ 8 ชั่วโมง · ปุ่มออกงานจะเปิดเวลา{' '}
              <strong>
                {formatTimeFromMs(activeLog.unlockClockOutMs)} น.
              </strong>{' '}
              (อีก {formatDurationThai(isMatchedInRoster ? rosterStatus?.remainingMs ?? 0 : customRemainingMs)})
            </div>
          )}
        </div>
      ) : attendanceEnabled && completedToday ? (
        /* Case 2: Completed Today */
        <div className="rounded-3xl bg-[#ECFDF5] border-2 border-[#34D399] p-6 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-[#059669] mx-auto" />
          <h3 className="font-display font-bold text-lg text-[#065F46]">
            ลงเวลาเข้า–ออกงานวันนี้ครบแล้ว
          </h3>
          <p className="text-sm text-[#047857] tabular-nums">
            {CAREGIVER_SHIFTS[completedToday.shiftCode].label} · เข้า {completedToday.clockInTime} –
            ออก {completedToday.clockOutTime} น. (
            {formatDurationThai((completedToday.workedMinutes ?? 480) * 60000)})
          </p>
        </div>
      ) : attendanceEnabled && isMatchedInRoster && rosterStatus?.activeLeaveToday ? (
        /* Case 3: Approved Leave Today */
        <div className="rounded-3xl bg-[#EFF6FF] border-2 border-[#93C5FD] p-6 text-center space-y-2">
          <h3 className="font-display font-bold text-lg text-[#1D4ED8]">
            วันนี้ได้รับอนุมัติลางานแล้ว
          </h3>
          <p className="text-sm text-[#1E40AF]">
            ประเภท: {getLeaveTypeLabel(rosterStatus.activeLeaveToday.leaveType)} · งดลงเวลาเข้างานวันนี้ค่ะ
          </p>
        </div>
      ) : attendanceEnabled && isMatchedInRoster && rosterStatus ? (
        /* Case 4: Roster Caregiver Ready / Waiting to Clock In */
        !rosterStatus.authorizedShift ? (
          <div className="rounded-3xl bg-[#F8FAFC] border-2 border-[#CBD5E1] p-6 text-center space-y-2">
            <h3 className="font-display font-bold text-lg text-[#475569]">
              วันนี้เป็นวันหยุดประจำสัปดาห์ตามตารางงาน
            </h3>
            <p className="text-sm text-[#64748B]">
              หากมีการสลับกะหรือเข้าแทนเวร สามารถให้ผู้ดูแลบันทึกในระบบได้ค่ะ
            </p>
          </div>
        ) : rosterStatus.clockInBeforeOpen ? (
          <div className="rounded-3xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-5 text-center space-y-2">
            <Clock className="w-9 h-9 text-[#D97706] mx-auto" />
            <h3 className="font-display font-bold text-base text-[#92400E]">
              ยังไม่ถึงเวลาเปิดกดเข้า{CAREGIVER_SHIFTS[rosterStatus.authorizedShift].label}
            </h3>
            <p className="text-sm text-[#78350F] tabular-nums">
              เปิดให้กดเข้างานเวลา <strong>{rosterStatus.clockInOpensAtLabel} น.</strong> (ก่อนเข้ากะ{' '}
              {CAREGIVER_PRE_OPEN_MINUTES} นาที)
            </p>
          </div>
        ) : rosterStatus.clockInAfterEnd ? (
          <div className="rounded-3xl bg-[#FFF1F2] border-2 border-[#FDA4AF] p-5 text-center space-y-2">
            <h3 className="font-display font-bold text-base text-[#BE123C]">
              หมดเวลาลงเวลาเข้า{CAREGIVER_SHIFTS[rosterStatus.authorizedShift].label} ของวันนี้แล้ว
            </h3>
            <p className="text-xs text-[#9F1239] tabular-nums">
              เวลาประจำกะ: {CAREGIVER_SHIFTS[rosterStatus.authorizedShift].timeRange}
            </p>
          </div>
        ) : (
          <div className="rounded-3xl bg-white border-2 border-[#FDE68A] p-5 space-y-4">
            {rosterStatus.isEarlyUnlockedToday && (
              <div className="rounded-xl bg-[#F5F3FF] border border-[#C4B5FD] px-3 py-2 text-xs font-semibold text-[#6D28D9] flex items-center justify-center gap-1.5">
                <Unlock className="w-4 h-4 shrink-0" />
                <span>ปลดล็อคเข้างานก่อนเวลาแล้ว (นับทำงานครบ 8 ชม.)</span>
              </div>
            )}
            <div className="text-center space-y-1">
              <div className="font-display font-bold text-base text-[#4A2511]">
                พร้อมกดเข้างาน: {CAREGIVER_SHIFTS[rosterStatus.authorizedShift].label}
              </div>
              <p className="text-xs text-[#7C4D33]">
                {rosterStatus.replacementShift && rosterStatus.replacingNickname
                  ? `เข้าแทนกะของ ${rosterStatus.replacingNickname}`
                  : CAREGIVER_SHIFTS[rosterStatus.authorizedShift].timeRange}
              </p>
            </div>
            <div className={`grid grid-cols-1 ${requireCamera ? '' : '@tablet:grid-cols-2'} gap-2.5`}>
              {!requireCamera && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    void handleDirectClockIn(
                      rosterStatus.authorizedShift!,
                      Boolean(rosterStatus.replacementShift && !rosterStatus.scheduledShift),
                      { method: 'pin', targetDateKey: clock.dateKey }
                    )
                  }
                  className="min-h-[58px] px-5 py-3 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  <LogIn className="w-5 h-5 shrink-0" />
                  <span>{isSubmitting ? 'กำลังบันทึก...' : 'กดเข้างานเลย'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  setCameraMode({
                    type: 'clock_in',
                    shiftCode: rosterStatus.authorizedShift!,
                    isSwapShift: Boolean(
                      rosterStatus.replacementShift && !rosterStatus.scheduledShift
                    ),
                  })
                }
                className="min-h-[58px] px-5 py-3 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Camera className="w-5 h-5 shrink-0" />
                <span>ถ่ายภาพเข้างาน</span>
              </button>
            </div>
          </div>
        )
      ) : attendanceEnabled ? (
        /* Case 5: Newly registered staff (not in fixed 4-person roster) — Select Shift & Clock In */
        <div className="rounded-3xl bg-white border-2 border-[#FDE68A] p-5 space-y-4">
          <div className="space-y-2">
            <p className="font-display font-bold text-sm text-[#4A2511]">
              เลือกกะทำงานของคุณวันนี้
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {SHIFT_CODES_ORDER.map((code) => {
                const def = CAREGIVER_SHIFTS[code];
                const active = selectedShift === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedShift(code)}
                    className={`min-h-[56px] p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                        : 'bg-[#FFFDF9] border-[#FDE68A] text-[#4A2511]'
                    }`}
                  >
                    <div className="font-display font-bold text-sm">{def.label}</div>
                    <div className="text-xs text-[#7C4D33] tabular-nums">{def.timeRange}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`grid grid-cols-1 ${requireCamera ? '' : '@tablet:grid-cols-2'} gap-2.5`}>
            {!requireCamera && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  void handleDirectClockIn(selectedShift, false, {
                    method: 'pin',
                    targetDateKey: clock.dateKey,
                  })
                }
                className="min-h-[56px] px-5 py-3 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <LogIn className="w-5 h-5 shrink-0" />
                <span>{isSubmitting ? 'กำลังบันทึก...' : 'กดเข้างานเลย'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() =>
                setCameraMode({
                  type: 'clock_in',
                  shiftCode: selectedShift,
                })
              }
              className="min-h-[56px] px-5 py-3 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <Camera className="w-5 h-5 shrink-0" />
              <span>ถ่ายภาพเข้างาน</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 5. Staff Page: Leave Requests (?page=leave)
// ---------------------------------------------------------------------------

interface LineStaffLeavePageProps {
  user: UserV2Record;
  caregivers: Caregiver[];
  caregiverLeaves: CaregiverLeaveRequest[];
  clock: EffectiveClock;
  settings: AppSettings;
  onAddCaregiverLeave: (leave: CaregiverLeaveRequest) => void;
  onUpdateCaregiverLeave: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
  onDeleteCaregiverLeave: (leaveId: string) => void;
  onSuccessAutoReset: (title: string, subtitle?: string) => void;
}

export const LineStaffLeavePage: React.FC<LineStaffLeavePageProps> = ({
  user,
  caregivers,
  caregiverLeaves,
  clock,
  settings,
  onAddCaregiverLeave,
  onUpdateCaregiverLeave,
  onDeleteCaregiverLeave,
  onSuccessAutoReset,
}) => {
  const { caregiver, isMatchedInRoster } = useMemo(
    () => resolveStaffCaregiver(user, caregivers),
    [user, caregivers]
  );

  const effectiveCaregivers = useMemo(
    () => (isMatchedInRoster ? caregivers : [...caregivers, caregiver]),
    [isMatchedInRoster, caregivers, caregiver]
  );

  const [leaveTab, setLeaveTab] = useState<'advance' | 'urgent'>('advance');

  // Urgent Leave State
  const [urgentType, setUrgentType] = useState<CaregiverUrgentLeaveType>('sudden');
  const [urgentDate, setUrgentDate] = useState(clock.dateKey);
  const [urgentPeriod, setUrgentPeriod] = useState<CaregiverUrgentPeriod>('full_day');
  const [urgentFromTime, setUrgentFromTime] = useState('13:00');
  const [replacementId, setReplacementId] = useState('manager_assign');
  const [urgentReason, setUrgentReason] = useState('');

  const urgentImpact = useMemo(
    () =>
      evaluateUrgentLeaveImpact(
        caregiver.id,
        urgentDate,
        effectiveCaregivers,
        settings
      ),
    [caregiver.id, urgentDate, effectiveCaregivers, settings]
  );

  const handleSubmitUrgent = (e: React.FormEvent) => {
    e.preventDefault();
    const nowIso = new Date().toISOString();
    const isSwap = urgentType === 'swap_shift';
    const quotaDays = isSwap ? 0 : urgentPeriod === 'half_morning' ? 0.5 : 1;
    const replacementCg = effectiveCaregivers.find((c) => c.id === replacementId);
    const replacementName =
      replacementId === 'manager_assign'
        ? 'ให้ผู้จัดการจัดคนแทน'
        : replacementCg?.nickname || undefined;

    const newLeave: CaregiverLeaveRequest = {
      id: `lv-urg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      formKind: 'urgent',
      caregiverId: caregiver.id,
      caregiverNickname: caregiver.nickname,
      leaveType: urgentType,
      dates: [urgentDate],
      startDate: urgentDate,
      endDate: urgentDate,
      quotaDays,
      year: Number(urgentDate.slice(0, 4)) || clock.dateObj.getFullYear(),
      noticeDays: calculateNoticeDays(clock.dateKey, urgentDate),
      status: 'pending',
      reason: urgentReason.trim() || undefined,
      urgentPeriod,
      urgentFromTime: urgentPeriod === 'from_time' ? urgentFromTime : undefined,
      replacementCaregiverId: replacementId,
      replacementCaregiverName: replacementName,
      affectedShiftCode: urgentImpact.affectedShiftCode,
      affectsNightWatch: urgentImpact.affectsNightWatch,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    onAddCaregiverLeave(newLeave);
    onSuccessAutoReset(
      `ส่งแจ้งลางานด่วนของ ${caregiver.nickname} สำเร็จ!`,
      `${formatThaiShortDate(urgentDate)} · ${getLeaveTypeLabel(urgentType)} (${getUrgentPeriodLabel(urgentPeriod, urgentFromTime)})`
    );
  };

  return (
    <div className="space-y-4">
      {/* Mode Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#FFFDF9] border border-[#FDE68A]">
        <button
          type="button"
          onClick={() => setLeaveTab('advance')}
          className={`min-h-[44px] px-3 py-2 rounded-xl font-display font-bold text-xs @tablet:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            leaveTab === 'advance'
              ? 'bg-[#059669] text-white shadow-xs'
              : 'text-[#7C4D33] hover:bg-[#FFFBEB]'
          }`}
        >
          <CalendarDays className="w-4 h-4 shrink-0" />
          <span>ลาล่วงหน้า (30 วัน)</span>
        </button>
        <button
          type="button"
          onClick={() => setLeaveTab('urgent')}
          className={`min-h-[44px] px-3 py-2 rounded-xl font-display font-bold text-xs @tablet:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            leaveTab === 'urgent'
              ? 'bg-[#DB2777] text-white shadow-xs'
              : 'text-[#7C4D33] hover:bg-[#FDF2F8]'
          }`}
        >
          <Zap className="w-4 h-4 shrink-0" />
          <span>แจ้งลางานด่วน</span>
        </button>
      </div>

      {leaveTab === 'advance' ? (
        <CaregiverAdvanceLeaveForm
          caregivers={effectiveCaregivers}
          caregiverLeaves={caregiverLeaves}
          clock={clock}
          lockedCaregiverId={caregiver.id}
          blockedDates={settings.caregiverBlockedLeaveDates}
          blockedDatesNote={settings.caregiverBlockedLeaveNote}
          onSubmitLeave={(lv) => {
            onAddCaregiverLeave(lv);
            onSuccessAutoReset(
              `ส่งใบลาล่วงหน้าของ ${caregiver.nickname} สำเร็จ!`,
              `จำนวน ${lv.quotaDays} วัน · ${getLeaveTypeLabel(lv.leaveType)}`
            );
          }}
          onUpdateLeave={(id, patch) => {
            onUpdateCaregiverLeave(id, patch);
            onSuccessAutoReset(
              `บันทึกการแก้ไขใบลาของ ${caregiver.nickname} สำเร็จ!`,
              patch.dates ? `จำนวน ${patch.dates.length} วัน` : undefined
            );
          }}
          onDeleteLeave={onDeleteCaregiverLeave}
        />
      ) : (
        <form
          onSubmit={handleSubmitUrgent}
          className="rounded-3xl bg-white border-2 border-[#FBCFE8] p-4 @tablet:p-5 space-y-4"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="urgent-leave-date"
              className="block font-display font-bold text-sm text-[#4A2511]"
            >
              วันที่ต้องการลาด่วน
            </label>
            <input
              id="urgent-leave-date"
              type="date"
              value={urgentDate}
              min={clock.dateKey}
              onChange={(e) => setUrgentDate(e.target.value)}
              className="w-full min-h-[48px] px-4 py-2 rounded-2xl bg-[#FFFDF9] border-2 border-[#FBCFE8] text-sm text-[#4A2511] tabular-nums"
            />
            <p className="text-xs text-[#7C4D33]">
              กะวันนี้: <strong>{urgentImpact.affectedShiftLabel}</strong>
              {urgentImpact.affectsNightWatch && ' · มีเวรไนท์วอชคืนนี้'}
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="font-display font-bold text-sm text-[#4A2511]">ประเภทการลา</p>
            <div className="grid grid-cols-2 gap-2">
              {URGENT_LEAVE_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setUrgentType(opt.id)}
                  className={`min-h-[46px] px-3 py-2 rounded-2xl border-2 font-display font-semibold text-xs @tablet:text-sm flex items-center gap-2 cursor-pointer ${
                    urgentType === opt.id
                      ? 'bg-[#FDF2F8] border-[#DB2777] text-[#9D174D]'
                      : 'bg-white border-[#FCE7F3] text-[#4A2511]'
                  }`}
                >
                  <span>{opt.emoji}</span>
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-display font-bold text-sm text-[#4A2511]">ช่วงเวลา</p>
            <div className="grid grid-cols-3 gap-2">
              {URGENT_PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setUrgentPeriod(opt.id)}
                  className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-display font-semibold cursor-pointer ${
                    urgentPeriod === opt.id
                      ? 'bg-[#DB2777] border-[#DB2777] text-white'
                      : 'bg-[#FFFDF9] border-[#FBCFE8] text-[#4A2511]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {urgentPeriod === 'from_time' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {URGENT_FROM_TIME_SHORTCUTS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setUrgentFromTime(t)}
                    className={`min-h-[36px] px-3 rounded-xl border text-xs font-mono cursor-pointer ${
                      urgentFromTime === t
                        ? 'bg-[#FCE7F3] border-[#DB2777] text-[#9D174D] font-bold'
                        : 'bg-white border-[#FBCFE8] text-[#7C4D33]'
                    }`}
                  >
                    {t} น.
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="urgent-replacement"
              className="block font-display font-bold text-sm text-[#4A2511]"
            >
              ผู้เข้าเวรแทน (ถ้ามี)
            </label>
            <select
              id="urgent-replacement"
              value={replacementId}
              onChange={(e) => setReplacementId(e.target.value)}
              className="w-full min-h-[48px] px-3.5 py-2 rounded-2xl bg-[#FFFDF9] border-2 border-[#FBCFE8] text-sm text-[#4A2511]"
            >
              <option value="manager_assign">ให้ผู้จัดการจัดคนแทน</option>
              {urgentImpact.coworkerOptions.map((c) => (
                <option key={c.caregiver.id} value={c.caregiver.id}>
                  {c.caregiver.nickname} ({c.shiftLabel})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="urgent-reason"
              className="block font-display font-bold text-sm text-[#4A2511]"
            >
              เหตุผลการลา (ถ้ามี)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {URGENT_REASON_SHORTCUTS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setUrgentReason(r)}
                  className="min-h-[34px] px-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#7C4D33] cursor-pointer hover:bg-[#FEF3C7]"
                >
                  {r}
                </button>
              ))}
            </div>
            <input
              id="urgent-reason"
              type="text"
              value={urgentReason}
              onChange={(e) => setUrgentReason(e.target.value)}
              maxLength={200}
              placeholder="ระบุสาเหตุเพิ่มเติม..."
              className="w-full min-h-[46px] px-4 py-2 rounded-2xl bg-[#FFFDF9] border-2 border-[#FBCFE8] text-sm text-[#4A2511]"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            <Zap className="w-5 h-5 shrink-0" />
            <span>ส่งแจ้งลางานด่วนทันที</span>
          </button>
        </form>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 6. Staff Page: Settings & Kids Summary (?page=settings)
// ---------------------------------------------------------------------------

interface LineSettingsPageProps {
  user: UserV2Record;
  clock: EffectiveClock;
  systemSettings: SystemSettingsV2;
  onSuccessAutoReset: (title: string, subtitle?: string) => void;
}

const DAY_PILL_OPTIONS: { dayOfWeek: number; shortLabel: string; fullLabel: string }[] = [
  { dayOfWeek: 0, shortLabel: 'อา.', fullLabel: 'วันอาทิตย์' },
  { dayOfWeek: 1, shortLabel: 'จ.', fullLabel: 'วันจันทร์' },
  { dayOfWeek: 2, shortLabel: 'อ.', fullLabel: 'วันอังคาร' },
  { dayOfWeek: 3, shortLabel: 'พ.', fullLabel: 'วันพุธ' },
  { dayOfWeek: 4, shortLabel: 'พฤ.', fullLabel: 'วันพฤหัสบดี' },
  { dayOfWeek: 5, shortLabel: 'ศ.', fullLabel: 'วันศุกร์' },
  { dayOfWeek: 6, shortLabel: 'ส.', fullLabel: 'วันเสาร์' },
];

const LINE_RICH_MENU_LINKS: { page: LinePageParam; label: string; group: string }[] = [
  { page: 'register', label: 'ลงทะเบียนผู้ใช้ใหม่', group: 'ทุกคน' },
  { page: 'wakeup', label: 'เช็กอินตื่นเช้า', group: 'น้อง (Kid)' },
  { page: 'shopping', label: 'เบิกรายการซื้อของใช้', group: 'น้อง (Kid)' },
  { page: 'health', label: 'อัปเดตสุขภาพประจำเดือน', group: 'น้อง (Kid)' },
  { page: 'attendance', label: 'ลงเวลาเข้า-ออกงาน', group: 'พี่เลี้ยง (Staff)' },
  { page: 'leave', label: 'แจ้งลางาน', group: 'พี่เลี้ยง (Staff)' },
  { page: 'settings', label: 'ตั้งค่า & สรุปข้อมูลน้อง', group: 'พี่เลี้ยง (Staff)' },
];

const SUPPLY_STATUS_META: Record<
  SupplyRequestV2Status,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'รอดำเนินการ',
    badgeClass: 'bg-[#FFF7ED] border-[#FDBA74] text-[#C2410C]',
  },
  approved: {
    label: 'อนุมัติแล้ว',
    badgeClass: 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]',
  },
  purchased: {
    label: 'ซื้อแล้ว',
    badgeClass: 'bg-[#ECFDF5] border-[#6EE7B7] text-[#047857]',
  },
};

export const LineSettingsPage: React.FC<LineSettingsPageProps> = ({
  user,
  clock,
  systemSettings,
  onSuccessAutoReset,
}) => {
  const [activeTab, setActiveTab] = useState<'controls' | 'summary'>('controls');

  // Part 1: Kid button settings draft
  const [draftMode, setDraftMode] = useState<WakeupAllowedMode>(
    systemSettings.wakeupAllowedMode
  );
  const [draftDays, setDraftDays] = useState<number[]>(systemSettings.wakeupAllowedDays);
  const [wakeupEnabled, setWakeupEnabled] = useState(systemSettings.wakeupEnabled);
  const [shoppingEnabled, setShoppingEnabled] = useState(systemSettings.shoppingEnabled);
  const [healthEnabled, setHealthEnabled] = useState(systemSettings.healthEnabled);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [linksOpen, setLinksOpen] = useState(false);
  const [copiedPage, setCopiedPage] = useState<string | null>(null);

  useEffect(() => {
    setDraftMode(systemSettings.wakeupAllowedMode);
    setDraftDays(systemSettings.wakeupAllowedDays);
    setWakeupEnabled(systemSettings.wakeupEnabled);
    setShoppingEnabled(systemSettings.shoppingEnabled);
    setHealthEnabled(systemSettings.healthEnabled);
  }, [systemSettings]);

  // Part 2: Summary real-time collections
  const [summarySubTab, setSummarySubTab] = useState<'wakeup' | 'shopping' | 'health'>(
    'wakeup'
  );
  const [checkins, setCheckins] = useState<MorningCheckInV2Record[]>([]);
  const [supplies, setSupplies] = useState<SupplyRequestV2Record[]>([]);
  const [healthLogs, setHealthLogs] = useState<HealthLogV2Record[]>([]);
  const [filterDate, setFilterDate] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeV2StaffSummary({
      onCheckins: setCheckins,
      onSupplies: setSupplies,
      onHealth: setHealthLogs,
    });
    return () => unsub();
  }, []);

  const handleSelectMode = (mode: WakeupAllowedMode) => {
    setDraftMode(mode);
    setDraftDays(normalizeAllowedDays(mode, mode === 'custom_days' ? draftDays : undefined));
  };

  const handleToggleDay = (dayOfWeek: number) => {
    setDraftMode('custom_days');
    setDraftDays((prev) => {
      const has = prev.includes(dayOfWeek);
      const next = has ? prev.filter((d) => d !== dayOfWeek) : [...prev, dayOfWeek];
      return next.sort((a, b) => a - b);
    });
  };

  const handleSaveControls = async () => {
    if (isSavingSettings) return;
    setSettingsError('');
    setIsSavingSettings(true);
    try {
      const normalizedDays = normalizeAllowedDays(draftMode, draftDays);
      const ok = await saveSystemSettingsV2(
        {
          id: 'kid_controls',
          wakeupAllowedMode: draftMode,
          wakeupAllowedDays: normalizedDays,
          wakeupEnabled,
          shoppingEnabled,
          healthEnabled,
        },
        user.nickname
      );
      if (!ok) {
        setSettingsError('ไม่สามารถบันทึกการตั้งค่าลงฐานข้อมูลได้ กรุณาลองใหม่อีกครั้ง');
        return;
      }
      onSuccessAutoReset(
        'บันทึกการตั้งค่าปุ่มคำสั่งเด็กสำเร็จ!',
        `ตั้งค่าโดย ${user.nickname} · ซิงก์ทุกเครื่องทันที`
      );
    } finally {
      setIsSavingSettings(false);
    }
  };

  const baseAppUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      const origin = window.location.origin;
      if (!origin.includes('localhost')) return origin;
    }
    return LIVE_ONLINE_APP_URL;
  }, []);

  const handleCopyRichLink = async (page: LinePageParam) => {
    const url = `${baseAppUrl}/?page=${page}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPage(page);
      window.setTimeout(() => setCopiedPage((p) => (p === page ? null : p)), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const filteredCheckins = useMemo(
    () => (filterDate ? checkins.filter((c) => c.dateKey === filterDate) : checkins),
    [checkins, filterDate]
  );

  const filteredHealthLogs = useMemo(
    () => (filterMonth ? healthLogs.filter((h) => h.monthKey === filterMonth) : healthLogs),
    [healthLogs, filterMonth]
  );

  return (
    <div className="space-y-4">
      {/* Main 2-Part Switcher */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#FFFDF9] border border-[#FDE68A]">
        <button
          type="button"
          onClick={() => setActiveTab('controls')}
          className={`min-h-[46px] px-3 py-2 rounded-xl font-display font-bold text-xs @tablet:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'controls'
              ? 'bg-[#059669] text-white shadow-xs'
              : 'text-[#7C4D33] hover:bg-[#FFFBEB]'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>ตั้งค่าปุ่มคำสั่งเด็ก</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('summary')}
          className={`min-h-[46px] px-3 py-2 rounded-xl font-display font-bold text-xs @tablet:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            activeTab === 'summary'
              ? 'bg-[#DB2777] text-white shadow-xs'
              : 'text-[#7C4D33] hover:bg-[#FDF2F8]'
          }`}
        >
          <Eye className="w-4 h-4 shrink-0" />
          <span>ดูสรุปข้อมูล ({checkins.length + supplies.length + healthLogs.length})</span>
        </button>
      </div>

      {/* PART 1: Kid Controls */}
      {activeTab === 'controls' ? (
        <div className="space-y-4">
          {/* Wake-Up Allowed Days */}
          <div className="rounded-3xl bg-white border-2 border-[#D1FAE5] p-4 @tablet:p-5 space-y-3.5">
            <div>
              <h3 className="font-display font-bold text-base text-[#4A2511] flex items-center gap-2">
                <Sun className="w-5 h-5 text-[#D97706]" />
                <span>กำหนดวันที่เปิดให้เด็กกดเช็กอินตื่นเช้า</span>
              </h3>
              <p className="text-xs text-[#7C4D33] mt-0.5">
                ค่าเริ่มต้นคือเฉพาะวันอาทิตย์ เพื่อเช็กความเรียบร้อยตอนเช้า
              </p>
            </div>

            <div className="grid grid-cols-1 @tablet:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleSelectMode('sunday_only')}
                className={`min-h-[46px] px-3 py-2 rounded-2xl border-2 font-display font-semibold text-xs cursor-pointer transition-colors ${
                  draftMode === 'sunday_only'
                    ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                    : 'bg-[#FFFDF9] border-[#FDE68A] text-[#7C4D33]'
                }`}
              >
                เฉพาะวันอาทิตย์ (ค่าเริ่มต้น)
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('everyday')}
                className={`min-h-[46px] px-3 py-2 rounded-2xl border-2 font-display font-semibold text-xs cursor-pointer transition-colors ${
                  draftMode === 'everyday'
                    ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                    : 'bg-[#FFFDF9] border-[#FDE68A] text-[#7C4D33]'
                }`}
              >
                เปิดทุกวัน (จ.–อา.)
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('custom_days')}
                className={`min-h-[46px] px-3 py-2 rounded-2xl border-2 font-display font-semibold text-xs cursor-pointer transition-colors ${
                  draftMode === 'custom_days'
                    ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                    : 'bg-[#FFFDF9] border-[#FDE68A] text-[#7C4D33]'
                }`}
              >
                เลือกวันเอง
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1.5 pt-1">
              {DAY_PILL_OPTIONS.map((d) => {
                const selected = draftDays.includes(d.dayOfWeek);
                return (
                  <button
                    key={d.dayOfWeek}
                    type="button"
                    onClick={() => handleToggleDay(d.dayOfWeek)}
                    title={d.fullLabel}
                    className={`min-h-[44px] rounded-xl border-2 font-display font-bold text-xs cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#059669] border-[#059669] text-white'
                        : 'bg-white border-[#E5E7EB] text-[#6B7280] hover:border-[#A7F3D0]'
                    }`}
                  >
                    {d.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3 Feature Switches */}
          <div className="rounded-3xl bg-white border-2 border-[#FBCFE8] p-4 @tablet:p-5 space-y-3">
            <h3 className="font-display font-bold text-base text-[#4A2511]">
              เปิด / ปิด ปุ่มคำสั่งของน้อง
            </h3>

            {[
              {
                key: 'wakeup',
                label: 'ปุ่มเช็กอินตื่นเช้า (?page=wakeup)',
                desc: 'เปิด/ปิดสิทธิ์การกดเช็กอินตื่นเช้าของเด็ก',
                enabled: wakeupEnabled,
                toggle: () => setWakeupEnabled((v) => !v),
              },
              {
                key: 'shopping',
                label: 'ปุ่มเบิกรายการซื้อของใช้ (?page=shopping)',
                desc: 'เปิด/ปิดฟอร์มส่งคำขอซื้อของใช้และแนบใบเสร็จ',
                enabled: shoppingEnabled,
                toggle: () => setShoppingEnabled((v) => !v),
              },
              {
                key: 'health',
                label: 'ปุ่มอัปเดตสุขภาพประจำเดือน (?page=health)',
                desc: 'เปิด/ปิดฟอร์มกรอกน้ำหนัก ส่วนสูง และอาการประจำเดือน',
                enabled: healthEnabled,
                toggle: () => setHealthEnabled((v) => !v),
              },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.toggle}
                className="w-full min-h-[60px] px-4 py-3 rounded-2xl bg-[#FFFDF9] border border-[#FDE68A] flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#FFFBEB] transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-[#4A2511]">
                    {item.label}
                  </div>
                  <div className="text-xs text-[#7C4D33]">{item.desc}</div>
                </div>
                <span
                  className={`shrink-0 px-3 py-1.5 rounded-xl font-display font-bold text-xs ${
                    item.enabled
                      ? 'bg-[#ECFDF5] text-[#059669] border border-[#6EE7B7]'
                      : 'bg-[#FFF1F2] text-[#BE123C] border border-[#FDA4AF]'
                  }`}
                >
                  {item.enabled ? 'เปิดอยู่' : 'ปิดอยู่'}
                </span>
              </button>
            ))}
          </div>

          {settingsError && (
            <div className="rounded-2xl bg-[#FFF1F2] border border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#BE123C] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{settingsError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleSaveControls()}
            disabled={isSavingSettings}
            className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            <Save className="w-5 h-5 shrink-0" />
            <span>{isSavingSettings ? 'กำลังบันทึกการตั้งค่า...' : 'บันทึกการตั้งค่าปุ่มคำสั่งเด็ก'}</span>
          </button>

          {/* Collapsible LINE OA Rich Menu URL Helper */}
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#FDE68A] overflow-hidden">
            <button
              type="button"
              onClick={() => setLinksOpen((v) => !v)}
              className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-xs font-display font-bold text-[#7C4D33] cursor-pointer hover:bg-[#FFFBEB]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Link2 className="w-4 h-4" />
                <span>รวมลิงก์สำหรับผูก LINE OA Rich Menu (7 หน้า)</span>
              </span>
              {linksOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {linksOpen && (
              <div className="px-4 pb-4 space-y-2 border-t border-[#FEF3C7] pt-3">
                {LINE_RICH_MENU_LINKS.map((item) => {
                  const fullUrl = `${baseAppUrl}/?page=${item.page}`;
                  return (
                    <div
                      key={item.page}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#FDE68A] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-display font-bold text-[#4A2511]">
                          {item.label} · <span className="text-[#7C4D33] font-normal">{item.group}</span>
                        </div>
                        <div className="text-[11px] font-mono text-[#7C4D33] truncate">
                          {fullUrl}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyRichLink(item.page)}
                        className="shrink-0 min-h-[36px] px-3 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#FBCFE8] text-xs font-semibold text-[#9D174D] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedPage === item.page ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>คัดลอกแล้ว</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>คัดลอก</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* PART 2: Real-Time Summary Viewer */
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setSummarySubTab('wakeup')}
              className={`min-h-[44px] px-2 py-2 rounded-2xl border-2 font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                summarySubTab === 'wakeup'
                  ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                  : 'bg-white border-[#E5E7EB] text-[#6B7280]'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" />
              <span>ตื่นเช้า ({checkins.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSummarySubTab('shopping')}
              className={`min-h-[44px] px-2 py-2 rounded-2xl border-2 font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                summarySubTab === 'shopping'
                  ? 'bg-[#FDF2F8] border-[#DB2777] text-[#9D174D]'
                  : 'bg-white border-[#E5E7EB] text-[#6B7280]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>เบิกของ ({supplies.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSummarySubTab('health')}
              className={`min-h-[44px] px-2 py-2 rounded-2xl border-2 font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                summarySubTab === 'health'
                  ? 'bg-[#FFFBEB] border-[#D97706] text-[#92400E]'
                  : 'bg-white border-[#E5E7EB] text-[#6B7280]'
              }`}
            >
              <HeartPulse className="w-3.5 h-3.5 shrink-0" />
              <span>สุขภาพ ({healthLogs.length})</span>
            </button>
          </div>

          {summarySubTab === 'wakeup' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-white border border-[#D1FAE5] text-xs text-[#4A2511]"
                />
                {filterDate && (
                  <button
                    type="button"
                    onClick={() => setFilterDate('')}
                    className="min-h-[42px] px-3 rounded-xl bg-[#FFFDF9] border border-[#FDE68A] text-xs text-[#7C4D33] cursor-pointer"
                  >
                    แสดงทุกวัน
                  </button>
                )}
              </div>

              {filteredCheckins.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 text-center text-sm text-[#7C4D33]">
                  ยังไม่มีรายการเช็กอินตื่นเช้า
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredCheckins.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-white border border-[#D1FAE5] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm text-[#4A2511]">
                          {item.nickname} ·{' '}
                          <span className="font-mono text-[#059669] tabular-nums">
                            {item.wakeUpTime} น.
                          </span>
                        </div>
                        <div className="text-xs text-[#7C4D33] tabular-nums">
                          {formatThaiShortDate(item.dateKey)}
                          {item.note ? ` · ${item.note}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteMorningCheckInV2(item.id)}
                        aria-label={`ลบรายการของ ${item.nickname}`}
                        className="min-h-[38px] min-w-[38px] rounded-xl hover:bg-[#FFF1F2] text-[#9F1239] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {summarySubTab === 'shopping' && (
            <div className="space-y-2.5">
              {supplies.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 text-center text-sm text-[#7C4D33]">
                  ยังไม่มีคำขอเบิกรายการซื้อของใช้
                </div>
              ) : (
                supplies.map((item) => {
                  const statusMeta = SUPPLY_STATUS_META[item.status];
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-white border border-[#FBCFE8] p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-[#4A2511]">
                            {item.itemName} ({item.quantity})
                          </div>
                          <div className="text-xs text-[#7C4D33] tabular-nums">
                            ผู้ขอ: <strong>{item.nickname}</strong> · {formatThaiShortDate(item.dateKey)} {item.timeString} น.
                            {item.estimatedPrice !== undefined
                              ? ` · ประมาณ ${item.estimatedPrice.toLocaleString()} บ.`
                              : ''}
                          </div>
                          {item.note && (
                            <p className="text-xs text-[#5C321A] mt-1">หมายเหตุ: {item.note}</p>
                          )}
                        </div>
                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-xl border text-[11px] font-display font-bold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      {item.receiptImageUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewImageUrl(item.receiptImageUrl ?? null)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#FDF2F8] border border-[#FBCFE8] p-1.5 pr-3 text-xs font-semibold text-[#9D174D] cursor-pointer"
                        >
                          <img
                            src={item.receiptImageUrl}
                            alt="รูปประกอบการเบิกซื้อ"
                            className="w-10 h-10 rounded-lg object-cover"
                          />
                          <span>ดูรูปใบเสร็จ / ตัวอย่าง</span>
                        </button>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#FDF2F8]">
                        <div className="flex flex-wrap gap-1.5">
                          {(['pending', 'approved', 'purchased'] as SupplyRequestV2Status[]).map(
                            (st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => void updateSupplyRequestStatusV2(item.id, st)}
                                className={`min-h-[34px] px-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                                  item.status === st
                                    ? 'bg-[#4A2511] border-[#4A2511] text-white'
                                    : 'bg-white border-[#E5E7EB] text-[#7C4D33] hover:bg-[#FFFBEB]'
                                }`}
                              >
                                {SUPPLY_STATUS_META[st].label}
                              </button>
                            )
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteSupplyRequestV2(item.id)}
                          aria-label={`ลบรายการ ${item.itemName}`}
                          className="min-h-[34px] px-2.5 rounded-xl hover:bg-[#FFF1F2] text-xs text-[#9F123C] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบ</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {summarySubTab === 'health' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-white border border-[#FDE68A] text-xs text-[#4A2511]"
                />
                {filterMonth && (
                  <button
                    type="button"
                    onClick={() => setFilterMonth('')}
                    className="min-h-[42px] px-3 rounded-xl bg-[#FFFDF9] border border-[#FDE68A] text-xs text-[#7C4D33] cursor-pointer"
                  >
                    แสดงทุกเดือน
                  </button>
                )}
              </div>

              {filteredHealthLogs.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#E5E7EB] p-6 text-center text-sm text-[#7C4D33]">
                  ยังไม่มีข้อมูลสุขภาพประจำเดือน
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredHealthLogs.map((item) => {
                    const hM = item.heightCm / 100;
                    const bmi = hM > 0 ? Math.round((item.weightKg / (hM * hM)) * 10) / 10 : null;
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-white border border-[#FDE68A] p-4 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="font-display font-bold text-sm text-[#4A2511]">
                            {item.nickname} ·{' '}
                            <span className="font-mono text-[#059669] tabular-nums">
                              {item.weightKg} กก. / {item.heightCm} ซม.
                            </span>
                            {bmi !== null && (
                              <span className="text-xs font-normal text-[#7C4D33]">
                                {' '}
                                (BMI {bmi})
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#7C4D33] tabular-nums">
                            รอบเดือน {item.monthKey} · บันทึกเมื่อ {formatThaiShortDate(item.dateKey)}{' '}
                            {item.timeString} น.
                          </div>
                          {item.symptoms && (
                            <p className="text-xs text-[#5C321A]">
                              อาการ/สุขภาพ: {item.symptoms}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteHealthLogV2(item.id)}
                          aria-label={`ลบข้อมูลสุขภาพของ ${item.nickname}`}
                          className="min-h-[38px] min-w-[38px] rounded-xl hover:bg-[#FFF1F2] text-[#9F1239] flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Lightbox for Supply Request Receipt */}
      {previewImageUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setPreviewImageUrl(null)}
        >
          <div
            className="relative max-w-lg w-full bg-white rounded-3xl p-3 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <span className="font-display font-bold text-sm text-[#4A2511]">
                รูปภาพ / ใบเสร็จ
              </span>
              <button
                type="button"
                onClick={() => setPreviewImageUrl(null)}
                className="min-h-[36px] min-w-[36px] rounded-xl hover:bg-[#FFFBEB] text-[#4A2511] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={previewImageUrl}
              alt="ขยายรูปภาพใบเสร็จ"
              className="w-full max-h-[75dvh] object-contain rounded-2xl bg-[#FFFDF9]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
