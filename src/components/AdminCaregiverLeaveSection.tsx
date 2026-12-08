import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Moon,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AppSettings,
  Caregiver,
  CaregiverAdvanceLeaveType,
  CaregiverLeaveRequest,
  CaregiverLeaveType,
  CaregiverLeaveUpdatePatch,
} from '../types/routine';
import {
  ADVANCE_LEAVE_TYPE_OPTIONS,
  ANNUAL_LEAVE_QUOTA_DAYS,
  calculateNoticeDays,
  checkMaxConsecutiveLeaveInMonth,
  formatThaiShortDate,
  getCaregiverAnnualQuotaSummary,
  getCaregiversMonthlyLeaveStats,
  getDateRangeKeys,
  getLeaveStatusMeta,
  getLeaveTypeLabel,
  getUrgentPeriodLabel,
  isWeeklyOffDate,
  MAX_CONSECUTIVE_LEAVE_DAYS_PER_MONTH,
  RECOMMENDED_ADVANCE_NOTICE_DAYS,
} from '../utils/caregiverLeaveEngine';
import { CAREGIVER_SHIFTS } from '../utils/caregiverSchedule';
import { EffectiveClock } from '../utils/scheduleEngine';
import { CaregiverUrgentLeaveForm } from './CaregiverUrgentLeaveForm';

interface AdminCaregiverLeaveSectionProps {
  caregivers: Caregiver[];
  caregiverLeaves: CaregiverLeaveRequest[];
  clock: EffectiveClock;
  settings: AppSettings;
  onAddLeave: (leave: CaregiverLeaveRequest) => void;
  onUpdateLeave: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
  onDeleteLeave: (leaveId: string) => void;
}

