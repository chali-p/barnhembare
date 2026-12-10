import React, { useMemo } from 'react';
import { Briefcase, ChevronRight, Clock, LogOut, Moon, UserCheck } from 'lucide-react';
import { AppSettings, Caregiver, CaregiverShiftLog } from '../types/routine';
import {
  CAREGIVER_SHIFTS,
  evaluateCaregiverStatuses,
  formatCountdownHHMM,
  formatDurationThai,
} from '../utils/caregiverSchedule';
import { EffectiveClock } from '../utils/scheduleEngine';

interface CaregiverActionCardProps {
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  clock: EffectiveClock;
  settings: AppSettings;
  onOpenModal: () => void;
}

export const CaregiverActionCard: React.FC<CaregiverActionCardProps> = ({
  caregivers,
  caregiverLogs,
  clock,
  settings,
  onOpenModal,
}) => {
  const summary = useMemo(
    () => evaluateCaregiverStatuses(caregivers, caregiverLogs, clock, settings),
    [caregivers, caregiverLogs, clock, settings]
  );

  const { onDutyList, readyToClockOutList, statuses, nightWatchCaregiver, daySchedule } = summary;
  const scheduledNowList = statuses.filter((s) => s.isWithinScheduledShiftNow);
  const offTodayNames = statuses.filter((s) => s.isOffToday).map((s) => s.caregiver.nickname);

  const isAttendanceDisabled = settings.caregiverAttendanceEnabled === false;

  return (
    <button
      type="button"
      onClick={onOpenModal}
      className="group w-full min-h-[100px] rounded-3xl bg-[#FFFBEB] hover:bg-[#FEF3C7]/85 border-2 border-[#F59E0B]/55 hover:border-[#D97706] text-[#4A2511] transition-all duration-150 active:scale-[0.99] text-left p-4 @tablet:p-5 flex items-stretch justify-between gap-3 cursor-pointer shadow-[0_8px_24px_rgba(217,119,6,0.10)]"
    >
      <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
        {/* Top Row: Title + Count Summary */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-display font-bold text-base @tablet:text-xl leading-snug text-[#4A2511] inline-flex items-center gap-1.5">
              <Briefcase className="w-5 h-5 text-[#B45309] shrink-0" />
              <span>
                {isAttendanceDisabled
                  ? 'ปุ่มพี่เลี้ยง · ปฏิทินแจ้งลา (ขึ้นเวรอัตโนมัติ)'
                  : 'ปุ่มพี่เลี้ยง · เข้างาน / ออกงาน'}
              </span>
            </span>
          </div>

          {/* Live On-Duty Status — Immediately tells everyone WHO is on duty right now */}
          {onDutyList.length > 0 ? (
            <div className="space-y-1 pt-0.5">
              <div className="text-xs font-semibold text-[#0F766E] inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isAttendanceDisabled
                    ? `ขึ้นเวรเข้างานอัตโนมัติวันนี้ (${onDutyList.length} คน)`
                    : `กำลังเข้างานอยู่ตอนนี้ (${onDutyList.length} คน)`}
                </span>
              </div>
              <div className="space-y-1">
                {onDutyList.map((entry) => {
                  const shiftCode = entry.activeLog?.shiftCode ?? entry.authorizedShift;
                  const shiftDef = shiftCode ? CAREGIVER_SHIFTS[shiftCode] : null;
                  const clockInLabel =
                    entry.activeLog?.clockInTime ?? entry.autoShiftStartLabel ?? '-';
                  return (
                    <div
                      key={entry.caregiver.id}
                      className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs @tablet:text-sm bg-white/80 border border-[#FDE68A] rounded-xl px-2.5 py-1.5"
                    >
                      <span className="font-display font-bold text-[#4A2511]">
                        {entry.caregiver.emoji} {entry.caregiver.nickname}{' '}
                        <span className="font-normal text-[#7C4D33]">
                          ({shiftDef?.label} · เข้า {clockInLabel} น.)
                        </span>
                      </span>
                      {entry.isAutoDuty ? (
                        <span className="text-xs font-semibold text-[#0F766E] tabular-nums">
                          ขึ้นเวรอัตโนมัติ ({entry.autoShiftStartLabel}–{entry.autoShiftEndLabel} น.)
                        </span>
                      ) : entry.canClockOut ? (
                        <span className="font-semibold text-[#047857] inline-flex items-center gap-1 tabular-nums">
                          <LogOut className="w-3.5 h-3.5 shrink-0" />
                          ครบ 8 ชม. · พร้อมกดออกงาน
                        </span>
                      ) : (
                        <span className="text-xs text-[#92400E] tabular-nums inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          ออกได้อีก {formatCountdownHHMM(entry.remainingMs)} ชม. ({entry.unlockClockOutTimeLabel} น.)
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-0.5 pt-0.5">
              <p className="text-xs @tablet:text-sm font-semibold text-[#92400E]">
                {isAttendanceDisabled
                  ? 'ไม่มีผู้ขึ้นเวรตามตารางวันนี้ — แตะเพื่อเปิดปฏิทินแจ้งลาล่วงหน้า'
                  : 'ยังไม่มีพี่เลี้ยงกดเข้างานตอนนี้ — แตะเพื่อลงเวลาเข้างาน (นับ 8 ชม.)'}
              </p>
              {scheduledNowList.length > 0 && (
                <p className="text-xs text-[#7C4D33]">
                  ตามตารางเวลานี้:{' '}
                  {scheduledNowList
                    .map(
                      (s) =>
                        `${s.caregiver.nickname} (${s.scheduledShift ? CAREGIVER_SHIFTS[s.scheduledShift].label : ''})`
                    )
                    .join(' · ')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Clean unboxed footer metadata (no static pill clutter) */}
        <div className="text-xs text-[#7C4D33] flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1 border-t border-[#FDE68A]/80 tabular-nums">
          {nightWatchCaregiver && (
            <span className="inline-flex items-center gap-1 font-medium text-[#5C321A]">
              <Moon className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
              ไนท์วอชคืนนี้: {nightWatchCaregiver.nickname}
            </span>
          )}
          {offTodayNames.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>หยุด: {offTodayNames.join(', ')}</span>
            </>
          )}
          {readyToClockOutList.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#047857]">
                ครบกะ {readyToClockOutList.length} คน
              </span>
            </>
          )}
          {daySchedule.adjustmentNote && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#B45309] font-medium">ปรับกะวันหยุด</span>
            </>
          )}
          {onDutyList.length > 0 && readyToClockOutList.length === 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                ทำงานแล้วสูงสุด {formatDurationThai(Math.max(...onDutyList.map((o) => o.elapsedMs)))}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Right Disclosure Chevron */}
      <div className="flex flex-col items-center justify-center shrink-0">
        <div className="w-10 h-10 rounded-2xl bg-white/90 border border-[#FDE68A] text-[#B45309] flex items-center justify-center transition-transform duration-150 group-hover:translate-x-0.5">
          <ChevronRight className="w-5 h-5" />
        </div>
      </div>
    </button>
  );
};
