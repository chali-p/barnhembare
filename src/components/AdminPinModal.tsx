import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { CREATOR_DEFAULT_PIN } from '../data/initialData';
import { PinPad } from './PinPad';

export type AdminAccountRole = 'admin' | 'creator';

interface AdminPinModalProps {
  open: boolean;
  adminPin: string;
  mode?: 'admin' | 'creator';
  onClose: () => void;
  onSuccess: (role: AdminAccountRole) => void;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  open,
  adminPin,
  mode = 'admin',
  onClose,
  onSuccess,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (open) {
      setPin('');
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open || pin.length !== 4) return;
    if (mode === 'creator') {
      if (pin === CREATOR_DEFAULT_PIN) {
        onSuccess('creator');
        setPin('');
      } else {
        setError('รหัส PIN ผู้สร้างไม่ถูกต้อง');
        setShakeKey((k) => k + 1);
        const t = window.setTimeout(() => setPin(''), 300);
        return () => window.clearTimeout(t);
      }
      return;
    }
    if (pin === CREATOR_DEFAULT_PIN) {
      onSuccess('creator');
      setPin('');
    } else if (pin === adminPin) {
      onSuccess('admin');
      setPin('');
    } else {
      setError('รหัส PIN ผู้จัดการไม่ถูกต้อง');
      setShakeKey((k) => k + 1);
      const t = window.setTimeout(() => setPin(''), 300);
      return () => window.clearTimeout(t);
    }
  }, [pin, open, adminPin, mode, onSuccess]);

  if (!open) return null;

  const isCreatorMode = mode === 'creator';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end @tablet:items-center justify-center bg-[#4A2511]/45 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-pin-title"
    >
      <div className="w-full @tablet:max-w-md bg-white border-2 border-[#FCE7F3] rounded-t-3xl @tablet:rounded-3xl shadow-2xl max-h-[92%] flex flex-col overflow-hidden">
        <div
          className={`flex items-center justify-between px-4 @tablet:px-5 py-3.5 @tablet:py-4 border-b shrink-0 ${
            isCreatorMode
              ? 'border-[#FDE68A] bg-[#FFFBEB]'
              : 'border-[#FCE7F3] bg-[#FDF2F8]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck
              className={`w-5 h-5 shrink-0 ${
                isCreatorMode ? 'text-[#B45309]' : 'text-[#DB2777]'
              }`}
            />
            <h2 id="admin-pin-title" className="font-display font-bold text-base text-[#4A2511] truncate">
              {isCreatorMode ? 'เข้าสู่ระบบผู้สร้าง (Creator)' : 'เข้าสู่ระบบผู้จัดการ'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#7C4D33] hover:bg-white cursor-pointer shrink-0"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 @tablet:p-6 overflow-y-auto">
          <PinPad
            value={pin}
            onChange={(val) => {
              setError('');
              setPin(val);
            }}
            errorMessage={error}
            shakeKey={shakeKey}
            label={isCreatorMode ? 'กรอกรหัส PIN ของผู้สร้าง' : 'กรอกรหัส PIN ของผู้จัดการ'}
            helperText={
              isCreatorMode
                ? 'สำหรับผู้สร้างระบบ (กล้อง & ซิงก์ Sheet และการตั้งค่าทั้งหมด)'
                : 'สำหรับตั้งค่าสิทธิ์ปุ่ม สมาชิก โหมดวัน และดูรายงาน'
            }
          />
        </div>
      </div>
    </div>
  );
};
