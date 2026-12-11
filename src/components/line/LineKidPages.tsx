import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  HeartPulse,
  Lock,
  ShoppingBag,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  compressReceiptImageFile,
  saveHealthLogV2,
  saveMorningCheckInV2,
  saveSupplyRequestV2,
} from '../../services/lineRichMenuFirestoreService';
import { SystemSettingsV2, UserV2Record } from '../../types/routine';
import { formatThaiMonthYear } from '../../utils/caregiverLeaveEngine';
import { EffectiveClock } from '../../utils/scheduleEngine';

const THAI_DAY_NAMES_FULL = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];

function formatAllowedDaysLabel(days: number[]): string {
  if (!days || days.length === 0) return 'ยังไม่เปิดวันเช็กอิน';
  if (days.length === 7) return 'ทุกวัน (จันทร์–อาทิตย์)';
  return days.map((d) => THAI_DAY_NAMES_FULL[d] ?? '').filter(Boolean).join(', ');
}

// ---------------------------------------------------------------------------
// 1. Kid Page: Morning Wake-Up Check-In (?page=wakeup)
// ---------------------------------------------------------------------------

interface LineWakeupPageProps {
  user: UserV2Record;
  clock: EffectiveClock;
  systemSettings: SystemSettingsV2;
  onSuccessAutoReset: (title: string, subtitle?: string) => void;
}

