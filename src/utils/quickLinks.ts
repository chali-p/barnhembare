import { BearEyeQuickLinkKey, BearEyeQuickLinks } from '../types/routine';

export const LIVE_ONLINE_APP_URL = 'https://barnhembare.vercel.app';

export const BEAR_EYE_QUICK_LINK_KEYS: BearEyeQuickLinkKey[] = [
  'morning_checkin',
  'purchase_request',
  'health_update',
  'staff_attendance',
  'staff_leave',
  'action_settings',
];

export function buildDefaultBearEyeQuickLinks(
  baseUrl: string = LIVE_ONLINE_APP_URL
): BearEyeQuickLinks {
  const cleanBase = baseUrl.replace(/\/+$/, '') || LIVE_ONLINE_APP_URL;
  const links: BearEyeQuickLinks = {};
  for (const key of BEAR_EYE_QUICK_LINK_KEYS) {
    links[key] = `${cleanBase}/?hub=${key}`;
  }
  return links;
}

export const BEAR_EYE_FIRESTORE_FIELD_MAP: Record<
  BearEyeQuickLinkKey,
  | 'bearEyeLinkMorning'
  | 'bearEyeLinkPurchase'
  | 'bearEyeLinkHealth'
  | 'bearEyeLinkAttendance'
  | 'bearEyeLinkLeave'
  | 'bearEyeLinkSettings'
> = {
  morning_checkin: 'bearEyeLinkMorning',
  purchase_request: 'bearEyeLinkPurchase',
  health_update: 'bearEyeLinkHealth',
  staff_attendance: 'bearEyeLinkAttendance',
  staff_leave: 'bearEyeLinkLeave',
  action_settings: 'bearEyeLinkSettings',
};

export function sanitizeQuickLinkUrl(raw: string | undefined | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';

  // Reject unsafe or whitespace-containing URLs
  if (/[\s<>]/.test(trimmed)) return '';
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return '';

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return '';
    return trimmed.slice(0, 300);
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    // Reject any non-http(s) explicit scheme (e.g. ftp:, tel:, mailto:, javascript:)
    if (/^[a-z][a-z0-9+.-]*:/i.test(candidate)) {
      return '';
    }
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString().slice(0, 300);
  } catch {
    return '';
  }
}

export function sanitizeBearEyeQuickLinks(
  raw: Partial<Record<string, unknown>> | undefined | null
): BearEyeQuickLinks {
  if (!raw || typeof raw !== 'object') return {};
  const result: BearEyeQuickLinks = {};
  for (const key of BEAR_EYE_QUICK_LINK_KEYS) {
    const val = raw[key];
    if (typeof val === 'string') {
      const cleaned = sanitizeQuickLinkUrl(val);
      if (cleaned) {
        result[key] = cleaned;
      }
    }
  }
  return result;
}
