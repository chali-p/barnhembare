import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Camera,
  Car,
  Check,
  Coins,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  ACTION_CATALOG,
  CREATOR_DEFAULT_PIN,
  isAdminOrCreatorPin,
  TEAM_META,
} from '../data/initialData';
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
  ACTION_SETTINGS_ZONE_LIST,
  ActionSettingsZone,
  ActiveScheduleMode,
  BUILTIN_DEFAULT_FINE_CONFIG,
  BUILTIN_DEFAULT_TIME_WINDOWS,
  classifyActionSettingsZones,
  customActionToDefinition,
  getActionSchoolPeriod,
  getBuiltInDefaultDayRuleNote,
  isBuiltInActionEnabled,
  isCustomActionEnabled,
  resolveActionDefinition,
  resolveActionPenaltyType,
  resolveBuiltInFineConfig,
  sanitizeActionScheduleDays,
  SCHOOL_PERIOD_GROUPS,
  SchoolTimePeriod,
} from '../utils/scheduleEngine';
import { ActionFineSelector } from './ActionFineSelector';
import { ActionScheduleDaysSelector } from './ActionScheduleDaysSelector';
import { PinPad } from './PinPad';

interface CaregiverActionPermissionsTabProps {
  members: Member[];
  caregivers: Caregiver[];
  permissions: Record<string, ActionPermission>;
  customActions: CustomAction[];
  adminPin: string;
  isHolidayMode?: boolean;
  activeScheduleMode?: ActiveScheduleMode;
  onUpdatePermission: (actionId: ActionId, next: ActionPermission) => void;
  onUpdateCustomAction: (updated: CustomAction) => void;
  onDeleteCustomAction: (actionId: ActionId) => void;
  onOpenAddCustomAction: (activeZone?: 'school' | 'holiday') => void;
  preUnlockedBy?: string;
  activeOffHoursCount?: number;
  onOpenOffHours?: () => void;
}

const TEAM_ORDER: TeamId[] = ['elder', 'senior', 'junior'];
const SCHOOL_PERIOD_ORDER: SchoolTimePeriod[] = ['morning', 'evening', 'night'];

