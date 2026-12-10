import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  KeyRound,
  Lock,
  Moon,
  RotateCcw,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { getAdminOrCreatorRole, isAdminOrCreatorPin } from '../data/initialData';
import {
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverLeaveType,
  CaregiverLeaveUpdatePatch,
  CaregiverShiftLog,
} from '../types/routine';
import { getLeaveStatusMeta, getLeaveTypeLabel } from '../utils/caregiverLeaveEngine';
import { CAREGIVER_SHIFTS, evaluateCaregiverStatuses } from '../utils/caregiverSchedule';
import { EffectiveClock } from '../utils/scheduleEngine';
import { PinPad } from './PinPad';

interface CaregiverQuickStatusLeaveModalProps {
  open: boolean;
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  clock: EffectiveClock;
  settings: AppSettings;
  onClose: () => void;
  onAddCaregiverLeave: (leave: CaregiverLeaveRequest) => void;
  onUpdateCaregiverLeave: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
}

type QuickLeaveTypeChoice = 'sudden' | 'sick' | 'personal' | 'quota_30' | 'swap_shift';

const QUICK_LEAVE_CHOICES: {
  id: QuickLeaveTypeChoice;
  label: string;
  emoji: string;
  deductsQuota: boolean;
}[] = [
  { id: 'sudden', label: 'ลากะทันหัน', emoji: '⚡', deductsQuota: true },
  { id: 'sick', label: 'ลาป่วย', emoji: '🤒', deductsQuota: true },
  { id: 'personal', label: 'ลากิจ', emoji: '📝', deductsQuota: true },
  { id: 'quota_30', label: 'ลาหยุดยาว', emoji: '🌴', deductsQuota: true },
  { id: 'swap_shift', label: 'โยกกะ / แลกกะ (ไม่หักวันลา)', emoji: '🔄', deductsQuota: false },
];

interface UnlockedActor {
  id: string;
  label: string;
  emoji: string;
}

