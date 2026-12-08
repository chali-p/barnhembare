import React, { useEffect, useRef, useState } from 'react';
import { Cake, Lock, RotateCcw, Sparkles, Undo2, X } from 'lucide-react';
import { BirthdayCakeDesign, CakeToppingType } from '../types/routine';
import { BirthdayCelebrant, createDefaultWhiteCake } from '../utils/birthdayUtils';
import { isAdminOrCreatorPin } from '../data/initialData';
import { BirthdayCakeGraphics } from './BirthdayCakeSvg';
import { PinPad } from './PinPad';

interface BirthdayCakeModalProps {
  open: boolean;
  celebrants: BirthdayCelebrant[];
  selectedCakeKey: string | null;
  birthdayCakes: Record<string, BirthdayCakeDesign>;
  adminPin: string;
  isAdminMode?: boolean;
  onClose: () => void;
  onSaveCake: (cakeKey: string, design: BirthdayCakeDesign) => void;
}

const BASE_COLORS: { id: string; label: string; hex: string }[] = [
  { id: 'white', label: 'ขาวเรียบ', hex: '#FFFFFF' },
  { id: 'vanilla', label: 'วานิลลา', hex: '#FEF3C7' },
  { id: 'pink', label: 'สตรอว์เบอร์รี', hex: '#FCE7F3' },
  { id: 'sky', label: 'บลูเบอร์รี', hex: '#E0F2FE' },
  { id: 'matcha', label: 'มัทฉะ', hex: '#DCFCE7' },
  { id: 'lavender', label: 'เผือก', hex: '#F3E8FF' },
  { id: 'choco', label: 'ช็อกโกแลต', hex: '#78350F' },
];

const FROSTING_COLORS: { id: string; label: string; value: string; swatch: string }[] = [
  { id: 'none', label: 'ไม่ราด', value: 'none', swatch: '#FFFFFF' },
  { id: 'cream', label: 'ครีมขาว', value: '#FFFBEB', swatch: '#FFFBEB' },
  { id: 'pink', label: 'ชมพู', value: '#F9A8D4', swatch: '#F9A8D4' },
  { id: 'choco', label: 'ช็อกโกแลต', value: '#5C321A', swatch: '#5C321A' },
  { id: 'lemon', label: 'เลมอน', value: '#FDE047', swatch: '#FDE047' },
  { id: 'sky', label: 'ฟ้ามิ้นต์', value: '#7DD3FC', swatch: '#7DD3FC' },
  { id: 'purple', label: 'ม่วงพาสเทล', value: '#D8B4FE', swatch: '#D8B4FE' },
];

const CANDLE_COLORS: { label: string; hex: string }[] = [
  { label: 'ชมพู', hex: '#F472B6' },
  { label: 'ทอง', hex: '#F59E0B' },
  { label: 'ฟ้า', hex: '#38BDF8' },
  { label: 'แดง', hex: '#EF4444' },
  { label: 'ม่วง', hex: '#A855F7' },
  { label: 'เขียว', hex: '#22C55E' },
];

const TOPPING_CHOICES: { type: CakeToppingType; emoji: string; label: string }[] = [
  { type: 'strawberry', emoji: '🍓', label: 'สตรอว์เบอร์รี' },
  { type: 'cherry', emoji: '🍒', label: 'เชอร์รี' },
  { type: 'cream', emoji: '🍦', label: 'วิปครีม' },
  { type: 'star', emoji: '⭐', label: 'ดาวทอง' },
  { type: 'heart', emoji: '💗', label: 'หัวใจ' },
  { type: 'bow', emoji: '🎀', label: 'โบว์ชมพู' },
  { type: 'blueberry', emoji: '🫐', label: 'บลูเบอร์รี' },
  { type: 'choco_chip', emoji: '🍫', label: 'ช็อกชิพ' },
];

