import React from 'react';
import { Member } from '../types/routine';

interface MemberAvatarProps {
  member: Pick<Member, 'nickname' | 'avatarUrl' | 'team' | 'gender'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MemberAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-sm',
  sm: 'w-9 h-9 text-lg',
  md: 'w-11 h-11 text-2xl',
  lg: 'w-14 h-14 text-3xl',
};

const TEAM_AVATAR_COLORS = {
  elder: 'bg-[#FCE7F3] border-[#F9A8D4]',
  senior: 'bg-[#FFF1F2] border-[#FDA4AF]',
  junior: 'bg-[#FEF9C3] border-[#FDE047]',
};

const EXACT_NICKNAME_EMOJI: Record<string, string> = {
  เสือ: '🐯',
  โบว์: '🎀',
  กวาง: '🦌',
  แบงค์: '💵',
  ใบเตย: '🌿',
  ยิ้ม: '😊',
  ฟ้า: '🌤️',
  แตงโม: '🍉',
  แน็ก: '⚡',
  ฟา: '🎵',
  เก้า: '9️⃣',
  บาส: '🏀',
  ลีโอ: '🦁',
  เพชร: '💎',
  หยก: '💚',
};

const KEYWORD_EMOJI_RULES: [string, string][] = [
  ['เสือ', '🐯'],
  ['โบว์', '🎀'],
  ['โบ', '🎀'],
  ['กวาง', '🦌'],
  ['แบงค์', '💵'],
  ['แบงก์', '💵'],
  ['ใบเตย', '🌿'],
  ['ใบ', '🍃'],
  ['ยิ้ม', '😊'],
  ['ฟ้า', '🌤️'],
  ['แตงโม', '🍉'],
  ['แน็ก', '⚡'],
  ['ฟา', '🎵'],
  ['เก้า', '9️⃣'],
  ['บาส', '🏀'],
  ['ลีโอ', '🦁'],
  ['สิงโต', '🦁'],
  ['เพชร', '💎'],
  ['หยก', '💚'],
  ['หมี', '🐻'],
  ['แมว', '🐱'],
  ['หมา', '🐶'],
  ['หมู', '🐷'],
  ['กระต่าย', '🐰'],
  ['ดาว', '⭐'],
  ['น้ำ', '💧'],
  ['มินต์', '🍃'],
  ['ส้ม', '🍊'],
  ['เค้ก', '🍰'],
  ['มิว', '🎵'],
  ['พลอย', '💎'],
  ['ทอง', '🌟'],
];

const FALLBACK_EMOJIS = ['🐻', '🐰', '🐼', '🐨', '🦊', '🐱', '🐥', '🦄'];

/**
 * Returns a consistent personal emoji matching each kid's Thai nickname.
 */
export function getMemberEmoji(nickname: string): string {
  const clean = nickname.trim();
  if (!clean) return '🐻';

  if (EXACT_NICKNAME_EMOJI[clean]) {
    return EXACT_NICKNAME_EMOJI[clean];
  }

  for (const [keyword, emoji] of KEYWORD_EMOJI_RULES) {
    if (clean.includes(keyword)) {
      return emoji;
    }
  }

  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) % FALLBACK_EMOJIS.length;
  }
  return FALLBACK_EMOJIS[Math.abs(hash) % FALLBACK_EMOJIS.length];
}

export const MemberAvatar: React.FC<MemberAvatarProps> = ({
  member,
  size = 'sm',
  className = '',
}) => {
  const emoji = getMemberEmoji(member.nickname);

  if (member.avatarUrl) {
    return (
      <img
        src={member.avatarUrl}
        alt={`โปรไฟล์ของ ${member.nickname}`}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover border-2 border-[#F9A8D4] shrink-0 bg-white ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${SIZE_CLASSES[size]} ${TEAM_AVATAR_COLORS[member.team]} rounded-full border-2 leading-none flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <span>{emoji}</span>
    </div>
  );
};
