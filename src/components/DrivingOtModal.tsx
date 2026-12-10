import React, { useEffect, useState } from 'react';
import { Car, KeyRound, LogOut, ShieldCheck, X } from 'lucide-react';
import { CREATOR_DEFAULT_PIN, isAdminOrCreatorPin } from '../data/initialData';
import {
  AppSettings,
  Caregiver,
  DrivingOtDriverId,
  DrivingOtLog,
  DrivingOtRedemption,
} from '../types/routine';
import { EffectiveClock } from '../utils/scheduleEngine';
import { DrivingOtSection } from './DrivingOtSection';
import { PinPad } from './PinPad';

interface DrivingOtModalProps {
  open: boolean;
  caregivers: Caregiver[];
  settings: AppSettings;
  clock: EffectiveClock;
  drivingOtLogs: DrivingOtLog[];
  drivingOtRedemptions: DrivingOtRedemption[];
  onClose: () => void;
  onStartDrivingOt: (payload: {
    driverId: DrivingOtDriverId;
    destination: string;
    note?: string;
  }) => void;
  onArriveHomeDrivingOt: (logId: string, note?: string) => void;
  onReviewDrivingOtLog: (
    logId: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ) => void;
  onDeleteDrivingOtLog: (logId: string) => void;
  onRequestDrivingOtRedemption: (payload: {
    driverId: DrivingOtDriverId;
    leaveDate: string;
    daysRequested: number;
    reason?: string;
  }) => void;
  onReviewDrivingOtRedemption: (
    redemptionId: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ) => void;
  onDeleteDrivingOtRedemption: (redemptionId: string) => void;
}

type DrivingOtSession =
  | { role: 'driver'; driverId: DrivingOtDriverId; label: string; emoji: string }
  | { role: 'manager'; label: string; emoji: string };

export const DrivingOtModal: React.FC<DrivingOtModalProps> = ({
  open,
  caregivers,
  settings,
  clock,
  drivingOtLogs,
  drivingOtRedemptions,
  onClose,
  onStartDrivingOt,
  onArriveHomeDrivingOt,
  onReviewDrivingOtLog,
  onDeleteDrivingOtLog,
  onRequestDrivingOtRedemption,
  onReviewDrivingOtRedemption,
  onDeleteDrivingOtRedemption,
}) => {
  const [session, setSession] = useState<DrivingOtSession | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinShakeKey, setPinShakeKey] = useState(0);

  useEffect(() => {
    if (open) {
      setSession(null);
      setPinValue('');
      setPinError('');
    }
  }, [open]);

  if (!open) return null;

  const handlePinComplete = (code: string) => {
    // 1. Check Manager / Creator PIN (พี่เหว่า / ผู้สร้าง)
    if (isAdminOrCreatorPin(code, settings.adminPin)) {
      const isCreator = code === CREATOR_DEFAULT_PIN;
      setSession({
        role: 'manager',
        label: isCreator ? 'ผู้สร้าง' : 'พี่เหว่า (ผู้จัดการ)',
        emoji: isCreator ? '👑' : '🌷',
      });
      setPinValue('');
      setPinError('');
      return;
    }

    // 2. Strictly allow ONLY พี่กิ๊ก (cg-kik) & พี่กุ๊ก (cg-kuk)
    const matched = caregivers.find((cg) => cg.pin === code);
    if (matched && (matched.id === 'cg-kik' || matched.id === 'cg-kuk')) {
      setSession({
        role: 'driver',
        driverId: matched.id,
        label: matched.nickname,
        emoji: matched.emoji,
      });
      setPinValue('');
      setPinError('');
      return;
    }

    // Reject kids, other caregivers (พี่เอก / พี่เกด), or wrong PINs
    setPinError(
      matched
        ? 'ขออภัย เมนู OT ขับรถ เปิดให้เข้าใช้เฉพาะ พี่กิ๊ก, พี่กุ๊ก และพี่เหว่า เท่านั้นค่ะ'
        : 'รหัส PIN ไม่ถูกต้อง หรือไม่มีสิทธิ์เข้าใช้งานหน้านี้ค่ะ'
    );
    setPinShakeKey((k) => k + 1);
    setPinValue('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end @tablet:items-center justify-center bg-[#4A2511]/45 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="driving-ot-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-3xl bg-[#FFFDFB] border-2 border-[#F9A8D4] rounded-t-3xl @tablet:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 px-4 @tablet:px-6 py-3.5 @tablet:py-4 bg-gradient-to-r from-[#FDF2F8] via-[#FFFBEB] to-[#FDF2F8] border-b border-[#FBCFE8]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white border border-[#F9A8D4] text-[#BE185D] flex items-center justify-center shrink-0">
              {session ? (
                <span className="text-xl leading-none">{session.emoji}</span>
              ) : (
                <Car className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="driving-ot-modal-title"
                className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] truncate"
              >
                {session
                  ? `${session.label} · OT ขับรถ (กระปุกสะสมชั่วโมง)`
                  : 'OT ขับรถ (กระปุกสะสมชั่วโมง)'}
              </h2>
              <p className="text-[11px] @tablet:text-xs text-[#7C4D33] tabular-nums truncate">
                {clock.dayName} {clock.thaiDateDisplay} · {clock.timeString} น.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {session && (
              <button
                type="button"
                onClick={() => {
                  setSession(null);
                  setPinValue('');
                  setPinError('');
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#FBCFE8] text-[#9D174D] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>สลับคน</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง OT ขับรถ"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-white hover:bg-[#FCE7F3] border border-[#FBCFE8] text-[#7C4D33] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 @tablet:p-6 overflow-y-auto">
          {!session ? (
            <div className="max-w-sm mx-auto py-4 space-y-5 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#FDF2F8] border-2 border-[#F9A8D4] text-[#DB2777] flex items-center justify-center mx-auto">
                <KeyRound className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511]">
                  ยืนยันตัวตนเพื่อเข้าหน้า OT ขับรถ
                </h3>
                <p className="text-xs text-[#7C4D33] leading-relaxed">
                  กรุณาใส่รหัสผ่าน (PIN 4 หลัก) ของท่าน
                  <br />
                  <span className="inline-flex items-center gap-1 text-[#9D174D] font-semibold mt-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    เข้าใช้งานได้เฉพาะผู้ได้รับอนุญาต (พี่กิ๊ก · พี่กุ๊ก · พี่เหว่า)
                  </span>
                </p>
              </div>

              <PinPad
                value={pinValue}
                shakeKey={pinShakeKey}
                onChange={(next) => {
                  setPinValue(next);
                  setPinError('');
                  if (next.length === 4) {
                    handlePinComplete(next);
                  }
                }}
                errorMessage={pinError}
              />
            </div>
          ) : (
            <DrivingOtSection
              drivingOtLogs={drivingOtLogs}
              drivingOtRedemptions={drivingOtRedemptions}
              clock={clock}
              isManager={session.role === 'manager'}
              currentDriverId={session.role === 'driver' ? session.driverId : undefined}
              reviewerLabel={session.role === 'manager' ? session.label : 'พี่เหว่า (ผู้จัดการ)'}
              onStartDriving={onStartDrivingOt}
              onArriveHome={onArriveHomeDrivingOt}
              onReviewDrivingLog={onReviewDrivingOtLog}
              onDeleteDrivingLog={onDeleteDrivingOtLog}
              onRequestRedemption={onRequestDrivingOtRedemption}
              onReviewRedemption={onReviewDrivingOtRedemption}
              onDeleteRedemption={onDeleteDrivingOtRedemption}
            />
          )}
        </div>
      </div>
    </div>
  );
};
