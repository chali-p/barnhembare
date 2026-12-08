import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { AppStateData } from '../types/routine';
import { BirthdayCelebrant } from '../utils/birthdayUtils';
import { answerQuickQuestion } from '../utils/quickQaEngine';
import { ActiveScheduleContext, EffectiveClock } from '../utils/scheduleEngine';

interface QuickQaModalProps {
  open: boolean;
  state: AppStateData;
  clock: EffectiveClock;
  schedule: ActiveScheduleContext;
  birthdayCelebrants: BirthdayCelebrant[];
  onClose: () => void;
  onOpenUsageGuide?: () => void;
}

interface QaMessage {
  id: string;
  role: 'user' | 'bear';
  text: string;
  sourceLabel?: string;
  time: string;
}

const LIVE_SUGGESTIONS = [
  'วันนี้ใครซักผ้า?',
  'ตอนนี้มีปุ่มอะไรให้กดบ้าง?',
  'วันเกิดใครใกล้ที่สุด?',
  'ตอนนี้ใครถือมือถืออยู่บ้าง?',
];

export const QuickQaModal: React.FC<QuickQaModalProps> = ({
  open,
  state,
  clock,
  schedule,
  birthdayCelebrants,
  onClose,
  onOpenUsageGuide,
}) => {
  const [messages, setMessages] = useState<QaMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Combine Admin popular FAQs with helpful live-data quick questions (deduplicated)
  const popularQuestions = useMemo(() => {
    const adminPopular = state.faqItems
      .filter((f) => f.isPopular && f.question.trim())
      .map((f) => ({ id: f.id, text: f.question.trim(), isAdmin: true }));

    const seen = new Set(adminPopular.map((q) => q.text.toLowerCase()));
    const extras = LIVE_SUGGESTIONS.filter((s) => !seen.has(s.toLowerCase())).map((text, idx) => ({
      id: `live-chip-${idx}`,
      text,
      isAdmin: false,
    }));

    return [...adminPopular, ...extras];
  }, [state.faqItems]);

  const welcomeMessage = useMemo(() => {
    const bdayLine =
      birthdayCelebrants.length > 0
        ? ` วันนี้วันเกิด ${birthdayCelebrants
            .map((c) => `${c.member.nickname} (${c.age} ปี)`)
            .join(' และ ')} ด้วยนะ 🎂`
        : '';
    return `สวัสดีจ้า! น้องหมีพร้อมตอบคำถามทุกเรื่องในบ้านให้ทันทีเลยนะ${bdayLine} ลองแตะคำถามยอดฮิตด้านบน หรือพิมพ์ถามเรื่องเวลา ปุ่มเช็คอิน วันเกิด ค่าปรับ หรือสถานะมือถือของใครได้เลย 🐻`;
  }, [birthdayCelebrants]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
    }
  }, [open]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, open]);

  if (!open) return null;

  const submitQuestion = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const reply = answerQuickQuestion(trimmed, {
      state,
      clock,
      schedule,
      birthdayCelebrants,
    });

    const nowTime = clock.timeString;
    const userMsg: QaMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: trimmed,
      time: nowTime,
    };
    const bearMsg: QaMessage = {
      id: `b-${Date.now() + 1}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'bear',
      text: reply.answer,
      sourceLabel: reply.sourceLabel,
      time: nowTime,
    };

    setMessages((prev) => [...prev, userMsg, bearMsg]);
    setInputValue('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitQuestion(inputValue);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#4A2511]/40 backdrop-blur-xs flex items-end @tablet:items-center justify-center p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-qa-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-xl h-[90%] @tablet:h-[min(86%,660px)] bg-white border-2 border-[#FCE7F3] rounded-t-3xl @tablet:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#FFFBEB] via-[#FDF2F8] to-[#FCE7F3]/70 border-b border-[#FCE7F3] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl bg-white border-2 border-[#FBCFE8] flex items-center justify-center text-xl shadow-xs shrink-0"
              aria-hidden="true"
            >
              🐾
            </div>
            <div className="min-w-0">
              <h2
                id="quick-qa-title"
                className="font-display font-bold text-base sm:text-lg text-[#4A2511] truncate"
              >
                ถามไวตอบไว กับน้องหมี
              </h2>
              <p className="text-xs text-[#7C4D33] truncate">
                ตอบอัตโนมัติจากข้อมูลจริงในบ้าน · {clock.dayName} {clock.timeString} น.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenUsageGuide && (
              <button
                type="button"
                onClick={onOpenUsageGuide}
                title="เปิดคู่มือวิธีใช้งานน้องหมี (อุ้งเท้าขวา)"
                className="min-h-[38px] px-3 rounded-xl bg-white/85 hover:bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-display font-semibold text-[#047857] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">วิธีใช้ / PDF</span>
              </button>
            )}
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                title="ล้างข้อความ"
                className="min-h-[38px] px-3 rounded-xl bg-white/80 hover:bg-white border border-[#FBCFE8] text-xs font-display font-semibold text-[#7C4D33] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">เริ่มใหม่</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างถามไวตอบไว"
              className="w-10 h-10 rounded-xl bg-white/80 hover:bg-white border border-[#FBCFE8] text-[#7C4D33] hover:text-[#4A2511] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Popular Quick-Tap Questions Strip */}
        {popularQuestions.length > 0 && (
          <div className="px-4 sm:px-5 py-3 bg-[#FFFBEB]/70 border-b border-[#FCE7F3] shrink-0">
            <div className="flex items-center gap-1.5 text-[11px] font-display font-semibold text-[#9D174D] mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#EC4899]" />
              <span>คำถามยอดฮิต (แตะถามได้เลย)</span>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-[84px] overflow-y-auto pr-0.5">
              {popularQuestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => submitQuestion(item.text)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                    item.isAdmin
                      ? 'bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-[#4A2511]'
                      : 'bg-white hover:bg-[#FEF9C3] border border-[#FDE68A] text-[#7C4D33]'
                  }`}
                >
                  {item.text}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Chat History Area */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5 bg-[#FFFDF7]"
        >
          {/* Initial Bear Greeting */}
          <div className="flex items-start gap-2.5 max-w-[92%]">
            <div
              className="w-8 h-8 rounded-full bg-[#FCE7F3] border border-[#F9A8D4] flex items-center justify-center text-sm shrink-0 mt-0.5"
              aria-hidden="true"
            >
              🐻
            </div>
            <div className="bg-[#FDF2F8] border border-[#FBCFE8] rounded-2xl rounded-tl-md px-4 py-3 text-sm text-[#4A2511] leading-relaxed">
              {welcomeMessage}
            </div>
          </div>

          {messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] bg-[#F472B6] text-white rounded-2xl rounded-tr-md px-4 py-2.5 text-sm leading-relaxed shadow-xs">
                  <p>{msg.text}</p>
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex items-start gap-2.5 max-w-[92%]">
                <div
                  className="w-8 h-8 rounded-full bg-[#FCE7F3] border border-[#F9A8D4] flex items-center justify-center text-sm shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  🐻
                </div>
                <div className="bg-[#FDF2F8] border border-[#FBCFE8] rounded-2xl rounded-tl-md px-4 py-3 text-sm text-[#4A2511] leading-relaxed space-y-1.5">
                  <p className="whitespace-pre-line">{msg.text}</p>
                  {msg.sourceLabel && (
                    <div className="text-[11px] font-medium text-[#9D174D]/80 pt-1 border-t border-[#FBCFE8]/70">
                      ข้อมูลจาก: {msg.sourceLabel}
                    </div>
                  )}
                </div>
              </div>
            )
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleFormSubmit}
          className="px-4 sm:px-5 py-3.5 bg-white border-t border-[#FCE7F3] flex items-center gap-2 shrink-0"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="พิมพ์คำถาม เช่น วันนี้มีปุ่มอะไรบ้าง, เสือเกิดวันไหน..."
            className="flex-1 min-w-0 h-11 px-4 rounded-2xl border-2 border-[#FCE7F3] bg-[#FDF2F8]/40 text-sm text-[#4A2511] placeholder:text-[#7C4D33]/60 focus:outline-none focus:border-[#F472B6]"
          />
          <button
            type="submit"
            disabled={!inputValue.trim()}
            aria-label="ส่งคำถาม"
            className="h-11 px-4 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] disabled:opacity-45 disabled:hover:bg-[#F472B6] text-white font-display font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">ถามเลย</span>
          </button>
        </form>
      </div>
    </div>
  );
};
