import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  Check,
  CheckCircle2,
  Info,
  KeyRound,
  LogOut,
  MousePointerClick,
  Pencil,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  Caregiver,
  CaregiverAdvanceLeaveType,
  CaregiverLeaveRequest,
  CaregiverLeaveUpdatePatch,
} from '../types/routine';
import {
  ADVANCE_LEAVE_TYPE_OPTIONS,
  ANNUAL_LEAVE_QUOTA_DAYS,
  calculateNoticeDays,
  checkMaxConsecutiveLeaveInMonth,
  formatThaiShortDate,
  getCaregiverAnnualQuotaSummary,
  getCaregiverWeeklyOffInfo,
  getDateRangeKeys,
  getLeaveStatusMeta,
  getLeaveTypeLabel,
  isWeeklyOffDate,
  MAX_CONSECUTIVE_LEAVE_DAYS_PER_MONTH,
} from '../utils/caregiverLeaveEngine';
import { EffectiveClock } from '../utils/scheduleEngine';
import { BearCaregiverCalendar } from './BearCaregiverCalendar';
import { PinPad } from './PinPad';

interface CaregiverAdvanceLeaveFormProps {
  caregivers: Caregiver[];
  caregiverLeaves: CaregiverLeaveRequest[];
  clock: EffectiveClock;
  onSubmitLeave: (leave: CaregiverLeaveRequest) => void;
  onUpdateLeave: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
  onDeleteLeave: (leaveId: string) => void;
}

