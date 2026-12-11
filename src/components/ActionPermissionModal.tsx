import React, { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Edit3,
  KeyRound,
  RotateCcw,
  Settings,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { ACTION_CATALOG, CREATOR_DEFAULT_PIN, isAdminOrCreatorPin, TEAM_META } from '../data/initialData';
import {
  ActionDefinition,
  ActionId,
  ActionPenaltyType,
  ActionPermission,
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
  BUILTIN_DEFAULT_TIME_WINDOWS,
  isBuiltInActionEnabled,
  isCustomActionEnabled,
  resolveActionPenaltyType,
  resolveBuiltInFineConfig,
} from '../utils/scheduleEngine';
import { ActionFineSelector } from './ActionFineSelector';
import { PinPad } from './PinPad';

interface ActionPermissionModalProps {
  action: ActionDefinition | null;
  permission: ActionPermission | null;
  members: Member[];
  caregivers: Caregiver[];
  customActions?: CustomAction[];
  adminPin: string;
  onClose: () => void;
  onUpdatePermission: (actionId: ActionId, next: ActionPermission) => void;
  onUpdateCustomAction?: (updated: CustomAction) => void;
  onDeleteCustomAction?: (actionId: ActionId) => void;
}

const TEAM_ORDER: TeamId[] = ['elder', 'senior', 'junior'];

export const ActionPermissionModal: React.FC<ActionPermissionModalProps> = ({
  action,
  permission,
  members,
  caregivers,
  customActions = [],
  adminPin,
  onClose,
  onUpdatePermission,
  onUpdateCustomAction,
  onDeleteCustomAction,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [unlockedBy, setUnlockedBy] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  // Edit text & time window state
  const [showEditDetails, setShowEditDetails] = useState(false);
  const [editLabel, setEditLabel] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStartTime, setEditStartTime] = useState('08:00');
  const [editEndTime, setEditEndTime] = useState('20:00');
  const [editTimeWindowLabel, setEditTimeWindowLabel] = useState('');
  const [editScheduleType, setEditScheduleType] = useState<CustomActionScheduleType>('everyday');
  const [editFineEnabled, setEditFineEnabled] = useState(false);
  const [editPenaltyType, setEditPenaltyType] = useState<ActionPenaltyType>('none');
  const [editFineStartTime, setEditFineStartTime] = useState('07:21');
  const [editFinePerMinute, setEditFinePerMinute] = useState(5);
  const [editFineCap, setEditFineCap] = useState(0);
  const [editDetailsMsg, setEditDetailsMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    setUnlocked(false);
    setUnlockedBy('');
    setConfirmDelete(false);
    setShowEditDetails(false);
    setEditDetailsMsg(null);
    setPin('');
    setError('');
  }, [action]);

  useEffect(() => {
    if (!action || unlocked || pin.length !== 4) return;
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
      setError('');
    } else {
      setError('รหัส PIN พี่เลี้ยงหรือแอดมินไม่ถูกต้อง');
      setShakeKey((k) => k + 1);
      const t = window.setTimeout(() => setPin(''), 300);
      return () => window.clearTimeout(t);
    }
  }, [pin, action, unlocked, adminPin, caregivers]);

  if (!action || !permission) return null;

  const openEditDetails = () => {
    setEditDetailsMsg(null);
    if (action.isCustom) {
      const ca = customActions.find((item) => item.id === action.id);
      setEditLabel(ca?.label ?? action.shortLabel);
      setEditDescription(ca?.description ?? action.description);
      setEditStartTime(ca?.startTime ?? '08:00');
      setEditEndTime(ca?.endTime ?? '20:00');
      setEditScheduleType(ca?.scheduleType ?? 'everyday');
      setEditTimeWindowLabel('');
      const pType = resolveActionPenaltyType(ca?.fineEnabled, ca?.penaltyType);
      setEditFineEnabled(pType !== 'none');
      setEditPenaltyType(pType);
      setEditFineStartTime(ca?.fineStartTime || ca?.endTime || '20:00');
      setEditFinePerMinute(ca?.finePerMinute ?? 5);
      setEditFineCap(ca?.fineCap ?? 0);
    } else {
      const builtInId = action.id as BuiltInActionId;
      const base = ACTION_CATALOG[builtInId];
      const defaultTimes = BUILTIN_DEFAULT_TIME_WINDOWS[builtInId] ?? {
        startTime: '08:00',
        endTime: '20:00',
      };
      const resolvedFine = resolveBuiltInFineConfig(builtInId, permission);
      setEditLabel(permission.customLabel || base?.label || action.label);
      setEditDescription(permission.customDescription || base?.description || action.description);
      setEditStartTime(permission.customStartTime || defaultTimes.startTime);
      setEditEndTime(permission.customEndTime || defaultTimes.endTime);
      setEditTimeWindowLabel(
        permission.customTimeWindowLabel || base?.timeWindowLabel || action.timeWindowLabel
      );
      setEditFineEnabled(resolvedFine.enabled);
      setEditPenaltyType(resolvedFine.penaltyType);
      setEditFineStartTime(resolvedFine.startTime);
      setEditFinePerMinute(resolvedFine.perMinute);
      setEditFineCap(resolvedFine.cap);
    }
    setShowEditDetails(true);
  };

  const handleSaveEditDetails = () => {
    const trimmedLabel = editLabel.trim();
    const trimmedDesc = editDescription.trim();
    const start = editStartTime.trim();
    const end = editEndTime.trim();
    const fineStart = editFineStartTime.trim();
    const finePerMin = Math.min(500, Math.max(1, Math.round(editFinePerMinute || 5)));
    const fineCap = Math.min(5000, Math.max(0, Math.round(editFineCap || 0)));

    if (!trimmedLabel) {
      setEditDetailsMsg({ type: 'err', text: 'กรุณากรอกชื่อปุ่มคำสั่ง' });
      return;
    }
    if (!/^[0-2][0-9]:[0-5][0-9]$/.test(start) || !/^[0-2][0-9]:[0-5][0-9]$/.test(end)) {
      setEditDetailsMsg({ type: 'err', text: 'กรุณาระบุเวลาเริ่มและเวลาปิดให้ถูกต้อง' });
      return;
    }
    if (editPenaltyType !== 'none' && !/^[0-2][0-9]:[0-5][0-9]$/.test(fineStart)) {
      setEditDetailsMsg({ type: 'err', text: 'กรุณาระบุเวลาเริ่มบทลงโทษให้ถูกต้อง (เช่น 07:21)' });
      return;
    }

    if (action.isCustom) {
      const orig = customActions.find((item) => item.id === action.id);
      if (orig && onUpdateCustomAction) {
        onUpdateCustomAction({
          ...orig,
          label: trimmedLabel.slice(0, 80),
          description: trimmedDesc.slice(0, 160),
          startTime: start,
          endTime: end,
          scheduleType: editScheduleType,
          scheduleDays: orig.scheduleDays,
          fineEnabled: editPenaltyType !== 'none',
          penaltyType: editPenaltyType,
          fineStartTime: fineStart,
          finePerMinute: finePerMin,
          fineCap,
        });
      }
    } else {
      const builtInId = action.id as BuiltInActionId;
      const base = ACTION_CATALOG[builtInId];
      const defaultTimes = BUILTIN_DEFAULT_TIME_WINDOWS[builtInId];
      const defaultFine = BUILTIN_DEFAULT_FINE_CONFIG[builtInId];
      const trimmedTimeLabel = editTimeWindowLabel.trim();
      const timesChanged =
        defaultTimes && (start !== defaultTimes.startTime || end !== defaultTimes.endTime);
      const autoTimeLabel =
        trimmedTimeLabel && trimmedTimeLabel !== base?.timeWindowLabel
          ? trimmedTimeLabel.slice(0, 80)
          : timesChanged
          ? `${start}–${end} น.`
          : undefined;

      const fineChanged =
        defaultFine &&
        (editPenaltyType !== defaultFine.penaltyType ||
          fineStart !== defaultFine.startTime ||
          finePerMin !== defaultFine.perMinute ||
          fineCap !== defaultFine.cap);

      onUpdatePermission(builtInId, {
        ...permission,
        customLabel: trimmedLabel !== base?.label ? trimmedLabel.slice(0, 100) : undefined,
        customDescription:
          trimmedDesc && trimmedDesc !== base?.description ? trimmedDesc.slice(0, 200) : undefined,
        customStartTime: timesChanged ? start : undefined,
        customEndTime: timesChanged ? end : undefined,
        customTimeWindowLabel: autoTimeLabel,
        customScheduleDays: permission.customScheduleDays,
        customFineEnabled: fineChanged ? editPenaltyType !== 'none' : undefined,
        customPenaltyType: fineChanged ? editPenaltyType : undefined,
        customFineStartTime: fineChanged ? fineStart : undefined,
        customFinePerMinute: fineChanged ? finePerMin : undefined,
        customFineCap: fineChanged ? fineCap : undefined,
      });
    }

    setEditDetailsMsg({
      type: 'ok',
      text: 'บันทึกข้อความ ช่วงเวลา และบทลงโทษเรียบร้อยแล้ว',
    });
    setShowEditDetails(false);
  };

  const handleResetBuiltIn = () => {
    if (action.isCustom) return;
    onUpdatePermission(action.id, {
      actionId: permission.actionId,
      allowedTeams: permission.allowedTeams,
      mode: permission.mode,
      allowedMemberIds: permission.allowedMemberIds,
      verificationMode: permission.verificationMode,
      enabled: permission.enabled,
    });
    setEditDetailsMsg({ type: 'ok', text: 'คืนค่าข้อความและเวลาเริ่มต้นแล้ว' });
    setShowEditDetails(false);
  };

  const matchedCustomAction = action.isCustom
    ? customActions.find((item) => item.id === action.id)
    : undefined;
  const isActionEnabled = action.isCustom
    ? matchedCustomAction
      ? isCustomActionEnabled(matchedCustomAction, { [action.id]: permission })
      : permission.enabled !== false
    : isBuiltInActionEnabled(action.id as BuiltInActionId, { [action.id]: permission });

  const handleToggleEnabled = () => {
    const nextEnabled = !isActionEnabled;
    onUpdatePermission(action.id, {
      ...permission,
      enabled: nextEnabled,
    });
    if (action.isCustom && matchedCustomAction && onUpdateCustomAction) {
      onUpdateCustomAction({
        ...matchedCustomAction,
        enabled: nextEnabled,
      });
    }
  };

  const toggleTeam = (team: TeamId) => {
    const exists = permission.allowedTeams.includes(team);
    const nextTeams = exists
      ? permission.allowedTeams.filter((t) => t !== team)
      : [...permission.allowedTeams, team];
    onUpdatePermission(action.id, {
      ...permission,
      mode: 'team',
      allowedTeams: nextTeams,
    });
  };

  const toggleMember = (memberId: string) => {
    const exists = permission.allowedMemberIds.includes(memberId);
    const nextIds = exists
      ? permission.allowedMemberIds.filter((id) => id !== memberId)
      : [...permission.allowedMemberIds, memberId];
    onUpdatePermission(action.id, {
      ...permission,
      mode: 'individual',
      allowedMemberIds: nextIds,
    });
  };

  const switchMode = (mode: 'team' | 'individual') => {
    if (mode === 'individual' && permission.mode === 'team') {
      const seededIds = members
        .filter((m) => permission.allowedTeams.includes(m.team))
        .map((m) => m.id);
      onUpdatePermission(action.id, {
        ...permission,
        mode: 'individual',
        allowedMemberIds: seededIds,
      });
    } else {
      onUpdatePermission(action.id, {
        ...permission,
        mode,
      });
    }
  };

  const selectAllMembers = () => {
    onUpdatePermission(action.id, {
      ...permission,
      mode: 'individual',
      allowedMemberIds: members.map((m) => m.id),
    });
  };

  const clearAllMembers = () => {
    onUpdatePermission(action.id, {
      ...permission,
      mode: 'individual',
      allowedMemberIds: [],
    });
  };

  const activeAllowedCount =
    permission.mode === 'team'
      ? members.filter((m) => permission.allowedTeams.includes(m.team)).length
      : members.filter((m) => permission.allowedMemberIds.includes(m.id)).length;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end @tablet:items-center justify-center bg-[#4A2511]/45 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-perm-modal-title"
    >
      <div className="w-full @tablet:max-w-xl bg-white border-2 border-[#FCE7F3] rounded-t-3xl @tablet:rounded-3xl shadow-2xl max-h-[92%] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#FCE7F3] bg-[#FDF2F8]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Settings className="w-5 h-5 text-[#DB2777] shrink-0" />
            <div className="min-w-0">
              <h2
                id="action-perm-modal-title"
                className="font-display font-bold text-base sm:text-lg text-[#4A2511] truncate"
              >
                ตั้งค่าปุ่มคำสั่ง:{' '}
                {action.isCustom
                  ? customActions.find((c) => c.id === action.id)?.label ?? action.shortLabel
                  : permission.customLabel || action.shortLabel}
              </h2>
              <p className="text-xs text-[#7C4D33] truncate">
                {unlocked
                  ? `ปลดล็อกโดย ${unlockedBy} · เลือกได้แล้ว ${activeAllowedCount}/${members.length} คน`
                  : 'กรอกรหัส PIN พี่เลี้ยงทุกคน (4 หลัก) หรือแอดมิน'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตั้งค่าสิทธิ์"
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-[#7C4D33] hover:bg-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {!unlocked ? (
            <div className="py-2">
              <PinPad
                value={pin}
                onChange={(v) => {
                  setError('');
                  setPin(v);
                }}
                errorMessage={error}
                shakeKey={shakeKey}
                label="ยืนยันรหัส PIN พี่เลี้ยง (4 หลัก) หรือแอดมิน"
                helperText="พี่เลี้ยงทุกคนใช้รหัส PIN ของตนเองเพื่อแก้ไขสิทธิ์ ข้อความ และเวลาของปุ่มคำสั่งได้เลย"
              />
            </div>
          ) : (
            <div className="space-y-5">
              {/* Enable / Disable Button Toggle */}
              <div
                className={`rounded-2xl border-2 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2 ${
                  isActionEnabled
                    ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                    : 'bg-[#F8FAFC] border-[#CBD5E1]'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm text-[#4A2511]">
                    สถานะการใช้งานปุ่มคำสั่ง
                  </p>
                  <p className="text-[11px] text-[#7C4D33]">
                    {isActionEnabled
                      ? 'กำลังเปิดแสดงปุ่มนี้ให้เด็กกดตามเวลาที่กำหนด'
                      : 'ปิดใช้งานปุ่มนี้ชั่วคราว (จะไม่แสดงบนหน้าเด็ก)'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isActionEnabled}
                  onClick={handleToggleEnabled}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                    isActionEnabled
                      ? 'bg-[#059669] border-[#059669] text-white hover:bg-[#047857]'
                      : 'bg-white border-[#94A3B8] text-[#475569] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      isActionEnabled
                        ? 'bg-white border-white text-[#059669]'
                        : 'bg-[#F1F5F9] border-[#94A3B8]'
                    }`}
                  >
                    {isActionEnabled && <Check className="w-3 h-3" />}
                  </span>
                  <span>{isActionEnabled ? 'เปิดใช้งานอยู่' : 'ปิดปุ่มอยู่'}</span>
                </button>
              </div>

              {/* Collapsible Edit Title / Description / Active Time Window */}
              <div className="rounded-2xl bg-[#FDF2F8]/80 border border-[#FBCFE8] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm text-[#4A2511] flex items-center gap-1.5">
                      <Edit3 className="w-4 h-4 text-[#DB2777] shrink-0" />
                      <span>แก้ไขข้อความและช่วงเวลาของปุ่ม</span>
                    </p>
                    <p className="text-[11px] text-[#7C4D33] mt-0.5 truncate">
                      {action.fineConfig?.enabled
                        ? action.fineConfig.penaltyType === 'free_day'
                          ? `หักฟรีเดย์ ${action.fineConfig.startTime} น. · `
                          : `ปรับสาย ${action.fineConfig.startTime} น. · `
                        : ''}
                      {action.timeWindowLabel} · {action.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (showEditDetails ? setShowEditDetails(false) : openEditDetails())}
                    className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                      showEditDetails
                        ? 'bg-[#DB2777] border-[#DB2777] text-white'
                        : 'bg-white hover:bg-[#FFFBEB] border-[#F9A8D4] text-[#9D174D]'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{showEditDetails ? 'ซ่อนฟอร์ม' : 'แก้ไขข้อความ/เวลา'}</span>
                  </button>
                </div>

                {editDetailsMsg && !showEditDetails && (
                  <p
                    className={`text-xs font-semibold ${
                      editDetailsMsg.type === 'ok' ? 'text-[#047857]' : 'text-[#BE123C]'
                    }`}
                  >
                    {editDetailsMsg.text}
                  </p>
                )}

                {showEditDetails && (
                  <div className="space-y-2.5 pt-2 border-t border-[#FBCFE8]">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                        ชื่อปุ่มคำสั่ง
                      </label>
                      <input
                        type="text"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        maxLength={action.isCustom ? 80 : 100}
                        className="w-full h-10 px-3 rounded-xl bg-white border border-[#FBCFE8] text-xs sm:text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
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
                        maxLength={action.isCustom ? 160 : 200}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#FBCFE8] text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6] resize-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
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
                            if (!action.isCustom && nextStart && editEndTime) {
                              setEditTimeWindowLabel(`${nextStart}–${editEndTime} น.`);
                            }
                          }}
                          className="w-full h-10 px-2.5 rounded-xl bg-white border border-[#FBCFE8] font-mono text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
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
                            if (!action.isCustom && editStartTime && nextEnd) {
                              setEditTimeWindowLabel(`${editStartTime}–${nextEnd} น.`);
                            }
                          }}
                          className="w-full h-10 px-2.5 rounded-xl bg-white border border-[#FBCFE8] font-mono text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                        />
                      </div>
                    </div>

                    <ActionFineSelector
                      enabled={editFineEnabled}
                      penaltyType={editPenaltyType}
                      fineStartTime={editFineStartTime}
                      perMinute={editFinePerMinute}
                      cap={editFineCap}
                      buttonStartTime={editStartTime}
                      buttonEndTime={editEndTime}
                      isAlwaysAvailable={action.isCustom && editScheduleType === 'always'}
                      onChange={(next) => {
                        setEditFineEnabled(next.enabled);
                        setEditPenaltyType(next.penaltyType);
                        setEditFineStartTime(next.fineStartTime);
                        setEditFinePerMinute(next.perMinute);
                        setEditFineCap(next.cap);
                      }}
                    />

                    {action.isCustom ? (
                      <div>
                        <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                          โหมดวันที่เปิดใช้
                        </label>
                        <select
                          value={editScheduleType}
                          onChange={(e) =>
                            setEditScheduleType(e.target.value as CustomActionScheduleType)
                          }
                          className="w-full h-10 px-3 rounded-xl bg-white border border-[#FBCFE8] text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                        >
                          <option value="school_weekdays">🏫 เฉพาะวันไปโรงเรียน</option>
                          <option value="weekends_holidays">🏖️ เฉพาะวันหยุด</option>
                          <option value="everyday">ทั้งวันไปโรงเรียนและวันหยุด (ตามเวลาที่กำหนด)</option>
                          <option value="always">แสดงตลอด 24 ชม. (ทุกวัน)</option>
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
                          className="w-full h-10 px-3 rounded-xl bg-white border border-[#FBCFE8] text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                        />
                      </div>
                    )}

                    {editDetailsMsg && editDetailsMsg.type === 'err' && (
                      <p className="text-xs font-semibold text-[#BE123C]">{editDetailsMsg.text}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div>
                        {!action.isCustom &&
                          (permission.customLabel ||
                            permission.customDescription ||
                            permission.customStartTime ||
                            permission.customEndTime ||
                            permission.customTimeWindowLabel ||
                            permission.customFineEnabled !== undefined ||
                            permission.customPenaltyType !== undefined ||
                            permission.customFineStartTime ||
                            permission.customFinePerMinute !== undefined ||
                            permission.customFineCap !== undefined) && (
                            <button
                              type="button"
                              onClick={handleResetBuiltIn}
                              className="text-xs font-semibold text-[#9D174D] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>คืนค่าเริ่มต้น</span>
                            </button>
                          )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowEditDetails(false)}
                          className="min-h-[36px] px-3 rounded-xl bg-white border border-[#FCE7F3] text-xs font-semibold text-[#7C4D33] cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveEditDetails}
                          className="min-h-[36px] px-4 rounded-xl bg-[#F472B6] hover:bg-[#EC4899] text-white text-xs font-display font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>บันทึก</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Verification Method Setting (Caregivers & Admin control whether Camera check-in is allowed) */}
              <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 space-y-2.5">
                <div>
                  <p className="font-display font-bold text-sm text-[#4A2511] flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-[#DB2777]" />
                    <span>วิธียืนยันตัวตนของปุ่มนี้ (อนุญาตใช้กล้อง)</span>
                  </p>
                  <p className="text-[11px] text-[#7C4D33] mt-0.5">
                    น้องจะใช้กล้องถ่ายภาพยืนยัน (พร้อมปุ่มบันทึกรูปลงเครื่อง) ได้เฉพาะเมื่อพี่เลี้ยงเลือกอนุญาตด้านล่าง
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      {
                        id: 'no_pin',
                        label: 'กดชื่อ/NO-PIN',
                        sub: 'กดชื่ออย่างเดียว',
                        Icon: UserCheck,
                      },
                      {
                        id: 'pin',
                        label: 'กดชื่อ/PIN',
                        sub: 'ยืนยันด้วยรหัส PIN',
                        Icon: KeyRound,
                      },
                      {
                        id: 'both',
                        label: 'ชื่อ + กล้อง',
                        sub: 'กดชื่อ/PIN หรือ กล้อง',
                        Icon: Sparkles,
                      },
                      {
                        id: 'camera',
                        label: 'กล้องเท่านั้น',
                        sub: 'ถ่ายภาพส่งอัตโนมัติ',
                        Icon: Camera,
                      },
                    ] as {
                      id: VerificationMode;
                      label: string;
                      sub: string;
                      Icon: React.ComponentType<{ className?: string }>;
                    }[]
                  ).map(({ id, label, sub, Icon }) => {
                    const currentMode: VerificationMode = permission.verificationMode ?? 'pin';
                    const active = currentMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          onUpdatePermission(action.id, {
                            ...permission,
                            verificationMode: id,
                          })
                        }
                        className={`min-h-[54px] px-3 py-2 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2 ${
                          active
                            ? 'bg-[#FDF2F8] border-[#F472B6] text-[#9D174D]'
                            : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:bg-[#FDF2F8]/50'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#F472B6] text-white'
                              : 'bg-[#FDF2F8] text-[#DB2777]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-xs truncate">{label}</div>
                          <div className="text-[10px] text-[#7C4D33] truncate">{sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#FDF2F8] border border-[#FBCFE8]">
                  <button
                    type="button"
                    onClick={() => switchMode('team')}
                    className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-display font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      permission.mode === 'team'
                        ? 'bg-[#F472B6] text-white'
                        : 'text-[#7C4D33] hover:text-[#4A2511]'
                    }`}
                  >
                    เลือกตามทีม
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('individual')}
                    className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-display font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      permission.mode === 'individual'
                        ? 'bg-[#F472B6] text-white'
                        : 'text-[#7C4D33] hover:text-[#4A2511]'
                    }`}
                  >
                    เลือกรายบุคคล
                  </button>
                </div>

                {permission.mode === 'individual' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={selectAllMembers}
                      className="text-xs font-semibold text-[#DB2777] hover:underline cursor-pointer"
                    >
                      เลือกทุกคน
                    </button>
                    <span className="text-[#F9A8D4]" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={clearAllMembers}
                      className="text-xs font-semibold text-[#7C4D33] hover:underline cursor-pointer"
                    >
                      ล้างทั้งหมด
                    </button>
                  </div>
                )}
              </div>

              {permission.mode === 'team' ? (
                <div className="grid grid-cols-1 @tablet:grid-cols-3 gap-2.5">
                  {TEAM_ORDER.map((teamId) => {
                    const checked = permission.allowedTeams.includes(teamId);
                    const teamCount = members.filter((m) => m.team === teamId).length;
                    return (
                      <button
                        key={teamId}
                        type="button"
                        onClick={() => toggleTeam(teamId)}
                        className={`min-h-[68px] p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          checked
                            ? 'bg-[#FDF2F8] border-[#F472B6] text-[#9D174D]'
                            : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:bg-[#FFFBEB]'
                        }`}
                      >
                        <div>
                          <div className="font-display font-bold text-sm">
                            {TEAM_META[teamId].name}
                          </div>
                          <div className="text-xs text-[#7C4D33] mt-0.5">{teamCount} คน</div>
                        </div>
                        <div
                          className={`w-6 h-6 rounded-lg flex items-center justify-center border shrink-0 ${
                            checked
                              ? 'bg-[#F472B6] border-[#F472B6] text-white'
                              : 'bg-white border-[#FBCFE8]'
                          }`}
                        >
                          {checked && <Check className="w-4 h-4" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  {TEAM_ORDER.map((teamId) => {
                    const teamKids = members.filter((m) => m.team === teamId);
                    if (teamKids.length === 0) return null;

                    return (
                      <div key={teamId}>
                        <h3 className="font-display font-semibold text-xs text-[#7C4D33] mb-2">
                          {TEAM_META[teamId].name} ({teamKids.length} คน)
                        </h3>
                        <div className="grid grid-cols-2 @tablet:grid-cols-3 gap-2">
                          {teamKids.map((kid) => {
                            const checked = permission.allowedMemberIds.includes(kid.id);
                            return (
                              <button
                                key={kid.id}
                                type="button"
                                onClick={() => toggleMember(kid.id)}
                                className={`min-h-[52px] px-3 py-2.5 rounded-2xl border-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                  checked
                                    ? 'bg-[#FDF2F8] border-[#F472B6] text-[#4A2511]'
                                    : 'bg-white border-[#FCE7F3] text-[#7C4D33] hover:bg-[#FFFBEB]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-sm truncate">
                                    {kid.nickname}
                                  </div>
                                  <div className="text-[10px] truncate opacity-75">
                                    {kid.fullName}
                                  </div>
                                </div>
                                <div
                                  className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                                    checked
                                      ? 'bg-[#F472B6] border-[#F472B6] text-white'
                                      : 'bg-white border-[#FBCFE8]'
                                  }`}
                                >
                                  {checked && <Check className="w-3.5 h-3.5" />}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer when unlocked */}
        {unlocked && (
          <div className="px-5 py-3.5 border-t border-[#FCE7F3] bg-[#FFFBEB]/60 flex items-center justify-between gap-2">
            <div>
              {action.isCustom && onDeleteCustomAction && (
                confirmDelete ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteCustomAction(action.id);
                        onClose();
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#E11D48] text-white text-xs font-semibold cursor-pointer"
                    >
                      ยืนยันลบปุ่มนี้
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#FDF2F8] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="min-h-[40px] px-3 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#BE123C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ลบปุ่มคำสั่งนี้</span>
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-6 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-sm transition-colors cursor-pointer"
            >
              บันทึกและปิด
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
