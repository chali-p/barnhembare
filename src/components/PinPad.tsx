import React, { useEffect } from 'react';
import { Delete } from 'lucide-react';

interface PinPadProps {
  value: string;
  onChange: (next: string) => void;
  errorMessage?: string;
  shakeKey?: number;
  label?: string;
  helperText?: string;
}

export const PinPad: React.FC<PinPadProps> = ({
  value,
  onChange,
  errorMessage,
  shakeKey = 0,
  label = 'กรอกรหัส PIN 4 หลัก',
  helperText,
}) => {
  const handleDigit = (digit: string) => {
    if (value.length >= 4) return;
    onChange(value + digit);
  };

  const handleDelete = () => {
    if (value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    onChange('');
  };

  // Support physical keyboard typing on iPad/desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        if (value.length < 4) onChange(value + e.key);
      } else if (e.key === 'Backspace') {
        if (value.length > 0) onChange(value.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [value, onChange]);

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="w-full max-w-[300px] mx-auto select-none">
      <div className="text-center mb-4">
        <p className="font-display font-semibold text-base text-[#4A2511]">{label}</p>
        {helperText && <p className="text-xs text-[#7C4D33] mt-1">{helperText}</p>}
      </div>

      {/* 4 Masked PIN Dots */}
      <div
        key={shakeKey}
        className={`flex items-center justify-center gap-4 mb-3 ${errorMessage ? 'animate-shake' : ''}`}
      >
        {[0, 1, 2, 3].map((idx) => {
          const filled = idx < value.length;
          return (
            <div
              key={idx}
              className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center transition-all duration-150 ${
                errorMessage
                  ? 'border-[#E11D48] bg-[#FFF1F2]'
                  : filled
                  ? 'border-[#F472B6] bg-[#FDF2F8]'
                  : 'border-[#FCE7F3] bg-white'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full transition-transform duration-150 ${
                  filled ? 'bg-[#DB2777] scale-100' : 'bg-[#FCE7F3] scale-75'
                }`}
              />
            </div>
          );
        })}
      </div>

      {/* Error Message */}
      <div className="min-h-[22px] text-center mb-3">
        {errorMessage && (
          <p className="text-xs font-semibold text-[#BE123C]">{errorMessage}</p>
        )}
      </div>

      {/* Numeric Touch Keypad (56px touch targets) */}
      <div className="grid grid-cols-3 gap-2.5">
        {digits.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => handleDigit(d)}
            className="h-14 rounded-2xl bg-[#FDF2F8] hover:bg-[#FCE7F3] active:scale-95 border border-[#FBCFE8] font-mono font-semibold text-xl text-[#4A2511] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
          >
            {d}
          </button>
        ))}

        <button
          type="button"
          onClick={handleClear}
          className="h-14 rounded-2xl bg-[#FFFBEB] hover:bg-[#FEF3C7] active:scale-95 border border-[#FDE68A] text-xs font-semibold text-[#7C4D33] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
        >
          ล้าง
        </button>

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="h-14 rounded-2xl bg-[#FDF2F8] hover:bg-[#FCE7F3] active:scale-95 border border-[#FBCFE8] font-mono font-semibold text-xl text-[#4A2511] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
        >
          0
        </button>

        <button
          type="button"
          onClick={handleDelete}
          aria-label="ลบตัวเลข"
          className="h-14 rounded-2xl bg-[#FFFBEB] hover:bg-[#FEF3C7] active:scale-95 border border-[#FDE68A] flex items-center justify-center text-[#7C4D33] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6]"
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