export const CaregiverQuickStatusLeaveModal: React.FC<CaregiverQuickStatusLeaveModalProps> = ({
  open,
  caregivers,
  caregiverLogs,
  caregiverLeaves,
  clock,
  settings,
  onClose,
  onAddCaregiverLeave,
  onUpdateCaregiverLeave,
}) => {
  const [unlockedActor, setUnlockedActor] = useState<UnlockedActor | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinShakeKey, setPinShakeKey] = useState(0);

  // Active caregiver being edited inside the modal
  const [editingCaregiverId, setEditingCaregiverId] = useState<string | null>(null);
  const [selectedLeaveType, setSelectedLeaveType] = useState<QuickLeaveTypeChoice>('sudden');
  const [selectedReplacementId, setSelectedReplacementId] = useState<string>('');
  const [reasonNote, setReasonNote] = useState('');
  const [confirmCancelLeaveId, setConfirmCancelLeaveId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setUnlockedActor(null);
      setPinValue('');
      setPinError('');
      setEditingCaregiverId(null);
      setSelectedLeaveType('sudden');
      setSelectedReplacementId('');
      setReasonNote('');
      setConfirmCancelLeaveId(null);
      setFeedbackBanner(null);
    }
  }, [open]);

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

  if (!open) return null;

  const handlePinComplete = (code: string) => {
    const matchedCg = caregivers.find((c) => c.pin === code);
    if (matchedCg) {
      setUnlockedActor({
        id: matchedCg.id,
        label: matchedCg.nickname,
        emoji: matchedCg.emoji,
      });
      setPinValue('');
      setPinError('');
      return;
    }
    if (isAdminOrCreatorPin(code, settings.adminPin)) {
      const role = getAdminOrCreatorRole(code, settings.adminPin);
      setUnlockedActor({
        id: role ?? 'admin',
        label: role === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ / แอดมิน',
        emoji: '🛡️',
      });
      setPinValue('');
      setPinError('');
      return;
    }
    setPinError('รหัส PIN ไม่ถูกต้อง กรุณาลองใหม่อีกครั้งนะคะ');
    setPinShakeKey((k) => k + 1);
    setPinValue('');
  };

  const getTodayLeaveForCaregiver = (caregiverId: string): CaregiverLeaveRequest | null => {
    return (
      caregiverLeaves.find(
        (l) =>
          l.caregiverId === caregiverId &&
          l.status !== 'cancelled' &&
          l.dates.includes(clock.dateKey)
      ) ?? null
    );
  };

  const startEditingCaregiver = (caregiverId: string) => {
    const existing = getTodayLeaveForCaregiver(caregiverId);
    setEditingCaregiverId(caregiverId);
    setConfirmCancelLeaveId(null);
    setFeedbackBanner(null);

    if (existing) {
      const validChoices: QuickLeaveTypeChoice[] = [
        'sudden',
        'sick',
        'personal',
        'quota_30',
        'swap_shift',
      ];
      setSelectedLeaveType(
        validChoices.includes(existing.leaveType as QuickLeaveTypeChoice)
          ? (existing.leaveType as QuickLeaveTypeChoice)
          : 'sudden'
      );
      setSelectedReplacementId(existing.replacementCaregiverId ?? '');
      setReasonNote(existing.reason ?? '');
    } else {
      setSelectedLeaveType('sudden');
      // Default to today's weekly-off caregiver if available, so replacement is 1 tap!
      const offCandidate = summary.statuses.find(
        (s) => s.caregiver.id !== caregiverId && s.isOffToday && !s.activeLeaveToday
      );
      setSelectedReplacementId(offCandidate?.caregiver.id ?? '');
      setReasonNote('');
    }
  };

  const handleSaveLeaveAndReplacement = (targetCg: Caregiver) => {
    if (!unlockedActor) return;
    const targetStatus = summary.statuses.find((s) => s.caregiver.id === targetCg.id);
    const existing = getTodayLeaveForCaregiver(targetCg.id);
    const replacementCg = caregivers.find((c) => c.id === selectedReplacementId) ?? null;
    const nowIso = new Date().toISOString();
    const isSwap = selectedLeaveType === 'swap_shift';
    const cleanReason = reasonNote.trim();
    const actorTag = `บันทึกโดย ${unlockedActor.label} ผ่านช่องสถานะ`;

    if (existing) {
      // Note: Do not overwrite multi-day leave dates if already multi-day; just approve/update type & replacement
      const nextQuotaDays =
        existing.dates.length > 1
          ? isSwap
            ? 0
            : existing.dates.length
          : isSwap
          ? 0
          : 1;

      onUpdateCaregiverLeave(existing.id, {
        leaveType: selectedLeaveType as CaregiverLeaveType,
        status: 'approved',
        quotaDays: nextQuotaDays,
        replacementCaregiverId: replacementCg ? replacementCg.id : '',
        replacementCaregiverName: replacementCg ? replacementCg.nickname : '',
        reason: cleanReason || existing.reason || '',
        adminNote: actorTag,
        updatedAtIso: nowIso,
      });

      setFeedbackBanner(
        replacementCg
          ? `บันทึก ${targetCg.nickname} (${getLeaveTypeLabel(selectedLeaveType)}) · โยก ${replacementCg.nickname} เข้ากะแทนเรียบร้อยแล้ว`
          : `บันทึกสถานะลาของ ${targetCg.nickname} (${getLeaveTypeLabel(selectedLeaveType)}) เรียบร้อยแล้ว`
      );
    } else {
      const formKind = selectedLeaveType === 'quota_30' ? 'advance' : 'urgent';
      const newLeave: CaregiverLeaveRequest = {
        id: `lv-st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        formKind,
        caregiverId: targetCg.id,
        caregiverNickname: targetCg.nickname,
        leaveType: selectedLeaveType as CaregiverLeaveType,
        dates: [clock.dateKey],
        startDate: clock.dateKey,
        endDate: clock.dateKey,
        quotaDays: isSwap ? 0 : 1,
        year: clock.dateObj.getFullYear(),
        noticeDays: 0,
        status: 'approved',
        reason: cleanReason || (isSwap ? 'โยกกะแทนเพื่อน' : ''),
        urgentPeriod: formKind === 'urgent' ? 'full_day' : undefined,
        replacementCaregiverId: replacementCg ? replacementCg.id : undefined,
        replacementCaregiverName: replacementCg ? replacementCg.nickname : undefined,
        affectedShiftCode: targetStatus?.scheduledShift ?? 'OFF',
        affectsNightWatch: Boolean(targetStatus?.isNightWatchTonight),
        adminNote: actorTag,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };
      onAddCaregiverLeave(newLeave);

      setFeedbackBanner(
        replacementCg
          ? `ลงชื่อลาให้ ${targetCg.nickname} วันนี้ · และโยก ${replacementCg.nickname} เข้ากะแทนทันที!`
          : `ลงชื่อลาให้ ${targetCg.nickname} (${getLeaveTypeLabel(selectedLeaveType)}) วันนี้เรียบร้อยแล้ว`
      );
    }

    setEditingCaregiverId(null);
    setConfirmCancelLeaveId(null);
  };

  const handleCancelLeaveForToday = (leave: CaregiverLeaveRequest, targetCg: Caregiver) => {
    if (!unlockedActor) return;
    const nowIso = new Date().toISOString();
    const actorTag = `ยกเลิกวันลาวันนี้โดย ${unlockedActor.label} ผ่านช่องสถานะ`;

    if (leave.dates.length <= 1) {
      onUpdateCaregiverLeave(leave.id, {
        status: 'cancelled',
        adminNote: actorTag,
        updatedAtIso: nowIso,
      });
    } else {
      const remainingDates = leave.dates.filter((d) => d !== clock.dateKey).sort();
      onUpdateCaregiverLeave(leave.id, {
        dates: remainingDates,
        startDate: remainingDates[0],
        endDate: remainingDates[remainingDates.length - 1],
        quotaDays: leave.leaveType === 'swap_shift' ? 0 : remainingDates.length,
        adminNote: actorTag,
        updatedAtIso: nowIso,
      });
    }

    setFeedbackBanner(`ยกเลิกวันลาวันนี้ของ ${targetCg.nickname} แล้ว (กลับมาขึ้นเวรตามตารางปกติ)`);
    setConfirmCancelLeaveId(null);
    if (editingCaregiverId === targetCg.id) {
      setEditingCaregiverId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end @tablet:items-center justify-center bg-[#4A2511]/45 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-status-leave-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-2xl bg-white border-2 border-[#A7F3D0] rounded-t-3xl @tablet:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 px-4 @tablet:px-6 py-3.5 bg-[#ECFDF5] border-b border-[#A7F3D0]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white border border-[#6EE7B7] text-[#047857] flex items-center justify-center shrink-0">
              {unlockedActor ? (
                <span className="text-xl leading-none">{unlockedActor.emoji}</span>
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="quick-status-leave-title"
                className="font-display font-bold text-base @tablet:text-lg text-[#14533D] truncate"
              >
                {unlockedActor
                  ? `แก้ไขคนลา & โยกกะแทนวันนี้ (${unlockedActor.label})`
                  : 'ใส่รหัสผ่าน (PIN) พี่เลี้ยง · ลงชื่อลา / โยกกะแทน'}
              </h2>
              <p className="text-xs text-[#047857] tabular-nums truncate">
                {clock.dayName} {clock.thaiDateDisplay}
                {summary.nightWatchCaregiver &&
                  ` · ไนท์วอชคืนนี้: ${summary.nightWatchCaregiver.nickname}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {unlockedActor && (
              <button
                type="button"
                onClick={() => {
                  setUnlockedActor(null);
                  setPinValue('');
                  setPinError('');
                  setEditingCaregiverId(null);
                  setFeedbackBanner(null);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-[#FEF3C7] border border-[#A7F3D0] text-[#14533D] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span className="hidden @tablet:inline">เปลี่ยนคนลงชื่อ</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างแก้ไขคนลาและโยกกะแทน"
              className="min-h-[38px] min-w-[38px] rounded-2xl hover:bg-[#D1FAE5] text-[#14533D] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 @tablet:p-6 overflow-y-auto space-y-4">
          {!unlockedActor ? (
            <div className="max-w-sm mx-auto py-2 space-y-4 text-center">
              <div className="space-y-1.5">
                <div className="w-12 h-12 rounded-2xl bg-[#FFFBEB] border-2 border-[#FCD34D] text-[#B45309] flex items-center justify-center mx-auto">
                  <KeyRound className="w-6 h-6" />
                </div>
                <h3 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511]">
                  ใส่รหัส PIN 4 หลักของพี่เลี้ยงทุกคนได้
                </h3>
                <p className="text-xs text-[#7C4D33] leading-relaxed">
                  พี่เลี้ยงทุกคนสามารถใส่รหัส PIN ของตัวเอง เพื่อลงชื่อลาแทนเพื่อนที่ลืมกด แก้ไขคนลา และระบุคนโยกกะแทนในวันนี้ได้ทันทีค่ะ
                </p>
              </div>

              <PinPad
                value={pinValue}
                shakeKey={pinShakeKey}
                onChange={(next) => {
                  setPinValue(next);
                  setPinError('');
                  if (next.length === 4) {
                    handlePinComplete(next);
                  }
                }}
                errorMessage={pinError}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {feedbackBanner && (
                <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#34D399] px-4 py-3 flex items-center gap-2 text-xs @tablet:text-sm font-semibold text-[#065F46]">
                  <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                  <span>{feedbackBanner}</span>
                </div>
              )}

              {/* Live Summary Strip inside Modal */}
              <div className="rounded-2xl bg-[#F0FDFA] border border-[#99F6E4] px-3.5 py-2.5 text-xs text-[#0F766E] flex flex-wrap items-center justify-between gap-2">
                <span>
                  ขึ้นเวรอัตโนมัติวันนี้:{' '}
                  <strong>
                    {summary.onDutyList.length > 0
                      ? summary.onDutyList.map((s) => s.caregiver.nickname).join(', ')
                      : 'ไม่มี'}
                  </strong>
                </span>
                <span className="text-[11px] text-[#047857]">
                  แตะ &ldquo;ลงชื่อลา / โยกกะแทน&rdquo; เพื่อเปลี่ยนสถานะได้ทันที
                </span>
              </div>

              {/* 4 Caregiver Cards */}
              <div className="space-y-3">
                {summary.statuses.map((st) => {
                  const cg = st.caregiver;
                  const todayLeave = getTodayLeaveForCaregiver(cg.id);
                  const isEditingThis = editingCaregiverId === cg.id;
                  const baseShiftDef = st.scheduledShift
                    ? CAREGIVER_SHIFTS[st.scheduledShift]
                    : null;
                  const effectiveShiftDef = st.authorizedShift
                    ? CAREGIVER_SHIFTS[st.authorizedShift]
                    : null;

                  let statusBadge = 'วันหยุดตามตาราง';
                  let statusBadgeClass = 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569]';
                  if (todayLeave && (todayLeave.status === 'approved' || todayLeave.status === 'admin_recorded')) {
                    statusBadge = `ลาวันนี้: ${getLeaveTypeLabel(todayLeave.leaveType)}`;
                    statusBadgeClass = 'bg-[#FFF7ED] border-[#FB923C] text-[#C2410C]';
                  } else if (todayLeave && todayLeave.status === 'pending') {
                    statusBadge = `รออนุมัติลา: ${getLeaveTypeLabel(todayLeave.leaveType)}`;
                    statusBadgeClass = 'bg-[#FEF3C7] border-[#FBBF24] text-[#92400E]';
                  } else if (st.isAutoDuty && effectiveShiftDef) {
                    statusBadge = st.replacingNickname
                      ? `เข้าแทน ${st.replacingNickname} · ${effectiveShiftDef.label} (${st.autoShiftStartLabel}–${st.autoShiftEndLabel} น.)`
                      : `ขึ้นเวรอัตโนมัติ · ${effectiveShiftDef.label} (${st.autoShiftStartLabel}–${st.autoShiftEndLabel} น.)`;
                    statusBadgeClass = 'bg-[#ECFDF5] border-[#6EE7B7] text-[#047857]';
                  }

                  return (
                    <div
                      key={cg.id}
                      className={`rounded-2xl border-2 p-3.5 @tablet:p-4 space-y-3 transition-colors ${
                        isEditingThis
                          ? 'bg-[#FFFBEB] border-[#F59E0B]'
                          : todayLeave && todayLeave.status !== 'pending'
                          ? 'bg-[#FFF7ED]/70 border-[#FED7AA]'
                          : 'bg-white border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-xl shrink-0">
                            {cg.emoji}
                          </div>
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] flex flex-wrap items-center gap-1.5">
                              <span>{cg.nickname}</span>
                              {st.isNightWatchTonight && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309]">
                                  <Moon className="w-3 h-3" />
                                  ไนท์วอช
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#7C4D33] tabular-nums">
                              {baseShiftDef
                                ? `ตารางปกติ: ${baseShiftDef.label} (${baseShiftDef.timeRange})`
                                : 'ตารางปกติ: วันหยุดประจำสัปดาห์'}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-display font-bold tabular-nums ${statusBadgeClass}`}
                        >
                          {statusBadge}
                        </span>
                      </div>

                      {todayLeave && (
                        <div className="rounded-xl bg-white/90 border border-[#FED7AA] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="space-y-0.5 min-w-0">
                            <div className="text-[#9A3412] font-semibold">
                              คนโยกกะแทน:{' '}
                              <strong className="text-[#0F766E]">
                                {todayLeave.replacementCaregiverName || 'ยังไม่ระบุคนแทนกะ'}
                              </strong>
                              {todayLeave.status === 'pending' && (
                                <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] border ${getLeaveStatusMeta(todayLeave.status).badgeClass}`}>
                                  {getLeaveStatusMeta(todayLeave.status).label}
                                </span>
                              )}
                            </div>
                            {todayLeave.adminNote && (
                              <div className="text-[11px] text-[#7C4D33]">{todayLeave.adminNote}</div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Action Buttons Row */}
                      {!isEditingThis && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => startEditingCaregiver(cg.id)}
                            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              todayLeave
                                ? 'bg-[#D97706] hover:bg-[#B45309] text-white'
                                : 'bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FDA4AF] text-[#BE123C]'
                            }`}
                          >
                            {todayLeave ? (
                              <>
                                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                                <span>เปลี่ยนคนโยกกะแทน / ประเภทลา</span>
                              </>
                            ) : (
                              <>
                                <UserX className="w-3.5 h-3.5 shrink-0" />
                                <span>ลงชื่อลาให้วันนี้ (เพื่อนลืมกด)</span>
                              </>
                            )}
                          </button>

                          {todayLeave && (
                            confirmCancelLeaveId === todayLeave.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCancelLeaveForToday(todayLeave, cg)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-xs cursor-pointer"
                                >
                                  ยืนยันกลับมาขึ้นเวรปกติ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelLeaveId(null)}
                                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-[#64748B] font-semibold text-xs cursor-pointer"
                                >
                                  ไม่ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelLeaveId(todayLeave.id)}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                <span>ยกเลิกวันลาวันนี้</span>
                              </button>
                            )
                          )}
                        </div>
                      )}

                      {/* Inline Quick Form for Selecting Leave Type & Shift Replacement */}
                      {isEditingThis && (
                        <div className="rounded-2xl bg-white border-2 border-[#FDE68A] p-3.5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-xs @tablet:text-sm text-[#4A2511] flex items-center gap-1.5">
                              <CalendarCheck2 className="w-4 h-4 text-[#D97706] shrink-0" />
                              <span>ตั้งค่าคนลา &amp; คนโยกกะแทนของ {cg.nickname} (วันนี้)</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingCaregiverId(null)}
                              className="text-xs font-semibold text-[#7C4D33] hover:text-[#4A2511] cursor-pointer"
                            >
                              ปิด
                            </button>
                          </div>

                          {/* Leave Type Chips */}
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-display font-bold text-[#7C4D33]">
                              1. เลือกประเภทการลา / โยกกะ:
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {QUICK_LEAVE_CHOICES.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setSelectedLeaveType(opt.id)}
                                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                    selectedLeaveType === opt.id
                                      ? 'bg-[#D97706] border-[#B45309] text-white'
                                      : 'bg-[#FFFBEB] border-[#FDE68A] text-[#4A2511] hover:bg-[#FEF3C7]'
                                  }`}
                                >
                                  <span>{opt.emoji}</span>
                                  <span>{opt.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Replacement Caregiver Picker */}
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-display font-bold text-[#0F766E]">
                              2. ระบุใครโยกกะแทนวันนี้ (คนแทนกะ):
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedReplacementId('')}
                                className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                                  selectedReplacementId === ''
                                    ? 'bg-[#475569] border-[#334155] text-white'
                                    : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569] hover:bg-[#F1F5F9]'
                                }`}
                              >
                                ยังไม่มีคนแทนกะ
                              </button>
                              {caregivers
                                .filter((other) => other.id !== cg.id)
                                .map((other) => {
                                  const otherSt = summary.statuses.find(
                                    (s) => s.caregiver.id === other.id
                                  );
                                  const otherHint = otherSt?.activeLeaveToday
                                    ? 'ลางาน'
                                    : otherSt?.isOffToday
                                    ? 'วันหยุด·ว่าง'
                                    : otherSt?.scheduledShift
                                    ? `กะ ${otherSt.scheduledShift}`
                                    : '';
                                  const isSelected = selectedReplacementId === other.id;
                                  return (
                                    <button
                                      key={other.id}
                                      type="button"
                                      onClick={() => setSelectedReplacementId(other.id)}
                                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                        isSelected
                                          ? 'bg-[#0F766E] border-[#115E59] text-white'
                                          : 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E] hover:bg-[#CCFBF1]'
                                      }`}
                                    >
                                      <span>{other.emoji}</span>
                                      <span>{other.nickname}</span>
                                      {otherHint && (
                                        <span
                                          className={`text-[10px] ${
                                            isSelected ? 'text-white/90' : 'text-[#0D9488]'
                                          }`}
                                        >
                                          ({otherHint})
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                            </div>
                          </div>

                          {/* Optional Note */}
                          <div className="space-y-1">
                            <input
                              type="text"
                              maxLength={120}
                              value={reasonNote}
                              onChange={(e) => setReasonNote(e.target.value)}
                              placeholder="หมายเหตุเพิ่มเติม (ไม่บังคับ เช่น ป่วย/ติดธุระ/แลกกะกับพี่...)"
                              className="w-full h-9 px-3 rounded-xl border border-[#FDE68A] bg-[#FFFDF7] text-xs text-[#4A2511] focus:outline-none focus:border-[#D97706]"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleSaveLeaveAndReplacement(cg)}
                              className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                            >
                              <Check className="w-4 h-4 shrink-0" />
                              <span>บันทึกคนลา &amp; โยกกะแทนทันที</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCaregiverId(null)}
                              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] font-display font-semibold text-xs cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-5 py-2 rounded-2xl bg-[#14533D] hover:bg-[#0F3F2E] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>เสร็จสิ้น · กลับหน้าคำสั่ง</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