export const LineWakeupPage: React.FC<LineWakeupPageProps> = ({
  user,
  clock,
  systemSettings,
  onSuccessAutoReset,
}) => {
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isAllowedToday = useMemo(
    () =>
      systemSettings.wakeupEnabled &&
      systemSettings.wakeupAllowedDays.includes(clock.dayOfWeek),
    [systemSettings.wakeupEnabled, systemSettings.wakeupAllowedDays, clock.dayOfWeek]
  );

  const handleConfirmWakeup = async () => {
    if (!isAllowedToday || isSaving) return;
    setIsSaving(true);
    setErrorMsg('');
    try {
      const saved = await saveMorningCheckInV2({
        userId: user.id,
        nickname: user.nickname,
        wakeUpTime: clock.timeString,
        dateKey: clock.dateKey,
        note: note.trim() || undefined,
      });
      if (!saved) {
        setErrorMsg('ไม่สามารถบันทึกเวลาตื่นเช้าได้ กรุณาลองใหม่อีกครั้งนะคะ');
        return;
      }
      onSuccessAutoReset(
        `บันทึกเช็กอินตื่นเช้าของ ${user.nickname} สำเร็จ!`,
        `เวลา ${clock.timeString} น. · ${clock.dayName} ${clock.thaiDateDisplay}`
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Clock Card */}
      <div className="rounded-3xl bg-[#FFFDF9] border-2 border-[#FDE68A] p-5 text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
          <Sun className="w-4 h-4" />
          <span>เวลาปัจจุบัน (เวลากลางอินเทอร์เน็ต)</span>
        </div>
        <div className="font-mono font-bold text-4xl text-[#4A2511] tabular-nums">
          {clock.timeString} น.
        </div>
        <p className="text-sm font-display text-[#7C4D33]">
          {clock.dayName} {clock.thaiDateDisplay}
        </p>
      </div>

      {/* Availability / Lock Check */}
      {!systemSettings.wakeupEnabled ? (
        <div className="rounded-3xl bg-[#FFF1F2] border-2 border-[#FDA4AF] p-6 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-white border border-[#FECDD3] text-[#E11D48] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h3 className="font-display font-bold text-lg text-[#9F1239]">
            ปุ่มเช็กอินตื่นเช้าปิดใช้งานชั่วคราว
          </h3>
          <p className="text-sm text-[#BE123C]">
            พี่เลี้ยงได้ปิดปุ่มเช็กอินตื่นเช้าในขณะนี้ หากมีข้อสงสัยติดต่อพี่เลี้ยงได้เลยค่ะ
          </p>
        </div>
      ) : !isAllowedToday ? (
        <div className="rounded-3xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-6 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-white border border-[#FDE68A] text-[#D97706] flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7" />
          </div>
          <h3 className="font-display font-bold text-lg text-[#92400E]">
            วันนี้ยังไม่ใช่รอบวันเช็กอินตื่นเช้า
          </h3>
          <p className="text-sm text-[#78350F]">
            วันที่เปิดให้กดเช็กอินตื่นเช้าในตอนนี้:{' '}
            <strong>{formatAllowedDaysLabel(systemSettings.wakeupAllowedDays)}</strong>
          </p>
          <button
            type="button"
            disabled
            className="w-full min-h-[60px] rounded-2xl bg-[#E5E7EB] text-[#6B7280] font-display font-bold text-base flex items-center justify-center gap-2 cursor-not-allowed"
          >
            <Lock className="w-5 h-5" />
            <span>ปุ่มเช็กอินล็อกอยู่สำหรับวันนี้</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="wakeup-note"
              className="block font-display font-bold text-sm text-[#4A2511]"
            >
              หมายเหตุเพิ่มเติม (ถ้ามี)
            </label>
            <input
              id="wakeup-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={160}
              placeholder="เช่น ตื่นอาบน้ำแต่งตัวเรียบร้อยค่ะ"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#D1FAE5] focus:border-[#059669] focus:outline-none text-sm text-[#4A2511]"
            />
          </div>

          {errorMsg && (
            <div className="rounded-2xl bg-[#FFF1F2] border border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#BE123C] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleConfirmWakeup()}
            disabled={isSaving}
            className="w-full min-h-[68px] px-6 py-4 rounded-3xl bg-[#059669] hover:bg-[#047857] active:scale-[0.99] disabled:opacity-60 text-white font-display font-bold text-lg flex items-center justify-center gap-2.5 cursor-pointer transition-all shadow-lg"
          >
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <span>{isSaving ? 'กำลังบันทึกเวลาตื่นเช้า...' : 'ยืนยันเช็กอินตื่นเช้า'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Kid Page: Supply Purchase Request (?page=shopping)
// ---------------------------------------------------------------------------

interface LineShoppingPageProps {
  user: UserV2Record;
  clock: EffectiveClock;
  systemSettings: SystemSettingsV2;
  onSuccessAutoReset: (title: string, subtitle?: string) => void;
}

export const LineShoppingPage: React.FC<LineShoppingPageProps> = ({
  user,
  clock,
  systemSettings,
  onSuccessAutoReset,
}) => {
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [estimatedPrice, setEstimatedPrice] = useState('');
  const [receiptImageUrl, setReceiptImageUrl] = useState('');
  const [note, setNote] = useState('');
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!systemSettings.shoppingEnabled) {
    return (
      <div className="rounded-3xl bg-[#FFF1F2] border-2 border-[#FDA4AF] p-6 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-white border border-[#FECDD3] text-[#E11D48] flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h3 className="font-display font-bold text-lg text-[#9F1239]">
          ปุ่มเบิกรายการซื้อของใช้ปิดใช้งานชั่วคราว
        </h3>
        <p className="text-sm text-[#BE123C]">
          พี่เลี้ยงได้ปิดการส่งคำขอเบิกซื้อของใช้ในขณะนี้ กรุณาแจ้งพี่เลี้ยงโดยตรงนะคะ
        </p>
      </div>
    );
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsCompressingPhoto(true);
    try {
      const compressed = await compressReceiptImageFile(file, 420);
      if (!compressed) {
        setErrorMsg('ไม่สามารถประมวลผลรูปภาพได้ กรุณาลองไฟล์อื่นนะคะ');
        return;
      }
      setReceiptImageUrl(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถแนบรูปภาพได้');
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isCompressingPhoto) return;
    setErrorMsg('');

    const cleanItem = itemName.trim();
    const cleanQty = quantity.trim();
    if (!cleanItem) {
      setErrorMsg('กรุณาระบุชื่อรายการของใช้ที่ต้องการเบิกซื้อค่ะ');
      return;
    }
    if (!cleanQty) {
      setErrorMsg('กรุณาระบุจำนวนของใช้ค่ะ');
      return;
    }

    const parsedPrice = estimatedPrice.trim() ? Number(estimatedPrice.trim()) : undefined;
    if (
      parsedPrice !== undefined &&
      (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 1000000)
    ) {
      setErrorMsg('กรุณาระบุราคาประมาณการเป็นตัวเลขที่ถูกต้องค่ะ');
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveSupplyRequestV2({
        userId: user.id,
        nickname: user.nickname,
        itemName: cleanItem,
        quantity: cleanQty,
        estimatedPrice: parsedPrice,
        receiptImageUrl: receiptImageUrl || undefined,
        note: note.trim() || undefined,
        dateKey: clock.dateKey,
        timeString: clock.timeString,
      });

      if (!saved) {
        setErrorMsg('ไม่สามารถส่งคำขอเบิกซื้อได้ กรุณาลองใหม่อีกครั้งนะคะ');
        return;
      }

      onSuccessAutoReset(
        `ส่งคำขอเบิก "${cleanItem}" เรียบร้อยแล้ว!`,
        `ผู้ขอ: ${user.nickname} · จำนวน: ${cleanQty}${
          parsedPrice !== undefined ? ` · ประมาณ ${parsedPrice.toLocaleString()} บ.` : ''
        }`
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="shopping-item"
          className="block font-display font-bold text-sm text-[#4A2511]"
        >
          รายการของใช้ที่ต้องการซื้อ *
        </label>
        <input
          id="shopping-item"
          type="text"
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          maxLength={120}
          placeholder="เช่น แชมพู, ยาสีฟัน, สมุดวาดเขียน, รองเท้านักเรียน..."
          className="w-full min-h-[50px] px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#FDE68A] focus:border-[#F472B6] focus:outline-none text-sm text-[#4A2511]"
        />
      </div>

      <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label
            htmlFor="shopping-qty"
            className="block font-display font-bold text-sm text-[#4A2511]"
          >
            จำนวน *
          </label>
          <input
            id="shopping-qty"
            type="text"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            maxLength={40}
            placeholder="เช่น 1 ขวด, 2 แพ็ค"
            className="w-full min-h-[50px] px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#FDE68A] focus:border-[#F472B6] focus:outline-none text-sm text-[#4A2511]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="shopping-price"
            className="block font-display font-bold text-sm text-[#4A2511]"
          >
            ราคาประมาณการ (บาท · ถ้าทราบ)
          </label>
          <input
            id="shopping-price"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={estimatedPrice}
            onChange={(e) => setEstimatedPrice(e.target.value)}
            placeholder="เช่น 120"
            className="w-full min-h-[50px] px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#FDE68A] focus:border-[#F472B6] focus:outline-none text-sm text-[#4A2511] tabular-nums"
          />
        </div>
      </div>

      {/* Optional Receipt / Photo Attachment */}
      <div className="space-y-2 rounded-2xl bg-[#FFFDF9] border border-[#FBCFE8] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold text-sm text-[#4A2511]">
            แนบรูปภาพ / ใบเสร็จ (ถ้ามี)
          </span>
          {receiptImageUrl && (
            <button
              type="button"
              onClick={() => {
                setReceiptImageUrl('');
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              className="min-h-[34px] px-2.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-xs font-semibold text-[#BE123C] inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>ลบรูป</span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />

        {receiptImageUrl ? (
          <div className="rounded-2xl overflow-hidden border border-[#FBCFE8] bg-white p-2 text-center">
            <img
              src={receiptImageUrl}
              alt="ตัวอย่างรูปภาพหรือใบเสร็จ"
              className="max-h-56 mx-auto rounded-xl object-contain"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isCompressingPhoto}
            className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-dashed border-[#F472B6] text-[#9D174D] font-display font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>
              {isCompressingPhoto
                ? 'กำลังย่อขนาดรูปภาพ...'
                : 'แตะเพื่อถ่ายรูปหรือเลือกรูปใบเสร็จ / ตัวอย่างสินค้า'}
            </span>
          </button>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="shopping-note"
          className="block font-display font-bold text-sm text-[#4A2511]"
        >
          หมายเหตุ (ถ้ามี)
        </label>
        <textarea
          id="shopping-note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          placeholder="เช่น ของหมดแล้ว ต้องการใช้ภายในสัปดาห์นี้"
          className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#FDE68A] focus:border-[#F472B6] focus:outline-none text-sm text-[#4A2511]"
        />
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-[#FFF1F2] border border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#BE123C] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isSaving || isCompressingPhoto}
        className="w-full min-h-[58px] px-6 py-3.5 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] disabled:opacity-60 text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-md"
      >
        <ShoppingBag className="w-5 h-5 shrink-0" />
        <span>{isSaving ? 'กำลังส่งคำขอเบิกซื้อ...' : 'ส่งคำขอเบิกรายการซื้อของใช้'}</span>
      </button>
    </form>
  );
};

// ---------------------------------------------------------------------------
// 3. Kid Page: Monthly Health Update (?page=health)
// ---------------------------------------------------------------------------

interface LineHealthPageProps {
  user: UserV2Record;
  clock: EffectiveClock;
  systemSettings: SystemSettingsV2;
  onSuccessAutoReset: (title: string, subtitle?: string) => void;
}

const HEALTH_QUICK_NOTES = [
  'สุขภาพแข็งแรงปกติ',
  'มีไข้ / หวัดเล็กน้อย',
  'แพ้อากาศ / คัดจมูก',
  'ปวดท้อง / ท้องเสีย',
];

export const LineHealthPage: React.FC<LineHealthPageProps> = ({
  user,
  clock,
  systemSettings,
  onSuccessAutoReset,
}) => {
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const monthKey = clock.dateKey.slice(0, 7);
  const monthLabel = formatThaiMonthYear(
    clock.dateObj.getFullYear(),
    clock.dateObj.getMonth()
  );

  const bmiPreview = useMemo(() => {
    const w = Number(weightKg);
    const h = Number(heightCm);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h < 30) return null;
    const hMeters = h / 100;
    const bmi = w / (hMeters * hMeters);
    return Math.round(bmi * 10) / 10;
  }, [weightKg, heightCm]);

  if (!systemSettings.healthEnabled) {
    return (
      <div className="rounded-3xl bg-[#FFF1F2] border-2 border-[#FDA4AF] p-6 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-white border border-[#FECDD3] text-[#E11D48] flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h3 className="font-display font-bold text-lg text-[#9F1239]">
          แบบฟอร์มอัปเดตสุขภาพปิดใช้งานชั่วคราว
        </h3>
        <p className="text-sm text-[#BE123C]">
          พี่เลี้ยงได้ปิดการบันทึกข้อมูลสุขภาพชั่วคราว กรุณาแจ้งพี่เลี้ยงโดยตรงนะคะ
        </p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg('');

    const w = Number(weightKg);
    const h = Number(heightCm);
    if (!Number.isFinite(w) || w < 1 || w > 300) {
      setErrorMsg('กรุณากรอกน้ำหนัก (กิโลกรัม) ให้ถูกต้องค่ะ');
      return;
    }
    if (!Number.isFinite(h) || h < 30 || h > 260) {
      setErrorMsg('กรุณากรอกส่วนสูง (เซนติเมตร) ให้ถูกต้องค่ะ');
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveHealthLogV2({
        userId: user.id,
        nickname: user.nickname,
        weightKg: w,
        heightCm: h,
        symptoms: symptoms.trim() || undefined,
        monthKey,
        dateKey: clock.dateKey,
        timeString: clock.timeString,
      });
      if (!saved) {
        setErrorMsg('ไม่สามารถบันทึกข้อมูลสุขภาพได้ กรุณาลองใหม่อีกครั้งนะคะ');
        return;
      }
      onSuccessAutoReset(
        `อัปเดตข้อมูลสุขภาพของ ${user.nickname} เรียบร้อยแล้ว!`,
        `ประจำเดือน ${monthLabel} · น้ำหนัก ${saved.weightKg} กก. · ส่วนสูง ${saved.heightCm} ซม.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-2xl bg-[#EEF7F2] border border-[#A7F3D0] px-4 py-3 flex items-center justify-between gap-2 text-xs @tablet:text-sm text-[#065F46]">
        <span className="font-display font-bold">รอบอัปเดตประจำเดือน</span>
        <span className="font-display font-semibold">{monthLabel}</span>
      </div>

      <div className="grid grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label
            htmlFor="health-weight"
            className="block font-display font-bold text-sm text-[#4A2511]"
          >
            น้ำหนัก (กก.) *
          </label>
          <input
            id="health-weight"
            type="number"
            inputMode="decimal"
            step="0.1"
            min={1}
            max={300}
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="เช่น 42.5"
            className="w-full min-h-[52px] px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#D1FAE5] focus:border-[#059669] focus:outline-none text-base font-mono text-[#4A2511] tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="health-height"
            className="block font-display font-bold text-sm text-[#4A2511]"
          >
            ส่วนสูง (ซม.) *
          </label>
          <input
            id="health-height"
            type="number"
            inputMode="decimal"
            step="0.1"
            min={30}
            max={260}
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            placeholder="เช่น 152"
            className="w-full min-h-[52px] px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#D1FAE5] focus:border-[#059669] focus:outline-none text-base font-mono text-[#4A2511] tabular-nums"
          />
        </div>
      </div>

      {bmiPreview !== null && (
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#FDE68A] px-4 py-2.5 flex items-center justify-between text-xs text-[#7C4D33]">
          <span>ค่าดัชนีมวลกาย (BMI) เบื้องต้น</span>
          <span className="font-mono font-bold text-sm text-[#4A2511] tabular-nums">
            {bmiPreview}
          </span>
        </div>
      )}

      <div className="space-y-2">
        <label
          htmlFor="health-symptoms"
          className="block font-display font-bold text-sm text-[#4A2511]"
        >
          อาการเจ็บป่วยหรือสุขภาพทั่วไปในช่วงเดือนนี้
        </label>
        <div className="flex flex-wrap gap-1.5">
          {HEALTH_QUICK_NOTES.map((quick) => (
            <button
              key={quick}
              type="button"
              onClick={() =>
                setSymptoms((prev) =>
                  prev.trim() ? `${prev.trim()} · ${quick}` : quick
                )
              }
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#FBCFE8] text-xs font-medium text-[#9D174D] cursor-pointer transition-colors"
            >
              + {quick}
            </button>
          ))}
        </div>
        <textarea
          id="health-symptoms"
          rows={3}
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          maxLength={400}
          placeholder="เช่น สุขภาพแข็งแรงปกติ หรือระบุอาการเจ็บป่วย/ยาที่ทาน..."
          className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border-2 border-[#D1FAE5] focus:border-[#059669] focus:outline-none text-sm text-[#4A2511]"
        />
      </div>

      {errorMsg && (
        <div className="rounded-2xl bg-[#FFF1F2] border border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#BE123C] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isSaving}
        className="w-full min-h-[58px] px-6 py-3.5 rounded-2xl bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-md"
      >
        <HeartPulse className="w-5 h-5 shrink-0" />
        <span>{isSaving ? 'กำลังบันทึกข้อมูลสุขภาพ...' : 'บันทึกข้อมูลสุขภาพประจำเดือน'}</span>
      </button>
    </form>
  );
};
