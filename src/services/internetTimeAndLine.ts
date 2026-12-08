export interface InternetTimeSyncResult {
  offsetMs: number;
  source: string;
  synced: boolean;
}

export interface DiscoveredLineTarget {
  id: string;
  type: 'group' | 'room' | 'user';
  seenAt: string;
}

export interface LineOaStatusResponse {
  hasToken: boolean;
  hasEnvTargetId: boolean;
  configured: boolean;
  botName: string | null;
  botPictureUrl: string | null;
  publicBaseUrl: string;
  isHttpsPublicUrl: boolean;
  webhookUrl: string;
  discoveredTargets: DiscoveredLineTarget[];
}

export interface LineCheckInPushPayload {
  memberNickname: string;
  memberFullName: string;
  teamName: string;
  actionLabel: string;
  verificationMethod: 'no_pin' | 'pin' | 'camera';
  internetTimeText: string;
  note?: string;
  fineAmount?: number;
  lateMinutes?: number;
  watermarkText?: string;
  targetId?: string;
  imageDataUrl?: string;
  avatarDataUrl?: string;
}

export interface LinePushResult {
  ok: boolean;
  status: 'sent' | 'skipped' | 'failed';
  message: string;
  photoDelivered?: boolean;
}

/**
 * Fetches authoritative Internet Time from our server (/api/time) so timestamps
 * are completely independent of the user's personal mobile device clock.
 */
export async function fetchInternetTimeOffset(): Promise<InternetTimeSyncResult> {
  try {
    const before = Date.now();
    const res = await fetch('/api/time', { cache: 'no-store' });
    const after = Date.now();
    if (!res.ok) throw new Error('time api failed');
    const data = (await res.json()) as { unixMs?: number; source?: string };
    if (typeof data.unixMs !== 'number' || !Number.isFinite(data.unixMs)) {
      throw new Error('invalid unixMs');
    }
    const midpoint = Math.round((before + after) / 2);
    return {
      offsetMs: data.unixMs - midpoint,
      source: data.source || 'internet',
      synced: true,
    };
  } catch {
    return {
      offsetMs: 0,
      source: 'local-fallback',
      synced: false,
    };
  }
}

/**
 * Formats an authoritative Bangkok (GMT+7) date+time string using the internet-synced offset.
 */
export function formatBangkokInternetDateTime(nowMs: number, offsetMs: number): {
  dateLine: string;
  timeLine: string;
  fullLine: string;
} {
  const effectiveDate = new Date(nowMs + offsetMs);
  const dateLine = new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(effectiveDate);

  const timeLine = new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(effectiveDate);

  return {
    dateLine,
    timeLine: `${timeLine} น.`,
    fullLine: `${dateLine} · ${timeLine} น.`,
  };
}

export async function fetchLineOaStatus(): Promise<LineOaStatusResponse | null> {
  try {
    const res = await fetch('/api/line/status', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as LineOaStatusResponse;
  } catch {
    return null;
  }
}

export async function sendLineOaTestMessage(
  adminPin: string,
  targetId?: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch('/api/line/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Pin': adminPin,
      },
      body: JSON.stringify({ targetId: targetId?.trim() || '' }),
    });
    const data = (await res.json()) as { ok?: boolean; message?: string };
    return {
      ok: Boolean(data.ok),
      message: data.message || (res.ok ? 'ส่งข้อความทดสอบสำเร็จ' : 'ส่งข้อความทดสอบไม่สำเร็จ'),
    };
  } catch {
    return {
      ok: false,
      message: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อทดสอบส่ง LINE ได้',
    };
  }
}

export async function pushCheckInToLineOa(
  payload: LineCheckInPushPayload
): Promise<LinePushResult> {
  try {
    const res = await fetch('/api/line/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as Partial<LinePushResult>;
    return {
      ok: Boolean(data.ok),
      status: data.status ?? (res.ok ? 'sent' : 'failed'),
      message: data.message || '',
      photoDelivered: data.photoDelivered,
    };
  } catch {
    return {
      ok: false,
      status: 'failed',
      message: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อส่งเข้า LINE OA ได้',
    };
  }
}

/**
 * Resizes an uploaded image file to a lightweight square JPEG avatar (160x160)
 * so it stores cleanly in LocalStorage and sends smoothly to LINE OA.
 */
export function resizeImageFileToAvatarDataUrl(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses a full framed check-in photo into a small thumbnail (max 240px wide)
 * for LocalStorage history preview without hitting storage limits.
 */
export function createLogPhotoThumbnail(dataUrl: string, maxWidth = 240): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve('');
    img.onload = () => {
      const ratio = img.height / img.width;
      const w = Math.min(maxWidth, img.width);
      const h = Math.round(w * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.65));
    };
    img.src = dataUrl;
  });
}

/**
 * Compresses a framed check-in/clock-out photo into a crisp ~600px JPEG (~70-120KB)
 * suitable for fast, reliable upload to Google Drive via Google Apps Script Webhook.
 */
export function createSheetPhotoDataUrl(dataUrl: string, maxWidth = 600): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(dataUrl);
    img.onload = () => {
      const ratio = img.height / img.width;
      const w = Math.min(maxWidth, img.width);
      const h = Math.round(w * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.src = dataUrl;
  });
}