export const CaregiverActionPermissionsTab: React.FC<CaregiverActionPermissionsTabProps> = ({
  members,
  caregivers,
  permissions,
  customActions,
  adminPin,
  isHolidayMode = false,
  activeScheduleMode,
  onUpdatePermission,
  onUpdateCustomAction,
  onDeleteCustomAction,
  onOpenAddCustomAction,
  preUnlockedBy,
  activeOffHoursCount = 0,
  onOpenOffHours,
}) => {
  const resolvedInitialZone: ActionSettingsZone =
    activeScheduleMode ?? (isHolidayMode ? 'holiday' : 'school');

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

  const [zoneFilter, setZoneFilter] = useState<ActionSettingsZone>(resolvedInitialZone);
  const [schoolPeriodFilter, setSchoolPeriodFilter] = useState<SchoolTimePeriod | 'all'>('all');

  useEffect(() => {
    setZoneFilter(activeScheduleMode ?? (isHolidayMode ? 'holiday' : 'school'));
  }, [activeScheduleMode, isHolidayMode]);

  useEffect(() => {
    if (unlocked || pin.length !== 4) return;
    const matchedCaregiver = caregivers.find((c) => (c.pin ?? '').trim() === pin);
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
    return [...builtIns, ...customs];
  }, [customActions, permissions]);

  const customActionMap = useMemo(
    () => new Map(customActions.map((ca) => [ca.id, ca])),
    [customActions]
  );

  const actionsByZone = useMemo(() => {
    const grouped: Record<ActionSettingsZone, ActionDefinition[]> = {
      school: [],
      holiday: [],
      weekend: [],
    };
    for (const def of allActionDefinitions) {
      const zones = classifyActionSettingsZones(
        def,
        def.isCustom ? customActionMap.get(def.id) : undefined,
        permissions[def.id]
      );
      for (const zone of zones) {
        grouped[zone].push(def);
      }
    }
    return grouped;
  }, [allActionDefinitions, customActionMap, permissions]);

  // Group school actions into Morning / Evening / Night (+ Always custom) matching kid zone!
  const schoolGroupedSections = useMemo(() => {
    if (zoneFilter !== 'school') return [];
    const sections: {
      id: SchoolTimePeriod | 'always';
      emoji: string;
      label: string;
      timeHint: string;
      items: ActionDefinition[];
    }[] = SCHOOL_PERIOD_ORDER.map((periodId) => ({
      id: periodId,
      emoji: SCHOOL_PERIOD_GROUPS[periodId].emoji,
      label: SCHOOL_PERIOD_GROUPS[periodId].label,
      timeHint: SCHOOL_PERIOD_GROUPS[periodId].timeHint,
      items: [],
    }));
    const alwaysItems: ActionDefinition[] = [];

    for (const def of actionsByZone.school) {
      const ca = def.isCustom ? customActionMap.get(def.id) : undefined;
      const p = getActionSchoolPeriod(def, ca);
      if (p === 'always') {
        alwaysItems.push(def);
      } else {
        const target = sections.find((s) => s.id === p);
        if (target) target.items.push(def);
      }
    }

    if (alwaysItems.length > 0) {
      sections.push({
        id: 'always',
        emoji: '✨',
        label: 'ปุ่มเพิ่มเติมที่แสดงตลอด 24 ชม.',
        timeHint: 'แสดงทุกช่วงเวลา',
        items: alwaysItems,
      });
    }
    return sections;
  }, [zoneFilter, actionsByZone.school, customActionMap]);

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

  const isActionEnabled = (def: ActionDefinition): boolean => {
    if (def.isCustom) {
      const ca = customActionMap.get(def.id);
      return ca ? isCustomActionEnabled(ca, permissions) : permissions[def.id]?.enabled !== false;
    }
    return isBuiltInActionEnabled(def.id as BuiltInActionId, permissions);
  };

  const handleToggleActionEnabled = (def: ActionDefinition) => {
    const nextEnabled = !isActionEnabled(def);
    const currentPerm = getPermissionOrDefault(def.id);
    onUpdatePermission(def.id, {
      ...currentPerm,
      enabled: nextEnabled,
    });
    if (def.isCustom) {
      const ca = customActionMap.get(def.id);
      if (ca) {
        onUpdateCustomAction({
          ...ca,
          enabled: nextEnabled,
        });
      }
    }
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
      setEditScheduleDays(sanitizeActionScheduleDays(ca.scheduleDays));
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
        perm?.customTimeWindowLabel ||
          def.ruleWindowLabel ||
          ACTION_CATALOG[builtInId].timeWindowLabel
      );
      setEditScheduleType('everyday');
      setEditScheduleDays(sanitizeActionScheduleDays(perm?.customScheduleDays));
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
    const cleanScheduleDays = sanitizeActionScheduleDays(editScheduleDays);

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
        scheduleDays: cleanScheduleDays,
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
        customScheduleDays: cleanScheduleDays,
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
      enabled: currentPerm.enabled,
    });
    setEditingActionId(null);
    setEditError('');
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto py-4 space-y-5 text-center">
        <div className="space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#EAF5EE] border-2 border-[#B6DACA] text-[#48826C] flex items-center justify-center mx-auto">
            <SlidersHorizontal className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-base @tablet:text-lg text-[#24342D]">
            ตั้งค่าปุ่มคำสั่งทั้งหมด (พี่เลี้ยงแก้ไขได้ทุกคน)
          </h3>
          <p className="text-xs text-[#586960]">
            กรอกรหัส PIN 4 หลักของพี่เลี้ยงท่านใดก็ได้ (หรือผู้จัดการ) เพื่อแก้ไขเวลา วันใช้งาน บทลงโทษ และสิทธิ์ปุ่มคำสั่ง
          </p>
          {caregivers.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              {caregivers.map((cg) => (
                <span
                  key={cg.id}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EAF5EE] border border-[#B6DACA] text-[#2E5E4B] text-[11px] font-display font-semibold"
                >
                  <span>{cg.emoji}</span>
                  <span>{cg.nickname}</span>
                </span>
              ))}
            </div>
          )}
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

  const activeZoneMeta =
    ACTION_SETTINGS_ZONE_LIST.find((z) => z.id === zoneFilter) ?? ACTION_SETTINGS_ZONE_LIST[0];
  const zoneDefs = actionsByZone[zoneFilter];
  const enabledCount = zoneDefs.filter(isActionEnabled).length;
  const currentModeBadge =
    resolvedInitialZone === 'weekend'
      ? 'หน้าเด็กกำลังใช้: วันหยุดสุดสัปดาห์'
      : resolvedInitialZone === 'holiday'
      ? 'หน้าเด็กกำลังใช้: วันหยุด'
      : 'หน้าเด็กกำลังใช้: วันไปโรงเรียน';

  const renderActionCard = (def: ActionDefinition) => {
    const actionId = def.id;
    const perm = getPermissionOrDefault(actionId);
    const isEnabled = isActionEnabled(def);
    const ruleDisplayTime = def.ruleWindowLabel || def.timeWindowLabel;
    const daySummaryLabel = def.scheduleDaysLabel
      ? def.scheduleDaysLabel
      : actionId === 'friday_phone'
      ? 'เฉพาะวันศุกร์'
      : zoneFilter === 'school'
      ? 'ตามโหมดวันไปโรงเรียน'
      : zoneFilter === 'weekend'
      ? 'ตามโหมดวันหยุดสุดสัปดาห์'
      : 'ตามโหมดวันหยุด';

    const fineSummaryLabel = def.fineConfig?.enabled
      ? def.fineConfig.penaltyType === 'free_day'
        ? `หักฟรีเดย์ตั้งแต่ ${def.fineConfig.startTime} น.`
        : `ปรับ ${def.fineConfig.perMinute} บ./นาที ตั้งแต่ ${def.fineConfig.startTime} น.${
            def.fineConfig.cap > 0 ? ` (เพดาน ${def.fineConfig.cap} บ.)` : ''
          }`
      : 'ไม่มีค่าปรับสาย';

    return (
      <div
        key={actionId}
        className={`border-2 rounded-3xl overflow-hidden flex flex-col transition-all ${
          !isEnabled
            ? 'bg-slate-50 border-slate-200 opacity-80'
            : 'bg-white border-[#B7E4CE] shadow-[0_6px_18px_rgba(14,90,68,0.06)]'
        }`}
      >
        {/* Kid-Zone Style Top Header Banner */}
        <div
          className={`px-3.5 py-3 border-b flex flex-wrap items-start justify-between gap-2 ${
            !isEnabled
              ? 'bg-slate-100 border-slate-200 text-slate-600'
              : 'bg-[#E8F8F0] border-[#B7E4CE] text-[#1D2D26]'
          }`}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={isEnabled}
                aria-label={`${isEnabled ? 'ปิด' : 'เปิด'}ใช้งานปุ่ม ${def.shortLabel}`}
                onClick={() => handleToggleActionEnabled(def)}
                className={`min-h-[28px] px-2.5 py-0.5 rounded-xl border text-[11px] font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                  isEnabled
                    ? 'bg-[#48826C] border-[#48826C] text-white hover:opacity-90'
                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                    isEnabled ? 'bg-white border-white text-[#48826C]' : 'bg-white border-slate-400'
                  }`}
                >
                  {isEnabled && <Check className="w-2.5 h-2.5" />}
                </span>
                <span>{isEnabled ? 'เปิดใช้งาน' : 'ปิดปุ่ม'}</span>
              </button>
              <h4 className="font-display font-bold text-sm @tablet:text-base text-[#1D2D26] leading-snug">
                {def.label}
              </h4>
            </div>

            <div className="text-xs font-semibold text-[#48826C] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>เวลากติกา: {ruleDisplayTime}</span>
              {def.isCustom && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#FDF2F8] border border-[#FBCFE8] text-[#9D174D] text-[10px]">
                  ปุ่มสร้างเพิ่ม
                </span>
              )}
            </div>
            {def.description && (
              <p className="text-[11px] text-[#52645B] leading-snug">{def.description}</p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                editingActionId === actionId ? cancelEditAction() : startEditAction(def)
              }
              className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-display font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                editingActionId === actionId
                  ? 'bg-[#48826C] border-[#48826C] text-white'
                  : 'bg-white hover:bg-[#FFFBEB] border-[#B7E4CE] text-[#48826C]'
              }`}
            >
              <Edit3 className="w-3 h-3 shrink-0" />
              <span>แก้ไขเวลา/วัน/โทษ</span>
            </button>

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
                    className="min-h-[32px] px-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteActionId(actionId)}
                  aria-label={`ลบปุ่ม ${def.shortLabel}`}
                  className="min-h-[32px] min-w-[32px] rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-[#BE123C] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              ))}
          </div>
        </div>

        {/* Card Body: Clear Day + Penalty Summary + Edit Panel + Verification + Member/Team Picker */}
        <div className="p-3.5 space-y-2.5 flex-1 bg-white">
          {/* Quick Visible Summary: เลือกวัน & เลือกบทลงโทษ */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                editingActionId === actionId ? cancelEditAction() : startEditAction(def)
              }
              title="แตะเพื่อเลือกวันใช้งานหรือเปลี่ยนเวลา"
              className="px-2.5 py-1 rounded-xl bg-[#F4FBF7] hover:bg-[#E6F4ED] border border-[#B7E4CE] text-[11px] font-display font-semibold text-[#48826C] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[#059669] shrink-0" />
              <span>วัน: {daySummaryLabel}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                editingActionId === actionId ? cancelEditAction() : startEditAction(def)
              }
              title="แตะเพื่อตั้งค่าบทลงโทษเมื่อกดสาย"
              className={`px-2.5 py-1 rounded-xl border text-[11px] font-display font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                def.fineConfig?.enabled
                  ? def.fineConfig.penaltyType === 'free_day'
                    ? 'bg-[#FFF1F2] hover:bg-[#FFE4E6] border-[#FDA4AF] text-[#9F1239]'
                    : 'bg-[#FFFBEB] hover:bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
              }`}
            >
              {def.fineConfig?.enabled && def.fineConfig.penaltyType === 'free_day' ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Coins className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>ลงโทษ: {fineSummaryLabel}</span>
            </button>
          </div>

          {/* Inline Edit Panel: ชื่อ, เวลา, เลือกวัน, เลือกบทลงโทษ */}
          {editingActionId === actionId && (
            <div className="rounded-2xl bg-[#F4FBF7] border-2 border-[#6EE7B7] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-xs text-[#48826C] inline-flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>ตั้งค่าเวลา · เลือกวัน · เลือกบทลงโทษ</span>
                </span>
                {!def.isCustom &&
                  (perm.customLabel ||
                    perm.customDescription ||
                    perm.customStartTime ||
                    perm.customEndTime ||
                    perm.customTimeWindowLabel ||
                    perm.customScheduleDays ||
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
                <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                  ชื่อปุ่มคำสั่ง
                </label>
                <input
                  type="text"
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  maxLength={def.isCustom ? 80 : 100}
                  placeholder="ระบุชื่อปุ่มคำสั่ง"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-[#B7E4CE] text-xs text-[#1D2D26] focus:outline-none focus:border-[#48826C]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                  รายละเอียด / ข้อความอธิบาย
                </label>
                <textarea
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  maxLength={def.isCustom ? 160 : 200}
                  placeholder="ระบุรายละเอียดข้อความที่จะแสดงบนปุ่ม"
                  className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#B7E4CE] text-xs text-[#1D2D26] focus:outline-none focus:border-[#48826C] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                    เวลาเปิดระบบให้กด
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
                    className="w-full h-9 px-2.5 rounded-xl bg-white border border-[#B7E4CE] font-mono text-xs text-[#1D2D26] focus:outline-none focus:border-[#48826C]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                    เวลาปิดระบบปุ่ม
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
                    className="w-full h-9 px-2.5 rounded-xl bg-white border border-[#B7E4CE] font-mono text-xs text-[#1D2D26] focus:outline-none focus:border-[#48826C]"
                  />
                </div>
              </div>

              {/* เลือกวันใช้งาน */}
              <ActionScheduleDaysSelector
                scheduleDays={editScheduleDays}
                defaultNote={
                  def.isCustom
                    ? 'แสดงตามโหมดวันที่เลือกด้านล่าง (ทุกวันในโหมดนั้น)'
                    : getBuiltInDefaultDayRuleNote(actionId as BuiltInActionId)
                }
                onChange={setEditScheduleDays}
              />

              {/* เลือกบทลงโทษ */}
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
                  <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                    โหมดวันที่เปิดใช้
                  </label>
                  <select
                    value={editScheduleType}
                    onChange={(e) =>
                      setEditScheduleType(e.target.value as CustomActionScheduleType)
                    }
                    className="w-full h-9 px-3 rounded-xl bg-white border border-[#B7E4CE] text-xs text-[#1D2D26] focus:outline-none focus:border-[#48826C]"
                  >
                    <option value="school_weekdays">🏫 เฉพาะวันไปโรงเรียน</option>
                    <option value="weekends_holidays">🏖️ เฉพาะวันหยุด / วันหยุดสุดสัปดาห์</option>
                    <option value="everyday">ทั้งวันไปโรงเรียนและวันหยุด (ตามเวลาที่กำหนด)</option>
                    <option value="always">แสดงตลอด 24 ชม. (ทุกวัน)</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                    ข้อความเวลากติกาที่แสดงบนปุ่มเด็ก
                  </label>
                  <input
                    type="text"
                    value={editTimeWindowLabel}
                    onChange={(e) => setEditTimeWindowLabel(e.target.value)}
                    maxLength={80}
                    placeholder="เช่น 18:30 – 21:00 น."
                    className="w-full h-9 px-3 rounded-xl bg-white border border-[#B7E4CE] text-xs text-[#1D2D26] focus:outline-none focus:border-[#48826C]"
                  />
                </div>
              )}

              {editError && <p className="text-xs font-semibold text-[#BE123C]">{editError}</p>}

              <div className="flex items-center justify-end gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={cancelEditAction}
                  className="min-h-[34px] px-3 rounded-xl bg-white hover:bg-slate-50 border border-[#B7E4CE] text-xs font-semibold text-[#33413A] cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={() => saveEditAction(def)}
                  className="min-h-[34px] px-3.5 rounded-xl bg-[#48826C] hover:opacity-95 text-white text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>บันทึกการแก้ไข</span>
                </button>
              </div>
            </div>
          )}

          {/* Verification Method Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl bg-[#F4FBF7] border border-[#B7E4CE]">
            <span className="text-[11px] font-display font-semibold text-[#48826C] inline-flex items-center gap-1">
              <Camera className="w-3 h-3 text-[#059669]" />
              <span>วิธียืนยัน:</span>
            </span>
            <div className="flex flex-wrap items-center gap-0.5 p-0.5 rounded-lg bg-white border border-[#B7E4CE]">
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
                        ? 'bg-[#48826C] text-white'
                        : 'text-[#52645B] hover:text-[#48826C]'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* เลือกชื่อ / ทีมที่มีสิทธิ์กดปุ่ม */}
          <div className="space-y-2 pt-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-display font-bold text-[#1D2D26]">
                เลือกชื่อคนกดปุ่มนี้:
              </span>
              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-[#E6F4ED] border border-[#B7E4CE]">
                <button
                  type="button"
                  onClick={() => switchPermissionMode(actionId, 'team')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    perm.mode === 'team' ? 'bg-[#48826C] text-white' : 'text-[#48826C]/80'
                  }`}
                >
                  ตามทีม
                </button>
                <button
                  type="button"
                  onClick={() => switchPermissionMode(actionId, 'individual')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    perm.mode === 'individual' ? 'bg-[#48826C] text-white' : 'text-[#48826C]/80'
                  }`}
                >
                  เลือกชื่อรายบุคคล
                </button>
              </div>
            </div>

            {perm.mode === 'team' ? (
              <div className="grid grid-cols-3 gap-2">
                {TEAM_ORDER.map((team) => {
                  const checked = perm.allowedTeams.includes(team);
                  return (
                    <button
                      key={team}
                      type="button"
                      onClick={() => togglePermissionTeam(actionId, team)}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border-2 text-xs font-display font-semibold transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[#E8F8F0] border-[#48826C] text-[#48826C]'
                          : 'bg-white border-slate-200 text-slate-500 hover:border-[#B7E4CE]'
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
                  <p className="text-[11px] text-[#52645B]">
                    เลือกเฉพาะน้องที่มีสิทธิ์กด ({perm.allowedMemberIds.length}/{members.length} คน)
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
                      className="text-xs font-semibold text-[#48826C] hover:underline cursor-pointer"
                    >
                      เลือกทุกคน
                    </button>
                    <span className="text-[#B7E4CE]" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdatePermission(actionId, {
                          ...perm,
                          mode: 'individual',
                          allowedMemberIds: [],
                        })
                      }
                      className="text-xs font-semibold text-[#52645B] hover:underline cursor-pointer"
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
                        className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#48826C] border-[#48826C] text-white'
                            : 'bg-[#F4FBF7] border-[#B7E4CE] text-[#1D2D26] hover:bg-[#E6F4ED]'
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
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header Banner matching Kid Command Zone */}
      <div className="rounded-3xl bg-[#E8F8F0] border-2 border-[#B7E4CE] p-3.5 @tablet:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display font-bold text-sm @tablet:text-base text-[#1D2D26] inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-[#48826C] shrink-0" />
              <span>ตั้งค่าปุ่มคำสั่งพี่เลี้ยง ({allActionDefinitions.length} ปุ่ม)</span>
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xl bg-white border border-[#6EE7B7] text-[#047857] text-[11px] font-semibold">
              <ShieldCheck className="w-3 h-3" />
              <span>ปลดล็อกโดย {unlockedBy}</span>
            </span>
          </div>
          <p className="text-xs text-[#52645B] mt-0.5">
            จัดกลุ่มแยกโหมดและช่วงเวลาเหมือนหน้าเด็ก · เลือกชื่อคนกด เลือกวัน และเลือกบทลงโทษได้ทันที (บันทึกอัตโนมัติ)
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
            onClick={() => onOpenAddCustomAction(zoneFilter === 'school' ? 'school' : 'holiday')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#48826C] hover:opacity-95 text-white font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-opacity"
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
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-[#B7E4CE] text-[#1D2D26] font-semibold text-xs inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>ล็อก</span>
          </button>
        </div>
      </div>

      {/* Same 3-Option Segmented Capsule Switcher as Kid Zone */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2 rounded-2xl bg-white border-2 border-[#B7E4CE]">
        <div
          role="group"
          aria-label="เลือกโซนปุ่มคำสั่งที่ต้องการตั้งค่า"
          className="inline-flex flex-wrap items-center p-1 rounded-full bg-[#E6F4ED] border border-[#B7E4CE] gap-0.5"
        >
          {ACTION_SETTINGS_ZONE_LIST.map((zoneMeta) => {
            const zDefs = actionsByZone[zoneMeta.id];
            const zEnabled = zDefs.filter(isActionEnabled).length;
            const active = zoneFilter === zoneMeta.id;
            return (
              <button
                key={zoneMeta.id}
                type="button"
                aria-pressed={active}
                onClick={() => setZoneFilter(zoneMeta.id)}
                className={`min-h-[34px] px-3 @tablet:px-3.5 py-1.5 rounded-full text-xs @tablet:text-[13px] font-display inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#48826C] text-white font-bold shadow-xs'
                    : 'bg-[#E6F4ED] text-[#48826C]/75 hover:text-[#48826C] font-semibold'
                }`}
              >
                <span>{zoneMeta.shortLabel}</span>
                <span className="opacity-85 font-mono text-[11px]">
                  ({zEnabled}/{zDefs.length})
                </span>
              </button>
            );
          })}
        </div>

        <span className="px-2.5 py-1 rounded-xl text-[11px] font-display font-semibold bg-[#E8F8F0] border border-[#B7E4CE] text-[#48826C]">
          {currentModeBadge}
        </span>
      </div>

      {/* Selected Mode Container (Matches Kid Zone Clean Look) */}
      <section className="rounded-3xl border-2 border-[#B7E4CE] bg-[#F4FBF7] p-3.5 @tablet:p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#B7E4CE]/70">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-display font-bold bg-[#48826C] text-white">
                <span>{activeZoneMeta.emoji}</span>
                <span>{activeZoneMeta.title}</span>
              </span>
              <span className="text-xs font-mono font-bold text-[#48826C]">
                เปิดอยู่ {enabledCount} / {zoneDefs.length} ปุ่ม
              </span>
            </div>
            <p className="text-[11px] text-[#52645B] mt-1">{activeZoneMeta.subtitle}</p>
          </div>

          {/* 3-Period Quick Filter inside วันไปโรงเรียน */}
          {zoneFilter === 'school' && (
            <div className="inline-flex flex-wrap items-center p-1 rounded-full bg-[#E6F4ED] border border-[#B7E4CE] gap-0.5">
              <button
                type="button"
                onClick={() => setSchoolPeriodFilter('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-display font-semibold cursor-pointer transition-colors ${
                  schoolPeriodFilter === 'all'
                    ? 'bg-[#48826C] text-white font-bold shadow-xs'
                    : 'text-[#48826C]/80 hover:text-[#48826C]'
                }`}
              >
                ทั้งหมด ({actionsByZone.school.length})
              </button>
              {SCHOOL_PERIOD_ORDER.map((periodId) => {
                const meta = SCHOOL_PERIOD_GROUPS[periodId];
                const count =
                  schoolGroupedSections.find((s) => s.id === periodId)?.items.length ?? 0;
                const active = schoolPeriodFilter === periodId;
                return (
                  <button
                    key={periodId}
                    type="button"
                    onClick={() => setSchoolPeriodFilter(periodId)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-display font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#48826C] text-white font-bold shadow-xs'
                        : 'text-[#48826C]/80 hover:text-[#48826C]'
                    }`}
                  >
                    {meta.emoji} {meta.label} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {zoneDefs.length === 0 ? (
          <div className="rounded-2xl bg-white border border-dashed border-[#B7E4CE] py-8 text-center text-xs text-[#52645B]">
            ยังไม่มีปุ่มคำสั่งในหมวด{activeZoneMeta.shortLabel}
          </div>
        ) : zoneFilter === 'school' ? (
          <div className="space-y-5">
            {schoolGroupedSections
              .filter(
                (sec) =>
                  sec.items.length > 0 &&
                  (schoolPeriodFilter === 'all' ||
                    sec.id === schoolPeriodFilter ||
                    sec.id === 'always')
              )
              .map((sec) => (
                <div key={sec.id} className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="inline-flex items-center gap-2 text-xs @tablet:text-sm font-display font-bold text-[#48826C]">
                      <span>{sec.emoji}</span>
                      <span>
                        {sec.label} ({sec.items.length} ปุ่ม)
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-[#52645B] tabular-nums">
                      เวลากติกา: {sec.timeHint}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3.5">
                    {sec.items.map(renderActionCard)}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3.5">
            {zoneDefs.map(renderActionCard)}
          </div>
        )}
      </section>
    </div>
  );
};
