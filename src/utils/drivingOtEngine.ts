import * as XLSX from 'xlsx';
import {
  DrivingOtDriverId,
  DrivingOtLog,
  DrivingOtLogStatus,
  DrivingOtRedemption,
  DrivingOtRedemptionStatus,
} from '../types/routine';

export const DRIVING_OT_HOURS_PER_DAY = 8;
export const DRIVING_OT_MINUTES_PER_DAY = DRIVING_OT_HOURS_PER_DAY * 60; // 480

export interface DrivingOtDriverProfile {
  id: DrivingOtDriverId;
  nickname: string;
  englishName: string;
  emoji: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  barFill: string;
}

export const DRIVING_OT_DRIVERS: DrivingOtDriverProfile[] = [
  {
    id: 'cg-kik',
    nickname: 'พี่กิ๊ก',
    englishName: "P'Kik",
    emoji: '🦋',
    accentBg: '#FDF2F8',
    accentBorder: '#F9A8D4',
    accentText: '#9D174D',
    barFill: '#EC4899',
  },
  {
    id: 'cg-kuk',
    nickname: 'พี่กุ๊ก',
    englishName: "P'Kuk",
    emoji: '🌻',
    accentBg: '#FFFBEB',
    accentBorder: '#FCD34D',
    accentText: '#B45309',
    barFill: '#F59E0B',
  },
];

export const DRIVING_OT_FREQUENT_PLACES: string[] = [
  'โรงพยาบาลถลาง',
  'โรงเรียนวัดเมืองใหม่',
  'โรงเรียนเมืองถลาง',
  'วิทยาลัยภูเก็ต',
  'ทำธุระที่อำเภอ',
  'ทำธุระที่ธนาคาร',
];

export interface DriverOtSummary {
  driver: DrivingOtDriverProfile;
  approvedMinutes: number;
  redeemedApprovedMinutes: number;
  balanceMinutes: number;
  balanceHoursDecimal: number;
  redeemableDays: number;
  remainderMinutes: number;
  remainderHoursDecimal: number;
  // Filled stars inside the current 8-slot bar (0..8)
  starSlotsFilled: number; // whole hours in current cycle (or 8 when full & 0 remainder with >=1 day if desired; uses modulo 0..7 + shows full badge)
  starBarPercent: number; // 0..100 for exact fractional minutes progress in current 8h slot
  pendingDrivingCount: number;
  pendingEarnedMinutes: number;
  pendingRedeemCount: number;
  pendingRedeemMinutes: number;
  availableToRequestMinutes: number;
  availableToRequestDays: number;
  canRedeemOneDay: boolean;
  summarySentence: string;
}

export function isDrivingOtDriverId(id?: string | null): id is DrivingOtDriverId {
  return id === 'cg-kik' || id === 'cg-kuk';
}

export function getDrivingOtDriver(driverId: DrivingOtDriverId): DrivingOtDriverProfile {
  return DRIVING_OT_DRIVERS.find((d) => d.id === driverId) ?? DRIVING_OT_DRIVERS[0];
}

export function roundHoursDecimal(minutes: number): number {
  return Math.round((minutes / 60) * 100) / 100;
}

