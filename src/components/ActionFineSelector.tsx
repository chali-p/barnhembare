import React from 'react';
import { AlertTriangle, Coins, ShieldAlert } from 'lucide-react';
import { ActionPenaltyType } from '../types/routine';
import { addMinutesToHHMM, resolveActionPenaltyType } from '../utils/scheduleEngine';

interface ActionFineSelectorProps {
  enabled: boolean;
  penaltyType?: ActionPenaltyType;
  fineStartTime: string;
  perMinute: number;
  cap: number;
  buttonStartTime?: string;
  buttonEndTime?: string;
  isAlwaysAvailable?: boolean;
  onChange: (next: {
    enabled: boolean;
    penaltyType: ActionPenaltyType;
    fineStartTime: string;
    perMinute: number;
    cap: number;
  }) => void;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export const ActionFineSelector: React.FC<ActionFineSelectorProps> = ({
  enabled,
  penaltyType,
  fineStartTime,
  perMinute,
  cap,
  buttonStartTime,
  buttonEndTime,
  isAlwaysAvailable = false,
  onChange,
}) => {
  const activePenaltyType = resolveActionPenaltyType(enabled, penaltyType);
  const isEnabled = activePenaltyType !== 'none';
  const safePerMin = Math.min(500, Math.max(1, Math.round(perMinute || 5)));
  const safeCap = Math.min(5000, Math.max(0, Math.round(cap || 0)));
  const validFineTime = /^[0-2][0-9]:[0-5][0-9]$/.test(fineStartTime)
    ? fineStartTime
    : buttonEndTime && /^[0-2][0-9]:[0-5][0-9]$/.test(buttonEndTime)
    ? buttonEndTime
    : '07:21';

  const windowStatus = (() => {
    if (!isEnabled || isAlwaysAvailable || !buttonStartTime || !buttonEndTime) {
      return 'ok' as const;
    }
    if (
      !/^[0-2][0-9]:[0-5][0-9]$/.test(buttonStartTime) ||
      !/^[0-2][0-9]:[0-5][0-9]$/.test(buttonEndTime)
    ) {
      return 'ok' as const;
    }
    const s = toMinutes(buttonStartTime);
    const e = toMinutes(buttonEndTime);
    const f = toMinutes(validFineTime);

    const isSameDay = s <= e;
    const isInsideWindow = isSameDay ? f >= s && f <= e : f >= s || f <= e;
    if (!isInsideWindow) return 'outside' as const;
    if (f === e) return 'at_close' as const;
    return 'ok' as const;
  })();

  const firstMinFine = safeCap > 0 ? Math.min(safePerMin, safeCap) : safePerMin;
  const secondMinFine = safeCap > 0 ? Math.min(safePerMin * 2, safeCap) : safePerMin * 2;
  const timeActionLabel =
    activePenaltyType === 'free_day' ? 'เริ่มหักวันฟรีเดย์' : 'เริ่มปรับเงิน';

  const emit = (nextType: ActionPenaltyType, overrides?: Partial<{ time: string; perMin: number; cap: number }>) => {
    onChange({
      enabled: nextType !== 'none',
      penaltyType: nextType,
      fineStartTime: overrides?.time ?? validFineTime,
      perMinute: overrides?.perMin ?? safePerMin,
      cap: overrides?.cap ?? safeCap,
    });
  };

  return (
    <div className="rounded-xl bg-white/95 border border-[#FBCFE8] p-3 space-y-2.5">
      <div className="space-y-2">
        <span className="text-[11px] font-display font-bold text-[#4A2511] inline-flex items-center gap-1.5">
          {activePenaltyType === 'free_day' ? (
            <ShieldAlert className="w-3.5 h-3.5 text-[#BE123C] shrink-0" />
          ) : (
            <Coins className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
          )}
          <span>บทลงโทษเมื่อกดสาย (แยกจากเวลาปิดปุ่ม)</span>
        </span>

        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-[#FDF2F8] border border-[#FBCFE8]">
          <button
            type="button"
            onClick={() => emit('none')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer text-center ${
              activePenaltyType === 'none'
                ? 'bg-[#7C4D33] text-white'
                : 'text-[#7C4D33] hover:text-[#4A2511]'
            }`}
          >
            ไม่ปรับ/ไม่หัก
          </button>
          <button
            type="button"
            onClick={() => emit('money')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer text-center ${
              activePenaltyType === 'money'
                ? 'bg-[#D97706] text-white'
                : 'text-[#B45309] hover:bg-white/70'
            }`}
          >
            ปรับเงินสาย
          </button>
          <button
            type="button"
            onClick={() => emit('free_day')}
            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer text-center ${
              activePenaltyType === 'free_day'
                ? 'bg-[#BE123C] text-white'
                : 'text-[#9F1239] hover:bg-white/70'
            }`}
          >
            หักวันฟรีเดย์
          </button>
        </div>
      </div>

      {activePenaltyType === 'none' ? (
        <p className="text-[11px] text-[#7C4D33]">
          ปุ่มคำสั่งนี้ยังไม่คิดค่าปรับหรือหักวันฟรีเดย์อัตโนมัติ (เลือก &quot;ปรับเงินสาย&quot; หรือ &quot;หักวันฟรีเดย์&quot; เพื่อตั้งเวลาแยกจากเวลาปิดปุ่มได้)
        </p>
      ) : (
        <div className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
              {activePenaltyType === 'free_day'
                ? 'เริ่มหักวันฟรีเดย์ตั้งแต่เวลา (ไม่หักเงิน)'
                : 'เริ่มปรับเงินตั้งแต่เวลา'}
            </label>
            <input
              type="time"
              value={validFineTime}
              onChange={(e) => {
                if (!e.target.value) return;
                emit(activePenaltyType, { time: e.target.value });
              }}
              className={`w-full h-9 px-3 rounded-xl font-mono font-semibold text-xs text-[#4A2511] focus:outline-none ${
                activePenaltyType === 'free_day'
                  ? 'bg-[#FFF1F2] border border-[#FDA4AF] focus:border-[#BE123C]'
                  : 'bg-[#FFFBEB] border border-[#FCD34D] focus:border-[#D97706]'
              }`}
            />
          </div>

          {activePenaltyType === 'money' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                  ปรับนาทีละ (บาท)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={safePerMin}
                  onChange={(e) => {
                    const val = Math.min(500, Math.max(1, Number(e.target.value) || 1));
                    emit('money', { perMin: val });
                  }}
                  className="w-full h-9 px-2.5 rounded-xl bg-white border border-[#FBCFE8] font-mono font-semibold text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#7C4D33] mb-1">
                  เพดานสูงสุด (0 = ไม่จำกัด)
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={safeCap}
                  onChange={(e) => {
                    const raw = e.target.value === '' ? 0 : Number(e.target.value);
                    const val = Math.min(5000, Math.max(0, Number.isFinite(raw) ? raw : 0));
                    emit('money', { cap: val });
                  }}
                  className="w-full h-9 px-2.5 rounded-xl bg-white border border-[#FBCFE8] font-mono font-semibold text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                />
              </div>
            </div>
          )}

          {windowStatus === 'outside' && buttonEndTime && (
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FCD34D] px-2.5 py-2 text-[11px] text-[#92400E] flex items-start gap-1.5 leading-snug">
              <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
              <span>
                เวลา{timeActionLabel} ({validFineTime} น.) อยู่นอกช่วงเปิดปุ่ม ({buttonStartTime}–{buttonEndTime} น.) กรุณาตั้งเวลาปิดปุ่มให้ช้ากว่า {validFineTime} น. เพื่อให้กดช่วงสายได้
              </span>
            </div>
          )}

          {windowStatus === 'at_close' && buttonEndTime && (
            <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-2 text-[11px] text-[#78350F] flex items-start gap-1.5 leading-snug">
              <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
              <span>
                เวลา{timeActionLabel} ({validFineTime} น.) ตรงกับเวลาปิดปุ่มพอดี — แนะนำตั้งเวลาปิดปุ่มให้ช้ากว่าเวลา{timeActionLabel} (เช่น {addMinutesToHHMM(validFineTime, 4)} น.) เพื่อให้กดช่วงสายได้
              </span>
            </div>
          )}

          {activePenaltyType === 'free_day' ? (
            <p className="text-[11px] text-[#7C4D33] leading-relaxed">
              <span className="font-semibold text-[#9F1239]">ตัวอย่างการลงโทษ: </span>
              กดก่อน {validFineTime} น. = <span className="font-semibold text-[#047857]">ไม่หักวันฟรีเดย์</span> · กดตั้งแต่{' '}
              {validFineTime} น. ขึ้นไป ={' '}
              <span className="font-semibold text-[#BE123C]">ติดโทษหักวันฟรีเดย์วันเสาร์ (ไม่หักเงิน 0 บ.)</span>
              {!isAlwaysAvailable && buttonEndTime ? ` · ปุ่มปิดเวลา ${buttonEndTime} น.` : ''}
            </p>
          ) : (
            <p className="text-[11px] text-[#7C4D33] leading-relaxed">
              <span className="font-semibold text-[#92400E]">ตัวอย่างการคิดเงิน: </span>
              กดก่อน {validFineTime} น. = <span className="font-semibold text-[#047857]">0 บ.</span> · กด{' '}
              {validFineTime} น. = <span className="font-semibold text-[#BE123C]">{firstMinFine} บ.</span> · กด{' '}
              {addMinutesToHHMM(validFineTime, 1)} น. ={' '}
              <span className="font-semibold text-[#BE123C]">{secondMinFine} บ.</span>
              {safeCap > 0 ? ` (เพดานไม่เกิน ${safeCap} บ.)` : ' (ไม่จำกัดเพดาน)'}
              {!isAlwaysAvailable && buttonEndTime ? ` · ปุ่มปิดเวลา ${buttonEndTime} น.` : ''}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
