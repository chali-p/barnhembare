import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Car,
  Check,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { ACTION_CATALOG, CREATOR_DEFAULT_PIN, isAdminOrCreatorPin, TEAM_META } from '../data/initialData';
import {
  ActionDefinition,
  ActionId,
  ActionPenaltyType,
  ActionPermission,
  ActionScheduleDayKey,
  BuiltInActionId,
  Caregiver,
  CustomAction,
  CustomActionScheduleType,
  Member,
  TeamId,
  VerificationMode,
} from '../types/routine';
import {
  BUILTIN_DEFAULT_FINE_CONFIG,
  BUILTIN_DEFAULT_SCHEDULE_DAYS,
  BUILTIN_DEFAULT_TIME_WINDOWS,
  customActionToDefinition,
  getBuiltInDefaultDayRuleNote,
  getCustomActionDefaultScheduleDays,
  resolveActionDefinition,
  resolveActionPenaltyType,
  resolveBuiltInFineConfig,
} from '../utils/scheduleEngine';
import { ActionDaySelector } from './ActionDaySelector';
import { ActionFineSelector } from './ActionFineSelector';
import { PinPad } from './PinPad';

interface CaregiverActionPermissionsTabProps {
  members: Member[];
  caregivers: Caregiver[];
  permissions: Record<string, ActionPermission>;
  customActions: CustomAction[];
  adminPin: string;
  onUpdatePermission: (actionId: ActionId, next: ActionPermission) => void;
  onUpdateCustomAction: (updated: CustomAction) => void;
  onDeleteCustomAction: (actionId: ActionId) => void;
  onOpenAddCustomAction: () => void;
  preUnlockedBy?: string;
  activeOffHoursCount?: number;
  onOpenOffHours?: () => void;
}

const TEAM_ORDER: TeamId[] = ['elder', 'senior', 'junior'];

