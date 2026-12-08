import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  MessageSquareShare,
  Moon,
  School,
  Send,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverLeaveUpdatePatch,
  CaregiverShiftLog,
} from '../types/routine';
import {
  CAREGIVER_SHIFTS,
  evaluateCaregiverStatuses,
  formatCountdownHHMM,
  formatDurationThai,
  getEffectiveDaySchedule,
  isSchoolHolidayForCaregivers,
  WEEKLY_CAREGIVER_SCHEDULE,
} from '../utils/caregiverSchedule';
import { EffectiveClock } from '../utils/scheduleEngine';
import { buildSpreadsheetUrl } from '../services/googleSheetsService';
import { AdminCaregiverLeaveSection } from './AdminCaregiverLeaveSection';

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
  onForceClockOut: (logId: string) => void;
  onDeleteCaregiverLog: (logId: string) => void;
  onClearCaregiverLogs: (mode: 'on_duty' | 'today' | 'all') => void;
  onAddCaregiverLeave: (leave: CaregiverLeaveRequest) => void;
  onUpdateCaregiverLeave: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
  onDeleteCaregiverLeave: (leaveId: string) => void;
  onGoogleSignIn: () => void;
  onRequestCreateSheet: (customTitle?: string) => void;
  onRequestSyncCaregivers: (onlyUnsynced: boolean) => void;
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
  onForceClockOut,
  onDeleteCaregiverLog,
  onClearCaregiverLogs,
  onAddCaregiverLeave,
  onUpdateCaregiverLeave,
  onDeleteCaregiverLeave,
  onGoogleSignIn,
  onRequestCreateSheet,
  onRequestSyncCaregivers,
}) => {
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [confirmDeleteLogId, setConfirmDeleteLogId] = useState<string | null>(null);
  const [confirmCancelOnDutyId, setConfirmCancelOnDutyId] = useState<string | null>(null);
  const [confirmBulkClearMode, setConfirmBulkClearMode] = useState<'on_duty' | 'today' | 'all' | null>(null);
  const [logCaregiverFilter, setLogCaregiverFilter] = useState<string>('all');
  const [previewPhoto, setPreviewPhoto] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);

  const summary = useMemo(
    () => evaluateCaregiverStatuses(caregivers, caregiverLogs, clock, settings),
    [caregivers, caregiverLogs, clock, settings]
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

  const handleSavePin = (caregiverId: string) => {
    const clean = pinDraft.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) return;
    onUpdateCaregiver(caregiverId, { pin: clean });
    setEditingPinId(null);
    setPinDraft('');
  };

  return (
    <div className="space-y-5 @tablet:space-y-6">
      {/* Live On-Duty Overview Card */}
      <section className="bg-white border-2 border-[#FDE68A] rounded-3xl p-4 @tablet:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#0F766E] shrink-0" />
              <span>พี่เลี้ยงที่กำลังเข้างานอยู่ตอนนี้ ({summary.onDutyList.length} คน)</span>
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
            ขณะนี้ยังไม่มีพี่เลี้ยงกดเข้างาน · เมื่อพี่เลี้ยงกดเข้างานจากปุ่มหน้าหลัก ระบบจะแสดงสถานะและนับถอยหลังครบ 8 ชม. ที่นี่ทันที
          </div>
        ) : (
          <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
            {summary.onDutyList.map((st) => {
              const log = st.activeLog!;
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

      {/* Caregiver Shift Rules, LINE Notification & Visible PINs */}
      <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 space-y-4">
        <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-[#DB2777] shrink-0" />
          <span>ตั้งค่าตารางเวร และรหัสผ่านพี่เลี้ยง (แอดมินเห็นได้)</span>
        </h2>

        <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
          {/* Toggle 1: Weekend School Day */}
          <div className="rounded-2xl bg-[#FFFBEB]/70 border border-[#FDE68A] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-display font-bold text-xs @tablet:text-sm text-[#4A2511] flex items-center gap-1.5">
                <School className="w-4 h-4 text-[#B45309] shrink-0" />
                <span>มีเด็กไป รร. เสาร์–อาทิตย์</span>
              </div>
              <p className="text-[11px] text-[#7C4D33] mt-0.5 leading-relaxed">
                ย้ายกะ B → กะ A ในวันเสาร์–อาทิตย์อัตโนมัติ
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  caregiverWeekendSchoolDay: !prev.caregiverWeekendSchoolDay,
                }))
              }
              className={`min-h-[38px] px-3 rounded-xl font-display font-bold text-xs cursor-pointer transition-colors shrink-0 ${
                settings.caregiverWeekendSchoolDay
                  ? 'bg-[#D97706] text-white'
                  : 'bg-white border border-[#FCD34D] text-[#7C4D33]'
              }`}
            >
              {settings.caregiverWeekendSchoolDay ? 'เปิดอยู่' : 'ปิดอยู่'}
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
                      settings.caregiverWeekendSchoolDay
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
                    ? `ล้างที่กำลังเข้างาน (${summary.onDutyList.length})`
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
                  disabled={summary.onDutyList.length === 0}
                  onClick={() => setConfirmBulkClearMode('on_duty')}
                  className="min-h-[34px] px-3 rounded-xl bg-white hover:bg-[#FFE4E6] disabled:opacity-40 border border-[#FDA4AF] text-[#BE123C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ล้างที่กำลังเข้างาน ({summary.onDutyList.length})</span>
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
