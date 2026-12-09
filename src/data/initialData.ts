import {
  ActionDefinition,
  ActionPermission,
  AppStateData,
  BuiltInActionId,
  FaqItem,
  Member,
  TeamId,
} from '../types/routine';
import { INITIAL_CAREGIVERS } from '../utils/caregiverSchedule';

export const ADMIN_DEFAULT_PIN = '9292';
export const CREATOR_DEFAULT_PIN = '1629';
export const OFF_HOURS_OTP_TTL_MS = 15 * 60 * 1000; // 15 minutes

export function isAdminOrCreatorPin(pin: string, adminPin: string): boolean {
  return pin === adminPin || pin === CREATOR_DEFAULT_PIN;
}

export function getAdminOrCreatorRole(
  pin: string,
  adminPin: string
): 'admin' | 'creator' | null {
  if (pin === CREATOR_DEFAULT_PIN) return 'creator';
  if (pin === adminPin) return 'admin';
  return null;
}

export function generateSafeFourDigitOtp(excludedPins: string[]): string {
  const blocked = new Set(
    excludedPins
      .map((p) => p.trim())
      .filter((p) => /^\d{4}$/.test(p))
  );
  // Also exclude trivial repetitive pins
  ['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '1234', '4321'].forEach(
    (p) => blocked.add(p)
  );
  for (let attempt = 0; attempt < 200; attempt++) {
    const candidate = String(1000 + Math.floor(Math.random() * 9000));
    if (!blocked.has(candidate)) {
      return candidate;
    }
  }
  return String(1000 + (Date.now() % 9000));
}

export const TEAM_META: Record<
  TeamId,
  {
    name: string;
    shortName: string;
    criteria: string;
    fineCap: number;
    accentBg: string;
    accentText: string;
    accentBorder: string;
  }
> = {
  elder: {
    name: 'ทีมพี่ใหญ่',
    shortName: 'พี่ใหญ่',
    criteria: 'เกณฑ์เด็กโต',
    fineCap: 50,
    accentBg: 'bg-[#FDF2F8]',
    accentText: 'text-[#9D174D]',
    accentBorder: 'border-[#F9A8D4]',
  },
  senior: {
    name: 'ทีมพี่โต',
    shortName: 'พี่โต',
    criteria: 'เกณฑ์เด็กโต',
    fineCap: 50,
    accentBg: 'bg-[#FFF1F2]',
    accentText: 'text-[#BE123C]',
    accentBorder: 'border-[#FECDD3]',
  },
  junior: {
    name: 'ทีมน้องเล็ก',
    shortName: 'น้องเล็ก',
    criteria: 'เกณฑ์เด็กเล็ก',
    fineCap: 20,
    accentBg: 'bg-[#FEFCE8]',
    accentText: 'text-[#854D0E]',
    accentBorder: 'border-[#FDE047]',
  },
};

