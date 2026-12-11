import React, { useEffect, useState } from 'react';
import { ArrowLeft, Camera, CheckCircle2, KeyRound, Lock, Settings, UserCheck, X } from 'lucide-react';
import { isAdminOrCreatorPin, TEAM_META } from '../data/initialData';
import {
  ActionDefinition,
  ActionPermission,
  BuiltInActionId,
  CameraFrameStyle,
  CheckInLog,
  Member,
  TeamId,
  VerificationMode,
} from '../types/routine';
import {
  calculateActionLateFee,
  EffectiveClock,
  evaluateActionCheckInTiming,
  hasDoneActionToday,
  isMemberAllowedForAction,
  resolveBuiltInFineConfig,
} from '../utils/scheduleEngine';
import { CameraCheckInView } from './CameraCheckInView';
import { MemberAvatar } from './MemberAvatar';
import { PinPad } from './PinPad';

export interface CheckInSubmissionMeta {
  method: 'no_pin' | 'pin' | 'camera';
  photoDataUrl?: string;
  internetTimeText?: string;
}

interface ActionCheckInModalProps {
  action: ActionDefinition | null;
  initialMember?: Member | null;
  initialMethod?: 'pin' | 'camera';
  members: Member[];
  logs: CheckInLog[];
  permissions: Record<string, ActionPermission>;
  clock: EffectiveClock;
  isSaturdayFreeDay: boolean;
  schoolJuniorCutoff: string;
  schoolSeniorCutoff: string;
  adminPin: string;
  cameraWatermarkText: string;
  cameraFrameStyle: CameraFrameStyle;
  internetTimeOffsetMs: number;
  internetTimeSynced: boolean;
  lineNotifyEnabled: boolean;
  onClose: () => void;
  onConfirmCheckIn: (
    member: Member,
    verifiedByAdmin: boolean,
    meta?: CheckInSubmissionMeta
  ) => void | Promise<void>;
  onOpenPermissionSettings: (action: ActionDefinition) => void;
}

const TEAM_ORDER: TeamId[] = ['elder', 'senior', 'junior'];

