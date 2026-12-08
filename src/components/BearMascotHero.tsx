import React, { useState } from 'react';
import { BookOpen, Clock, Eye, EyeOff, LayoutGrid, ShieldAlert, Shirt } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BirthdayCakeDesign } from '../types/routine';
import { getBearFestivalForDate } from '../utils/bearFestivals';
import { BirthdayCelebrant, createDefaultWhiteCake } from '../utils/birthdayUtils';
import { LaundryScheduleInfo } from '../utils/laundrySchedule';
import { ActiveScheduleContext, EffectiveClock } from '../utils/scheduleEngine';
import { BearHeadAndPropsCostume, BearNeckCostume } from './BearFestivalCostume';
import { BirthdayCakeGraphics } from './BirthdayCakeSvg';

interface BearMascotHeroProps {
  clock: EffectiveClock;
  schedule: ActiveScheduleContext;
  laundrySchedule: LaundryScheduleInfo;
  isExpanded: boolean;
  birthdayCelebrants: BirthdayCelebrant[];
  birthdayCakes: Record<string, BirthdayCakeDesign>;
  pendingKidExtrasCount?: number;
  onTummyClick: () => void;
  onOpenQuickQa: () => void;
  onOpenUsageGuide: () => void;
  onOpenLaundrySchedule: () => void;
  onOpenKidExtras: () => void;
  onOpenBirthdayCake: (cakeKey: string) => void;
  onOpenCaregiverModal: () => void;
  onSecretMockTimeTrigger: () => void;
  onSecretAdminTrigger: () => void;
  deviceSwitcherSlot?: React.ReactNode;
}

const CALLOUT_FONT = "'Prompt', 'Anuphan', system-ui, sans-serif";