export function formatOtDurationThai(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} นาที`;
  if (m === 0) return `${h} ชม.`;
  return `${h} ชม. ${m} นาที`;
}

export function formatRemainderHoursLabel(remainderMinutes: number): string {
  const safe = Math.max(0, Math.round(remainderMinutes));
  if (safe === 0) return '0 ชั่วโมง';
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (m === 0) return `${h} ชั่วโมง`;
  if (h === 0) return `${m} นาที (${roundHoursDecimal(safe)} ชม.)`;
  return `${h} ชั่วโมง ${m} นาที (${roundHoursDecimal(safe)} ชม.)`;
}

export function formatLiveElapsedTimer(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function computeDriverOtSummary(
  driverId: DrivingOtDriverId,
  logs: DrivingOtLog[],
  redemptions: DrivingOtRedemption[]
): DriverOtSummary {
  const driver = getDrivingOtDriver(driverId);

  let approvedMinutes = 0;
  let pendingDrivingCount = 0;
  let pendingEarnedMinutes = 0;

  logs.forEach((log) => {
    if (log.driverId !== driverId) return;
    const mins = Math.max(0, Math.round(log.durationMinutes ?? 0));
    if (log.status === 'approved') {
      approvedMinutes += mins;
    } else if (log.status === 'pending') {
      pendingDrivingCount += 1;
      pendingEarnedMinutes += mins;
    }
  });

  let redeemedApprovedMinutes = 0;
  let pendingRedeemCount = 0;
  let pendingRedeemMinutes = 0;

  redemptions.forEach((req) => {
    if (req.driverId !== driverId) return;
    const mins = Math.max(
      0,
      Math.round((req.hoursDeducted || DRIVING_OT_HOURS_PER_DAY) * 60)
    );
    if (req.status === 'approved') {
      redeemedApprovedMinutes += mins;
    } else if (req.status === 'pending') {
      pendingRedeemCount += 1;
      pendingRedeemMinutes += mins;
    }
  });

  const balanceMinutes = Math.max(0, approvedMinutes - redeemedApprovedMinutes);
  const redeemableDays = Math.floor(balanceMinutes / DRIVING_OT_MINUTES_PER_DAY);
  const remainderMinutes = balanceMinutes % DRIVING_OT_MINUTES_PER_DAY;
  const availableToRequestMinutes = Math.max(0, balanceMinutes - pendingRedeemMinutes);
  const availableToRequestDays = Math.floor(
    availableToRequestMinutes / DRIVING_OT_MINUTES_PER_DAY
  );

  // Fill 8-star slots: if redeemableDays > 0 and remainderMinutes === 0, show 8/8 full stars ready to redeem; otherwise show modulo hours (0..7)
  const starSlotsFilled =
    balanceMinutes >= DRIVING_OT_MINUTES_PER_DAY && remainderMinutes === 0
      ? DRIVING_OT_HOURS_PER_DAY
      : Math.floor(remainderMinutes / 60);

  const starBarPercent =
    balanceMinutes >= DRIVING_OT_MINUTES_PER_DAY && remainderMinutes === 0
      ? 100
      : Math.min(100, Math.round((remainderMinutes / DRIVING_OT_MINUTES_PER_DAY) * 100));

  const summarySentence = `แลกวันหยุดได้ ${redeemableDays} วัน และเหลือเศษ ${formatRemainderHoursLabel(
    remainderMinutes
  )}`;

  return {
    driver,
    approvedMinutes,
    redeemedApprovedMinutes,
    balanceMinutes,
    balanceHoursDecimal: roundHoursDecimal(balanceMinutes),
    redeemableDays,
    remainderMinutes,
    remainderHoursDecimal: roundHoursDecimal(remainderMinutes),
    starSlotsFilled,
    starBarPercent,
    pendingDrivingCount,
    pendingEarnedMinutes,
    pendingRedeemCount,
    pendingRedeemMinutes,
    availableToRequestMinutes,
    availableToRequestDays,
    canRedeemOneDay: availableToRequestMinutes >= DRIVING_OT_MINUTES_PER_DAY,
    summarySentence,
  };
}

export function getDrivingLogStatusThai(status: DrivingOtLogStatus): {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
} {
  switch (status) {
    case 'driving':
      return {
        label: 'กำลังปฏิบัติภารกิจ',
        bgClass: 'bg-[#FFF7ED]',
        textClass: 'text-[#C2410C]',
        borderClass: 'border-[#FDBA74]',
      };
    case 'pending':
      return {
        label: 'รออนุมัติ',
        bgClass: 'bg-[#FEF3C7]',
        textClass: 'text-[#B45309]',
        borderClass: 'border-[#FCD34D]',
      };
    case 'approved':
      return {
        label: 'อนุมัติแล้ว',
        bgClass: 'bg-[#ECFDF5]',
        textClass: 'text-[#047857]',
        borderClass: 'border-[#6EE7B7]',
      };
    case 'rejected':
      return {
        label: 'ไม่อนุมัติ',
        bgClass: 'bg-[#FFF1F2]',
        textClass: 'text-[#BE123C]',
        borderClass: 'border-[#FDA4AF]',
      };
  }
}

export function getRedemptionStatusThai(status: DrivingOtRedemptionStatus): {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
} {
  switch (status) {
    case 'pending':
      return {
        label: 'รออนุมัติ',
        bgClass: 'bg-[#FEF3C7]',
        textClass: 'text-[#B45309]',
        borderClass: 'border-[#FCD34D]',
      };
    case 'approved':
      return {
        label: 'อนุมัติแล้ว',
        bgClass: 'bg-[#ECFDF5]',
        textClass: 'text-[#047857]',
        borderClass: 'border-[#6EE7B7]',
      };
    case 'rejected':
      return {
        label: 'ไม่อนุมัติ',
        bgClass: 'bg-[#FFF1F2]',
        textClass: 'text-[#BE123C]',
        borderClass: 'border-[#FDA4AF]',
      };
  }
}

export interface DrivingOtExportRow {
  วันที่: string;
  ชื่อคนขับ: string;
  'ประเภท (สะสม OT / แลกวันหยุด)': string;
  'สถานที่/ภารกิจ': string;
  เวลาเริ่ม: string;
  เวลาเลิก: string;
  จำนวนชั่วโมง: string | number;
  วันที่ขอหยุด: string;
  สถานะ: string;
}

export function buildDrivingOtExportRows(
  logs: DrivingOtLog[],
  redemptions: DrivingOtRedemption[]
): DrivingOtExportRow[] {
  interface SortableRow {
    sortKey: string;
    row: DrivingOtExportRow;
  }

  const combined: SortableRow[] = [];

  logs.forEach((log) => {
    const mins = Math.max(0, Math.round(log.durationMinutes ?? 0));
    const hrs =
      typeof log.hoursNet === 'number' ? log.hoursNet : roundHoursDecimal(mins);
    const mission = log.note ? `${log.destination} (${log.note})` : log.destination;
    combined.push({
      sortKey: `${log.dateKey}-${log.startTime}-${log.createdAtIso}`,
      row: {
        วันที่: log.dateKey,
        ชื่อคนขับ: log.driverName,
        'ประเภท (สะสม OT / แลกวันหยุด)': 'สะสม OT',
        'สถานที่/ภารกิจ': mission,
        เวลาเริ่ม: log.startTime,
        เวลาเลิก: log.endTime || '-',
        จำนวนชั่วโมง: log.status === 'driving' ? '-' : hrs,
        วันที่ขอหยุด: '-',
        สถานะ: getDrivingLogStatusThai(log.status).label,
      },
    });
  });

  redemptions.forEach((req) => {
    const reqDate = req.createdAtIso.slice(0, 10) || req.leaveDate;
    combined.push({
      sortKey: `${reqDate}-99:99-${req.createdAtIso}`,
      row: {
        วันที่: reqDate,
        ชื่อคนขับ: req.driverName,
        'ประเภท (สะสม OT / แลกวันหยุด)': 'แลกวันหยุด',
        'สถานที่/ภารกิจ': req.reason?.trim()
          ? `แลกวันหยุด (${req.daysRequested} วัน) · ${req.reason.trim()}`
          : `แลกวันหยุด (${req.daysRequested} วัน)`,
        เวลาเริ่ม: '-',
        เวลาเลิก: '-',
        จำนวนชั่วโมง: -Math.abs(req.hoursDeducted),
        วันที่ขอหยุด: req.leaveDate,
        สถานะ: getRedemptionStatusThai(req.status).label,
      },
    });
  });

  combined.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  return combined.map((c) => c.row);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportDrivingOtToXlsx(
  logs: DrivingOtLog[],
  redemptions: DrivingOtRedemption[],
  dateKey: string
): void {
  const rows = buildDrivingOtExportRows(logs, redemptions);
  const summaryRows = DRIVING_OT_DRIVERS.map((d) => {
    const s = computeDriverOtSummary(d.id, logs, redemptions);
    return {
      ชื่อคนขับ: d.nickname,
      อนุมัติสะสมทั้งหมด_ชม: roundHoursDecimal(s.approvedMinutes),
      แลกวันหยุดแล้ว_ชม: roundHoursDecimal(s.redeemedApprovedMinutes),
      คงเหลือในกระปุก_ชม: s.balanceHoursDecimal,
      แลกวันหยุดได้_วัน: s.redeemableDays,
      เหลือเศษ_ชม: s.remainderHoursDecimal,
      รออนุมัติ_ชม: roundHoursDecimal(s.pendingEarnedMinutes),
      หมายเหตุ: s.summarySentence,
    };
  });

  const wb = XLSX.utils.book_new();
  const wsHistory = XLSX.utils.json_to_sheet(
    rows.length > 0
      ? rows
      : [
          {
            วันที่: dateKey,
            ชื่อคนขับ: '-',
            'ประเภท (สะสม OT / แลกวันหยุด)': '-',
            'สถานที่/ภารกิจ': 'ยังไม่มีรายการ',
            เวลาเริ่ม: '-',
            เวลาเลิก: '-',
            จำนวนชั่วโมง: 0,
            วันที่ขอหยุด: '-',
            สถานะ: '-',
          },
        ]
  );
  wsHistory['!cols'] = [
    { wch: 14 },
    { wch: 14 },
    { wch: 24 },
    { wch: 32 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsHistory, 'ประวัติ_OT_ขับรถ');

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 14 },
    { wch: 22 },
    { wch: 20 },
    { wch: 22 },
    { wch: 18 },
    { wch: 14 },
    { wch: 16 },
    { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'สรุปกระปุกสะสม');

  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `OT_ขับรถ_บ้านน้องหมี_${dateKey}.xlsx`);
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportDrivingOtToCsv(
  logs: DrivingOtLog[],
  redemptions: DrivingOtRedemption[],
  dateKey: string
): void {
  const headers: (keyof DrivingOtExportRow)[] = [
    'วันที่',
    'ชื่อคนขับ',
    'ประเภท (สะสม OT / แลกวันหยุด)',
    'สถานที่/ภารกิจ',
    'เวลาเริ่ม',
    'เวลาเลิก',
    'จำนวนชั่วโมง',
    'วันที่ขอหยุด',
    'สถานะ',
  ];
  const rows = buildDrivingOtExportRows(logs, redemptions);
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => headers.map((h) => escapeCsvCell(r[h])).join(',')),
  ];
  // UTF-8 BOM (\uFEFF) ensures Excel opens Thai characters cleanly without garbled text
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `OT_ขับรถ_บ้านน้องหมี_${dateKey}.csv`);
}