export const ActionCheckInModal: React.FC<ActionCheckInModalProps> = ({
  action,
  initialMember = null,
  initialMethod = 'pin',
  members,
  logs,
  permissions,
  clock,
  isSaturdayFreeDay,
  schoolJuniorCutoff,
  schoolSeniorCutoff,
  adminPin,
  cameraWatermarkText,
  cameraFrameStyle,
  internetTimeOffsetMs,
  internetTimeSynced,
  lineNotifyEnabled,
  onClose,
  onConfirmCheckIn,
  onOpenPermissionSettings,
}) => {
  const [selectedMember, setSelectedMember] = useState<Member | null>(initialMember);
  const [activeStepMethod, setActiveStepMethod] = useState<'pin' | 'camera'>(initialMethod);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [isSubmittingPhoto, setIsSubmittingPhoto] = useState(false);
  const [recentConfirmation, setRecentConfirmation] = useState<{
    memberId: string;
    nickname: string;
    timeString: string;
  } | null>(null);
  const [autoCloseSeconds, setAutoCloseSeconds] = useState<number | null>(null);

  useEffect(() => {
    setSelectedMember(initialMember ?? null);
    setActiveStepMethod(initialMethod ?? 'pin');
    setPin('');
    setError('');
    setIsSubmittingPhoto(false);
    setRecentConfirmation(null);
    setAutoCloseSeconds(null);
    // Only reset modal session when switching to a different action (or opening/closing)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action?.id]);

  useEffect(() => {
    if (!initialMember) return;
    setSelectedMember(initialMember);
    setActiveStepMethod(initialMethod ?? 'pin');
    setPin('');
    setError('');
    setAutoCloseSeconds(null);
  }, [initialMember, initialMethod]);

  const verificationMode: VerificationMode = action
    ? permissions[action.id]?.verificationMode ?? 'pin'
    : 'pin';
  const cameraAllowed = verificationMode === 'both' || verificationMode === 'camera';
  const pinAllowed = verificationMode === 'pin' || verificationMode === 'both';

  // If Admin changes verification mode live while modal is open, keep step method valid
  useEffect(() => {
    if (!selectedMember) return;
    if (verificationMode === 'camera' && activeStepMethod !== 'camera') {
      setActiveStepMethod('camera');
    } else if (verificationMode === 'pin' && activeStepMethod !== 'pin') {
      setActiveStepMethod('pin');
    }
  }, [verificationMode, selectedMember, activeStepMethod]);

  // Countdown to auto-close only while resting on the member roster after a confirmation
  useEffect(() => {
    if (!action || selectedMember || autoCloseSeconds === null) return;
    if (autoCloseSeconds <= 0) {
      onClose();
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoCloseSeconds((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [action, selectedMember, autoCloseSeconds, onClose]);

  const requiresCaretakerPin = Boolean(
    action?.caretakerAssistsJunior && selectedMember?.team === 'junior'
  );

  useEffect(() => {
    if (!action || !selectedMember || activeStepMethod !== 'pin' || pin.length !== 4) return;

    const isValidPin = requiresCaretakerPin
      ? isAdminOrCreatorPin(pin, adminPin)
      : pin === selectedMember.pin;
    if (isValidPin) {
      const confirmedKid = selectedMember;
      void onConfirmCheckIn(confirmedKid, requiresCaretakerPin, { method: 'pin' });
      setSelectedMember(null);
      setPin('');
      setError('');
      setRecentConfirmation({
        memberId: confirmedKid.id,
        nickname: confirmedKid.nickname,
        timeString: clock.timeString,
      });
      setAutoCloseSeconds(20);
    } else {
      setError(
        requiresCaretakerPin
          ? 'รหัส PIN พี่เลี้ยงไม่ถูกต้อง กรุณาลองใหม่'
          : 'รหัส PIN 4 หลักไม่ถูกต้อง กรุณาลองใหม่'
      );
      setShakeKey((k) => k + 1);
      const timer = window.setTimeout(() => setPin(''), 320);
      return () => window.clearTimeout(timer);
    }
  }, [
    pin,
    action,
    selectedMember,
    activeStepMethod,
    requiresCaretakerPin,
    adminPin,
    clock.timeString,
    onConfirmCheckIn,
  ]);

  if (!action || action.isLockedOutsideWindow) return null;

  const eligibleMembers = members.filter((m) =>
    isMemberAllowedForAction(m, action.id, permissions, isSaturdayFreeDay)
  );

  const timing = evaluateActionCheckInTiming(clock, action);

  const activeFineConfig = action.isCustom
    ? action.fineConfig
    : resolveBuiltInFineConfig(action.id as BuiltInActionId, permissions[action.id]);

  const lateInfo =
    selectedMember && activeFineConfig?.enabled
      ? calculateActionLateFee(
          clock,
          selectedMember,
          activeFineConfig,
          action.resolvedStartTime,
          action.resolvedEndTime
        )
      : null;

  const handleSelectMember = (kid: Member, preferredMethod: 'pin' | 'camera') => {
    if (verificationMode === 'no_pin') {
      void onConfirmCheckIn(kid, false, { method: 'no_pin' });
      setRecentConfirmation({
        memberId: kid.id,
        nickname: kid.nickname,
        timeString: clock.timeString,
      });
      setAutoCloseSeconds(20);
      return;
    }
    setSelectedMember(kid);
    setPin('');
    setError('');
    setAutoCloseSeconds(null);
    if (verificationMode === 'camera') {
      setActiveStepMethod('camera');
    } else if (verificationMode === 'pin') {
      setActiveStepMethod('pin');
    } else {
      setActiveStepMethod(preferredMethod);
    }
  };

  const handleConfirmPhotoCheckIn = async (photoDataUrl: string, internetTimeText: string) => {
    if (!selectedMember || isSubmittingPhoto) return;
    const confirmedKid = selectedMember;
    setIsSubmittingPhoto(true);
    try {
      await onConfirmCheckIn(confirmedKid, false, {
        method: 'camera',
        photoDataUrl,
        internetTimeText,
      });
      setSelectedMember(null);
      setPin('');
      setError('');
      setRecentConfirmation({
        memberId: confirmedKid.id,
        nickname: confirmedKid.nickname,
        timeString: clock.timeString,
      });
      setAutoCloseSeconds(20);
    } finally {
      setIsSubmittingPhoto(false);
    }
  };

  const headerSubtitle = selectedMember
    ? activeStepMethod === 'camera'
      ? `ถ่ายภาพยืนยันของ ${selectedMember.nickname} (ลายน้ำ ${cameraWatermarkText})`
      : `ขั้นตอนที่ 2: ใส่รหัสผ่าน PIN 4 หลักของ ${selectedMember.nickname}`
    : verificationMode === 'no_pin'
    ? `ผู้มีสิทธิ์ ${eligibleMembers.length} คน · แตะชื่อตัวเองเพื่อเช็คอินได้ทันที (กดชื่ออย่างเดียว)`
    : verificationMode === 'both'
    ? `ผู้มีสิทธิ์ ${eligibleMembers.length} คน · แตะชื่อเพื่อใส่ PIN หรือแตะรูปกล้องเพื่อถ่ายภาพส่ง`
    : verificationMode === 'camera'
    ? `ผู้มีสิทธิ์ ${eligibleMembers.length} คน · แตะชื่อหรือรูปกล้องเพื่อเปิดกล้องถ่ายภาพส่งอัตโนมัติ`
    : `ผู้มีสิทธิ์กดปุ่มนี้ ${eligibleMembers.length} คน · แตะชื่อตัวเองแล้วใส่รหัสผ่าน`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end @tablet:items-center justify-center bg-[#24342D]/35 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-xl bg-[#FCFBF7] border-2 border-[#B6DACA] rounded-t-3xl @tablet:rounded-3xl shadow-2xl max-h-[92%] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-2.5 px-4 @tablet:px-5 py-3.5 @tablet:py-4 border-b border-[#DCEBE2] bg-[#EAF5EE]/85">
          <div className="flex items-center gap-2 min-w-0">
            {selectedMember && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMember(null);
                  setPin('');
                  setError('');
                }}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FCFBF7] border border-[#B6DACA] flex items-center justify-center text-[#356653] hover:text-[#24342D] cursor-pointer shrink-0"
                aria-label="ย้อนกลับไปเลือกชื่อ"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="checkin-modal-title"
                className="font-display font-bold text-base @tablet:text-lg text-[#24342D] truncate"
              >
                {action.label}
              </h2>
              <p className="text-xs text-[#586960] truncate">{headerSubtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {!selectedMember && (
              <button
                type="button"
                onClick={() => onOpenPermissionSettings(action)}
                className="min-h-[40px] px-2.5 @tablet:px-3 rounded-xl bg-[#FCFBF7] border border-[#B6DACA] hover:border-[#48826C] text-xs font-display font-semibold text-[#356653] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                aria-label="ตั้งค่าผู้มีสิทธิ์กดปุ่มนี้"
              >
                <Settings className="w-4 h-4 text-[#48826C]" />
                <span className="hidden @tablet:inline">ตั้งค่าสิทธิ์</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#586960] hover:bg-[#FCFBF7] cursor-pointer"
              aria-label="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 @tablet:p-5 overflow-y-auto flex-1">
          {!selectedMember ? (
            <div className="space-y-4">
              {/* Post-confirmation banner keeping the roster open for consecutive kids */}
              {recentConfirmation && (
                <div className="rounded-2xl bg-[#DFF2E7] border-2 border-[#7DC4A5] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-5 h-5 text-[#48826C] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-xs @tablet:text-sm text-[#1F4A3A]">
                        บันทึกเช็คอินของ {recentConfirmation.nickname} เรียบร้อยแล้ว ({recentConfirmation.timeString} น.)
                      </p>
                      <p className="text-[11px] text-[#356653]">
                        ค้างหน้ารายชื่อไว้ให้คนถัดไปแตะต่อได้ทันที
                        {autoCloseSeconds !== null ? ` · ปิดอัตโนมัติใน ${autoCloseSeconds} วิ` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {autoCloseSeconds !== null && (
                      <button
                        type="button"
                        onClick={() => setAutoCloseSeconds(null)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#FCFBF7] border border-[#9FD5BC] text-[#285C47] hover:bg-[#EFF8F3] text-xs font-display font-semibold cursor-pointer transition-colors"
                      >
                        ค้างหน้านี้ต่อ
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-3 py-1.5 rounded-xl bg-[#48826C] hover:bg-[#3C6E5B] text-white text-xs font-display font-bold cursor-pointer transition-colors"
                    >
                      ปิดหน้าต่าง
                    </button>
                  </div>
                </div>
              )}

              {/* Verification mode indicator banner when camera or no_pin is enabled */}
              {verificationMode === 'no_pin' && (
                <div className="rounded-2xl bg-[#F5F0E6] border border-[#DFD4BE] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#6B5A48]">
                  <UserCheck className="w-4 h-4 text-[#8D5F44] shrink-0" />
                  <span className="font-display font-semibold">
                    โหมดกดชื่ออย่างเดียว (NO-PIN): แตะชื่อตัวเองเพื่อบันทึกเช็คอินทันที
                  </span>
                </div>
              )}
              {cameraAllowed && (
                <div className="rounded-2xl bg-[#EAF5EE] border border-[#B6DACA] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#2E5E4B]">
                  <span className="font-display font-semibold inline-flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-[#48826C] shrink-0" />
                    {verificationMode === 'both'
                      ? 'เลือกได้ 2 วิธี: กดชื่อ (PIN) หรือ กดไอคอนกล้องถ่ายภาพ (บันทึกรูปได้)'
                      : 'โหมดกล้อง: แตะชื่อหรือไอคอนกล้องเพื่อถ่ายภาพ (บันทึกรูปไปส่งใน LINE เองได้)'}
                  </span>
                </div>
              )}
              {activeFineConfig?.enabled ? (
                activeFineConfig.penaltyType === 'free_day' ? (
                  <div className="rounded-2xl bg-[#FBF0E8] border border-[#E6C5B1] px-3.5 py-2 text-xs text-[#8D5038] font-medium">
                    <span className="font-display font-bold">บทลงโทษสาย (หักวันฟรีเดย์): </span>
                    กดก่อน {activeFineConfig.startTime} น. สถานะ &quot;ตรงเวลา&quot; · กดตั้งแต่{' '}
                    {activeFineConfig.startTime} น. บันทึก &quot;เกินเวลา / ย้อนหลัง&quot; และหักวันฟรีเดย์วันเสาร์
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#FAF4E4] border border-[#E6D3A3] px-3.5 py-2 text-xs text-[#7A5B22] font-medium">
                    <span className="font-display font-bold">กติกาและเวลาปรับสาย: </span>
                    กดก่อน {activeFineConfig.startTime} น. สถานะ &quot;ตรงเวลา&quot; (ไม่มีค่าปรับ) · หลัง{' '}
                    {action.ruleEndTime ?? activeFineConfig.startTime} น. บันทึก &quot;เกินเวลา / ย้อนหลัง&quot; และปรับนาทีละ{' '}
                    {activeFineConfig.perMinute} บ.
                    {activeFineConfig.cap > 0 ? ` (เพดานไม่เกิน ${activeFineConfig.cap} บ.)` : ''}
                  </div>
                )
              ) : (
                timing.hasRuleWindow && (
                  <div
                    className={`rounded-2xl border px-3.5 py-2 text-xs font-medium ${
                      timing.isLateGrace
                        ? 'bg-[#FAF4E4] border-[#E6D3A3] text-[#7A5B22]'
                        : 'bg-[#E7F4ED] border-[#B6DACA] text-[#285C47]'
                    }`}
                  >
                    <span className="font-display font-bold">
                      {timing.isLateGrace
                        ? 'สถานะตอนนี้: เกินเวลา / ย้อนหลัง · '
                        : 'สถานะตอนนี้: ตรงเวลา · '}
                    </span>
                    {timing.isLateGrace
                      ? `เลยเวลากติกา (${action.ruleWindowLabel ?? action.timeWindowLabel}) มาแล้ว ${timing.lateMinutes} นาที`
                      : `เวลากติกา ${action.ruleWindowLabel ?? action.timeWindowLabel}`}
                  </div>
                )
              )}

              {eligibleMembers.length === 0 ? (
                <div className="text-center py-10 text-[#586960]">
                  <p className="font-semibold text-base">ยังไม่มีสมาชิกที่ได้รับสิทธิ์กดปุ่มนี้</p>
                  <p className="text-xs mt-1">พี่เลี้ยงสามารถเปิดสิทธิ์ได้ที่ปุ่มตั้งค่าสิทธิ์ด้านบน</p>
                </div>
              ) : (
                TEAM_ORDER.map((teamId) => {
                  const teamKids = eligibleMembers.filter((m) => m.team === teamId);
                  if (teamKids.length === 0) return null;

                  return (
                    <div key={teamId}>
                      <div className="flex items-center justify-between mb-2.5">
                        <h3 className="font-display font-semibold text-sm text-[#4F5F56]">
                          {TEAM_META[teamId].name} · {teamKids.length} คน
                        </h3>
                        {action.caretakerAssistsJunior && teamId === 'junior' && (
                          <span className="text-xs font-medium text-[#356653]">
                            พี่เลี้ยงช่วยกดยืนยัน
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2.5">
                        {teamKids.map((kid) => {
                          const alreadyDone =
                            action.id !== 'deposit_charge' &&
                            hasDoneActionToday(logs, kid.id, action.id, clock.dateKey);

                          const missingUniform =
                            Boolean(action.requiresUniformChecked) &&
                            !hasDoneActionToday(logs, kid.id, 'uniform_and_phone', clock.dateKey) &&
                            !hasDoneActionToday(logs, kid.id, 'sunday_prep_phone', clock.dateKey);

                          const disabled = alreadyDone || missingUniform;

                          const isJustConfirmed = recentConfirmation?.memberId === kid.id;

                          return (
                            <div
                              key={kid.id}
                              className={`flex items-stretch rounded-2xl border overflow-hidden transition-all ${
                                isJustConfirmed
                                  ? 'bg-[#CBEAD9] border-[#5CA489] ring-2 ring-[#84BDA5]'
                                  : alreadyDone
                                  ? 'bg-[#DFF2E7] border-[#9FD5BC]'
                                  : missingUniform
                                  ? 'bg-[#FAF4E4] border-[#E6D3A3] opacity-85'
                                  : 'bg-white border-[#DFD4BE] hover:border-[#48826C] shadow-xs'
                              }`}
                            >
                              {/* Left: Member Profile + Name Tap Button */}
                              <button
                                type="button"
                                disabled={disabled}
                                onClick={() =>
                                  handleSelectMember(
                                    kid,
                                    verificationMode === 'camera' ? 'camera' : 'pin'
                                  )
                                }
                                className={`flex-1 min-w-0 min-h-[62px] px-3 py-2.5 text-left flex items-center gap-2.5 transition-colors ${
                                  disabled
                                    ? 'cursor-not-allowed'
                                    : 'hover:bg-[#F3EFE4] active:bg-[#E7F3EC] cursor-pointer'
                                }`}
                              >
                                <MemberAvatar member={kid} size="sm" />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-display font-bold text-base text-[#24342D] truncate">
                                      {kid.nickname}
                                    </span>
                                    {alreadyDone && (
                                      <CheckCircle2 className="w-4 h-4 text-[#48826C] shrink-0" />
                                    )}
                                    {missingUniform && !alreadyDone && (
                                      <Lock className="w-3.5 h-3.5 text-[#9A6B22] shrink-0" />
                                    )}
                                  </div>
                                  <p
                                    className={`text-[11px] truncate mt-0.5 ${
                                      alreadyDone
                                        ? 'font-semibold text-[#285C47]'
                                        : 'text-[#6E6759]'
                                    }`}
                                  >
                                    {alreadyDone
                                      ? isJustConfirmed
                                        ? 'เพิ่งเช็คอินสำเร็จ ✓'
                                        : 'เช็คอินแล้ว'
                                      : missingUniform
                                      ? 'ต้องตรวจชุดก่อน'
                                      : kid.fullName}
                                  </p>
                                </div>
                              </button>

                              {/* Right: Direct Camera Quick-Launch Button when Admin enabled camera */}
                              {cameraAllowed && !disabled && (
                                <button
                                  type="button"
                                  onClick={() => handleSelectMember(kid, 'camera')}
                                  aria-label={`ถ่ายภาพเช็คอินของ ${kid.nickname}`}
                                  title={`เปิดกล้องถ่ายภาพส่งของ ${kid.nickname}`}
                                  className="w-14 shrink-0 border-l border-[#DFD4BE] bg-[#F5F0E6] hover:bg-[#48826C] text-[#6B5A48] hover:text-white flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer"
                                >
                                  <Camera className="w-5 h-5" />
                                  <span className="text-[10px] font-display font-semibold">กล้อง</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* When BOTH methods are enabled, let kid switch between Name+PIN and Camera right here too */}
              {pinAllowed && cameraAllowed && (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#EAF5EE] border border-[#B6DACA]">
                  <button
                    type="button"
                    onClick={() => setActiveStepMethod('pin')}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs @tablet:text-sm font-display font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      activeStepMethod === 'pin'
                        ? 'bg-[#48826C] text-white shadow-xs'
                        : 'text-[#356653] hover:text-[#24342D]'
                    }`}
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>ยืนยันด้วยรหัส PIN</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveStepMethod('camera')}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs @tablet:text-sm font-display font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      activeStepMethod === 'camera'
                        ? 'bg-[#48826C] text-white shadow-xs'
                        : 'text-[#356653] hover:text-[#24342D]'
                    }`}
                  >
                    <Camera className="w-4 h-4" />
                    <span>ถ่ายภาพด้วยกล้อง</span>
                  </button>
                </div>
              )}

              {activeStepMethod === 'camera' && cameraAllowed ? (
                <CameraCheckInView
                  member={selectedMember}
                  action={action}
                  watermarkText={cameraWatermarkText}
                  frameStyle={cameraFrameStyle}
                  internetTimeOffsetMs={internetTimeOffsetMs}
                  internetTimeSynced={internetTimeSynced}
                  lineNotifyEnabled={lineNotifyEnabled}
                  isSubmitting={isSubmittingPhoto}
                  onConfirmPhoto={handleConfirmPhotoCheckIn}
                  onSwitchToPin={pinAllowed ? () => setActiveStepMethod('pin') : undefined}
                />
              ) : (
                <>
                  {/* Summary card before entering PIN */}
                  <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-4 flex flex-col items-center text-center">
                    <MemberAvatar member={selectedMember} size="md" className="mb-2" />
                    <p className="font-display font-bold text-lg text-[#4A2511]">
                      {selectedMember.nickname}{' '}
                      <span className="font-normal text-sm text-[#7C4D33]">
                        ({selectedMember.fullName})
                      </span>
                    </p>
                    <p className="text-xs text-[#7C4D33] mt-1">
                      {TEAM_META[selectedMember.team].name} · เวลาบันทึก {clock.timeString} น.
                    </p>

                    {lateInfo && activeFineConfig?.enabled ? (
                      <div className="mt-3 pt-3 border-t border-[#FDE68A] text-sm w-full">
                        {lateInfo.lateMinutes === 0 ? (
                          <p className="font-semibold text-[#15803D]">
                            {lateInfo.penaltyType === 'free_day'
                              ? `สถานะ: ตรงเวลา (ก่อน ${activeFineConfig.startTime} น.) ไม่ถูกหักวันฟรีเดย์`
                              : `สถานะ: ตรงเวลา (ก่อน ${activeFineConfig.startTime} น.) ไม่มีค่าปรับ`}
                          </p>
                        ) : lateInfo.penaltyType === 'free_day' ? (
                          <p className="font-semibold text-[#BE123C]">
                            สถานะ: เกินเวลา / ย้อนหลัง · สาย {lateInfo.lateMinutes} นาที · หักวันฟรีเดย์วันเสาร์อัตโนมัติ
                            (ไม่หักเงิน 0 บ.)
                            <span className="block text-xs font-normal text-[#7C4D33] mt-0.5">
                              (เริ่มหักตั้งแต่ {activeFineConfig.startTime} น. เป็นต้นไป ·
                              ไม่เสียค่าปรับเป็นเงิน)
                            </span>
                          </p>
                        ) : (
                          <p className="font-semibold text-[#BE123C]">
                            สถานะ: เกินเวลา / ย้อนหลัง · สาย {lateInfo.lateMinutes} นาที · ค่าปรับอัตโนมัติ{' '}
                            {lateInfo.fineAmount} บาท
                            <span className="block text-xs font-normal text-[#7C4D33] mt-0.5">
                              (เริ่มปรับตั้งแต่ {activeFineConfig.startTime} น. · นาทีละ{' '}
                              {lateInfo.perMinute} บ.
                              {lateInfo.cap > 0 ? ` · เพดานสูงสุด ${lateInfo.cap} บ.` : ''})
                            </span>
                          </p>
                        )}
                      </div>
                    ) : timing.hasRuleWindow ? (
                      <div className="mt-3 pt-3 border-t border-[#FDE68A] text-sm w-full">
                        {timing.isLateGrace ? (
                          <p className="font-semibold text-[#B45309]">
                            สถานะที่บันทึก: เกินเวลา / ย้อนหลัง (+{timing.lateMinutes} นาที หลัง {action.ruleEndTime} น.)
                          </p>
                        ) : (
                          <p className="font-semibold text-[#15803D]">
                            สถานะที่บันทึก: ตรงเวลา ({action.ruleWindowLabel ?? `ก่อน ${action.ruleEndTime} น.`})
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>

                  <PinPad
                    value={pin}
                    onChange={(val) => {
                      setError('');
                      setPin(val);
                    }}
                    errorMessage={error}
                    shakeKey={shakeKey}
                    label={
                      requiresCaretakerPin
                        ? 'กรอกรหัส PIN พี่เลี้ยงเพื่อยืนยันให้น้องเล็ก'
                        : `กรอกรหัส PIN 4 หลักของ ${selectedMember.nickname}`
                    }
                    helperText={
                      requiresCaretakerPin
                        ? 'วันอาทิตย์ช่วงเช้า ทีมน้องเล็กให้พี่เลี้ยงช่วยกดยืนยัน'
                        : 'ป้องกันเพื่อนกดแทน · รหัสจะถูกซ่อนเป็นจุด'
                    }
                  />
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
