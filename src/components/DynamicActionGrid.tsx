import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronRight,
  ChevronUp,
  KeyRound,
  Lock,
  Plus,
  Settings,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { TEAM_META } from '../data/initialData';
import {
  ActionDefinition,
  ActionId,
  ActionPermission,
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverShiftLog,
  CheckInLog,
  Member,
  TeamId,
} from '../types/routine';
import {
  ActiveScheduleContext,
  EffectiveClock,
  hasDoneActionToday,
  isMemberAllowedForAction,
} from '../utils/scheduleEngine';
import { evaluateCaregiverStatuses } from '../utils/caregiverSchedule';
import { ADVANCE_LEAVE_TYPE_OPTIONS, getLeaveTypeLabel } from '../utils/caregiverLeaveEngine';
import { MemberAvatar } from './MemberAvatar';

const TEAM_ORDER: TeamId[] = ['elder', 'senior', 'junior'];

interface DynamicActionGridProps {
  schedule: ActiveScheduleContext;
  clock: EffectiveClock;
  members: Member[];
  logs: CheckInLog[];
  permissions: Record<string, ActionPermission>;
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  settings: AppSettings;
  schoolJuniorCutoff: string;
  schoolSeniorCutoff: string;
  onSelectAction: (action: ActionDefinition) => void;
  onSelectMemberForAction?: (
    action: ActionDefinition,
    member: Member,
    preferredMethod: 'pin' | 'camera'
  ) => void;
  onConfigureActionPermission: (action: ActionDefinition) => void;
  onOpenAddAction: () => void;
  onClosePanel?: () => void;
}

