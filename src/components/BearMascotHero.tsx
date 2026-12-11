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
  onOpenDrivingOt?: () => void;
  onOpenRightEyeQuickLinks?: () => void;
  onSecretMockTimeTrigger: () => void;
  onSecretAdminTrigger: () => void;
}

const MAGIC_WAND_CURSOR_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><line x1="11" y1="11" x2="28" y2="28" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/><line x1="11" y1="11" x2="28" y2="28" stroke="#C8A064" stroke-width="3" stroke-linecap="round"/><path d="M11 3 L13.2 8.2 L18.8 8.7 L14.5 12.3 L15.9 17.8 L11 14.8 L6.1 17.8 L7.5 12.3 L3.2 8.7 L8.8 8.2 Z" fill="#E5B94B" stroke="#FFFFFF" stroke-width="1.4" stroke-linejoin="round"/></svg>`
);

const WAND_CURSOR_STYLE: React.CSSProperties = {
  cursor: `url("data:image/svg+xml,${MAGIC_WAND_CURSOR_SVG}") 8 8, pointer`,
};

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
  onOpenDrivingOt,
  onOpenRightEyeQuickLinks,
  onSecretMockTimeTrigger,
  onSecretAdminTrigger,
}) => {
  const [isWandHovered, setIsWandHovered] = React.useState(false);
  const [isPoking, setIsPoking] = React.useState(false);
  const pokeTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (pokeTimerRef.current !== null) {
        window.clearTimeout(pokeTimerRef.current);
      }
    };
  }, []);

  const handleWandOrTummyTrigger = () => {
    if (pokeTimerRef.current !== null) {
      window.clearTimeout(pokeTimerRef.current);
      pokeTimerRef.current = null;
    }
    setIsPoking(true);

    // On full-size hero bear, show a quick 170ms wand-poke + sparkle burst before expanding
    if (!compact && !isExpanded) {
      pokeTimerRef.current = window.setTimeout(() => {
        setIsPoking(false);
        pokeTimerRef.current = null;
        onTummyClick();
      }, 170);
      return;
    }

    pokeTimerRef.current = window.setTimeout(() => {
      setIsPoking(false);
      pokeTimerRef.current = null;
    }, 220);
    onTummyClick();
  };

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
          ? 'drop-shadow-[0_4px_10px_rgba(124,77,51,0.12)]'
          : 'drop-shadow-[0_14px_26px_rgba(124,77,51,0.14)]'
      }`}
      role="img"
      aria-label={`น้องหมีประจำบ้าน (${
        primaryBirthday
          ? `วันเกิด ${primaryBirthday.member.nickname} อายุ ${primaryBirthday.age} ปี`
          : festival.name
      }) นั่งอยู่ ใช้ไม้คฑาจิ้มที่ท้องเพื่อเปิด/ปิดปุ่มคำสั่ง แตะดวงตาข้างขวาเพื่อเปิดศูนย์รวม 6 เมนูและลิงก์ด่วน แตะหูซ้ายเพื่อเปลี่ยนธีมเทศกาล แตะอุ้งเท้าขวาเพื่อเปิดวิธีใช้`}
    >
      {/* Soft shadow cushion underneath sitting bear */}
      <ellipse
        cx="110"
        cy="197"
        rx="68"
        ry="11"
        fill={festival.id === 'normal' ? '#ECE5DF' : festival.palette.cardBorderHex}
        opacity={festival.id === 'normal' ? 0.75 : 0.35}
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
        <circle cx="65" cy="49" r="22" fill="#B48867" />
        <circle
          cx="65"
          cy="49"
          r="12"
          fill="#E7D4C2"
          className="transition-colors duration-150 group-hover:fill-[#F5C6D6]"
        />
        <circle cx="65" cy="49" r="24" fill="transparent" />
      </g>

      {/* INTERACTIVE RIGHT EAR — Opens Driving OT Modal (Strictly PIN-gated for พี่กิ๊ก, พี่กุ๊ก, พี่เหว่า) */}
      <g
        onClick={(e) => {
          e.stopPropagation();
          onOpenDrivingOt?.();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenDrivingOt?.();
          }
        }}
        aria-label="OT ขับรถ กระปุกสะสมชั่วโมง (หูขวาของน้องหมี · เฉพาะพี่กิ๊ก พี่กุ๊ก พี่เหว่า)"
        className="cursor-pointer group focus:outline-none"
      >
        <title>หูขวาน้องหมี: OT ขับรถ (เฉพาะผู้ได้รับอนุญาต)</title>
        <circle cx="155" cy="49" r="22" fill="#B48867" />
        <circle
          cx="155"
          cy="49"
          r="12"
          fill="#E7D4C2"
          className="transition-colors duration-150 group-hover:fill-[#FDE68A]"
        />
        <circle cx="155" cy="49" r="24" fill="transparent" />
      </g>

      {/* Sitting Body (soft warm cocoa torso) */}
      <ellipse cx="110" cy="153" rx="52" ry="44" fill="#B48867" />

      {/* Little sitting arms (slightly deeper cocoa for clean flat-vector depth) */}
      <ellipse
        cx="63"
        cy="144"
        rx="15"
        ry="24"
        transform="rotate(26 63 144)"
        fill="#A37757"
        className="pointer-events-none"
      />
      <ellipse
        cx="157"
        cy="144"
        rx="15"
        ry="24"
        transform="rotate(-26 157 144)"
        fill="#A37757"
        className="pointer-events-none"
      />

      {/* INTERACTIVE BEAR TUMMY — Poke with Magic Wand or Tap: Open/Close Action Panel */}
      <g
        onClick={(e) => {
          e.stopPropagation();
          handleWandOrTummyTrigger();
        }}
        onMouseEnter={() => setIsWandHovered(true)}
        onMouseLeave={() => setIsWandHovered(false)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleWandOrTummyTrigger();
          }
        }}
        style={WAND_CURSOR_STYLE}
        aria-label="จิ้มไม้คฑาที่ท้องน้องหมี เพื่อเปิดประกาศและปุ่มกำหนดเวลากิจกรรมที่ต้องทำ"
        aria-expanded={showAnnouncement}
        className="group focus:outline-none"
      >
        <title>ท้องน้องหมี (น้องๆ & พี่เลี้ยง): จิ้มไม้คฑาเพื่อเปิด/ปิดประกาศและปุ่มกิจกรรม</title>
        {/* Soft blush-cream oval tummy */}
        <ellipse
          cx="110"
          cy="157"
          rx="34"
          ry="29"
          fill={showAnnouncement ? '#FDF2F6' : '#F8E5E0'}
          className={`transition-transform duration-150 origin-[110px_157px] ${
            isPoking ? 'scale-95' : 'group-hover:fill-[#FDECF2]'
          }`}
        />
        {/* Cute dashed cream tummy stitching */}
        <ellipse
          cx="110"
          cy="157"
          rx="30"
          ry="25"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeDasharray="4 4"
          opacity="0.92"
        />
        {/* Big pastel pink heart with crisp white border */}
        <path
          d="M110 171 C110 171 93 160.5 93 150.5 C93 145.3 97.2 141.5 102.2 141.5 C105.6 141.5 108.4 143.3 110 146 C111.6 143.3 114.4 141.5 117.8 141.5 C122.8 141.5 127 145.3 127 150.5 C127 160.5 110 171 110 171 Z"
          fill={isActionsOpen ? '#E26D8F' : '#EC92A8'}
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinejoin="round"
          className={`transition-transform duration-150 origin-[110px_156px] ${
            isPoking ? 'scale-115' : 'group-hover:scale-108 group-active:scale-95'
          }`}
        />
      </g>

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
          cx="75"
          cy="185"
          rx="22"
          ry="15.5"
          transform="rotate(-10 75 185)"
          fill="#A37757"
          stroke="#B48867"
          strokeWidth="1.5"
        />
        <ellipse
          cx="75"
          cy="185.5"
          rx="13.5"
          ry="9.5"
          transform="rotate(-10 75 185.5)"
          fill="#E2CCB8"
          className="transition-colors duration-150 group-hover:fill-[#F9D7E3]"
        />
        <circle cx="69.5" cy="182.5" r="2.1" fill="#B48867" className="group-hover:fill-[#EC92A8]" />
        <circle cx="74.5" cy="181" r="2.1" fill="#B48867" className="group-hover:fill-[#EC92A8]" />
        <circle cx="79.5" cy="182" r="2.1" fill="#B48867" className="group-hover:fill-[#EC92A8]" />
        <ellipse cx="75.5" cy="187.5" rx="5.2" ry="3.3" transform="rotate(-10 75.5 187.5)" fill="#B48867" opacity="0.7" />
        {/* Generous transparent hitbox on left paw */}
        <circle cx="75" cy="185" r="24" fill="transparent" />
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
          cx="145"
          cy="185"
          rx="22"
          ry="15.5"
          transform="rotate(10 145 185)"
          fill="#A37757"
          stroke="#B48867"
          strokeWidth="1.5"
        />
        <ellipse
          cx="145"
          cy="185.5"
          rx="13.5"
          ry="9.5"
          transform="rotate(10 145 185.5)"
          fill="#E2CCB8"
          className="transition-colors duration-150 group-hover:fill-[#F9D7E3]"
        />
        <circle cx="140.5" cy="182" r="2.1" fill="#B48867" className="group-hover:fill-[#EC92A8]" />
        <circle cx="145.5" cy="181" r="2.1" fill="#B48867" className="group-hover:fill-[#EC92A8]" />
        <circle cx="150.5" cy="182.5" r="2.1" fill="#B48867" className="group-hover:fill-[#EC92A8]" />
        <ellipse cx="144.5" cy="187.5" rx="5.2" ry="3.3" transform="rotate(10 144.5 187.5)" fill="#B48867" opacity="0.7" />
        {/* Generous transparent hitbox on right paw for easy tapping */}
        <circle cx="145" cy="185" r="24" fill="transparent" />
      </g>

      {/* INTERACTIVE GOLDEN STAR MAGIC WAND — Rests next to tummy and pokes the heart on hover/tap */}
      <g
        onClick={(e) => {
          e.stopPropagation();
          handleWandOrTummyTrigger();
        }}
        onMouseEnter={() => setIsWandHovered(true)}
        onMouseLeave={() => setIsWandHovered(false)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleWandOrTummyTrigger();
          }
        }}
        style={WAND_CURSOR_STYLE}
        aria-label="ไม้คฑาจิ้มพุงน้องหมี"
        className="focus:outline-none"
      >
        <title>ไม้คฑาจิ้มพุงน้องหมี (แตะเพื่อเปิด/ปิดปุ่มคำสั่ง)</title>
        <g
          className="transition-transform duration-150 ease-out"
          style={{
            transformOrigin: '124px 162px',
            transform: isPoking
              ? 'translate(-11px, -10px) rotate(-10deg) scale(1.06)'
              : isWandHovered
              ? 'translate(-5px, -4px) rotate(-5deg)'
              : 'translate(0px, 0px) rotate(0deg)',
          }}
        >
          {/* Wand Handle (white soft rim + warm golden shaft) */}
          <line
            x1="126"
            y1="164"
            x2="156"
            y2="188"
            stroke="#FFFFFF"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <line
            x1="126"
            y1="164"
            x2="156"
            y2="188"
            stroke="#C8A064"
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <line
            x1="128"
            y1="165"
            x2="154"
            y2="186"
            stroke="#E7C98F"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* Cute Pink Ribbon Bow under the Star */}
          <path
            d="M128 166 L122 170 Q124 173 128 168 Z"
            fill="#F4A5BA"
            stroke="#FFFFFF"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path
            d="M128 166 L133 161 Q136 164 130 168 Z"
            fill="#F4A5BA"
            stroke="#FFFFFF"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <circle cx="128" cy="166" r="2.2" fill="#EC7E9C" stroke="#FFFFFF" strokeWidth="0.9" />

          {/* Golden 5-Point Star Tip with White Rim */}
          <path
            d="M122 150 L124.7 156.4 L131.6 157 L126.3 161.5 L127.9 168.3 L122 164.6 L116.1 168.3 L117.7 161.5 L112.4 157 L119.3 156.4 Z"
            fill="#D4AC54"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="122" cy="160.2" r="2.2" fill="#FEF08A" />

          {/* Twinkling Sparkles around Star Tip (pop brighter when hovering or poking) */}
          <g
            opacity={isPoking ? 1 : isWandHovered ? 0.9 : 0.6}
            className="transition-opacity duration-150"
          >
            <path d="M111 149 L112.2 152 L115.2 153.2 L112.2 154.4 L111 157.4 L109.8 154.4 L106.8 153.2 L109.8 152 Z" fill="#FDE047" />
            <path d="M132 148 L132.9 150.2 L135.1 151.1 L132.9 152 L132 154.2 L131.1 152 L128.9 151.1 L131.1 150.2 Z" fill="#FFFFFF" />
            {isPoking && (
              <>
                <circle cx="104" cy="162" r="2.2" fill="#F4A5BA" />
                <circle cx="117" cy="144" r="2" fill="#FDE047" />
              </>
            )}
          </g>
        </g>
        {/* Generous transparent hitbox around the star wand */}
        <circle cx="136" cy="171" r="24" fill="transparent" />
      </g>

      {/* Automatic Festival Neckpiece / Scarf / Bowtie */}
      <BearNeckCostume festival={festival.id} />

      {/* Head */}
      <ellipse cx="110" cy="84" rx="54" ry="46" fill="#B48867" />

      {/* Subtle soft highlight on upper crown (matching soft flat illustration style) */}
      <ellipse cx="114" cy="50" rx="22" ry="7" fill="#C79E7F" opacity="0.52" className="pointer-events-none" />

      {/* Rosy Pink Cheeks — Left Cheek is hidden Mock Time Simulator trigger */}
      <g
        onClick={(e) => {
          e.stopPropagation();
          onSecretMockTimeTrigger();
        }}
        className="cursor-default"
        aria-label="แก้มซ้ายของน้องหมี"
      >
        <ellipse cx="72" cy="96" rx="11" ry="6.2" fill="#E89BAE" opacity="0.82" />
        <circle cx="72" cy="96" r="16" fill="transparent" />
      </g>
      <ellipse cx="148" cy="96" rx="11" ry="6.2" fill="#E89BAE" opacity="0.82" />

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
        {/* Soft Cream Snout */}
        <ellipse
          cx="110"
          cy="97"
          rx="22"
          ry="15.5"
          fill="#FBF5EC"
          className="transition-colors duration-150 group-hover:fill-[#FEF3C7]"
        />
        <ellipse
          cx="110"
          cy="91"
          rx="7.5"
          ry="5.5"
          fill="#3A2419"
          className="transition-transform duration-150 origin-[110px_91px] group-hover:scale-115 group-hover:fill-[#6B3B24]"
        />
        <ellipse cx="108" cy="89.4" rx="2" ry="1.2" fill="#FFFFFF" opacity="0.78" />
        {/* Rounded -w- Smile */}
        <path
          d="M110 96.5 L110 100.5 M102.5 100.5 Q106.2 105.5 110 100.5 Q113.8 105.5 117.5 100.5"
          fill="none"
          stroke="#3A2419"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Generous transparent hitbox covering the entire center muzzle/snout */}
        <ellipse cx="110" cy="97" rx="25" ry="19" fill="transparent" />
      </g>

      {/* Left Eye */}
      <g>
        <circle cx="88" cy="80" r="6" fill="#2E1E14" />
        <circle cx="86.2" cy="78" r="2" fill="#FFFFFF" />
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

      {/* INTERACTIVE RIGHT-SIDE EYE — Opens 6-Item Quick Hub & Custom Link Slots */}
      <g
        onClick={(e) => {
          e.stopPropagation();
          onOpenRightEyeQuickLinks?.();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenRightEyeQuickLinks?.();
          }
        }}
        aria-label="ศูนย์รวม 6 เมนูเตรียมพร้อมและช่องลิงก์ด่วน (ดวงตาข้างขวาของน้องหมี)"
        className="cursor-pointer group focus:outline-none"
      >
        <title>ดวงตาข้างขวาน้องหมี: เปิดศูนย์รวม 6 ข้อมูลเตรียมพร้อมและช่องใส่ลิงก์</title>
        <circle
          cx="132"
          cy="80"
          r="9.5"
          fill="none"
          stroke="#EC92A8"
          strokeWidth="1.6"
          strokeDasharray="2.5 2"
          className="opacity-0 transition-opacity duration-150 group-hover:opacity-95 group-focus-visible:opacity-95"
        />
        <circle cx="132" cy="80" r="6" fill="#2E1E14" />
        <circle cx="130.2" cy="78" r="2" fill="#FFFFFF" />
        <circle cx="134.1" cy="81.8" r="0.95" fill="#FDE68A" opacity="0.9" />
        <circle cx="132" cy="80" r="14" fill="transparent" />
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

