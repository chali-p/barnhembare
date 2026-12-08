import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  KeyRound,
  LayoutGrid,
  Lock,
  Settings,
  Shirt,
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
import { BearFestivalTheme } from '../utils/bearFestivals';
import { LaundryScheduleInfo } from '../utils/laundrySchedule';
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

function shouldAutoHideWhenAllCompleted(action: ActionDefinition): boolean {
  return action.id !== 'deposit_charge' && !action.isAlwaysAvailable;
}

interface DynamicActionGridProps {
  schedule: ActiveScheduleContext;
  clock: EffectiveClock;
  activeFestival: BearFestivalTheme;
  laundrySchedule: LaundryScheduleInfo;
  pendingKidExtrasCount?: number;
  bearHeaderSlot?: React.ReactNode;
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
  onOpenLaundrySchedule: () => void;
  onOpenKidExtras: () => void;
  onOpenFestivalPicker?: () => void;
}

export const DynamicActionGrid: React.FC<DynamicActionGridProps> = ({
  schedule,
  clock,
  activeFestival,
  laundrySchedule,
  pendingKidExtrasCount = 0,
  bearHeaderSlot,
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
  onOpenLaundrySchedule,
  onOpenKidExtras,
  onOpenFestivalPicker,
}) => {
  const palette = activeFestival.palette;
  const [rosterFilter, setRosterFilter] = useState<string>('all');
  const penaltyMembers = members.filter((m) => m.noFreeDayPenalty);
  const selectedMemberId = rosterFilter.startsWith('member:')
    ? rosterFilter.slice('member:'.length)
    : 'all';
  const teamFilter: 'all' | TeamId | 'pending' =
    rosterFilter === 'pending'
      ? 'pending'
      : rosterFilter.startsWith('team:')
      ? (rosterFilter.slice('team:'.length) as TeamId)
      : 'all';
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
    <section
      className="bg-white/95 border-2 rounded-3xl p-4 @tablet:p-6 shadow-[0_12px_32px_rgba(20,83,61,0.08)] space-y-4 transition-colors duration-300"
      style={{ borderColor: palette.cardBorderHex }}
    >
      {/* Section Header: Mini Interactive Bear + ปุ่มคำสั่ง · Date · Seconds Clock · Next Single Activity (Left) + Festival + เพิ่มเติมอื่นๆ (Right) */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
        style={{ borderColor: palette.dividerHex }}
      >
        <div className="min-w-0 flex-1 flex items-center gap-3 @tablet:gap-3.5">
          {bearHeaderSlot && (
            <div className="w-14 h-16 @tablet:w-16 @tablet:h-[72px] shrink-0 select-none flex items-center justify-center">
              {bearHeaderSlot}
            </div>
          )}

          <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[#1D2D26]">
            <h2 className="font-display font-bold text-base @tablet:text-xl text-[#1D2D26] inline-flex items-center gap-1.5">
              <Clock
                className="w-4 h-4 @tablet:w-5 @tablet:h-5 shrink-0 self-center"
                style={{ color: palette.primaryTextHex }}
              />
              <span>
                ปุ่มคำสั่ง · {clock.dayName} {clock.thaiDateDisplay}
              </span>
            </h2>
            <span style={{ color: palette.cardBorderHex }} aria-hidden="true">
              ·
            </span>
            <span
              className="font-mono font-bold text-base @tablet:text-xl tabular-nums"
              style={{ color: palette.primaryTextHex }}
            >
              {clock.timeWithSeconds} น.
            </span>
            {schedule.nextActivityAnnouncement && (
              <>
                <span style={{ color: palette.softBorderHex }} aria-hidden="true">
                  ·
                </span>
                <span
                  className="font-display font-semibold text-xs @tablet:text-sm"
                  style={{ color: palette.accentTextHex }}
                >
                  {schedule.nextActivityAnnouncement}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {onOpenFestivalPicker && (
            <button
              type="button"
              onClick={onOpenFestivalPicker}
              className="justify-center min-h-[42px] px-3 py-2 rounded-2xl border text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap bg-white hover:opacity-90"
              style={{
                borderColor: palette.cardBorderHex,
                color: palette.primaryTextHex,
                backgroundColor: palette.softBgHex,
              }}
              title="เปลี่ยนธีมเทศกาลหน้าแรก (เลือกก่อนวันเทศกาลได้)"
            >
              <span className="text-base leading-none" aria-hidden="true">
                {activeFestival.emoji}
              </span>
              <span className="hidden @tablet:inline">{activeFestival.shortName}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenKidExtras}
            className="justify-center min-h-[42px] px-3.5 py-2 rounded-2xl text-white text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 cursor-pointer shrink-0 whitespace-nowrap shadow-xs"
            style={{ backgroundColor: palette.primaryBgHex }}
            title="เพิ่มเติมอื่นๆ สำหรับเด็ก (แจ้งเจ็บป่วย, ของหาย, เบิกซื้อของ, ใบเสร็จ, ไซส์เสื้อผ้า, น้ำหนักส่วนสูง)"
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span>เพิ่มเติมอื่นๆ</span>
            {pendingKidExtrasCount > 0 && (
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F472B6] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                {pendingKidExtrasCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Combined Row: Caregiver Attendance Status (Left) + Single Compact Member/Filter Dropdown (Right) */}
      <div className="flex flex-col @tablet:flex-row @tablet:items-center justify-between gap-2.5">
        {/* Live Caregiver Duty / Leave / Day-Off Status */}
        <div
          aria-live="polite"
          className="flex-1 min-w-0 rounded-2xl bg-[#E8F8F0] border border-[#A7F3D0] px-3.5 py-2.5 text-xs space-y-1"
        >
          {caregiverTodaySummary.onDuty.length > 0 && (
            <div className="flex items-start gap-2.5 leading-snug">
              <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                <span className="w-2 h-2 rounded-full bg-[#059669] shrink-0" />
                <span className="font-display font-semibold text-[#14533D]">เข้างาน:</span>
              </div>
              <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 tabular-nums">
                {caregiverTodaySummary.onDuty.map((item) => (
                  <div key={item.id} className="flex items-baseline gap-1.5 whitespace-nowrap">
                    <strong className="font-semibold text-[#1D2D26]">{item.nickname}</strong>
                    <span className="text-[#047857] font-medium">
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
                  ? 'pt-1 border-t border-[#A7F3D0]/80'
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
                    <span className="text-[#1D2D26]">
                      {caregiverTodaySummary.onLeaveToday.map((lv, idx) => (
                        <React.Fragment key={lv.id}>
                          {idx > 0 && <span className="text-[#64748B] mx-1.5">·</span>}
                          <strong className="font-semibold">{lv.nickname}</strong>{' '}
                          <span className="text-[#9A3412]">({lv.typeLabel})</span>
                          {lv.replacement && (
                            <span className="text-[#52645B]"> คนแทนกะ: {lv.replacement}</span>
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
                      <span className="w-2 h-2 rounded-full bg-[#A16207]/70 shrink-0" />
                      <strong className="font-semibold text-[#1D2D26]">{nickname}</strong>
                      <span className="font-display font-semibold text-[#6B4408]">วันหยุด</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {caregiverTodaySummary.onDuty.length === 0 &&
            caregiverTodaySummary.onLeaveToday.length === 0 &&
            caregiverTodaySummary.weeklyOffToday.length === 0 && (
              <div className="flex items-center gap-2 leading-snug text-[#52645B]">
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                <span>ยังไม่มีพี่เลี้ยงลงเวลาเข้างานขณะนี้</span>
              </div>
            )}
        </div>

        {/* Single Combined Member & Team/Status Selector on the Right */}
        {!schedule.isSaturdayFreeDay && schedule.activeActions.length > 0 && (
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="relative flex items-center border rounded-2xl px-2.5 py-1 flex-1 @tablet:flex-initial"
              style={{
                backgroundColor: palette.softBgHex,
                borderColor: palette.softBorderHex,
              }}
            >
              <Users
                className="w-4 h-4 shrink-0 mr-1.5"
                style={{ color: palette.primaryTextHex }}
                aria-hidden="true"
              />
              <select
                id="action-grid-member-select"
                aria-label="เลือกรายชื่อหรือกรองทีม"
                value={rosterFilter}
                onChange={(e) => setRosterFilter(e.target.value)}
                className="min-h-[36px] bg-transparent text-xs @tablet:text-sm font-display font-semibold text-[#1D2D26] focus:outline-none cursor-pointer pr-1 max-w-[230px]"
              >
                <option value="all">ทุกคน ({members.length} คน)</option>
                <optgroup label="กรองตามกลุ่ม / สถานะ">
                  <option value="pending">เฉพาะยังไม่เช็คอิน</option>
                  <option value="team:elder">เฉพาะทีมพี่โต</option>
                  <option value="team:senior">เฉพาะทีมเด็กโต</option>
                  <option value="team:junior">เฉพาะทีมเด็กเล็ก</option>
                </optgroup>
                {TEAM_ORDER.map((teamId) => {
                  const teamMembers = members.filter((m) => m.team === teamId);
                  if (teamMembers.length === 0) return null;
                  return (
                    <optgroup key={teamId} label={`เลือกชื่อ · ${TEAM_META[teamId].name}`}>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={`member:${m.id}`}>
                          {m.nickname} ({m.fullName})
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>

            {rosterFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setRosterFilter('all')}
                title="ล้างตัวกรองเพื่อดูทุกคน"
                aria-label="ล้างตัวกรองเพื่อดูทุกคน"
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-2xl bg-white hover:bg-[#FFF1F2] border border-[#F5D0E0] text-xs font-display font-semibold text-[#BE123C] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Saturday Free Day Notice */}
      {schedule.isSaturdayFreeDay && (
        <div className="bg-[#FDF2F8]/65 border border-[#F5D0E0] rounded-3xl p-6 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-white border border-[#F5D0E0] text-[#14533D] flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-xl text-[#1D2D26]">
            วันเสาร์ Free Day — พักผ่อนตามอัธยาศัย
          </h3>
          <p className="text-sm text-[#52645B] max-w-lg mx-auto leading-relaxed">
            ปิดปุ่มเช็คอินประจำวันชั่วคราว ขอให้เด็กๆ พักผ่อนและทำกิจกรรมอย่างมีความสุข
            (ยังคงกติกาห้ามนำมือถือเข้าห้องนอนเหมือนเดิมนะ)
          </p>

          {penaltyMembers.length > 0 && (
            <div className="mt-4 pt-4 border-t border-[#F5D0E0] text-left max-w-xl mx-auto">
              <div className="flex items-start gap-2.5 text-[#9F1239]">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">
                    รายชื่อผู้ติดสถานะ &quot;งด Free Day วันเสาร์&quot; ({penaltyMembers.length} คน)
                  </p>
                  <p className="text-xs text-[#52645B] mt-1">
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

      {/* Active Dynamic Schedule Buttons with Direct Member Roster */}
      {(() => {
        const visibleActions: ActionDefinition[] = [];
        const hiddenCompletedActions: { action: ActionDefinition; total: number }[] = [];

        for (const act of schedule.activeActions) {
          const c = getDoneCount(act.id);
          if (
            shouldAutoHideWhenAllCompleted(act) &&
            c.total > 0 &&
            c.completed >= c.total
          ) {
            hiddenCompletedActions.push({ action: act, total: c.total });
          } else {
            visibleActions.push(act);
          }
        }

        return (
          <div
            className={`grid gap-4 items-stretch ${
              visibleActions.length <= 1
                ? 'grid-cols-1'
                : 'grid-cols-1 @desktop:grid-cols-2'
            }`}
          >
            {visibleActions.length > 0 ? (
              visibleActions.map((action) => {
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
                const isPrimaryForest =
                  action.category === 'phone' ||
                  action.id === 'go_school_junior' ||
                  action.id === 'go_school_senior';
                const isSingleAction = visibleActions.length === 1;

            return (
              <div
                key={action.id}
                className="w-full rounded-3xl overflow-hidden border-2 flex flex-col bg-white shadow-[0_8px_24px_rgba(20,83,61,0.08)]"
                style={{
                  borderColor: isPrimaryForest ? palette.cardBorderHex : palette.softBorderHex,
                }}
              >
                {/* Action Header Banner */}
                <div
                  className={`group flex items-stretch ${
                    isPrimaryForest ? 'text-white' : 'border-b text-[#1D2D26]'
                  }`}
                  style={
                    isPrimaryForest
                      ? { backgroundColor: palette.primaryBgHex }
                      : {
                          backgroundColor: palette.softBgHex,
                          borderColor: palette.softBorderHex,
                        }
                  }
                >
                  <button
                    type="button"
                    onClick={() => onSelectAction(action)}
                    className={`flex-1 min-w-0 p-4 @tablet:px-5 @tablet:py-4 pr-2 text-left cursor-pointer active:scale-[0.995] transition-opacity flex items-center justify-between gap-3 ${
                      isPrimaryForest ? 'hover:opacity-95' : 'hover:opacity-90'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-display font-bold text-base @tablet:text-xl leading-snug">
                        {action.label}
                      </div>
                      <p
                        className={`text-xs @tablet:text-sm leading-relaxed ${
                          isPrimaryForest ? 'text-white/90' : 'text-[#52645B]'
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
                          isPrimaryForest ? 'text-[#D1FAE5]' : 'text-[#52645B]'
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

                  {/* Right Controls: Laundry Duty (only on กลับบ้าน + เก็บมือถือ) + Permissions + Chevron */}
                  <div className="flex flex-wrap items-center justify-end p-3 pl-1 gap-2 shrink-0">
                    {action.id === 'return_home' && (
                      <button
                        type="button"
                        onClick={onOpenLaundrySchedule}
                        className={`min-h-[40px] px-3 py-1.5 rounded-2xl border text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap shadow-xs ${
                          laundrySchedule.type === 'male'
                            ? 'bg-[#EFF6FF] hover:bg-white border-[#BFDBFE] text-[#1E40AF]'
                            : laundrySchedule.type === 'female'
                            ? 'bg-[#FDF2F8] hover:bg-white border-[#F5D0E0] text-[#9D174D]'
                            : 'bg-[#FEF9C3] hover:bg-white border-[#FDE68A] text-[#6B4408]'
                        }`}
                        title="แตะเพื่อดูรายชื่อและตารางซักผ้าประจำบ้าน"
                      >
                        <Shirt className="w-4 h-4 shrink-0" />
                        <span>{laundrySchedule.badgeText}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onConfigureActionPermission(action)}
                      aria-label={`ตั้งค่าผู้มีสิทธิ์กดปุ่ม ${action.shortLabel}`}
                      title="เลือกรายชื่อผู้มีสิทธิ์กดปุ่มนี้"
                      className={`h-10 px-2.5 rounded-2xl flex items-center justify-center gap-1.5 text-xs font-display font-semibold transition-colors cursor-pointer ${
                        isPrimaryForest
                          ? 'bg-white/15 hover:bg-white/25 text-white'
                          : 'bg-white hover:bg-[#FCE7F3] border border-[#F5D0E0] text-[#9D174D]'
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
                        isPrimaryForest
                          ? 'bg-white/15 hover:bg-white/25 text-white'
                          : 'bg-white hover:bg-[#FCE7F3] border border-[#F5D0E0] text-[#14533D]'
                      }`}
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Direct Interactive Member List right under the Action Header */}
                <div className="p-3.5 @tablet:p-4 bg-[#FAFCFB] flex-1 space-y-3.5">
                  {eligibleMembers.length === 0 ? (
                    <div className="text-center py-5 text-[#52645B] text-xs @tablet:text-sm">
                      ยังไม่มีรายชื่อที่มีสิทธิ์กดปุ่มนี้ (พี่เลี้ยงตั้งค่าเพิ่มได้ที่ปุ่มเลือกรายชื่อสิทธิ์ด้านบน)
                    </div>
                  ) : filteredMembers.length === 0 ? (
                    <div className="text-center py-4 text-[#52645B] text-xs @tablet:text-sm">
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
                            <h3 className="font-display font-semibold text-xs @tablet:text-sm text-[#33413A]">
                              {TEAM_META[teamId].name} · {teamKids.length} คน
                            </h3>
                            {action.caretakerAssistsJunior && teamId === 'junior' && (
                              <span className="text-[11px] font-medium text-[#14533D]">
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
                                  className={`flex items-stretch rounded-2xl border-2 overflow-hidden transition-all ${
                                    alreadyDone
                                      ? 'bg-[#D1FAE5]/85 border-[#059669]'
                                      : missingUniform
                                      ? 'bg-[#FEF9C3]/80 border-[#FDE68A] opacity-85'
                                      : 'animate-pending-blink hover:border-[#DB2777]'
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
                                        : 'hover:bg-[#FDF2F8]/60 active:bg-[#FCE7F3] cursor-pointer'
                                    }`}
                                  >
                                    <MemberAvatar member={kid} size="sm" />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-display font-bold text-sm @tablet:text-[15px] text-[#1D2D26] truncate">
                                          {kid.nickname}
                                        </span>
                                        {alreadyDone && (
                                          <CheckCircle2 className="w-4 h-4 fill-[#047857] text-white shrink-0" />
                                        )}
                                        {missingUniform && !alreadyDone && (
                                          <Lock className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
                                        )}
                                      </div>
                                      <p
                                        className={`text-[11px] truncate leading-tight mt-0.5 tabular-nums ${
                                          alreadyDone
                                            ? 'font-semibold text-[#065F46]'
                                            : missingUniform
                                            ? 'text-[#6B4408]'
                                            : 'font-medium text-[#BE185D]'
                                        }`}
                                      >
                                        {alreadyDone
                                          ? `เช็คอินแล้ว${todayLog ? ` ${todayLog.timeString} น.` : ''}`
                                          : missingUniform
                                          ? 'ต้องตรวจชุดก่อน'
                                          : `${kid.fullName} · แตะกด`}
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
            ) : hiddenCompletedActions.length > 0 ? (
              <div className="bg-[#ECFDF5] border-2 border-[#6EE7B7] rounded-3xl p-5 flex flex-col items-center justify-center text-center gap-1.5">
                <div className="inline-flex items-center gap-1.5 font-display font-bold text-base text-[#047857]">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>เช็คอินครบทุกคนแล้ว!</span>
                </div>
                <p className="text-xs @tablet:text-sm text-[#065F46]">
                  {hiddenCompletedActions
                    .map((item) => `${item.action.shortLabel} (${item.total}/${item.total} คน)`)
                    .join(' · ')}{' '}
                  ครบเรียบร้อยแล้ว
                </p>
                {schedule.upcomingHint && (
                  <p className="text-xs text-[#047857]/90 mt-0.5">{schedule.upcomingHint}</p>
                )}
              </div>
            ) : (
              !schedule.isSaturdayFreeDay && (
                <div className="bg-white/90 border-2 border-[#B7E4CE] rounded-3xl p-5 flex flex-col justify-center text-center">
                  <p className="font-display font-semibold text-base text-[#1D2D26]">
                    ขณะนี้ยังไม่อยู่ในช่วงเวลาปุ่มเช็คอินหลัก
                  </p>
                  <p className="text-sm text-[#52645B] mt-1">{schedule.upcomingHint}</p>
                </div>
              )
            )}
          </div>
        );
      })()}
    </section>
  );
};
