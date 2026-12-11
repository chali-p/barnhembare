import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Image as ImageIcon,
  MessageCircleQuestion,
  Printer,
  X,
} from 'lucide-react';
import { exportSvgPosterAsPdf, exportSvgPosterAsPng } from '../utils/bearGuideExport';

interface BearUsageGuideModalProps {
  open: boolean;
  onClose: () => void;
  onOpenQuickQa?: () => void;
}

const POSTER_FONT = "'Prompt', 'Anuphan', 'Noto Sans Thai', 'Sarabun', system-ui, sans-serif";

interface GuideLegendItem {
  number: string;
  partName: string;
  whoCanPress: string;
  badgeClass: string;
  summary: string;
}

const GUIDE_ITEMS: GuideLegendItem[] = [
  {
    number: '1',
    partName: 'ท้องน้องหมี (หัวใจชมพู)',
    whoCanPress: 'น้องๆ ทุกคน & พี่เลี้ยง',
    badgeClass: 'bg-[#FDF2F8] text-[#BE185D] border-[#F9A8D4]',
    summary:
      'แตะเปิด/ปิดประกาศบ้าน กฎระเบียบ ตารางซักผ้า เมนูเพิ่มเติมอื่นๆ และปุ่มกำหนดเวลากิจกรรมที่ต้องทำตามช่วงเวลา (ตื่นนอน, กินข้าว, ไปโรงเรียน, กลับบ้าน+เก็บมือถือ, ตรวจชุด, เข้านอน)',
  },
  {
    number: '2',
    partName: 'หน้าผากน้องหมี (จุดลับ)',
    whoCanPress: 'ผู้จัดการ & ผู้สร้าง',
    badgeClass: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
    summary:
      'แตะเพื่อกรอกรหัส PIN เข้าสู่ระบบจัดการ: ตั้งค่าสิทธิ์ปุ่ม, สมาชิก, รายงานสรุป, จัดการเวรพี่เลี้ยง และเชื่อมต่อ Google Sheet',
  },
  {
    number: '3',
    partName: 'จมูกน้องหมี',
    whoCanPress: 'พี่เลี้ยงทุกคน',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    summary:
      'เปิดมุมพี่เลี้ยง: กดเข้า–ออกงาน (8 ชม.), ปุ่มนอกเวลางาน, แจ้งลางาน (30 วัน / เร่งด่วน), ดูปฏิทินเวร และตั้งค่าสิทธิ์ปุ่มคำสั่ง',
  },
  {
    number: '4',
    partName: 'ขาซ้าย (อุ้งเท้าซ้าย)',
    whoCanPress: 'น้องๆ ทุกคน & พี่เลี้ยง',
    badgeClass: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    summary:
      'เปิดหน้า "ถามไวตอบไว" พิมพ์ถามหรือกดเลือกคำถามยอดฮิตเรื่องเวลา กิจกรรม วันเกิด และตารางซักผ้าได้ทันที',
  },
  {
    number: '5',
    partName: 'อุ้งเท้าขวา (ขาขวา)',
    whoCanPress: 'ทุกคน',
    badgeClass: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    summary:
      'เปิดคู่มือวิธีใช้งานน้องหมีฉบับนี้ พร้อมปุ่มสั่งพิมพ์และดาวน์โหลดไฟล์ PDF หรือไฟล์ภาพ PNG ไว้ดูหรือแปะหน้าบ้าน',
  },
  {
    number: '6',
    partName: 'แก้มซ้ายน้องหมี (จุดลับ)',
    whoCanPress: 'แอดมิน / ผู้ทดสอบระบบ',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
    summary:
      'เปิดโหมดจำลองวัน–เวลา เพื่อทดลองดูว่าในแต่ละช่วงเวลาหรือวันเสาร์–อาทิตย์มีปุ่มกิจกรรมใดแสดงขึ้นมาบ้าง',
  },
  {
    number: '7',
    partName: 'เค้กบนหัวน้องหมี (เฉพาะวันเกิด)',
    whoCanPress: 'เจ้าของวันเกิด & ทุกคน',
    badgeClass: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
    summary:
      'ในวันเกิดของสมาชิกจะมีเค้กพร้อมเทียนอายุขึ้นบนหัวน้องหมี สามารถแตะเพื่อตกแต่งหน้าเค้ก สีเค้ก และคำอวยพรได้ตลอด 24 ชม.',
  },
  {
    number: '8',
    partName: 'ดวงตาข้างขวาน้องหมี (ศูนย์รวม 6 ลิงก์)',
    whoCanPress: 'น้องๆ ทุกคน & พี่เลี้ยง',
    badgeClass: 'bg-[#FDF2F8] text-[#9D174D] border-[#F9A8D4]',
    summary:
      'เปิดศูนย์รวมข้อมูลเตรียมพร้อม 6 อย่าง (สำหรับเด็ก: เช็กอินตื่นเช้า, เบิกซื้อของใช้, อัปเดตสุขภาพ · สำหรับผู้ใหญ่: เข้า-ออกงาน, แจ้งลางาน, ตั้งค่าปุ่มคำสั่ง) พร้อมช่องบันทึกและเปิดลิงก์ด่วน',
  },
];