export const BirthdayCakeModal: React.FC<BirthdayCakeModalProps> = ({
  open,
  celebrants,
  selectedCakeKey,
  birthdayCakes,
  adminPin,
  isAdminMode = false,
  onClose,
  onSaveCake,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPinStep, setIsPinStep] = useState(false);
  const [unlockedKey, setUnlockedKey] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  // Active editing draft
  const [draft, setDraft] = useState<BirthdayCakeDesign>(createDefaultWhiteCake);
  const [selectedTopping, setSelectedTopping] = useState<CakeToppingType>('strawberry');
  const svgRef = useRef<SVGSVGElement | null>(null);

  const activeCelebrant = celebrants[activeIndex] ?? celebrants[0] ?? null;
  const activeCakeKey = activeCelebrant?.cakeKey ?? '';
  const isUnlocked = isAdminMode || unlockedKey === activeCakeKey;

  useEffect(() => {
    if (!open || celebrants.length === 0) return;
    const idx = selectedCakeKey
      ? Math.max(
          0,
          celebrants.findIndex((c) => c.cakeKey === selectedCakeKey)
        )
      : 0;
    setActiveIndex(idx);
    setIsPinStep(false);
    setUnlockedKey(null);
    setPin('');
    setPinError('');
  }, [open, selectedCakeKey, celebrants]);

  useEffect(() => {
    if (!open || !activeCelebrant) return;
    const saved = birthdayCakes[activeCelebrant.cakeKey];
    setDraft(saved ? { ...saved, toppings: [...saved.toppings] } : createDefaultWhiteCake());
  }, [open, activeCelebrant, birthdayCakes]);

  useEffect(() => {
    if (!open || !isPinStep || !activeCelebrant || pin.length !== 4) return;
    if (pin === activeCelebrant.member.pin || isAdminOrCreatorPin(pin, adminPin)) {
      setUnlockedKey(activeCelebrant.cakeKey);
      setIsPinStep(false);
      setPin('');
      setPinError('');
    } else {
      setPinError(`รหัส PIN ไม่ตรงกับของ ${activeCelebrant.member.nickname}`);
      setShakeKey((k) => k + 1);
      const t = window.setTimeout(() => setPin(''), 320);
      return () => window.clearTimeout(t);
    }
  }, [pin, open, isPinStep, activeCelebrant, adminPin]);

  if (!open || !activeCelebrant) return null;

  const handleCakeCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isUnlocked || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * 100;
    const svgY = ((e.clientY - rect.top) / rect.height) * 94;

    // Only place inside cake body/top area
    if (svgX < 14 || svgX > 86 || svgY < 34 || svgY > 82) return;

    const relX = Math.max(0, Math.min(100, ((svgX - 18) / 64) * 100));
    const relY = Math.max(0, Math.min(100, ((svgY - 38) / 40) * 100));

    setDraft((prev) => ({
      ...prev,
      decoratedByOwner: true,
      toppings: [
        ...prev.toppings.slice(-24), // Cap at 25 toppings to keep cake tidy
        {
          id: `top-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: selectedTopping,
          x: Math.round(relX),
          y: Math.round(relY),
        },
      ],
    }));
  };

  const handleRemoveTopping = (toppingId: string) => {
    if (!isUnlocked) return;
    setDraft((prev) => ({
      ...prev,
      toppings: prev.toppings.filter((t) => t.id !== toppingId),
    }));
  };

  const handleSave = () => {
    onSaveCake(activeCelebrant.cakeKey, {
      ...draft,
      decoratedByOwner: true,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end @tablet:items-center justify-center bg-[#4A2511]/45 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="birthday-cake-modal-title"
    >
      <div className="w-full @tablet:max-w-xl bg-white border-2 border-[#F9A8D4] rounded-t-3xl @tablet:rounded-3xl shadow-2xl max-h-[92%] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 @tablet:px-5 py-3.5 @tablet:py-4 border-b border-[#FCE7F3] bg-[#FDF2F8]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Cake className="w-5 h-5 text-[#DB2777] shrink-0" />
            <div className="min-w-0">
              <h2
                id="birthday-cake-modal-title"
                className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] truncate"
              >
                สุขสันต์วันเกิด {activeCelebrant.member.nickname} ครบ {activeCelebrant.age} ปี!
              </h2>
              <p className="text-xs text-[#7C4D33] truncate">
                {isUnlocked
                  ? 'แตะเลือกสีและแตะบนตัวเค้กเพื่อวางของตกแต่งได้เลย (แตะของตกแต่งเพื่อลบ)'
                  : 'เค้กวันเกิดจะอยู่ตลอด 24 ชม. เจ้าของวันเกิดกดยืนยัน PIN เพื่อตกแต่งเค้กตัวเอง'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเค้กวันเกิด"
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-[#7C4D33] hover:bg-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Multi-birthday switcher if 2+ kids share the same birthday */}
        {celebrants.length > 1 && (
          <div className="px-5 pt-3 flex items-center gap-2 overflow-x-auto">
            {celebrants.map((c, idx) => (
              <button
                key={c.cakeKey}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setIsPinStep(false);
                }}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-display font-semibold cursor-pointer whitespace-nowrap ${
                  idx === activeIndex
                    ? 'bg-[#F472B6] text-white'
                    : 'bg-[#FDF2F8] text-[#7C4D33] border border-[#FBCFE8]'
                }`}
              >
                🎂 {c.member.nickname} ({c.age} ปี)
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {isPinStep && !isUnlocked ? (
            <div className="py-2 space-y-3">
              <PinPad
                value={pin}
                onChange={(v) => {
                  setPinError('');
                  setPin(v);
                }}
                errorMessage={pinError}
                shakeKey={shakeKey}
                label={`กรอกรหัส PIN ของ ${activeCelebrant.member.nickname} เพื่อตกแต่งเค้ก`}
                helperText="เฉพาะเจ้าของวันเกิด (หรือพี่เลี้ยง) เท่านั้นที่ตกแต่งเค้กนี้ได้"
              />
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setIsPinStep(false);
                    setPin('');
                    setPinError('');
                  }}
                  className="text-xs font-semibold text-[#7C4D33] hover:text-[#4A2511] cursor-pointer"
                >
                  กลับไปดูเค้ก
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Big Live Cake Preview / Interactive Tap Canvas */}
              <div className="bg-gradient-to-b from-[#FFFBEB] to-[#FDF2F8] border-2 border-[#FCE7F3] rounded-3xl p-4 flex flex-col items-center">
                <div className="w-48 h-44 @tablet:w-64 @tablet:h-60 relative select-none">
                  <svg
                    ref={svgRef}
                    viewBox="0 0 100 94"
                    onClick={handleCakeCanvasClick}
                    className={`w-full h-full drop-shadow-[0_8px_18px_rgba(244,114,182,0.18)] ${
                      isUnlocked ? 'cursor-crosshair' : ''
                    }`}
                  >
                    <BirthdayCakeGraphics
                      design={draft}
                      age={activeCelebrant.age}
                      interactive={isUnlocked}
                      onRemoveTopping={handleRemoveTopping}
                    />
                  </svg>
                </div>

                {!isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsPinStep(true);
                      setPin('');
                      setPinError('');
                    }}
                    className="mt-2 min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer shadow-sm"
                  >
                    <Lock className="w-4 h-4" />
                    <span>ตกแต่งเค้กของ {activeCelebrant.member.nickname}</span>
                  </button>
                ) : (
                  <p className="text-xs font-medium text-[#DB2777] mt-1">
                    แตะลงบนตัวเค้กเพื่อวางของตกแต่งที่เลือก · แตะที่ของตกแต่งเดิมเพื่อเอาออก
                  </p>
                )}
              </div>

              {/* Decorating Controls (visible once owner PIN or Admin unlocked) */}
              {isUnlocked && (
                <div className="space-y-4">
                  {/* Toppings palette */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-[#7C4D33]">
                        เลือกของตกแต่ง (แตะวางบนเค้ก):
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              toppings: prev.toppings.slice(0, -1),
                            }))
                          }
                          disabled={draft.toppings.length === 0}
                          className="px-2.5 py-1 rounded-lg bg-[#FDF2F8] text-[#7C4D33] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>ย้อนกลับ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraft(createDefaultWhiteCake())}
                          className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#7C4D33] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>เค้กขาวเรียบ</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 @tablet:grid-cols-4 gap-1.5">
                      {TOPPING_CHOICES.map((item) => {
                        const active = selectedTopping === item.type;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            onClick={() => setSelectedTopping(item.type)}
                            className={`min-h-[42px] px-2 py-1.5 rounded-2xl border-2 text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                              active
                                ? 'bg-[#FDF2F8] border-[#F472B6] text-[#9D174D]'
                                : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:bg-[#FFFBEB]'
                            }`}
                          >
                            <span className="text-base">{item.emoji}</span>
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Base Cake Color */}
                  <div>
                    <span className="block text-xs font-semibold text-[#7C4D33] mb-2">
                      สีเนื้อเค้ก:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {BASE_COLORS.map((c) => {
                        const active = draft.baseColor === c.hex;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setDraft((prev) => ({ ...prev, baseColor: c.hex }))}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl border-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                              active
                                ? 'border-[#F472B6] bg-[#FDF2F8] text-[#9D174D]'
                                : 'border-[#FCE7F3] bg-white text-[#4A2511]'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-[#D6C2BA] shrink-0"
                              style={{ backgroundColor: c.hex }}
                            />
                            <span>{c.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Frosting Drip Color */}
                  <div>
                    <span className="block text-xs font-semibold text-[#7C4D33] mb-2">
                      ครีมราดหน้าเค้ก:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {FROSTING_COLORS.map((f) => {
                        const active = draft.frostingColor === f.value;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({ ...prev, frostingColor: f.value }))
                            }
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl border-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                              active
                                ? 'border-[#F472B6] bg-[#FDF2F8] text-[#9D174D]'
                                : 'border-[#FCE7F3] bg-white text-[#4A2511]'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-[#D6C2BA] shrink-0"
                              style={{ backgroundColor: f.swatch }}
                            />
                            <span>{f.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Candle Color & Sprinkles */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div>
                      <span className="block text-xs font-semibold text-[#7C4D33] mb-1.5">
                        สีเทียนตัวเลขอายุ:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {CANDLE_COLORS.map((cc) => (
                          <button
                            key={cc.hex}
                            type="button"
                            onClick={() => setDraft((prev) => ({ ...prev, candleColor: cc.hex }))}
                            aria-label={`สีเทียน ${cc.label}`}
                            className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                              draft.candleColor === cc.hex
                                ? 'border-[#4A2511] scale-110'
                                : 'border-white shadow-xs'
                            }`}
                            style={{ backgroundColor: cc.hex }}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, sprinkles: !prev.sprinkles }))}
                      className={`min-h-[42px] px-4 py-2 rounded-2xl border-2 text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        draft.sprinkles
                          ? 'bg-[#FDF2F8] border-[#F472B6] text-[#9D174D]'
                          : 'bg-white border-[#FCE7F3] text-[#4A2511]'
                      }`}
                    >
                      <Sparkles className="w-4 h-4 text-[#DB2777]" />
                      <span>{draft.sprinkles ? 'โรยเกล็ดสายรุ้งแล้ว' : 'โรยเกล็ดสายรุ้ง'}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {isUnlocked && !isPinStep && (
          <div className="px-5 py-3.5 border-t border-[#FCE7F3] bg-[#FFFBEB]/60 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-2xl bg-[#FDF2F8] text-[#7C4D33] font-display font-semibold text-sm cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[42px] px-5 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-sm cursor-pointer transition-colors"
            >
              บันทึกเค้กวันเกิด
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