export const DynamicActionGrid: React.FC<DynamicActionGridProps> = ({
  schedule,
  clock,
  members,
  logs,
  permissions,
  caregivers,
  caregiverLogs,
  caregiverLeaves,
  settings,
  schoolJuniorCutoff,
  schoolSeniorCutoff,
  onSelectAction,
  onSelectMemberForAction,
  onConfigureActionPermission,
  onOpenAddAction,
  onClosePanel,
}) => {
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');
  const [teamFilter, setTeamFilter] = useState<'all' | TeamId | 'pending'>('all');
  const penaltyMembers = members.filter((m) => m.noFreeDayPenalty);
  const selectedMember = useMemo(
    () => (selectedMemberId === 'all' ? null : members.find((m) => m.id === selectedMemberId) ?? null),
    [members, selectedMemberId]
  );

  const caregiverTodaySummary = useMemo(() => {
    const evalResult = evaluateCaregiverStatuses(
      caregivers,
      caregiverLogs,
      clock,
      settings,
      caregiverLeaves
    );

    const onDuty = evalResult.onDutyList.map((st) => ({
      id: st.caregiver.id,
      nickname: st.caregiver.nickname,
      clockIn: st.activeLog?.clockInTime ?? '-',
      clockOut: st.unlockClockOutTimeLabel ?? '-',
    }));

    const onDutyIds = new Set(onDuty.map((item) => item.id));

    const leaveMap = new Map<
      string,
      {
        id: string;
        nickname: string;
        typeLabel: string;
        isPending: boolean;
        replacement?: string;
      }
    >();
    for (const lv of caregiverLeaves) {
      if (lv.status === 'cancelled') continue;
      if (!lv.dates.includes(clock.dateKey)) continue;
      if (leaveMap.has(lv.caregiverId)) continue;
      const advOpt = ADVANCE_LEAVE_TYPE_OPTIONS.find((o) => o.id === lv.leaveType);
      const typeLabel = advOpt ? advOpt.shortLabel : getLeaveTypeLabel(lv.leaveType);
      leaveMap.set(lv.caregiverId, {
        id: lv.caregiverId,
        nickname: lv.caregiverNickname,
        typeLabel,
        isPending: lv.status === 'pending',
        replacement: lv.replacementCaregiverName,
      });
    }
    const onLeaveToday = Array.from(leaveMap.values());

    const weeklyOffToday = evalResult.statuses
      .filter(
        (st) =>
          st.isOffToday &&
          !onDutyIds.has(st.caregiver.id) &&
          !leaveMap.has(st.caregiver.id)
      )
      .map((st) => st.caregiver.nickname);

    return {
      onDuty,
      onLeaveToday,
      weeklyOffToday,
    };
  }, [caregivers, caregiverLogs, caregiverLeaves, clock, settings]);

  const getDoneCount = (actionId: ActionId) => {
    const eligible = members.filter((m) =>
      isMemberAllowedForAction(m, actionId, permissions, schedule.isSaturdayFreeDay)
    );
    const doneIds = new Set(
      logs
        .filter((l) => l.actionId === actionId && l.dateKey === clock.dateKey)
        .map((l) => l.memberId)
    );
    const completed = eligible.filter((m) => doneIds.has(m.id)).length;
    return { completed, total: eligible.length };
  };

  return (
    <section className="bg-white/95 border-2 border-[#F9A8D4] rounded-3xl p-4 @tablet:p-6 shadow-[0_12px_32px_rgba(244,114,182,0.14)] space-y-4">
      {/* Section Header */}
      <div className="flex flex-col @desktop:flex-row @desktop:items-center @desktop:justify-between gap-3 pb-3 border-b border-[#FCE7F3]">
        <div className="shrink-0">
          <h2 className="font-display font-bold text-base @tablet:text-xl text-[#4A2511] whitespace-nowrap">
            ปุ่มคำสั่งเวลาปัจจุบัน ({clock.timeString} น.)
          </h2>
        </div>

        {/* Live Caregiver Duty / Leave / Day-Off Status */}
        <div
          aria-live="polite"
          className="flex-1 min-w-0 rounded-2xl bg-[#FFFBEB]/95 border border-[#FDE68A] px-3.5 py-2.5 text-xs space-y-1.5"
        >
          {caregiverTodaySummary.onDuty.length > 0 && (
            <div className="flex items-start gap-2.5 leading-snug">
              <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="font-display font-semibold text-[#065F46]">เข้างาน:</span>
              </div>
              <div className="min-w-0 flex-1 grid grid-cols-1 @tablet:grid-cols-2 gap-x-4 gap-y-1 tabular-nums">
                {caregiverTodaySummary.onDuty.map((item) => (
                  <div key={item.id} className="flex items-baseline gap-1.5 whitespace-nowrap">
                    <strong className="font-semibold text-[#4A2511]">{item.nickname}</strong>
                    <span className="text-[#047857]">
                      เข้า {item.clockIn} – ออก {item.clockOut} น.
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(caregiverTodaySummary.onLeaveToday.length > 0 ||
            caregiverTodaySummary.weeklyOffToday.length > 0) && (
            <div
              className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${
                caregiverTodaySummary.onDuty.length > 0
                  ? 'pt-1 border-t border-[#FDE68A]/70'
                  : ''
              }`}
            >
              {caregiverTodaySummary.onLeaveToday.length > 0 && (
                <div className="flex items-start gap-1.5 leading-snug">
                  <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0 mt-1.5" />
                  <div>
                    <span className="font-display font-semibold text-[#C2410C] mr-1">
                      ลาวันนี้:
                    </span>
                    <span className="text-[#4A2511]">
                      {caregiverTodaySummary.onLeaveToday.map((lv, idx) => (
                        <React.Fragment key={lv.id}>
                          {idx > 0 && <span className="text-[#D97706]/60 mx-1.5">·</span>}
                          <strong className="font-semibold">{lv.nickname}</strong>{' '}
                          <span className="text-[#9A3412]">({lv.typeLabel})</span>
                          {lv.replacement && (
                            <span className="text-[#7C4D33]"> คนแทนกะ: {lv.replacement}</span>
                          )}
                          {lv.isPending && (
                            <span className="text-[#D97706]"> [รออนุมัติ]</span>
                          )}
                        </React.Fragment>
                      ))}
                    </span>
                  </div>
                </div>
              )}

              {caregiverTodaySummary.weeklyOffToday.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 leading-snug">
                  {caregiverTodaySummary.weeklyOffToday.map((nickname) => (
                    <span key={nickname} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span className="w-2 h-2 rounded-full bg-[#A16207]/60 shrink-0" />
                      <strong className="font-semibold text-[#4A2511]">{nickname}</strong>
                      <span className="font-display font-semibold text-[#78350F]">วันหยุด</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {caregiverTodaySummary.onDuty.length === 0 &&
            caregiverTodaySummary.onLeaveToday.length === 0 &&
            caregiverTodaySummary.weeklyOffToday.length === 0 && (
              <div className="flex items-center gap-2 leading-snug text-[#7C4D33]">
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                <span>ยังไม่มีพี่เลี้ยงลงเวลาเข้างานขณะนี้</span>
              </div>
            )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full @desktop:w-auto shrink-0">
          <button
            type="button"
            onClick={onOpenAddAction}
            className="flex-1 @desktop:flex-initial justify-center min-h-[44px] @tablet:min-h-[42px] px-3.5 py-2 rounded-2xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-[#9D174D] font-display font-semibold text-xs @tablet:text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#DB2777] shrink-0" />
            <span>เพิ่มปุ่มคำสั่ง</span>
          </button>

          {onClosePanel && (
            <button
              type="button"
              onClick={onClosePanel}
              aria-label="ซ่อนปุ่มคำสั่ง"
              className="min-h-[44px] min-w-[44px] @tablet:min-h-[42px] @tablet:min-w-[42px] rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] hover:bg-[#FEF3C7] text-[#7C4D33] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Saturday Free Day Notice */}
      {schedule.isSaturdayFreeDay && (
        <div className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-6 text-center space-y-2.5 shadow-[0_4px_20px_rgba(244,114,182,0.06)]">
          <div className="w-12 h-12 rounded-2xl bg-[#FDF2F8] text-[#DB2777] flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-xl text-[#4A2511]">
            วันเสาร์ Free Day — พักผ่อนตามอัธยาศัย
          </h3>
          <p className="text-sm text-[#7C4D33] max-w-lg mx-auto leading-relaxed">
            ปิดปุ่มเช็คอินประจำวันชั่วคราว ขอให้เด็กๆ พักผ่อนและทำกิจกรรมอย่างมีความสุข
            (ยังคงกติกาห้ามนำมือถือเข้าห้องนอนเหมือนเดิมนะ)
          </p>

          {penaltyMembers.length > 0 && (
            <div className="mt-4 pt-4 border-t border-[#FCE7F3] text-left max-w-xl mx-auto">
              <div className="flex items-start gap-2.5 text-[#9F1239]">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">
                    รายชื่อผู้ติดสถานะ &quot;งด Free Day วันเสาร์&quot; ({penaltyMembers.length} คน)
                  </p>
                  <p className="text-xs text-[#7C4D33] mt-1">
                    {penaltyMembers
                      .map((m) => `${m.nickname}${m.penaltyNote ? ` (${m.penaltyNote})` : ''}`)
                      .join(' · ')}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Member Selector & Team / Pending Filter Bar */}
      {!schedule.isSaturdayFreeDay && schedule.activeActions.length > 0 && (
        <div className="rounded-2xl bg-[#FDF2F8]/75 border border-[#FCE7F3] p-3 @tablet:p-3.5 flex flex-col @desktop:flex-row @desktop:items-center justify-between gap-2.5">
          {/* Specific Member Picker Dropdown */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <label
              htmlFor="action-grid-member-select"
              className="inline-flex items-center gap-1.5 text-xs @tablet:text-sm font-display font-bold text-[#9D174D] shrink-0"
            >
              <Users className="w-4 h-4 text-[#DB2777]" />
              <span>เลือกรายชื่อ:</span>
            </label>
            <select
              id="action-grid-member-select"
              value={selectedMemberId}
              onChange={(e) => {
                setSelectedMemberId(e.target.value);
                if (e.target.value !== 'all') {
                  setTeamFilter('all');
                }
              }}
              className="min-h-[42px] min-w-[180px] flex-1 @tablet:flex-initial px-3 py-1.5 rounded-xl bg-white border border-[#F9A8D4] text-xs @tablet:text-sm font-display font-semibold text-[#4A2511] focus:outline-none focus:border-[#DB2777] cursor-pointer"
            >
              <option value="all">แสดงรายชื่อทุกคน ({members.length} คน)</option>
              {TEAM_ORDER.map((teamId) => {
                const teamMembers = members.filter((m) => m.team === teamId);
                if (teamMembers.length === 0) return null;
                return (
                  <optgroup key={teamId} label={TEAM_META[teamId].name}>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nickname} ({m.fullName})
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>

            {selectedMember && (
              <button
                type="button"
                onClick={() => setSelectedMemberId('all')}
                className="min-h-[42px] px-3 rounded-xl bg-white hover:bg-[#FFF1F2] border border-[#FBCFE8] text-xs font-display font-semibold text-[#BE123C] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>ดูทุกคน</span>
              </button>
            )}
          </div>

          {/* Team & Pending Quick Filter Buttons */}
          {selectedMemberId === 'all' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'ทุกคน' },
                  { id: 'elder', label: 'พี่โต' },
                  { id: 'senior', label: 'เด็กโต' },
                  { id: 'junior', label: 'เด็กเล็ก' },
                  { id: 'pending', label: 'ยังไม่เช็คอิน' },
                ] as const
              ).map((tab) => {
                const active = teamFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTeamFilter(tab.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-display font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#DB2777] text-white shadow-2xs'
                        : 'bg-white hover:bg-[#FFFBEB] border border-[#FBCFE8] text-[#7C4D33]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Active Dynamic Schedule Buttons with Direct Member Roster */}
      <div
        className={`grid gap-4 items-stretch ${
          schedule.activeActions.length === 1
            ? 'grid-cols-1'
            : 'grid-cols-1 @desktop:grid-cols-2'
        }`}
      >
        {schedule.activeActions.length > 0 ? (
          schedule.activeActions.map((action) => {
            const counts = getDoneCount(action.id);
            const eligibleMembers = members.filter((m) =>
              isMemberAllowedForAction(m, action.id, permissions, schedule.isSaturdayFreeDay)
            );
            const filteredMembers = eligibleMembers.filter((m) => {
              if (selectedMemberId !== 'all') {
                return m.id === selectedMemberId;
              }
              if (teamFilter === 'pending') {
                return (
                  action.id === 'deposit_charge' ||
                  !hasDoneActionToday(logs, m.id, action.id, clock.dateKey)
                );
              }
              if (teamFilter !== 'all') {
                return m.team === teamFilter;
              }
              return true;
            });
            const verificationMode = permissions[action.id]?.verificationMode ?? 'pin';
            const cameraAllowed =
              verificationMode === 'both' || verificationMode === 'camera';
            const isPrimaryPink =
              action.category === 'phone' ||
              action.id === 'go_school_junior' ||
              action.id === 'go_school_senior';
            const isSingleAction = schedule.activeActions.length === 1;

            return (
              <div
                key={action.id}
                className={`w-full rounded-3xl overflow-hidden border-2 flex flex-col ${
                  isPrimaryPink
                    ? 'border-[#F472B6] shadow-[0_10px_28px_rgba(244,114,182,0.22)]'
                    : 'border-[#F9A8D4] shadow-[0_6px_20px_rgba(244,114,182,0.12)]'
                } bg-white`}
              >
                {/* Action Header Banner */}
                <div
                  className={`group flex items-stretch ${
                    isPrimaryPink
                      ? 'bg-[#F472B6] text-white'
                      : 'bg-[#FDF2F8] border-b border-[#FCE7F3] text-[#4A2511]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectAction(action)}
                    className={`flex-1 min-w-0 p-4 @tablet:px-5 @tablet:py-4 pr-2 text-left cursor-pointer active:scale-[0.995] transition-colors flex items-center justify-between gap-3 ${
                      isPrimaryPink ? 'hover:bg-[#EC4899]' : 'hover:bg-[#FCE7F3]/80'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-display font-bold text-base @tablet:text-xl leading-snug">
                        {action.label}
                      </div>
                      <p
                        className={`text-xs @tablet:text-sm leading-relaxed ${
                          isPrimaryPink ? 'text-white/95' : 'text-[#5C321A]'
                        }`}
                      >
                        {permissions[action.id]?.customDescription
                          ? action.description
                          : action.id === 'go_school_junior'
                          ? `ตรงเวลา ≤ ${schoolJuniorCutoff} น. · สายนาทีละ 5 บ. (เด็กเล็กเพดาน 20 บ.)`
                          : action.id === 'go_school_senior'
                          ? `ตรงเวลา ≤ ${schoolSeniorCutoff} น. · สายนาทีละ 5 บ. (เด็กโตเพดาน 50 บ.)`
                          : action.description}
                      </p>
                      <div
                        className={`text-xs font-medium tabular-nums pt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 ${
                          isPrimaryPink ? 'text-white/95' : 'text-[#7C4D33]'
                        }`}
                      >
                        <span>
                          ช่วงเวลา {action.timeWindowLabel} · เช็คอินแล้ว {counts.completed}/{counts.total} คน
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {verificationMode === 'no_pin' ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              กดชื่ออย่างเดียว
                            </>
                          ) : verificationMode === 'camera' ? (
                            <>
                              <Camera className="w-3.5 h-3.5" />
                              แตะชื่อเพื่อถ่ายรูป
                            </>
                          ) : verificationMode === 'both' ? (
                            <>
                              <Camera className="w-3.5 h-3.5" />
                              แตะชื่อ (PIN / กล้อง)
                            </>
                          ) : (
                            <>
                              <KeyRound className="w-3.5 h-3.5" />
                              แตะชื่อเพื่อใส่ PIN
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Right Controls: Settings button to configure allowed kids + Chevron */}
                  <div className="flex items-center p-3 pl-1 gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onConfigureActionPermission(action)}
                      aria-label={`ตั้งค่าผู้มีสิทธิ์กดปุ่ม ${action.shortLabel}`}
                      title="เลือกรายชื่อผู้มีสิทธิ์กดปุ่มนี้"
                      className={`h-10 px-2.5 rounded-2xl flex items-center justify-center gap-1.5 text-xs font-display font-semibold transition-colors cursor-pointer ${
                        isPrimaryPink
                          ? 'bg-white/20 hover:bg-white/35 text-white'
                          : 'bg-white hover:bg-[#FCE7F3] border border-[#FBCFE8] text-[#9D174D]'
                      }`}
                    >
                      <Settings className="w-4 h-4 shrink-0" />
                      <span className="hidden @tablet:inline">เลือกรายชื่อสิทธิ์</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAction(action)}
                      aria-label={`เปิดปุ่ม ${action.shortLabel}`}
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-transform duration-150 group-hover:translate-x-0.5 cursor-pointer ${
                        isPrimaryPink
                          ? 'bg-white/20 hover:bg-white/35 text-white'
                          : 'bg-white hover:bg-[#FCE7F3] border border-[#FBCFE8] text-[#DB2777]'
                      }`}
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Direct Interactive Member List right under the Action Header */}
                <div className="p-3.5 @tablet:p-4 bg-[#FFFDF9] flex-1 space-y-3.5">
                  {eligibleMembers.length === 0 ? (
                    <div className="text-center py-5 text-[#7C4D33] text-xs @tablet:text-sm">
                      ยังไม่มีรายชื่อที่มีสิทธิ์กดปุ่มนี้ (พี่เลี้ยงตั้งค่าเพิ่มได้ที่ปุ่มเลือกรายชื่อสิทธิ์ด้านบน)
                    </div>
                  ) : filteredMembers.length === 0 ? (
                    <div className="text-center py-4 text-[#7C4D33] text-xs @tablet:text-sm">
                      {selectedMember
                        ? `${selectedMember.nickname} ไม่ได้อยู่ในกลุ่มสิทธิ์ของปุ่มนี้`
                        : teamFilter === 'pending'
                        ? 'สมาชิกในปุ่มนี้เช็คอินครบทุกคนแล้ว 🎉'
                        : 'ไม่มีรายชื่อในทีมที่เลือกสำหรับปุ่มนี้'}
                    </div>
                  ) : (
                    TEAM_ORDER.map((teamId) => {
                      const teamKids = filteredMembers.filter((m) => m.team === teamId);
                      if (teamKids.length === 0) return null;

                      return (
                        <div key={teamId} className="space-y-2">
                          <div className="flex items-center justify-between px-0.5">
                            <h3 className="font-display font-semibold text-xs @tablet:text-sm text-[#7C4D33]">
                              {TEAM_META[teamId].name} · {teamKids.length} คน
                            </h3>
                            {action.caretakerAssistsJunior && teamId === 'junior' && (
                              <span className="text-[11px] font-medium text-[#DB2777]">
                                พี่เลี้ยงช่วยกดยืนยัน
                              </span>
                            )}
                          </div>

                          <div
                            className={`grid gap-2 ${
                              selectedMember
                                ? 'grid-cols-1 max-w-md'
                                : isSingleAction
                                ? 'grid-cols-2 @tablet:grid-cols-3 @desktop:grid-cols-4'
                                : 'grid-cols-2 @tablet:grid-cols-3 @desktop:grid-cols-2'
                            }`}
                          >
                            {teamKids.map((kid) => {
                              const todayLog = logs.find(
                                (l) =>
                                  l.memberId === kid.id &&
                                  l.actionId === action.id &&
                                  l.dateKey === clock.dateKey
                              );
                              const alreadyDone =
                                action.id !== 'deposit_charge' &&
                                hasDoneActionToday(logs, kid.id, action.id, clock.dateKey);

                              const missingUniform =
                                Boolean(action.requiresUniformChecked) &&
                                !hasDoneActionToday(
                                  logs,
                                  kid.id,
                                  'uniform_and_phone',
                                  clock.dateKey
                                );

                              const disabled = alreadyDone || missingUniform;

                              const triggerMember = (preferredMethod: 'pin' | 'camera') => {
                                if (onSelectMemberForAction) {
                                  onSelectMemberForAction(action, kid, preferredMethod);
                                } else {
                                  onSelectAction(action);
                                }
                              };

                              return (
                                <div
                                  key={kid.id}
                                  className={`flex items-stretch rounded-2xl border overflow-hidden transition-all ${
                                    alreadyDone
                                      ? 'bg-[#ECFDF5]/65 border-[#A7F3D0] opacity-85'
                                      : missingUniform
                                      ? 'bg-[#FFFBEB] border-[#FDE68A] opacity-80'
                                      : 'bg-white border-[#FBCFE8] hover:border-[#F472B6] shadow-2xs'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() =>
                                      triggerMember(
                                        verificationMode === 'camera' ? 'camera' : 'pin'
                                      )
                                    }
                                    className={`flex-1 min-w-0 min-h-[54px] px-2.5 py-2 text-left flex items-center gap-2 transition-colors ${
                                      disabled
                                        ? 'cursor-not-allowed'
                                        : 'hover:bg-[#FDF2F8] active:bg-[#FCE7F3] cursor-pointer'
                                    }`}
                                  >
                                    <MemberAvatar member={kid} size="sm" />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1">
                                        <span className="font-display font-bold text-sm @tablet:text-[15px] text-[#4A2511] truncate">
                                          {kid.nickname}
                                        </span>
                                        {alreadyDone && (
                                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                                        )}
                                        {missingUniform && !alreadyDone && (
                                          <Lock className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                                        )}
                                      </div>
                                      <p className="text-[11px] text-[#7C4D33] truncate leading-tight mt-0.5 tabular-nums">
                                        {alreadyDone
                                          ? `เช็คอินแล้ว${todayLog ? ` ${todayLog.timeString} น.` : ''}`
                                          : missingUniform
                                          ? 'ต้องตรวจชุดก่อน'
                                          : kid.fullName}
                                      </p>
                                    </div>
                                  </button>

                                  {cameraAllowed && !disabled && (
                                    <button
                                      type="button"
                                      onClick={() => triggerMember('camera')}
                                      aria-label={`ถ่ายภาพเช็คอินของ ${kid.nickname}`}
                                      title={`ถ่ายรูปส่งของ ${kid.nickname}`}
                                      className="w-11 shrink-0 border-l border-[#FCE7F3] bg-[#FDF2F8] hover:bg-[#F472B6] text-[#DB2777] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                                    >
                                      <Camera className="w-4 h-4" />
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
              </div>
            );
          })
        ) : (
          !schedule.isSaturdayFreeDay && (
            <div className="bg-white/90 border-2 border-[#FCE7F3] rounded-3xl p-5 flex flex-col justify-center text-center">
              <p className="font-display font-semibold text-base text-[#4A2511]">
                ขณะนี้ยังไม่อยู่ในช่วงเวลาปุ่มเช็คอินหลัก
              </p>
              <p className="text-sm text-[#7C4D33] mt-1">{schedule.upcomingHint}</p>
            </div>
          )
        )}
      </div>
    </section>
  );
};
