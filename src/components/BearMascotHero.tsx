import React from 'react';
import { motion } from 'motion/react';
import { BirthdayCakeDesign, FestivalThemeOverride } from '../types/routine';
import { resolveActiveBearFestival } from '../utils/bearFestivals';
import { BirthdayCelebrant, createDefaultWhiteCake } from '../utils/birthdayUtils';
import { EffectiveClock } from '../utils/scheduleEngine';
import { BearHeadAndPropsCostume, BearNeckCostume } from './BearFestivalCostume';
import { BirthdayCakeGraphics } from './BirthdayCakeSvg';

export interface BearMascotSvgProps {
  clock: EffectiveClock;
  isExpanded: boolean;
  birthdayCelebrants: BirthdayCelebrant[];
  birthdayCakes: Record<string, BirthdayCakeDesign>;
  festivalOverride?: FestivalThemeOverride;
  compact?: boolean;
  onTummyClick: () => void;
  onOpenQuickQa: () => void;
  onOpenUsageGuide: () => void;
  onOpenBirthdayCake: (cakeKey: string) => void;
  onOpenCaregiverModal: () => void;
  onOpenFestivalPicker: () => void;
  onSecretMockTimeTrigger: () => void;
  onSecretAdminTrigger: () => void;
}

export const BearMascotSvg: React.FC<BearMascotSvgProps> = ({
  clock,
  isExpanded,
  birthdayCelebrants,
  birthdayCakes,
  festivalOverride,
  compact = false,
  onTummyClick,
  onOpenQuickQa,
  onOpenUsageGuide,
  onOpenBirthdayCake,
  onOpenCaregiverModal,
  onOpenFestivalPicker,
  onSecretMockTimeTrigger,
  onSecretAdminTrigger,
}) => {
  const showAnnouncement = isExpanded;
  const isActionsOpen = isExpanded;
  const festival = resolveActiveBearFestival(clock.dateKey, festivalOverride).theme;
  const primaryBirthday = birthdayCelebrants[0] ?? null;
  const primaryCakeDesign = primaryBirthday
    ? birthdayCakes[primaryBirthday.cakeKey] ?? createDefaultWhiteCake()
    : null;

  const hasHeadpiece = Boolean(primaryBirthday) || festival.id !== 'normal';

  return (
    <svg
      viewBox={hasHeadpiece ? '8 -36 204 252' : '34 20 152 192'}
      className={`w-full h-full ${
        compact
          ? 'drop-shadow-[0_4px_10px_rgba(124,77,51,0.16)]'
          : 'drop-shadow-[0_14px_28px_rgba(124,77,51,0.18)]'
      }`}
      role="img"
      aria-label={`น้องหมีประจำบ้าน (${
        primaryBirthday
          ? `วันเกิด ${primaryBirthday.member.nickname} อายุ ${primaryBirthday.age} ปี`
          : festival.name
      }) นั่งอยู่ แตะที่ท้องเพื่อเปิด/ปิดปุ่มคำสั่ง แตะหูซ้ายเพื่อเปลี่ยนธีมเทศกาล แตะอุ้งเท้าขวาเพื่อเปิดวิธีใช้`}
    >

                {/* Soft festival-tinted cushion shadow underneath sitting bear */}
                <ellipse
                  cx="110"
                  cy="196"
                  rx="68"
                  ry="12"
                  fill={festival.id === 'normal' ? '#FCE7F3' : festival.palette.cardBorderHex}
                  opacity={festival.id === 'normal' ? 1 : 0.45}
                />

                {/* INTERACTIVE LEFT EAR — Opens Festival Theme Pre-Selector */}
                <g
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFestivalPicker();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenFestivalPicker();
                    }
                  }}
                  aria-label={`เปลี่ยนธีมเทศกาลหน้าแรก (หูซ้ายของน้องหมี · ปัจจุบัน: ${festival.name})`}
                  className="cursor-pointer group focus:outline-none"
                >
                  <title>หูซ้ายน้องหมี: เปลี่ยนธีมเทศกาลหน้าแรก (เลือกเปิดก่อนวันเทศกาลได้)</title>
                  <circle cx="66" cy="48" r="22" fill="#C68B59" stroke="#7C4D33" strokeWidth="3.5" />
                  <circle
                    cx="66"
                    cy="48"
                    r="11"
                    fill="#FBCFE8"
                    className="transition-colors duration-150 group-hover:fill-[#F9A8D4]"
                  />
                  <circle cx="66" cy="48" r="24" fill="transparent" />
                </g>

                {/* Right Ear */}
                <circle cx="154" cy="48" r="22" fill="#C68B59" stroke="#7C4D33" strokeWidth="3.5" />
                <circle cx="154" cy="48" r="11" fill="#FBCFE8" />

                {/* Sitting Body (rounded chubby torso) */}
                <ellipse cx="110" cy="152" rx="52" ry="44" fill="#C68B59" stroke="#7C4D33" strokeWidth="3.5" />

                {/* INTERACTIVE BEAR TUMMY — Tap 1: Announcement + Action buttons, Tap 2: Close */}
                <g
                  onClick={(e) => {
                    e.stopPropagation();
                    onTummyClick();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onTummyClick();
                    }
                  }}
                  aria-label="แตะที่ท้องน้องหมี เพื่อเปิดประกาศและปุ่มกำหนดเวลากิจกรรมที่ต้องทำ"
                  aria-expanded={showAnnouncement}
                  className="cursor-pointer group focus:outline-none"
                >
                  <title>ท้องน้องหมี (น้องๆ & พี่เลี้ยง): เปิด/ปิดประกาศและปุ่มกิจกรรมที่ต้องทำ</title>
                  <ellipse
                    cx="110"
                    cy="156"
                    rx="33"
                    ry="28"
                    fill={showAnnouncement ? '#FDF2F8' : '#FFFBEB'}
                    stroke={isActionsOpen ? '#DB2777' : showAnnouncement ? '#F472B6' : '#FBCFE8'}
                    strokeWidth={showAnnouncement ? '3' : '2.2'}
                    className="transition-colors duration-150 group-hover:fill-[#FDF2F8] group-hover:stroke-[#F472B6]"
                  />
                  {/* Subtle cute pink heart button icon on tummy */}
                  <path
                    d="M110 165 C110 165 98 157.5 98 150.5 C98 146.8 101 144 104.5 144 C106.9 144 108.9 145.3 110 147.2 C111.1 145.3 113.1 144 115.5 144 C119 144 122 146.8 122 150.5 C122 157.5 110 165 110 165 Z"
                    fill={isActionsOpen ? '#DB2777' : showAnnouncement ? '#EC4899' : '#F472B6'}
                    className="transition-transform duration-150 origin-[110px_154px] group-hover:scale-110 group-active:scale-95"
                  />
                </g>

                {/* Little sitting arms resting gently */}
                <ellipse
                  cx="66"
                  cy="144"
                  rx="15"
                  ry="24"
                  transform="rotate(24 66 144)"
                  fill="#C68B59"
                  stroke="#7C4D33"
                  strokeWidth="3.5"
                  className="pointer-events-none"
                />
                <ellipse
                  cx="154"
                  cy="144"
                  rx="15"
                  ry="24"
                  transform="rotate(-24 154 144)"
                  fill="#C68B59"
                  stroke="#7C4D33"
                  strokeWidth="3.5"
                  className="pointer-events-none"
                />

                {/* INTERACTIVE LEFT HIND PAW — Opens Quick Q&A ("ถามไวตอบไว") */}
                <g
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenQuickQa();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenQuickQa();
                    }
                  }}
                  aria-label="ถามไวตอบไว กับน้องหมี (ขาซ้าย / อุ้งเท้าซ้ายของน้องหมี)"
                  className="cursor-pointer group focus:outline-none"
                >
                  <title>ขาซ้ายน้องหมี (น้องๆ & พี่เลี้ยง): เปิดหน้าถามไวตอบไว</title>
                  <ellipse
                    cx="76"
                    cy="185"
                    rx="22"
                    ry="16"
                    transform="rotate(-14 76 185)"
                    fill="#C68B59"
                    stroke="#7C4D33"
                    strokeWidth="3.5"
                  />
                  <ellipse
                    cx="76"
                    cy="186"
                    rx="12"
                    ry="8"
                    transform="rotate(-14 76 186)"
                    fill="#FBCFE8"
                    className="transition-colors duration-150 group-hover:fill-[#F9A8D4]"
                  />
                  <circle
                    cx="69"
                    cy="176"
                    r="3"
                    fill="#F9A8D4"
                    className="transition-colors duration-150 group-hover:fill-[#EC4899]"
                  />
                  <circle
                    cx="77"
                    cy="174"
                    r="3"
                    fill="#F9A8D4"
                    className="transition-colors duration-150 group-hover:fill-[#EC4899]"
                  />
                  <circle
                    cx="84"
                    cy="177"
                    r="3"
                    fill="#F9A8D4"
                    className="transition-colors duration-150 group-hover:fill-[#EC4899]"
                  />
                  {/* Generous transparent hitbox on left paw */}
                  <circle cx="76" cy="185" r="24" fill="transparent" />
                </g>

                {/* INTERACTIVE RIGHT HIND PAW — Opens Bear Usage Guide (Printable PDF / PNG) */}
                <g
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenUsageGuide();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenUsageGuide();
                    }
                  }}
                  aria-label="คู่มือวิธีใช้งานน้องหมี ปริ้น PDF หรือไฟล์ภาพ (อุ้งเท้าขวาของน้องหมี)"
                  className="cursor-pointer group focus:outline-none"
                >
                  <title>อุ้งเท้าขวาน้องหมี (ทุกคน): เปิดคู่มือวิธีใช้ ปริ้น PDF / ดาวน์โหลดภาพ</title>
                  <ellipse
                    cx="144"
                    cy="185"
                    rx="22"
                    ry="16"
                    transform="rotate(14 144 185)"
                    fill="#C68B59"
                    stroke="#7C4D33"
                    strokeWidth="3.5"
                  />
                  <ellipse
                    cx="144"
                    cy="186"
                    rx="12"
                    ry="8"
                    transform="rotate(14 144 186)"
                    fill="#FBCFE8"
                    className="transition-colors duration-150 group-hover:fill-[#F9A8D4]"
                  />
                  <circle
                    cx="136"
                    cy="177"
                    r="3"
                    fill="#F9A8D4"
                    className="transition-colors duration-150 group-hover:fill-[#EC4899]"
                  />
                  <circle
                    cx="143"
                    cy="174"
                    r="3"
                    fill="#F9A8D4"
                    className="transition-colors duration-150 group-hover:fill-[#EC4899]"
                  />
                  <circle
                    cx="151"
                    cy="176"
                    r="3"
                    fill="#F9A8D4"
                    className="transition-colors duration-150 group-hover:fill-[#EC4899]"
                  />
                  {/* Generous transparent hitbox on right paw for easy tapping */}
                  <circle cx="144" cy="185" r="24" fill="transparent" />
                </g>

                {/* Automatic Festival Neckpiece / Bowtie */}
                <BearNeckCostume festival={festival.id} />

                {/* Head */}
                <ellipse cx="110" cy="84" rx="54" ry="46" fill="#C68B59" stroke="#7C4D33" strokeWidth="3.5" />

                {/* Rosy Pink Cheeks — Left Cheek is hidden Mock Time Simulator trigger */}
                <g
                  onClick={(e) => {
                    e.stopPropagation();
                    onSecretMockTimeTrigger();
                  }}
                  className="cursor-default"
                  aria-label="แก้มซ้ายของน้องหมี"
                >
                  <ellipse cx="73" cy="96" rx="10" ry="6" fill="#F9A8D4" opacity="0.65" />
                  <circle cx="73" cy="96" r="16" fill="transparent" />
                </g>
                <ellipse cx="147" cy="96" rx="10" ry="6" fill="#F9A8D4" opacity="0.65" />

                {/* INTERACTIVE CREAM SNOUT, NOSE & SMILE (CENTER FACE) — Opens Caregiver Portal */}
                <g
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenCaregiverModal();
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenCaregiverModal();
                    }
                  }}
                  aria-label="มุมพี่เลี้ยง: เข้า–ออกงาน นอกเวลางาน และแจ้งลางาน (จมูกและปากกลางหน้าน้องหมี)"
                  className="cursor-pointer group focus:outline-none"
                >
                  <title>จมูกและปากกลางหน้าน้องหมี (พี่เลี้ยง): เข้า–ออกงาน แจ้งลางาน</title>
                  {/* Cream Snout */}
                  <ellipse
                    cx="110"
                    cy="97"
                    rx="22"
                    ry="16"
                    fill="#FFFBEB"
                    className="transition-colors duration-150 group-hover:fill-[#FEF3C7]"
                  />
                  <ellipse
                    cx="110"
                    cy="91"
                    rx="7.5"
                    ry="5.5"
                    fill="#4A2511"
                    className="transition-transform duration-150 origin-[110px_91px] group-hover:scale-115 group-hover:fill-[#7C2D12]"
                  />
                  <ellipse cx="108" cy="89.5" rx="2" ry="1.2" fill="#FFFFFF" opacity="0.75" />
                  {/* Warm Smile */}
                  <path
                    d="M110 96.5 L110 101 M102 101 Q106 106 110 101 Q114 106 118 101"
                    fill="none"
                    stroke="#4A2511"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Generous transparent hitbox covering the entire center muzzle/snout */}
                  <ellipse cx="110" cy="97" rx="25" ry="19" fill="transparent" />
                </g>

                {/* Left Eye (normal, non-trigger) */}
                <g>
                  <circle cx="88" cy="80" r="6.5" fill="#4A2511" />
                  <circle cx="86" cy="77.5" r="2.2" fill="#FFFFFF" />
                </g>

                {/* Right Eye (normal, non-trigger) */}
                <g>
                  <circle cx="132" cy="80" r="6.5" fill="#4A2511" />
                  <circle cx="130" cy="77.5" r="2.2" fill="#FFFFFF" />
                </g>

                {/* Bear Forehead (SECRET MANAGER / CREATOR TRIGGER HITBOX — invisible generous touch area above eyes) */}
                <g
                  onClick={(e) => {
                    e.stopPropagation();
                    onSecretAdminTrigger();
                  }}
                  className="cursor-default"
                  aria-label="หน้าผากของน้องหมี (ผู้จัดการ และผู้สร้าง)"
                >
                  <ellipse cx="110" cy="58" rx="26" ry="16" fill="transparent" />
                </g>

                {/* Birthday Cake with Age Candle on top of Bear's Head (takes priority on birthdays, clickable to decorate!) */}
                {primaryBirthday && primaryCakeDesign ? (
                  <g
                    transform="translate(72, -28) scale(0.76)"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenBirthdayCake(primaryBirthday.cakeKey);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenBirthdayCake(primaryBirthday.cakeKey);
                      }
                    }}
                    aria-label={`เค้กวันเกิดของ ${primaryBirthday.member.nickname} อายุ ${primaryBirthday.age} ปี แตะเพื่อตกแต่งเค้ก`}
                    className="cursor-pointer focus:outline-none"
                  >
                    <BirthdayCakeGraphics
                      design={primaryCakeDesign}
                      age={primaryBirthday.age}
                    />
                  </g>
                ) : (
                  /* Automatic Festival Hats & Side Props (pointer-events-none) */
                  <BearHeadAndPropsCostume festival={festival.id} />
                )}
    </svg>
  );
};

interface BearMascotHeroProps extends Omit<BearMascotSvgProps, 'compact'> {
  deviceSwitcherSlot?: React.ReactNode;
}

export const BearMascotHero: React.FC<BearMascotHeroProps> = ({
  deviceSwitcherSlot,
  ...svgProps
}) => {
  return (
    <section className="w-full flex justify-center">
      <motion.div
        layout
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="w-full flex flex-col items-center justify-center"
      >
        <div className="w-full flex flex-col items-center justify-center">
          <div className="relative shrink-0 flex flex-col items-center justify-center">
            {deviceSwitcherSlot && <div className="z-20 mb-2">{deviceSwitcherSlot}</div>}

            <div className="relative flex items-center justify-center select-none transition-all duration-200 w-[340px] h-[390px] @tablet:w-[440px] @tablet:h-[500px] @desktop:w-[500px] @desktop:h-[580px] max-w-[92vw] max-h-[82dvh]">
              <BearMascotSvg {...svgProps} />
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};

