import React from 'react';
import { BirthdayCakeDesign } from '../types/routine';
import { BirthdayCelebrant, createDefaultWhiteCake } from '../utils/birthdayUtils';
import { BirthdayCakeSvg } from './BirthdayCakeSvg';

interface BirthdayCakeFollowerProps {
  celebrants: BirthdayCelebrant[];
  birthdayCakes: Record<string, BirthdayCakeDesign>;
  onOpenCakeModal: (cakeKey: string) => void;
}

/**
 * Persistent floating birthday cake indicator that follows across EVERY page
 * (both Kids screen and Admin panel) for the entire 24 hours of a member's birthday.
 */
export const BirthdayCakeFollower: React.FC<BirthdayCakeFollowerProps> = ({
  celebrants,
  birthdayCakes,
  onOpenCakeModal,
}) => {
  if (celebrants.length === 0) return null;

  const primary = celebrants[0];
  const design = birthdayCakes[primary.cakeKey] ?? createDefaultWhiteCake();
  const namesLabel =
    celebrants.length === 1
      ? `วันเกิด ${primary.member.nickname} (${primary.age} ปี)`
      : `วันเกิด ${celebrants.map((c) => c.member.nickname).join(' & ')}`;

  return (
    <button
      type="button"
      onClick={() => onOpenCakeModal(primary.cakeKey)}
      aria-label={`เปิดเค้กวันเกิด ${namesLabel}`}
      className="fixed bottom-3 right-3 @tablet:bottom-4 @tablet:right-4 z-40 group flex items-center gap-2 @tablet:gap-2.5 pl-2 pr-3 @tablet:pl-2.5 @tablet:pr-4 py-1.5 @tablet:py-2 rounded-3xl bg-white/95 hover:bg-[#FDF2F8] border-2 border-[#F9A8D4] shadow-[0_10px_28px_rgba(244,114,182,0.25)] transition-all hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer max-w-[calc(100%-24px)]"
    >
      <div className="w-9 h-9 @tablet:w-11 @tablet:h-11 shrink-0">
        <BirthdayCakeSvg design={design} age={primary.age} />
      </div>
      <div className="text-left leading-tight min-w-0">
        <div className="font-display font-bold text-xs @tablet:text-sm text-[#4A2511] truncate">
          {namesLabel}
        </div>
        <div className="text-[11px] font-medium text-[#DB2777] truncate">
          แตะเพื่อดู / ตกแต่งเค้ก
        </div>
      </div>
    </button>
  );
};
