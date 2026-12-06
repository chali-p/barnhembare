import React, { useState } from 'react';
import { BatteryCharging, CheckCircle2, Clock, Smartphone, ShieldAlert } from 'lucide-react';
import { TEAM_META } from '../data/initialData';
import { CheckInLog, Member, TeamId } from '../types/routine';
import { EffectiveClock, getMemberTodayLogs, hasDoneActionToday } from '../utils/scheduleEngine';

interface MembersStatusBoardProps {
  members: Member[];
  logs: CheckInLog[];
  clock: EffectiveClock;
}

type TeamFilter = 'all' | TeamId;

export const MembersStatusBoard: React.FC<MembersStatusBoardProps> = ({
  members,
  logs,
  clock,
}) => {
  const [filter, setFilter] = useState<TeamFilter>('all');

  const counts = {
    all: members.length,
    elder: members.filter((m) => m.team === 'elder').length,
    senior: members.filter((m) => m.team === 'senior').length,
    junior: members.filter((m) => m.team === 'junior').length,
  };

  const phoneOutCount = members.filter((m) => m.phoneStatus === 'with_kid').length;
  const phoneSafeCount = members.length - phoneOutCount;

  const filteredMembers =
    filter === 'all' ? members : members.filter((m) => m.team === filter);

  const filterButtons: { id: TeamFilter; label: string }[] = [
    { id: 'all', label: `ทั้งหมด (${counts.all})` },
    { id: 'elder', label: `พี่ใหญ่ (${counts.elder})` },
    { id: 'senior', label: `พี่โต (${counts.senior})` },
    { id: 'junior', label: `น้องเล็ก (${counts.junior})` },
  ];

  const getPhoneStatusDisplay = (status: Member['phoneStatus']) => {
    if (status === 'with_kid') {
      return {
        label: 'กำลังใช้มือถือ',
        textClass: 'text-[#BE123C]',
        Icon: Smartphone,
      };
    }
    if (status === 'charging_deposit') {
      return {
        label: 'ฝากคืน / ชาร์จแบต',
        textClass: 'text-[#B45309]',
        Icon: BatteryCharging,
      };
    }
    return {
      label: 'เก็บมือถือแล้ว',
      textClass: 'text-[#15803D]',
      Icon: CheckCircle2,
    };
  };

  return (
    <section className="space-y-4">
      {/* Board Header + Clean Unboxed Summary Metrics */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg sm:text-xl text-[#4A2511]">
            กระดานสถานะเด็กๆ ทั้ง {members.length} คน
          </h2>
          <div className="text-xs sm:text-sm text-[#7C4D33] mt-0.5 tabular-nums">
            เก็บ/ฝากชาร์จแล้ว <span className="font-semibold text-[#15803D]">{phoneSafeCount}</span> เครื่อง
            <span className="mx-2 text-[#F9A8D4]" aria-hidden="true">·</span>
            อยู่กับเด็ก <span className="font-semibold text-[#BE123C]">{phoneOutCount}</span> เครื่อง
          </div>
        </div>

        {/* Interactive Team Filter Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-white/90 border border-[#FCE7F3] overflow-x-auto max-w-full">
          {filterButtons.map((btn) => {
            const active = filter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilter(btn.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-display font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F472B6] text-white'
                    : 'text-[#7C4D33] hover:text-[#4A2511] hover:bg-[#FDF2F8]'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Member Cards Grid — Zero PIN exposure, zero pill clutter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filteredMembers.map((kid) => {
          const phone = getPhoneStatusDisplay(kid.phoneStatus);
          const PhoneIcon = phone.Icon;
          const todayLogs = getMemberTodayLogs(logs, kid.id, clock.dateKey);
          const hasExtended = hasDoneActionToday(logs, kid.id, 'homework_extend', clock.dateKey);
          const hasUniform =
            hasDoneActionToday(logs, kid.id, 'uniform_and_phone', clock.dateKey) ||
            hasDoneActionToday(logs, kid.id, 'sunday_prep_phone', clock.dateKey);
          const hasCartoon = hasDoneActionToday(logs, kid.id, 'cartoon_register', clock.dateKey);
          const latestLog = todayLogs[0];

          return (
            <article
              key={kid.id}
              className="bg-white/95 border-2 border-[#FCE7F3] rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-[0_4px_16px_rgba(244,114,182,0.05)]"
            >
              {/* Top Row: Name + Phone Status */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <h3 className="font-display font-bold text-lg text-[#4A2511] truncate">
                      {kid.nickname}
                    </h3>
                    <span className="text-xs text-[#7C4D33] whitespace-nowrap">
                      {TEAM_META[kid.team].shortName} · {kid.gender}
                    </span>
                  </div>
                  <p className="text-xs text-[#7C4D33] truncate mt-0.5">{kid.fullName}</p>
                </div>

                <div className={`flex items-center gap-1.5 text-xs font-semibold shrink-0 ${phone.textClass}`}>
                  <PhoneIcon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">{phone.label}</span>
                </div>
              </div>

              {/* Dynamic Status Notes (Clean unboxed typography) */}
              <div className="pt-3 border-t border-[#FCE7F3] space-y-1.5 text-xs">
                {kid.noFreeDayPenalty && (
                  <div className="flex items-center gap-1.5 font-semibold text-[#BE123C]">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      ติดโทษงด Free Day วันเสาร์{kid.penaltyNote ? ` (${kid.penaltyNote})` : ''}
                    </span>
                  </div>
                )}

                {hasExtended && (
                  <div className="flex items-center gap-1.5 font-semibold text-[#9D174D]">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>ขอขยายเวลาทำการบ้าน · กำหนดคืน 22:45 น.</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#7C4D33] tabular-nums">
                  {todayLogs.length === 0 ? (
                    <span>ยังไม่มีรายการเช็คอินวันนี้</span>
                  ) : (
                    <>
                      <span className="font-medium text-[#4A2511]">
                        ล่าสุด: {latestLog.actionLabel} ({latestLog.timeString} น.)
                      </span>
                      {hasUniform && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#15803D] font-medium">ตรวจชุดแล้ว</span>
                        </>
                      )}
                      {hasCartoon && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#DB2777] font-medium">ลงทะเบียนดูการ์ตูนแล้ว</span>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
