import React, { useEffect, useState } from 'react';
import { Camera, Check, KeyRound, Settings, Sparkles, Trash2, UserCheck, X } from 'lucide-react';
import { TEAM_META } from '../data/initialData';
import {
  ActionDefinition,
  ActionId,
  ActionPermission,
  Member,
  TeamId,
  VerificationMode,
} from '../types/routine';
import { PinPad } from './PinPad';

interface ActionPermissionModalProps {
  action: ActionDefinition | null;
  permission: ActionPermission | null;
  members: Member[];
  adminPin: string;
  onClose: () => void;
  onUpdatePermission: (actionId: ActionId, next: ActionPermission) => void;
  onDeleteCustomAction?: (actionId: ActionId) => void;
}

const TEAM_ORDER: TeamId[] = ['elder', 'senior', 'junior'];

export const ActionPermissionModal: React.FC<ActionPermissionModalProps> = ({
  action,
  permission,
  members,
  adminPin,
  onClose,
  onUpdatePermission,
  onDeleteCustomAction,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    setUnlocked(false);
    setConfirmDelete(false);
    setPin('');
    setError('');
  }, [action]);

  useEffect(() => {
    if (!action || unlocked || pin.length !== 4) return;
    if (pin === adminPin) {
      setUnlocked(true);
      setPin('');
      setError('');
    } else {
      setError('รหัส PIN ผู้ดูแลระบบไม่ถูกต้อง');
      setShakeKey((k) => k + 1);
      const t = window.setTimeout(() => setPin(''), 300);
      return () => window.clearTimeout(t);
    }
  }, [pin, action, unlocked, adminPin]);

  if (!action || !permission) return null;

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
                ตั้งค่าผู้มีสิทธิ์: {action.shortLabel}
              </h2>
              <p className="text-xs text-[#7C4D33] truncate">
                {unlocked
                  ? `เลือกได้แล้ว ${activeAllowedCount} จาก ${members.length} คน`
                  : 'กรอกรหัส PIN พี่เลี้ยงเพื่อตั้งค่าสิทธิ์'}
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
                label="ยืนยันรหัส PIN พี่เลี้ยง (Admin)"
                helperText="เพื่อป้องกันเด็กเปลี่ยนสิทธิ์การกดปุ่มด้วยตนเอง"
              />
            </div>
          ) : (
            <div className="space-y-5">
              {/* Verification Method Setting (Admin controls whether Camera check-in is allowed) */}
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