export const CaregiverAdvanceLeaveForm: React.FC<CaregiverAdvanceLeaveFormProps> = ({
  caregivers,
  caregiverLeaves,
  clock,
  onSubmitLeave,
  onUpdateLeave,
  onDeleteLeave,
}) => {
  // Step 1: 4-digit PIN authentication
  const [verifiedCaregiverId, setVerifiedCaregiverId] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinShakeKey, setPinShakeKey] = useState(0);

  // Step 2: Calendar selection & form fields
  const [pickMode, setPickMode] = useState<'single' | 'range'>('single');
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [rangeAnchor, setRangeAnchor] = useState<string | null>(null);
  const [skippedOffCount, setSkippedOffCount] = useState(0);
  const [leaveType, setLeaveType] = useState<CaregiverAdvanceLeaveType>('quota_30');
  const [reason, setReason] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [editingLeaveId, setEditingLeaveId] = useState<string | null>(null);
  const [confirmDeleteLeaveId, setConfirmDeleteLeaveId] = useState<string | null>(null);

  const verifiedCaregiver = useMemo(
    () => caregivers.find((c) => c.id === verifiedCaregiverId) ?? null,
    [caregivers, verifiedCaregiverId]
  );

  const activeYear = useMemo(() => {
    if (selectedDates.length > 0) {
      return Number(selectedDates[0].slice(0, 4)) || clock.dateObj.getFullYear();
    }
    return clock.dateObj.getFullYear();
  }, [selectedDates, clock.dateObj]);

  const weeklyOffInfo = useMemo(
    () => (verifiedCaregiver ? getCaregiverWeeklyOffInfo(verifiedCaregiver.id) : null),
    [verifiedCaregiver]
  );

  const quotaSummary = useMemo(
    () =>
      verifiedCaregiver
        ? getCaregiverAnnualQuotaSummary(
            verifiedCaregiver.id,
            activeYear,
            caregiverLeaves,
            editingLeaveId ?? undefined
          )
        : null,
    [verifiedCaregiver, activeYear, caregiverLeaves, editingLeaveId]
  );

  const sortedSelectedDates = useMemo(
    () => Array.from(new Set(selectedDates)).sort(),
    [selectedDates]
  );

  const consecutiveCheck = useMemo(
    () =>
      verifiedCaregiver && sortedSelectedDates.length > 0
        ? checkMaxConsecutiveLeaveInMonth(
            verifiedCaregiver.id,
            sortedSelectedDates,
            caregiverLeaves,
            editingLeaveId ?? undefined
          )
        : { maxConsecutiveInMonth: 0, exceedsLimit: false, violatingYearMonth: null },
    [verifiedCaregiver, sortedSelectedDates, caregiverLeaves, editingLeaveId]
  );

  const noticeDays = useMemo(() => {
    if (sortedSelectedDates.length === 0) return 0;
    return calculateNoticeDays(clock.dateKey, sortedSelectedDates[0]);
  }, [clock.dateKey, sortedSelectedDates]);

  const quotaDaysRequested = sortedSelectedDates.length;
  const exceedsAnnualQuota = Boolean(
    quotaSummary && quotaDaysRequested > quotaSummary.remaining
  );

  const myLeaves = useMemo(
    () =>
      verifiedCaregiver
        ? caregiverLeaves.filter((l) => l.caregiverId === verifiedCaregiver.id)
        : [],
    [verifiedCaregiver, caregiverLeaves]
  );

  const handlePinChange = (nextVal: string) => {
    setPinInput(nextVal);
    if (pinError) setPinError('');
    if (nextVal.length === 4) {
      const matched = caregivers.find((c) => c.pin === nextVal);
      if (matched) {
        setVerifiedCaregiverId(matched.id);
        setPinInput('');
        setPinError('');
        setSubmittedNotice(null);
      } else {
        setPinError('ไม่พบรหัส PIN พี่เลี้ยงนี้ กรุณาลองใหม่อีกครั้งนะคะ');
        setPinShakeKey((k) => k + 1);
        setPinInput('');
      }
    }
  };

  const handleTapLeaveDate = (dateKey: string) => {
    if (!verifiedCaregiver) return;
    if (isWeeklyOffDate(verifiedCaregiver.id, dateKey)) return;
    setSubmittedNotice(null);

    if (pickMode === 'single') {
      setRangeAnchor(null);
      setSkippedOffCount(0);
      setSelectedDates((prev) => {
        if (prev.includes(dateKey)) {
          return prev.filter((d) => d !== dateKey);
        }
        return [...prev, dateKey].sort();
      });
      return;
    }

    // Range selection mode: 1st tap = start, 2nd tap = end (auto-excludes weekly off days!)
    if (!rangeAnchor) {
      setRangeAnchor(dateKey);
      setSelectedDates([dateKey]);
      setSkippedOffCount(0);
    } else {
      const allRange = getDateRangeKeys(rangeAnchor, dateKey, 31);
      const workingDates = allRange.filter((d) => !isWeeklyOffDate(verifiedCaregiver.id, d));
      setSkippedOffCount(allRange.length - workingDates.length);
      setSelectedDates(workingDates);
      setRangeAnchor(null);
    }
  };

  const startEditingLeave = (lv: CaregiverLeaveRequest) => {
    setEditingLeaveId(lv.id);
    setConfirmDeleteLeaveId(null);
    setSelectedDates([...lv.dates]);
    setRangeAnchor(null);
    setSkippedOffCount(0);
    const validAdvanceTypes: CaregiverAdvanceLeaveType[] = [
      'quota_30',
      'personal',
      'sick_cert',
      'sick_no_cert',
    ];
    setLeaveType(
      validAdvanceTypes.includes(lv.leaveType as CaregiverAdvanceLeaveType)
        ? (lv.leaveType as CaregiverAdvanceLeaveType)
        : 'quota_30'
    );
    setReason(lv.reason ?? '');
    setSubmittedNotice(null);
  };

  const cancelEditingLeave = () => {
    setEditingLeaveId(null);
    setSelectedDates([]);
    setRangeAnchor(null);
    setSkippedOffCount(0);
    setLeaveType('quota_30');
    setReason('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedCaregiver || sortedSelectedDates.length === 0) return;
    if (exceedsAnnualQuota || consecutiveCheck.exceedsLimit) return;

    const nowIso = new Date().toISOString();
    if (editingLeaveId) {
      onUpdateLeave(editingLeaveId, {
        leaveType,
        dates: sortedSelectedDates,
        startDate: sortedSelectedDates[0],
        endDate: sortedSelectedDates[sortedSelectedDates.length - 1],
        quotaDays: sortedSelectedDates.length,
        year: activeYear,
        noticeDays,
        reason: reason.trim(),
        updatedAtIso: nowIso,
      });
      setSubmittedNotice(
        `บันทึกการแก้ไขใบลา ${sortedSelectedDates.length} วัน (${getLeaveTypeLabel(
          leaveType
        )}) เรียบร้อยแล้ว!`
      );
      setEditingLeaveId(null);
      setSelectedDates([]);
      setRangeAnchor(null);
      setSkippedOffCount(0);
      setReason('');
      return;
    }

    const newLeave: CaregiverLeaveRequest = {
      id: `lv-adv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      formKind: 'advance',
      caregiverId: verifiedCaregiver.id,
      caregiverNickname: verifiedCaregiver.nickname,
      leaveType,
      dates: sortedSelectedDates,
      startDate: sortedSelectedDates[0],
      endDate: sortedSelectedDates[sortedSelectedDates.length - 1],
      quotaDays: sortedSelectedDates.length,
      year: activeYear,
      noticeDays,
      status: 'pending',
      reason: reason.trim() || undefined,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };

    onSubmitLeave(newLeave);
    setSubmittedNotice(
      `ส่งคำขอแจ้งลาล่วงหน้า ${sortedSelectedDates.length} วัน (${getLeaveTypeLabel(
        leaveType
      )}) เรียบร้อยแล้ว! สถานะบนปฏิทิน: สีส้ม (รออนุมัติ)`
    );
    setSelectedDates([]);
    setRangeAnchor(null);
    setSkippedOffCount(0);
    setReason('');
  };

  // STEP 1: PIN Gate
  if (!verifiedCaregiver || !quotaSummary) {
    return (
      <div className="max-w-md mx-auto rounded-3xl bg-[#FFFBEB]/80 border-2 border-[#FDE68A] p-5 @tablet:p-6 space-y-4 text-center">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FDF2F8] border border-[#FBCFE8] flex items-center justify-center">
          <KeyRound className="w-6 h-6 text-[#DB2777]" />
        </div>
        <div className="space-y-1">
          <h3 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511]">
            ฟอร์มแจ้งลาล่วงหน้า (โควต้า 30 วัน/ปี)
          </h3>
          <p className="text-xs text-[#7C4D33] leading-relaxed">
            ใส่รหัส PIN 4 หลักของพี่เลี้ยงเพื่อยืนยันตัวตน ระบบจะแสดง{' '}
            <strong>วันหยุดประจำสัปดาห์</strong> และ <strong>โควต้าคงเหลือ 30 วัน/ปี</strong> ทันทีค่ะ
          </p>
        </div>

        <PinPad
          value={pinInput}
          onChange={handlePinChange}
          errorMessage={pinError}
          shakeKey={pinShakeKey}
        />

        <div className="pt-2 border-t border-[#FDE68A] text-[11px] text-[#7C4D33] text-left space-y-1 leading-relaxed">
          <p className="font-bold text-[#4A2511]">
            การลาทั้ง 4 ประเภท รวมอยู่ในโควต้า 30 วัน/ปี (ไม่ทบไปปีถัดไป)
          </p>
          <p>• ลาป่วย / ลากิจฉุกเฉิน แจ้งล่วงหน้า 8 ชั่วโมง</p>
          <p>• ลาหยุดยาวตั้งแต่ 3 วันขึ้นไป กรุณาแจ้งลาล่วงหน้าก่อน 15 วัน (ใครเขียนลาก่อนมีเกณฑ์ได้รับสิทธิ์ก่อน)</p>
          <p>• สำหรับกรณีที่หยุดยาว ไม่สามารถหยุดติดต่อกันเกิน 14 วัน (ไม่รวมวันหยุดปกติ)</p>
        </div>
      </div>
    );
  }

  // STEP 2: Authenticated Advance Leave Form
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Verified Caregiver Identity + Weekly Off + 30-Day Quota Card */}
      <div className="rounded-3xl bg-gradient-to-r from-[#FDF2F8] via-[#FFFBEB] to-[#F0FDFA] border-2 border-[#F9A8D4] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white border-2 border-[#FBCFE8] flex items-center justify-center text-2xl shrink-0">
              {verifiedCaregiver.emoji}
            </div>
            <div>
              <div className="font-display font-bold text-base text-[#4A2511]">
                {verifiedCaregiver.nickname}{' '}
                <span className="text-xs font-normal text-[#7C4D33]">
                  ({verifiedCaregiver.englishName})
                </span>
              </div>
              <div className="text-xs text-[#9D174D] font-semibold">
                วันหยุดประจำสัปดาห์: {weeklyOffInfo ? weeklyOffInfo.thaiDay : 'ไม่มี'} (ล็อกอัตโนมัติ · ไม่หักโควต้า)
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setVerifiedCaregiverId(null);
              setSelectedDates([]);
              setRangeAnchor(null);
              setSubmittedNotice(null);
            }}
            className="min-h-[36px] px-3 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#F9A8D4] text-xs font-display font-semibold text-[#7C4D33] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>เปลี่ยนคน</span>
          </button>
        </div>

        {/* 30-Day Quota Stats Row */}
        <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
          <div className="rounded-2xl bg-white/90 border border-[#FBCFE8] p-2.5">
            <div className="text-[11px] text-[#7C4D33]">คงเหลือปี {activeYear + 543}</div>
            <div className="font-display font-bold text-lg @tablet:text-xl text-[#0F766E]">
              {quotaSummary.remaining} / {ANNUAL_LEAVE_QUOTA_DAYS}
              <span className="text-xs font-medium ml-0.5">วัน</span>
            </div>
          </div>
          <div className="rounded-2xl bg-white/90 border border-[#BBF7D0] p-2.5">
            <div className="text-[11px] text-[#7C4D33]">อนุมัติ/บันทึกแล้ว</div>
            <div className="font-display font-bold text-lg @tablet:text-xl text-[#047857]">
              {quotaSummary.usedApproved}
              <span className="text-xs font-medium ml-0.5">วัน</span>
            </div>
          </div>
          <div className="rounded-2xl bg-white/90 border border-[#FED7AA] p-2.5">
            <div className="text-[11px] text-[#7C4D33]">รออนุมัติ</div>
            <div className="font-display font-bold text-lg @tablet:text-xl text-[#C2410C]">
              {quotaSummary.usedPending}
              <span className="text-xs font-medium ml-0.5">วัน</span>
            </div>
          </div>
        </div>
      </div>

      {/* Policy Rules Banner (Always visible at top of form) */}
      <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FCD34D] px-4 py-3 text-xs text-[#5C321A] space-y-1 leading-relaxed">
        <div className="font-display font-bold text-[#92400E] flex items-center gap-1.5">
          <Info className="w-4 h-4 text-[#D97706] shrink-0" />
          <span>การลาทั้ง 4 ประเภท รวมอยู่ในโควต้า 30 วัน/ปี (ไม่ทบไปปีถัดไป)</span>
        </div>
        <ul className="space-y-0.5 pl-5 list-disc text-[11px] @tablet:text-xs text-[#7C4D33]">
          <li>
            <strong className="text-[#4A2511]">ลาป่วย / ลากิจฉุกเฉิน:</strong> แจ้งล่วงหน้า <strong>8 ชั่วโมง</strong>
          </li>
          <li>
            <strong className="text-[#4A2511]">ลาหยุดยาวตั้งแต่ 3 วันขึ้นไป:</strong> กรุณาแจ้งลาล่วงหน้าก่อน <strong>15 วัน</strong> (ใครเขียนลาก่อนมีเกณฑ์ได้รับสิทธิ์ก่อน)
          </li>
          <li>
            <strong className="text-[#4A2511]">กรณีหยุดยาว:</strong> ไม่สามารถหยุดติดต่อกันเกิน <strong>14 วัน</strong> (ไม่รวมวันหยุดปกติประจำสัปดาห์)
          </li>
        </ul>
      </div>

      {/* Editing Mode Indicator */}
      {editingLeaveId && (
        <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#60A5FA] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1E3A8A]">
          <div className="flex items-center gap-2 font-display font-bold">
            <Pencil className="w-4 h-4 text-[#2563EB] shrink-0" />
            <span>กำลังแก้ไขคำขอลา — ปรับวันลา ประเภท หรือเหตุผล แล้วกด &ldquo;บันทึกการแก้ไข&rdquo; ด้านล่าง</span>
          </div>
          <button
            type="button"
            onClick={cancelEditingLeave}
            className="min-h-[32px] px-3 rounded-xl bg-white hover:bg-[#DBEAFE] border border-[#93C5FD] text-[#1D4ED8] font-display font-bold text-xs cursor-pointer"
          >
            ยกเลิกการแก้ไข
          </button>
        </div>
      )}

      {submittedNotice && (
        <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#34D399] px-4 py-3 flex items-center gap-2.5 text-xs @tablet:text-sm font-semibold text-[#065F46]">
          <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
          <span>{submittedNotice}</span>
        </div>
      )}

      {/* Selection Mode Toggle (ทีละวัน vs ช่วงวัน) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A]">
          <button
            type="button"
            onClick={() => {
              setPickMode('single');
              setRangeAnchor(null);
            }}
            className={`min-h-[36px] px-3 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              pickMode === 'single'
                ? 'bg-[#4A2511] text-white'
                : 'text-[#7C4D33] hover:text-[#4A2511]'
            }`}
          >
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>เลือกทีละวัน</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPickMode('range');
              setRangeAnchor(null);
            }}
            className={`min-h-[36px] px-3 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              pickMode === 'range'
                ? 'bg-[#4A2511] text-white'
                : 'text-[#7C4D33] hover:text-[#4A2511]'
            }`}
          >
            <CalendarRange className="w-3.5 h-3.5" />
            <span>เลือกช่วงวัน (เริ่ม → จบ)</span>
          </button>
        </div>

        {sortedSelectedDates.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setSelectedDates([]);
              setRangeAnchor(null);
              setSkippedOffCount(0);
            }}
            className="text-xs font-semibold text-[#BE123C] hover:underline cursor-pointer"
          >
            ล้างวันที่เลือก ({sortedSelectedDates.length} วัน)
          </button>
        )}
      </div>

      {pickMode === 'range' && (
        <p className="text-xs text-[#9D174D] bg-[#FDF2F8] border border-[#FBCFE8] rounded-xl px-3 py-2">
          {rangeAnchor
            ? `เลือกวันเริ่มต้นแล้ว (${formatThaiShortDate(rangeAnchor)}) · แตะวันสุดท้ายที่ต้องการลา (ระบบจะข้ามวันหยุดประจำสัปดาห์ให้อัตโนมัติ)`
            : 'แตะวันเริ่มต้นที่ต้องการลา แล้วแตะวันสุดท้าย ระบบจะเลือกช่วงวันและข้ามวันหยุดประจำสัปดาห์ไม่หักโควต้าให้อัตโนมัติ'}
        </p>
      )}

      {/* Cute Bear Calendar for Leave Date Picking */}
      <BearCaregiverCalendar
        todayDateKey={clock.dateKey}
        mode="leave_picker"
        selectedLeaveDates={sortedSelectedDates}
        rangeAnchorDate={rangeAnchor}
        leaveCaregiverId={verifiedCaregiver.id}
        onTapLeaveDate={handleTapLeaveDate}
        caregiverLeaves={caregiverLeaves}
        headerTitle={`ปฏิทินเลือกวันลา · ${verifiedCaregiver.nickname}`}
        headerSubtitle={`ล็อก${weeklyOffInfo ? weeklyOffInfo.thaiDay : 'วันหยุด'} (ไม่หักโควต้า 30 วัน)`}
      />

      {/* Selected Dates Pills + Auto Rule Checks */}
      {sortedSelectedDates.length > 0 && (
        <div className="rounded-2xl bg-white border-2 border-[#FCE7F3] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display font-bold text-xs @tablet:text-sm text-[#4A2511]">
              วันที่เลือกลา ({sortedSelectedDates.length} วัน · หักโควต้า {quotaDaysRequested} วัน)
            </span>
            {skippedOffCount > 0 && (
              <span className="text-[11px] font-semibold text-[#0F766E]">
                ข้ามวันหยุดประจำสัปดาห์ให้แล้ว {skippedOffCount} วัน (ไม่หักโควต้า)
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {sortedSelectedDates.map((d) => (
              <span
                key={d}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FDF2F8] border border-[#F9A8D4] text-xs font-semibold text-[#9D174D] tabular-nums"
              >
                <span>{formatThaiShortDate(d)}</span>
                <button
                  type="button"
                  onClick={() => setSelectedDates((prev) => prev.filter((x) => x !== d))}
                  aria-label={`ลบวันที่ ${d}`}
                  className="hover:text-[#BE123C] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          {(exceedsAnnualQuota || consecutiveCheck.exceedsLimit) && (
            <div className="space-y-1.5 pt-2 border-t border-[#FCE7F3] text-xs">
              {exceedsAnnualQuota && (
                <div className="rounded-xl px-3 py-2 bg-[#FFF1F2] border border-[#FB7185] text-[#9F1239] font-semibold">
                  ❌ เกินโควต้า 30 วัน/ปี (คงเหลือ {quotaSummary.remaining} วัน แต่เลือก{' '}
                  {quotaDaysRequested} วัน)
                </div>
              )}
              {consecutiveCheck.exceedsLimit && (
                <div className="rounded-xl px-3 py-2 bg-[#FFF1F2] border border-[#FB7185] text-[#9F1239] font-semibold">
                  ❌ กรณีหยุดยาวไม่สามารถหยุดติดต่อกันเกิน {MAX_CONSECUTIVE_LEAVE_DAYS_PER_MONTH}{' '}
                  วัน (ไม่รวมวันหยุดปกติ · คำนวณได้ {consecutiveCheck.maxConsecutiveInMonth}{' '}
                  วันติดต่อกัน)
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Leave Type Selector (4 required options) */}
      <div className="space-y-2">
        <label className="block font-display font-bold text-xs @tablet:text-sm text-[#4A2511]">
          ประเภทการลา (การลาทั้ง 4 ประเภท รวมอยู่ในโควต้า 30 วัน/ปี)
        </label>
        <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2">
          {ADVANCE_LEAVE_TYPE_OPTIONS.map((opt) => {
            const active = leaveType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLeaveType(opt.id)}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-2xl border-2 text-left text-xs @tablet:text-sm font-display font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FDF2F8] border-[#DB2777] text-[#9D174D]'
                    : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:border-[#F9A8D4]'
                }`}
              >
                <span className="text-base">{opt.emoji}</span>
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Reason / Note */}
      <div className="space-y-1.5">
        <label
          htmlFor="adv-leave-reason"
          className="block font-display font-bold text-xs @tablet:text-sm text-[#4A2511]"
        >
          เหตุผล / หมายเหตุ
        </label>
        <textarea
          id="adv-leave-reason"
          rows={2}
          maxLength={200}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="เช่น กลับบ้านต่างจังหวัด / พาครอบครัวไปหาหมอ / มีใบรับรองแพทย์แนบ..."
          className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-[#FCE7F3] bg-white text-xs @tablet:text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
        />
      </div>

      {/* Submit Button */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={
            sortedSelectedDates.length === 0 || exceedsAnnualQuota || consecutiveCheck.exceedsLimit
          }
          className={`flex-1 min-h-[48px] px-5 py-3 rounded-2xl disabled:opacity-45 text-white font-display font-bold text-sm @tablet:text-base inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:cursor-not-allowed transition-colors ${
            editingLeaveId
              ? 'bg-[#2563EB] hover:bg-[#1D4ED8]'
              : 'bg-[#DB2777] hover:bg-[#BE185D]'
          }`}
        >
          {editingLeaveId ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
          <span>
            {sortedSelectedDates.length === 0
              ? 'กรุณาเลือกวันลาบนปฏิทินน้องหมีก่อนส่ง'
              : editingLeaveId
              ? `บันทึกการแก้ไขใบลา (${sortedSelectedDates.length} วัน)`
              : `ส่งคำขอแจ้งลาล่วงหน้า (${sortedSelectedDates.length} วัน)`}
          </span>
        </button>
        {editingLeaveId && (
          <button
            type="button"
            onClick={cancelEditingLeave}
            className="min-h-[48px] px-4 rounded-2xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] font-display font-bold text-sm cursor-pointer"
          >
            ยกเลิก
          </button>
        )}
      </div>

      {/* My Leave Request History with Edit & Delete Icons */}
      {myLeaves.length > 0 && (
        <div className="pt-2 space-y-2">
          <h4 className="font-display font-bold text-xs @tablet:text-sm text-[#4A2511]">
            ประวัติคำขอลาของ {verifiedCaregiver.nickname} ({myLeaves.length} รายการ)
          </h4>
          <div className="space-y-2">
            {myLeaves.slice(0, 15).map((lv) => {
              const meta = getLeaveStatusMeta(lv.status);
              const isEditingThis = editingLeaveId === lv.id;
              const isConfirmingDelete = confirmDeleteLeaveId === lv.id;

              return (
                <div
                  key={lv.id}
                  className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
                    isEditingThis
                      ? 'bg-[#EFF6FF] border-[#60A5FA]'
                      : 'bg-white border-[#FCE7F3]'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="font-display font-bold text-[#4A2511] flex flex-wrap items-center gap-1.5">
                      <span>{getLeaveTypeLabel(lv.leaveType)}</span>
                      <span className="font-mono text-[11px] text-[#7C4D33]">
                        {lv.startDate === lv.endDate
                          ? formatThaiShortDate(lv.startDate)
                          : `${formatThaiShortDate(lv.startDate)} – ${formatThaiShortDate(lv.endDate)}`}
                      </span>
                      <span className="text-[#9D174D]">({lv.quotaDays} วัน)</span>
                    </div>
                    {lv.reason && <p className="text-[11px] text-[#7C4D33]">{lv.reason}</p>}
                    {lv.replacementCaregiverName && (
                      <p className="text-[11px] text-[#0F766E] font-medium">
                        ผู้เข้าแทน: {lv.replacementCaregiverName}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-xl border text-[11px] font-display font-bold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>

                    <button
                      type="button"
                      onClick={() => startEditingLeave(lv)}
                      title="แก้ไขใบลา"
                      aria-label="แก้ไขใบลา"
                      className="min-h-[32px] min-w-[32px] px-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-[#1D4ED8] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span className="hidden @tablet:inline text-[11px] font-display font-semibold">
                        แก้ไข
                      </span>
                    </button>

                    {isConfirmingDelete ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (editingLeaveId === lv.id) cancelEditingLeave();
                            onDeleteLeave(lv.id);
                            setConfirmDeleteLeaveId(null);
                          }}
                          className="min-h-[32px] px-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-[11px] font-display font-bold cursor-pointer"
                        >
                          ยืนยันลบ
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLeaveId(null)}
                          className="min-h-[32px] px-2 rounded-xl bg-[#F1F5F9] text-[#475569] text-[11px] font-semibold cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLeaveId(lv.id)}
                        title="ลบใบลา"
                        aria-label="ลบใบลา"
                        className="min-h-[32px] min-w-[32px] px-2 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FECDD3] text-[#BE123C] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="hidden @tablet:inline text-[11px] font-display font-semibold">
                          ลบ
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </form>
  );
};