export const AdminCaregiverLeaveSection: React.FC<AdminCaregiverLeaveSectionProps> = ({
  caregivers,
  caregiverLeaves,
  clock,
  settings,
  onAddLeave,
  onUpdateLeave,
  onDeleteLeave,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'urgent'>('all');
  const [statsMonth, setStatsMonth] = useState<string>(() => clock.dateKey.slice(0, 7));
  const [showDirectForm, setShowDirectForm] = useState<'none' | 'direct_blue' | 'urgent_10s'>('none');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline Admin Edit Leave state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStart, setEditStart] = useState<string>('');
  const [editEnd, setEditEnd] = useState<string>('');
  const [editType, setEditType] = useState<CaregiverLeaveType>('quota_30');
  const [editReason, setEditReason] = useState<string>('');

  // Direct Admin Record (Blue status) form state
  const [directCgId, setDirectCgId] = useState<string>(caregivers[0]?.id ?? '');
  const [directStart, setDirectStart] = useState<string>(clock.dateKey);
  const [directEnd, setDirectEnd] = useState<string>(clock.dateKey);
  const [directType, setDirectType] = useState<CaregiverAdvanceLeaveType>('quota_30');
  const [directReason, setDirectReason] = useState<string>('');

  // Replacement draft per leave id
  const [replacementDrafts, setReplacementDrafts] = useState<Record<string, string>>({});

  const startAdminEdit = (lv: CaregiverLeaveRequest) => {
    setEditingId(lv.id);
    setEditStart(lv.startDate);
    setEditEnd(lv.endDate);
    setEditType(lv.leaveType);
    setEditReason(lv.reason ?? '');
    setConfirmDeleteId(null);
  };

  const saveAdminEdit = (lv: CaregiverLeaveRequest) => {
    if (!editStart) return;
    const endKey = editEnd && editEnd >= editStart ? editEnd : editStart;
    const rawRange = getDateRangeKeys(editStart, endKey, 31);
    const workingDates =
      lv.formKind === 'advance'
        ? rawRange.filter((d) => !isWeeklyOffDate(lv.caregiverId, d))
        : rawRange;
    const finalDates = workingDates.length > 0 ? workingDates : [editStart];
    const quotaDays =
      editType === 'swap_shift'
        ? 0
        : lv.formKind === 'urgent' && lv.urgentPeriod === 'half_morning' && finalDates.length === 1
        ? 0.5
        : finalDates.length;

    onUpdateLeave(lv.id, {
      leaveType: editType,
      dates: finalDates,
      startDate: finalDates[0],
      endDate: finalDates[finalDates.length - 1],
      quotaDays,
      year: Number(finalDates[0].slice(0, 4)) || lv.year,
      noticeDays: calculateNoticeDays(lv.createdAtIso.slice(0, 10), finalDates[0]),
      reason: editReason.trim(),
    });
    setEditingId(null);
  };

  // Sort FIFO for pending requests (ตามลำดับก่อน–หลัง), then newest for resolved
  const sortedLeaves = useMemo(() => {
    const filtered = caregiverLeaves.filter((l) => {
      if (statusFilter === 'pending') return l.status === 'pending';
      if (statusFilter === 'urgent') return l.formKind === 'urgent' && l.status !== 'cancelled';
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      if (a.status === 'pending' && b.status === 'pending') {
        // Pending sorted FIFO (earliest createdAt first!)
        return a.createdAtIso.localeCompare(b.createdAtIso);
      }
      return b.createdAtIso.localeCompare(a.createdAtIso);
    });
  }, [caregiverLeaves, statusFilter]);

  const pendingCount = useMemo(
    () => caregiverLeaves.filter((l) => l.status === 'pending').length,
    [caregiverLeaves]
  );

  const urgentActiveCount = useMemo(
    () => caregiverLeaves.filter((l) => l.formKind === 'urgent' && l.status === 'pending').length,
    [caregiverLeaves]
  );

  const monthlyStats = useMemo(
    () => getCaregiversMonthlyLeaveStats(caregivers, statsMonth, caregiverLeaves),
    [caregivers, statsMonth, caregiverLeaves]
  );

  const handleDirectAdminRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const cg = caregivers.find((c) => c.id === directCgId);
    if (!cg || !directStart) return;
    const rawRange = getDateRangeKeys(directStart, directEnd || directStart, 31);
    const workingDates = rawRange.filter((d) => !isWeeklyOffDate(cg.id, d));
    const finalDates = workingDates.length > 0 ? workingDates : [directStart];
    const nowIso = new Date().toISOString();

    onAddLeave({
      id: `lv-adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      formKind: 'advance',
      caregiverId: cg.id,
      caregiverNickname: cg.nickname,
      leaveType: directType,
      dates: finalDates,
      startDate: finalDates[0],
      endDate: finalDates[finalDates.length - 1],
      quotaDays: finalDates.length,
      year: Number(finalDates[0].slice(0, 4)) || clock.dateObj.getFullYear(),
      noticeDays: calculateNoticeDays(clock.dateKey, finalDates[0]),
      status: 'admin_recorded',
      reason: directReason.trim() || 'แอดมินบันทึกวันลาโดยตรง',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    });
    setDirectReason('');
    setShowDirectForm('none');
  };

  return (
    <div className="space-y-4">
      {/* Header + Quick Admin Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#2563EB] shrink-0" />
            <span>ศูนย์อนุมัติวันลา &amp; จัดคนเข้าแทนพี่เลี้ยง</span>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#FFF7ED] border border-[#FB923C] text-[#C2410C] text-xs font-bold">
                รออนุมัติ {pendingCount}
              </span>
            )}
          </h3>
          <p className="text-xs text-[#7C4D33] mt-0.5">
            คำขอรออนุมัติเรียงตามลำดับการแจ้งก่อน–หลัง พร้อมแสดงจำนวนวันแจ้งล่วงหน้าและผลกระทบกะ/ไนท์วอช
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setShowDirectForm((cur) => (cur === 'direct_blue' ? 'none' : 'direct_blue'))
            }
            className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              showDirectForm === 'direct_blue'
                ? 'bg-[#2563EB] border-[#1D4ED8] text-white'
                : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#93C5FD] text-[#1D4ED8]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>แอดมินบันทึกวันลา (สีน้ำเงิน)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setShowDirectForm((cur) => (cur === 'urgent_10s' ? 'none' : 'urgent_10s'))
            }
            className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              showDirectForm === 'urgent_10s'
                ? 'bg-[#EA580C] border-[#C2410C] text-white'
                : 'bg-[#FFF7ED] hover:bg-[#FFEDD5] border-[#FDBA74] text-[#C2410C]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>แจ้งลาด่วน 10 วิ</span>
          </button>
        </div>
      </div>

      {/* Collapsible: Direct Admin Blue Leave Form */}
      {showDirectForm === 'direct_blue' && (
        <form
          onSubmit={handleDirectAdminRecord}
          className="rounded-2xl bg-[#EFF6FF]/80 border-2 border-[#93C5FD] p-4 space-y-3"
        >
          <div className="font-display font-bold text-sm text-[#1E3A8A]">
            แอดมินบันทึกวันลาโดยตรง (แสดงเป็นสีน้ำเงินบนปฏิทิน และข้ามวันหยุดประจำสัปดาห์ให้อัตโนมัติ)
          </div>
          <div className="grid grid-cols-1 @tablet:grid-cols-4 gap-2.5">
            <select
              value={directCgId}
              onChange={(e) => setDirectCgId(e.target.value)}
              className="h-10 px-3 rounded-xl border border-[#93C5FD] bg-white text-xs font-semibold text-[#4A2511]"
            >
              {caregivers.map((cg) => (
                <option key={cg.id} value={cg.id}>
                  {cg.emoji} {cg.nickname}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={directStart}
              onChange={(e) => {
                setDirectStart(e.target.value);
                if (e.target.value > directEnd) setDirectEnd(e.target.value);
              }}
              aria-label="วันเริ่มต้นลา"
              className="h-10 px-3 rounded-xl border border-[#93C5FD] bg-white font-mono text-xs text-[#4A2511]"
            />
            <input
              type="date"
              value={directEnd}
              min={directStart}
              onChange={(e) => setDirectEnd(e.target.value)}
              aria-label="วันสิ้นสุดลา"
              className="h-10 px-3 rounded-xl border border-[#93C5FD] bg-white font-mono text-xs text-[#4A2511]"
            />
            <select
              value={directType}
              onChange={(e) => setDirectType(e.target.value as CaregiverAdvanceLeaveType)}
              className="h-10 px-3 rounded-xl border border-[#93C5FD] bg-white text-xs font-semibold text-[#4A2511]"
            >
              {ADVANCE_LEAVE_TYPE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.emoji} {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              maxLength={200}
              value={directReason}
              onChange={(e) => setDirectReason(e.target.value)}
              placeholder="หมายเหตุ / เหตุผล (ไม่บังคับ)"
              className="flex-1 min-w-[200px] h-10 px-3 rounded-xl border border-[#93C5FD] bg-white text-xs text-[#4A2511]"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-display font-bold text-xs cursor-pointer"
            >
              บันทึกวันลา (สีน้ำเงิน)
            </button>
          </div>
        </form>
      )}

      {/* Collapsible: Urgent 10-Second Form inside Manager Control Center */}
      {showDirectForm === 'urgent_10s' && (
        <div className="rounded-2xl bg-white border-2 border-[#FDBA74] p-4">
          <CaregiverUrgentLeaveForm
            caregivers={caregivers}
            clock={clock}
            settings={settings}
            isAdminDirect={true}
            onSubmitLeave={(lv) => {
              onAddLeave(lv);
              setShowDirectForm('none');
            }}
          />
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`min-h-[34px] px-3 rounded-xl text-xs font-display font-semibold cursor-pointer ${
            statusFilter === 'all'
              ? 'bg-[#4A2511] text-white'
              : 'bg-[#FFFBEB] border border-[#FDE68A] text-[#7C4D33]'
          }`}
        >
          ทั้งหมด ({caregiverLeaves.length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`min-h-[34px] px-3 rounded-xl text-xs font-display font-semibold cursor-pointer ${
            statusFilter === 'pending'
              ? 'bg-[#EA580C] text-white'
              : 'bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C]'
          }`}
        >
          รออนุมัติ / รอรับทราบ ({pendingCount})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('urgent')}
          className={`min-h-[34px] px-3 rounded-xl text-xs font-display font-semibold cursor-pointer ${
            statusFilter === 'urgent'
              ? 'bg-[#E11D48] text-white'
              : 'bg-[#FFF1F2] border border-[#FDA4AF] text-[#BE123C]'
          }`}
        >
          ⚡ ลาด่วน ({urgentActiveCount > 0 ? `ใหม่ ${urgentActiveCount}` : 'ทั้งหมด'})
        </button>
      </div>

      {/* Leave Requests Queue */}
      {sortedLeaves.length === 0 ? (
        <div className="rounded-2xl bg-[#FFFBEB]/60 border border-[#FEF3C7] p-5 text-center text-xs @tablet:text-sm text-[#7C4D33]">
          ยังไม่มีคำขอแจ้งลาในหมวดที่เลือก
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedLeaves.slice(0, 40).map((lv) => {
            const meta = getLeaveStatusMeta(lv.status);
            const draftRep = replacementDrafts[lv.id] ?? lv.replacementCaregiverId ?? 'manager_assign';
            const shiftText =
              lv.affectedShiftCode && lv.affectedShiftCode !== 'OFF'
                ? `${CAREGIVER_SHIFTS[lv.affectedShiftCode].label} (${CAREGIVER_SHIFTS[lv.affectedShiftCode].timeRange})`
                : lv.affectedShiftCode === 'OFF'
                ? 'วันหยุดประจำสัปดาห์'
                : null;
            const lvQuota = getCaregiverAnnualQuotaSummary(
              lv.caregiverId,
              lv.year,
              caregiverLeaves
            );
            const lvConsecutive = checkMaxConsecutiveLeaveInMonth(
              lv.caregiverId,
              lv.dates,
              caregiverLeaves,
              lv.id
            );
            const isLongLeave = lv.dates.length >= 3;
            const shortNoticeWarning =
              isLongLeave && lv.noticeDays < RECOMMENDED_ADVANCE_NOTICE_DAYS;

            return (
              <div
                key={lv.id}
                className={`rounded-2xl border-2 p-3.5 space-y-2.5 ${
                  lv.formKind === 'urgent' && lv.status === 'pending'
                    ? 'bg-[#FFF7ED]/70 border-[#FB923C]'
                    : 'bg-white border-[#FCE7F3]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {lv.formKind === 'urgent' && (
                        <span className="px-2 py-0.5 rounded-lg bg-[#EA580C] text-white text-[10px] font-bold inline-flex items-center gap-0.5">
                          <Zap className="w-3 h-3" />
                          ลาด่วน 10 วิ
                        </span>
                      )}
                      <span className="font-display font-bold text-sm text-[#4A2511]">
                        {lv.caregiverNickname}
                      </span>
                      <span className="text-xs font-semibold text-[#9D174D]">
                        · {getLeaveTypeLabel(lv.leaveType)}
                      </span>
                      {lv.formKind === 'urgent' && (
                        <span className="text-xs text-[#7C4D33]">
                          ({getUrgentPeriodLabel(lv.urgentPeriod, lv.urgentFromTime)})
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[#5C321A] flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span>
                        วันที่:{' '}
                        <strong>
                          {lv.startDate === lv.endDate
                            ? formatThaiShortDate(lv.startDate)
                            : `${formatThaiShortDate(lv.startDate)} – ${formatThaiShortDate(lv.endDate)}`}
                        </strong>{' '}
                        {lv.leaveType === 'early_exit' || lv.quotaDays === 0
                          ? '(ไม่หักวันลา · บริษัทอนุญาต)'
                          : `(${lv.quotaDays} วัน)`}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#7C4D33]">
                        <Clock className="w-3 h-3" />
                        {lv.leaveType === 'early_exit'
                          ? `ส่งคำขอเวลา ${lv.urgentFromTime || '-'} น.`
                          : `แจ้งล่วงหน้า ${lv.noticeDays} วัน`}
                      </span>
                    </div>

                    {(shiftText || lv.affectsNightWatch) && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {shiftText && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-semibold">
                            กะที่กระทบ: {shiftText}
                          </span>
                        )}
                        {lv.affectsNightWatch && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#FFE4E6] border border-[#FDA4AF] text-[#BE123C] font-bold inline-flex items-center gap-1">
                            <Moon className="w-3 h-3" />
                            กระทบเวรไนท์วอช
                          </span>
                        )}
                      </div>
                    )}

                    {lv.reason && (
                      <p className="text-xs text-[#7C4D33]">เหตุผล: {lv.reason}</p>
                    )}
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-xl border text-[11px] font-display font-bold shrink-0 ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </div>

                {/* Admin Auto-Calculated Rule Checks (Moved here from caregiver form to keep caregiver view clean) */}
                {lv.status !== 'cancelled' && (
                  lv.leaveType === 'early_exit' ? (
                    <div className="rounded-xl px-3 py-1.5 bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] text-[11px] font-medium">
                      ✓ ลางานด่วน (10 วิ) · ไม่หักโควต้า 30 วัน/ปี — กด &ldquo;อนุญาต &amp; ออกงานอัตโนมัติ&rdquo; เพื่อลงเวลาออกงานทันที
                    </div>
                  ) : (
                  <div className="space-y-1.5 text-[11px] tabular-nums">
                    <div
                      className={`rounded-xl px-3 py-1.5 ${
                        lvQuota.totalUsed > ANNUAL_LEAVE_QUOTA_DAYS
                          ? 'bg-[#FFF1F2] border border-[#FB7185] text-[#9F1239] font-semibold'
                          : 'bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E]'
                      }`}
                    >
                      ✓ โควต้า {ANNUAL_LEAVE_QUOTA_DAYS} วัน/ปี: ใช้แล้ว {lvQuota.totalUsed} วัน · คงเหลือ{' '}
                      {lvQuota.remaining} วัน (ไม่ทบปีถัดไป)
                    </div>
                    <div
                      className={`rounded-xl px-3 py-1.5 ${
                        lvConsecutive.exceedsLimit
                          ? 'bg-[#FFF1F2] border border-[#FB7185] text-[#9F1239] font-semibold'
                          : 'bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E]'
                      }`}
                    >
                      {lvConsecutive.exceedsLimit
                        ? `❌ หยุดติดต่อกันเกิน ${MAX_CONSECUTIVE_LEAVE_DAYS_PER_MONTH} วัน (คำนวณได้ ${lvConsecutive.maxConsecutiveInMonth} วัน ไม่รวมวันหยุดปกติ)`
                        : `✓ หยุดติดต่อกันสูงสุดในเดือน: ${lvConsecutive.maxConsecutiveInMonth} / ${MAX_CONSECUTIVE_LEAVE_DAYS_PER_MONTH} วัน (ไม่รวมวันหยุดปกติ)`}
                    </div>
                    <div
                      className={`rounded-xl px-3 py-1.5 flex items-center gap-1.5 ${
                        shortNoticeWarning
                          ? 'bg-[#FFF7ED] border border-[#FDBA74] text-[#9A3412]'
                          : 'bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857]'
                      }`}
                    >
                      {shortNoticeWarning ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#EA580C]" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 shrink-0 text-[#059669]" />
                      )}
                      <span>
                        {lv.noticeDays >= RECOMMENDED_ADVANCE_NOTICE_DAYS
                          ? `✓ แจ้งล่วงหน้า ${lv.noticeDays} วัน (ผ่านเกณฑ์แจ้งล่วงหน้าก่อน ${RECOMMENDED_ADVANCE_NOTICE_DAYS} วัน · ใครเขียนลาก่อนมีเกณฑ์ได้รับสิทธิ์ก่อน)`
                          : lv.noticeDays >= 0
                          ? `แจ้งล่วงหน้า ${lv.noticeDays} วัน${
                              isLongLeave
                                ? ' (ลาหยุดยาวตั้งแต่ 3 วันขึ้นไป กรุณาแจ้งลาล่วงหน้าก่อน 15 วัน)'
                                : ' (ลาป่วย/ลากิจฉุกเฉิน แจ้งล่วงหน้า 8 ชั่วโมง)'
                            }`
                          : `บันทึกย้อนหลัง ${Math.abs(lv.noticeDays)} วัน`}
                      </span>
                    </div>
                  </div>
                  )
                )}

                {/* Admin Action Row: Assign Replacement + Approve / Cancel / Delete */}
                <div className="pt-2 border-t border-[#FCE7F3] flex flex-wrap items-center justify-between gap-2">
                  {/* Replacement Selector */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#7C4D33]">คนเข้าแทน:</span>
                    <select
                      value={draftRep}
                      onChange={(e) =>
                        setReplacementDrafts((prev) => ({ ...prev, [lv.id]: e.target.value }))
                      }
                      aria-label="เลือกผู้เข้าเวรแทน"
                      className="h-8 px-2.5 rounded-lg border border-[#F9A8D4] bg-white text-xs font-semibold text-[#4A2511]"
                    >
                      <option value="manager_assign">ขอหัวหน้าช่วยจัด</option>
                      {caregivers
                        .filter((c) => c.id !== lv.caregiverId)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.emoji} {c.nickname}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const repName =
                          draftRep === 'manager_assign'
                            ? 'ขอหัวหน้าช่วยจัด'
                            : caregivers.find((c) => c.id === draftRep)?.nickname || 'ขอหัวหน้าช่วยจัด';
                        onUpdateLeave(lv.id, {
                          replacementCaregiverId: draftRep,
                          replacementCaregiverName: repName,
                        });
                      }}
                      className="h-8 px-2.5 rounded-lg bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-[#9D174D] text-[11px] font-display font-bold cursor-pointer"
                    >
                      บันทึกคนแทน
                    </button>
                  </div>

                  {/* Approve / Cancel / Delete Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {lv.status !== 'approved' && lv.status !== 'admin_recorded' && (
                      <button
                        type="button"
                        onClick={() => {
                          const repName =
                            draftRep === 'manager_assign'
                              ? 'ขอหัวหน้าช่วยจัด'
                              : caregivers.find((c) => c.id === draftRep)?.nickname || 'ขอหัวหน้าช่วยจัด';
                          onUpdateLeave(lv.id, {
                            status: 'approved',
                            replacementCaregiverId: draftRep,
                            replacementCaregiverName: repName,
                          });
                        }}
                        className="h-8 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-display font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {lv.leaveType === 'early_exit'
                            ? 'อนุญาต & ออกงานอัตโนมัติ'
                            : 'รับทราบ / อนุมัติ'}
                        </span>
                      </button>
                    )}

                    {lv.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => onUpdateLeave(lv.id, { status: 'cancelled' })}
                        className="h-8 px-2.5 rounded-lg bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FCD34D] text-[#92400E] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>ยกเลิกลา</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        editingId === lv.id ? setEditingId(null) : startAdminEdit(lv)
                      }
                      title="แก้ไขวันลา"
                      aria-label="แก้ไขวันลา"
                      className="h-8 px-2.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>แก้ไข</span>
                    </button>

                    {confirmDeleteId === lv.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteLeave(lv.id);
                            setConfirmDeleteId(null);
                          }}
                          className="h-8 px-2.5 rounded-lg bg-[#E11D48] text-white text-xs font-bold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 inline" /> ลบ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 px-2 rounded-lg bg-[#F1F5F9] text-[#475569] text-xs cursor-pointer"
                        >
                          ไม่ลบ
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(lv.id)}
                        title="ลบคำขอลา"
                        aria-label="ลบคำขอลา"
                        className="h-8 px-2.5 rounded-lg bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FECDD3] text-[#BE123C] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบ</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Admin Edit Form */}
                {editingId === lv.id && (
                  <div className="pt-2.5 border-t border-[#BFDBFE] bg-[#EFF6FF]/60 -mx-3.5 -mb-3.5 px-3.5 py-3 rounded-b-2xl space-y-2.5">
                    <div className="text-[11px] font-display font-bold text-[#1E3A8A]">
                      แก้ไขรายละเอียดวันลาของ {lv.caregiverNickname}
                    </div>
                    <div className="grid grid-cols-1 @tablet:grid-cols-3 gap-2">
                      <input
                        type="date"
                        value={editStart}
                        onChange={(e) => {
                          setEditStart(e.target.value);
                          if (e.target.value > editEnd) setEditEnd(e.target.value);
                        }}
                        aria-label="วันเริ่มต้นลา"
                        className="h-9 px-2.5 rounded-xl border border-[#93C5FD] bg-white font-mono text-xs text-[#4A2511]"
                      />
                      <input
                        type="date"
                        value={editEnd}
                        min={editStart}
                        onChange={(e) => setEditEnd(e.target.value)}
                        aria-label="วันสิ้นสุดลา"
                        className="h-9 px-2.5 rounded-xl border border-[#93C5FD] bg-white font-mono text-xs text-[#4A2511]"
                      />
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value as CaregiverLeaveType)}
                        aria-label="ประเภทการลา"
                        className="h-9 px-2.5 rounded-xl border border-[#93C5FD] bg-white text-xs font-semibold text-[#4A2511]"
                      >
                        {ADVANCE_LEAVE_TYPE_OPTIONS.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.emoji} {o.label}
                          </option>
                        ))}
                        <option value="sudden">⚡ ลากะทันหัน</option>
                        <option value="sick">🤒 ลาป่วย (ด่วน)</option>
                        <option value="swap_shift">🔄 แลกกะ</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        maxLength={200}
                        value={editReason}
                        onChange={(e) => setEditReason(e.target.value)}
                        placeholder="เหตุผล / หมายเหตุ"
                        className="flex-1 min-w-[180px] h-9 px-3 rounded-xl border border-[#93C5FD] bg-white text-xs text-[#4A2511]"
                      />
                      <button
                        type="button"
                        onClick={() => saveAdminEdit(lv)}
                        className="h-9 px-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-display font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>บันทึกแก้ไข</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="h-9 px-2.5 rounded-xl bg-white border border-[#CBD5E1] text-[#475569] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>ยกเลิก</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Monthly Leave Statistics & 30-Day Annual Quota Table */}
      <div className="rounded-2xl bg-[#FFFBEB]/60 border border-[#FDE68A] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-display font-bold text-sm text-[#4A2511] flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-[#B45309]" />
            <span>สรุปสถิติวันลาประจำเดือน &amp; โควต้า 30 วัน/ปี</span>
          </div>
          <input
            type="month"
            value={statsMonth}
            onChange={(e) => {
              if (e.target.value) setStatsMonth(e.target.value);
            }}
            aria-label="เลือกเดือนสรุปสถิติวันลา"
            className="h-9 px-3 rounded-xl border border-[#FCD34D] bg-white font-mono text-xs font-semibold text-[#4A2511]"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#FDE68A] bg-white">
          <table className="w-full text-left border-collapse min-w-[540px] text-xs">
            <thead>
              <tr className="bg-[#FFFBEB] border-b border-[#FDE68A] text-[#4A2511] font-display">
                <th className="py-2 px-3 font-bold">พี่เลี้ยง</th>
                <th className="py-2 px-2.5 font-bold">หยุดประจำสัปดาห์</th>
                <th className="py-2 px-2.5 font-bold text-center">วันลาเดือนนี้</th>
                <th className="py-2 px-2.5 font-bold text-center">ลาด่วนเดือนนี้</th>
                <th className="py-2 px-2.5 font-bold text-center">ใช้ไปทั้งปี</th>
                <th className="py-2 px-3 font-bold text-right">โควต้าคงเหลือ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FEF3C7] tabular-nums">
              {monthlyStats.map((row) => (
                <tr key={row.caregiver.id}>
                  <td className="py-2 px-3 font-display font-bold text-[#4A2511] whitespace-nowrap">
                    {row.caregiver.emoji} {row.caregiver.nickname}
                  </td>
                  <td className="py-2 px-2.5 text-[#7C4D33]">{row.weeklyOffLabel}</td>
                  <td className="py-2 px-2.5 text-center font-semibold text-[#4A2511]">
                    {row.monthLeaveDays} วัน
                  </td>
                  <td className="py-2 px-2.5 text-center text-[#C2410C] font-semibold">
                    {row.monthUrgentCount} ครั้ง
                  </td>
                  <td className="py-2 px-2.5 text-center text-[#9D174D] font-semibold">
                    {row.annualUsed} / {ANNUAL_LEAVE_QUOTA_DAYS} วัน
                  </td>
                  <td className="py-2 px-3 text-right font-bold text-[#0F766E]">
                    เหลือ {row.annualRemaining} วัน
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
