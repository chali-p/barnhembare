import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  Camera,
  Car,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Dices,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogOut,
  MessageSquareShare,
  Moon,
  Power,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Trash2,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react';
import {
  buildOffHoursDailySummaryId,
  buildOffHoursPersonKey,
} from '../data/initialData';
import {
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverLeaveUpdatePatch,
  CaregiverShiftLog,
  OffHoursDailySummary,
  OffHoursLog,
  OffHoursOtp,
  OffHoursPersonRole,
} from '../types/routine';
import {
  CAREGIVER_SHIFTS,
  evaluateCaregiverStatuses,
  formatCountdownHHMM,
  formatDurationThai,
  formatTimeFromMs,
  getEffectiveDaySchedule,
  isSchoolHolidayForCaregivers,
  WEEKLY_CAREGIVER_SCHEDULE,
} from '../utils/caregiverSchedule';
import { EffectiveClock } from '../utils/scheduleEngine';
import { buildSpreadsheetUrl } from '../services/googleSheetsService';
import { AdminCaregiverLeaveSection } from './AdminCaregiverLeaveSection';
import { BearCaregiverCalendar } from './BearCaregiverCalendar';
import type { OffHoursSummaryLockPayload } from './OffHoursModal';

interface AdminCaregiverTabProps {
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  clock: EffectiveClock;
  settings: AppSettings;
  isGoogleConnected: boolean;
  hasZeroLoginWebhook: boolean;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onUpdateCaregiver: (caregiverId: string, patch: Partial<Caregiver>) => void;
  onToggleCaregiverEarlyUnlock: (caregiverId: string, dateKey: string, unlocked: boolean) => void;
  onForceClockOut: (logId: string) => void;
  onDeleteCaregiverLog: (logId: string) => void;
  onClearCaregiverLogs: (mode: 'on_duty' | 'today' | 'all') => void;
  onAddCaregiverLeave: (leave: CaregiverLeaveRequest) => void;
  onUpdateCaregiverLeave: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
  onDeleteCaregiverLeave: (leaveId: string) => void;
  onGoogleSignIn: () => void;
  onRequestCreateSheet: (customTitle?: string) => void;
  onRequestSyncCaregivers: (onlyUnsynced: boolean) => void;
  adminRole?: 'admin' | 'creator';
  offHoursLogs?: OffHoursLog[];
  offHoursSummaries?: OffHoursDailySummary[];
  offHoursOtps?: OffHoursOtp[];
  internetTimeOffsetMs?: number;
  onCreateOffHoursOtp?: (role: 'admin' | 'creator') => OffHoursOtp;
  onDeleteOffHoursOtp?: (otpId: string) => void;
  onCompleteOffHoursLog?: (logId: string, note?: string) => void;
  onDeleteOffHoursLog?: (logId: string) => void;
  onLockOffHoursSummary?: (payload: OffHoursSummaryLockPayload) => void;
  onDeleteOffHoursSummary?: (summaryId: string) => void;
  onOpenOffHours?: () => void;
  onOpenPermissionsTab?: () => void;
}

