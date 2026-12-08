import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Clock,
  Download,
  Globe,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  SwitchCamera,
} from 'lucide-react';
import { TEAM_META } from '../data/initialData';
import { ActionDefinition, CameraFrameStyle, Member } from '../types/routine';
import { formatBangkokInternetDateTime } from '../services/internetTimeAndLine';
import { getMemberEmoji, MemberAvatar } from './MemberAvatar';

interface ClockOutTimeDisplay {
  clockInTimeShort: string;
  clockOutTimeShort: string;
  clockOutDateLine: string;
  isNextDay: boolean;
  compactLabel: string;
  photoStampLabel: string;
}

function formatClockOutAfterHours(
  nowMs: number,
  offsetMs: number,
  hours: number
): ClockOutTimeDisplay {
  const startDt = formatBangkokInternetDateTime(nowMs, offsetMs);
  const endMs = nowMs + hours * 60 * 60 * 1000;
  const endDt = formatBangkokInternetDateTime(endMs, offsetMs);
  const startShort = startDt.timeLine.replace(/:\d{2}\s*น\.$/, ' น.');
  const endShort = endDt.timeLine.replace(/:\d{2}\s*น\.$/, ' น.');
  const isNextDay = startDt.dateLine !== endDt.dateLine;
  const compactLabel = isNextDay
    ? `${endShort} (วันถัดไป · ${endDt.dateLine})`
    : `${endShort} (${endDt.dateLine})`;
  const photoStampLabel = isNextDay
    ? `${endShort} (วันถัดไป · ${endDt.dateLine})`
    : `${endShort} · ${endDt.dateLine}`;

  return {
    clockInTimeShort: startShort,
    clockOutTimeShort: endShort,
    clockOutDateLine: endDt.dateLine,
    isNextDay,
    compactLabel,
    photoStampLabel,
  };
}

interface CameraCheckInViewProps {
  member: Member;
  action: ActionDefinition;
  watermarkText: string;
  frameStyle: CameraFrameStyle;
  internetTimeOffsetMs: number;
  internetTimeSynced: boolean;
  lineNotifyEnabled: boolean;
  isSubmitting?: boolean;
  customBadgeSubtitle?: string;
  customAvatarEmoji?: string;
  confirmButtonLabel?: string;
  switchToPinLabel?: string;
  clockOutAfterHours?: number;
  photoTimePrefix?: string;
  secondaryStampLine?: string;
  defaultFacingMode?: 'environment' | 'user';
  onConfirmPhoto: (
    photoDataUrl: string,
    internetTimeText: string,
    clockOutTimeText?: string
  ) => void;
  onSwitchToPin?: () => void;
}

interface FramePalette {
  outerBg: string;
  innerBorder: string;
  accent: string;
  accentSoft: string;
  textMain: string;
  textMuted: string;
  badgeBg: string;
  twBorder: string;
  twFrameBg: string;
}

