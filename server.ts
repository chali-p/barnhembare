import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// ============================================================================
// 1. Internet Time Sync (Independent of user's personal mobile clock)
// ============================================================================
interface CachedInternetTime {
  offsetMs: number;
  source: string;
  syncedAtMs: number;
}

let cachedTime: CachedInternetTime = {
  offsetMs: 0,
  source: 'server-utc',
  syncedAtMs: 0,
};

async function syncInternetTimeIfStale(): Promise<CachedInternetTime> {
  const now = Date.now();
  // Refresh external internet clock at most once per 5 minutes
  if (cachedTime.syncedAtMs > 0 && now - cachedTime.syncedAtMs < 5 * 60 * 1000) {
    return cachedTime;
  }

  // Try reliable public internet time endpoints with short timeout
  const sources: { name: string; fetchUtcMs: () => Promise<number> }[] = [
    {
      name: 'worldtimeapi.org',
      fetchUtcMs: async () => {
        const res = await fetch('https://worldtimeapi.org/api/timezone/Asia/Bangkok', {
          signal: AbortSignal.timeout(3000),
        });
        if (!res.ok) throw new Error('worldtimeapi failed');
        const data = (await res.json()) as { unixtime?: number; utc_datetime?: string };
        if (typeof data.utc_datetime === 'string') {
          const parsed = Date.parse(data.utc_datetime);
          if (Number.isFinite(parsed)) return parsed;
        }
        if (typeof data.unixtime === 'number') return data.unixtime * 1000;
        throw new Error('invalid payload');
      },
    },
    {
      name: 'google-http-date',
      fetchUtcMs: async () => {
        const res = await fetch('https://www.google.com/generate_204', {
          method: 'HEAD',
          signal: AbortSignal.timeout(2500),
        });
        const dateHeader = res.headers.get('date');
        if (!dateHeader) throw new Error('missing date header');
        const parsed = Date.parse(dateHeader);
        if (!Number.isFinite(parsed)) throw new Error('invalid date header');
        return parsed;
      },
    },
  ];

  for (const src of sources) {
    try {
      const before = Date.now();
      const internetUtcMs = await src.fetchUtcMs();
      const after = Date.now();
      const midpoint = Math.round((before + after) / 2);
      cachedTime = {
        offsetMs: internetUtcMs - midpoint,
        source: src.name,
        syncedAtMs: after,
      };
      return cachedTime;
    } catch {
      // Try next fallback source
    }
  }

  // Fallback to server UTC clock (still immune to client device clock tampering)
  cachedTime = {
    offsetMs: 0,
    source: 'server-utc',
    syncedAtMs: now,
  };
  return cachedTime;
}

// ============================================================================
// 2. Temporary In-Memory Photo Store (UUID-keyed, zero filesystem writes)
// ============================================================================
interface StoredPhoto {
  buffer: Buffer;
  contentType: string;
  createdAt: number;
}

const MAX_STORED_PHOTOS = 120;
const PHOTO_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const photoStore = new Map<string, StoredPhoto>();

function prunePhotos(): void {
  const now = Date.now();
  for (const [key, entry] of photoStore.entries()) {
    if (now - entry.createdAt > PHOTO_TTL_MS) {
      photoStore.delete(key);
    }
  }
  while (photoStore.size > MAX_STORED_PHOTOS) {
    const oldestKey = photoStore.keys().next().value;
    if (!oldestKey) break;
    photoStore.delete(oldestKey);
  }
}

function storeImageDataUrl(dataUrl: string, maxBytes: number): { id: string; ext: 'jpg' | 'png' } | null {
  const match = /^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;

  const format = match[1] === 'png' ? 'png' : 'jpg';
  const contentType = format === 'png' ? 'image/png' : 'image/jpeg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > maxBytes) return null;

  prunePhotos();
  const id = crypto.randomUUID();
  photoStore.set(id, { buffer, contentType, createdAt: Date.now() });
  return { id, ext: format };
}

// ============================================================================
// 3. Discovered LINE Webhook Targets & Bot Info Cache
// ============================================================================
interface DiscoveredLineTarget {
  id: string;
  type: 'group' | 'room' | 'user';
  seenAt: string;
}

const discoveredTargets = new Map<string, DiscoveredLineTarget>();
let cachedBotInfo: { displayName: string; pictureUrl?: string; fetchedAt: number } | null = null;

// Simple in-memory rate limit for /api/line/* endpoints (per IP, 30 req / min)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(req: Request, maxPerMinute = 30): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const existing = rateBuckets.get(ip);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (existing.count >= maxPerMinute) return false;
  existing.count += 1;
  return true;
}

function timingSafePinEquals(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifyAdminPinHeader(req: Request): boolean {
  const provided = String(req.header('x-admin-pin') || '').trim();
  const expectedAdmin = String(process.env.ADMIN_PIN || '9292').trim();
  const expectedCreator = String(process.env.CREATOR_PIN || '1629').trim();
  return (
    timingSafePinEquals(provided, expectedAdmin) ||
    timingSafePinEquals(provided, expectedCreator)
  );
}

function getSafePublicBaseUrl(req: Request): string {
  const configured = (process.env.PUBLIC_BASE_URL || process.env.APP_URL || '').trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed env URL
    }
  }
  const forwardedProto = String(req.header('x-forwarded-proto') || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const forwardedHost = String(req.header('x-forwarded-host') || req.header('host') || '')
    .split(',')[0]
    .trim();
  if (forwardedHost && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(forwardedHost)) {
    const proto = forwardedProto === 'https' ? 'https' : 'http';
    return `${proto}://${forwardedHost}`;
  }
  return `http://localhost:${PORT}`;
}

function isValidLineTargetId(value: string): boolean {
  // LINE User IDs start with U, Group IDs with C, Room IDs with R (33 alphanumeric chars typically)
  return /^[UCR][a-fA-F0-9]{16,64}$/.test(value);
}

function sanitizeText(input: unknown, maxLen = 120): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

