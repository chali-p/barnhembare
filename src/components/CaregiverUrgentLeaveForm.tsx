import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Moon,
  Send,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverUrgentLeaveType,
  CaregiverUrgentPeriod,
} from '../types/routine';
import {
  addDaysToDateKey,
  calculateNoticeDays,
  evaluateUrgentLeaveImpact,
  formatThaiShortDate,
  getLeaveTypeLabel,
  getUrgentPeriodLabel,
  URGENT_FROM_TIME_SHORTCUTS,
  URGENT_LEAVE_TYPE_OPTIONS,
  URGENT_PERIOD_OPTIONS,
  URGENT_REASON_SHORTCUTS,
} from '../utils/caregiverLeaveEngine';
import { EffectiveClock } from '../utils/scheduleEngine';

interface CaregiverUrgentLeaveFormProps {
  caregivers: Caregiver[];
  clock: EffectiveClock;
  settings: AppSettings;
  lockedCaregiverId?: string;
  /** If submitted directly by Admin/Manager, records immediately with blue admin_recorded status */
  isAdminDirect?: boolean;
  onSubmitLeave: (leave: CaregiverLeaveRequest) => void;
}

export const CaregiverUrgentLeaveForm: React.FC<CaregiverUrgentLeaveFormProps> = ({
  caregivers,
  clock,
  settings,
  lockedCaregiverId,
  isAdminDirect = false,
  onSubmitLeave,
}) => {
  const [caregiverId, setCaregiverId] = useState<string>(lockedCaregiverId ?? caregivers[0]?.id ?? '');
  const [dateKey, setDateKey] = useState<string>(clock.dateKey);
  const [leaveType, setLeaveType] = useState<CaregiverUrgentLeaveType>('sudden');
  const [period, setPeriod] = useState<CaregiverUrgentPeriod>('full_day');
  const [fromTime, setFromTime] = useState<string>('13:00');
  const [replacementId, setReplacementId] = useState<string>('manager_assign');
  const [reason, setReason] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const todayKey = clock.dateKey;
  const tomorrowKey = useMemo(() => addDaysToDateKey(clock.dateKey, 1), [clock.dateKey]);

  const effectiveCaregiverId = lockedCaregiverId ?? caregiverId;
  const selectedCaregiver = useMemo(
    () => caregivers.find((c) => c.id === effectiveCaregiverId) ?? caregivers[0] ?? null,
    [caregivers, effectiveCaregiverId]
  );

  const impact = useMemo(
    () =>
      selectedCaregiver
        ? evaluateUrgentLeaveImpact(selectedCaregiver.id, dateKey, caregivers, settings)
        : null,
    [selectedCaregiver, dateKey, caregivers, settings]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCaregiver || !impact) return;

    const replacementName =
      replacementId === 'manager_assign'
        ? 'ขอหัวหน้าช่วยจัด'
        : caregivers.find((c) => c.id === replacementId)?.nickname || 'ขอหัวหน้าช่วยจัด';

    const quotaDays =
      leaveType === 'swap_shift' ? 0 : period === 'half_morning' ? 0.5 : 1;

    const nowIso = new Date().toISOString();
    const leave: CaregiverLeaveRequest = {
      id: `lv-urg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      formKind: 'urgent',
      caregiverId: selectedCaregiver.id,
      caregiverNickname: selectedCaregiver.nickname,
      leaveType,
      dates: [dateKey],
      startDate: dateKey,
      endDate: dateKey,
      quotaDays,
      year: Number(dateKey.slice(0, 4)) || clock.dateObj.getFullYear(),
      noticeDays: calculateNoticeDays(todayKey, dateKey),
      status: isAdminDirect ? 'admin_recorded' : 'pending',
      reason: reason.trim() || undefined,
      urgentPeriod: period,
      urgentFromTime: period === 'from_time' ? fromTime : undefined,
      replacementCaregiverId: replacementId,
      replacementCaregiverName: replacementName,
      affectedShiftCode: impact.affectedShiftCode,
      affectsNightWatch: impact.affectsNightWatch,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    onSubmitLeave(leave);
    setSuccessMsg(
      isAdminDirect
        ? `บันทึกวันลาด่วนของ ${selectedCaregiver.nickname} (${formatThaiShortDate(
            dateKey
          )}) เรียบร้อยแล้ว (สีน้ำเงิน: แอดมินบันทึกโดยตรง)`
        : `ส่งแจ้งลาด่วนของ ${selectedCaregiver.nickname} (${getLeaveTypeLabel(
            leaveType
          )} · ${getUrgentPeriodLabel(period, fromTime)}) ให้หัวหน้าเรียบร้อยแล้ว!`
    );
    setReason('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#FFF7ED] via-[#FFF1F2] to-[#FFFBEB] border-2 border-[#FDBA74] px-4 py-3 flex items-start gap-2.5">
        <Zap className="w-5 h-5 text-[#EA580C] shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <h3 className="font-display font-bold text-sm @tablet:text-base text-[#7C2D12]">
            ฟอร์มแจ้งลางานด่วน / ลากะทันหัน (10 วินาที)
          </h3>
          <p className="text-xs text-[#9A3412] leading-relaxed">
            สำหรับแจ้งหน้างานเร่งด่วน ระบบคำนวณผลกระทบต่อ <strong>กะหลัก</strong> และ{' '}
            <strong>เวรไนท์วอช</strong> ทันที และส่งคิวให้หัวหน้ากดรับทราบ/จัดคนเข้าแทนได้เลย
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#34D399] px-4 py-3 flex items-center gap-2 text-xs @tablet:text-sm font-semibold text-[#065F46]">
          <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 1. Caregiver Identity (Locked to logged-in employee unless Admin) */}
      <div className="space-y-2">
        <label className="block font-display font-bold text-xs @tablet:text-sm text-[#4A2511]">
          {lockedCaregiverId ? '1. ผู้แจ้งลางานด่วน' : '1. เลือกชื่อพี่เลี้ยงที่ขอลา'}
        </label>
        {lockedCaregiverId && selectedCaregiver ? (
          <div className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#FFF7ED] border-2 border-[#EA580C] text-[#7C2D12] font-display font-bold text-sm flex items-center gap-2.5">
            <span className="text-lg">{selectedCaregiver.emoji}</span>
            <span>
              {selectedCaregiver.nickname} ({selectedCaregiver.englishName})
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-2 @tablet:grid-cols-4 gap-2">
            {caregivers.map((cg) => {
              const active = cg.id === selectedCaregiver?.id;
              return (
                <button
                  key={cg.id}
                  type="button"
                  onClick={() => {
                    setCaregiverId(cg.id);
                    if (replacementId === cg.id) setReplacementId('manager_assign');
                    setSuccessMsg(null);
                  }}
                  className={`min-h-[48px] px-3 py-2 rounded-2xl border-2 font-display font-bold text-xs @tablet:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EA580C] border-[#C2410C] text-white shadow-xs'
                      : 'bg-white border-[#FDE68A] text-[#4A2511] hover:bg-[#FFFBEB]'
                  }`}
                >
                  <span className="text-base">{cg.emoji}</span>
                  <span>{cg.nickname}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Pick Date (Today / Tomorrow / Custom) */}
      <div className="space-y-2">
        <label className="block font-display font-bold text-xs @tablet:text-sm text-[#4A2511]">
          2. เลือกวันที่ลา
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDateKey(todayKey)}
            className={`min-h-[40px] px-4 rounded-xl border-2 text-xs font-display font-bold cursor-pointer ${
              dateKey === todayKey
                ? 'bg-[#4A2511] border-[#4A2511] text-white'
                : 'bg-white border-[#FDE68A] text-[#4A2511] hover:bg-[#FFFBEB]'
            }`}
          >
            วันนี้ ({formatThaiShortDate(todayKey)})
          </button>
          <button
            type="button"
            onClick={() => setDateKey(tomorrowKey)}
            className={`min-h-[40px] px-4 rounded-xl border-2 text-xs font-display font-bold cursor-pointer ${
              dateKey === tomorrowKey
                ? 'bg-[#4A2511] border-[#4A2511] text-white'
                : 'bg-white border-[#FDE68A] text-[#4A2511] hover:bg-[#FFFBEB]'
            }`}
          >
            พรุ่งนี้ ({formatThaiShortDate(tomorrowKey)})
          </button>
          <input
            type="date"
            value={dateKey}
            onChange={(e) => {
              if (e.target.value) setDateKey(e.target.value);
            }}
            aria-label="เลือกวันที่ลาด่วน"
            className="h-10 px-3 rounded-xl border-2 border-[#FDE68A] bg-white font-mono text-xs font-semibold text-[#4A2511] focus:outline-none focus:border-[#EA580C]"
          />
        </div>
      </div>

      {/* Auto-Computed Impact Preview (Shift + Night Watch) */}
      {impact && selectedCaregiver && (
        <div
          className={`rounded-2xl border-2 p-3.5 space-y-1.5 ${
            impact.affectsNightWatch
              ? 'bg-[#FFF1F2] border-[#FB7185]'
              : 'bg-[#FFFBEB] border-[#FCD34D]'
          }`}
        >
          <div className="font-display font-bold text-xs @tablet:text-sm text-[#4A2511] flex items-center gap-1.5">
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                impact.affectsNightWatch ? 'text-[#E11D48]' : 'text-[#D97706]'
              }`}
            />
            <span>
              ผลกระทบอัตโนมัติ ({impact.thaiDayName} {formatThaiShortDate(dateKey)})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-xl bg-white border border-[#FDE68A] text-[#4A2511] font-semibold">
              กะหลักของ {selectedCaregiver.nickname}:{' '}
              <strong className="text-[#B45309]">{impact.affectedShiftLabel}</strong>
            </span>
            {impact.affectsNightWatch ? (
              <span className="px-2.5 py-1 rounded-xl bg-[#E11D48] text-white font-bold inline-flex items-center gap-1">
                <Moon className="w-3.5 h-3.5" />
                <span>กระทบเวรไนท์วอชคืนนี้ด้วย!</span>
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-xl bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] font-semibold">
                ไม่กระทบเวรไนท์วอช
              </span>
            )}
          </div>
        </div>
      )}

      {/* 3. Urgent Leave Type */}
      <div className="space-y-2">
        <label className="block font-display font-bold text-xs @tablet:text-sm text-[#4A2511]">
          3. ประเภทการลา
        </label>
        <div className="grid grid-cols-2 @tablet:grid-cols-4 gap-2">
          {URGENT_LEAVE_TYPE_OPTIONS.map((opt) => {
            const active = leaveType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLeaveType(opt.id)}
                className={`min-h-[42px] px-3 py-2 rounded-2xl border-2 text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#FDF2F8] border-[#DB2777] text-[#9D174D]'
                    : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:border-[#F9A8D4]'
                }`}
              >
                <span>{opt.emoji}</span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Period + Quick Time Buttons (11:00 / 13:00 / 15:00 / 17:00) */}
      <div className="space-y-2">
        <label className="block font-display font-bold text-xs @tablet:text-sm text-[#4A2511]">
          4. ช่วงเวลาที่ลา
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {URGENT_PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`min-h-[40px] px-3.5 rounded-xl border-2 text-xs font-display font-bold cursor-pointer ${
                  active
                    ? 'bg-[#4A2511] border-[#4A2511] text-white'
                    : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:bg-[#FDF2F8]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {period === 'from_time' && (
          <div className="pt-1 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#7C4D33] inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>ตั้งแต่เวลา:</span>
            </span>
            {URGENT_FROM_TIME_SHORTCUTS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFromTime(t)}
                className={`min-h-[34px] px-3 rounded-xl border text-xs font-mono font-bold cursor-pointer ${
                  fromTime === t
                    ? 'bg-[#EA580C] border-[#C2410C] text-white'
                    : 'bg-[#FFFBEB] border-[#FDE68A] text-[#4A2511]'
                }`}
              >
                {t} น.
              </button>
            ))}
            <input
              type="time"
              value={fromTime}
              onChange={(e) => {
                if (e.target.value) setFromTime(e.target.value);
              }}
              aria-label="ระบุเวลาเริ่มลา"
              className="h-9 px-2.5 rounded-xl border border-[#FDE68A] bg-white font-mono text-xs font-bold text-[#4A2511]"
            />
          </div>
        )}
      </div>

      {/* 5. Replacement Caregiver Picker */}
      <div className="space-y-2">
        <label className="block font-display font-bold text-xs @tablet:text-sm text-[#4A2511]">
          5. ผู้เข้าเวรแทน
        </label>
        <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setReplacementId('manager_assign')}
            className={`min-h-[44px] px-3.5 py-2 rounded-2xl border-2 text-left text-xs font-display font-bold flex items-center gap-2 cursor-pointer ${
              replacementId === 'manager_assign'
                ? 'bg-[#FFF7ED] border-[#EA580C] text-[#9A3412]'
                : 'bg-white border-[#FCE7F3] text-[#4A2511]'
            }`}
          >
            <UserCheck className="w-4 h-4 shrink-0 text-[#EA580C]" />
            <span>ขอหัวหน้าช่วยจัดคนเข้าแทน</span>
          </button>

          {impact?.coworkerOptions.map((opt) => {
            const active = replacementId === opt.caregiver.id;
            return (
              <button
                key={opt.caregiver.id}
                type="button"
                onClick={() => setReplacementId(opt.caregiver.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-2xl border-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46] font-bold'
                    : 'bg-white border-[#FCE7F3] text-[#4A2511]'
                }`}
              >
                <span className="font-display font-bold">
                  {opt.caregiver.emoji} {opt.caregiver.nickname}
                </span>
                <span
                  className={`text-[11px] truncate ${
                    opt.isOffThatDay ? 'text-[#059669] font-semibold' : 'text-[#7C4D33]'
                  }`}
                >
                  {opt.shiftLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Short Reason + Quick Chips */}
      <div className="space-y-2">
        <label
          htmlFor="urgent-leave-reason"
          className="block font-display font-bold text-xs @tablet:text-sm text-[#4A2511]"
        >
          6. เหตุผลสั้นๆ
        </label>
        <div className="flex flex-wrap gap-1.5">
          {URGENT_REASON_SHORTCUTS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setReason(chip)}
              className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                reason === chip
                  ? 'bg-[#DB2777] border-[#BE185D] text-white'
                  : 'bg-[#FDF2F8] border-[#FBCFE8] text-[#9D174D] hover:bg-[#FCE7F3]'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
        <input
          id="urgent-leave-reason"
          type="text"
          maxLength={200}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="พิมพ์เหตุผลสั้นๆ เพิ่มเติม (ไม่บังคับ)..."
          className="w-full h-11 px-3.5 rounded-2xl border-2 border-[#FCE7F3] bg-white text-xs @tablet:text-sm text-[#4A2511] focus:outline-none focus:border-[#EA580C]"
        />
      </div>

      {/* Submit */}
      <button
        type="submit"
        className={`w-full min-h-[48px] px-5 py-3 rounded-2xl text-white font-display font-bold text-sm @tablet:text-base inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors ${
          isAdminDirect
            ? 'bg-[#2563EB] hover:bg-[#1D4ED8]'
            : 'bg-[#EA580C] hover:bg-[#C2410C]'
        }`}
      >
        <Send className="w-4 h-4" />
        <span>
          {isAdminDirect
            ? 'แอดมินบันทึกลาด่วนโดยตรง (สีน้ำเงิน)'
            : 'ส่งแจ้งลางานด่วนให้หัวหน้าทันที'}
        </span>
      </button>
    </form>
  );
};