const FRAME_PALETTES: Record<CameraFrameStyle, FramePalette> = {
  bear_pink: {
    outerBg: '#FDF2F8',
    innerBorder: '#F9A8D4',
    accent: '#DB2777',
    accentSoft: '#FCE7F3',
    textMain: '#4A2511',
    textMuted: '#7C4D33',
    badgeBg: '#FFFBEB',
    twBorder: 'border-[#F9A8D4]',
    twFrameBg: 'bg-[#FDF2F8]',
  },
  lemon_cream: {
    outerBg: '#FFFBEB',
    innerBorder: '#FCD34D',
    accent: '#B45309',
    accentSoft: '#FEF3C7',
    textMain: '#4A2511',
    textMuted: '#78350F',
    badgeBg: '#FDF2F8',
    twBorder: 'border-[#FCD34D]',
    twFrameBg: 'bg-[#FFFBEB]',
  },
  sky_mint: {
    outerBg: '#F0F9FF',
    innerBorder: '#7DD3FC',
    accent: '#0369A1',
    accentSoft: '#E0F2FE',
    textMain: '#1E293B',
    textMuted: '#475569',
    badgeBg: '#FFFFFF',
    twBorder: 'border-[#7DD3FC]',
    twFrameBg: 'bg-[#F0F9FF]',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCuteBearIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Ears
  ctx.fillStyle = '#C68B59';
  ctx.strokeStyle = '#7C4D33';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(-11, -10, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(11, -10, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Head
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Snout
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.ellipse(0, 3, 6.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes & Nose
  ctx.fillStyle = '#4A2511';
  ctx.beginPath();
  ctx.arc(-5, -2, 1.8, 0, Math.PI * 2);
  ctx.arc(5, -2, 1.8, 0, Math.PI * 2);
  ctx.arc(0, 1.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCuteHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size, -size * 0.2, -size * 0.5, -size, 0, -size * 0.35);
  ctx.bezierCurveTo(size * 0.5, -size, size, -size * 0.2, 0, size * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

async function loadOptionalImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Renders the final framed Polaroid-style check-in photo with:
 * - Cute pastel border + corner hearts + mini bear emblem
 * - Centered "barnhem" watermark right across the center of the photo
 * - Bottom identity card with member's profile photo/initial, nickname, full name, action name, and authoritative Internet Time
 */
async function renderFramedCheckInCanvas(params: {
  source: HTMLVideoElement | HTMLImageElement;
  sourceWidth: number;
  sourceHeight: number;
  mirrorHorizontal: boolean;
  member: Member;
  action: ActionDefinition;
  watermarkText: string;
  frameStyle: CameraFrameStyle;
  internetDateLine: string;
  internetTimeLine: string;
  customBadgeSubtitle?: string;
  customAvatarEmoji?: string;
  clockOutStampLine?: string;
  clockOutAfterHours?: number;
  photoTimePrefix?: string;
  secondaryStampLine?: string;
}): Promise<string> {
  const {
    source,
    sourceWidth,
    sourceHeight,
    mirrorHorizontal,
    member,
    action,
    watermarkText,
    frameStyle,
    internetDateLine,
    internetTimeLine,
    customBadgeSubtitle,
    customAvatarEmoji,
    clockOutStampLine,
    clockOutAfterHours,
    photoTimePrefix,
    secondaryStampLine,
  } = params;

  const palette = FRAME_PALETTES[frameStyle] ?? FRAME_PALETTES.bear_pink;
  const hasSecondaryStamp = Boolean(clockOutStampLine || secondaryStampLine);
  const W = 720;
  const topHeaderH = 68;
  const bottomStripH = hasSecondaryStamp ? 214 : 166;
  const H = hasSecondaryStamp ? 1008 : 960;
  const pad = 28;
  const photoX = pad;
  const photoY = topHeaderH;
  const photoW = W - pad * 2;
  const photoH = H - topHeaderH - bottomStripH - 18;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  // 1. Cute pastel outer frame background
  ctx.fillStyle = palette.outerBg;
  ctx.fillRect(0, 0, W, H);

  // Decorative inner border around entire Polaroid
  drawRoundedRect(ctx, 12, 12, W - 24, H - 24, 34);
  ctx.strokeStyle = palette.innerBorder;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Top Header Strip (Cute bear + Action Title)
  drawCuteBearIcon(ctx, 56, 39, 0.95);
  ctx.fillStyle = palette.textMain;
  ctx.font = '700 24px "Prompt", "Anuphan", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(action.label.slice(0, 28), 86, 40);

  // Corner cute hearts on header right
  drawCuteHeart(ctx, W - 52, 41, 13, palette.innerBorder);
  drawCuteHeart(ctx, W - 78, 37, 9, palette.accent);

  // 2. Clipped Photo Viewport (cover-fit)
  ctx.save();
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 28);
  ctx.clip();

  const srcAspect = sourceWidth / Math.max(1, sourceHeight);
  const dstAspect = photoW / photoH;
  let sx = 0;
  let sy = 0;
  let sw = sourceWidth;
  let sh = sourceHeight;

  if (srcAspect > dstAspect) {
    sw = sourceHeight * dstAspect;
    sx = (sourceWidth - sw) / 2;
  } else {
    sh = sourceWidth / dstAspect;
    sy = (sourceHeight - sh) / 2;
  }

  ctx.save();
  if (mirrorHorizontal) {
    ctx.translate(photoX + photoW, photoY);
    ctx.scale(-1, 1);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, photoW, photoH);
  } else {
    ctx.drawImage(source, sx, sy, sw, sh, photoX, photoY, photoW, photoH);
  }
  ctx.restore();

  // Subtle cute corner ribbon sparkles inside photo
  drawCuteHeart(ctx, photoX + 32, photoY + 34, 11, 'rgba(255,255,255,0.85)');
  drawCuteHeart(ctx, photoX + photoW - 32, photoY + 34, 11, 'rgba(255,255,255,0.85)');
  drawCuteHeart(ctx, photoX + 32, photoY + photoH - 28, 10, 'rgba(255,255,255,0.75)');
  drawCuteHeart(ctx, photoX + photoW - 32, photoY + photoH - 28, 10, 'rgba(255,255,255,0.75)');

  // 3. CENTERED "barnhem" WATERMARK right across the middle of the photo!
  const wm = (watermarkText || 'barnhem').trim();
  const centerX = photoX + photoW / 2;
  const centerY = photoY + photoH / 2;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 68px "Prompt", system-ui, sans-serif';
  // Soft pink-brown halo shadow so watermark stands out on both light & dark photos
  ctx.shadowColor = 'rgba(74, 37, 17, 0.45)';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.6)';
  ctx.strokeText(wm, 0, -18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.fillText(wm, 0, -18);

  // Large, crystal-clear internet-time digits spaced well below centered watermark
  ctx.font = '800 58px "IBM Plex Mono", "Prompt", monospace';
  const timeMetrics = ctx.measureText(internetTimeLine);
  const pillPadX = 28;
  const timePillW = Math.min(photoW - 40, Math.max(300, timeMetrics.width + pillPadX * 2));
  const timePillH = 82;
  const timePillY = 165;

  ctx.save();
  ctx.shadowColor = 'rgba(74, 37, 17, 0.35)';
  ctx.shadowBlur = 14;
  drawRoundedRect(
    ctx,
    -timePillW / 2,
    timePillY - timePillH / 2,
    timePillW,
    timePillH,
    24
  );
  ctx.fillStyle = 'rgba(74, 37, 17, 0.46)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(249, 168, 212, 0.78)';
  ctx.stroke();
  ctx.restore();

  ctx.shadowColor = 'rgba(74, 37, 17, 0.65)';
  ctx.shadowBlur = 10;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(74, 37, 17, 0.78)';
  ctx.strokeText(internetTimeLine, 0, timePillY + 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.fillText(internetTimeLine, 0, timePillY + 2);
  ctx.restore();

  ctx.restore(); // End photo clip

  // Cute border around photo viewport
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 28);
  ctx.strokeStyle = palette.innerBorder;
  ctx.lineWidth = 4;
  ctx.stroke();

  // 4. Bottom Cute Identity & Internet Timestamp Card
  const cardY = photoY + photoH + 16;
  const cardH = bottomStripH - 18;
  drawRoundedRect(ctx, photoX, cardY, photoW, cardH, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = palette.innerBorder;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Member Circular Profile Avatar on left of bottom card
  const avatarCx = photoX + 58;
  const avatarCy = cardY + cardH / 2;
  const avatarR = 38;
  const avatarImg = await loadOptionalImage(member.avatarUrl);

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.closePath();
  if (avatarImg) {
    ctx.clip();
    ctx.drawImage(avatarImg, avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
  } else {
    ctx.fillStyle = palette.accentSoft;
    ctx.fill();
    ctx.font = '38px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(customAvatarEmoji || getMemberEmoji(member.nickname), avatarCx, avatarCy + 2);
  }
  ctx.restore();

  // Avatar ring
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.strokeStyle = palette.innerBorder;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Member Name & Team
  const infoX = avatarCx + avatarR + 18;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.textMain;
  ctx.font = '700 28px "Prompt", sans-serif';
  ctx.fillText(`${member.nickname} (${member.fullName})`.slice(0, 32), infoX, cardY + 20);

  ctx.fillStyle = palette.accent;
  ctx.font = '600 18px "Anuphan", sans-serif';
  ctx.fillText(
    customBadgeSubtitle || `${TEAM_META[member.team].name} · ยืนยันผ่านกล้อง ${wm}`,
    infoX,
    cardY + 56
  );

  // Authoritative Internet Time Pill
  const timeBoxY = cardY + (hasSecondaryStamp ? 86 : 90);
  const pillW = photoW - (infoX - photoX) - 18;
  drawRoundedRect(ctx, infoX, timeBoxY, pillW, 40, 12);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();
  ctx.strokeStyle = palette.innerBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = palette.textMuted;
  ctx.font = '600 17px "IBM Plex Mono", "Anuphan", monospace';
  ctx.textBaseline = 'middle';
  const timePrefix =
    photoTimePrefix || (clockOutStampLine ? 'เข้างาน' : 'เวลาอินเทอร์เน็ต');
  ctx.fillText(
    `🌐 ${timePrefix}: ${internetDateLine} · ${internetTimeLine}`,
    infoX + 12,
    timeBoxY + 21
  );

  // Optional Secondary Stamp Pill (8-hour Clock-Out preview on Clock-In, or worked summary on Clock-Out)
  if (hasSecondaryStamp) {
    const outBoxY = timeBoxY + 48;
    drawRoundedRect(ctx, infoX, outBoxY, pillW, 42, 12);
    ctx.fillStyle = '#ECFDF5';
    ctx.fill();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#065F46';
    ctx.font = '700 17px "Prompt", "Anuphan", sans-serif';
    ctx.textBaseline = 'middle';
    const hrs = clockOutAfterHours ?? 8;
    const secondaryText =
      secondaryStampLine || `⏰ ออกงานครบ ${hrs} ชม.: ${clockOutStampLine}`;
    ctx.fillText(secondaryText, infoX + 12, outBoxY + 22);
  }

  return canvas.toDataURL('image/jpeg', 0.86);
}

export const CameraCheckInView: React.FC<CameraCheckInViewProps> = ({
  member,
  action,
  watermarkText,
  frameStyle,
  internetTimeOffsetMs,
  internetTimeSynced,
  lineNotifyEnabled: _lineNotifyEnabled,
  isSubmitting = false,
  customBadgeSubtitle,
  customAvatarEmoji,
  confirmButtonLabel,
  switchToPinLabel,
  clockOutAfterHours,
  photoTimePrefix,
  secondaryStampLine,
  defaultFacingMode = 'environment',
  onConfirmPhoto,
  onSwitchToPin,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraRequestSeqRef = useRef(0);

  // Default to rear camera ('environment') automatically, switchable to front camera ('user')
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(defaultFacingMode);
  const [cameraState, setCameraState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [cameraError, setCameraError] = useState('');
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  const [capturedTimeText, setCapturedTimeText] = useState<string>('');
  const [capturedClockOut, setCapturedClockOut] = useState<ClockOutTimeDisplay | null>(null);
  const [savedPhotoFeedback, setSavedPhotoFeedback] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [tickNow, setTickNow] = useState(() => Date.now());

  const handleSavePhotoToDevice = useCallback(() => {
    if (!capturedPhotoUrl) return;
    const safeNick = (member.nickname || 'barnhem').replace(/[^\p{L}\p{N}_-]+/gu, '_');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const link = document.createElement('a');
    link.href = capturedPhotoUrl;
    link.download = `barnhem_${safeNick}_${stamp}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setSavedPhotoFeedback(true);
    window.setTimeout(() => setSavedPhotoFeedback(false), 2600);
  }, [capturedPhotoUrl, member.nickname]);

  const palette = FRAME_PALETTES[frameStyle] ?? FRAME_PALETTES.bear_pink;
  const watermark = (watermarkText || 'barnhem').trim();

  // Tick live internet time display every second
  useEffect(() => {
    const id = window.setInterval(() => setTickNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment') => {
      const requestSeq = ++cameraRequestSeqRef.current;
      stopCameraStream();
      setCameraState('loading');
      setCameraError('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('error');
        setCameraError('เบราว์เซอร์นี้ไม่รองรับการเปิดกล้องสด สามารถกดปุ่มเลือกรูปหรือถ่ายผ่านกล้องเครื่องด้านล่างได้เลย');
        return;
      }

      // Brief yield so mobile hardware cleanly releases the previous camera before opening the other lens
      await new Promise((r) => window.setTimeout(r, 80));
      if (cameraRequestSeqRef.current !== requestSeq) return;

      const tryConstraints: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { exact: mode },
            width: { ideal: 1080 },
            height: { ideal: 1440 },
          },
          audio: false,
        },
        {
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1080 },
            height: { ideal: 1440 },
          },
          audio: false,
        },
        {
          video: true,
          audio: false,
        },
      ];

      let stream: MediaStream | null = null;
      for (const constraints of tryConstraints) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch {
          // Try next fallback constraint
        }
      }

      // If another request superseded this one or component unmounted, stop immediately to prevent hardware lock
      if (cameraRequestSeqRef.current !== requestSeq) {
        if (stream) {
          stream.getTracks().forEach((t) => t.stop());
        }
        return;
      }

      if (!stream) {
        setCameraState('error');
        setCameraError(
          'ไม่สามารถเข้าถึงกล้องได้ (อาจยังไม่ได้กดอนุญาตกล้อง) สามารถลองเปิดใหม่หรือกดถ่ายจากกล้องเครื่องด้านล่างได้'
        );
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        const videoEl = videoRef.current;
        videoEl.srcObject = stream;
        await new Promise<void>((resolve) => {
          if (videoEl.readyState >= 1 && videoEl.videoWidth > 0) {
            resolve();
            return;
          }
          const onMeta = () => {
            videoEl.removeEventListener('loadedmetadata', onMeta);
            resolve();
          };
          videoEl.addEventListener('loadedmetadata', onMeta);
          window.setTimeout(resolve, 1200);
        });
        await videoEl.play().catch(() => {});
      }
      if (cameraRequestSeqRef.current === requestSeq) {
        setCameraState('ready');
      }
    },
    [stopCameraStream]
  );

  // Auto-open camera when mounted or facingMode changes (if not currently reviewing captured photo)
  useEffect(() => {
    if (capturedPhotoUrl) {
      cameraRequestSeqRef.current += 1;
      stopCameraStream();
      return;
    }
    void startCamera(facingMode);
    return () => {
      cameraRequestSeqRef.current += 1;
      stopCameraStream();
    };
  }, [facingMode, capturedPhotoUrl, startCamera, stopCameraStream]);

  const internetNow = formatBangkokInternetDateTime(tickNow, internetTimeOffsetMs);
  const liveClockOutInfo = clockOutAfterHours
    ? formatClockOutAfterHours(tickNow, internetTimeOffsetMs, clockOutAfterHours)
    : null;

  const handleSnapLivePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0 || isCapturing) return;

    setIsCapturing(true);
    try {
      const snapNowMs = Date.now();
      const snapTime = formatBangkokInternetDateTime(snapNowMs, internetTimeOffsetMs);
      const snapClockOut = clockOutAfterHours
        ? formatClockOutAfterHours(snapNowMs, internetTimeOffsetMs, clockOutAfterHours)
        : null;
      const dataUrl = await renderFramedCheckInCanvas({
        source: video,
        sourceWidth: video.videoWidth,
        sourceHeight: video.videoHeight,
        mirrorHorizontal: facingMode === 'user',
        member,
        action,
        watermarkText: watermark,
        frameStyle,
        internetDateLine: snapTime.dateLine,
        internetTimeLine: snapTime.timeLine,
        customBadgeSubtitle,
        customAvatarEmoji,
        clockOutStampLine: snapClockOut?.photoStampLabel,
        clockOutAfterHours,
        photoTimePrefix,
        secondaryStampLine,
      });
      setCapturedPhotoUrl(dataUrl);
      setCapturedTimeText(snapTime.fullLine);
      setCapturedClockOut(snapClockOut);
    } catch {
      setCameraError('เกิดข้อผิดพลาดขณะบันทึกภาพ กรุณาลองถ่ายใหม่อีกครั้ง');
    } finally {
      setIsCapturing(false);
    }
  };

  const handleFallbackFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsCapturing(true);
    try {
      const dataUrlRaw = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('read failed'));
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onerror = () => reject(new Error('decode failed'));
        el.onload = () => resolve(el);
        el.src = dataUrlRaw;
      });
      const snapNowMs = Date.now();
      const snapTime = formatBangkokInternetDateTime(snapNowMs, internetTimeOffsetMs);
      const snapClockOut = clockOutAfterHours
        ? formatClockOutAfterHours(snapNowMs, internetTimeOffsetMs, clockOutAfterHours)
        : null;
      const framed = await renderFramedCheckInCanvas({
        source: img,
        sourceWidth: img.naturalWidth,
        sourceHeight: img.naturalHeight,
        mirrorHorizontal: false,
        member,
        action,
        watermarkText: watermark,
        frameStyle,
        internetDateLine: snapTime.dateLine,
        internetTimeLine: snapTime.timeLine,
        customBadgeSubtitle,
        customAvatarEmoji,
        clockOutStampLine: snapClockOut?.photoStampLabel,
        clockOutAfterHours,
        photoTimePrefix,
        secondaryStampLine,
      });
      setCapturedPhotoUrl(framed);
      setCapturedTimeText(snapTime.fullLine);
      setCapturedClockOut(snapClockOut);
    } catch {
      setCameraError('ไม่สามารถโหลดไฟล์ภาพนี้ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsCapturing(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Top Identity & Internet Clock Status Strip */}
      <div className="flex items-center justify-between gap-2 bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {customAvatarEmoji ? (
            <div className="w-9 h-9 rounded-full bg-[#FEF3C7] border border-[#FCD34D] flex items-center justify-center text-lg shrink-0">
              {customAvatarEmoji}
            </div>
          ) : (
            <MemberAvatar member={member} size="sm" />
          )}
          <div className="min-w-0">
            <p className="font-display font-bold text-sm text-[#4A2511] truncate">
              {member.nickname}{' '}
              <span className="font-normal text-xs text-[#7C4D33]">({member.fullName})</span>
            </p>
            <p className="text-[11px] text-[#DB2777] font-medium flex items-center gap-1 truncate">
              <Globe className="w-3 h-3 shrink-0" />
              <span className="tabular-nums">
                เวลาเน็ต: {internetNow.timeLine}
                {internetTimeSynced ? ' (ซิงก์อัตโนมัติ)' : ''}
              </span>
            </p>
            {(capturedClockOut || liveClockOutInfo) && clockOutAfterHours && (
              <p className="text-[11px] text-[#047857] font-semibold flex items-center gap-1 truncate mt-0.5">
                <Clock className="w-3 h-3 shrink-0" />
                <span className="tabular-nums">
                  ออกงานครบ {clockOutAfterHours} ชม.:{' '}
                  {(capturedClockOut || liveClockOutInfo)?.compactLabel}
                </span>
              </p>
            )}
          </div>
        </div>

        {onSwitchToPin && !capturedPhotoUrl && (
          <button
            type="button"
            onClick={onSwitchToPin}
            className="min-h-[34px] px-2.5 rounded-xl bg-white border border-[#FBCFE8] text-[11px] font-display font-semibold text-[#7C4D33] hover:text-[#4A2511] cursor-pointer shrink-0 whitespace-nowrap"
          >
            {switchToPinLabel || 'เปลี่ยนเป็นใส่ PIN'}
          </button>
        )}
      </div>

      {/* Captured Photo Preview OR Live Cute Framed Camera Viewfinder */}
      {capturedPhotoUrl ? (
        <div className="space-y-3">
          <div className="relative max-w-[330px] mx-auto rounded-3xl overflow-hidden border-2 border-[#F9A8D4] shadow-md bg-[#FDF2F8]">
            <img
              src={capturedPhotoUrl}
              alt={`ภาพถ่ายเช็คอินของ ${member.nickname}`}
              className="w-full h-auto block"
            />
          </div>

          {capturedClockOut && clockOutAfterHours && (
            <div className="max-w-[380px] mx-auto rounded-2xl bg-[#ECFDF5] border-2 border-[#6EE7B7] px-4 py-3 flex items-center justify-between gap-3 shadow-xs">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#047857]">
                  เวลาเข้างาน (เวลาเน็ต)
                </p>
                <p className="font-display font-bold text-base text-[#065F46] tabular-nums">
                  {capturedClockOut.clockInTimeShort}
                </p>
              </div>
              <div className="h-8 w-px bg-[#A7F3D0] shrink-0" />
              <div className="min-w-0 text-right">
                <p className="text-[11px] font-semibold text-[#047857] flex items-center justify-end gap-1">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>เวลาออกงานครบ {clockOutAfterHours} ชม.</span>
                </p>
                <p className="font-display font-bold text-base text-[#065F46] tabular-nums">
                  {capturedClockOut.clockOutTimeShort}
                  {capturedClockOut.isNextDay && (
                    <span className="ml-1 text-[11px] font-semibold text-[#059669]">
                      (วันถัดไป)
                    </span>
                  )}
                </p>
                <p className="text-[10px] text-[#047857] tabular-nums">
                  {capturedClockOut.clockOutDateLine}
                </p>
              </div>
            </div>
          )}

          {/* 1-Tap Save Framed Photo to Phone/Computer so sender can forward into LINE anytime */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSavePhotoToDevice}
            className={`w-full min-h-[46px] px-4 rounded-2xl border-2 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50 ${
              savedPhotoFeedback
                ? 'bg-[#ECFDF5] border-[#34D399] text-[#065F46]'
                : 'bg-[#F0F9FF] hover:bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1]'
            }`}
          >
            {savedPhotoFeedback ? (
              <>
                <Check className="w-4 h-4" />
                <span>บันทึกรูปภาพลงเครื่องแล้ว (ส่งต่อใน LINE ได้เลย)</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>บันทึกรูปภาพลงเครื่อง (เพื่อส่งใน LINE เอง)</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setCapturedPhotoUrl(null);
                setCapturedTimeText('');
                setCapturedClockOut(null);
                setSavedPhotoFeedback(false);
              }}
              className="min-h-[48px] px-4 rounded-2xl bg-[#FFFBEB] hover:bg-[#FEF3C7] border-2 border-[#FDE68A] text-[#4A2511] font-display font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ถ่ายใหม่</span>
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() =>
                onConfirmPhoto(
                  capturedPhotoUrl,
                  capturedTimeText,
                  capturedClockOut?.compactLabel
                )
              }
              className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm disabled:opacity-60"
            >
              {isSubmitting ? (
                <span>กำลังบันทึกข้อมูล...</span>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{confirmButtonLabel || 'ยืนยันเช็คอินด้วยภาพนี้'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Cute Pastel Polaroid Live Camera Frame */}
          <div
            className={`relative max-w-[340px] mx-auto rounded-[28px] p-2.5 border-2 ${palette.twBorder} ${palette.twFrameBg} shadow-[0_10px_28px_rgba(244,114,182,0.16)]`}
          >
            {/* Top Cute Frame Header with clickable Front/Back Switch Badge */}
            <div className="flex items-center justify-between gap-2 px-2 pb-2 text-xs font-display font-bold text-[#4A2511]">
              <span className="truncate">🐻 {action.shortLabel}</span>
              <button
                type="button"
                onClick={() => setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/85 hover:bg-white border border-[#FBCFE8] text-[11px] font-semibold text-[#DB2777] shrink-0 cursor-pointer transition-colors"
                title="แตะเพื่อสลับกล้องหน้า/กล้องหลัง"
              >
                <SwitchCamera className="w-3 h-3 shrink-0" />
                <span>{facingMode === 'environment' ? 'กล้องหลัง' : 'กล้องหน้า'}</span>
              </button>
            </div>

            {/* Live Video Area */}
            <div className="relative aspect-[3/4] w-full rounded-[22px] overflow-hidden bg-[#2D180C] border-2 border-white">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                } ${cameraState === 'ready' ? 'opacity-100' : 'opacity-0'}`}
              />

              {/* Centered "barnhem" Live Watermark Overlay */}
              {cameraState === 'ready' && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center select-none px-3">
                  <span
                    className="font-display font-extrabold text-4xl tracking-wide text-white/65"
                    style={{
                      textShadow: '0 2px 12px rgba(74, 37, 17, 0.55), 0 0 2px rgba(244, 114, 182, 0.8)',
                    }}
                  >
                    {watermark}
                  </span>
                  <span
                    className="mt-14 px-4 py-1.5 rounded-2xl bg-[#4A2511]/50 border-2 border-[#F9A8D4]/75 text-white font-mono text-2xl font-extrabold tracking-wide tabular-nums backdrop-blur-[2px]"
                    style={{
                      textShadow: '0 2px 8px rgba(74, 37, 17, 0.75)',
                    }}
                  >
                    {internetNow.timeLine}
                  </span>
                </div>
              )}

              {/* Cute Corner Sparkles */}
              {cameraState === 'ready' && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 left-3 text-white/80 text-sm drop-shadow"
                  >
                    💗
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 right-3 text-white/80 text-sm drop-shadow"
                  >
                    ✨
                  </span>
                </>
              )}

              {/* Loading State */}
              {cameraState === 'loading' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90 p-4 text-center">
                  <Camera className="w-8 h-8 text-[#F9A8D4] animate-pulse" />
                  <p className="text-xs font-display font-semibold">กำลังเปิดกล้องอัตโนมัติ...</p>
                </div>
              )}

              {/* Error / Fallback State */}
              {cameraState === 'error' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white p-5 text-center bg-[#4A2511]/90">
                  <Camera className="w-8 h-8 text-[#F9A8D4]" />
                  <p className="text-xs leading-relaxed text-[#FDF2F8]">{cameraError}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void startCamera(facingMode)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>ลองเปิดกล้องใหม่</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#F472B6] hover:bg-[#EC4899] text-white text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>ถ่าย/เลือกรูปภาพ</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Cute Live Info Bar inside Frame */}
            <div className="mt-2 bg-white rounded-2xl px-3 py-2 border border-[#FCE7F3] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {customAvatarEmoji ? (
                  <div className="w-7 h-7 rounded-full bg-[#FEF3C7] border border-[#FCD34D] flex items-center justify-center text-sm shrink-0">
                    {customAvatarEmoji}
                  </div>
                ) : (
                  <MemberAvatar member={member} size="xs" />
                )}
                <div className="min-w-0">
                  <p className="font-display font-bold text-xs text-[#4A2511] truncate">
                    {member.nickname}
                  </p>
                  <p className="text-[10px] text-[#7C4D33] truncate tabular-nums">
                    {internetNow.dateLine}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] font-bold text-[#DB2777] tabular-nums shrink-0">
                {internetNow.timeLine}
              </span>
            </div>
          </div>

          {/* Camera Controls Bar: Switch Front/Back, Big Shutter, Fallback File Capture */}
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))}
              className="min-h-[46px] px-3.5 rounded-2xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-[#9D174D] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              aria-label="สลับกล้องหน้าและกล้องหลัง"
            >
              <SwitchCamera className="w-4 h-4" />
              <span>{facingMode === 'user' ? 'สลับกล้องหลัง' : 'สลับกล้องหน้า'}</span>
            </button>

            <button
              type="button"
              disabled={cameraState !== 'ready' || isCapturing}
              onClick={handleSnapLivePhoto}
              aria-label="กดถ่ายภาพ"
              className="w-16 h-16 rounded-full bg-[#F472B6] hover:bg-[#EC4899] active:scale-95 border-4 border-white ring-2 ring-[#F9A8D4] text-white flex items-center justify-center shadow-lg transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Camera className="w-7 h-7" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[46px] px-3.5 rounded-2xl bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FDE68A] text-[#7C4D33] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title="ถ่ายจากกล้องเครื่องหรือเลือกรูปภาพ"
            >
              <ImagePlus className="w-4 h-4" />
              <span>อัปโหลดรูป</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture={facingMode === 'user' ? 'user' : 'environment'}
              onChange={handleFallbackFilePick}
              className="hidden"
              aria-label="เลือกรูปภาพสำหรับเช็คอิน"
            />
          </div>
        </div>
      )}
    </div>
  );
};