export const INITIAL_MEMBERS: Member[] = [
  // ทีมพี่ใหญ่ (2 คน - เกณฑ์เด็กโต)
  {
    id: 'm-01',
    nickname: 'เสือ',
    fullName: 'ฉลาม โพธิ์หล้า',
    gender: 'ชาย',
    team: 'elder',
    birthDate: '2006-10-12', // 12 ตุลาคม 2549
    pin: '0001',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-02',
    nickname: 'โบว์',
    fullName: 'ลภัสพร สีลาน',
    gender: 'หญิง',
    team: 'elder',
    birthDate: '2008-03-31', // 31 มีนาคม 2551
    pin: '0002',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  // ทีมพี่โต (8 คน - เกณฑ์เด็กโต)
  {
    id: 'm-03',
    nickname: 'กวาง',
    fullName: 'พรณภา แก้วสุข',
    gender: 'หญิง',
    team: 'senior',
    birthDate: '2008-07-31', // 31 กรกฎาคม 2551
    pin: '0003',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-04',
    nickname: 'แบงค์',
    fullName: 'นลภัทร แก้วสุข',
    gender: 'ชาย',
    team: 'senior',
    birthDate: '2009-08-25', // 25 สิงหาคม 2552
    pin: '0004',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-05',
    nickname: 'ใบเตย',
    fullName: 'ปัทมา ไชยวงศ์ทอน',
    gender: 'หญิง',
    team: 'senior',
    birthDate: '2011-05-20', // 20 พฤษภาคม 2554
    pin: '0005',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-06',
    nickname: 'ยิ้ม',
    fullName: 'น้ำฟ้า หงษ์ทอง',
    gender: 'หญิง',
    team: 'senior',
    birthDate: '2011-11-24', // 24 พฤศจิกายน 2554
    pin: '0006',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-07',
    nickname: 'ฟ้า',
    fullName: 'กนกพร แก้วสุข',
    gender: 'หญิง',
    team: 'senior',
    birthDate: '2012-06-25', // 25 มิถุนายน 2555
    pin: '0007',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-08',
    nickname: 'แตงโม',
    fullName: 'กานต์ธิดา สมัคกิจ',
    gender: 'หญิง',
    team: 'senior',
    birthDate: '2013-03-27', // 27 มีนาคม 2556
    pin: '0008',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-09',
    nickname: 'แน็ก',
    fullName: 'กันตพงษ์ ชูชาติ',
    gender: 'ชาย',
    team: 'senior',
    birthDate: '2013-05-28', // 28 พฤษภาคม 2556
    pin: '0009',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-10',
    nickname: 'ฟา',
    fullName: 'ยุพา หิรัญ',
    gender: 'หญิง',
    team: 'senior',
    birthDate: '2013-11-03', // 3 พฤศจิกายน 2556
    pin: '0010',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  // ทีมน้องเล็ก (5 คน - เกณฑ์เด็กเล็ก)
  {
    id: 'm-11',
    nickname: 'เก้า',
    fullName: 'เกรียงศักดิ์ ชูราษฎร์',
    gender: 'ชาย',
    team: 'junior',
    birthDate: '2014-04-14', // 14 เมษายน 2557
    pin: '0011',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-12',
    nickname: 'บาส',
    fullName: 'วุฒิชัย เศษศิลา',
    gender: 'ชาย',
    team: 'junior',
    birthDate: '2014-07-13', // 13 กรกฎาคม 2557
    pin: '0012',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-13',
    nickname: 'ลีโอ',
    fullName: 'ธีระวิทย์ สมัคกิจ',
    gender: 'ชาย',
    team: 'junior',
    birthDate: '2015-12-23', // 23 ธันวาคม 2558
    pin: '0013',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-14',
    nickname: 'เพชร',
    fullName: 'สิริ สมคิด',
    gender: 'ชาย',
    team: 'junior',
    birthDate: '2017-08-08', // 8 สิงหาคม 2560
    pin: '0014',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
  {
    id: 'm-15',
    nickname: 'หยก',
    fullName: 'ศศิอร สมคิด',
    gender: 'หญิง',
    team: 'junior',
    birthDate: '2018-12-12', // 12 ธันวาคม 2561
    pin: '0015',
    phoneStatus: 'stored',
    noFreeDayPenalty: false,
  },
];

export const ACTION_CATALOG: Record<BuiltInActionId, ActionDefinition> = {
  breakfast: {
    id: 'breakfast',
    label: '🍚 กินข้าวเช้า',
    shortLabel: 'กินข้าวเช้า',
    emoji: '🍚',
    description: 'เช็คอินรับประทานอาหารเช้าให้เรียบร้อยก่อนเตรียมตัวไปโรงเรียน',
    timeWindowLabel: '06:30–06:40 น.',
    category: 'routine',
  },
  go_school_junior: {
    id: 'go_school_junior',
    label: '🏫 เด็กเล็กไปโรงเรียน',
    shortLabel: 'เด็กเล็กไปโรงเรียน',
    emoji: '🏫',
    description: 'ไม่เกิน 06:45–07:01 น. · ไปสายปรับนาทีละ 5 บ. (เด็กเล็กเพดาน 20 บ.)',
    timeWindowLabel: '06:45–07:01 น.',
    category: 'routine',
  },
  go_school_senior: {
    id: 'go_school_senior',
    label: '🏫 เด็กโตไปโรงเรียน',
    shortLabel: 'เด็กโตไปโรงเรียน',
    emoji: '🏫',
    description: 'ตรงเวลา 07:10–07:20 น. · เริ่มปรับเงิน 07:21 น. นาทีละ 5 บ. (เด็กโตเพดาน 50 บ.)',
    timeWindowLabel: '07:10–07:25 น.',
    category: 'routine',
  },
  return_home: {
    id: 'return_home',
    label: '🏠 กลับบ้าน + เก็บมือถือ',
    shortLabel: 'กลับบ้าน + เก็บมือถือ',
    emoji: '🏠',
    description: 'ไม่เกิน 15:00–18:30 น. · รายงานตัวเมื่อถึงบ้านและนำมือถือฝากเก็บให้เรียบร้อย',
    timeWindowLabel: 'ไม่เกิน 15:00–18:30 น.',
    category: 'phone',
  },
  uniform_and_phone: {
    id: 'uniform_and_phone',
    label: '👕 ตรวจชุด + ขอรับมือถือ',
    shortLabel: 'ตรวจชุด + ขอรับมือถือ',
    emoji: '👕',
    description: 'ไม่เกิน 18:30–21:00 น. · ตรวจชุดนักเรียนและสัมภาระให้เรียบร้อยก่อนขอรับมือถือไปใช้งาน',
    timeWindowLabel: 'ไม่เกิน 18:30–21:00 น. (จ.–พฤ.)',
    category: 'phone',
  },
  cartoon_register: {
    id: 'cartoon_register',
    label: '📺 ลงทะเบียนดูการ์ตูน (19:45–20:00 น.)',
    shortLabel: 'ดูการ์ตูน',
    emoji: '📺',
    description: 'ลงทะเบียนเข้าดูการ์ตูนประจำวัน (กดได้เมื่อผ่านการตรวจชุดแล้วเท่านั้น)',
    timeWindowLabel: '18:30–20:20 น. (ฉาย 19:45–20:00 น.)',
    category: 'routine',
    requiresUniformChecked: true,
  },
  friday_phone: {
    id: 'friday_phone',
    label: '📱 รับมือถือ (วันศุกร์งดตรวจชุด)',
    shortLabel: 'รับมือถือวันศุกร์',
    emoji: '📱',
    description: 'วันศุกร์งดตรวจชุดนักเรียน สามารถกดรับมือถือได้เลย',
    timeWindowLabel: '18:15–20:00 น. (ศุกร์)',
    category: 'phone',
  },
  homework_extend: {
    id: 'homework_extend',
    label: '📝 ลงทะเบียนขอขยายเวลาทำการบ้าน (คืนไม่เกิน 22:45 น.)',
    shortLabel: 'ขอขยายเวลา 22:45 น.',
    emoji: '📝',
    description: 'ลงทะเบียนขอขยายเวลาทำการบ้าน (ไม่เกิน 20:30–20:45 น.) : คืนมือถือไม่เกิน 22:45 น.',
    timeWindowLabel: 'ไม่เกิน 20:30–20:45 น. (ทุกวัน ยกเว้นวันฟรีเดย์)',
    category: 'routine',
  },
  bedtime_return: {
    id: 'bedtime_return',
    label: '🌙 คืนมือถือ & เข้านอน',
    shortLabel: 'คืนมือถือ & เข้านอน',
    emoji: '🌙',
    description: 'ส่งคืนมือถือไม่เกิน 22:45 น. ห้ามนำเข้าห้องนอนเด็ดขาด',
    timeWindowLabel: 'ไม่เกิน 22:45 น.',
    category: 'phone',
  },
  sunday_wakeup: {
    id: 'sunday_wakeup',
    label: '⏰ เช็คอินตื่นนอน',
    shortLabel: 'เช็คอินตื่นนอน',
    emoji: '⏰',
    description: 'พี่โตและพี่ใหญ่กด PIN ตนเอง ส่วนทีมน้องเล็กให้พี่เลี้ยงช่วยกดยืนยัน',
    timeWindowLabel: '08:00–08:20 น. (อาทิตย์)',
    category: 'routine',
    caretakerAssistsJunior: true,
  },
  sunday_prep_phone: {
    id: 'sunday_prep_phone',
    label: '👕 รีดผ้า อาบน้ำ ตรวจชุด + รับมือถือ',
    shortLabel: 'รีดผ้า + ตรวจชุด',
    emoji: '👕',
    description: 'เตรียมความพร้อมก่อนเปิดเรียน รีดผ้า อาบน้ำ ตรวจชุด แล้วรับมือถือ',
    timeWindowLabel: '18:15–20:20 น.',
    category: 'phone',
  },
  sunday_bedtime: {
    id: 'sunday_bedtime',
    label: '🌙 เก็บมือถือ & เข้านอน',
    shortLabel: 'เก็บมือถือ & เข้านอน',
    emoji: '🌙',
    description: 'ส่งคืนมือถือไม่เกิน 22:45 น. ห้ามนำเข้าห้องนอนเด็ดขาด',
    timeWindowLabel: 'ไม่เกิน 22:45 น.',
    category: 'phone',
  },
  holiday_phone: {
    id: 'holiday_phone',
    label: '📱 รับมือถือ (วันหยุด)',
    shortLabel: 'รับมือถือวันหยุด',
    emoji: '📱',
    description: 'เช็คอินรับมือถือในช่วงวันหยุดนักขัตฤกษ์ / วันหยุดยาว',
    timeWindowLabel: '08:00–20:20 น.',
    category: 'phone',
  },
  deposit_charge: {
    id: 'deposit_charge',
    label: '🔋 ฝากคืนมือถือ / ฝากชาร์จแบต',
    shortLabel: 'ฝากคืน / ชาร์จแบต',
    emoji: '🔋',
    description: 'ใช้ได้ตลอดเวลา สำหรับกรณีง่วงนอน เผลอหลับ หรือต้องการฝากชาร์จแบตไว้ที่จุดเก็บ',
    timeWindowLabel: 'ใช้ได้ตลอด 24 ชม.',
    category: 'special',
    isAlwaysAvailable: true,
  },
};

export function createDefaultPermissions(): Record<string, ActionPermission> {
  const allTeams: TeamId[] = ['elder', 'senior', 'junior'];
  const allIds = INITIAL_MEMBERS.map((m) => m.id);
  const juniorIds = INITIAL_MEMBERS.filter((m) => m.team === 'junior').map((m) => m.id);
  const bigKidIds = INITIAL_MEMBERS.filter((m) => m.team === 'elder' || m.team === 'senior').map(
    (m) => m.id
  );

  const perms: Record<string, ActionPermission> = {};
  (Object.keys(ACTION_CATALOG) as BuiltInActionId[]).forEach((actionId) => {
    if (actionId === 'breakfast' || actionId === 'go_school_junior') {
      perms[actionId] = {
        actionId,
        allowedTeams: ['junior'],
        mode: 'team',
        allowedMemberIds: [...juniorIds],
      };
    } else if (actionId === 'go_school_senior') {
      perms[actionId] = {
        actionId,
        allowedTeams: ['elder', 'senior'],
        mode: 'team',
        allowedMemberIds: [...bigKidIds],
      };
    } else {
      perms[actionId] = {
        actionId,
        allowedTeams: [...allTeams],
        mode: 'team',
        allowedMemberIds: [...allIds],
      };
    }
  });
  return perms;
}

export const INITIAL_FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'คืนมือถือกี่โมง?',
    answer:
      'ทุกวัน (ยกเว้นวันฟรีเดย์) ลงทะเบียนขอขยายเวลาทำการบ้านได้ไม่เกิน 20:30–20:45 น. และส่งคืนมือถือไม่เกิน 22:45 น. จ้า (ห้ามนำมือถือเข้าห้องนอนเด็ดขาด)',
    keywords: ['คืนมือถือ', 'กี่โมง', 'เข้านอน'],
    isPopular: true,
  },
  {
    id: 'faq-2',
    question: 'ไปโรงเรียนสายปรับกี่บาท?',
    answer:
      'ไปโรงเรียนสายปรับนาทีละ 5 บาทจ้า เด็กเล็กไม่เกิน 06:45 น. (เริ่มปรับ 06:46 น. เพดาน 20 บ.) ส่วนเด็กโตไม่เกิน 07:20 น. (เริ่มปรับ 07:21 น. เพดาน 50 บ.)',
    keywords: ['ไปสาย', 'ค่าปรับ', 'โรงเรียน'],
    isPopular: true,
  },
  {
    id: 'faq-3',
    question: 'กฎเหล็กการใช้มือถือมีอะไรบ้าง?',
    answer:
      'ห้ามนำมือถือเข้าห้องนอนเด็ดขาด! เวลาไปเข้าห้องน้ำหรือไปตากผ้า ให้วางมือถือไว้ที่จุดทำการบ้านเท่านั้นนะ',
    keywords: ['กฎเหล็ก', 'ห้องนอน', 'ห้องน้ำ', 'ตากผ้า'],
    isPopular: true,
  },
  {
    id: 'faq-4',
    question: 'ดูการ์ตูนได้กี่โมง?',
    answer:
      'ฉายการ์ตูนเวลา 19:45–20:00 น. จ้า แต่ต้องเช็คอินตรวจชุดนักเรียนให้เรียบร้อยก่อน ถึงจะกดลงทะเบียนดูการ์ตูนได้นะ',
    keywords: ['การ์ตูน', 'ลงทะเบียน'],
    isPopular: true,
  },
];

export function buildOffHoursPersonKey(
  personRole: string,
  personName: string,
  personId?: string
): string {
  const cleanId = (personId || '').trim();
  if (cleanId) return `${personRole}:${cleanId}`;
  return `${personRole}:${personName.trim().toLowerCase()}`;
}

export function buildOffHoursDailySummaryId(
  dateKey: string,
  personRole: string,
  personName: string,
  personId?: string
): string {
  const key = buildOffHoursPersonKey(personRole, personName, personId);
  // Deterministic non-negative FNV-1a hash in base36 (strictly ASCII [a-z0-9_-] <= 80 chars for Firestore)
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : 'unknown-date';
  const safeRole = personRole.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'other';
  return `ohsum-${safeDate}-${safeRole}-${(hash >>> 0).toString(36)}`;
}

export function createInitialAppState(): AppStateData {
  return {
    members: INITIAL_MEMBERS.map((m) => ({ ...m })),
    logs: [],
    permissions: createDefaultPermissions(),
    customActions: [],
    birthdayCakes: {},
    faqItems: INITIAL_FAQ_ITEMS.map((f) => ({ ...f })),
    caregivers: INITIAL_CAREGIVERS.map((c) => ({ ...c })),
    caregiverLogs: [],
    caregiverLeaves: [],
    kidExtraRecords: [],
    offHoursLogs: [],
    offHoursOtps: [],
    offHoursSummaries: [],
    settings: {
      dayMode: 'auto',
      holidaySubMode: 'with_caretaker',
      autoHolidayHasCaretaker: true,
      customHolidays: [],
      schoolJuniorCutoff: '06:45',
      schoolSeniorCutoff: '07:20',
      mockTime: {
        enabled: false,
        dateString: '',
        dayOfWeek: 1, // Monday
        hour: 19,
        minute: 0,
      },
      adminPin: ADMIN_DEFAULT_PIN,
      cameraWatermarkText: 'barnhem',
      cameraFrameStyle: 'bear_pink',
      festivalThemeOverride: 'auto',
      lineNotifyEnabled: true,
      lineNotifyOnPinCheckIn: false,
      lineCustomTargetId: '',
      caregiverWeekendSchoolDay: false,
      caregiverRequirePin: true,
      caregiverRequireCamera: false,
      caregiverLineNotifyEnabled: true,
      caregiverEarlyUnlockDateKey: '',
      caregiverEarlyUnlockIds: [],
      caregiverBlockedLeaveDates: [],
      caregiverBlockedLeaveNote: '',
      googleSheetId: '',
      googleSheetTitle: '',
      googleSheetUrl: '',
      googleSheetWebhookUrl: '',
    },
  };
}
