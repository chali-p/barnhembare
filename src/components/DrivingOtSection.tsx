import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarHeart,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Gift,
  Home,
  MapPin,
  Play,
  Sparkles,
  Star,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  DrivingOtDriverId,
  DrivingOtLog,
  DrivingOtRedemption,
} from '../types/routine';
import { getEffectiveTimestampMs } from '../utils/caregiverSchedule';
import {
  computeDriverOtSummary,
  DRIVING_OT_DRIVERS,
  DRIVING_OT_FREQUENT_PLACES,
  DRIVING_OT_HOURS_PER_DAY,
  exportDrivingOtToCsv,
  exportDrivingOtToXlsx,
  formatLiveElapsedTimer,
  formatOtDurationThai,
  getDrivingLogStatusThai,
  getRedemptionStatusThai,
  roundHoursDecimal,
} from '../utils/drivingOtEngine';
import { formatThaiShortDate } from '../utils/caregiverLeaveEngine';
import { EffectiveClock } from '../utils/scheduleEngine';

interface DrivingOtSectionProps {
  drivingOtLogs: DrivingOtLog[];
  drivingOtRedemptions: DrivingOtRedemption[];
  clock: EffectiveClock;
  isManager: boolean;
  currentDriverId?: DrivingOtDriverId;
  reviewerLabel?: string;
  onStartDriving: (payload: {
    driverId: DrivingOtDriverId;
    destination: string;
    note?: string;
  }) => void;
  onArriveHome: (logId: string, note?: string) => void;
  onReviewDrivingLog: (
    logId: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ) => void;
  onDeleteDrivingLog?: (logId: string) => void;
  onRequestRedemption: (payload: {
    driverId: DrivingOtDriverId;
    leaveDate: string;
    daysRequested: number;
    reason?: string;
  }) => void;
  onReviewRedemption: (
    redemptionId: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ) => void;
  onDeleteRedemption?: (redemptionId: string) => void;
}

type HistoryDriverFilter = 'all' | DrivingOtDriverId;
type HistoryKindFilter = 'all' | 'earn' | 'redeem' | 'pending';