export const CaregiverActionPermissionsTab: React.FC<CaregiverActionPermissionsTabProps> = ({
  members,
  caregivers,
  permissions,
  customActions,
  adminPin,
  onUpdatePermission,
  onUpdateCustomAction,
  onDeleteCustomAction,
  onOpenAddCustomAction,
  preUnlockedBy,
  activeOffHoursCount = 0,
  onOpenOffHours,
}) => {
  const [unlocked, setUnlocked] = useState(Boolean(preUnlockedBy));
  const [unlockedBy, setUnlockedBy] = useState(preUnlockedBy ?? '');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (preUnlockedBy) {
      setUnlocked(true);
      setUnlockedBy(preUnlockedBy);
    }
  }, [preUnlockedBy]);

  // Inline edit state
  const [editingActionId, setEditingActionId] = useState<ActionId | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStartTime, setEditStartTime] = useState('08:00');
  const [editEndTime, setEditEndTime] = useState('20:00');
  const [editTimeWindowLabel, setEditTimeWindowLabel] = useState('');
  const [editScheduleType, setEditScheduleType] = useState<CustomActionScheduleType>('everyday');
  const [editScheduleDays, setEditScheduleDays] = useState<ActionScheduleDayKey[] | undefined>(
    undefined
  );
  const [editFineEnabled, setEditFineEnabled] = useState(false);
  const [editPenaltyType, setEditPenaltyType] = useState<ActionPenaltyType>('none');
  const [editFineStartTime, setEditFineStartTime] = useState('07:21');
  const [editFinePerMinute, setEditFinePerMinute] = useState(5);
  const [editFineCap, setEditFineCap] = useState(0);
  const [editError, setEditError] = useState('');
  const [confirmDeleteActionId, setConfirmDeleteActionId] = useState<ActionId | null>(null);

  useEffect(() => {
    if (unlocked || pin.length !== 4) return;
    const matchedCaregiver = caregivers.find((c) => c.pin === pin);
    if (isAdminOrCreatorPin(pin, adminPin) || matchedCaregiver) {
      setUnlocked(true);
      setUnlockedBy(
        pin === CREATOR_DEFAULT_PIN
          ? 'ผู้สร้าง'
          : matchedCaregiver
          ? matchedCaregiver.nickname
          : 'แอดมิน'
      );
      setPin('');
      setPinError('');
    } else {
      setPinError('รหัส PIN พี่เลี้ยงหรือแอดมินไม่ถูกต้อง');
      setShakeKey((k) => k + 1);
      const t = window.setTimeout(() => setPin(''), 300);
      return () => window.clearTimeout(t);
    }
  }, [pin, unlocked, caregivers, adminPin]);

  const allActionDefinitions: ActionDefinition[] = useMemo(() => {
    const builtIns = (Object.keys(ACTION_CATALOG) as BuiltInActionId[])
      .filter((id) => id !== 'deposit_charge')
      .map((id) => resolveActionDefinition(ACTION_CATALOG[id], permissions[id]));
    const customs = customActions.map(customActionToDefinition);
    return [...customs, ...builtIns];
  }, [customActions, permissions]);

  const getPermissionOrDefault = (actionId: ActionId): ActionPermission =>
    permissions[actionId] ?? {
      actionId,
      mode: 'team',
      allowedTeams: ['elder', 'senior', 'junior'],
      allowedMemberIds: [],
      verificationMode: 'pin',
    };

  const switchPermissionMode = (actionId: ActionId, mode: 'team' | 'individual') => {
    const current = getPermissionOrDefault(actionId);
    if (mode === 'individual' && current.mode === 'team') {
      const seededIds = members
        .filter((m) => current.allowedTeams.includes(m.team))
        .map((m) => m.id);
      onUpdatePermission(actionId, {
        ...current,
        mode: 'individual',
        allowedMemberIds: seededIds,
      });
    } else {
      onUpdatePermission(actionId, {
        ...current,
        mode,
      });
    }
  };

  const togglePermissionTeam = (actionId: ActionId, team: TeamId) => {
    const current = getPermissionOrDefault(actionId);
    const exists = current.allowedTeams.includes(team);
    const nextTeams = exists
      ? current.allowedTeams.filter((t) => t !== team)
      : [...current.allowedTeams, team];
    onUpdatePermission(actionId, {
      ...current,
      mode: 'team',
      allowedTeams: nextTeams,
    });
  };

  const togglePermissionMember = (actionId: ActionId, memberId: string) => {
    const current = getPermissionOrDefault(actionId);
    const exists = current.allowedMemberIds.includes(memberId);
    const nextIds = exists
      ? current.allowedMemberIds.filter((id) => id !== memberId)
      : [...current.allowedMemberIds, memberId];
    onUpdatePermission(actionId, {
      ...current,
      mode: 'individual',
      allowedMemberIds: nextIds,
    });
  };

  const setVerificationMode = (actionId: ActionId, mode: VerificationMode) => {
    const current = getPermissionOrDefault(actionId);
    onUpdatePermission(actionId, {
      ...current,
      verificationMode: mode,
    });
  };

  const startEditAction = (def: ActionDefinition) => {
    setEditError('');
    setConfirmDeleteActionId(null);
    if (def.isCustom) {
      const ca = customActions.find((item) => item.id === def.id);
      if (!ca) return;
      setEditingActionId(ca.id);
      setEditLabel(ca.label);
      setEditDescription(ca.description);
      setEditStartTime(ca.startTime);
      setEditEndTime(ca.endTime);
      setEditScheduleType(ca.scheduleType);
      setEditScheduleDays(ca.scheduleDays);
      setEditTimeWindowLabel('');
      const pType = resolveActionPenaltyType(ca.fineEnabled, ca.penaltyType);
      setEditFineEnabled(pType !== 'none');
      setEditPenaltyType(pType);
      setEditFineStartTime(ca.fineStartTime || ca.endTime);
      setEditFinePerMinute(ca.finePerMinute ?? 5);
      setEditFineCap(ca.fineCap ?? 0);
    } else {
      const builtInId = def.id as BuiltInActionId;
      const perm = permissions[builtInId];
      const defaultTimes = BUILTIN_DEFAULT_TIME_WINDOWS[builtInId] ?? {
        startTime: '08:00',
        endTime: '20:00',
      };
      const resolvedFine = resolveBuiltInFineConfig(builtInId, perm);
      setEditingActionId(builtInId);
      setEditLabel(perm?.customLabel || ACTION_CATALOG[builtInId].label);
      setEditDescription(perm?.customDescription || ACTION_CATALOG[builtInId].description);
      setEditStartTime(perm?.customStartTime || defaultTimes.startTime);
      setEditEndTime(perm?.customEndTime || defaultTimes.endTime);
      setEditTimeWindowLabel(
        perm?.customTimeWindowLabel || ACTION_CATALOG[builtInId].timeWindowLabel
      );
      setEditScheduleType('everyday');
      setEditScheduleDays(perm?.customScheduleDays);
      setEditFineEnabled(resolvedFine.enabled);
      setEditPenaltyType(resolvedFine.penaltyType);
      setEditFineStartTime(resolvedFine.startTime);
      setEditFinePerMinute(resolvedFine.perMinute);
      setEditFineCap(resolvedFine.cap);
    }
  };

  const cancelEditAction = () => {
    setEditingActionId(null);
    setEditError('');
  };

  const saveEditAction = (def: ActionDefinition) => {
    const trimmedLabel = editLabel.trim();
    const trimmedDesc = editDescription.trim();
    const start = editStartTime.trim();
    const end = editEndTime.trim();
    const fineStart = editFineStartTime.trim();
    const finePerMin = Math.min(500, Math.max(1, Math.round(editFinePerMinute || 5)));
    const fineCap = Math.min(5000, Math.max(0, Math.round(editFineCap || 0)));

    if (!trimmedLabel) {
      setEditError('กรุณากรอกชื่อปุ่มคำสั่ง');
      return;
    }
    if (!/^[0-2][0-9]:[0-5][0-9]$/.test(start) || !/^[0-2][0-9]:[0-5][0-9]$/.test(end)) {
      setEditError('กรุณาระบุเวลาเริ่มและเวลาสิ้นสุดให้ถูกต้อง (เช่น 08:00)');
      return;
    }
    if (editPenaltyType !== 'none' && !/^[0-2][0-9]:[0-5][0-9]$/.test(fineStart)) {
      setEditError('กรุณาระบุเวลาเริ่มบทลงโทษให้ถูกต้อง (เช่น 07:21)');
      return;
    }

    if (def.isCustom) {
      const orig = customActions.find((item) => item.id === def.id);
      if (!orig) return;
      onUpdateCustomAction({
        ...orig,
        label: trimmedLabel.slice(0, 80),
        description: trimmedDesc.slice(0, 160),
        startTime: start,
        endTime: end,
        scheduleType: editScheduleType,
        scheduleDays: editScheduleDays,
        fineEnabled: editPenaltyType !== 'none',
        penaltyType: editPenaltyType,
        fineStartTime: fineStart,
        finePerMinute: finePerMin,
        fineCap,
      });
    } else {
      const builtInId = def.id as BuiltInActionId;
      const currentPerm = getPermissionOrDefault(builtInId);
      const base = ACTION_CATALOG[builtInId];
      const defaultTimes = BUILTIN_DEFAULT_TIME_WINDOWS[builtInId];
      const defaultFine = BUILTIN_DEFAULT_FINE_CONFIG[builtInId];
      const trimmedTimeLabel = editTimeWindowLabel.trim();

      const timesChanged = start !== defaultTimes.startTime || end !== defaultTimes.endTime;
      const autoTimeLabel =
        trimmedTimeLabel && trimmedTimeLabel !== base.timeWindowLabel
          ? trimmedTimeLabel.slice(0, 80)
          : timesChanged
          ? `${start}–${end} น.`
          : undefined;

      const fineChanged =
        editPenaltyType !== defaultFine.penaltyType ||
        fineStart !== defaultFine.startTime ||
        finePerMin !== defaultFine.perMinute ||
        fineCap !== defaultFine.cap;

      onUpdatePermission(builtInId, {
        ...currentPerm,
        customLabel: trimmedLabel !== base.label ? trimmedLabel.slice(0, 100) : undefined,
        customDescription:
          trimmedDesc && trimmedDesc !== base.description ? trimmedDesc.slice(0, 200) : undefined,
        customStartTime: timesChanged ? start : undefined,
        customEndTime: timesChanged ? end : undefined,
        customTimeWindowLabel: autoTimeLabel,
        customScheduleDays: editScheduleDays,
        customFineEnabled: fineChanged ? editPenaltyType !== 'none' : undefined,
        customPenaltyType: fineChanged ? editPenaltyType : undefined,
        customFineStartTime: fineChanged ? fineStart : undefined,
        customFinePerMinute: fineChanged ? finePerMin : undefined,
        customFineCap: fineChanged ? fineCap : undefined,
      });
    }

    setEditingActionId(null);
    setEditError('');
  };

  const resetBuiltInAction = (actionId: BuiltInActionId) => {
    const currentPerm = getPermissionOrDefault(actionId);
    onUpdatePermission(actionId, {
      actionId: currentPerm.actionId,
      allowedTeams: currentPerm.allowedTeams,
      mode: currentPerm.mode,
      allowedMemberIds: currentPerm.allowedMemberIds,
      verificationMode: currentPerm.verificationMode,
    });
    setEditingActionId(null);
    setEditError('');
  };

  if (!unlocked) {
    return (
      <div className="max-w-sm mx-auto py-4 space-y-5 text-center">
        <div className="space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FDF2F8] border-2 border-[#F9A8D4] text-[#DB2777] flex items-center justify-center mx-auto">
            <SlidersHorizontal className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511]">
            ตั้งค่าสิทธิ์ปุ่มคำสั่งทั้งหมด (สำหรับพี่เลี้ยงทุกคน)
          </h3>
          <p className="text-xs text-[#7C4D33]">
            กรอกรหัส PIN พี่เลี้ยง 4 หลักของท่าน เพื่อแก้ไขสิทธิ์ ชื่อปุ่ม ข้อความ และช่วงเวลาของทุกปุ่มคำสั่ง
          </p>
        </div>

        <PinPad
          value={pin}
          shakeKey={shakeKey}
          onChange={(next) => {
            setPin(next);
            setPinError('');
          }}
          errorMessage={pinError}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#FDF2F8] border-2 border-[#FBCFE8] p-3.5 @tablet:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-[#DB2777] shrink-0" />
              <span>สิทธิ์ปุ่มคำสั่งทั้งหมด ({allActionDefinitions.length} ปุ่ม)</span>
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] text-[11px] font-semibold">
              <ShieldCheck className="w-3 h-3" />
              <span>ปลดล็อกโดย {unlockedBy}</span>
            </span>
          </div>
          <p className="text-xs text-[#7C4D33] mt-0.5">
            พี่เลี้ยงทุกคนสามารถเปลี่ยนสิทธิ์ทีม/รายบุคคล วิธียืนยัน ข้อความ และช่วงเวลาของทุกปุ่มได้ทันที (บันทึกอัตโนมัติ)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenOffHours && (
            <button
              type="button"
              onClick={onOpenOffHours}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Car className="w-3.5 h-3.5" />
              <span>นอกเวลางาน</span>
              {activeOffHoursCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-white/25 text-white text-[10px] font-bold">
                  {activeOffHoursCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAddCustomAction}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>เพิ่มปุ่มคำสั่ง</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setUnlocked(false);
              setUnlockedBy('');
              setEditingActionId(null);
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFF1F2] border border-[#FBCFE8] text-[#7C4D33] font-semibold text-xs inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>ล็อก</span>
          </button>
        </div>
      </div>

      {/* Action Cards Grid */}
      <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3.5">
        {allActionDefinitions.map((def) => {
          const actionId = def.id;
          const perm = getPermissionOrDefault(actionId);

          return (
            <div
              key={actionId}
              className={`bg-white border-2 rounded-2xl p-3.5 @tablet:p-4 space-y-3 ${
                def.isCustom ? 'border-[#F9A8D4]' : 'border-[#FCE7F3]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511]">
                    {def.label}
                  </h4>
                  <p className="text-[11px] font-medium text-[#DB2777] mt-0.5 tabular-nums">
                    {def.isCustom ? 'ปุ่มที่สร้างเพิ่ม · ' : ''}
                    {def.timeWindowLabel}
                  </p>
                  {def.scheduleDaysLabel && (
                    <p className="text-[11px] font-semibold text-[#9D174D] mt-0.5">
                      เปิดวัน: {def.scheduleDaysLabel}
                    </p>
                  )}
                  {def.fineConfig?.enabled && (
                    <p
                      className={`text-[11px] font-semibold mt-0.5 tabular-nums ${
                        def.fineConfig.penaltyType === 'free_day'
                          ? 'text-[#BE123C]'
                          : 'text-[#B45309]'
                      }`}
                    >
                      {def.fineConfig.penaltyType === 'free_day'
                        ? `หักวันฟรีเดย์ตั้งแต่ ${def.fineConfig.startTime} น. (ไม่หักเงิน)`
                        : `ปรับเงินตั้งแต่ ${def.fineConfig.startTime} น. · ${def.fineConfig.perMinute} บ./นาที${
                            def.fineConfig.cap > 0 ? ` (เพดาน ${def.fineConfig.cap} บ.)` : ''
                          }`}
                    </p>
                  )}
                  {def.description && (
                    <p className="text-[11px] text-[#7C4D33] mt-0.5 leading-snug">
                      {def.description}
                    </p>
                  )}
                </div>

                {/* Edit Button + Mode Toggle + Delete for Custom */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      editingActionId === actionId ? cancelEditAction() : startEditAction(def)
                    }
                    className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      editingActionId === actionId
                        ? 'bg-[#DB2777] border-[#DB2777] text-white'
                        : 'bg-[#FFFBEB] hover:bg-[#FEF3C7] border-[#FDE68A] text-[#92400E]'
                    }`}
                  >
                    <Edit3 className="w-3 h-3 shrink-0" />
                    <span>แก้ไข</span>
                  </button>

                  <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[#FDF2F8] border border-[#FCE7F3]">
                    <button
                      type="button"
                      onClick={() => switchPermissionMode(actionId, 'team')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                        perm.mode === 'team' ? 'bg-[#F472B6] text-white' : 'text-[#7C4D33]'
                      }`}
                    >
                      ตามทีม
                    </button>
                    <button
                      type="button"
                      onClick={() => switchPermissionMode(actionId, 'individual')}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                        perm.mode === 'individual' ? 'bg-[#F472B6] text-white' : 'text-[#7C4D33]'
                      }`}
                    >
                      รายบุคคล
                    </button>
                  </div>

                  {def.isCustom &&
                    (confirmDeleteActionId === actionId ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCustomAction(actionId);
                            setConfirmDeleteActionId(null);
                          }}
                          className="min-h-[32px] px-2 rounded-xl bg-[#BE123C] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          ลบ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteActionId(null)}
                          className="min-h-[32px] px-2 rounded-xl bg-[#FDF2F8] text-[#7C4D33] text-[11px] font-semibold cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteActionId(actionId)}
                        aria-label={`ลบปุ่ม ${def.shortLabel}`}
                        className="min-h-[32px] min-w-[32px] rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#BE123C] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ))}
                </div>
              </div>

              {/* Inline Edit Panel */}
              {editingActionId === actionId && (
                <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FDE68A] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-xs text-[#92400E] inline-flex items-center gap-1.5">
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>แก้ไขรายละเอียดข้อความและช่วงเวลา</span>
                    </span>
                    {!def.isCustom &&
                      (perm.customLabel ||
                        perm.customDescription ||
                        perm.customStartTime ||
                        perm.customEndTime ||
                        perm.customTimeWindowLabel ||
                        Array.isArray(perm.customScheduleDays) ||
                        perm.customFineEnabled !== undefined ||
                        perm.customPenaltyType !== undefined ||
                        perm.customFineStartTime ||
                        perm.customFinePerMinute !== undefined ||
                        perm.customFineCap !== undefined) && (
                        <button
                          type="button"
                          onClick={() => resetBuiltInAction(actionId as BuiltInActionId)}
                          className="text-[11px] font-semibold text-[#9D174D] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>คืนค่าเริ่มต้น</span>
                        </button>
                      )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                      ชื่อปุ่มคำสั่ง
                    </label>
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      maxLength={def.isCustom ? 80 : 100}
                      placeholder="ระบุชื่อปุ่มคำสั่ง"
                      className="w-full h-9 px-3 rounded-xl bg-white border border-[#FBCFE8] text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                      รายละเอียด / ข้อความอธิบาย
                    </label>
                    <textarea
                      rows={2}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      maxLength={def.isCustom ? 160 : 200}
                      placeholder="ระบุรายละเอียดข้อความที่จะแสดงบนปุ่ม"
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#FBCFE8] text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6] resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                        เวลาเริ่มเปิดปุ่ม
                      </label>
                      <input
                        type="time"
                        value={editStartTime}
                        onChange={(e) => {
                          const nextStart = e.target.value;
                          setEditStartTime(nextStart);
                          if (!def.isCustom && nextStart && editEndTime) {
                            setEditTimeWindowLabel(`${nextStart}–${editEndTime} น.`);
                          }
                        }}
                        className="w-full h-9 px-2.5 rounded-xl bg-white border border-[#FBCFE8] font-mono text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                        เวลาปิดปุ่ม
                      </label>
                      <input
                        type="time"
                        value={editEndTime}
                        onChange={(e) => {
                          const nextEnd = e.target.value;
                          setEditEndTime(nextEnd);
                          if (!def.isCustom && editStartTime && nextEnd) {
                            setEditTimeWindowLabel(`${editStartTime}–${nextEnd} น.`);
                          }
                        }}
                        className="w-full h-9 px-2.5 rounded-xl bg-white border border-[#FBCFE8] font-mono text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                      />
                    </div>
                  </div>

                  <ActionDaySelector
                    value={editScheduleDays}
                    defaultDays={
                      def.isCustom
                        ? getCustomActionDefaultScheduleDays(editScheduleType)
                        : BUILTIN_DEFAULT_SCHEDULE_DAYS[actionId as BuiltInActionId] ?? []
                    }
                    defaultHint={def.isCustom ? 'ตามช่วงเวลาที่เลือก' : 'ค่าเริ่มต้นระบบ'}
                    systemRuleNote={
                      def.isCustom
                        ? undefined
                        : getBuiltInDefaultDayRuleNote(actionId as BuiltInActionId)
                    }
                    onChange={setEditScheduleDays}
                  />

                  <ActionFineSelector
                    enabled={editFineEnabled}
                    penaltyType={editPenaltyType}
                    fineStartTime={editFineStartTime}
                    perMinute={editFinePerMinute}
                    cap={editFineCap}
                    buttonStartTime={editStartTime}
                    buttonEndTime={editEndTime}
                    isAlwaysAvailable={def.isCustom && editScheduleType === 'always'}
                    onChange={(next) => {
                      setEditFineEnabled(next.enabled);
                      setEditPenaltyType(next.penaltyType);
                      setEditFineStartTime(next.fineStartTime);
                      setEditFinePerMinute(next.perMinute);
                      setEditFineCap(next.cap);
                    }}
                  />

                  {def.isCustom ? (
                    <div>
                      <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                        รูปแบบการแสดงเวลา
                      </label>
                      <select
                        value={editScheduleType}
                        onChange={(e) =>
                          setEditScheduleType(e.target.value as CustomActionScheduleType)
                        }
                        className="w-full h-9 px-3 rounded-xl bg-white border border-[#FBCFE8] text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                      >
                        <option value="everyday">ทุกวันตามเวลาที่กำหนด</option>
                        <option value="school_weekdays">เฉพาะวันเรียนปกติ</option>
                        <option value="weekends_holidays">เฉพาะวันหยุด / เสาร์-อาทิตย์</option>
                        <option value="always">แสดงตลอด 24 ชม.</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                        ข้อความแสดงช่วงเวลา
                      </label>
                      <input
                        type="text"
                        value={editTimeWindowLabel}
                        onChange={(e) => setEditTimeWindowLabel(e.target.value)}
                        maxLength={80}
                        placeholder="เช่น 18:30–21:00 น."
                        className="w-full h-9 px-3 rounded-xl bg-white border border-[#FBCFE8] text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                      />
                    </div>
                  )}

                  {editError && (
                    <p className="text-xs font-semibold text-[#BE123C]">{editError}</p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={cancelEditAction}
                      className="min-h-[34px] px-3 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#FCE7F3] text-xs font-semibold text-[#7C4D33] cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEditAction(def)}
                      className="min-h-[34px] px-3.5 rounded-xl bg-[#F472B6] hover:bg-[#EC4899] text-white text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>บันทึกการแก้ไข</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Verification Method Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                <span className="text-[11px] font-display font-semibold text-[#7C4D33] inline-flex items-center gap-1">
                  <Camera className="w-3 h-3 text-[#DB2777]" />
                  <span>วิธียืนยัน:</span>
                </span>
                <div className="flex flex-wrap items-center gap-0.5 p-0.5 rounded-lg bg-white border border-[#FBCFE8]">
                  {(
                    [
                      { id: 'no_pin', label: 'กดชื่อ/NO-PIN', Icon: UserCheck },
                      { id: 'pin', label: 'กดชื่อ/PIN', Icon: KeyRound },
                      { id: 'both', label: 'ชื่อ + กล้อง', Icon: Sparkles },
                      { id: 'camera', label: 'กล้องเท่านั้น', Icon: Camera },
                    ] as {
                      id: VerificationMode;
                      label: string;
                      Icon: React.ComponentType<{ className?: string }>;
                    }[]
                  ).map(({ id, label, Icon }) => {
                    const currentVerif: VerificationMode = perm.verificationMode ?? 'pin';
                    const active = currentVerif === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setVerificationMode(actionId, id)}
                        className={`px-2 py-1 rounded-md text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#F472B6] text-white'
                            : 'text-[#7C4D33] hover:text-[#4A2511]'
                        }`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Team vs Individual Permission Controls */}
              {perm.mode === 'team' ? (
                <div className="grid grid-cols-3 gap-2">
                  {TEAM_ORDER.map((team) => {
                    const checked = perm.allowedTeams.includes(team);
                    return (
                      <button
                        key={team}
                        type="button"
                        onClick={() => togglePermissionTeam(actionId, team)}
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border-2 text-xs font-display font-semibold transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#FDF2F8] border-[#F472B6] text-[#9D174D]'
                            : 'bg-white border-[#FCE7F3] text-[#7C4D33]/70 hover:border-[#FBCFE8]'
                        }`}
                      >
                        {checked ? '✓ ' : ''}
                        {TEAM_META[team].shortName}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-[#7C4D33]">
                      เลือกเฉพาะน้องที่มีสิทธิ์กดปุ่มนี้ ({perm.allowedMemberIds.length}/{members.length} คน)
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePermission(actionId, {
                            ...perm,
                            mode: 'individual',
                            allowedMemberIds: members.map((m) => m.id),
                          })
                        }
                        className="text-xs font-semibold text-[#DB2777] hover:underline cursor-pointer"
                      >
                        เลือกทุกคน
                      </button>
                      <span className="text-[#F9A8D4]" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePermission(actionId, {
                            ...perm,
                            mode: 'individual',
                            allowedMemberIds: [],
                          })
                        }
                        className="text-xs font-semibold text-[#7C4D33] hover:underline cursor-pointer"
                      >
                        ล้างทั้งหมด
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => {
                      const checked = perm.allowedMemberIds.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => togglePermissionMember(actionId, m.id)}
                          className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[#F472B6] border-[#F472B6] text-white'
                              : 'bg-[#FFFBEB] border-[#FDE68A] text-[#4A2511] hover:bg-[#FEF3C7]'
                          }`}
                        >
                          {checked ? '✓ ' : ''}
                          {m.nickname}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