async function getLineBotInfo(token: string): Promise<{ displayName: string; pictureUrl?: string } | null> {
  const now = Date.now();
  if (cachedBotInfo && now - cachedBotInfo.fetchedAt < 5 * 60 * 1000) {
    return { displayName: cachedBotInfo.displayName, pictureUrl: cachedBotInfo.pictureUrl };
  }
  try {
    const res = await fetch('https://api.line.me/v2/bot/info', {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { displayName?: string; pictureUrl?: string };
    if (!data.displayName) return null;
    cachedBotInfo = {
      displayName: data.displayName,
      pictureUrl: data.pictureUrl,
      fetchedAt: now,
    };
    return { displayName: data.displayName, pictureUrl: data.pictureUrl };
  } catch {
    return null;
  }
}

async function pushLineMessages(
  token: string,
  targetId: string,
  messages: Record<string, unknown>[]
): Promise<{ ok: boolean; status: number; detail?: string }> {
  const res = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      to: targetId,
      messages,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (res.ok) {
    return { ok: true, status: res.status };
  }
  const errorText = await res.text().catch(() => '');
  return {
    ok: false,
    status: res.status,
    detail: errorText.slice(0, 220),
  };
}

// ============================================================================
// 4. Express Application Setup
// ============================================================================
async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Raw body capture for LINE webhook HMAC signature verification
  app.use(
    '/api/line/webhook',
    express.raw({ type: 'application/json', limit: '512kb' })
  );

  // Standard JSON parser for all other API routes (10MB max for base64 check-in/sheet photos)
  app.use(express.json({ limit: '10mb' }));

  // --------------------------------------------------------------------------
  // GET /api/time — Authoritative Internet Time (GMT+7 Asia/Bangkok)
  // --------------------------------------------------------------------------
  app.get('/api/time', async (_req: Request, res: Response) => {
    const synced = await syncInternetTimeIfStale();
    const internetNowMs = Date.now() + synced.offsetMs;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      unixMs: internetNowMs,
      isoUtc: new Date(internetNowMs).toISOString(),
      source: synced.source,
      timezone: 'Asia/Bangkok',
    });
  });

  // --------------------------------------------------------------------------
  // GET /api/photos/:filename — Serve temporary check-in photo for LINE OA
  // --------------------------------------------------------------------------
  app.get('/api/photos/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    const match = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|png)$/i.exec(
      filename
    );
    if (!match) {
      res.status(404).end();
      return;
    }

    const entry = photoStore.get(match[1]);
    if (!entry) {
      res.status(404).end();
      return;
    }

    res.setHeader('Content-Type', entry.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(entry.buffer);
  });

  // --------------------------------------------------------------------------
  // GET /api/line/status — Safe status check (never exposes secrets/tokens)
  // --------------------------------------------------------------------------
  app.get('/api/line/status', async (req: Request, res: Response) => {
    const token = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
    const envTargetId = (process.env.LINE_TARGET_ID || '').trim();
    const hasToken = token.length > 0;
    const hasEnvTargetId = isValidLineTargetId(envTargetId);
    const botInfo = hasToken ? await getLineBotInfo(token) : null;
    const publicBaseUrl = getSafePublicBaseUrl(req);

    res.json({
      hasToken,
      hasEnvTargetId,
      configured: hasToken && hasEnvTargetId,
      botName: botInfo?.displayName || null,
      botPictureUrl: botInfo?.pictureUrl || null,
      publicBaseUrl,
      isHttpsPublicUrl: publicBaseUrl.startsWith('https://'),
      webhookUrl: `${publicBaseUrl}/api/line/webhook`,
      discoveredTargets: Array.from(discoveredTargets.values()),
    });
  });

  // --------------------------------------------------------------------------
  // POST /api/line/webhook — Capture LINE Group/User IDs when bot is invited
  // --------------------------------------------------------------------------
  app.post('/api/line/webhook', (req: Request, res: Response) => {
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    const channelSecret = (process.env.LINE_CHANNEL_SECRET || '').trim();

    if (channelSecret) {
      const signature = String(req.header('x-line-signature') || '');
      const expectedSig = crypto
        .createHmac('sha256', channelSecret)
        .update(rawBody)
        .digest('base64');
      const sigBuf = Buffer.from(signature);
      const expBuf = Buffer.from(expectedSig);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(401).json({ error: 'Invalid LINE signature' });
        return;
      }
    }

    try {
      const payload = JSON.parse(rawBody.toString('utf8') || '{}') as {
        events?: Array<{
          source?: {
            type?: string;
            groupId?: string;
            roomId?: string;
            userId?: string;
          };
        }>;
      };

      if (Array.isArray(payload.events)) {
        for (const ev of payload.events) {
          const src = ev.source;
          if (!src) continue;
          if (src.groupId && isValidLineTargetId(src.groupId)) {
            discoveredTargets.set(src.groupId, {
              id: src.groupId,
              type: 'group',
              seenAt: new Date().toISOString(),
            });
          } else if (src.roomId && isValidLineTargetId(src.roomId)) {
            discoveredTargets.set(src.roomId, {
              id: src.roomId,
              type: 'room',
              seenAt: new Date().toISOString(),
            });
          } else if (src.userId && isValidLineTargetId(src.userId)) {
            discoveredTargets.set(src.userId, {
              id: src.userId,
              type: 'user',
              seenAt: new Date().toISOString(),
            });
          }
        }
      }
    } catch {
      // Ignore malformed webhook body while still returning 200 to LINE verify
    }

    res.status(200).json({ ok: true });
  });

  // --------------------------------------------------------------------------
  // POST /api/line/test — Admin-verified test message to LINE Official Account
  // --------------------------------------------------------------------------
  app.post('/api/line/test', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, 15)) {
      res.status(429).json({ ok: false, message: 'ส่งคำขอทดสอบถี่เกินไป กรุณารอสักครู่' });
      return;
    }
    if (!verifyAdminPinHeader(req)) {
      res.status(403).json({ ok: false, message: 'ยืนยันสิทธิ์ผู้ดูแลระบบไม่ผ่าน' });
      return;
    }

    const token = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
    const bodyTarget = sanitizeText((req.body as { targetId?: string })?.targetId, 80);
    const targetId = isValidLineTargetId(bodyTarget)
      ? bodyTarget
      : (process.env.LINE_TARGET_ID || '').trim();

    if (!token) {
      res.status(400).json({
        ok: false,
        message: 'ยังไม่ได้ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN ใน Secrets ของเซิร์ฟเวอร์',
      });
      return;
    }
    if (!isValidLineTargetId(targetId)) {
      res.status(400).json({
        ok: false,
        message: 'ยังไม่ได้ระบุ LINE Target ID (Group ID หรือ User ID) ที่ถูกต้อง',
      });
      return;
    }

    const synced = await syncInternetTimeIfStale();
    const nowText = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      dateStyle: 'medium',
      timeStyle: 'medium',
    }).format(new Date(Date.now() + synced.offsetMs));

    const result = await pushLineMessages(token, targetId, [
      {
        type: 'text',
        text: `🐻 ทดสอบการเชื่อมต่อบ้านน้องหมี (barnhem) สำเร็จแล้ว!\n⏰ เวลาอินเทอร์เน็ต: ${nowText} น.\nพร้อมรับภาพถ่ายและแจ้งเตือนเช็คอินของน้องๆ แล้วค่ะ`,
        sender: {
          name: 'บ้านน้องหมี · barnhem',
        },
      },
    ]);

    if (!result.ok) {
      res.status(502).json({
        ok: false,
        message: `LINE ตอบกลับสถานะ ${result.status}: กรุณาตรวจสอบ Token และ Group/User ID`,
      });
      return;
    }

    res.json({ ok: true, message: 'ส่งข้อความทดสอบเข้า LINE Official Account เรียบร้อยแล้ว!' });
  });

  // --------------------------------------------------------------------------
  // POST /api/line/checkin — Send kid check-in (with framed photo + profile) to LINE OA
  // --------------------------------------------------------------------------
  app.post('/api/line/checkin', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, 30)) {
      res.status(429).json({ ok: false, status: 'failed', message: 'ส่งคำขอถี่เกินไป' });
      return;
    }

    const body = (req.body || {}) as {
      memberNickname?: unknown;
      memberFullName?: unknown;
      teamName?: unknown;
      actionLabel?: unknown;
      verificationMethod?: unknown;
      internetTimeText?: unknown;
      note?: unknown;
      fineAmount?: unknown;
      lateMinutes?: unknown;
      watermarkText?: unknown;
      targetId?: unknown;
      imageDataUrl?: unknown;
      avatarDataUrl?: unknown;
    };

    const nickname = sanitizeText(body.memberNickname, 40);
    const fullName = sanitizeText(body.memberFullName, 80);
    const teamName = sanitizeText(body.teamName, 40);
    const actionLabel = sanitizeText(body.actionLabel, 80);
    const verificationMethod =
      body.verificationMethod === 'camera'
        ? 'camera'
        : body.verificationMethod === 'no_pin'
        ? 'no_pin'
        : 'pin';
    const note = sanitizeText(body.note, 140);
    const watermarkText = sanitizeText(body.watermarkText, 30) || 'barnhem';
    const fineAmount = typeof body.fineAmount === 'number' && Number.isFinite(body.fineAmount) ? Math.max(0, Math.round(body.fineAmount)) : 0;
    const lateMinutes = typeof body.lateMinutes === 'number' && Number.isFinite(body.lateMinutes) ? Math.max(0, Math.round(body.lateMinutes)) : 0;

    if (!nickname || !actionLabel) {
      res.status(400).json({ ok: false, status: 'failed', message: 'ข้อมูลเช็คอินไม่ครบถ้วน' });
      return;
    }

    const token = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
    const customTarget = sanitizeText(body.targetId, 80);
    const targetId = isValidLineTargetId(customTarget)
      ? customTarget
      : (process.env.LINE_TARGET_ID || '').trim();

    if (!token || !isValidLineTargetId(targetId)) {
      res.json({
        ok: false,
        status: 'skipped',
        message: 'ยังไม่ได้ตั้งค่า LINE OA Token หรือ Target ID บนเซิร์ฟเวอร์ (บันทึกในระบบเรียบร้อยแล้ว)',
      });
      return;
    }

    // Authoritative server internet time for LINE message
    const synced = await syncInternetTimeIfStale();
    const serverInternetTime = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(Date.now() + synced.offsetMs));

    const publicBaseUrl = getSafePublicBaseUrl(req);
    const canServeHttpsImage = publicBaseUrl.startsWith('https://');

    let photoHttpsUrl: string | undefined;
    if (typeof body.imageDataUrl === 'string' && body.imageDataUrl.length > 0) {
      const saved = storeImageDataUrl(body.imageDataUrl, 4 * 1024 * 1024);
      if (saved && canServeHttpsImage) {
        photoHttpsUrl = `${publicBaseUrl}/api/photos/${saved.id}.${saved.ext}`;
      }
    }

    let avatarHttpsUrl: string | undefined;
    if (typeof body.avatarDataUrl === 'string' && body.avatarDataUrl.length > 0) {
      const savedAvatar = storeImageDataUrl(body.avatarDataUrl, 512 * 1024);
      if (savedAvatar && canServeHttpsImage) {
        avatarHttpsUrl = `${publicBaseUrl}/api/photos/${savedAvatar.id}.${savedAvatar.ext}`;
      }
    }

    // LINE Messaging API sender override (max 20 chars for sender.name)
    const senderName = `${nickname} · ${watermarkText}`.slice(0, 20);
    const sender: Record<string, string> = { name: senderName };
    if (avatarHttpsUrl) {
      sender.iconUrl = avatarHttpsUrl;
    }

    const methodText =
      verificationMethod === 'camera'
        ? '📷 ถ่ายภาพส่งผ่านกล้อง'
        : verificationMethod === 'no_pin'
        ? '👆 กดชื่ออย่างเดียว (NO-PIN)'
        : '🔑 กดชื่อ + รหัส PIN';
    const statusLines: Record<string, unknown>[] = [
      {
        type: 'box',
        layout: 'baseline',
        spacing: 'sm',
        contents: [
          { type: 'text', text: 'รายการ', color: '#8C624A', size: 'xs', flex: 2 },
          { type: 'text', text: actionLabel, wrap: true, color: '#4A2511', size: 'sm', weight: 'bold', flex: 5 },
        ],
      },
      {
        type: 'box',
        layout: 'baseline',
        spacing: 'sm',
        contents: [
          { type: 'text', text: 'ยืนยันโดย', color: '#8C624A', size: 'xs', flex: 2 },
          { type: 'text', text: methodText, wrap: true, color: '#DB2777', size: 'xs', weight: 'bold', flex: 5 },
        ],
      },
      {
        type: 'box',
        layout: 'baseline',
        spacing: 'sm',
        contents: [
          { type: 'text', text: 'เวลาเน็ต', color: '#8C624A', size: 'xs', flex: 2 },
          { type: 'text', text: `${serverInternetTime} น.`, wrap: true, color: '#4A2511', size: 'xs', flex: 5 },
        ],
      },
    ];

    if (fineAmount > 0) {
      statusLines.push({
        type: 'box',
        layout: 'baseline',
        spacing: 'sm',
        contents: [
          { type: 'text', text: 'ค่าปรับ', color: '#BE123C', size: 'xs', flex: 2 },
          {
            type: 'text',
            text: `สาย ${lateMinutes} นาที · ${fineAmount} บาท`,
            wrap: true,
            color: '#BE123C',
            size: 'xs',
            weight: 'bold',
            flex: 5,
          },
        ],
      });
    } else if (note) {
      statusLines.push({
        type: 'box',
        layout: 'baseline',
        spacing: 'sm',
        contents: [
          { type: 'text', text: 'หมายเหตุ', color: '#8C624A', size: 'xs', flex: 2 },
          { type: 'text', text: note, wrap: true, color: '#7C4D33', size: 'xs', flex: 5 },
        ],
      });
    }

    const headerContents: Record<string, unknown>[] = [];
    if (avatarHttpsUrl) {
      headerContents.push({
        type: 'image',
        url: avatarHttpsUrl,
        size: '44px',
        aspectMode: 'cover',
        aspectRatio: '1:1',
        gravity: 'center',
        flex: 0,
      });
    }
    headerContents.push({
      type: 'box',
      layout: 'vertical',
      flex: 1,
      contents: [
        {
          type: 'text',
          text: `${nickname}${fullName ? ` (${fullName})` : ''}`,
          weight: 'bold',
          size: 'md',
          color: '#4A2511',
          wrap: true,
        },
        {
          type: 'text',
          text: `${teamName || 'สมาชิกบ้านน้องหมี'} · ${watermarkText}`,
          size: 'xs',
          color: '#DB2777',
          wrap: true,
        },
      ],
    });

    const flexBubble: Record<string, unknown> = {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'horizontal',
        spacing: 'md',
        alignItems: 'center',
        backgroundColor: '#FDF2F8',
        paddingAll: '14px',
        contents: headerContents,
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        paddingAll: '14px',
        contents: statusLines,
      },
    };

    if (photoHttpsUrl) {
      flexBubble.hero = {
        type: 'image',
        url: photoHttpsUrl,
        size: 'full',
        aspectRatio: '3:4',
        aspectMode: 'cover',
      };
    }

    const messages: Record<string, unknown>[] = [
      {
        type: 'flex',
        altText: `${nickname} เช็คอิน "${actionLabel}" (${serverInternetTime} น.)`,
        contents: flexBubble,
        sender,
      },
    ];

    if (photoHttpsUrl) {
      messages.push({
        type: 'image',
        originalContentUrl: photoHttpsUrl,
        previewImageUrl: photoHttpsUrl,
        sender,
      });
    }

    const pushResult = await pushLineMessages(token, targetId, messages);
    if (!pushResult.ok) {
      res.status(502).json({
        ok: false,
        status: 'failed',
        message: `ส่งเข้า LINE ไม่สำเร็จ (HTTP ${pushResult.status})`,
      });
      return;
    }

    res.json({
      ok: true,
      status: 'sent',
      message: 'ส่งข้อมูลและภาพถ่ายเข้า LINE Official Account เรียบร้อยแล้ว',
      photoDelivered: Boolean(photoHttpsUrl),
    });
  });

  // --------------------------------------------------------------------------
  // Shared Zero-Login Google Sheet Webhook Config & Relay (/api/sheets/*)
  // Admin pastes the Apps Script Web App URL ONCE -> saved on server ->
  // EVERY caregiver's phone & kids' tablet auto-syncs to 1 shared Google Sheet
  // with ZERO Gmail login!
  // --------------------------------------------------------------------------
  const isValidAppsScriptUrl = (raw: string): boolean =>
    /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,180}\/exec$/.test(raw.trim());

  const isValidGoogleSheetViewUrl = (raw: string): boolean =>
    /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[A-Za-z0-9_-]{10,120}(\/.*)?$/.test(raw.trim());

  interface SharedSheetConfig {
    webhookUrl: string;
    sheetViewUrl: string;
    sheetTitle: string;
    updatedAt: string;
  }

  const SHEET_CONFIG_DIR = path.resolve(__dirname, '.data');
  const SHEET_CONFIG_FILE = path.join(SHEET_CONFIG_DIR, 'sheet-config.json');

  const loadSharedSheetConfig = (): SharedSheetConfig => {
    try {
      if (fs.existsSync(SHEET_CONFIG_FILE)) {
        const raw = fs.readFileSync(SHEET_CONFIG_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Partial<SharedSheetConfig>;
        return {
          webhookUrl: typeof parsed.webhookUrl === 'string' && isValidAppsScriptUrl(parsed.webhookUrl)
            ? parsed.webhookUrl.trim()
            : '',
          sheetViewUrl: typeof parsed.sheetViewUrl === 'string' && isValidGoogleSheetViewUrl(parsed.sheetViewUrl)
            ? parsed.sheetViewUrl.trim()
            : '',
          sheetTitle: sanitizeText(parsed.sheetTitle, 80) || 'Google Sheet บ้านน้องหมี',
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
        };
      }
    } catch {
      // Ignore unreadable config file and fall back to empty/env
    }
    return { webhookUrl: '', sheetViewUrl: '', sheetTitle: 'Google Sheet บ้านน้องหมี', updatedAt: '' };
  };

  let sharedSheetConfig: SharedSheetConfig = loadSharedSheetConfig();

  const saveSharedSheetConfig = (next: SharedSheetConfig): void => {
    sharedSheetConfig = next;
    try {
      fs.mkdirSync(SHEET_CONFIG_DIR, { recursive: true });
      fs.writeFileSync(SHEET_CONFIG_FILE, JSON.stringify(next, null, 2), 'utf8');
    } catch {
      // Keep in-memory even if filesystem is read-only
    }
  };

  const getEffectiveWebhookUrl = (clientUrl?: string): string => {
    const trimmedClient = (clientUrl || '').trim();
    if (trimmedClient && isValidAppsScriptUrl(trimmedClient)) return trimmedClient;
    if (sharedSheetConfig.webhookUrl && isValidAppsScriptUrl(sharedSheetConfig.webhookUrl)) {
      return sharedSheetConfig.webhookUrl;
    }
    const envUrl = (process.env.GOOGLE_SHEET_WEBHOOK_URL || '').trim();
    if (envUrl && isValidAppsScriptUrl(envUrl)) return envUrl;
    return '';
  };

  app.get('/api/sheets/webhook-status', (_req: Request, res: Response) => {
    const effective = getEffectiveWebhookUrl();
    res.json({
      hasServerWebhook: Boolean(effective),
      sheetViewUrl: sharedSheetConfig.sheetViewUrl,
      sheetTitle: sharedSheetConfig.sheetTitle,
    });
  });

  app.get('/api/sheets/config', (_req: Request, res: Response) => {
    const hasSaved = Boolean(sharedSheetConfig.webhookUrl && isValidAppsScriptUrl(sharedSheetConfig.webhookUrl));
    const hasEnv = isValidAppsScriptUrl(process.env.GOOGLE_SHEET_WEBHOOK_URL || '');
    res.json({
      configured: hasSaved || hasEnv,
      source: hasSaved ? 'saved' : hasEnv ? 'env' : 'none',
      sheetViewUrl: sharedSheetConfig.sheetViewUrl,
      sheetTitle: sharedSheetConfig.sheetTitle,
      updatedAt: sharedSheetConfig.updatedAt,
    });
  });

  app.post('/api/sheets/config', (req: Request, res: Response) => {
    if (!checkRateLimit(req, 30)) {
      res.status(429).json({ ok: false, message: 'ส่งคำขอถี่เกินไป กรุณารอสักครู่' });
      return;
    }
    if (!verifyAdminPinHeader(req)) {
      res.status(403).json({ ok: false, message: 'ยืนยันสิทธิ์ผู้ดูแลระบบไม่ผ่าน' });
      return;
    }

    const body = (req.body || {}) as {
      webhookUrl?: unknown;
      sheetViewUrl?: unknown;
      sheetTitle?: unknown;
    };
    const rawWebhook = typeof body.webhookUrl === 'string' ? body.webhookUrl.trim() : '';
    const rawViewUrl = typeof body.sheetViewUrl === 'string' ? body.sheetViewUrl.trim() : '';
    const rawTitle = sanitizeText(body.sheetTitle, 80) || 'Google Sheet บ้านน้องหมี';

    if (rawWebhook && !isValidAppsScriptUrl(rawWebhook)) {
      res.status(400).json({
        ok: false,
        message: 'ลิงก์ Apps Script ไม่ถูกต้อง ต้องขึ้นต้นด้วย https://script.google.com/macros/s/ และลงท้ายด้วย /exec',
      });
      return;
    }

    if (rawViewUrl && !isValidGoogleSheetViewUrl(rawViewUrl)) {
      res.status(400).json({
        ok: false,
        message: 'ลิงก์เปิดดู Google Sheet ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://docs.google.com/spreadsheets/d/...)',
      });
      return;
    }

    saveSharedSheetConfig({
      webhookUrl: rawWebhook,
      sheetViewUrl: rawViewUrl,
      sheetTitle: rawTitle,
      updatedAt: new Date().toISOString(),
    });

    res.json({
      ok: true,
      configured: Boolean(getEffectiveWebhookUrl()),
      sheetViewUrl: sharedSheetConfig.sheetViewUrl,
      sheetTitle: sharedSheetConfig.sheetTitle,
      message: rawWebhook
        ? 'บันทึกการเชื่อมต่อ Google Sheet อัตโนมัติเรียบร้อยแล้ว ใช้ได้ทุกเครื่องโดยไม่ต้องล็อกอิน Gmail!'
        : 'ยกเลิกการเชื่อมต่อลิงก์ส่งอัตโนมัติแล้ว',
    });
  });

  app.post('/api/sheets/webhook-test', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, 20)) {
      res.status(429).json({ ok: false, message: 'ส่งคำขอทดสอบถี่เกินไป กรุณารอสักครู่' });
      return;
    }
    if (!verifyAdminPinHeader(req)) {
      res.status(403).json({ ok: false, message: 'ยืนยันสิทธิ์ผู้ดูแลระบบไม่ผ่าน' });
      return;
    }

    const body = (req.body || {}) as { webhookUrl?: unknown };
    const clientUrl = typeof body.webhookUrl === 'string' ? body.webhookUrl.trim() : '';
    const targetUrl = getEffectiveWebhookUrl(clientUrl);

    if (!targetUrl) {
      res.status(400).json({
        ok: false,
        message: 'กรุณาวางลิงก์ Apps Script (/exec) ที่ถูกต้องก่อนกดทดสอบค่ะ',
      });
      return;
    }

    const synced = await syncInternetTimeIfStale();
    const nowDate = new Date(Date.now() + synced.offsetMs);
    const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(nowDate);
    const timeStr = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(nowDate);

    const parseAppsScriptResponse = async (
      upstream: globalThis.Response
    ): Promise<{
      ok: boolean;
      status: number;
      appended?: number;
      updated?: number;
      photosSaved?: number;
      scriptVersion?: number;
      errorMessage?: string;
    }> => {
      const rawText = await upstream.text().catch(() => '');
      const trimmed = rawText.trim();

      if (!upstream.ok) {
        return {
          ok: false,
          status: upstream.status,
          errorMessage: `Google Apps Script ตอบกลับสถานะ ${upstream.status} — กรุณาตรวจสอบว่าตั้งค่าผู้มีสิทธิ์เข้าถึงเป็น "ทุกคน (Anyone)"`,
        };
      }

      // Google Apps Script returns HTTP 200 HTML when deployment requires Google sign-in or script threw an unhandled HTML error
      if (
        trimmed.startsWith('<!DOCTYPE') ||
        trimmed.startsWith('<html') ||
        trimmed.includes('accounts.google.com')
      ) {
        return {
          ok: false,
          status: 502,
          errorMessage:
            'Google Apps Script ตอบกลับเป็นหน้าเข้าสู่ระบบ (HTML) — กรุณาเปิด Apps Script → ทำให้ใช้งานได้ (Deploy) → จัดการการทำให้ใช้งานได้ → ตั้งค่า "ผู้มีสิทธิ์เข้าถึง" เป็น "ทุกคน (Anyone)" ค่ะ',
        };
      }

      if (!trimmed) {
        return { ok: true, status: upstream.status };
      }

      try {
        const parsed = JSON.parse(trimmed) as {
          ok?: boolean;
          appended?: number;
          updated?: number;
          photosSaved?: number;
          scriptVersion?: number;
          error?: string;
        };
        if (parsed.ok === false) {
          const errStr = String(parsed.error || 'Apps Script แจ้งข้อผิดพลาด');
          const needsDriveAuth = /DriveApp|permission|authorization|สิทธิ์/i.test(errStr);
          return {
            ok: false,
            status: 502,
            errorMessage: needsDriveAuth
              ? `Apps Script ยังไม่ได้รับอนุญาตสิทธิ์ Google Drive (${errStr.slice(0, 140)}) — กรุณาเปิด Apps Script กดรันหรือ Deploy เวอร์ชันใหม่แล้วกด "อนุญาต" สิทธิ์ Google Drive ค่ะ`
              : `Apps Script แจ้งข้อผิดพลาด: ${errStr.slice(0, 180)}`,
          };
        }
        return {
          ok: true,
          status: upstream.status,
          appended: typeof parsed.appended === 'number' ? parsed.appended : undefined,
          updated: typeof parsed.updated === 'number' ? parsed.updated : undefined,
          photosSaved: typeof parsed.photosSaved === 'number' ? parsed.photosSaved : undefined,
          scriptVersion:
            typeof parsed.scriptVersion === 'number' ? parsed.scriptVersion : undefined,
        };
      } catch {
        return {
          ok: false,
          status: 502,
          errorMessage:
            'Google Apps Script ตอบกลับไม่ถูกต้อง (ไม่ใช่ JSON) — กรุณาตรวจสอบว่าวางโค้ด Apps Script ครบถ้วนและ Deploy เป็นเว็บแอปแล้ว',
        };
      }
    };

    try {
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tabName: 'บันทึกเช็คอินเด็ก',
          headers: [
            'วันที่',
            'เวลา',
            'ชื่อเล่น',
            'ทีม',
            'กิจกรรม / ปุ่มคำสั่ง',
            'วิธีเช็คอิน',
            'สาย (นาที)',
            'ค่าปรับ (บาท)',
            'ส่ง LINE แล้ว',
            'หมายเหตุ',
            'เวลาบันทึก (ISO)',
            'ภาพเช็คอิน',
          ],
          rows: [
            [
              dateKey,
              timeStr,
              'ทดสอบระบบ',
              'แอดมิน',
              'ทดสอบส่งอัตโนมัติ (ไม่ต้องล็อกอิน Gmail)',
              'ทดสอบเชื่อมต่อ',
              0,
              0,
              '-',
              'เชื่อมต่อสำเร็จ พร้อมรับข้อมูลจากทุกเครื่อง',
              nowDate.toISOString(),
              '-',
            ],
          ],
        }),
        redirect: 'follow',
        signal: AbortSignal.timeout(20_000),
      });

      const parsed = await parseAppsScriptResponse(upstream);
      if (!parsed.ok) {
        res.status(502).json({
          ok: false,
          message: parsed.errorMessage || 'ทดสอบส่งข้อมูลไม่สำเร็จ',
        });
        return;
      }

      const scriptVer = parsed.scriptVersion ?? 1;
      const supportsPhotos = scriptVer >= 2;
      const supportsUnified = scriptVer >= 3;
      res.json({
        ok: true,
        scriptVersion: scriptVer,
        supportsPhotos,
        supportsUnified,
        message: supportsUnified
          ? 'ทดสอบส่งข้อมูลเข้า Google Sheet สำเร็จแล้ว! (Apps Script v3 พร้อมรวมทุกอย่างใน Sheet เดียว + อัปโหลดรูปลง Google Drive อัตโนมัติ)'
          : supportsPhotos
          ? 'เชื่อมต่อได้แล้ว แต่โค้ด Apps Script เป็นเวอร์ชันเก่า (v2) — กรุณาคัดลอกโค้ด Apps Script v3 ไปวางและกด Deploy เวอร์ชันใหม่ เพื่อให้รวมทุกอย่างลงแท็บ "รวมทุกรายการบ้านน้องหมี" ค่ะ'
          : 'เชื่อมต่อลิงก์นี้ได้แล้ว แต่โค้ด Apps Script ในไฟล์ยังเป็นเวอร์ชันเก่า (v1) — กรุณาคัดลอกโค้ด Apps Script v3 ไปวางทับใน Extensions → Apps Script แล้วกด Deploy เวอร์ชันใหม่ เพื่อให้รองรับรูปภาพและแท็บรวมทุกอย่างค่ะ',
      });
    } catch {
      res.status(502).json({
        ok: false,
        message: 'เชื่อมต่อลิงก์ Google Apps Script ไม่สำเร็จ กรุณาตรวจสอบลิงก์และสิทธิ์ "ทุกคน (Anyone)" อีกครั้ง',
      });
    }
  });

  app.post('/api/sheets/webhook', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, 60)) {
      res.status(429).json({ ok: false, message: 'ส่งข้อมูลถี่เกินไป กรุณารอสักครู่' });
      return;
    }

    const body = (req.body || {}) as {
      webhookUrl?: unknown;
      tabName?: unknown;
      headers?: unknown;
      rows?: unknown;
      photos?: unknown;
      mode?: unknown;
      upsertKeys?: unknown;
      detailKeyColumnIndex?: unknown;
      unifiedTabName?: unknown;
      unifiedHeaders?: unknown;
      unifiedRows?: unknown;
      unifiedPhotoColumnIndex?: unknown;
      unifiedKeyColumnIndex?: unknown;
    };

    const clientUrl = typeof body.webhookUrl === 'string' ? body.webhookUrl.trim() : '';
    const targetUrl = getEffectiveWebhookUrl(clientUrl);

    if (!targetUrl) {
      res.status(400).json({
        ok: false,
        message: 'ยังไม่ได้ตั้งค่าลิงก์ส่งอัตโนมัติ (Google Apps Script URL)',
      });
      return;
    }

    const tabName = sanitizeText(body.tabName, 60);
    const headers = Array.isArray(body.headers)
      ? body.headers.slice(0, 20).map((h) => sanitizeText(String(h ?? ''), 60))
      : [];
    const rows = Array.isArray(body.rows)
      ? body.rows.slice(0, 500).map((row) =>
          Array.isArray(row)
            ? row.slice(0, 20).map((cell) =>
                typeof cell === 'number' && Number.isFinite(cell)
                  ? cell
                  : sanitizeText(String(cell ?? ''), 300)
              )
            : []
        )
      : [];

    const unifiedTabName = sanitizeText(body.unifiedTabName, 60);
    const unifiedHeaders = Array.isArray(body.unifiedHeaders)
      ? body.unifiedHeaders.slice(0, 20).map((h) => sanitizeText(String(h ?? ''), 60))
      : [];
    const unifiedRows = Array.isArray(body.unifiedRows)
      ? body.unifiedRows.slice(0, 500).map((row) =>
          Array.isArray(row)
            ? row.slice(0, 20).map((cell) =>
                typeof cell === 'number' && Number.isFinite(cell)
                  ? cell
                  : sanitizeText(String(cell ?? ''), 300)
              )
            : []
        )
      : [];

    const hasDetailRows = Boolean(tabName && rows.length > 0);
    const hasUnifiedRows = Boolean(unifiedTabName && unifiedRows.length > 0);
    if (!hasDetailRows && !hasUnifiedRows) {
      res.status(400).json({ ok: false, message: 'ไม่มีแถวข้อมูลสำหรับส่งเข้า Google Sheet' });
      return;
    }

    // Validate optional photo uploads (sent separately from `rows` so old scripts never hit 50k cell limit)
    interface ValidatedSheetPhoto {
      rowIndex: number;
      columnIndex: number;
      fileName: string;
      dataUrl: string;
    }
    const photos: ValidatedSheetPhoto[] = [];
    if (Array.isArray(body.photos)) {
      for (const item of body.photos.slice(0, 20)) {
        if (!item || typeof item !== 'object') continue;
        const raw = item as {
          rowIndex?: unknown;
          columnIndex?: unknown;
          fileName?: unknown;
          dataUrl?: unknown;
        };
        const rowIndex = Number(raw.rowIndex);
        const columnIndex = Number(raw.columnIndex);
        const dataUrl = typeof raw.dataUrl === 'string' ? raw.dataUrl.trim() : '';
        if (
          !Number.isInteger(rowIndex) ||
          rowIndex < 0 ||
          rowIndex >= rows.length ||
          !Number.isInteger(columnIndex) ||
          columnIndex < 0 ||
          columnIndex >= 20
        ) {
          continue;
        }
        if (
          dataUrl.length > 0 &&
          dataUrl.length <= 2_500_000 &&
          /^data:image\/(jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)
        ) {
          photos.push({
            rowIndex,
            columnIndex,
            fileName: sanitizeText(raw.fileName, 80) || `barnhem_${Date.now()}.jpg`,
            dataUrl,
          });
        }
      }
    }

    const allowedModes = [
      'caregiver_clock_out',
      'caregiver_clock_in',
      'caregiver_leave',
      'kid_checkin',
      'kid_extra',
      'unified_sync',
    ];
    const mode =
      typeof body.mode === 'string' && allowedModes.includes(body.mode)
        ? body.mode
        : undefined;

    const detailKeyColumnIndex =
      typeof body.detailKeyColumnIndex === 'number' &&
      Number.isInteger(body.detailKeyColumnIndex) &&
      body.detailKeyColumnIndex >= 0 &&
      body.detailKeyColumnIndex < 20
        ? body.detailKeyColumnIndex
        : undefined;

    const unifiedPhotoColumnIndex =
      typeof body.unifiedPhotoColumnIndex === 'number' &&
      Number.isInteger(body.unifiedPhotoColumnIndex) &&
      body.unifiedPhotoColumnIndex >= 0 &&
      body.unifiedPhotoColumnIndex < 20
        ? body.unifiedPhotoColumnIndex
        : undefined;

    const unifiedKeyColumnIndex =
      typeof body.unifiedKeyColumnIndex === 'number' &&
      Number.isInteger(body.unifiedKeyColumnIndex) &&
      body.unifiedKeyColumnIndex >= 0 &&
      body.unifiedKeyColumnIndex < 20
        ? body.unifiedKeyColumnIndex
        : undefined;

    const upsertKeys = Array.isArray(body.upsertKeys)
      ? body.upsertKeys.slice(0, 500).map((k) => {
          if (!k || typeof k !== 'object') return null;
          const obj = k as { dateKey?: unknown; name?: unknown; clockInTime?: unknown };
          return {
            dateKey: sanitizeText(obj.dateKey, 20),
            name: sanitizeText(obj.name, 60),
            clockInTime: sanitizeText(obj.clockInTime, 16),
          };
        })
      : undefined;

    try {
      const upstream = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tabName,
          headers,
          rows,
          ...(photos.length > 0 ? { photos } : {}),
          ...(mode ? { mode } : {}),
          ...(upsertKeys ? { upsertKeys } : {}),
          ...(detailKeyColumnIndex !== undefined ? { detailKeyColumnIndex } : {}),
          ...(unifiedTabName && unifiedRows.length > 0
            ? {
                unifiedTabName,
                unifiedHeaders,
                unifiedRows,
                ...(unifiedPhotoColumnIndex !== undefined ? { unifiedPhotoColumnIndex } : {}),
                ...(unifiedKeyColumnIndex !== undefined ? { unifiedKeyColumnIndex } : {}),
              }
            : {}),
        }),
        redirect: 'follow',
        signal: AbortSignal.timeout(25_000),
      });

      const rawText = await upstream.text().catch(() => '');
      const trimmed = rawText.trim();

      if (!upstream.ok) {
        res.status(502).json({
          ok: false,
          message: `Google Apps Script ตอบกลับสถานะ ${upstream.status} (กรุณาตรวจสอบว่าตั้งค่าสิทธิ์การเข้าถึงเป็น "ทุกคน / Anyone")`,
        });
        return;
      }

      if (
        trimmed.startsWith('<!DOCTYPE') ||
        trimmed.startsWith('<html') ||
        trimmed.includes('accounts.google.com')
      ) {
        res.status(502).json({
          ok: false,
          message:
            'ส่งเข้า Google Sheet ไม่สำเร็จ: ลิงก์ Apps Script ส่งหน้าเข้าสู่ระบบกลับมา กรุณาตั้งค่า Deploy → "ผู้มีสิทธิ์เข้าถึง" เป็น "ทุกคน (Anyone)" ค่ะ',
        });
        return;
      }

      let scriptVersion = 1;
      let photosSaved = 0;
      let updated = 0;
      if (trimmed) {
        try {
          const parsed = JSON.parse(trimmed) as {
            ok?: boolean;
            error?: string;
            scriptVersion?: number;
            photosSaved?: number;
            updated?: number;
          };
          if (parsed.ok === false) {
            const errStr = String(parsed.error || 'เกิดข้อผิดพลาดใน Apps Script');
            const needsDriveAuth = /DriveApp|permission|authorization|สิทธิ์/i.test(errStr);
            res.status(502).json({
              ok: false,
              message: needsDriveAuth
                ? 'ส่งภาพเข้า Google Sheet ไม่สำเร็จ: โค้ด Apps Script ยังไม่ได้รับสิทธิ์เข้าถึง Google Drive กรุณาเปิด Apps Script กด Deploy เวอร์ชันใหม่และกด "อนุญาต" ค่ะ'
                : `ส่งเข้า Google Sheet ไม่สำเร็จ: ${errStr.slice(0, 180)}`,
            });
            return;
          }
          if (typeof parsed.scriptVersion === 'number') scriptVersion = parsed.scriptVersion;
          if (typeof parsed.photosSaved === 'number') photosSaved = parsed.photosSaved;
          if (typeof parsed.updated === 'number') updated = parsed.updated;
        } catch {
          res.status(502).json({
            ok: false,
            message:
              'ส่งเข้า Google Sheet ไม่สำเร็จ: ลิงก์ Apps Script ตอบกลับผิดรูปแบบ กรุณาตรวจสอบโค้ดและ Deploy ใหม่อีกครั้ง',
          });
          return;
        }
      }

      const needsScriptUpdateForPhotos = photos.length > 0 && scriptVersion < 2;
      const needsScriptUpdateForUnified = unifiedRows.length > 0 && scriptVersion < 3;
      const effectiveCount = rows.length > 0 ? rows.length : unifiedRows.length;
      const message = needsScriptUpdateForPhotos
        ? `บันทึกข้อมูลลงแท็บ "${tabName}" แล้ว แต่ภาพยังไม่เข้า Sheet เพราะโค้ด Apps Script เป็นเวอร์ชันเก่า — กรุณาคัดลอกโค้ด Apps Script v3 ในหน้าแอดมินไป Deploy ทับ 1 ครั้งค่ะ`
        : needsScriptUpdateForUnified && rows.length === 0
        ? `โค้ด Apps Script เดิมยังไม่รองรับแท็บรวม "${unifiedTabName}" — กรุณาคัดลอกโค้ด Apps Script v3 ในหน้าแอดมินไป Deploy ทับ 1 ครั้งค่ะ`
        : photosSaved > 0
        ? `ส่งข้อมูล ${effectiveCount} รายการ พร้อมภาพถ่าย ${photosSaved} ภาพเข้า Google Sheet เรียบร้อยแล้ว`
        : rows.length === 0
        ? `รวบรวมข้อมูล ${unifiedRows.length} รายการเข้าแท็บ "${unifiedTabName}" เรียบร้อยแล้ว`
        : `ส่งข้อมูล ${rows.length} รายการเข้าแท็บ "${tabName}" เรียบร้อยแล้ว`;

      res.json({
        ok: true,
        appended: effectiveCount,
        updated,
        photosSaved,
        scriptVersion,
        needsScriptUpdateForPhotos,
        needsScriptUpdateForUnified,
        message,
      });
    } catch {
      res.status(502).json({
        ok: false,
        message: 'เชื่อมต่อลิงก์ Google Apps Script ไม่สำเร็จ (หมดเวลาเชื่อมต่อหรือลิงก์ไม่ถูกต้อง)',
      });
    }
  });

  // --------------------------------------------------------------------------
  // Vite Middleware (Dev) or Static Dist Serving (Production)
  // --------------------------------------------------------------------------
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
