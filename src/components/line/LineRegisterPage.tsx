import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { registerUserV2 } from '../../services/lineRichMenuFirestoreService';
import { LinePageParam, UserV2Record, UserV2Role } from '../../types/routine';
import { PinPad } from '../PinPad';

interface LineRegisterPageProps {
  onNavigatePage?: (page: LinePageParam) => void;
}

export const LineRegisterPage: React.FC<LineRegisterPageProps> = ({ onNavigatePage }) => {
  const [nickname, setNickname] = useState('');
  const [role, setRole] = useState<UserV2Role>('kid');
  const [pin, setPin] = useState('');
  const [showPinDigits, setShowPinDigits] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registeredUser, setRegisteredUser] = useState<UserV2Record | null>(null);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');

    if (!nickname.trim()) {
      setErrorMessage('กรุณากรอกชื่อเล่นของคุณก่อนลงทะเบียนนะคะ');
      return;
    }
    if (pin.length !== 4) {
      setErrorMessage('กรุณากดรหัส PIN ตัวเลข 4 หลักให้ครบถ้วนค่ะ');
      setShakeKey((k) => k + 1);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerUserV2({
        nickname: nickname.trim(),
        role,
        pin,
      });

      if (!result.ok) {
        setErrorMessage(result.message);
        if (result.reason === 'duplicate_pin') {
          setPin('');
          setShakeKey((k) => k + 1);
        }
        return;
      }

      setRegisteredUser(result.user);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForNext = () => {
    setRegisteredUser(null);
    setNickname('');
    setRole('kid');
    setPin('');
    setErrorMessage('');
  };

  if (registeredUser) {
    const isStaff = registeredUser.role === 'staff';
    return (
      <div className="rounded-3xl bg-white/95 border-2 border-[#A7F3D0] shadow-xl p-6 @tablet:p-8 text-center space-y-6">
        <div className="w-16 h-16 rounded-3xl bg-[#ECFDF5] border-2 border-[#6EE7B7] text-[#059669] flex items-center justify-center mx-auto shadow-xs">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display font-bold text-2xl text-[#065F46]">
            ลงทะเบียนสำเร็จ!
          </h2>
          <p className="text-sm text-[#5C321A]">
            บันทึกรหัสประจำตัวของคุณเรียบร้อยแล้ว กรุณาจำรหัส 4 หลักนี้ไว้ใช้เข้างานและเช็กอินผ่าน LINE นะคะ
          </p>
        </div>

        <div className="rounded-2xl bg-[#FFFDF9] border-2 border-[#FDE68A] p-5 space-y-4 text-left max-w-sm mx-auto">
          <div className="flex items-center justify-between gap-2 border-b border-[#FEF3C7] pb-3">
            <span className="text-xs text-[#7C4D33]">ชื่อเล่น</span>
            <span className="font-display font-bold text-lg text-[#4A2511]">
              {registeredUser.nickname}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-b border-[#FEF3C7] pb-3">
            <span className="text-xs text-[#7C4D33]">บทบาท</span>
            <span
              className={`font-display font-bold text-sm ${
                isStaff ? 'text-[#B45309]' : 'text-[#DB2777]'
              }`}
            >
              {isStaff ? 'ผู้ใหญ่ / พี่เลี้ยง (Staff)' : 'น้อง (Kid)'}
            </span>
          </div>
          <div className="text-center pt-1">
            <p className="text-xs text-[#7C4D33] mb-2">รหัส PIN 4 หลักของคุณ</p>
            <div className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl bg-[#FDF2F8] border-2 border-[#FBCFE8]">
              {registeredUser.pin.split('').map((digit, idx) => (
                <span
                  key={idx}
                  className="w-10 h-11 rounded-xl bg-white border border-[#F9A8D4] font-mono font-bold text-2xl text-[#DB2777] flex items-center justify-center tabular-nums"
                >
                  {digit}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 max-w-sm mx-auto pt-1">
          {onNavigatePage && (
            <button
              type="button"
              onClick={() => onNavigatePage(isStaff ? 'attendance' : 'wakeup')}
              className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {isStaff ? 'ลองเข้าหน้าลงเวลาเข้า-ออกงาน' : 'ลองเข้าหน้าเช็กอินตื่นเช้า'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleResetForNext}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FDE68A] text-[#7C4D33] font-display font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>ลงทะเบียนผู้ใช้คนถัดไป</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl bg-white/95 border-2 border-[#FBCFE8] shadow-xl p-5 @tablet:p-7 space-y-6"
    >
      {/* Header */}
      <div className="text-center space-y-1.5">
        <div className="w-14 h-14 rounded-2xl bg-[#FDF2F8] border-2 border-[#FBCFE8] text-[#DB2777] flex items-center justify-center mx-auto">
          <UserPlus className="w-7 h-7" />
        </div>
        <h1 className="font-display font-bold text-xl @tablet:text-2xl text-[#4A2511]">
          ลงทะเบียนใช้งานครั้งแรก
        </h1>
        <p className="text-xs @tablet:text-sm text-[#7C4D33]">
          ตั้งชื่อเล่น เลือกบทบาท และตั้งรหัส PIN 4 หลักสำหรับใช้งานผ่าน Rich Menu ของ LINE
        </p>
      </div>

      {/* Step 1: Nickname */}
      <div className="space-y-2">
        <label
          htmlFor="line-register-nickname"
          className="block font-display font-bold text-sm text-[#4A2511]"
        >
          1. ชื่อเล่นของคุณ
        </label>
        <input
          id="line-register-nickname"
          type="text"
          value={nickname}
          onChange={(e) => {
            setNickname(e.target.value);
            if (errorMessage) setErrorMessage('');
          }}
          maxLength={40}
          placeholder="เช่น น้องฟ้า, พี่กุ๊ก, พี่มิ้น..."
          className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-[#FFFDF9] border-2 border-[#FDE68A] focus:border-[#F472B6] focus:outline-none font-display text-base text-[#4A2511] placeholder:text-[#B5896B]"
        />
      </div>

      {/* Step 2: Role Selector */}
      <div className="space-y-2">
        <p className="font-display font-bold text-sm text-[#4A2511]">
          2. เลือกบทบาทผู้ใช้งาน
        </p>
        <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setRole('kid');
              if (errorMessage) setErrorMessage('');
            }}
            className={`min-h-[68px] p-4 rounded-2xl border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
              role === 'kid'
                ? 'bg-[#FDF2F8] border-[#DB2777] shadow-sm'
                : 'bg-white border-[#FCE7F3] hover:border-[#F9A8D4]'
            }`}
          >
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                role === 'kid'
                  ? 'bg-[#DB2777] text-white'
                  : 'bg-[#FFF5F7] text-[#DB2777]'
              }`}
            >
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-[#4A2511]">
                น้อง (Kid)
              </div>
              <div className="text-xs text-[#7C4D33]">
                เช็กอินตื่นเช้า · เบิกของใช้ · สุขภาพ
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setRole('staff');
              if (errorMessage) setErrorMessage('');
            }}
            className={`min-h-[68px] p-4 rounded-2xl border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
              role === 'staff'
                ? 'bg-[#ECFDF5] border-[#059669] shadow-sm'
                : 'bg-white border-[#D1FAE5] hover:border-[#6EE7B7]'
            }`}
          >
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                role === 'staff'
                  ? 'bg-[#059669] text-white'
                  : 'bg-[#EEF7F2] text-[#059669]'
              }`}
            >
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-[#4A2511]">
                ผู้ใหญ่ / พี่เลี้ยง (Staff)
              </div>
              <div className="text-xs text-[#7C4D33]">
                เข้า-ออกงาน · แจ้งลา · ตั้งค่า & สรุปผล
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Step 3: 4-Digit PIN */}
      <div className="space-y-3 rounded-2xl bg-[#FFFDF9] border border-[#FDE68A] p-4 @tablet:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold text-sm text-[#4A2511] flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-[#DB2777]" />
            <span>3. ตั้งรหัส PIN 4 หลัก (ไม่ซ้ำกับผู้อื่น)</span>
          </span>
          <button
            type="button"
            onClick={() => setShowPinDigits((v) => !v)}
            className="min-h-[36px] px-2.5 rounded-xl bg-white border border-[#FDE68A] text-xs font-semibold text-[#7C4D33] inline-flex items-center gap-1 cursor-pointer hover:bg-[#FFFBEB]"
          >
            {showPinDigits ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>ซ่อนตัวเลข</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>แสดงตัวเลข</span>
              </>
            )}
          </button>
        </div>

        {/* Visible PIN Preview Bar so first-time users see exact digits they are setting */}
        {showPinDigits && (
          <div className="flex items-center justify-center gap-3 py-1">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center font-mono font-bold text-xl tabular-nums ${
                  pin[idx]
                    ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]'
                    : 'border-[#FDE68A] bg-white text-[#D6B89C]'
                }`}
              >
                {pin[idx] ?? '•'}
              </div>
            ))}
          </div>
        )}

        <PinPad
          value={pin}
          onChange={(next) => {
            setPin(next);
            if (errorMessage) setErrorMessage('');
          }}
          shakeKey={shakeKey}
          label="แตะปุ่มตัวเลข 4 หลัก"
          helperText="ใช้รหัสนี้เพื่อยืนยันตัวตนในทุกปุ่มของ LINE Rich Menu"
        />
      </div>

      {/* Inline Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FFF1F2] border-2 border-[#FDA4AF] px-4 py-3 text-sm font-semibold text-[#BE123C] flex items-start gap-2.5"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] disabled:opacity-60 text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-md"
      >
        <UserPlus className="w-5 h-5 shrink-0" />
        <span>{isSubmitting ? 'กำลังบันทึกการลงทะเบียน...' : 'ยืนยันลงทะเบียนใช้งาน'}</span>
      </button>
    </form>
  );
};