export const DrivingOtSection: React.FC<DrivingOtSectionProps> = ({
  drivingOtLogs,
  drivingOtRedemptions,
  clock,
  isManager,
  currentDriverId,
  reviewerLabel = 'พี่เหว่า (ผู้จัดการ)',
  onStartDriving,
  onArriveHome,
  onReviewDrivingLog,
  onDeleteDrivingLog,
  onRequestRedemption,
  onReviewRedemption,
  onDeleteRedemption,
}) => {
  const [selectedDriverId, setSelectedDriverId] = useState<DrivingOtDriverId>(
    currentDriverId ?? 'cg-kik'
  );
  const [selectedChip, setSelectedChip] = useState<string>('');
  const [customDestination, setCustomDestination] = useState<string>('');
  const [missionNote, setMissionNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Arrival home note drafts keyed by active log ID
  const [arrivalNotes, setArrivalNotes] = useState<Record<string, string>>({});

  // Redemption modal/inline form state
  const [redeemTargetDriverId, setRedeemTargetDriverId] = useState<DrivingOtDriverId | null>(null);
  const [redeemLeaveDate, setRedeemLeaveDate] = useState<string>(clock.dateKey);
  const [redeemDays, setRedeemDays] = useState<number>(1);
  const [redeemReason, setRedeemReason] = useState<string>('');
  const [redeemError, setRedeemError] = useState<string>('');

  // Manager review note drafts
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  // History filters & delete confirm
  const [driverFilter, setDriverFilter] = useState<HistoryDriverFilter>('all');
  const [kindFilter, setKindFilter] = useState<HistoryKindFilter>('all');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (currentDriverId) {
      setSelectedDriverId(currentDriverId);
    }
  }, [currentDriverId]);

  useEffect(() => {
    if (!exportFeedback) return;
    const t = window.setTimeout(() => setExportFeedback(null), 3000);
    return () => window.clearTimeout(t);
  }, [exportFeedback]);

  const effectiveNowMs = useMemo(() => getEffectiveTimestampMs(clock), [clock]);

  const activeTrips = useMemo(
    () =>
      drivingOtLogs
        .filter((l) => l.status === 'driving')
        .sort((a, b) => b.startMs - a.startMs),
    [drivingOtLogs]
  );

  const selectedDriverHasActiveTrip = useMemo(
    () => activeTrips.some((t) => t.driverId === selectedDriverId),
    [activeTrips, selectedDriverId]
  );

  const driverSummaries = useMemo(
    () =>
      DRIVING_OT_DRIVERS.map((d) =>
        computeDriverOtSummary(d.id, drivingOtLogs, drivingOtRedemptions)
      ),
    [drivingOtLogs, drivingOtRedemptions]
  );

  const pendingDrivingLogs = useMemo(
    () =>
      drivingOtLogs
        .filter((l) => l.status === 'pending')
        .sort((a, b) => b.startMs - a.startMs),
    [drivingOtLogs]
  );

  const pendingRedemptions = useMemo(
    () =>
      drivingOtRedemptions
        .filter((r) => r.status === 'pending')
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso)),
    [drivingOtRedemptions]
  );

  const totalPendingForManager = pendingDrivingLogs.length + pendingRedemptions.length;

  type CombinedHistoryItem =
    | { kind: 'earn'; sortKey: string; log: DrivingOtLog }
    | { kind: 'redeem'; sortKey: string; req: DrivingOtRedemption };

  const combinedHistory = useMemo(() => {
    const items: CombinedHistoryItem[] = [];
    drivingOtLogs.forEach((log) => {
      if (driverFilter !== 'all' && log.driverId !== driverFilter) return;
      if (kindFilter === 'redeem') return;
      if (kindFilter === 'pending' && log.status !== 'pending' && log.status !== 'driving') return;
      items.push({
        kind: 'earn',
        sortKey: `${log.dateKey}-${log.startTime}-${log.createdAtIso}`,
        log,
      });
    });
    drivingOtRedemptions.forEach((req) => {
      if (driverFilter !== 'all' && req.driverId !== driverFilter) return;
      if (kindFilter === 'earn') return;
      if (kindFilter === 'pending' && req.status !== 'pending') return;
      const d = req.createdAtIso.slice(0, 10) || req.leaveDate;
      items.push({
        kind: 'redeem',
        sortKey: `${d}-99:99-${req.createdAtIso}`,
        req,
      });
    });
    items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    return items;
  }, [drivingOtLogs, drivingOtRedemptions, driverFilter, kindFilter]);

  const handleToggleChip = (place: string) => {
    setFormError('');
    setSelectedChip((prev) => (prev === place ? '' : place));
  };

  const handleSubmitStartDriving = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCustom = customDestination.trim();
    const resolvedDestination =
      selectedChip && trimmedCustom
        ? `${selectedChip} · ${trimmedCustom}`
        : selectedChip || trimmedCustom;

    if (!resolvedDestination) {
      setFormError('กรุณาจิ้มเลือกสถานที่ที่ไปบ่อย หรือพิมพ์สถานที่/ภารกิจก่อนกดเริ่มขับรถค่ะ');
      return;
    }

    onStartDriving({
      driverId: selectedDriverId,
      destination: resolvedDestination,
      note: missionNote.trim() || undefined,
    });
    setSelectedChip('');
    setCustomDestination('');
    setMissionNote('');
    setFormError('');
  };

  const openRedeemForm = (driverId: DrivingOtDriverId) => {
    setRedeemTargetDriverId(driverId);
    setRedeemLeaveDate(clock.dateKey);
    setRedeemDays(1);
    setRedeemReason('');
    setRedeemError('');
  };

  const handleSubmitRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!redeemTargetDriverId) return;
    const summary = driverSummaries.find((s) => s.driver.id === redeemTargetDriverId);
    if (!summary) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(redeemLeaveDate)) {
      setRedeemError('กรุณาเลือกวันที่ต้องการหยุดให้ถูกต้อง');
      return;
    }
    const maxDays = Math.max(1, summary.availableToRequestDays);
    const safeDays = Math.min(maxDays, Math.max(1, Math.round(redeemDays || 1)));
    if (safeDays * DRIVING_OT_HOURS_PER_DAY * 60 > summary.availableToRequestMinutes) {
      setRedeemError('ชั่วโมงสะสมที่อนุมัติแล้วไม่เพียงพอสำหรับการแลกวันหยุดจำนวนนี้');
      return;
    }

    onRequestRedemption({
      driverId: redeemTargetDriverId,
      leaveDate: redeemLeaveDate,
      daysRequested: safeDays,
      reason: redeemReason.trim() || undefined,
    });
    setRedeemTargetDriverId(null);
    setRedeemReason('');
    setRedeemError('');
  };

  return (
    <div className="space-y-5">
      {/* Banner Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#FDF2F8] via-[#FFFDFB] to-[#FFFBEB] border-2 border-[#FBCFE8] p-4 @tablet:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#FCE7F3] border border-[#F9A8D4] text-[#BE185D] flex items-center justify-center shrink-0">
            <Car className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex flex-wrap items-center gap-2">
              <span>OT ขับรถ (กระปุกสะสมชั่วโมง)</span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl bg-white border border-[#FBCFE8] text-[#9D174D] whitespace-nowrap">
                ครบ {DRIVING_OT_HOURS_PER_DAY} ชม. = 1 วันหยุด
              </span>
            </h2>
            <p className="text-xs text-[#7C4D33] mt-0.5">
              สิทธิ์เฉพาะ พี่กิ๊ก · พี่กุ๊ก · {reviewerLabel} เท่านั้น — ซิงก์ข้อมูลเรียลไทม์ทุกเครื่อง
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              exportDrivingOtToXlsx(drivingOtLogs, drivingOtRedemptions, clock.dateKey);
              setExportFeedback('ดาวน์โหลดไฟล์ Excel (.xlsx) เรียบร้อยแล้ว');
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>ส่งออกไฟล์ Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportDrivingOtToCsv(drivingOtLogs, drivingOtRedemptions, clock.dateKey);
              setExportFeedback('ดาวน์โหลดไฟล์ CSV (UTF-8 ภาษาไทย) เรียบร้อยแล้ว');
            }}
            className="min-h-[40px] px-3 py-2 rounded-2xl bg-white hover:bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] font-display font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>.csv (UTF-8)</span>
          </button>
        </div>
      </div>

      {exportFeedback && (
        <div className="rounded-2xl bg-[#ECFDF5] border border-[#6EE7B7] px-4 py-2.5 text-xs font-semibold text-[#047857] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{exportFeedback}</span>
        </div>
      )}

      {/* 1. ACTIVE DRIVING MISSIONS ("กำลังปฏิบัติภารกิจ...") */}
      {activeTrips.length > 0 && (
        <section className="space-y-3" aria-label="ภารกิจขับรถที่กำลังดำเนินการอยู่">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm @tablet:text-base text-[#C2410C] flex items-center gap-2">
              <Car className="w-4 h-4 shrink-0" />
              <span>กำลังปฏิบัติภารกิจ... ({activeTrips.length} คัน)</span>
            </h3>
            <span className="text-[11px] text-[#9A3412] font-medium">
              กดปุ่ม "ถึงบ้านแล้ว" เพื่อคำนวณชั่วโมงสุทธิอัตโนมัติ
            </span>
          </div>

          <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
            {activeTrips.map((trip) => {
              const driver =
                DRIVING_OT_DRIVERS.find((d) => d.id === trip.driverId) ?? DRIVING_OT_DRIVERS[0];
              const elapsedMs = Math.max(0, effectiveNowMs - trip.startMs);
              const elapsedMinsPreview = Math.max(1, Math.round(elapsedMs / 60000));
              const canOperateTrip = isManager || !currentDriverId || currentDriverId === trip.driverId;

              return (
                <div
                  key={trip.id}
                  className="rounded-3xl bg-gradient-to-br from-[#FFF7ED] via-white to-[#FFFBEB] border-2 border-[#FB923C] p-4 space-y-3.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-white border-2 border-[#FDBA74] flex items-center justify-center text-2xl shrink-0">
                        {driver.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] flex items-center gap-1.5">
                          <span>{trip.driverName}</span>
                          <span className="px-2 py-0.5 rounded-lg bg-[#FFEDD5] text-[#C2410C] text-[11px] font-bold">
                            กำลังปฏิบัติภารกิจ...
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#9A3412] truncate mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>{trip.destination}</span>
                        </div>
                        {trip.note && (
                          <div className="text-[11px] text-[#7C4D33] truncate">
                            เพิ่มเติม: {trip.note}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="font-mono font-bold text-base @tablet:text-lg text-[#EA580C]">
                        {formatLiveElapsedTimer(elapsedMs)}
                      </div>
                      <div className="text-[11px] text-[#7C4D33]">
                        เริ่ม {trip.startTime} น. · ~{formatOtDurationThai(elapsedMinsPreview)}
                      </div>
                    </div>
                  </div>

                  {canOperateTrip && (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        maxLength={200}
                        value={arrivalNotes[trip.id] ?? ''}
                        onChange={(e) =>
                          setArrivalNotes((prev) => ({ ...prev, [trip.id]: e.target.value }))
                        }
                        placeholder="หมายเหตุขากลับ / รายละเอียดเพิ่มเติม (ไม่บังคับ)..."
                        className="w-full px-3 py-2 rounded-xl border border-[#FED7AA] bg-white text-xs text-[#4A2511] focus:outline-none focus:border-[#EA580C]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const extraNote = (arrivalNotes[trip.id] ?? '').trim();
                            onArriveHome(trip.id, extraNote || undefined);
                            setArrivalNotes((prev) => {
                              const next = { ...prev };
                              delete next[trip.id];
                              return next;
                            });
                          }}
                          className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-sm @tablet:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                        >
                          <Home className="w-5 h-5 shrink-0" />
                          <span>ถึงบ้านแล้ว (บันทึกเวลาเลิกงาน)</span>
                        </button>
                        {isManager && onDeleteDrivingLog && (
                          <button
                            type="button"
                            onClick={() => onDeleteDrivingLog(trip.id)}
                            title="ยกเลิกรายการขับรถนี้"
                            aria-label="ยกเลิกรายการขับรถนี้"
                            className="min-h-[48px] min-w-[44px] rounded-2xl bg-white hover:bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. TWO SEPARATE OT STAR JARS ("กระปุกสะสมชั่วโมง OT") FOR พี่กิ๊ก & พี่กุ๊ก */}
      <section className="space-y-3" aria-label="กระปุกสะสมชั่วโมง OT">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#EC4899] shrink-0" />
            <span>กระปุกสะสมดาว OT (คิดเฉพาะรายการที่พี่เหว่าอนุมัติแล้ว)</span>
          </h3>
          <span className="text-[11px] text-[#7C4D33]">
            สะสมครบ {DRIVING_OT_HOURS_PER_DAY} ชั่วโมง = แลกวันหยุดได้ 1 วัน
          </span>
        </div>

        <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3.5">
          {driverSummaries.map((s) => {
            const d = s.driver;
            const isSelf = currentDriverId === d.id;
            const isRedeemingThis = redeemTargetDriverId === d.id;
            const canClickRedeem = s.canRedeemOneDay && (isManager || !currentDriverId || isSelf);

            return (
              <div
                key={d.id}
                className="rounded-3xl bg-white border-2 p-4 @tablet:p-5 space-y-3.5"
                style={{ borderColor: d.accentBorder }}
              >
                {/* Driver Card Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl border flex items-center justify-center text-2xl shrink-0"
                      style={{
                        backgroundColor: d.accentBg,
                        borderColor: d.accentBorder,
                      }}
                    >
                      {d.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base text-[#4A2511] flex items-center gap-1.5">
                        <span>{d.nickname}</span>
                        <span className="text-xs font-normal text-[#7C4D33]">
                          ({d.englishName})
                        </span>
                        {isSelf && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#FDF2F8] text-[#9D174D]">
                            กระปุกของฉัน
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#7C4D33] tabular-nums mt-0.5">
                        คงเหลือสุทธิ{' '}
                        <strong className="text-[#4A2511]">
                          {s.balanceHoursDecimal} ชม.
                        </strong>{' '}
                        ({formatOtDurationThai(s.balanceMinutes)})
                      </div>
                    </div>
                  </div>

                  <div
                    className="px-3 py-1.5 rounded-2xl border text-right tabular-nums shrink-0"
                    style={{
                      backgroundColor: d.accentBg,
                      borderColor: d.accentBorder,
                    }}
                  >
                    <div
                      className="font-display font-bold text-sm @tablet:text-base"
                      style={{ color: d.accentText }}
                    >
                      แลกได้ {s.redeemableDays} วัน
                    </div>
                    <div className="text-[11px] text-[#7C4D33]">
                      เศษ {roundHoursDecimal(s.remainderMinutes)} ชม.
                    </div>
                  </div>
                </div>

                {/* Clear Summary Callout */}
                <div
                  className="rounded-2xl px-3.5 py-2.5 text-xs @tablet:text-sm font-display font-bold flex flex-wrap items-center justify-between gap-2 tabular-nums"
                  style={{
                    backgroundColor: d.accentBg,
                    color: d.accentText,
                  }}
                >
                  <span>ตอนนี้{s.summarySentence}</span>
                  {s.pendingRedeemCount > 0 && (
                    <span className="text-[11px] font-semibold text-[#C2410C]">
                      (กำลังขอแลกวันหยุด {s.pendingRedeemCount} รายการ · รอพี่เหว่าอนุมัติ)
                    </span>
                  )}
                </div>

                {/* 8-Slot Star Bar (1..8 hours) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#7C4D33] tabular-nums">
                    <span>หลอดสะสมดาวรอบถัดไป (เต็ม 8 ชม. = 1 วัน)</span>
                    <span className="font-semibold text-[#4A2511]">
                      {s.starSlotsFilled}/{DRIVING_OT_HOURS_PER_DAY} ดาว · {s.starBarPercent}%
                    </span>
                  </div>
                  <div className="grid grid-cols-8 gap-1.5">
                    {Array.from({ length: DRIVING_OT_HOURS_PER_DAY }, (_, idx) => {
                      const slotHour = idx + 1;
                      const filled = idx < s.starSlotsFilled;
                      const partial =
                        !filled &&
                        idx === s.starSlotsFilled &&
                        s.remainderMinutes % 60 > 0 &&
                        !(s.redeemableDays > 0 && s.remainderMinutes === 0);
                      return (
                        <div
                          key={slotHour}
                          title={`${slotHour} ชม.${partial ? ` (สะสมแล้ว ${s.remainderMinutes % 60} นาที)` : ''}`}
                          className={`h-9 rounded-xl border flex flex-col items-center justify-center transition-all ${
                            filled
                              ? 'text-white shadow-2xs'
                              : partial
                              ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#D97706]'
                              : 'bg-[#FFFDFB] border-[#F3E8E2] text-[#D6C7BE]'
                          }`}
                          style={
                            filled
                              ? {
                                  backgroundColor: d.barFill,
                                  borderColor: d.barFill,
                                }
                              : undefined
                          }
                        >
                          <Star
                            className={`w-4 h-4 ${
                              filled ? 'fill-white text-white' : partial ? 'fill-[#FDE68A]' : ''
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Breakdown metrics row */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#7C4D33] tabular-nums">
                  <span>
                    อนุมัติสะสม: <strong className="text-[#047857]">{roundHoursDecimal(s.approvedMinutes)} ชม.</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    แลกวันหยุดแล้ว: <strong className="text-[#4A2511]">{roundHoursDecimal(s.redeemedApprovedMinutes)} ชม.</strong>
                  </span>
                  {s.pendingDrivingCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#B45309] font-semibold">
                        รออนุมัติ {s.pendingDrivingCount} เที่ยว ({roundHoursDecimal(s.pendingEarnedMinutes)} ชม.)
                      </span>
                    </>
                  )}
                </div>

                {/* Holiday Redemption Button or Inline Request Form */}
                {!isRedeemingThis ? (
                  <button
                    type="button"
                    disabled={!canClickRedeem}
                    onClick={() => openRedeemForm(d.id)}
                    className={`w-full min-h-[44px] px-4 py-2 rounded-2xl font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                      canClickRedeem
                        ? 'bg-[#DB2777] hover:bg-[#BE185D] text-white cursor-pointer shadow-xs'
                        : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
                    }`}
                  >
                    <Gift className="w-4 h-4 shrink-0" />
                    <span>
                      {s.canRedeemOneDay
                        ? '🎁 แลกวันหยุด (8 ชม. = 1 วัน)'
                        : s.pendingRedeemCount > 0 && s.balanceMinutes >= 480
                        ? 'มีคำขอแลกวันหยุดรอพี่เหว่าอนุมัติอยู่'
                        : `🎁 แลกวันหยุด (8 ชม. = 1 วัน) · ขาดอีก ${formatOtDurationThai(
                            Math.max(0, 480 - s.availableToRequestMinutes)
                          )}`}
                    </span>
                  </button>
                ) : (
                  <form
                    onSubmit={handleSubmitRedeem}
                    className="rounded-2xl bg-[#FDF2F8] border-2 border-[#F472B6] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-xs @tablet:text-sm text-[#9D174D] flex items-center gap-1.5">
                        <CalendarHeart className="w-4 h-4 shrink-0" />
                        <span>ขอแลกวันหยุด OT ของ {d.nickname}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setRedeemTargetDriverId(null)}
                        aria-label="ปิดฟอร์มแลกวันหยุด"
                        className="text-[#9D174D] hover:text-[#4A2511] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                          วันที่ต้องการหยุด
                        </label>
                        <input
                          type="date"
                          required
                          value={redeemLeaveDate}
                          onChange={(e) => setRedeemLeaveDate(e.target.value)}
                          className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#F9A8D4] bg-white text-xs text-[#4A2511] focus:outline-none focus:border-[#DB2777]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                          จำนวนวัน (1 วัน = 8 ชม.)
                        </label>
                        <select
                          value={redeemDays}
                          onChange={(e) => setRedeemDays(Number(e.target.value))}
                          className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#F9A8D4] bg-white text-xs font-semibold text-[#4A2511] focus:outline-none focus:border-[#DB2777]"
                        >
                          {Array.from(
                            { length: Math.max(1, s.availableToRequestDays) },
                            (_, i) => i + 1
                          ).map((n) => (
                            <option key={n} value={n}>
                              {n} วัน (หัก {n * 8} ชม.)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                        เหตุผล / หมายเหตุเพิ่มเติม (ไม่บังคับ)
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={redeemReason}
                        onChange={(e) => setRedeemReason(e.target.value)}
                        placeholder="เช่น ขอใช้สิทธิ์วันหยุด OT ขับรถ..."
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-[#F9A8D4] bg-white text-xs text-[#4A2511] focus:outline-none focus:border-[#DB2777]"
                      />
                    </div>

                    {redeemError && (
                      <p className="text-xs font-semibold text-[#BE123C]">{redeemError}</p>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-xs cursor-pointer"
                      >
                        ส่งคำขอให้พี่เหว่าอนุมัติ
                      </button>
                      <button
                        type="button"
                        onClick={() => setRedeemTargetDriverId(null)}
                        className="min-h-[40px] px-3 rounded-xl bg-white border border-[#F9A8D4] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. DRIVING OT RECORDER FORM (for พี่กิ๊ก & พี่กุ๊ก — also available cleanly for Manager test/entry) */}
      <section className="rounded-3xl bg-white border-2 border-[#FDE68A] p-4 @tablet:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] flex items-center gap-2">
              <Play className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>บันทึกเวลาเริ่มขับรถ OT</span>
            </h3>
            <p className="text-xs text-[#7C4D33]">
              เลือกชื่อคนขับ จิ้มสถานที่ที่ไปบ่อย (หรือพิมพ์เพิ่มเติม) แล้วกด "เริ่มขับรถ"
            </p>
          </div>
          <span className="text-xs font-mono font-semibold text-[#B45309] tabular-nums">
            เวลาปัจจุบัน {clock.timeString} น.
          </span>
        </div>

        <form onSubmit={handleSubmitStartDriving} className="space-y-3.5">
          {/* Driver Selector (พี่กิ๊ก / พี่กุ๊ก) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-display font-bold text-[#4A2511]">
              1) เลือกชื่อคนขับรถ
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {DRIVING_OT_DRIVERS.map((d) => {
                const selected = selectedDriverId === d.id;
                const activeCount = activeTrips.filter((t) => t.driverId === d.id).length;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setSelectedDriverId(d.id);
                      setFormError('');
                    }}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border-2 font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      selected
                        ? 'text-white shadow-xs'
                        : 'bg-[#FFFDFB] hover:bg-[#FFFBEB] text-[#4A2511] border-[#FDE68A]'
                    }`}
                    style={
                      selected
                        ? {
                            backgroundColor: d.barFill,
                            borderColor: d.barFill,
                          }
                        : undefined
                    }
                  >
                    <span className="text-lg">{d.emoji}</span>
                    <span>{d.nickname}</span>
                    {activeCount > 0 && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                          selected ? 'bg-white/25 text-white' : 'bg-[#FFEDD5] text-[#C2410C]'
                        }`}
                      >
                        กำลังขับ
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Frequent Destinations Quick Chips (Exact 6 items) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-display font-bold text-[#4A2511]">
              2) เลือกสถานที่ที่ไปบ่อย (จิ้มเลือกได้เลย)
            </label>
            <div className="flex flex-wrap gap-2">
              {DRIVING_OT_FREQUENT_PLACES.map((place) => {
                const active = selectedChip === place;
                return (
                  <button
                    key={place}
                    type="button"
                    onClick={() => handleToggleChip(place)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-2xl border text-xs font-display font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#4A2511] border-[#4A2511] text-white'
                        : 'bg-[#FFFBEB] hover:bg-[#FEF3C7] border-[#FDE68A] text-[#5C321A]'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    <span>{place}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom location / additional mission text fields */}
          <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-display font-bold text-[#4A2511] mb-1">
                สถานที่หรือภารกิจอื่นๆ (พิมพ์เพิ่มเติมได้)
              </label>
              <input
                type="text"
                maxLength={140}
                value={customDestination}
                onChange={(e) => {
                  setCustomDestination(e.target.value);
                  setFormError('');
                }}
                placeholder="เช่น พาน้องไปคลินิก / รับของตลาด..."
                className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border-2 border-[#FDE68A] bg-[#FFFDFB] text-xs @tablet:text-sm text-[#4A2511] focus:outline-none focus:border-[#D97706]"
              />
            </div>
            <div>
              <label className="block text-xs font-display font-bold text-[#4A2511] mb-1">
                รายละเอียดภารกิจ / ชื่อน้องที่ไปด้วย (ไม่บังคับ)
              </label>
              <input
                type="text"
                maxLength={200}
                value={missionNote}
                onChange={(e) => setMissionNote(e.target.value)}
                placeholder="เช่น รับน้องแบงค์หลังเลิกเรียน..."
                className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl border-2 border-[#FDE68A] bg-[#FFFDFB] text-xs @tablet:text-sm text-[#4A2511] focus:outline-none focus:border-[#D97706]"
              />
            </div>
          </div>

          {selectedDriverHasActiveTrip && (
            <div className="rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] px-3.5 py-2 text-xs text-[#9A3412]">
              หมายเหตุ: {selectedDriverId === 'cg-kik' ? 'พี่กิ๊ก' : 'พี่กุ๊ก'} มีภารกิจขับรถที่ยังไม่กด "ถึงบ้านแล้ว" ค้างอยู่ (สามารถกดเริ่มรอบใหม่หรือกดถึงบ้านแล้วด้านบนได้ค่ะ)
            </div>
          )}

          {formError && (
            <p className="text-xs font-semibold text-[#BE123C]">{formError}</p>
          )}

          <button
            type="submit"
            className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#D97706] hover:bg-[#B45309] text-white font-display font-bold text-sm @tablet:text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
          >
            <Car className="w-5 h-5 shrink-0" />
            <span>
              🚗 เริ่มขับรถ ({selectedDriverId === 'cg-kik' ? 'พี่กิ๊ก' : 'พี่กุ๊ก'}) · เวลา{' '}
              {clock.timeString} น.
            </span>
          </button>
        </form>
      </section>

      {/* 4. MANAGER APPROVAL QUEUE (Visible strictly when isManager === true — พี่เหว่า) */}
      {isManager && (
        <section
          className="rounded-3xl bg-white border-2 border-[#FDA4AF] p-4 @tablet:p-5 space-y-4"
          aria-label="รายการรออนุมัติสำหรับผู้จัดการ"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm @tablet:text-base text-[#9D174D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>รายการรออนุมัติจากผู้จัดการ ({totalPendingForManager})</span>
              </h3>
              <p className="text-xs text-[#7C4D33]">
                ตรวจสอบชั่วโมงขับรถ OT และคำขอแลกวันหยุด แล้วกด "อนุมัติ" หรือ "ไม่อนุมัติ"
              </p>
            </div>
          </div>

          {totalPendingForManager === 0 ? (
            <div className="rounded-2xl bg-[#FFFDFB] border border-[#FCE7F3] p-5 text-center text-xs text-[#7C4D33]">
              ไม่มีรายการรออนุมัติในขณะนี้ — ยอดกระปุกสะสมชั่วโมงอัปเดตล่าสุดเรียบร้อยแล้วค่ะ
            </div>
          ) : (
            <div className="space-y-3">
              {/* Pending Driving OT Trips */}
              {pendingDrivingLogs.map((log) => {
                const mins = Math.max(0, Math.round(log.durationMinutes ?? 0));
                const hrs =
                  typeof log.hoursNet === 'number' ? log.hoursNet : roundHoursDecimal(mins);
                const driver =
                  DRIVING_OT_DRIVERS.find((d) => d.id === log.driverId) ?? DRIVING_OT_DRIVERS[0];
                return (
                  <div
                    key={log.id}
                    className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs @tablet:text-sm font-display font-bold text-[#4A2511]">
                          <span>
                            {driver.emoji} {log.driverName}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-white border border-[#FDE68A] text-[#B45309] text-[11px]">
                            สะสม OT ขับรถ
                          </span>
                          <span className="text-xs font-mono text-[#7C4D33]">
                            {formatThaiShortDate(log.dateKey)}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#5C321A]">
                          📍 {log.destination}
                          {log.note ? ` · ${log.note}` : ''}
                        </div>
                        <div className="text-xs text-[#7C4D33] tabular-nums">
                          เวลา {log.startTime} – {log.endTime || '-'} น. · สุทธิ{' '}
                          <strong className="text-[#047857]">
                            {hrs} ชม. ({formatOtDurationThai(mins)})
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col @tablet:flex-row items-stretch @tablet:items-center gap-2">
                      <input
                        type="text"
                        maxLength={180}
                        value={reviewNotes[log.id] ?? ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [log.id]: e.target.value }))
                        }
                        placeholder="หมายเหตุผู้จัดการ (ไม่บังคับ)..."
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#FDE68A] bg-white text-xs text-[#4A2511] focus:outline-none focus:border-[#D97706]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const note = (reviewNotes[log.id] ?? '').trim();
                            onReviewDrivingLog(log.id, 'approved', note || undefined);
                          }}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>อนุมัติ (+{hrs} ชม.)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const note = (reviewNotes[log.id] ?? '').trim();
                            onReviewDrivingLog(log.id, 'rejected', note || undefined);
                          }}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFF1F2] border border-[#FDA4AF] text-[#BE123C] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <XCircle className="w-4 h-4 shrink-0" />
                          <span>ไม่อนุมัติ</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Pending Holiday Redemptions */}
              {pendingRedemptions.map((req) => {
                const driver =
                  DRIVING_OT_DRIVERS.find((d) => d.id === req.driverId) ?? DRIVING_OT_DRIVERS[0];
                return (
                  <div
                    key={req.id}
                    className="rounded-2xl bg-[#FDF2F8] border border-[#F9A8D4] p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs @tablet:text-sm font-display font-bold text-[#4A2511]">
                          <span>
                            {driver.emoji} {req.driverName}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-white border border-[#F9A8D4] text-[#9D174D] text-[11px]">
                            🎁 ขอแลกวันหยุด ({req.daysRequested} วัน)
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#9D174D] tabular-nums">
                          วันที่ขอหยุด: {formatThaiShortDate(req.leaveDate)} ({req.leaveDate}) · หักจากกระปุก{' '}
                          <strong>{req.hoursDeducted} ชม.</strong>
                        </div>
                        {req.reason && (
                          <div className="text-xs text-[#7C4D33]">หมายเหตุ: {req.reason}</div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col @tablet:flex-row items-stretch @tablet:items-center gap-2">
                      <input
                        type="text"
                        maxLength={180}
                        value={reviewNotes[req.id] ?? ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="หมายเหตุผู้จัดการ (ไม่บังคับ)..."
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#F9A8D4] bg-white text-xs text-[#4A2511] focus:outline-none focus:border-[#DB2777]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const note = (reviewNotes[req.id] ?? '').trim();
                            onReviewRedemption(req.id, 'approved', note || undefined);
                          }}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>อนุมัติ (หัก {req.hoursDeducted} ชม.)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const note = (reviewNotes[req.id] ?? '').trim();
                            onReviewRedemption(req.id, 'rejected', note || undefined);
                          }}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFF1F2] border border-[#FDA4AF] text-[#BE123C] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <XCircle className="w-4 h-4 shrink-0" />
                          <span>ไม่อนุมัติ</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 5. FULL HISTORY & FILTERS */}
      <section className="rounded-3xl bg-white border-2 border-[#FEF3C7] p-4 @tablet:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#B45309] shrink-0" />
              <span>ประวัติสะสม OT และแลกวันหยุดทั้งหมด ({combinedHistory.length})</span>
            </h3>
          </div>

          {/* Filter pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'cg-kik', 'cg-kuk'] as HistoryDriverFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setDriverFilter(f)}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors ${
                  driverFilter === f
                    ? 'bg-[#4A2511] text-white'
                    : 'bg-[#FFFBEB] text-[#7C4D33] hover:bg-[#FEF3C7]'
                }`}
              >
                {f === 'all' ? 'ทุกคน' : f === 'cg-kik' ? '🦋 พี่กิ๊ก' : '🌻 พี่กุ๊ก'}
              </button>
            ))}

            <span className="text-[#E5D3C8] px-0.5">|</span>

            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'earn', label: 'สะสม OT' },
                { id: 'redeem', label: 'แลกวันหยุด' },
                { id: 'pending', label: 'รออนุมัติ' },
              ] as { id: HistoryKindFilter; label: string }[]
            ).map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKindFilter(k.id)}
                className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors ${
                  kindFilter === k.id
                    ? 'bg-[#DB2777] text-white'
                    : 'bg-[#FDF2F8] text-[#9D174D] hover:bg-[#FCE7F3]'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>

        {combinedHistory.length === 0 ? (
          <div className="rounded-2xl bg-[#FFFDFB] border border-[#FEF3C7] p-8 text-center text-xs text-[#7C4D33]">
            ยังไม่มีประวัติในตัวกรองที่เลือก — เมื่อกด "เริ่มขับรถ" และ "ถึงบ้านแล้ว" รายการจะมาแสดงที่นี่ค่ะ
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-[#FEF3C7] text-[#7C4D33] font-display">
                  <th className="py-2.5 px-2 whitespace-nowrap">วันที่</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">ชื่อคนขับ</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">ประเภท</th>
                  <th className="py-2.5 px-2 min-w-[160px]">สถานที่/ภารกิจ</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">เวลาเริ่ม–เลิก</th>
                  <th className="py-2.5 px-2 whitespace-nowrap text-right">ชั่วโมง</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">วันที่ขอหยุด</th>
                  <th className="py-2.5 px-2 whitespace-nowrap">สถานะ</th>
                  {isManager && <th className="py-2.5 px-2 whitespace-nowrap text-right">จัดการ</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FEF3C7] tabular-nums">
                {combinedHistory.map((item) => {
                  if (item.kind === 'earn') {
                    const log = item.log;
                    const meta = getDrivingLogStatusThai(log.status);
                    const mins = Math.max(0, Math.round(log.durationMinutes ?? 0));
                    const hrs =
                      typeof log.hoursNet === 'number' ? log.hoursNet : roundHoursDecimal(mins);
                    const delKey = `earn:${log.id}`;
                    return (
                      <tr key={delKey} className="hover:bg-[#FFFDFB]">
                        <td className="py-2.5 px-2 font-mono text-[#5C321A] whitespace-nowrap">
                          {log.dateKey}
                        </td>
                        <td className="py-2.5 px-2 font-display font-bold text-[#4A2511] whitespace-nowrap">
                          {log.driverId === 'cg-kik' ? '🦋' : '🌻'} {log.driverName}
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-semibold">
                            สะสม OT
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-[#4A2511]">
                          <div className="font-semibold">{log.destination}</div>
                          {log.note && (
                            <div className="text-[11px] text-[#7C4D33]">{log.note}</div>
                          )}
                          {log.reviewNote && (
                            <div className="text-[11px] text-[#9D174D]">
                              ผู้จัดการ: {log.reviewNote}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 font-mono text-[#5C321A] whitespace-nowrap">
                          {log.startTime} – {log.endTime || '...'}
                        </td>
                        <td className="py-2.5 px-2 text-right font-bold text-[#047857] whitespace-nowrap">
                          {log.status === 'driving' ? '-' : `+${hrs} ชม.`}
                        </td>
                        <td className="py-2.5 px-2 text-[#94A3B8] whitespace-nowrap">-</td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        {isManager && (
                          <td className="py-2.5 px-2 text-right whitespace-nowrap">
                            {onDeleteDrivingLog &&
                              (confirmDeleteKey === delKey ? (
                                <span className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteDrivingLog(log.id);
                                      setConfirmDeleteKey(null);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-[#BE123C] text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    ยืนยันลบ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="px-2 py-1 rounded-lg bg-[#F1F5F9] text-[#475569] text-[11px] cursor-pointer"
                                  >
                                    ยกเลิก
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(delKey)}
                                  aria-label="ลบรายการ OT นี้"
                                  className="p-1.5 rounded-lg hover:bg-[#FFF1F2] text-[#BE123C] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}
                          </td>
                        )}
                      </tr>
                    );
                  }

                  const req = item.req;
                  const meta = getRedemptionStatusThai(req.status);
                  const delKey = `redeem:${req.id}`;
                  return (
                    <tr key={delKey} className="hover:bg-[#FFFDFB]">
                      <td className="py-2.5 px-2 font-mono text-[#5C321A] whitespace-nowrap">
                        {req.createdAtIso.slice(0, 10) || req.leaveDate}
                      </td>
                      <td className="py-2.5 px-2 font-display font-bold text-[#4A2511] whitespace-nowrap">
                        {req.driverId === 'cg-kik' ? '🦋' : '🌻'} {req.driverName}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-lg bg-[#FDF2F8] border border-[#F9A8D4] text-[#9D174D] font-semibold">
                          แลกวันหยุด
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-[#4A2511]">
                        <div className="font-semibold">
                          แลกวันหยุด ({req.daysRequested} วัน)
                        </div>
                        {req.reason && (
                          <div className="text-[11px] text-[#7C4D33]">{req.reason}</div>
                        )}
                        {req.reviewNote && (
                          <div className="text-[11px] text-[#9D174D]">
                            ผู้จัดการ: {req.reviewNote}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-[#94A3B8] whitespace-nowrap">-</td>
                      <td className="py-2.5 px-2 text-right font-bold text-[#BE185D] whitespace-nowrap">
                        -{req.hoursDeducted} ชม.
                      </td>
                      <td className="py-2.5 px-2 font-mono font-semibold text-[#9D174D] whitespace-nowrap">
                        {req.leaveDate}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      {isManager && (
                        <td className="py-2.5 px-2 text-right whitespace-nowrap">
                          {onDeleteRedemption &&
                            (confirmDeleteKey === delKey ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteRedemption(req.id);
                                    setConfirmDeleteKey(null);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-[#BE123C] text-white text-[11px] font-bold cursor-pointer"
                                >
                                  ยืนยันลบ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="px-2 py-1 rounded-lg bg-[#F1F5F9] text-[#475569] text-[11px] cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(delKey)}
                                aria-label="ลบคำขอแลกวันหยุดนี้"
                                className="p-1.5 rounded-lg hover:bg-[#FFF1F2] text-[#BE123C] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
