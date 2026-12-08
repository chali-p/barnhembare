import React, { useMemo } from 'react';
import { CalendarClock, Check, RotateCcw, Sparkles, X } from 'lucide-react';
import { FestivalThemeOverride } from '../types/routine';
import {
  getFestivalThemeById,
  getUpcomingFestivalsPreview,
  resolveActiveBearFestival,
} from '../utils/bearFestivals';

interface FestivalThemeModalProps {
  open: boolean;
  dateKey: string;
  currentOverride: FestivalThemeOverride;
  onSelectOverride: (next: FestivalThemeOverride) => void;
  onClose: () => void;
}

export const FestivalThemeModal: React.FC<FestivalThemeModalProps> = ({
  open,
  dateKey,
  currentOverride,
  onSelectOverride,
  onClose,
}) => {
  const resolved = useMemo(
    () => resolveActiveBearFestival(dateKey, currentOverride),
    [dateKey, currentOverride]
  );

  const upcomingList = useMemo(() => getUpcomingFestivalsPreview(dateKey), [dateKey]);
  const normalTheme = useMemo(() => getFestivalThemeById('normal'), []);

  if (!open) return null;

  const handlePick = (next: FestivalThemeOverride) => {
    onSelectOverride(next);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1D2D26]/45 backdrop-blur-xs flex items-end @tablet:items-center justify-center p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="festival-theme-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-2xl max-h-[90dvh] bg-white border-2 rounded-t-3xl @tablet:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        style={{ borderColor: resolved.theme.palette.cardBorderHex }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{
            background: resolved.theme.palette.canvasGradient,
            borderColor: resolved.theme.palette.dividerHex,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl bg-white border flex items-center justify-center text-2xl shrink-0 shadow-xs"
              style={{ borderColor: resolved.theme.palette.cardBorderHex }}
              aria-hidden="true"
            >
              {resolved.theme.emoji}
            </div>
            <div className="min-w-0">
              <h2
                id="festival-theme-modal-title"
                className="font-display font-bold text-base @tablet:text-lg text-[#1D2D26] truncate"
              >
                ธีมเทศกาลหน้าแรก &amp; สีพื้นหลัง
              </h2>
              <p className="text-xs text-[#52645B] truncate">
                เลือกเปิดธีมล่วงหน้าก่อนวันเทศกาลจริง หรือตั้งให้อัตโนมัติตามปฏิทินได้
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเลือกธีมเทศกาล"
            className="min-h-[42px] min-w-[42px] rounded-2xl bg-white/90 hover:bg-white border border-[#E2EFE8] text-[#1D2D26] flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 @tablet:p-5 space-y-4 bg-[#FAFCFB]">
          {/* Active Mode Summary + Auto Reset */}
          <div
            className="rounded-2xl border-2 p-3.5 @tablet:p-4 flex flex-wrap items-center justify-between gap-3 bg-white"
            style={{ borderColor: resolved.theme.palette.cardBorderHex }}
          >
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-display font-semibold text-[#52645B] flex items-center gap-1.5">
                <Sparkles
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: resolved.theme.palette.primaryTextHex }}
                />
                <span>
                  {resolved.isManualOverride
                    ? 'กำลังใช้ธีมที่เลือกไว้ล่วงหน้า (ทุกเครื่องในบ้านเห็นตรงกัน)'
                    : 'กำลังใช้โหมดอัตโนมัติตามวันจริง'}
                </span>
              </div>
              <div className="font-display font-bold text-sm @tablet:text-base text-[#1D2D26]">
                {resolved.theme.emoji} {resolved.theme.name}{' '}
                <span className="font-normal text-xs text-[#52645B]">
                  ({resolved.theme.dateWindowLabel})
                </span>
              </div>
              {resolved.theme.greeting && (
                <p className="text-xs text-[#52645B]">{resolved.theme.greeting}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => handlePick('auto')}
              className={`min-h-[42px] px-3.5 py-2 rounded-2xl text-xs font-display font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer shrink-0 ${
                currentOverride === 'auto'
                  ? 'text-white border-transparent'
                  : 'bg-white hover:bg-[#F4FAF7] text-[#1D2D26] border-[#CBD5E1]'
              }`}
              style={
                currentOverride === 'auto'
                  ? { backgroundColor: resolved.theme.palette.primaryBgHex }
                  : undefined
              }
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>อัตโนมัติ (วันนี้: {resolved.autoTheme.emoji} {resolved.autoTheme.shortName})</span>
            </button>
          </div>

          {/* Upcoming & All Festivals Grid */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-[#1D2D26] flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-[#52645B]" />
                <span>เลือกธีมเทศกาลล่วงหน้า (เรียงจากเทศกาลที่ใกล้ที่สุด)</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2.5">
              {upcomingList.map(({ theme, daysUntil, statusLabel }) => {
                const isSelected =
                  currentOverride === theme.id ||
                  (currentOverride === 'auto' && resolved.autoTheme.id === theme.id);
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handlePick(theme.id)}
                    className={`group text-left rounded-2xl border-2 p-3 transition-all cursor-pointer flex items-center gap-3 bg-white hover:shadow-sm ${
                      isSelected ? 'ring-2 ring-offset-1' : ''
                    }`}
                    style={{
                      borderColor: isSelected
                        ? theme.palette.primaryBgHex
                        : theme.palette.cardBorderHex,
                      ['--tw-ring-color' as string]: isSelected
                        ? theme.palette.primaryBgHex
                        : undefined,
                    }}
                  >
                    {/* Gradient + Color Swatch Preview */}
                    <div
                      className="w-14 h-14 rounded-2xl border flex flex-col items-center justify-center shrink-0 relative overflow-hidden"
                      style={{
                        background: theme.palette.canvasGradient,
                        borderColor: theme.palette.cardBorderHex,
                      }}
                    >
                      <span className="text-2xl leading-none">{theme.emoji}</span>
                      <span
                        className="absolute bottom-0 inset-x-0 h-2"
                        style={{ backgroundColor: theme.palette.primaryBgHex }}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm text-[#1D2D26] truncate">
                          {theme.name}
                        </span>
                        {isSelected && (
                          <span
                            className="w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0"
                            style={{ backgroundColor: theme.palette.primaryBgHex }}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[#52645B] tabular-nums">
                        <span>{theme.dateWindowLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className="font-semibold"
                          style={{
                            color:
                              daysUntil === 0
                                ? theme.palette.primaryTextHex
                                : theme.palette.accentTextHex,
                          }}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: theme.palette.primaryBgHex }}
                          title="สีหลัก"
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: theme.palette.cardBorderHex }}
                          title="สีขอบ"
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: theme.palette.softBgHex }}
                          title="สีพื้นรอง"
                        />
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Normal Default Theme Option */}
              <button
                type="button"
                onClick={() => handlePick('normal')}
                className={`group text-left rounded-2xl border-2 p-3 transition-all cursor-pointer flex items-center gap-3 bg-white hover:shadow-sm ${
                  currentOverride === 'normal' ? 'ring-2 ring-offset-1' : ''
                }`}
                style={{
                  borderColor:
                    currentOverride === 'normal'
                      ? normalTheme.palette.primaryBgHex
                      : normalTheme.palette.cardBorderHex,
                  ['--tw-ring-color' as string]:
                    currentOverride === 'normal'
                      ? normalTheme.palette.primaryBgHex
                      : undefined,
                }}
              >
                <div
                  className="w-14 h-14 rounded-2xl border flex flex-col items-center justify-center shrink-0 relative overflow-hidden"
                  style={{
                    background: normalTheme.palette.canvasGradient,
                    borderColor: normalTheme.palette.cardBorderHex,
                  }}
                >
                  <span className="text-2xl leading-none">{normalTheme.emoji}</span>
                  <span
                    className="absolute bottom-0 inset-x-0 h-2"
                    style={{ backgroundColor: normalTheme.palette.primaryBgHex }}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-[#1D2D26] truncate">
                      {normalTheme.name} (สีบ้านน้องหมีปกติ)
                    </span>
                    {currentOverride === 'normal' && (
                      <span
                        className="w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: normalTheme.palette.primaryBgHex }}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#52645B]">
                    โทนเขียวมิ้นท์–ชมพูพาสเทล ไม่มีพร็อพเทศกาล
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
