import React, { useMemo } from 'react';
import { AlertTriangle, ChevronRight, ChevronUp, Plus, Settings, Sparkles } from 'lucide-react';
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
} from '../types/routine';
import { ActiveScheduleContext, EffectiveClock, isMemberAllowedForAction } from '../utils/scheduleEngine';
import { evaluateCaregiverStatuses } from '../utils/caregiverSchedule';
import { ADVANCE_LEAVE_TYPE_OPTIONS, getLeaveTypeLabel } from '../utils/caregiverLeaveEngine';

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
  onConfigureActionPermission,
  onOpenAddAction,
  onClosePanel,
}) => {
  const penaltyMembers = members.filter((m) => m.noFreeDayPenalty);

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

      {/* Active Dynamic Schedule Buttons */}
      <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3.5 items-stretch">
        {schedule.activeActions.length > 0 ? (
          schedule.activeActions.map((action) => {
            const counts = getDoneCount(action.id);
            const isPrimaryPink =
              action.category === 'phone' ||
              action.id === 'go_school_junior' ||
              action.id === 'go_school_senior';

            return (
              <div
                key={action.id}
                className={`group w-full min-h-[100px] rounded-3xl transition-all duration-150 flex items-stretch overflow-hidden ${
                  isPrimaryPink
                    ? 'bg-[#F472B6] hover:bg-[#EC4899] text-white shadow-[0_8px_24px_rgba(244,114,182,0.28)]'
                    : 'bg-[#F9A8D4]/55 hover:bg-[#F9A8D4]/80 border-2 border-[#F9A8D4] text-[#4A2511]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectAction(action)}
                  className="flex-1 min-w-0 p-4 @tablet:p-5 pr-2 text-left cursor-pointer active:scale-[0.99] transition-transform flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="font-display font-bold text-base @tablet:text-xl leading-snug">
                      {action.label}
                    </div>
                    <p
                      className={`text-xs @tablet:text-sm leading-relaxed ${
                        isPrimaryPink ? 'text-white/90' : 'text-[#5C321A]'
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
                      className={`text-xs font-medium tabular-nums pt-0.5 ${
                        isPrimaryPink ? 'text-white/90' : 'text-[#7C4D33]'
                      }`}
                    >
                      ช่วงเวลา {action.timeWindowLabel} · เช็คอินแล้ว {counts.completed}/{counts.total} คน
                    </div>
                  </div>
                </button>

                {/* Right Controls: Settings button to configure allowed kids + Chevron */}
                <div className="flex flex-col items-center justify-between p-3 pl-1 gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onConfigureActionPermission(action)}
                    aria-label={`ตั้งค่าผู้มีสิทธิ์กดปุ่ม ${action.shortLabel}`}
                    title="ตั้งค่าเลือกผู้มีสิทธิ์กดปุ่มนี้"
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-colors cursor-pointer ${
                      isPrimaryPink
                        ? 'bg-white/20 hover:bg-white/35 text-white'
                        : 'bg-white/80 hover:bg-white text-[#9D174D]'
                    }`}
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectAction(action)}
                    aria-label={`เปิดปุ่ม ${action.shortLabel}`}
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-transform duration-150 group-hover:translate-x-0.5 cursor-pointer ${
                      isPrimaryPink
                        ? 'bg-white/20 text-white'
                        : 'bg-white/80 text-[#DB2777]'
                    }`}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          !schedule.isSaturdayFreeDay && (
            <div className="@tablet:col-span-2 bg-white/90 border-2 border-[#FCE7F3] rounded-3xl p-5 flex flex-col justify-center text-center">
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
