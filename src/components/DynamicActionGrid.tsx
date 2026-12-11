import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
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
} from 'lucide-react';
import { TEAM_META } from '../data/initialData';
import {
  ActionDefinition,
  ActionId,
  ActionPermission,
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverLeaveUpdatePatch,
  CaregiverShiftLog,
  CheckInLog,
  Member,
  TeamId,
} from '../types/routine';
import { BearFestivalTheme } from '../utils/bearFestivals';
import { LaundryScheduleInfo } from '../utils/laundrySchedule';
import {
  ActiveScheduleContext,
  ActiveScheduleMode,
  EffectiveClock,
  evaluateActionCheckInTiming,
  getHolidayBannerInfo,
  hasDoneActionToday,
  isMemberAllowedForAction,
  resolveActiveScheduleMode,
} from '../utils/scheduleEngine';
import { evaluateCaregiverStatuses } from '../utils/caregiverSchedule';
import { ADVANCE_LEAVE_TYPE_OPTIONS, getLeaveTypeLabel } from '../utils/caregiverLeaveEngine';
import { CaregiverQuickStatusLeaveModal } from './CaregiverQuickStatusLeaveModal';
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
  onConfigureActionPermission?: (action: ActionDefinition) => void;
  onOpenLaundrySchedule: () => void;
  onOpenKidExtras: () => void;
  onOpenActionSettings?: () => void;
  onSelectScheduleMode?: (mode: ActiveScheduleMode) => void;
  onAddCaregiverLeave?: (leave: CaregiverLeaveRequest) => void;
  onUpdateCaregiverLeave?: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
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
  onOpenLaundrySchedule,
  onOpenKidExtras,
  onOpenActionSettings,
  onSelectScheduleMode,
  onAddCaregiverLeave,
  onUpdateCaregiverLeave,
}) => {
  const palette = activeFestival.palette;
  const penaltyMembers = members.filter((m) => m.noFreeDayPenalty);
  const [quickStatusModalOpen, setQuickStatusModalOpen] = useState(false);
  const isQuickStatusEditable =
    settings.caregiverAttendanceEnabled === false &&
    Boolean(onAddCaregiverLeave && onUpdateCaregiverLeave);
  const activeScheduleMode = useMemo(() => resolveActiveScheduleMode(settings), [settings]);
  const holidayBanner = useMemo(
    () => getHolidayBannerInfo(clock, settings),
    [clock, settings]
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
      clockIn: st.activeLog?.clockInTime ?? st.autoShiftStartLabel ?? '-',
      clockOut: st.unlockClockOutTimeLabel ?? st.autoShiftEndLabel ?? '-',
      isAutoDuty: st.isAutoDuty,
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
      className="bg-[#FCFBF7]/95 border-2 rounded-3xl p-4 @tablet:p-6 shadow-[0_12px_32px_rgba(72,130,108,0.08)] space-y-4 transition-colors duration-300"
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

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[#1D2D26]">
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

            {holidayBanner && (
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-display font-bold ${
                  holidayBanner.isHolidayToday
                    ? 'bg-[#FFF7ED] border-[#FDBA74] text-[#C2410C]'
                    : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                <span>{holidayBanner.badgeLabel}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 shrink-0 ml-auto">
          {onSelectScheduleMode && (
            <div
              role="group"
              aria-label="เลือกโหมดวันเช็คอิน"
              className="inline-flex items-center p-1 rounded-full bg-[#E7F3EC] border border-[#BFE0D0] shadow-xs shrink-0"
            >
              {(
                [
                  { id: 'school', label: 'วันไปโรงเรียน' },
                  { id: 'holiday', label: 'วันหยุด' },
                  { id: 'weekend', label: 'วันหยุดสุดสัปดาห์' },
                ] as const
              ).map((opt) => {
                const active = activeScheduleMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectScheduleMode(opt.id)}
                    className={`min-h-[34px] px-3 @tablet:px-3.5 py-1.5 rounded-full text-xs @tablet:text-[13px] font-display transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#48826C] text-white font-bold shadow-xs'
                        : 'bg-transparent text-[#3D6A58]/85 hover:text-[#2B5343] font-semibold'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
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
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#C98765] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                {pendingKidExtrasCount}
              </span>
            )}
          </button>

          {onOpenActionSettings && (
            <button
              type="button"
              onClick={onOpenActionSettings}
              aria-label="ตั้งค่าปุ่มคำสั่ง"
              title="ตั้งค่าปุ่มคำสั่ง (แยกโซนวันไปโรงเรียน / วันหยุด)"
              className="justify-center w-[42px] h-[42px] rounded-2xl border bg-[#FCFBF7] hover:bg-[#F5F0E6] transition-colors inline-flex items-center cursor-pointer shrink-0 shadow-xs"
              style={{
                borderColor: palette.cardBorderHex,
                color: palette.primaryTextHex,
              }}
            >
              <Settings className="w-4 h-4 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Live Caregiver Attendance Status */}
      <div className="flex flex-col">
        {/* Live Caregiver Duty / Leave / Day-Off Status */}
        <div
          aria-live="polite"
          role={isQuickStatusEditable ? 'button' : undefined}
          tabIndex={isQuickStatusEditable ? 0 : undefined}
          onClick={isQuickStatusEditable ? () => setQuickStatusModalOpen(true) : undefined}
          onKeyDown={
            isQuickStatusEditable
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setQuickStatusModalOpen(true);
                  }
                }
              : undefined
          }
          title={
            isQuickStatusEditable
              ? 'คลิกเพื่อลงชื่อลาให้เพื่อน หรือระบุคนโยกกะแทน (ใส่รหัส PIN พี่เลี้ยงได้ทุกคน)'
              : undefined
          }
          className={`w-full rounded-2xl bg-[#EAF5EE] border border-[#BBE0CC] px-3.5 py-2.5 text-xs flex flex-col @tablet:flex-row @tablet:items-center justify-between gap-2 ${
            isQuickStatusEditable
              ? 'cursor-pointer hover:bg-[#E0F0E7] hover:border-[#8BC9AC] active:scale-[0.998] transition-all'
              : ''
          }`}
        >
          <div className="min-w-0 flex-1 space-y-1">
            {caregiverTodaySummary.onDuty.length > 0 && (
              <div className="flex items-start gap-2.5 leading-snug">
                <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                  <span className="w-2 h-2 rounded-full bg-[#48826C] shrink-0" />
                  <span className="font-display font-semibold text-[#2E5E4B]">
                    {settings.caregiverAttendanceEnabled === false
                      ? 'ขึ้นเวรอัตโนมัติ:'
                      : 'เข้างาน:'}
                  </span>
                </div>
                <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 tabular-nums">
                  {caregiverTodaySummary.onDuty.map((item) => (
                    <div key={item.id} className="flex items-baseline gap-1.5 whitespace-nowrap">
                      <strong className="font-semibold text-[#24342D]">{item.nickname}</strong>
                      <span className="text-[#48826C] font-medium">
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
                    ? 'pt-1 border-t border-[#BBE0CC]/80'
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
                  <span>
                    {settings.caregiverAttendanceEnabled === false
                      ? 'ยังไม่มีผู้ขึ้นเวรตามตารางขณะนี้'
                      : 'ยังไม่มีพี่เลี้ยงลงเวลาเข้างานขณะนี้'}
                  </span>
                </div>
              )}
          </div>

          {isQuickStatusEditable && (
            <div className="shrink-0 self-start @tablet:self-center inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FCFBF7]/90 border border-[#A6D4BE] text-[11px] font-display font-semibold text-[#356653]">
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>แก้คนลา / โยกกะแทน</span>
            </div>
          )}
        </div>
      </div>

      {/* Saturday Free Day Notice */}
      {schedule.isSaturdayFreeDay && (
        <div className="bg-[#F5F0E6]/75 border border-[#DFD4BE] rounded-3xl p-6 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#FCFBF7] border border-[#DFD4BE] text-[#48826C] flex items-center justify-center mx-auto">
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

      {/* Active & Outside-Window Locked Dynamic Schedule Buttons with Direct Member Roster */}
      {(() => {
        const openVisibleActions: ActionDefinition[] = [];
        const lockedVisibleActions: ActionDefinition[] = [];
        const hiddenCompletedActions: { action: ActionDefinition; total: number }[] = [];

        for (const act of schedule.activeActions) {
          const c = getDoneCount(act.id);
          if (
            shouldAutoHideWhenAllCompleted(act) &&
            c.total > 0 &&
            c.completed >= c.total
          ) {
            hiddenCompletedActions.push({ action: act, total: c.total });
          } else if (act.isLockedOutsideWindow) {
            lockedVisibleActions.push(act);
          } else {
            openVisibleActions.push(act);
          }
        }

        const isOverlappingActions = openVisibleActions.length >= 2;
        const isSoftEarthyMintTheme =
          activeFestival.id === 'normal' || activeFestival.id === 'christmas';

        return (
          <div className="space-y-3">
            {schedule.schoolPeriodMeta && (
              <div className="rounded-2xl bg-[#EFF6F1] border border-[#C6E2D3] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs @tablet:text-sm font-display font-bold text-[#2E5E4B]">
                  <span>{schedule.schoolPeriodMeta.emoji}</span>
                  <span>
                    กิจกรรม{schedule.schoolPeriodMeta.label} · แสดงเฉพาะ{schedule.schoolPeriodMeta.label} (
                    {schedule.schoolPeriodMeta.totalButtons} ปุ่ม)
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 text-[11px] font-display font-semibold">
                  {(
                    [
                      { id: 'morning', label: '☀️ เช้า' },
                      { id: 'evening', label: '🌤️ เย็น' },
                      { id: 'night', label: '🌙 ค่ำ' },
                    ] as const
                  ).map((period) => {
                    const isCurrent = schedule.schoolPeriodMeta?.id === period.id;
                    return (
                      <span
                        key={period.id}
                        className={`px-2 py-0.5 rounded-full transition-colors ${
                          isCurrent
                            ? 'bg-[#48826C] text-white font-bold shadow-xs'
                            : 'bg-[#DFEFE5] text-[#3B6A57]/80'
                        }`}
                      >
                        {period.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Single-line Pastel Mint Strip for Completed / Finished Activities */}
            {hiddenCompletedActions.length > 0 && (
              <div className="rounded-2xl bg-[#DDF2E7] border border-[#9FD5BC] px-3.5 py-2 flex items-center gap-2 overflow-hidden shadow-xs">
                <span className="inline-flex items-center gap-1.5 text-xs @tablet:text-sm font-display font-bold text-[#2A5C48] shrink-0 whitespace-nowrap">
                  <CheckCircle2 className="w-4 h-4 text-[#48826C] shrink-0" />
                  <span>กิจกรรมที่จบแล้ว:</span>
                </span>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  {hiddenCompletedActions.map((item) => (
                    <span
                      key={item.action.id}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C4EAD8] border border-[#84C9AB] text-[#1F4B3A] text-xs font-display font-bold shrink-0 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#3B7761] shrink-0" />
                      <span>
                        {item.action.shortLabel} ({item.total}/{item.total} คน)
                      </span>
                    </span>
                  ))}
                </div>
                {openVisibleActions.length === 0 && schedule.upcomingHint && (
                  <span
                    className="text-xs text-[#2A5C48]/80 font-medium truncate min-w-0 flex-1 text-right pl-2"
                    title={schedule.upcomingHint}
                  >
                    {schedule.upcomingHint}
                  </span>
                )}
              </div>
            )}

            {isOverlappingActions && (
              <div className="rounded-2xl bg-[#FAF4E4] border border-[#E6D3A3] px-3.5 py-2 text-xs text-[#7A5B22] font-display font-semibold flex items-center justify-between gap-2">
                <span>
                  มีปุ่มคำสั่งเปิดซ้อนกัน {openVisibleActions.length} ปุ่มในเวลานี้ · จิ้มปุ่มคำสั่งที่ต้องการเพื่อเปิดรายชื่อเช็คอิน
                </span>
              </div>
            )}
            {openVisibleActions.length > 0 ? (
              <div className="grid grid-cols-1 gap-3.5 items-stretch">
                {openVisibleActions.map((action) => {
                  const counts = getDoneCount(action.id);
                  const timing = evaluateActionCheckInTiming(clock, action);
                  const eligibleMembers = members.filter((m) =>
                    isMemberAllowedForAction(m, action.id, permissions, schedule.isSaturdayFreeDay)
                  );
                  const verificationMode = permissions[action.id]?.verificationMode ?? 'pin';
                  const cameraAllowed =
                    verificationMode === 'both' || verificationMode === 'camera';
                  const isPrimaryForest =
                    action.category === 'phone' ||
                    action.id === 'go_school_junior' ||
                    action.id === 'go_school_senior';
                  const isSolidPrimaryHeader = isPrimaryForest && !isSoftEarthyMintTheme;
                  const isSingleAction = openVisibleActions.length === 1;

                  return (
                    <div
                      key={action.id}
                      className="w-full rounded-3xl overflow-hidden border-2 flex flex-col bg-[#FCFBF7] shadow-[0_8px_24px_rgba(72,130,108,0.07)]"
                      style={{
                        borderColor: isPrimaryForest ? palette.cardBorderHex : palette.softBorderHex,
                      }}
                    >
                      {/* Action Header Banner */}
                      <div
                        className={`group flex items-center ${
                          isSolidPrimaryHeader
                            ? 'text-white'
                            : isPrimaryForest
                            ? isOverlappingActions
                              ? 'text-[#1F4A3A]'
                              : 'border-b text-[#1F4A3A]'
                            : isOverlappingActions
                            ? 'text-[#2C2A24]'
                            : 'border-b text-[#2C2A24]'
                        }`}
                        style={
                          isSolidPrimaryHeader
                            ? { backgroundColor: palette.primaryBgHex }
                            : isPrimaryForest
                            ? {
                                background:
                                  'linear-gradient(90deg, #D5EEE2 0%, #E0F3EA 58%, #EBF5ED 100%)',
                                borderColor: palette.cardBorderHex,
                              }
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
                            isSolidPrimaryHeader ? 'hover:opacity-95' : 'hover:opacity-90'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="font-display font-bold text-base @tablet:text-xl leading-snug">
                              {action.label}
                            </div>
                            <p
                              className={`text-xs @tablet:text-sm leading-relaxed ${
                                isSolidPrimaryHeader
                                  ? 'text-white/90'
                                  : isPrimaryForest
                                  ? 'text-[#456759]'
                                  : 'text-[#5F5A4E]'
                              }`}
                            >
                              {permissions[action.id]?.customDescription
                                ? action.description
                                : action.fineConfig?.enabled
                                ? action.fineConfig.penaltyType === 'free_day'
                                  ? `ตรงเวลาก่อน ${action.fineConfig.startTime} น. · กดตั้งแต่ ${action.fineConfig.startTime} น. หักวันฟรีเดย์ (ไม่หักเงิน)`
                                  : `ตรงเวลาก่อน ${action.fineConfig.startTime} น. · เริ่มปรับ ${action.fineConfig.startTime} น. นาทีละ ${action.fineConfig.perMinute} บ.${
                                      action.fineConfig.cap > 0
                                        ? ` (เพดาน ${action.fineConfig.cap} บ.)`
                                        : ''
                                    }`
                                : action.description}
                            </p>
                            <div
                              className={`text-xs font-medium tabular-nums pt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 ${
                                isSolidPrimaryHeader
                                  ? 'text-[#D1FAE5]'
                                  : isPrimaryForest
                                  ? 'text-[#3D6153]'
                                  : 'text-[#5F5A4E]'
                              }`}
                            >
                              <span>
                                เวลากติกา {action.ruleWindowLabel || action.timeWindowLabel}
                                {action.fineConfig?.enabled
                                  ? action.fineConfig.penaltyType === 'free_day'
                                    ? ` · หักฟรีเดย์ ${action.fineConfig.startTime} น.`
                                    : ` · ปรับสาย ${action.fineConfig.startTime} น.`
                                  : ''}{' '}
                                · เช็คอินแล้ว {counts.completed}/{counts.total} คน
                              </span>
                              {timing.hasRuleWindow && (
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-[11px] font-display font-bold ${
                                    timing.isLateGrace
                                      ? isSolidPrimaryHeader
                                        ? 'bg-amber-300 text-[#78350F]'
                                        : 'bg-[#FAF0D7] border border-[#E3C582] text-[#7E541B]'
                                      : isSolidPrimaryHeader
                                      ? 'bg-white/20 text-white'
                                      : isPrimaryForest
                                      ? 'bg-[#FCFBF7]/85 border border-[#A5D4BE] text-[#285C47]'
                                      : 'bg-[#DCF0E6] border border-[#A5D4BE] text-[#285C47]'
                                  }`}
                                >
                                  {timing.isLateGrace
                                    ? 'เลยเวลากติกา · บันทึก: เกินเวลา / ย้อนหลัง'
                                    : 'ในเวลากติกา · บันทึก: ตรงเวลา'}
                                </span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                {isOverlappingActions ? (
                                  verificationMode === 'no_pin' ? (
                                    <>
                                      <UserCheck className="w-3.5 h-3.5" />
                                      แตะปุ่มเพื่อเปิดรายชื่อ (กดชื่ออย่างเดียว)
                                    </>
                                  ) : verificationMode === 'camera' ? (
                                    <>
                                      <Camera className="w-3.5 h-3.5" />
                                      แตะปุ่มเพื่อเปิดรายชื่อ (ถ่ายรูป)
                                    </>
                                  ) : verificationMode === 'both' ? (
                                    <>
                                      <Camera className="w-3.5 h-3.5" />
                                      แตะปุ่มเพื่อเปิดรายชื่อ (PIN / กล้อง)
                                    </>
                                  ) : (
                                    <>
                                      <KeyRound className="w-3.5 h-3.5" />
                                      แตะปุ่มเพื่อเปิดรายชื่อ (ใส่ PIN)
                                    </>
                                  )
                                ) : verificationMode === 'no_pin' ? (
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
                            onClick={() => onSelectAction(action)}
                            aria-label={`เปิดปุ่ม ${action.shortLabel}`}
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-transform duration-150 group-hover:translate-x-0.5 cursor-pointer ${
                              isSolidPrimaryHeader
                                ? 'bg-white/15 hover:bg-white/25 text-white'
                                : isPrimaryForest
                                ? 'bg-[#48826C] hover:bg-[#3C6E5B] text-white shadow-xs'
                                : 'bg-[#FCFBF7] hover:bg-[#EDE6D6] border border-[#D4C7AE] text-[#48826C]'
                            }`}
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </div>
                      </div>

                      {/* Direct Interactive Member List right under the Action Header (only when a single button is active; when >=2 overlap, click the button to pop up roster) */}
                      {!isOverlappingActions && (
                        <div className="p-3.5 @tablet:p-4 bg-[#FAF8F3] flex-1 space-y-3.5">
                          {eligibleMembers.length === 0 ? (
                            <div className="text-center py-5 text-[#586960] text-xs @tablet:text-sm">
                              ยังไม่มีรายชื่อที่มีสิทธิ์กดปุ่มนี้ (ตั้งค่าเพิ่มได้ที่หน้าผู้จัดการ หรือพี่เลี้ยง → แท็บ สิทธิ์ปุ่มคำสั่ง)
                            </div>
                          ) : (
                            TEAM_ORDER.map((teamId) => {
                              const teamKids = eligibleMembers.filter((m) => m.team === teamId);
                              if (teamKids.length === 0) return null;

                              return (
                                <div key={teamId} className="space-y-2">
                                  <div className="flex items-center justify-between px-0.5">
                                    <h3 className="font-display font-semibold text-xs @tablet:text-sm text-[#394A41]">
                                      {TEAM_META[teamId].name} · {teamKids.length} คน
                                    </h3>
                                    {action.caretakerAssistsJunior && teamId === 'junior' && (
                                      <span className="text-[11px] font-medium text-[#356653]">
                                        พี่เลี้ยงช่วยกดยืนยัน
                                      </span>
                                    )}
                                  </div>

                                  <div
                                    className={`grid gap-2 ${
                                      isSingleAction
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
                                        ) &&
                                        !hasDoneActionToday(
                                          logs,
                                          kid.id,
                                          'sunday_prep_phone',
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
                                              ? 'bg-[#DFF2E8]/90 border-[#7DC4A5]'
                                              : missingUniform
                                              ? 'bg-[#FAF2DB]/90 border-[#E4CB89] opacity-90'
                                              : 'animate-pending-blink hover:border-[#48826C]'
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
                                                : 'hover:bg-[#F5F0E6]/70 active:bg-[#EDE6D8] cursor-pointer'
                                            }`}
                                          >
                                            <MemberAvatar member={kid} size="sm" />
                                            <div className="min-w-0 flex-1">
                                              <div className="flex items-center gap-1.5">
                                                <span className="font-display font-bold text-sm @tablet:text-[15px] text-[#24342D] truncate">
                                                  {kid.nickname}
                                                </span>
                                                {alreadyDone && (
                                                  <CheckCircle2 className="w-4 h-4 fill-[#48826C] text-white shrink-0" />
                                                )}
                                                {missingUniform && !alreadyDone && (
                                                  <Lock className="w-3.5 h-3.5 text-[#9A6B22] shrink-0" />
                                                )}
                                              </div>
                                              <p
                                                className={`text-[11px] truncate leading-tight mt-0.5 tabular-nums ${
                                                  alreadyDone
                                                    ? 'font-semibold text-[#285C47]'
                                                    : missingUniform
                                                    ? 'text-[#7A5B22]'
                                                    : 'font-medium text-[#8D5F44]'
                                                }`}
                                              >
                                                {alreadyDone
                                                  ? `เช็คอินแล้ว${todayLog ? ` ${todayLog.timeString} น.` : ''}${
                                                      todayLog && todayLog.fineAmount > 0
                                                        ? ` (สาย · ปรับ ${todayLog.fineAmount} บ.)`
                                                        : todayLog &&
                                                          todayLog.penaltyType === 'free_day' &&
                                                          todayLog.lateMinutes > 0
                                                        ? ' (สาย · หักฟรีเดย์)'
                                                        : todayLog?.note?.includes('เกินเวลา / ย้อนหลัง')
                                                        ? ' (เกินเวลา / ย้อนหลัง)'
                                                        : todayLog?.note?.includes('ตรงเวลา')
                                                        ? ' (ตรงเวลา)'
                                                        : ''
                                                    }`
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
                                              className="w-11 shrink-0 border-l border-[#DFD4BE] bg-[#F5F0E6] hover:bg-[#48826C] text-[#6B5A48] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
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
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              hiddenCompletedActions.length === 0 &&
              lockedVisibleActions.length === 0 &&
              !schedule.isSaturdayFreeDay && (
                <div className="bg-[#FCFBF7]/90 border-2 border-[#B6DACA] rounded-3xl p-5 flex flex-col justify-center text-center">
                  <p className="font-display font-semibold text-base text-[#24342D]">
                    ขณะนี้ยังไม่อยู่ในช่วงเวลาปุ่มเช็คอินหลัก
                  </p>
                  <p className="text-sm text-[#586960] mt-1">{schedule.upcomingHint}</p>
                </div>
              )
            )}

            {/* Locked outside-window check-in buttons */}
            {lockedVisibleActions.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-[#7A7568]">
                    <Lock className="w-3.5 h-3.5 text-[#989182] shrink-0" />
                    <span>
                      {schedule.schoolPeriodMeta
                        ? `ปุ่ม${schedule.schoolPeriodMeta.label}ที่อยู่นอกเวลากติกา (${lockedVisibleActions.length} ปุ่ม · ล็อกกดไม่ได้)`
                        : `ปุ่มคำสั่งที่อยู่นอกเวลากติกา (${lockedVisibleActions.length} ปุ่ม · ล็อกกดไม่ได้)`}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 @tablet:grid-cols-2 @desktop:grid-cols-3 gap-2.5">
                  {lockedVisibleActions.map((lockedAction) => {
                    const counts = getDoneCount(lockedAction.id);
                    const ruleTimeText = lockedAction.ruleWindowLabel || lockedAction.timeWindowLabel;
                    return (
                      <button
                        key={lockedAction.id}
                        type="button"
                        disabled
                        aria-disabled="true"
                        title={`ปุ่ม "${lockedAction.shortLabel}" เวลากติกา ${ruleTimeText} (ล็อกอยู่นอกเวลา)`}
                        className="w-full rounded-2xl border-2 border-[#E2DDD0] bg-[#F3F1EB]/95 px-3.5 py-3 text-left flex items-start justify-between gap-2.5 text-[#6E6A5E] opacity-95 cursor-not-allowed select-none"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display font-bold text-sm text-[#555147] truncate">
                              {lockedAction.label}
                            </span>
                          </div>
                          <div className="text-xs font-medium text-[#757063] tabular-nums leading-snug">
                            เวลากติกา: {ruleTimeText}
                            <span className="block text-[11px] text-[#8E887A]">
                              เช็คอินแล้ว {counts.completed}/{counts.total} คน
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#E6E1D4] text-[#686255] text-[11px] font-display font-semibold">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>นอกเวลากติกา</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })()}
      {isQuickStatusEditable && onAddCaregiverLeave && onUpdateCaregiverLeave && (
        <CaregiverQuickStatusLeaveModal
          open={quickStatusModalOpen}
          caregivers={caregivers}
          caregiverLogs={caregiverLogs}
          caregiverLeaves={caregiverLeaves}
          clock={clock}
          settings={settings}
          onClose={() => setQuickStatusModalOpen(false)}
          onAddCaregiverLeave={onAddCaregiverLeave}
          onUpdateCaregiverLeave={onUpdateCaregiverLeave}
        />
      )}
    </section>
  );
};