export const BearMascotHero: React.FC<BearMascotHeroProps> = ({
  clock,
  schedule,
  laundrySchedule,
  isExpanded,
  birthdayCelebrants,
  birthdayCakes,
  pendingKidExtrasCount = 0,
  onTummyClick,
  onOpenQuickQa,
  onOpenUsageGuide,
  onOpenLaundrySchedule,
  onOpenKidExtras,
  onOpenBirthdayCake,
  onOpenCaregiverModal,
  onSecretMockTimeTrigger,
  onSecretAdminTrigger,
  deviceSwitcherSlot,
}) => {
  const [showBearArrows, setShowBearArrows] = useState(false);
  const showAnnouncement = isExpanded;
  const isActionsOpen = isExpanded;
  const isMapVisible = !showAnnouncement && showBearArrows;
  const festival = getBearFestivalForDate(clock.dateKey);
  const primaryBirthday = birthdayCelebrants[0] ?? null;
  const primaryCakeDesign = primaryBirthday
    ? birthdayCakes[primaryBirthday.cakeKey] ?? createDefaultWhiteCake()
    : null;

  return (
    <section className={`w-full flex ${showAnnouncement ? 'justify-stretch' : 'justify-center'}`}>
      <motion.div
        layout
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className={
          showAnnouncement
            ? 'w-full bg-white/95 border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 @desktop:p-7 shadow-[0_8px_30px_rgba(244,114,182,0.08)]'
            : 'w-full flex flex-col items-center justify-center'
        }
      >
        <div
          className={
            showAnnouncement
              ? 'flex flex-col @tablet:flex-row items-center @tablet:items-stretch gap-4 @tablet:gap-6 @desktop:gap-7'
              : 'w-full flex flex-col items-center justify-center'
          }
        >
          {/* Sitting Cartoon Bear SVG (1 Bear) — Tummy = Announcement + Kid Actions, Forehead = Manager/Creator, Nose = Caregiver, Left Cheek = Mock Time, Left Paw = Quick Q&A, Right Paw = Usage Guide (PDF/PNG) */}
          <motion.div
            layout
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className={`relative shrink-0 flex flex-col items-center justify-center ${
              isMapVisible ? 'w-full max-w-[820px]' : ''
            }`}
          >
            {deviceSwitcherSlot && (
              <div className={`z-20 ${showAnnouncement ? 'mb-1' : 'mb-2'}`}>
                {deviceSwitcherSlot}
              </div>
            )}

            <div
              className={`relative flex items-center justify-center select-none transition-all duration-200 ${
                showAnnouncement
                  ? 'w-40 h-40 @tablet:w-48 @tablet:h-48 @desktop:w-56 @desktop:h-56'
                  : isMapVisible
                  ? 'w-full max-w-[820px] aspect-[500/318]'
                  : 'w-72 h-72 @tablet:w-[370px] @tablet:h-[370px] @desktop:w-[440px] @desktop:h-[440px]'
              }`}
            >
              <svg
                viewBox={isMapVisible ? '-140 -54 500 318' : '0 -38 220 258'}
                className="w-full h-full drop-shadow-[0_12px_26px_rgba(124,77,51,0.16)]"
                role="img"
                aria-label={`น้องหมีประจำบ้าน (${
                  primaryBirthday
                    ? `วันเกิด ${primaryBirthday.member.nickname} อายุ ${primaryBirthday.age} ปี`
                    : festival.name
                }) นั่งอยู่ แตะที่ท้องเพื่อเปิดประกาศและปุ่มคำสั่ง แตะอุ้งเท้าขวาเพื่อเปิดวิธีใช้`}
              >
                <defs>
                  <marker id="bear-arrow-pink" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto">
                    <path d="M0,1 L7,4 L0,7 Z" fill="#DB2777" />
                  </marker>
                  <marker id="bear-arrow-purple" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto">
                    <path d="M0,1 L7,4 L0,7 Z" fill="#7C3AED" />
                  </marker>
                  <marker id="bear-arrow-amber" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto">
                    <path d="M0,1 L7,4 L0,7 Z" fill="#D97706" />
                  </marker>
                  <marker id="bear-arrow-blue" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto">
                    <path d="M0,1 L7,4 L0,7 Z" fill="#2563EB" />
                  </marker>
                  <marker id="bear-arrow-emerald" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto">
                    <path d="M0,1 L7,4 L0,7 Z" fill="#059669" />
                  </marker>
                  <marker id="bear-arrow-gold" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto">
                    <path d="M0,1 L7,4 L0,7 Z" fill="#B45309" />
                  </marker>
                </defs>

                {/* Soft pastel pink cushion shadow underneath sitting bear */}
                <ellipse cx="110" cy="196" rx="68" ry="12" fill="#FCE7F3" />

                {/* Left Ear */}
                <circle cx="66" cy="48" r="22" fill="#C68B59" stroke="#7C4D33" strokeWidth="3.5" />
                <circle cx="66" cy="48" r="11" fill="#FBCFE8" />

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

                {/* Cream Snout */}
                <ellipse cx="110" cy="97" rx="22" ry="16" fill="#FFFBEB" />
                {/* INTERACTIVE CUTE NOSE — Opens Caregiver Bear Calendar, Clock-In/Out & Leave Forms */}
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
                  aria-label="มุมพี่เลี้ยง: ปฏิทินน้องหมี เข้า–ออกงาน นอกเวลางาน และแจ้งลางาน (จมูกน้องหมี)"
                  className="cursor-pointer group focus:outline-none"
                >
                  <title>จมูกน้องหมี (พี่เลี้ยง): เข้า–ออกงาน นอกเวลางาน แจ้งลา และตั้งค่าปุ่ม</title>
                  <ellipse
                    cx="110"
                    cy="91"
                    rx="7.5"
                    ry="5.5"
                    fill="#4A2511"
                    className="transition-transform duration-150 origin-[110px_91px] group-hover:scale-115 group-hover:fill-[#7C2D12]"
                  />
                  <ellipse cx="108" cy="89.5" rx="2" ry="1.2" fill="#FFFFFF" opacity="0.75" />
                  {/* Generous transparent hitbox centered on nose (non-overlapping with eyes/cheeks) */}
                  <circle cx="110" cy="91" r="14" fill="transparent" />
                </g>
                {/* Warm Smile */}
                <path
                  d="M110 96.5 L110 101 M102 101 Q106 106 110 101 Q114 106 118 101"
                  fill="none"
                  stroke="#4A2511"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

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

                {/* LIVE POINTER-ARROW OVERLAY ON THE BEAR (Toggleable on Landing Screen) */}
                {isMapVisible && (
                  <g className="pointer-events-none" style={{ fontFamily: CALLOUT_FONT }}>
                    {/* Forehead ring & Right-top callout */}
                    <ellipse
                      cx="110"
                      cy="57"
                      rx="21"
                      ry="11"
                      fill="#7C3AED"
                      fillOpacity="0.14"
                      stroke="#7C3AED"
                      strokeWidth="1.6"
                      strokeDasharray="3 2"
                    />
                    <rect x="212" y="-34" width="142" height="50" rx="10" fill="#FFFFFF" stroke="#C4B5FD" strokeWidth="1.8" />
                    <text x="220" y="-16" fill="#5B21B6" fontSize="9.5" fontWeight="700">
                      หน้าผาก · ผู้จัดการ & ผู้สร้าง
                    </text>
                    <text x="220" y="-3" fill="#4A2511" fontSize="8">
                      ใส่ PIN เข้าระบบตั้งค่า รายงาน
                    </text>
                    <text x="220" y="9" fill="#7C4D33" fontSize="7.5">
                      และเชื่อมต่อ Google Sheet
                    </text>
                    <path
                      d="M 212 -8 C 175 -8, 160 54, 134 56"
                      fill="none"
                      stroke="#7C3AED"
                      strokeWidth="2"
                      markerEnd="url(#bear-arrow-purple)"
                    />

                    {/* Nose ring & Right-middle callout */}
                    <circle
                      cx="110"
                      cy="91"
                      r="11.5"
                      fill="none"
                      stroke="#D97706"
                      strokeWidth="1.6"
                      strokeDasharray="3 2"
                    />
                    <rect x="212" y="38" width="142" height="52" rx="10" fill="#FFFFFF" stroke="#FCD34D" strokeWidth="1.8" />
                    <text x="220" y="56" fill="#92400E" fontSize="9.5" fontWeight="700">
                      จมูก · พี่เลี้ยงทุกคน
                    </text>
                    <text x="220" y="69" fill="#4A2511" fontSize="8">
                      เข้า-ออกงาน 8 ชม., นอกเวลางาน
                    </text>
                    <text x="220" y="81" fill="#7C4D33" fontSize="7.5">
                      แจ้งลางาน & ตั้งค่าปุ่มคำสั่ง
                    </text>
                    <path
                      d="M 212 64 C 178 64, 152 90, 125 91"
                      fill="none"
                      stroke="#D97706"
                      strokeWidth="2"
                      markerEnd="url(#bear-arrow-amber)"
                    />

                    {/* Tummy ring & Right-lower callout */}
                    <rect x="212" y="108" width="142" height="56" rx="10" fill="#FFFFFF" stroke="#F472B6" strokeWidth="2" />
                    <text x="220" y="126" fill="#9D174D" fontSize="9.5" fontWeight="700">
                      ท้อง · น้องๆ ทุกคน & พี่เลี้ยง
                    </text>
                    <text x="220" y="139" fill="#4A2511" fontSize="8">
                      เปิด/ปิดประกาศ กฎบ้าน ซักผ้า
                    </text>
                    <text x="220" y="151" fill="#BE185D" fontSize="7.8" fontWeight="600">
                      และปุ่มกำหนดเวลากิจกรรมที่ต้องทำ
                    </text>
                    <path
                      d="M 212 135 C 184 135, 165 154, 146 155"
                      fill="none"
                      stroke="#DB2777"
                      strokeWidth="2.2"
                      markerEnd="url(#bear-arrow-pink)"
                    />

                    {/* Right Hind Paw ring & Right-bottom callout */}
                    <circle
                      cx="144"
                      cy="185"
                      r="19"
                      fill="none"
                      stroke="#059669"
                      strokeWidth="1.6"
                      strokeDasharray="3 2"
                    />
                    <rect x="212" y="182" width="142" height="50" rx="10" fill="#FFFFFF" stroke="#6EE7B7" strokeWidth="1.8" />
                    <text x="220" y="200" fill="#065F46" fontSize="9.5" fontWeight="700">
                      อุ้งเท้าขวา · ทุกคน
                    </text>
                    <text x="220" y="213" fill="#4A2511" fontSize="8">
                      เปิดคู่มือวิธีใช้น้องหมีฉบับเต็ม
                    </text>
                    <text x="220" y="225" fill="#7C4D33" fontSize="7.5">
                      สั่งพิมพ์ / ดาวน์โหลด PDF & รูปภาพ
                    </text>
                    <path
                      d="M 212 206 C 188 206, 178 192, 166 188"
                      fill="none"
                      stroke="#059669"
                      strokeWidth="2"
                      markerEnd="url(#bear-arrow-emerald)"
                    />

                    {/* Left top: Birthday Cake */}
                    <rect x="-134" y="-34" width="142" height="48" rx="10" fill="#FFFFFF" stroke="#FECDD3" strokeWidth="1.8" />
                    <text x="-126" y="-16" fill="#BE123C" fontSize="9.5" fontWeight="700">
                      บนหัว (วันเกิด) · ทุกคน
                    </text>
                    <text x="-126" y="-3" fill="#4A2511" fontSize="8">
                      แตะเค้กวันเกิดเพื่อตกแต่งเค้ก
                    </text>
                    <text x="-126" y="9" fill="#7C4D33" fontSize="7.5">
                      ของตัวเองได้ตลอด 24 ชม.
                    </text>
                    <path
                      d="M 8 -10 C 42 -10, 58 6, 86 10"
                      fill="none"
                      stroke="#DB2777"
                      strokeWidth="2"
                      markerEnd="url(#bear-arrow-pink)"
                    />

                    {/* Left Cheek ring & Left-middle callout */}
                    <circle
                      cx="73"
                      cy="96"
                      r="11.5"
                      fill="none"
                      stroke="#B45309"
                      strokeWidth="1.6"
                      strokeDasharray="3 2"
                    />
                    <rect x="-134" y="64" width="142" height="48" rx="10" fill="#FFFFFF" stroke="#FCD34D" strokeWidth="1.8" />
                    <text x="-126" y="82" fill="#92400E" fontSize="9.5" fontWeight="700">
                      แก้มซ้าย · แอดมิน / ผู้ทดสอบ
                    </text>
                    <text x="-126" y="95" fill="#4A2511" fontSize="8">
                      จำลองวัน–เวลา เพื่อตรวจดูปุ่ม
                    </text>
                    <text x="-126" y="107" fill="#7C4D33" fontSize="7.5">
                      กิจกรรมล่วงหน้าตามช่วงเวลา
                    </text>
                    <path
                      d="M 8 88 C 30 88, 42 95, 58 96"
                      fill="none"
                      stroke="#B45309"
                      strokeWidth="2"
                      markerEnd="url(#bear-arrow-gold)"
                    />

                    {/* Left Hind Paw ring & Left-bottom callout */}
                    <circle
                      cx="76"
                      cy="185"
                      r="19"
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="1.6"
                      strokeDasharray="3 2"
                    />
                    <rect x="-134" y="168" width="142" height="52" rx="10" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.8" />
                    <text x="-126" y="186" fill="#1E40AF" fontSize="9.5" fontWeight="700">
                      ขาซ้าย · น้องๆ ทุกคน & พี่เลี้ยง
                    </text>
                    <text x="-126" y="199" fill="#4A2511" fontSize="8">
                      เปิดหน้า "ถามไวตอบไว (Q&A)"
                    </text>
                    <text x="-126" y="211" fill="#7C4D33" fontSize="7.5">
                      ถามเวลา ซักผ้า กติกาบ้านได้ทันที
                    </text>
                    <path
                      d="M 8 194 C 28 194, 38 189, 54 187"
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="2"
                      markerEnd="url(#bear-arrow-blue)"
                    />
                  </g>
                )}
              </svg>
            </div>

            {/* Subtle Landing Action Controls directly below Sitting Bear */}
            {!showAnnouncement && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 px-2">
                <button
                  type="button"
                  onClick={() => setShowBearArrows((prev) => !prev)}
                  className={`min-h-[42px] px-4 py-2 rounded-2xl border text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-2xs ${
                    showBearArrows
                      ? 'bg-[#FDF2F8] border-[#F472B6] text-[#BE185D]'
                      : 'bg-white/90 hover:bg-white border-[#FCE7F3] text-[#7C4D33] hover:text-[#4A2511]'
                  }`}
                >
                  {showBearArrows ? (
                    <EyeOff className="w-4 h-4 shrink-0" />
                  ) : (
                    <Eye className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {showBearArrows ? 'ซ่อนลูกศรวิธีใช้บนตัวหมี' : 'ดูลูกศรวิธีใช้บนตัวหมี'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenUsageGuide}
                  className="min-h-[42px] px-4 py-2 rounded-2xl bg-white/90 hover:bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-2xs"
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>คู่มือวิธีใช้ (อุ้งเท้าขวา · ปริ้น PDF / รูปภาพ)</span>
                </button>
              </div>
            )}
          </motion.div>

          {/* Right: Live Clock + Announcement Speech Bubble — Revealed on 1st Tummy Tap */}
          <AnimatePresence initial={false}>
            {showAnnouncement && (
              <motion.div
                key="bear-announcement"
                initial={{ opacity: 0, x: -12, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -8, scale: 0.98 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="flex-1 flex flex-col justify-center gap-4 w-full"
              >
                {/* Top Meta Line (Live Clock with Ticking Seconds + Today's Laundry Schedule) */}
                <div className="flex flex-col @tablet:flex-row @tablet:items-center @tablet:justify-between gap-2.5 pb-3 border-b border-[#FCE7F3]">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#4A2511]">
                    <Clock className="w-4 h-4 text-[#DB2777] shrink-0" />
                    <span className="font-display font-semibold text-sm @tablet:text-base @desktop:text-lg">
                      {clock.dayName} {clock.thaiDateDisplay}
                    </span>
                    <span className="text-[#F472B6]" aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-base @tablet:text-lg @desktop:text-xl tabular-nums text-[#DB2777]">
                      {clock.timeWithSeconds} น.
                    </span>
                  </div>

                  {/* Right Action Cluster: Laundry Schedule (left) + Kid Extras Menu (rightmost) */}
                  <div className="flex items-center gap-2 w-full @tablet:w-auto justify-end shrink-0">
                    <button
                      type="button"
                      onClick={onOpenLaundrySchedule}
                      className={`flex-1 @tablet:flex-none justify-center min-h-[42px] @tablet:min-h-[38px] px-3 @tablet:px-3.5 py-1.5 rounded-2xl border text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-1.5 @tablet:gap-2 transition-colors cursor-pointer shrink-0 ${
                        laundrySchedule.type === 'male'
                          ? 'bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#BFDBFE] text-[#1E40AF]'
                          : laundrySchedule.type === 'female'
                          ? 'bg-[#FDF2F8] hover:bg-[#FCE7F3] border-[#FBCFE8] text-[#9D174D]'
                          : 'bg-[#FEF9C3] hover:bg-[#FEF08A] border-[#FDE047] text-[#854D0E]'
                      }`}
                      title="แตะเพื่อดูรายชื่อและตารางซักผ้าประจำบ้าน"
                    >
                      <Shirt className="w-4 h-4 shrink-0" />
                      <span className="truncate">{laundrySchedule.badgeText}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onOpenKidExtras}
                      className="justify-center min-h-[42px] @tablet:min-h-[38px] px-3.5 py-1.5 rounded-2xl border bg-[#FFF1F2] hover:bg-[#FFE4E6] border-[#FDA4AF] text-[#BE123C] text-xs @tablet:text-sm font-display font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      title="เพิ่มเติมอื่นๆ สำหรับเด็ก (แจ้งเจ็บป่วย, ของหาย, เบิกซื้อของ, ใบเสร็จ, ไซส์เสื้อผ้า, น้ำหนักส่วนสูง)"
                    >
                      <LayoutGrid className="w-4 h-4 shrink-0" />
                      <span className="whitespace-nowrap">เพิ่มเติมอื่นๆ</span>
                      {pendingKidExtrasCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DB2777] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                          {pendingKidExtrasCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Speech Bubble Body */}
                <div className="relative bg-[#FDF2F8] border border-[#FBCFE8] rounded-2xl p-3.5 @tablet:p-5">
                  {/* Speech bubble pointer on Tablet & Desktop */}
                  <div
                    aria-hidden="true"
                    className="hidden @tablet:block absolute -left-2.5 top-7 w-4 h-4 bg-[#FDF2F8] border-l border-b border-[#FBCFE8] rotate-45"
                  />
                  {primaryBirthday && (
                    <p className="text-sm @tablet:text-base font-display font-bold text-[#DB2777] mb-1.5">
                      🎂 สุขสันต์วันเกิด{' '}
                      {birthdayCelebrants
                        .map((c) => `${c.member.nickname} (${c.age} ปี)`)
                        .join(' และ ')}{' '}
                      แตะที่เค้กบนหัวน้องหมีเพื่อตกแต่งเค้กของตัวเองได้เลย!
                    </p>
                  )}
                  {!primaryBirthday && festival.id !== 'normal' && festival.greeting && (
                    <p className="text-sm @tablet:text-base font-display font-bold text-[#DB2777] mb-1.5">
                      {festival.emoji} {festival.greeting}
                    </p>
                  )}
                  <p className="text-sm @tablet:text-base font-medium text-[#4A2511] leading-relaxed">
                    {schedule.ruleBanner}
                  </p>

                  {/* Permanent Mandatory Rule Highlight */}
                  <div className="mt-3 pt-3 border-t border-[#FBCFE8]/80 flex items-start gap-2">
                    <ShieldAlert className="w-5 h-5 text-[#BE123C] shrink-0 mt-0.5" />
                    <p className="text-xs @tablet:text-[15px] font-semibold text-[#9F1239] leading-snug">
                      ❌ ห้ามนำมือถือเข้าห้องนอนเด็ดขาด! ไปเข้าห้องน้ำ/ตากผ้า ให้วางมือถือไว้ที่จุดทำการบ้านเท่านั้น
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </section>
  );
};