export const AdminCaregiverTab: React.FC<AdminCaregiverTabProps> = ({
  caregivers,
  caregiverLogs,
  caregiverLeaves,
  clock,
  settings,
  isGoogleConnected,
  hasZeroLoginWebhook,
  onUpdateSettings,
  onUpdateCaregiver,
  onToggleCaregiverEarlyUnlock,
  onForceClockOut,
  onDeleteCaregiverLog,
  onClearCaregiverLogs,
  onAddCaregiverLeave,
  onUpdateCaregiverLeave,
  onDeleteCaregiverLeave,
  onGoogleSignIn,
  onRequestCreateSheet,
  onRequestSyncCaregivers,
  adminRole = 'admin',
  offHoursLogs = [],
  offHoursSummaries = [],
  offHoursOtps = [],
  internetTimeOffsetMs = 0,
  onCreateOffHoursOtp,
  onDeleteOffHoursOtp,
  onCompleteOffHoursLog,
  onDeleteOffHoursLog,
  onLockOffHoursSummary,
  onDeleteOffHoursSummary,
  onOpenOffHours,
  onOpenPermissionsTab,
}) => {
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [confirmDeleteLogId, setConfirmDeleteLogId] = useState<string | null>(null);
  const [confirmDeleteOffHoursId, setConfirmDeleteOffHoursId] = useState<string | null>(null);
  const [confirmDeleteSummaryId, setConfirmDeleteSummaryId] = useState<string | null>(null);
  const [copiedOtpId, setCopiedOtpId] = useState<string | null>(null);
  const [confirmCancelOnDutyId, setConfirmCancelOnDutyId] = useState<string | null>(null);
  const [confirmBulkClearMode, setConfirmBulkClearMode] = useState<'on_duty' | 'today' | 'all' | null>(null);
  const [logCaregiverFilter, setLogCaregiverFilter] = useState<string>('all');
  const [previewPhoto, setPreviewPhoto] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(() => clock.dateKey);
  const [tapLockMode, setTapLockMode] = useState(false);

  const realNowMs = Date.now() + internetTimeOffsetMs;

  const offHoursRoundById = useMemo(() => {
    const groups = new Map<string, OffHoursLog[]>();
    offHoursLogs.forEach((l) => {
      const key = `${l.dateKey}|${buildOffHoursPersonKey(l.personRole, l.personName, l.personId)}`;
      const list = groups.get(key) ?? [];
      list.push(l);
      groups.set(key, list);
    });
    const out: Record<string, number> = {};
    groups.forEach((list) => {
      [...list]
        .sort((a, b) => a.startMs - b.startMs)
        .forEach((item, idx) => {
          out[item.id] = idx + 1;
        });
    });
    return out;
  }, [offHoursLogs]);

  const todayOffHoursSummaryGroups = useMemo(() => {
    const summaryMap = new Map(offHoursSummaries.map((s) => [s.id, s]));
    const personMap = new Map<
      string,
      {
        personKey: string;
        personRole: OffHoursPersonRole;
        personId?: string;
        personName: string;
        sessions: OffHoursLog[];
      }
    >();
    offHoursLogs
      .filter((l) => l.dateKey === clock.dateKey)
      .forEach((l) => {
        const personKey = buildOffHoursPersonKey(l.personRole, l.personName, l.personId);
        const existing = personMap.get(personKey);
        if (existing) {
          existing.sessions.push(l);
        } else {
          personMap.set(personKey, {
            personKey,
            personRole: l.personRole,
            personId: l.personId,
            personName: l.personName,
            sessions: [l],
          });
        }
      });

    return Array.from(personMap.values()).map((g) => {
      const sessions = [...g.sessions].sort((a, b) => a.startMs - b.startMs);
      const completedSessions = sessions.filter((s) => s.status === 'completed');
      const activeSessions = sessions.filter((s) => s.status === 'active');
      const totalMinutes = completedSessions.reduce((acc, s) => {
        if (typeof s.durationMinutes === 'number') return acc + s.durationMinutes;
        if (typeof s.endMs === 'number') {
          return acc + Math.max(0, Math.round((s.endMs - s.startMs) / 60000));
        }
        return acc;
      }, 0);
      const summaryId = buildOffHoursDailySummaryId(
        clock.dateKey,
        g.personRole,
        g.personName,
        g.personId
      );
      const existingSummary = summaryMap.get(summaryId);
      const needsRelock = Boolean(
        existingSummary &&
          (existingSummary.sessionCount !== completedSessions.length ||
            existingSummary.totalMinutes !== totalMinutes)
      );
      return {
        ...g,
        sessions,
        completedSessions,
        activeSessions,
        totalMinutes,
        existingSummary,
        needsRelock,
      };
    });
  }, [offHoursLogs, offHoursSummaries, clock.dateKey]);

  const handleCopyOtp = async (otp: OffHoursOtp) => {
    const issuer = otp.issuedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ';
    const text = `รหัสยืนยันนอกเวลางาน บ้านน้องหมี: ${otp.code} (ใช้ได้ 1 ครั้ง ถึงเวลา ${formatTimeFromMs(otp.expiresAtMs)} น. · ออกโดย${issuer})`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored in sandboxed iframes
    }
    setCopiedOtpId(otp.id);
    window.setTimeout(() => setCopiedOtpId((cur) => (cur === otp.id ? null : cur)), 2000);
  };

  const summary = useMemo(
    () =>
      evaluateCaregiverStatuses(
        caregivers,
        caregiverLogs,
        clock,
        settings,
        caregiverLeaves
      ),
    [caregivers, caregiverLogs, clock, settings, caregiverLeaves]
  );

  const holidayWeekday = isSchoolHolidayForCaregivers(clock, settings);

  const caregiverNameById = useMemo(() => {
    const map: Record<string, string> = {};
    caregivers.forEach((c) => {
      map[c.id] = c.nickname;
    });
    return map;
  }, [caregivers]);

  const unsyncedCount = useMemo(
    () => caregiverLogs.filter((l) => !l.sheetSynced).length,
    [caregiverLogs]
  );

  const todayLogsCount = useMemo(
    () => caregiverLogs.filter((l) => l.dateKey === clock.dateKey).length,
    [caregiverLogs, clock.dateKey]
  );

  const filteredCaregiverLogs = useMemo(
    () =>
      logCaregiverFilter === 'all'
        ? caregiverLogs
        : caregiverLogs.filter((l) => l.caregiverId === logCaregiverFilter),
    [caregiverLogs, logCaregiverFilter]
  );

  const blockedLeaveDates = useMemo(
    () =>
      Array.isArray(settings.caregiverBlockedLeaveDates)
        ? [...settings.caregiverBlockedLeaveDates].sort()
        : [],
    [settings.caregiverBlockedLeaveDates]
  );

  const toggleBlockedDate = (dateKey: string) => {
    onUpdateSettings((prev) => {
      const cur = Array.isArray(prev.caregiverBlockedLeaveDates)
        ? prev.caregiverBlockedLeaveDates
        : [];
      const exists = cur.includes(dateKey);
      const next = exists
        ? cur.filter((d) => d !== dateKey)
        : [...cur, dateKey].sort().slice(0, 120);
      return {
        ...prev,
        caregiverBlockedLeaveDates: next,
      };
    });
  };

  const handleSavePin = (caregiverId: string) => {
    const clean = pinDraft.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) return;
    onUpdateCaregiver(caregiverId, { pin: clean });
    setEditingPinId(null);
    setPinDraft('');
  };

  return (
    <div className="space-y-5 @tablet:space-y-6">
      {/* TOPMOST SECTION: Bear Employee Leave Calendar + Manager Date/Range Lock */}
      <section className="bg-white border-2 border-[#FDA4AF] rounded-3xl p-4 @tablet:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#DB2777] shrink-0" />
              <span>ปฏิทินแจ้งลาพนักงาน &amp; ล็อควันงดลา (ผู้จัดการ)</span>
            </h2>
            <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
              ดูตารางลาของพนักงานทุกคนแบบเรียลไทม์ และล็อควันหรือช่วงวันที่ไม่สมควรหยุดไม่ให้พนักงานกดแจ้งลา
            </p>
          </div>

          <button
            type="button"
            onClick={() => setTapLockMode((v) => !v)}
            className={`min-h-[40px] px-3.5 py-2 rounded-2xl border-2 font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tapLockMode
                ? 'bg-[#BE123C] border-[#9F1239] text-white shadow-xs'
                : 'bg-[#FFF1F2] hover:bg-[#FFE4E6] border-[#FDA4AF] text-[#9F1239]'
            }`}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {tapLockMode
                ? 'กำลังเปิด: จิ้มวันบนปฏิทินเพื่อล็อค/ปลดล็อคทันที'
                : 'โหมดจิ้มล็อควันบนปฏิทิน'}
            </span>
          </button>
        </div>

        <BearCaregiverCalendar
          todayDateKey={clock.dateKey}
          mode="manager"
          selectedDateKey={selectedCalendarDate}
          onSelectDate={(dateKey) => {
            setSelectedCalendarDate(dateKey);
            if (tapLockMode) {
              toggleBlockedDate(dateKey);
            }
          }}
          blockedDates={blockedLeaveDates}
          blockedDatesNote={settings.caregiverBlockedLeaveNote}
          onApproveLeave={(leaveId) =>
            onUpdateCaregiverLeave(leaveId, {
              status: 'approved',
              updatedAtIso: new Date().toISOString(),
            })
          }
          caregiverLogs={caregiverLogs}
          caregiverLeaves={caregiverLeaves}
          headerTitle="ปฏิทินน้องหมี · แจ้งลาพนักงาน & ล็อควันไม่สมควรหยุด"
          headerSubtitle={
            tapLockMode
              ? 'แตะวันที่บนปฏิทินเพื่อ ล็อค หรือ ปลดล็อค วันงดลาได้ทันที'
              : 'กด "อนุมัติ" บนวันลาในปฏิทินได้ทันที หรือเปิดโหมดจิ้มล็อควันด้านบน'
          }
        />
      </section>

      {/* Live On-Duty Overview Card */}
      <section className="bg-white border-2 border-[#FDE68A] rounded-3xl p-4 @tablet:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#0F766E] shrink-0" />
              <span>
                {settings.caregiverAttendanceEnabled === false
                  ? `พี่เลี้ยงที่ขึ้นเวรเข้างานอัตโนมัติวันนี้ (${summary.onDutyList.length} คน)`
                  : `พี่เลี้ยงที่กำลังเข้างานอยู่ตอนนี้ (${summary.onDutyList.length} คน)`}
              </span>
            </h2>
            <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5 tabular-nums">
              {clock.dayName} {clock.thaiDateDisplay} · {clock.timeString} น.
              {summary.nightWatchCaregiver && ` · ไนท์วอชคืนนี้: ${summary.nightWatchCaregiver.nickname}`}
            </p>
          </div>
        </div>

        {summary.daySchedule.adjustmentNote && (
          <div className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] px-4 py-2.5 text-xs text-[#92400E]">
            {summary.daySchedule.adjustmentNote}
          </div>
        )}

        {summary.onDutyList.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFBEB]/60 border border-[#FEF3C7] p-4 text-sm text-[#7C4D33]">
            {settings.caregiverAttendanceEnabled === false
              ? 'วันนี้ไม่มีพี่เลี้ยงขึ้นเวรตามตาราง (ทุกคนหยุดหรือได้รับอนุมัติลางาน)'
              : 'ขณะนี้ยังไม่มีพี่เลี้ยงกดเข้างาน · เมื่อพี่เลี้ยงกดเข้างานจากปุ่มหน้าหลัก ระบบจะแสดงสถานะและนับถอยหลังครบ 8 ชม. ที่นี่ทันที'}
          </div>
        ) : (
          <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
            {summary.onDutyList.map((st) => {
              const log = st.activeLog;
              if (!log) {
                const shiftCode = st.authorizedShift;
                const def = shiftCode ? CAREGIVER_SHIFTS[shiftCode] : null;
                return (
                  <div
                    key={`auto-${st.caregiver.id}`}
                    className="rounded-2xl bg-[#F0FDFA] border-2 border-[#5EEAD4] p-4 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-base text-[#4A2511]">
                          {st.caregiver.emoji} {st.caregiver.nickname}{' '}
                          {def && (
                            <span className="text-xs font-normal text-[#7C4D33]">
                              ({def.label} · {def.timeRange})
                            </span>
                          )}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-[#CCFBF1] text-[#0F766E] text-[11px] font-display font-bold">
                          ขึ้นเวรอัตโนมัติ
                        </span>
                      </div>
                      <p className="text-xs text-[#5C321A] tabular-nums">
                        {st.replacingNickname ? `เข้าแทน (${st.replacingNickname}) · ` : ''}
                        เวลาเวร {st.autoShiftStartLabel}–{st.autoShiftEndLabel} น. ·{' '}
                        {st.progressPercent === 0 && st.elapsedMs === 0 && !st.canClockOut
                          ? `เริ่มกะ ${st.autoShiftStartLabel} น.`
                          : st.canClockOut
                          ? `ครบเวลาเวร ${st.autoShiftEndLabel} น. แล้ว`
                          : `ทำงานแล้ว ${formatDurationThai(st.elapsedMs)} · เหลือ ${formatCountdownHHMM(st.remainingMs)} ชม.`}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#CCFBF1] text-[11px] font-medium text-[#0F766E]">
                      ปิดโหมดกดเข้า–ออกงานอยู่: ระบบขึ้นเวรอัตโนมัติตามตารางเวรและวันลา
                    </div>
                  </div>
                );
              }
              const def = CAREGIVER_SHIFTS[log.shiftCode];
              return (
                <div
                  key={log.id}
                  className="rounded-2xl bg-[#F0FDFA] border-2 border-[#5EEAD4] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-base text-[#4A2511]">
                        {st.caregiver.emoji} {st.caregiver.nickname}{' '}
                        <span className="text-xs font-normal text-[#7C4D33]">
                          ({def.label} · {def.timeRange})
                        </span>
                      </span>
                      <span className="text-xs font-semibold text-[#0F766E] tabular-nums">
                        {st.progressPercent}%
                      </span>
                    </div>
                    <p className="text-xs text-[#5C321A] tabular-nums">
                      เข้างาน {log.clockInTime} น. · ทำงานแล้ว {formatDurationThai(st.elapsedMs)} ·{' '}
                      {st.canClockOut
                        ? 'ครบ 8 ชม. แล้ว (ปุ่มออกงานเปิดแล้ว)'
                        : `เหลืออีก ${formatCountdownHHMM(st.remainingMs)} ชม. (ออกได้ ${st.unlockClockOutTimeLabel} น.)`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#CCFBF1]">
                    {confirmCancelOnDutyId === log.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCaregiverLog(log.id);
                            setConfirmCancelOnDutyId(null);
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-display font-semibold text-xs cursor-pointer transition-colors"
                        >
                          ยืนยันลบเข้างานนี้
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelOnDutyId(null)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#FECDD3] text-[#7C4D33] font-display font-semibold text-xs cursor-pointer"
                        >
                          ไม่ลบ
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelOnDutyId(log.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FECDD3] text-[#BE123C] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ยกเลิกเข้างาน (กดพลาด)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onForceClockOut(log.id)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{st.canClockOut ? 'บันทึกออกงาน' : 'แอดมินกดออกงานให้'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Caregiver Leave Approval Queue, Urgent 10s Form, Direct Blue Record & Monthly/30-Day Quota Stats */}
      <section className="bg-white border-2 border-[#BFDBFE] rounded-3xl p-4 @tablet:p-6">
        <AdminCaregiverLeaveSection
          caregivers={caregivers}
          caregiverLeaves={caregiverLeaves}
          clock={clock}
          settings={settings}
          onAddLeave={onAddCaregiverLeave}
          onUpdateLeave={onUpdateCaregiverLeave}
          onDeleteLeave={onDeleteCaregiverLeave}
        />
      </section>

      {/* Admin / Creator Early Clock-In Unlock Section */}
      {(() => {
        const earlyCandidates = summary.statuses.filter(
          (st) =>
            !st.activeLog &&
            !st.hasCompletedToday &&
            !st.activeLeaveToday &&
            Boolean(st.authorizedShift) &&
            !st.clockInAfterEnd &&
            (st.clockInBeforeOpen || st.isEarlyUnlockedToday)
        );
        if (earlyCandidates.length === 0) return null;
        return (
          <section className="bg-white border-2 border-[#C4B5FD] rounded-3xl p-4 @tablet:p-6 space-y-3.5">
            <div>
              <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
                <Unlock className="w-5 h-5 text-[#7C3AED] shrink-0" />
                <span>ปลดล็อคเข้างานก่อนเวลา (กรณีมาก่อนเวลากะหลายชั่วโมง)</span>
              </h2>
              <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
                ผู้จัดการและผู้สร้างสามารถเปิดปุ่มเข้างานล่วงหน้าให้พี่เลี้ยงที่มาก่อนเวลาได้ (เมื่อกดเข้างานแล้วจะนับครบ 8 ชม. จากเวลาที่เข้างานจริง)
              </p>
            </div>

            <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
              {earlyCandidates.map((st) => {
                const cg = st.caregiver;
                const shiftDef = CAREGIVER_SHIFTS[st.authorizedShift!];
                return (
                  <div
                    key={cg.id}
                    className={`rounded-2xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-2.5 ${
                      st.isEarlyUnlockedToday
                        ? 'bg-[#F5F3FF] border-[#A78BFA]'
                        : 'bg-[#FFFBEB]/80 border-[#FDE68A]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-[#4A2511] flex items-center gap-1.5">
                        <span>{cg.emoji}</span>
                        <span>{cg.nickname}</span>
                        <span className="text-xs font-normal text-[#7C4D33]">
                          ({shiftDef.label} · {shiftDef.timeRange})
                        </span>
                      </div>
                      <div className="text-xs text-[#6D28D9] font-medium tabular-nums">
                        {st.isEarlyUnlockedToday
                          ? 'ปลดล็อคเข้างานก่อนเวลาแล้ววันนี้'
                          : `ปกติเปิดกดเวลา ${st.clockInOpensAtLabel} น.`}
                      </div>
                    </div>

                    {st.isEarlyUnlockedToday ? (
                      <button
                        type="button"
                        onClick={() => onToggleCaregiverEarlyUnlock(cg.id, clock.dateKey, false)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFF1F2] border border-[#C4B5FD] text-[#6D28D9] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>ล็อคกลับตามเวลา</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleCaregiverEarlyUnlock(cg.id, clock.dateKey, true)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>ปลดล็อคเข้างานก่อนเวลา</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Off-Hours Work & Remote 4-Digit Random OTP Section */}
      <section className="bg-white border-2 border-[#C7D2FE] rounded-3xl p-4 @tablet:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
              <Car className="w-5 h-5 text-[#4338CA] shrink-0" />
              <span>
                ปุ่มนอกเวลางาน &amp; เลขสุ่ม 4 ตัว (สำหรับคนขับรถ / ผู้ปฏิบัติงานนอกเวลา)
              </span>
            </h2>
            <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
              ผู้จัดการและผู้สร้างสามารถสุ่มเลข 4 ตัวแบบใช้ได้ครั้งเดียว (อายุ 15 นาที) ส่งทาง LINE ให้คนขับรถหรือผู้ปฏิบัติงานที่อยู่ไกลกันใช้ยืนยันได้ทันที
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenOffHours && (
              <button
                type="button"
                onClick={onOpenOffHours}
                className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <Car className="w-4 h-4" />
                <span>เปิดบันทึกนอกเวลางาน</span>
              </button>
            )}
            {onCreateOffHoursOtp && (
              <button
                type="button"
                onClick={() => onCreateOffHoursOtp(adminRole)}
                className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#4338CA] hover:bg-[#3730A3] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <Dices className="w-4 h-4" />
                <span>สุ่มเลข 4 ตัวให้คนขับรถ/ผู้ใช้งาน</span>
              </button>
            )}
          </div>
        </div>

        {/* OTP Codes List */}
        {offHoursOtps.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-display font-bold text-[#3730A3]">
              เลขสุ่ม 4 ตัวล่าสุด ({offHoursOtps.filter((o) => !o.used && realNowMs <= o.expiresAtMs).length} รหัสกำลังใช้งานได้)
            </div>
            <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2.5">
              {offHoursOtps.slice(0, 8).map((otp) => {
                const isExpired = !otp.used && realNowMs > otp.expiresAtMs;
                const isActive = !otp.used && !isExpired;
                const minsLeft = Math.max(1, Math.ceil((otp.expiresAtMs - realNowMs) / 60000));
                return (
                  <div
                    key={otp.id}
                    className={`rounded-2xl border-2 p-3 flex items-center justify-between gap-2.5 ${
                      isActive
                        ? 'bg-[#EEF2FF] border-[#A5B4FC]'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] opacity-75'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xl tracking-widest text-[#312E81]">
                          {otp.code}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-white border border-[#C7D2FE] text-[10px] font-semibold text-[#4338CA]">
                          {otp.issuedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] mt-0.5 tabular-nums">
                        {otp.used
                          ? `ใช้งานแล้วโดย ${otp.usedByName || 'ผู้ใช้งาน'}`
                          : isExpired
                          ? `หมดอายุแล้ว (${formatTimeFromMs(otp.expiresAtMs)} น.)`
                          : `ใช้ได้ 1 ครั้ง · เหลือ ${minsLeft} นาที (ถึง ${formatTimeFromMs(otp.expiresAtMs)} น.)`}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isActive && (
                        <button
                          type="button"
                          onClick={() => void handleCopyOtp(otp)}
                          className="min-h-[34px] px-2.5 rounded-xl bg-white hover:bg-[#E0E7FF] border border-[#A5B4FC] text-[#3730A3] text-[11px] font-display font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedOtpId === otp.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#059669]" />
                              <span>คัดลอกแล้ว</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>คัดลอกส่ง LINE</span>
                            </>
                          )}
                        </button>
                      )}
                      {onDeleteOffHoursOtp && (
                        <button
                          type="button"
                          onClick={() => onDeleteOffHoursOtp(otp.id)}
                          aria-label="ลบเลขสุ่ม 4 ตัว"
                          className="min-h-[34px] min-w-[34px] rounded-xl bg-white hover:bg-[#FFE4E6] border border-[#FECDD3] text-[#BE123C] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Today's Per-Person Off-Hours Daily Summary & Lock (Direct 1-Tap for Manager/Creator) */}
        {todayOffHoursSummaryGroups.length > 0 && (
          <div className="rounded-2xl bg-[#F0F9FF] border-2 border-[#BAE6FD] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-display font-bold text-[#0C4A6E] flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[#0284C7]" />
                <span>สรุปเวลาเพื่อยึดค่านอกเวลางานวันนี้ ({clock.thaiDateDisplay})</span>
              </div>
            </div>
            <div className="space-y-2">
              {todayOffHoursSummaryGroups.map((group) => {
                const hasActive = group.activeSessions.length > 0;
                const canLock = !hasActive && group.completedSessions.length > 0;
                return (
                  <div
                    key={group.personKey}
                    className="rounded-xl bg-white border border-[#BAE6FD] p-3 flex flex-wrap items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display font-bold text-sm text-[#4A2511]">
                          {group.personName}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-[#E0F2FE] text-[#0369A1] text-[10px] font-bold">
                          วันนี้ {group.sessions.length} รอบ · รวม{' '}
                          {formatDurationThai(group.totalMinutes * 60000)}
                        </span>
                        {group.existingSummary ? (
                          group.needsRelock ? (
                            <span className="px-2 py-0.5 rounded-lg bg-[#FEF3C7] text-[#B45309] text-[10px] font-bold">
                              มีรอบใหม่เพิ่มมา
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-lg bg-[#ECFDF5] text-[#047857] text-[10px] font-bold">
                              ยึดค่าแล้ว ✓ ({group.existingSummary.lockedTime} น.)
                            </span>
                          )
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg bg-[#FFF1F2] text-[#BE123C] text-[10px] font-bold">
                            ยังไม่สรุปยึดค่า
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1 text-[11px] text-[#475569] tabular-nums">
                        {group.sessions.map((s, idx) => (
                          <span
                            key={s.id}
                            className="px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]"
                          >
                            รอบ {idx + 1}: {s.startTime}
                            {s.endTime ? `–${s.endTime}` : '–กำลังทำ'}
                          </span>
                        ))}
                      </div>
                    </div>

                    {onLockOffHoursSummary && (
                      <button
                        type="button"
                        disabled={!canLock}
                        onClick={() =>
                          onLockOffHoursSummary({
                            dateKey: clock.dateKey,
                            personRole: group.personRole,
                            personId: group.personId,
                            personName: group.personName,
                            sessionIds: group.completedSessions.map((s) => s.id),
                            totalMinutes: group.totalMinutes,
                            note: group.existingSummary?.note,
                            authMethod: adminRole === 'creator' ? 'creator_pin' : 'admin_pin',
                            authorizedByRole: adminRole,
                          })
                        }
                        className={`min-h-[36px] px-3.5 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 shrink-0 ${
                          !canLock
                            ? 'bg-[#E2E8F0] text-[#64748B] cursor-not-allowed'
                            : group.needsRelock
                            ? 'bg-[#D97706] hover:bg-[#B45309] text-white cursor-pointer'
                            : 'bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer'
                        }`}
                      >
                        {hasActive ? (
                          <span>รอปิดรอบที่กำลังทำ</span>
                        ) : group.needsRelock ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>อัปเดตสรุปเวลายึดค่า</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>
                              {group.existingSummary
                                ? 'ยึดค่าซ้ำอีกครั้ง'
                                : 'สรุปเวลาเพื่อยึดค่า'}
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Historical Locked Daily Summaries */}
        {offHoursSummaries.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-display font-bold text-[#0C4A6E]">
              ประวัติสรุปเวลายึดค่าประจำวัน ({offHoursSummaries.length} รายการ)
            </div>
            <div className="space-y-1.5">
              {offHoursSummaries.slice(0, 15).map((sum) => (
                <div
                  key={sum.id}
                  className="rounded-xl bg-[#F0F9FF]/70 border border-[#BAE6FD] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 text-xs tabular-nums">
                    <span className="font-display font-bold text-[#4A2511]">{sum.personName}</span>
                    <span className="mx-1.5 text-[#7C4D33]">·</span>
                    <span className="text-[#0369A1]">
                      {sum.dateKey} · สรุป {sum.sessionCount} รอบ ={' '}
                      <strong>{formatDurationThai(sum.totalMinutes * 60000)}</strong> (ยึดค่า{' '}
                      {sum.lockedTime} น.)
                    </span>
                    {sum.note && <span className="text-[#7C4D33]"> · {sum.note}</span>}
                    {sum.sheetSynced && (
                      <span className="ml-1.5 text-[10px] font-semibold text-[#059669]">
                        Sheet ✓
                      </span>
                    )}
                  </div>

                  {onDeleteOffHoursSummary && (
                    confirmDeleteSummaryId === sum.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteOffHoursSummary(sum.id);
                            setConfirmDeleteSummaryId(null);
                          }}
                          className="px-2 py-1 rounded-lg bg-[#E11D48] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          ลบ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSummaryId(null)}
                          className="px-2 py-1 rounded-lg bg-white text-[#7C4D33] text-[11px] font-semibold cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSummaryId(sum.id)}
                        aria-label="ลบสรุปเวลายึดค่า"
                        className="p-1.5 rounded-lg bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#BE123C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Off-Hours Logs */}
        {offHoursLogs.length === 0 ? (
          <div className="rounded-2xl bg-[#EEF2FF]/50 border border-[#E0E7FF] p-3.5 text-xs text-[#475569]">
            ยังไม่มีบันทึกปฏิบัติงานนอกเวลางาน · ปุ่ม &ldquo;นอกเวลางาน&rdquo; อยู่ในมุมพี่เลี้ยง (แตะจมูกน้องหมี / หน้าตั้งค่าพี่เลี้ยง) สามารถกดเข้า–ออกได้ไม่จำกัดครั้ง/วัน และกดสรุปเวลาเพื่อยึดค่าได้ค่ะ
          </div>
        ) : (
          <div className="space-y-2">
            <div className="text-xs font-display font-bold text-[#4A2511]">
              รายการนอกเวลางานล่าสุด ({offHoursLogs.length} รายการ)
            </div>
            <div className="space-y-2">
              {offHoursLogs.slice(0, 20).map((oh) => {
                const isActive = oh.status === 'active';
                const authLabel =
                  oh.authMethod === 'creator_otp'
                    ? `เลขสุ่ม 4 ตัว (ผู้สร้าง: ${oh.authOtpCode || '****'})`
                    : oh.authMethod === 'admin_otp'
                    ? `เลขสุ่ม 4 ตัว (ผู้จัดการ: ${oh.authOtpCode || '****'})`
                    : oh.authMethod === 'creator_pin'
                    ? 'รหัสผู้สร้าง'
                    : 'รหัสผู้จัดการ';
                return (
                  <div
                    key={oh.id}
                    className={`rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-2.5 ${
                      isActive ? 'bg-[#FFFBEB] border-[#FCD34D]' : 'bg-white border-[#E0E7FF]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-sm text-[#4A2511]">
                          {oh.personName}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-[#EEF2FF] text-[#3730A3] text-[10px] font-semibold">
                          {oh.personRole === 'driver'
                            ? 'คนขับรถ'
                            : oh.personRole === 'caregiver'
                            ? 'พี่เลี้ยง'
                            : oh.personRole === 'member'
                            ? 'สมาชิก/เด็ก'
                            : 'อื่นๆ'}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-[#E0F2FE] text-[#0369A1] text-[10px] font-bold">
                          รอบที่ {offHoursRoundById[oh.id] ?? 1}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                            isActive
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[#ECFDF5] text-[#047857]'
                          }`}
                        >
                          {isActive ? 'กำลังปฏิบัติงาน' : 'เสร็จสิ้นแล้ว'}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-[#FDF2F8] text-[#9D174D] text-[10px] font-semibold">
                          ยืนยัน: {authLabel}
                        </span>
                        {oh.sheetSynced && (
                          <span className="text-[10px] font-semibold text-[#047857]">Sheet ✓</span>
                        )}
                      </div>
                      <p className="text-xs text-[#5C321A] tabular-nums">
                        {oh.dateKey} · เข้า {oh.startTime} น.
                        {oh.endTime ? ` – ออก ${oh.endTime} น.` : ''}
                        {oh.durationMinutes !== undefined
                          ? ` (${formatDurationThai(oh.durationMinutes * 60000)})`
                          : ''}
                        {' · '}
                        <span className="font-medium">{oh.reason}</span>
                        {oh.note ? ` (${oh.note})` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {oh.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewPhoto({
                              src: oh.photoDataUrl!,
                              title: `นอกเวลางาน: ${oh.personName}`,
                              subtitle: `${oh.dateKey} · ${oh.startTime} น.`,
                            })
                          }
                          className="px-2 py-1 rounded-lg bg-[#FDF2F8] border border-[#F9A8D4] text-[#9D174D] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <img
                            src={oh.photoDataUrl}
                            alt="ภาพนอกเวลางาน"
                            className="w-5 h-5 rounded object-cover"
                          />
                          <span>ดูภาพ</span>
                        </button>
                      )}
                      {isActive && onCompleteOffHoursLog && (
                        <button
                          type="button"
                          onClick={() => onCompleteOffHoursLog(oh.id)}
                          className="min-h-[34px] px-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-display font-semibold cursor-pointer"
                        >
                          กดออกนอกเวลางาน
                        </button>
                      )}
                      {onDeleteOffHoursLog && (
                        confirmDeleteOffHoursId === oh.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteOffHoursLog(oh.id);
                                setConfirmDeleteOffHoursId(null);
                              }}
                              className="px-2 py-1 rounded-lg bg-[#E11D48] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              ลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOffHoursId(null)}
                              className="px-2 py-1 rounded-lg bg-[#FDF2F8] text-[#7C4D33] text-[11px] font-semibold cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOffHoursId(oh.id)}
                            aria-label="ลบบันทึกนอกเวลางาน"
                            className="p-1.5 rounded-lg bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#BE123C] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Caregiver Shift Rules, LINE Notification & Visible PINs */}
      <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 space-y-4">
        <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-[#DB2777] shrink-0" />
          <span>ตั้งค่าตารางเวร และรหัสผ่านพี่เลี้ยง (แอดมินเห็นได้)</span>
        </h2>

        <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
          {/* Toggle 0: Enable/Disable Caregiver Clock-In / Clock-Out Attendance Mode */}
          <div
            className={`@tablet:col-span-2 rounded-2xl border-2 p-4 flex flex-wrap items-center justify-between gap-3 ${
              settings.caregiverAttendanceEnabled === false
                ? 'bg-[#FFFBEB] border-[#FCD34D]'
                : 'bg-[#F0FDFA] border-[#5EEAD4]'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-xs @tablet:text-sm text-[#4A2511] flex items-center gap-1.5">
                <Power
                  className={`w-4 h-4 shrink-0 ${
                    settings.caregiverAttendanceEnabled === false
                      ? 'text-[#D97706]'
                      : 'text-[#0F766E]'
                  }`}
                />
                <span>โหมดเปิด–ปิด การลงเวลาเข้างานออกงานพนักงาน</span>
              </div>
              <p className="text-[11px] text-[#7C4D33] mt-0.5 leading-relaxed">
                {settings.caregiverAttendanceEnabled === false
                  ? 'กำลังปิดโหมดลงเวลา: หน้าพนักงานจะเหลือเฉพาะ "แจ้งลาล่วงหน้าปฏิทิน" เท่านั้น และระบบจะขึ้นเวรเข้างานให้อัตโนมัติตามตาราง/คนแทนกะ'
                  : 'กำลังเปิดโหมดลงเวลา: พนักงานสามารถกดเข้า–ออกงานและดูประวัติเวลาได้ตามปกติ (ปิดได้เพื่อให้เหลือเฉพาะแจ้งลาปฏิทินและขึ้นเวรอัตโนมัติ)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  caregiverAttendanceEnabled: prev.caregiverAttendanceEnabled === false,
                }))
              }
              className={`min-h-[40px] px-4 rounded-xl font-display font-bold text-xs cursor-pointer transition-colors shrink-0 ${
                settings.caregiverAttendanceEnabled === false
                  ? 'bg-[#D97706] hover:bg-[#B45309] text-white'
                  : 'bg-[#0F766E] hover:bg-[#115E59] text-white'
              }`}
            >
              {settings.caregiverAttendanceEnabled === false
                ? 'ปิดลงเวลา (ขึ้นเวรอัตโนมัติ)'
                : 'เปิดลงเวลา (ปกติ)'}
            </button>
          </div>

          {/* Toggle 1: Require Camera Check-In & Check-Out */}
          <div className="rounded-2xl bg-[#FFFBEB]/70 border border-[#FDE68A] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-display font-bold text-xs @tablet:text-sm text-[#4A2511] flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#B45309] shrink-0" />
                <span>บังคับเช็คอินด้วยกล้อง</span>
              </div>
              <p className="text-[11px] text-[#7C4D33] mt-0.5 leading-relaxed">
                เปิด = บังคับถ่ายรูปกล้องตอนเข้า–ออกงานเท่านั้น · ปิด = เลือกกดเข้า–ออกงานปกติหรือกล้องได้
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  caregiverRequireCamera: !prev.caregiverRequireCamera,
                }))
              }
              className={`min-h-[38px] px-3 rounded-xl font-display font-bold text-xs cursor-pointer transition-colors shrink-0 ${
                settings.caregiverRequireCamera
                  ? 'bg-[#D97706] text-white'
                  : 'bg-white border border-[#FCD34D] text-[#7C4D33]'
              }`}
            >
              {settings.caregiverRequireCamera ? 'ใช้กล้อง' : 'ไม่บังคับ'}
            </button>
          </div>

          {/* Toggle 2: Require PIN on Clock-In & Clock-Out (Can be turned OFF to relax lock) */}
          <div className="rounded-2xl bg-[#FDF2F8]/70 border border-[#FBCFE8] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-display font-bold text-xs @tablet:text-sm text-[#4A2511] flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#DB2777] shrink-0" />
                <span>บังคับใส่รหัส PIN ก่อนเข้า–ออกงาน</span>
              </div>
              <p className="text-[11px] text-[#7C4D33] mt-0.5 leading-relaxed">
                เปิด = ใส่ PIN 4 หลักก่อนเข้า–ออก · ปิด = ปลดล็อคให้กดเข้า–ออกงานทันทีไม่ต้องใส่รหัส
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  caregiverRequirePin: !prev.caregiverRequirePin,
                }))
              }
              className={`min-h-[38px] px-3 rounded-xl font-display font-bold text-xs cursor-pointer transition-colors shrink-0 ${
                settings.caregiverRequirePin
                  ? 'bg-[#DB2777] text-white'
                  : 'bg-white border border-[#F9A8D4] text-[#7C4D33]'
              }`}
            >
              {settings.caregiverRequirePin ? 'ใช้ PIN' : 'กดทันที'}
            </button>
          </div>
        </div>

        {/* Action Button & Permission Settings Shortcut (moved from home cards into Manager page) */}
        {onOpenPermissionsTab && (
          <div className="rounded-2xl bg-[#F0FDF4] border-2 border-[#86EFAC] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-display font-bold text-xs @tablet:text-sm text-[#14532D] flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-[#15803D] shrink-0" />
                <span>ตั้งค่าปุ่มคำสั่ง &amp; เลือกรายชื่อสิทธิ์</span>
              </div>
              <p className="text-[11px] text-[#166534] mt-0.5 leading-relaxed">
                แก้ไขชื่อปุ่ม ช่วงเวลา วิธียืนยัน (PIN/กล้อง) เพิ่มปุ่มคำสั่งใหม่ และเลือกรายชื่อน้องที่มีสิทธิ์กดปุ่ม
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPermissionsTab}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#14533D] hover:bg-[#0F3F2E] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>เลือกรายชื่อสิทธิ์ &amp; ตั้งค่าปุ่ม</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        )}

        {/* 4 Caregiver Profiles & Admin-Visible PIN Management */}
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7C4D33]">
            <span className="font-display font-bold text-[#4A2511]">
              รหัสผ่านพี่เลี้ยง (แอดมินเห็นได้ตลอด · เริ่มต้น 1111 / 2222 / 3333 / 4444)
            </span>
            <span>พี่เลี้ยงสามารถเปลี่ยนรหัสเองได้จากหน้าลงเวลา และแอดมินจะเห็นรหัสล่าสุดที่นี่ทันที</span>
          </div>

          <div className="grid grid-cols-1 @tablet:grid-cols-2 @desktop:grid-cols-4 gap-3">
            {caregivers.map((cg) => {
              const isEditing = editingPinId === cg.id;
              return (
                <div
                  key={cg.id}
                  className="rounded-2xl bg-white border-2 border-[#FCE7F3] p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-lg shrink-0">
                      {cg.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-[#4A2511] truncate">
                        {cg.nickname}
                      </div>
                      <div className="text-[11px] text-[#7C4D33]">{cg.englishName}</div>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinDraft}
                        onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="PIN 4 หลัก"
                        className="w-full h-9 px-2.5 rounded-lg border border-[#F9A8D4] font-mono text-xs text-[#4A2511] focus:outline-none focus:border-[#DB2777]"
                      />
                      <button
                        type="button"
                        onClick={() => handleSavePin(cg.id)}
                        disabled={pinDraft.length !== 4}
                        className="h-9 px-2.5 rounded-lg bg-[#059669] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs pt-1.5 border-t border-[#FDF2F8]">
                      <span className="px-2 py-0.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#4A2511] font-mono font-bold">
                        PIN: {cg.pin}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPinId(cg.id);
                          setPinDraft(cg.pin);
                        }}
                        className="text-[#DB2777] hover:underline font-semibold cursor-pointer"
                      >
                        แก้ไข PIN
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Full Weekly Caregiver Schedule Table (No Drivers) */}
      <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#B45309] shrink-0" />
              <span>ตารางเวรพี่เลี้ยงประจำสัปดาห์ &amp; ไนท์วอช (เฉพาะพี่เลี้ยง)</span>
            </h2>
            <p className="text-xs text-[#7C4D33] mt-0.5">
              กะละ 8 ชั่วโมง · วันหยุดนักขัตฤกษ์/ปิดเทอม กะ A เปลี่ยนเป็นกะ B อัตโนมัติ
            </p>
          </div>
          {summary.nightWatchCaregiver && (
            <div className="text-xs font-semibold text-[#B45309] inline-flex items-center gap-1.5">
              <Moon className="w-4 h-4" />
              <span>ไนท์วอชคืนนี้: {summary.nightWatchCaregiver.nickname}</span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#FEF3C7]">
          <table className="w-full text-left border-collapse min-w-[620px] text-xs">
            <thead>
              <tr className="bg-[#FFFBEB] border-b border-[#FDE68A] text-[#4A2511] font-display">
                <th className="py-2.5 px-3 font-bold">วัน</th>
                <th className="py-2.5 px-2.5 font-bold tabular-nums">กะ A (05:30–13:30)</th>
                <th className="py-2.5 px-2.5 font-bold tabular-nums">กะ B (07:00–15:00)</th>
                <th className="py-2.5 px-2.5 font-bold tabular-nums">กะ C (09:00–17:00)</th>
                <th className="py-2.5 px-2.5 font-bold tabular-nums">กะ D (15:00–23:00)</th>
                <th className="py-2.5 px-2.5 font-bold text-[#9F1239]">วันหยุด</th>
                <th className="py-2.5 px-3 font-bold text-[#B45309]">ไนท์วอช</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FEF3C7]">
              {WEEKLY_CAREGIVER_SCHEDULE.map((row) => {
                const isToday = row.dayOfWeek === clock.dayOfWeek;
                const resolved = isToday
                  ? getEffectiveDaySchedule(
                      row.dayOfWeek,
                      holidayWeekday,
                      false
                    )
                  : row;
                const renderNames = (ids: string[]) =>
                  ids.length > 0 ? ids.map((id) => caregiverNameById[id] || id).join(', ') : '—';

                return (
                  <tr
                    key={row.dayOfWeek}
                    className={isToday ? 'bg-[#FFFBEB] font-semibold' : 'bg-white'}
                  >
                    <td className="py-2.5 px-3 text-[#4A2511] whitespace-nowrap">
                      {row.thaiDay}
                      {isToday && (
                        <span className="ml-1.5 text-[10px] text-[#DB2777] font-bold">(วันนี้)</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-[#334155]">{renderNames(resolved.shifts.A)}</td>
                    <td className="py-2.5 px-2.5 text-[#9A3412]">{renderNames(resolved.shifts.B)}</td>
                    <td className="py-2.5 px-2.5 text-[#854D0E]">{renderNames(resolved.shifts.C)}</td>
                    <td className="py-2.5 px-2.5 text-[#92400E]">{renderNames(resolved.shifts.D)}</td>
                    <td className="py-2.5 px-2.5 text-[#9F1239]">{renderNames(resolved.offIds)}</td>
                    <td className="py-2.5 px-3 text-[#B45309] font-semibold whitespace-nowrap">
                      {caregiverNameById[resolved.nightWatchId] || resolved.nightWatchId}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Caregiver Attendance Logs with Photo Preview + LINE / Google Sheet Sync */}
      <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#DB2777] shrink-0" />
            <span>ประวัติเข้า–ออกงานพี่เลี้ยงทั้งหมด ({caregiverLogs.length} รายการ)</span>
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            {settings.googleSheetId && (
              <a
                href={settings.googleSheetUrl || buildSpreadsheetUrl(settings.googleSheetId)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3 rounded-xl bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] text-xs font-display font-semibold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>เปิด Google Sheet</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                if (hasZeroLoginWebhook) {
                  onRequestSyncCaregivers(unsyncedCount > 0);
                  return;
                }
                if (!isGoogleConnected) {
                  onGoogleSignIn();
                  return;
                }
                if (!settings.googleSheetId) {
                  onRequestCreateSheet();
                  return;
                }
                onRequestSyncCaregivers(unsyncedCount > 0);
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {hasZeroLoginWebhook || settings.googleSheetId ? (
                <Send className="w-3.5 h-3.5" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              <span>
                {!hasZeroLoginWebhook && !settings.googleSheetId
                  ? 'สร้าง Google Sheet'
                  : unsyncedCount > 0
                  ? `ส่งขึ้น Google Sheet (${unsyncedCount} ใหม่)`
                  : 'ส่งทั้งหมดขึ้น Google Sheet'}
              </span>
            </button>
          </div>
        </div>

        {/* Filter + Quick Clear Bar for Admin */}
        <div className="rounded-2xl bg-[#FFF1F2]/60 border border-[#FECDD3] p-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={logCaregiverFilter}
              onChange={(e) => setLogCaregiverFilter(e.target.value)}
              aria-label="กรองประวัติตามพี่เลี้ยง"
              className="h-9 px-3 rounded-xl border border-[#F9A8D4] bg-white text-xs font-semibold text-[#4A2511]"
            >
              <option value="all">ดูพี่เลี้ยงทุกคน ({caregiverLogs.length})</option>
              {caregivers.map((cg) => (
                <option key={cg.id} value={cg.id}>
                  {cg.emoji} {cg.nickname}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-[#9F1239]">
              เคลียร์ข้อมูลกรณีพี่เลี้ยงกดเข้างานพลาด (ซิงก์ลบทุกเครื่องทันที)
            </span>
          </div>

          {(() => {
            const manualOnDutyCount = summary.statuses.filter((s) => s.activeLog !== null).length;
            return (
              <div className="flex flex-wrap items-center gap-1.5">
                {confirmBulkClearMode ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClearCaregiverLogs(confirmBulkClearMode);
                        setConfirmBulkClearMode(null);
                      }}
                      className="min-h-[34px] px-3 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-display font-bold cursor-pointer"
                    >
                      ยืนยัน
                      {confirmBulkClearMode === 'on_duty'
                        ? `ล้างที่กำลังเข้างาน (${manualOnDutyCount})`
                        : confirmBulkClearMode === 'today'
                        ? `ล้างข้อมูลวันนี้ (${todayLogsCount})`
                        : `ล้างทั้งหมด (${caregiverLogs.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkClearMode(null)}
                      className="min-h-[34px] px-2.5 rounded-xl bg-white border border-[#FECDD3] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={manualOnDutyCount === 0}
                      onClick={() => setConfirmBulkClearMode('on_duty')}
                      className="min-h-[34px] px-3 rounded-xl bg-white hover:bg-[#FFE4E6] disabled:opacity-40 border border-[#FDA4AF] text-[#BE123C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ล้างที่กำลังเข้างาน ({manualOnDutyCount})</span>
                    </button>
                <button
                  type="button"
                  disabled={todayLogsCount === 0}
                  onClick={() => setConfirmBulkClearMode('today')}
                  className="min-h-[34px] px-3 rounded-xl bg-white hover:bg-[#FEF3C7] disabled:opacity-40 border border-[#FCD34D] text-[#92400E] text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                >
                  ล้างวันนี้ ({todayLogsCount})
                </button>
                <button
                  type="button"
                  disabled={caregiverLogs.length === 0}
                  onClick={() => setConfirmBulkClearMode('all')}
                  className="min-h-[34px] px-3 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] disabled:opacity-40 border border-[#FB7185] text-[#9F1239] text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                >
                  ล้างทั้งหมด ({caregiverLogs.length})
                </button>
                  </>
                )}
              </div>
            );
          })()}
        </div>

        {filteredCaregiverLogs.length === 0 ? (
          <p className="text-sm text-[#7C4D33] bg-[#FDF2F8]/50 border border-[#FCE7F3] rounded-2xl p-4">
            ยังไม่มีประวัติการลงเวลาเข้า–ออกงานพี่เลี้ยงในรายการที่เลือก
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#FCE7F3]">
            <table className="w-full text-left border-collapse min-w-[700px] text-xs">
              <thead>
                <tr className="bg-[#FDF2F8] border-b border-[#FBCFE8] text-[#4A2511] font-display">
                  <th className="py-2.5 px-3 font-bold">วันที่</th>
                  <th className="py-2.5 px-3 font-bold">พี่เลี้ยง</th>
                  <th className="py-2.5 px-3 font-bold">กะ</th>
                  <th className="py-2.5 px-3 font-bold">เข้า–ออกงาน</th>
                  <th className="py-2.5 px-3 font-bold">วิธีลงเวลา / ภาพถ่าย</th>
                  <th className="py-2.5 px-3 font-bold">สถานะ</th>
                  <th className="py-2.5 px-3 font-bold text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FCE7F3] tabular-nums">
                {filteredCaregiverLogs.slice(0, 60).map((log) => (
                  <tr key={log.id} className="bg-white hover:bg-[#FFFBEB]/40">
                    <td className="py-2.5 px-3 font-mono text-[#7C4D33] whitespace-nowrap">
                      {log.dateKey}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#4A2511] whitespace-nowrap">
                      {log.caregiverNickname}
                      {log.isSwapShift && (
                        <span className="ml-1 text-[10px] text-[#B45309]">(แลกกะ)</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[#5C321A] whitespace-nowrap">
                      {CAREGIVER_SHIFTS[log.shiftCode].label}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#4A2511] whitespace-nowrap">
                      <div>
                        {log.clockInTime} น. – {log.clockOutTime ? `${log.clockOutTime} น.` : 'กำลังเข้างาน'}
                      </div>
                      {log.workedMinutes !== undefined && (
                        <div className="text-[10px] font-sans text-[#7C4D33]">
                          รวม {formatDurationThai(log.workedMinutes * 60000)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[#7C4D33]">
                          {log.verificationMethod === 'camera' ? '📷 กล้อง + PIN' : '🔑 PIN'}
                        </span>
                        {log.photoDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPhoto({
                                src: log.photoDataUrl!,
                                title: `${log.caregiverNickname} · เข้างาน (${CAREGIVER_SHIFTS[log.shiftCode].label})`,
                                subtitle: `${log.dateKey} · ${log.clockInTime} น.`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FDF2F8] border border-[#F9A8D4] text-[#9D174D] font-semibold cursor-pointer"
                          >
                            <img
                              src={log.photoDataUrl}
                              alt="ภาพเข้างาน"
                              className="w-5 h-6 rounded object-cover"
                            />
                            <span>เข้างาน</span>
                          </button>
                        )}
                        {log.clockOutPhotoDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewPhoto({
                                src: log.clockOutPhotoDataUrl!,
                                title: `${log.caregiverNickname} · ออกงาน (${CAREGIVER_SHIFTS[log.shiftCode].label})`,
                                subtitle: `${log.dateKey} · ${log.clockOutTime || '-'} น.`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] font-semibold cursor-pointer"
                          >
                            <img
                              src={log.clockOutPhotoDataUrl}
                              alt="ภาพออกงาน"
                              className="w-5 h-6 rounded object-cover"
                            />
                            <span>ออกงาน</span>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        {log.status === 'on_duty' ? (
                          <span className="font-semibold text-[#0F766E]">กำลังเข้างาน</span>
                        ) : (
                          <span className="font-semibold text-[#047857]">ออกงานแล้ว</span>
                        )}
                        <div className="flex flex-wrap gap-1 text-[10px]">
                          {log.lineDeliveryStatus === 'sent' && (
                            <span className="text-[#15803D] font-semibold">LINE ✓</span>
                          )}
                          {log.sheetSynced && (
                            <span className="text-[#047857] font-semibold">Sheet ✓</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {confirmDeleteLogId === log.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCaregiverLog(log.id);
                              setConfirmDeleteLogId(null);
                            }}
                            className="px-2 py-1 rounded-lg bg-[#E11D48] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            ลบ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLogId(null)}
                            className="px-2 py-1 rounded-lg bg-[#FDF2F8] text-[#7C4D33] text-[11px] font-semibold cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLogId(log.id)}
                          aria-label="ลบบันทึกเข้าออกงาน"
                          className="p-1.5 rounded-lg bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#BE123C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Lightbox Modal for Caregiver Photo */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#4A2511]/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="w-full max-w-sm bg-white border-2 border-[#F9A8D4] rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#FDF2F8] border-b border-[#FCE7F3]">
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-[#4A2511] truncate">
                  {previewPhoto.title}
                </p>
                <p className="text-[11px] text-[#7C4D33] font-mono">{previewPhoto.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                aria-label="ปิดภาพตัวอย่าง"
                className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#7C4D33] hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#FFFBEB]">
              <img
                src={previewPhoto.src}
                alt={previewPhoto.title}
                className="w-full h-auto rounded-2xl border border-[#FBCFE8]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