export const BearUsageGuideModal: React.FC<BearUsageGuideModalProps> = ({
  open,
  onClose,
  onOpenQuickQa,
}) => {
  const posterSvgRef = useRef<SVGSVGElement | null>(null);
  const [busyMode, setBusyMode] = useState<'png' | 'pdf' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  if (!open) return null;

  const handleDownloadPng = async () => {
    if (!posterSvgRef.current || busyMode) return;
    setBusyMode('png');
    setFeedback(null);
    try {
      await exportSvgPosterAsPng(posterSvgRef.current);
      setFeedback({ type: 'success', text: 'ดาวน์โหลดไฟล์ภาพคู่มือ (PNG) เรียบร้อยแล้ว' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถดาวน์โหลดไฟล์ภาพได้',
      });
    } finally {
      setBusyMode(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!posterSvgRef.current || busyMode) return;
    setBusyMode('pdf');
    setFeedback(null);
    try {
      await exportSvgPosterAsPdf(posterSvgRef.current);
      setFeedback({ type: 'success', text: 'ดาวน์โหลดไฟล์ PDF คู่มือเรียบร้อยแล้ว' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์ PDF ได้',
      });
    } finally {
      setBusyMode(null);
    }
  };

  const handlePrint = () => {
    setFeedback(null);
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#4A2511]/45 backdrop-blur-xs flex items-end @tablet:items-center justify-center p-0 @tablet:p-4 bear-guide-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bear-guide-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-6xl h-[93dvh] @tablet:max-h-[92dvh] bg-white border-2 border-[#FCE7F3] rounded-t-3xl @tablet:rounded-3xl shadow-2xl flex flex-col overflow-hidden bear-guide-modal-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar (Hidden during print) */}
        <div className="px-4 @tablet:px-6 py-3.5 bg-gradient-to-r from-[#FFFBEB] via-[#FDF2F8] to-[#FCE7F3]/75 border-b border-[#FCE7F3] flex flex-wrap items-center justify-between gap-3 shrink-0 bear-guide-no-print">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl bg-white border-2 border-[#FBCFE8] flex items-center justify-center text-xl shadow-xs shrink-0"
              aria-hidden="true"
            >
              📖
            </div>
            <div className="min-w-0">
              <h2
                id="bear-guide-modal-title"
                className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] truncate"
              >
                วิธีใช้งานน้องหมี (แผนผังปุ่ม & สิทธิ์ผู้กด)
              </h2>
              <p className="text-xs text-[#7C4D33] truncate">
                เปิดจากอุ้งเท้าขวา · สามารถดาวน์โหลดเป็น PDF, ไฟล์ภาพ PNG หรือสั่งพิมพ์ได้
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenQuickQa && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQuickQa();
                }}
                className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <MessageCircleQuestion className="w-4 h-4 shrink-0" />
                <span>ถามไวตอบไว (ขาซ้าย)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={busyMode !== null}
              className="min-h-[40px] px-3.5 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#F9A8D4] text-[#BE185D] text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55"
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>{busyMode === 'png' ? 'กำลังสร้างภาพ...' : 'ดาวน์โหลดภาพ (PNG)'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={busyMode !== null}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs disabled:opacity-55"
            >
              {busyMode === 'pdf' ? (
                <Download className="w-4 h-4 shrink-0 animate-bounce" />
              ) : (
                <FileText className="w-4 h-4 shrink-0" />
              )}
              <span>{busyMode === 'pdf' ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[40px] px-3 rounded-xl bg-[#FEF9C3] hover:bg-[#FEF08A] border border-[#FDE047] text-[#4A2511] text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title="สั่งพิมพ์หน้านี้เป็นกระดาษหรือ Save as PDF"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span className="hidden @tablet:inline">สั่งพิมพ์</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดคู่มือวิธีใช้งานน้องหมี"
              className="w-10 h-10 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#FBCFE8] text-[#7C4D33] hover:text-[#4A2511] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status Toast inside Modal */}
        {feedback && (
          <div
            className={`px-5 py-2.5 text-xs @tablet:text-sm font-medium flex items-center gap-2 border-b bear-guide-no-print ${
              feedback.type === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Scrollable Poster + Legend Cards */}
        <div className="flex-1 overflow-y-auto bg-[#FFFDF7] p-3.5 @tablet:p-6 space-y-5 bear-guide-scroll">
          {/* Vector Poster with Pointer Arrows (Used directly for PNG/PDF/Print output) */}
          <div className="w-full bg-white border-2 border-[#FCE7F3] rounded-2xl @tablet:rounded-3xl p-2 @tablet:p-4 shadow-xs overflow-x-auto bear-guide-print-sheet">
            <svg
              ref={posterSvgRef}
              viewBox="0 0 1120 790"
              className="w-full min-w-[760px] @desktop:min-w-0 h-auto block mx-auto"
              role="img"
              aria-label="แผนผังวิธีใช้งานน้องหมี แสดงลูกศรชี้จุดกดและผู้มีสิทธิ์กดแต่ละส่วน"
              style={{ fontFamily: POSTER_FONT }}
            >
              <defs>
                <linearGradient id="guide-bg-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFFBEB" />
                  <stop offset="55%" stopColor="#FFFDF7" />
                  <stop offset="100%" stopColor="#FDF2F8" />
                </linearGradient>
                <marker
                  id="arrow-purple"
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M0,1 L9,5 L0,9 Z" fill="#7C3AED" />
                </marker>
                <marker
                  id="arrow-amber"
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M0,1 L9,5 L0,9 Z" fill="#D97706" />
                </marker>
                <marker
                  id="arrow-pink"
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M0,1 L9,5 L0,9 Z" fill="#DB2777" />
                </marker>
                <marker
                  id="arrow-blue"
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M0,1 L9,5 L0,9 Z" fill="#2563EB" />
                </marker>
                <marker
                  id="arrow-emerald"
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M0,1 L9,5 L0,9 Z" fill="#059669" />
                </marker>
                <marker
                  id="arrow-rose"
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M0,1 L9,5 L0,9 Z" fill="#E11D48" />
                </marker>
                <marker
                  id="arrow-gold"
                  markerWidth="10"
                  markerHeight="10"
                  refX="8"
                  refY="5"
                  orient="auto"
                >
                  <path d="M0,1 L9,5 L0,9 Z" fill="#B45309" />
                </marker>
              </defs>

              {/* Poster Background */}
              <rect x="0" y="0" width="1120" height="790" rx="26" fill="url(#guide-bg-grad)" />
              <rect
                x="14"
                y="14"
                width="1092"
                height="762"
                rx="22"
                fill="none"
                stroke="#FBCFE8"
                strokeWidth="2.5"
              />

              {/* Header Banner */}
              <rect
                x="34"
                y="26"
                width="1052"
                height="74"
                rx="18"
                fill="#FFFFFF"
                stroke="#F9A8D4"
                strokeWidth="2"
              />
              <text
                x="560"
                y="57"
                textAnchor="middle"
                fill="#4A2511"
                fontSize="24"
                fontWeight="700"
                fontFamily={POSTER_FONT}
              >
                คู่มือวิธีใช้งานน้องหมี · บ้านน้องหมี (ใครกดปุ่มไหนได้บ้าง)
              </text>
              <text
                x="560"
                y="84"
                textAnchor="middle"
                fill="#7C4D33"
                fontSize="14.5"
                fontWeight="500"
                fontFamily={POSTER_FONT}
              >
                แตะแต่ละส่วนบนตัวน้องหมีเพื่อเปิดใช้งานตามสิทธิ์ · ปุ่มกิจกรรมที่ต้องทำจะขึ้นอัตโนมัติตามช่วงเวลาของวัน
              </text>

              {/* Center Decorative Spotlight Halo behind Sitting Bear */}
              <circle cx="560" cy="390" r="185" fill="#FFFFFF" stroke="#FCE7F3" strokeWidth="3" />
              <circle
                cx="560"
                cy="390"
                r="172"
                fill="#FFFBEB"
                stroke="#FDE68A"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />

              {/* Centered Sitting Bear Illustration (scaled 1.8x at translate(362, 165)) */}
              <g transform="translate(362, 165) scale(1.8)">
                {/* Cushion shadow */}
                <ellipse cx="110" cy="196" rx="68" ry="12" fill="#FCE7F3" />
                {/* Ears */}
                <circle cx="66" cy="48" r="22" fill="#C68B59" stroke="#7C4D33" strokeWidth="3.5" />
                <circle cx="66" cy="48" r="11" fill="#FBCFE8" />
                <circle cx="154" cy="48" r="22" fill="#C68B59" stroke="#7C4D33" strokeWidth="3.5" />
                <circle cx="154" cy="48" r="11" fill="#FBCFE8" />

                {/* Torso & Tummy */}
                <ellipse cx="110" cy="152" rx="52" ry="44" fill="#C68B59" stroke="#7C4D33" strokeWidth="3.5" />
                <ellipse cx="110" cy="156" rx="33" ry="28" fill="#FDF2F8" stroke="#F472B6" strokeWidth="2.6" />
                <path
                  d="M110 165 C110 165 98 157.5 98 150.5 C98 146.8 101 144 104.5 144 C106.9 144 108.9 145.3 110 147.2 C111.1 145.3 113.1 144 115.5 144 C119 144 122 146.8 122 150.5 C122 157.5 110 165 110 165 Z"
                  fill="#EC4899"
                />

                {/* Arms */}
                <ellipse
                  cx="66"
                  cy="144"
                  rx="15"
                  ry="24"
                  transform="rotate(24 66 144)"
                  fill="#C68B59"
                  stroke="#7C4D33"
                  strokeWidth="3.5"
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
                />

                {/* Left Hind Paw (Quick Q&A) */}
                <g>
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
                    fill="#DBEAFE"
                  />
                  <circle cx="69" cy="176" r="3" fill="#60A5FA" />
                  <circle cx="77" cy="174" r="3" fill="#60A5FA" />
                  <circle cx="84" cy="177" r="3" fill="#60A5FA" />
                </g>

                {/* Right Hind Paw (Usage Guide + PDF/PNG) */}
                <g>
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
                    fill="#D1FAE5"
                  />
                  <circle cx="136" cy="177" r="3" fill="#34D399" />
                  <circle cx="143" cy="174" r="3" fill="#34D399" />
                  <circle cx="151" cy="176" r="3" fill="#34D399" />
                </g>

                {/* Head */}
                <ellipse cx="110" cy="84" rx="54" ry="46" fill="#C68B59" stroke="#7C4D33" strokeWidth="3.5" />
                {/* Cheeks */}
                <ellipse cx="73" cy="96" rx="10" ry="6" fill="#F9A8D4" opacity="0.82" />
                <ellipse cx="147" cy="96" rx="10" ry="6" fill="#F9A8D4" opacity="0.7" />
                {/* Snout & Nose */}
                <ellipse cx="110" cy="97" rx="22" ry="16" fill="#FFFBEB" />
                <ellipse cx="110" cy="91" rx="7.5" ry="5.5" fill="#4A2511" />
                <ellipse cx="108" cy="89.5" rx="2" ry="1.2" fill="#FFFFFF" opacity="0.8" />
                <path
                  d="M110 96.5 L110 101 M102 101 Q106 106 110 101 Q114 106 118 101"
                  fill="none"
                  stroke="#4A2511"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Eyes */}
                <circle cx="88" cy="80" r="6.5" fill="#4A2511" />
                <circle cx="86" cy="77.5" r="2.2" fill="#FFFFFF" />
                <circle cx="132" cy="80" r="6.5" fill="#4A2511" />
                <circle cx="130" cy="77.5" r="2.2" fill="#FFFFFF" />

                {/* Mini Birthday Cake Illustration on Top of Head (Birthday feature indicator) */}
                <g transform="translate(88, 10)">
                  <rect
                    x="4"
                    y="15"
                    width="36"
                    height="15"
                    rx="5"
                    fill="#FFF1F2"
                    stroke="#E11D48"
                    strokeWidth="2"
                  />
                  <path
                    d="M4 19 Q13 24 22 19 Q31 24 40 19"
                    fill="none"
                    stroke="#F472B6"
                    strokeWidth="2.2"
                  />
                  <rect x="20" y="5" width="4" height="10" rx="1.5" fill="#FDE047" stroke="#B45309" strokeWidth="1.2" />
                  <path d="M22 0 Q25 4 22 6 Q19 4 22 0 Z" fill="#F97316" />
                </g>

                {/* Hotspot Ring Highlights */}
                {/* Forehead ring */}
                <ellipse
                  cx="110"
                  cy="56"
                  rx="20"
                  ry="10"
                  fill="#7C3AED"
                  fillOpacity="0.14"
                  stroke="#7C3AED"
                  strokeWidth="1.8"
                  strokeDasharray="3 2.5"
                />
                {/* Nose ring */}
                <circle
                  cx="110"
                  cy="91"
                  r="11"
                  fill="none"
                  stroke="#D97706"
                  strokeWidth="1.8"
                  strokeDasharray="3 2.5"
                />
                {/* Left cheek ring */}
                <circle
                  cx="73"
                  cy="96"
                  r="11.5"
                  fill="none"
                  stroke="#B45309"
                  strokeWidth="1.8"
                  strokeDasharray="3 2.5"
                />
                {/* Left hind paw ring */}
                <circle
                  cx="76"
                  cy="185"
                  r="19"
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="1.8"
                  strokeDasharray="3 2.5"
                />
                {/* Right hind paw ring */}
                <circle
                  cx="144"
                  cy="185"
                  r="19"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="1.8"
                  strokeDasharray="3 2.5"
                />
              </g>

              {/* ================= LEFT CALLOUT CARDS ================= */}

              {/* 1. Birthday Cake on Head */}
              <g>
                <rect
                  x="34"
                  y="124"
                  width="302"
                  height="136"
                  rx="18"
                  fill="#FFFFFF"
                  stroke="#FECDD3"
                  strokeWidth="2.2"
                />
                <rect x="48" y="138" width="28" height="28" rx="9" fill="#E11D48" />
                <text
                  x="62"
                  y="157"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="15"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  7
                </text>
                <text
                  x="86"
                  y="157"
                  fill="#9F1239"
                  fontSize="17"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  เค้กบนหัว (เฉพาะวันเกิด)
                </text>
                <rect x="48" y="175" width="212" height="24" rx="8" fill="#FFF1F2" />
                <text
                  x="58"
                  y="191.5"
                  fill="#BE123C"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ผู้กดได้: เจ้าของวันเกิด & ทุกคน
                </text>
                <text x="48" y="218" fill="#4A2511" fontSize="13" fontFamily={POSTER_FONT}>
                  • แตะเค้กเพื่อตกแต่งสี หน้าเค้ก และคำอวยพร
                </text>
                <text x="48" y="238" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • แสดงเฉพาะวันเกิดครบ 24 ชั่วโมง
                </text>
                <path
                  d="M 336 192 C 415 192, 448 205, 514 205"
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="2.8"
                  markerEnd="url(#arrow-rose)"
                />
              </g>

              {/* 2. Left Cheek (Mock Time Simulator) */}
              <g>
                <rect
                  x="34"
                  y="286"
                  width="302"
                  height="142"
                  rx="18"
                  fill="#FFFFFF"
                  stroke="#FCD34D"
                  strokeWidth="2.2"
                />
                <rect x="48" y="300" width="28" height="28" rx="9" fill="#B45309" />
                <text
                  x="62"
                  y="319"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="15"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  6
                </text>
                <text
                  x="86"
                  y="319"
                  fill="#92400E"
                  fontSize="17"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  แก้มซ้ายน้องหมี (จุดลับ)
                </text>
                <rect x="48" y="337" width="218" height="24" rx="8" fill="#FEF3C7" />
                <text
                  x="58"
                  y="353.5"
                  fill="#92400E"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ผู้กดได้: แอดมิน / ผู้ทดสอบระบบ
                </text>
                <text x="48" y="381" fill="#4A2511" fontSize="13" fontFamily={POSTER_FONT}>
                  • เปิดโหมดจำลองวัน–เวลาสำหรับทดสอบ
                </text>
                <text x="48" y="401" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • ดูตัวอย่างปุ่มคำสั่งแต่ละช่วงเวลาล่วงหน้า
                </text>
                <path
                  d="M 336 355 C 402 355, 428 338, 472 338"
                  fill="none"
                  stroke="#B45309"
                  strokeWidth="2.8"
                  markerEnd="url(#arrow-gold)"
                />
              </g>

              {/* 3. Left Hind Paw (Quick Q&A) */}
              <g>
                <rect
                  x="34"
                  y="454"
                  width="302"
                  height="156"
                  rx="18"
                  fill="#FFFFFF"
                  stroke="#93C5FD"
                  strokeWidth="2.2"
                />
                <rect x="48" y="468" width="28" height="28" rx="9" fill="#2563EB" />
                <text
                  x="62"
                  y="487"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="15"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  4
                </text>
                <text
                  x="86"
                  y="487"
                  fill="#1E40AF"
                  fontSize="17"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ขาซ้าย (อุ้งเท้าซ้าย)
                </text>
                <rect x="48" y="505" width="218" height="24" rx="8" fill="#EFF6FF" />
                <text
                  x="58"
                  y="521.5"
                  fill="#1D4ED8"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ผู้กดได้: น้องๆ ทุกคน & พี่เลี้ยง
                </text>
                <text x="48" y="549" fill="#4A2511" fontSize="13" fontFamily={POSTER_FONT}>
                  • เปิดหน้า "ถามไวตอบไว" กับน้องหมี
                </text>
                <text x="48" y="569" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • ถามเรื่องเวลา ตารางซักผ้า วันเกิด กติกาบ้าน
                </text>
                <text x="48" y="589" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • เลือกคำถามยอดฮิตหรือพิมพ์ถามได้ทันที
                </text>
                <path
                  d="M 336 532 C 402 532, 424 504, 463 500"
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.8"
                  markerEnd="url(#arrow-blue)"
                />
              </g>

              {/* ================= RIGHT CALLOUT CARDS ================= */}

              {/* 4. Forehead (Manager & Creator) */}
              <g>
                <rect
                  x="784"
                  y="118"
                  width="302"
                  height="142"
                  rx="18"
                  fill="#FFFFFF"
                  stroke="#C4B5FD"
                  strokeWidth="2.2"
                />
                <rect x="798" y="132" width="28" height="28" rx="9" fill="#7C3AED" />
                <text
                  x="812"
                  y="151"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="15"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  2
                </text>
                <text
                  x="836"
                  y="151"
                  fill="#5B21B6"
                  fontSize="17"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  หน้าผากน้องหมี (จุดลับ)
                </text>
                <rect x="798" y="169" width="206" height="24" rx="8" fill="#F5F3FF" />
                <text
                  x="808"
                  y="185.5"
                  fill="#6D28D9"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ผู้กดได้: ผู้จัดการ & ผู้สร้าง
                </text>
                <text x="798" y="213" fill="#4A2511" fontSize="13" fontFamily={POSTER_FONT}>
                  • ใส่รหัส PIN เข้าสู่หน้าตั้งค่าและรายงาน
                </text>
                <text x="798" y="233" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • จัดการสมาชิก กฎบ้าน เวรพี่เลี้ยง & Google Sheet
                </text>
                <path
                  d="M 784 188 C 700 188, 675 264, 598 265"
                  fill="none"
                  stroke="#7C3AED"
                  strokeWidth="2.8"
                  markerEnd="url(#arrow-purple)"
                />
              </g>

              {/* 5. Nose (Caregivers) */}
              <g>
                <rect
                  x="784"
                  y="276"
                  width="302"
                  height="148"
                  rx="18"
                  fill="#FFFFFF"
                  stroke="#FCD34D"
                  strokeWidth="2.2"
                />
                <rect x="798" y="290" width="28" height="28" rx="9" fill="#D97706" />
                <text
                  x="812"
                  y="309"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="15"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  3
                </text>
                <text
                  x="836"
                  y="309"
                  fill="#92400E"
                  fontSize="17"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  จมูกน้องหมี (มุมพี่เลี้ยง)
                </text>
                <rect x="798" y="327" width="184" height="24" rx="8" fill="#FFFBEB" />
                <text
                  x="808"
                  y="343.5"
                  fill="#B45309"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ผู้กดได้: พี่เลี้ยงทุกคน
                </text>
                <text x="798" y="371" fill="#4A2511" fontSize="13" fontFamily={POSTER_FONT}>
                  • กดเข้า–ออกงาน (กะละ 8 ชม.) & แจ้งลางาน
                </text>
                <text x="798" y="391" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • เปิดปุ่ม "นอกเวลางาน" & ตั้งค่าสิทธิ์ปุ่ม
                </text>
                <text x="798" y="411" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • ดูปฏิทินเวรทำงานของพี่เลี้ยงทุกคน
                </text>
                <path
                  d="M 784 342 C 700 342, 650 329, 581 329"
                  fill="none"
                  stroke="#D97706"
                  strokeWidth="2.8"
                  markerEnd="url(#arrow-amber)"
                />
              </g>

              {/* 6. Tummy (Kids & Caregivers — Routine Actions) */}
              <g>
                <rect
                  x="784"
                  y="440"
                  width="302"
                  height="164"
                  rx="18"
                  fill="#FFFFFF"
                  stroke="#F472B6"
                  strokeWidth="2.4"
                />
                <rect x="798" y="454" width="28" height="28" rx="9" fill="#DB2777" />
                <text
                  x="812"
                  y="473"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="15"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  1
                </text>
                <text
                  x="836"
                  y="473"
                  fill="#9D174D"
                  fontSize="17"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ท้องน้องหมี (หัวใจชมพู)
                </text>
                <rect x="798" y="491" width="224" height="24" rx="8" fill="#FDF2F8" />
                <text
                  x="808"
                  y="507.5"
                  fill="#BE185D"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ผู้กดได้: น้องๆ ทุกคน & พี่เลี้ยง
                </text>
                <text x="798" y="535" fill="#4A2511" fontSize="13" fontWeight="600" fontFamily={POSTER_FONT}>
                  • แตะเพื่อเปิด/ปิดประกาศและแผงปุ่มกิจกรรม
                </text>
                <text x="798" y="555" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • แสดงปุ่มกำหนดเวลากิจกรรมที่ต้องทำตามช่วงเวลา
                </text>
                <text x="798" y="575" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • มีตารางซักผ้าวันนี้ & เมนูเพิ่มเติมอื่นๆ (แจ้งป่วย/เบิก)
                </text>
                <text x="798" y="593" fill="#9D174D" fontSize="11.5" fontWeight="600" fontFamily={POSTER_FONT}>
                  * ปุ่มหลักที่ใช้บ่อยที่สุดของน้องๆ ทุกคน
                </text>
                <path
                  d="M 784 510 C 708 510, 672 448, 622 446"
                  fill="none"
                  stroke="#DB2777"
                  strokeWidth="3.2"
                  markerEnd="url(#arrow-pink)"
                />
              </g>

              {/* 7. Right Hind Paw (Usage Guide + Print PDF / Image) */}
              <g>
                <rect
                  x="784"
                  y="620"
                  width="302"
                  height="136"
                  rx="18"
                  fill="#FFFFFF"
                  stroke="#6EE7B7"
                  strokeWidth="2.2"
                />
                <rect x="798" y="634" width="28" height="28" rx="9" fill="#059669" />
                <text
                  x="812"
                  y="653"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="15"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  5
                </text>
                <text
                  x="836"
                  y="653"
                  fill="#065F46"
                  fontSize="17"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  อุ้งเท้าขวา (ขาขวา)
                </text>
                <rect x="798" y="671" width="150" height="24" rx="8" fill="#ECFDF5" />
                <text
                  x="808"
                  y="687.5"
                  fill="#047857"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ผู้กดได้: ทุกคน
                </text>
                <text x="798" y="715" fill="#4A2511" fontSize="13" fontFamily={POSTER_FONT}>
                  • เปิดคู่มือวิธีใช้งานน้องหมีฉบับนี้
                </text>
                <text x="798" y="735" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  • ดาวน์โหลดเป็น PDF, รูปภาพ PNG หรือสั่งพิมพ์
                </text>
                <path
                  d="M 784 684 C 710 684, 686 520, 656 504"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.8"
                  markerEnd="url(#arrow-emerald)"
                />
              </g>

              {/* Bottom Left Summary Box: Scheduled Kid Activity Buttons */}
              <g>
                <rect
                  x="34"
                  y="628"
                  width="726"
                  height="128"
                  rx="18"
                  fill="#FFFFFF"
                  stroke="#FBCFE8"
                  strokeWidth="2"
                />
                <text
                  x="52"
                  y="656"
                  fill="#9D174D"
                  fontSize="15.5"
                  fontWeight="700"
                  fontFamily={POSTER_FONT}
                >
                  ตัวอย่างปุ่มกำหนดเวลากิจกรรมที่ต้องทำ (กดที่ท้องน้องหมี · ปุ่มขึ้นอัตโนมัติตามช่วงเวลา)
                </text>
                <text x="52" y="683" fill="#4A2511" fontSize="13.5" fontWeight="600" fontFamily={POSTER_FONT}>
                  ช่วงเช้า:  ตื่นนอน / แปรงฟัน  →  กินข้าวเช้า  →  ไปโรงเรียน (เช็คเวลาเข้าเรียน / นับมาสาย)
                </text>
                <text x="52" y="708" fill="#4A2511" fontSize="13.5" fontWeight="600" fontFamily={POSTER_FONT}>
                  ช่วงเย็น–ค่ำ:  กลับบ้าน + เก็บมือถือ  →  ตรวจชุด + ขอรับมือถือ  →  ขยายเวลาทำการบ้าน  →  คืนมือถือก่อนนอน
                </text>
                <text x="52" y="734" fill="#7C4D33" fontSize="12.5" fontFamily={POSTER_FONT}>
                  * วันหยุด / วันเสาร์อิสระ จะปรับปุ่มให้อัตโนมัติ และพี่เลี้ยงสามารถตั้งค่าเปิด–ปิดหรือเพิ่มปุ่มคำสั่งพิเศษได้
                </text>
              </g>
            </svg>
          </div>

          {/* Accessible Quick-Read Card Grid below poster (Hidden in Print if user only wants clean 1-page poster, or kept cleanly) */}
          <div className="bear-guide-no-print">
            <h3 className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] mb-3">
              สรุปสิทธิ์และวิธีใช้งานแต่ละส่วนบนตัวน้องหมี
            </h3>
            <div className="grid grid-cols-1 @tablet:grid-cols-2 @desktop:grid-cols-3 gap-3">
              {GUIDE_ITEMS.map((item) => (
                <div
                  key={item.number}
                  className="bg-white border border-[#FCE7F3] rounded-2xl p-4 shadow-2xs flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-[#4A2511] text-white text-xs font-display font-bold flex items-center justify-center shrink-0">
                        {item.number}
                      </span>
                      <span className="font-display font-bold text-sm text-[#4A2511]">
                        {item.partName}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-lg border text-xs font-display font-semibold ${item.badgeClass}`}
                    >
                      ผู้กดได้: {item.whoCanPress}
                    </span>
                  </div>
                  <p className="text-xs @tablet:text-[13px] text-[#7C4D33] leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
