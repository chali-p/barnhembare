import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlarmClock,
  CalendarOff,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Link2,
  Save,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ACTION_CATALOG } from '../data/initialData';
import {
  ActionPermission,
  AppSettings,
  BearEyeQuickLinkKey,
  BearEyeQuickLinks,
  BuiltInActionId,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverShiftLog,
  CheckInLog,
  CustomAction,
  KidExtraRecord,
  Member,
} from '../types/routine';
import { evaluateCaregiverStatuses } from '../utils/caregiverSchedule';
import {
  BEAR_EYE_QUICK_LINK_KEYS,
  buildDefaultBearEyeQuickLinks,
  LIVE_ONLINE_APP_URL,
  sanitizeQuickLinkUrl,
} from '../utils/quickLinks';
import { ActiveScheduleContext, EffectiveClock } from '../utils/scheduleEngine';

interface BearEyeQuickLinksModalProps {
  open: boolean;
  clock: EffectiveClock;
  schedule: ActiveScheduleContext;
  members: Member[];
  logs: CheckInLog[];
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  kidExtraRecords: KidExtraRecord[];
  permissions: Record<string, ActionPermission>;
  customActions: CustomAction[];
  settings: AppSettings;
  onClose: () => void;
  onSaveQuickLinks: (nextLinks: BearEyeQuickLinks) => void;
  onLaunchAction: (key: BearEyeQuickLinkKey) => void;
  onNotify?: (message: string) => void;
}

interface HubCardDefinition {
  key: BearEyeQuickLinkKey;
  group: 'kids' | 'adults';
  orderNumber: string;
  title: string;
  subtitle: string;
  liveSummary: string;
  liveDetail: string;
  launchLabel: string;
  placeholderUrl: string;
  icon: React.FC<{ className?: string }>;
}

const REFERENCE_IMAGE_URL =
  '/assets/aistudio/Gemini_Generated_Image_o992eio992eio992__3__f2302082.jpeg';

export const BearEyeQuickLinksModal: React.FC<BearEyeQuickLinksModalProps> = ({
  open,
  clock,
  schedule,
  members,
  logs,
  caregivers,
  caregiverLogs,
  caregiverLeaves,
  kidExtraRecords,
  permissions,
  customActions,
  settings,
  onClose,
  onSaveQuickLinks,
  onLaunchAction,
  onNotify,
}) => {
  const [draftUrls, setDraftUrls] = useState<Record<BearEyeQuickLinkKey, string>>({
    morning_checkin: '',
    purchase_request: '',
    health_update: '',
    staff_attendance: '',
    staff_leave: '',
    action_settings: '',
  });
  const [urlErrors, setUrlErrors] = useState<Partial<Record<BearEyeQuickLinkKey, string>>>({});
  const [copiedKey, setCopiedKey] = useState<BearEyeQuickLinkKey | 'live_site' | null>(null);
  const [showPosterPreview, setShowPosterPreview] = useState(false);

  // Sync saved links from settings when modal opens or remote settings arrive
  useEffect(() => {
    if (!open) return;
    const saved = settings.bearEyeQuickLinks ?? {};
    setDraftUrls({
      morning_checkin: saved.morning_checkin ?? '',
      purchase_request: saved.purchase_request ?? '',
      health_update: saved.health_update ?? '',
      staff_attendance: saved.staff_attendance ?? '',
      staff_leave: saved.staff_leave ?? '',
      action_settings: saved.action_settings ?? '',
    });
    setUrlErrors({});
    setCopiedKey(null);
  }, [open, settings.bearEyeQuickLinks]);

  // Support Escape key to close cleanly
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const liveMetrics = useMemo(() => {
    const todayLogs = logs.filter((l) => l.dateKey === clock.dateKey);
    const morningActionIds: string[] =
      clock.dayOfWeek === 0
        ? ['sunday_wakeup']
        : ['breakfast', 'go_school_junior', 'go_school_senior'];
    const morningDoneCount = todayLogs.filter((l) =>
      morningActionIds.includes(String(l.actionId))
    ).length;
    const juniorCount = members.filter((m) => m.team === 'junior').length;
    const morningExpectedTotal =
      clock.dayOfWeek === 0
        ? members.length
        : juniorCount + members.length;

    const purchaseRecords = kidExtraRecords.filter(
      (r) => r.category === 'purchase_request' || r.category === 'receipt'
    );
    const purchasePending = purchaseRecords.filter((r) => r.status === 'pending').length;
    const latestPurchase = purchaseRecords[0];

    const monthPrefix = clock.dateKey.slice(0, 7);
    const healthRecords = kidExtraRecords.filter((r) => r.category === 'health_metrics');
    const monthlyHealthCount = healthRecords.filter((r) =>
      r.dateKey.startsWith(monthPrefix)
    ).length;
    const latestHealth = healthRecords[0];

    const cgSummary = evaluateCaregiverStatuses(
      caregivers,
      caregiverLogs,
      clock,
      settings,
      caregiverLeaves
    );
    const onDutyCount = cgSummary.onDutyList.length;
    const scheduledTodayCount = cgSummary.statuses.filter(
      (s) => s.authorizedShift !== null && !s.activeLeaveToday
    ).length;

    const activeLeaves = caregiverLeaves.filter((l) => l.status !== 'cancelled');
    const pendingLeavesCount = activeLeaves.filter((l) => l.status === 'pending').length;
    const leavesTodayCount = activeLeaves.filter(
      (l) =>
        (l.status === 'approved' || l.status === 'admin_recorded') &&
        l.dates.includes(clock.dateKey)
    ).length;

    const builtInIds = Object.keys(ACTION_CATALOG) as BuiltInActionId[];
    const enabledBuiltInCount = builtInIds.filter(
      (id) => permissions[id]?.enabled !== false
    ).length;
    const enabledCustomCount = customActions.filter(
      (ca) => ca.enabled !== false && permissions[ca.id]?.enabled !== false
    ).length;
    const totalButtons = builtInIds.length + customActions.length;
    const totalEnabledButtons = enabledBuiltInCount + enabledCustomCount;

    return {
      morningDoneCount,
      morningExpectedTotal,
      purchaseTotal: purchaseRecords.length,
      purchasePending,
      latestPurchase,
      healthTotal: healthRecords.length,
      monthlyHealthCount,
      latestHealth,
      onDutyCount,
      scheduledTodayCount,
      nightWatchName: cgSummary.nightWatchCaregiver?.nickname ?? '—',
      attendanceEnabled: settings.caregiverAttendanceEnabled !== false,
      pendingLeavesCount,
      leavesTodayCount,
      totalButtons,
      totalEnabledButtons,
      customCount: customActions.length,
      activeRoutineCount: schedule.activeActions.length,
    };
  }, [
    logs,
    clock,
    members,
    kidExtraRecords,
    caregivers,
    caregiverLogs,
    settings,
    caregiverLeaves,
    permissions,
    customActions,
    schedule.activeActions.length,
  ]);

  const cards = useMemo<HubCardDefinition[]>(() => {
    const latestPurchaseText = liveMetrics.latestPurchase
      ? `ล่าสุด: ${liveMetrics.latestPurchase.memberNickname} (${liveMetrics.latestPurchase.title})`
      : 'ยังไม่มีรายการเบิกในระบบ · พร้อมรับรายการใหม่';

    const latestHealthText = liveMetrics.latestHealth
      ? `ล่าสุด: ${liveMetrics.latestHealth.memberNickname}${
          typeof liveMetrics.latestHealth.weightKg === 'number'
            ? ` ${liveMetrics.latestHealth.weightKg} กก.`
            : ''
        }${
          typeof liveMetrics.latestHealth.heightCm === 'number'
            ? ` · ${liveMetrics.latestHealth.heightCm} ซม.`
            : ''
        }`
      : 'ยังไม่มีการบันทึกเดือนนี้ · กดเพื่อเพิ่มข้อมูล';

    return [
      {
        key: 'morning_checkin',
        group: 'kids',
        orderNumber: '1',
        title: 'เช็กอินตื่นเช้า',
        subtitle: 'กินข้าวเช้า & ไปโรงเรียน / ตื่นนอนวันอาทิตย์',
        liveSummary: `วันนี้เช็กอินช่วงเช้าแล้ว ${liveMetrics.morningDoneCount} รายการ`,
        liveDetail: `เปิดอยู่ตอนนี้ ${liveMetrics.activeRoutineCount} ปุ่ม · สมาชิก ${members.length} คน`,
        launchLabel: 'เปิดเช็กอินช่วงเช้า',
        placeholderUrl: 'วางลิงก์ฟอร์ม/ตารางเช้า (เช่น https://...)',
        icon: AlarmClock,
      },
      {
        key: 'purchase_request',
        group: 'kids',
        orderNumber: '2',
        title: 'เบิกรายการซื้อของใช้',
        subtitle: 'แจ้งขอซื้อของใช้เด็ก & แนบใบเสร็จ',
        liveSummary: `รอดำเนินการ ${liveMetrics.purchasePending} รายการ · ทั้งหมด ${liveMetrics.purchaseTotal} รายการ`,
        liveDetail: latestPurchaseText,
        launchLabel: 'เปิดฟอร์มเบิกของใช้',
        placeholderUrl: 'วางลิงก์ใบเบิก/Google Sheet (https://...)',
        icon: ShoppingBag,
      },
      {
        key: 'health_update',
        group: 'kids',
        orderNumber: '3',
        title: 'อัปเดตข้อมูลสุขภาพประจำเดือน',
        subtitle: 'บันทึกน้ำหนัก ส่วนสูง และอาการสุขภาพประจำเดือน',
        liveSummary: `เดือนนี้อัปเดตแล้ว ${liveMetrics.monthlyHealthCount} ครั้ง · สะสม ${liveMetrics.healthTotal} รายการ`,
        liveDetail: latestHealthText,
        launchLabel: 'เปิดอัปเดตสุขภาพ',
        placeholderUrl: 'วางลิงก์สมุดสุขภาพ/ฟอร์ม (https://...)',
        icon: Activity,
      },
      {
        key: 'staff_attendance',
        group: 'adults',
        orderNumber: '4',
        title: 'เข้า-ออกงาน',
        subtitle: 'ลงเวลากะ A-D (8 ชม.) และเช็กเวรพี่เลี้ยงวันนี้',
        liveSummary: liveMetrics.attendanceEnabled
          ? `กำลังเข้าเวร ${liveMetrics.onDutyCount}/${liveMetrics.scheduledTodayCount} คน`
          : `โหมดเวรอัตโนมัติ · เวรวันนี้ ${liveMetrics.scheduledTodayCount} คน`,
        liveDetail: `ไนท์วอชคืนนี้: ${liveMetrics.nightWatchName}`,
        launchLabel: 'เปิดหน้าเข้า-ออกงาน',
        placeholderUrl: 'วางลิงก์ตารางเข้า-ออกงาน (https://...)',
        icon: Clock,
      },
      {
        key: 'staff_leave',
        group: 'adults',
        orderNumber: '5',
        title: 'แจ้งลางาน',
        subtitle: 'ยื่นลาล่วงหน้า (โควตา 30 วัน) หรือลาด่วน 10 วิ',
        liveSummary: `รออนุมัติ ${liveMetrics.pendingLeavesCount} รายการ · ลาวันนี้ ${liveMetrics.leavesTodayCount} คน`,
        liveDetail: `พี่เลี้ยงทั้งหมด ${caregivers.length} คน · ซิงค์ปฏิทินเวรอัตโนมัติ`,
        launchLabel: 'เปิดหน้าแจ้งลางาน',
        placeholderUrl: 'วางลิงก์แบบฟอร์มลา/เอกสาร (https://...)',
        icon: CalendarOff,
      },
      {
        key: 'action_settings',
        group: 'adults',
        orderNumber: '6',
        title: 'ตั้งค่าปุ่มคำสั่งเด็ก',
        subtitle: 'เปิด-ปิดปุ่ม เลือกชื่อ วัน เวลา และบทลงโทษ',
        liveSummary: `เปิดใช้งาน ${liveMetrics.totalEnabledButtons}/${liveMetrics.totalButtons} ปุ่ม`,
        liveDetail: `ปุ่มพิเศษที่สร้างเพิ่ม ${liveMetrics.customCount} ปุ่ม · แก้ไขได้ทุกคน`,
        launchLabel: 'เปิดตั้งค่าปุ่มคำสั่ง',
        placeholderUrl: 'วางลิงก์คู่มือกติกา/ชีตตั้งค่า (https://...)',
        icon: Settings,
      },
    ];
  }, [liveMetrics, members.length, caregivers.length]);

  if (!open) return null;

  const buildInternalDeepLink = (key: BearEyeQuickLinkKey): string => {
    return `${LIVE_ONLINE_APP_URL}/?hub=${key}`;
  };

  const handleConnectAllLiveLinks = () => {
    const liveLinks = buildDefaultBearEyeQuickLinks(LIVE_ONLINE_APP_URL);
    setDraftUrls({
      morning_checkin: liveLinks.morning_checkin ?? '',
      purchase_request: liveLinks.purchase_request ?? '',
      health_update: liveLinks.health_update ?? '',
      staff_attendance: liveLinks.staff_attendance ?? '',
      staff_leave: liveLinks.staff_leave ?? '',
      action_settings: liveLinks.action_settings ?? '',
    });
    setUrlErrors({});
    onSaveQuickLinks(liveLinks);
    onNotify?.('เชื่อมต่อทั้ง 6 ช่องเข้ากับเว็บ barnhembare.vercel.app และซิงค์ทุกเครื่องแล้วค่ะ');
  };

  const handleCopyLiveSiteUrl = async () => {
    const liveHome = `${LIVE_ONLINE_APP_URL}/`;
    try {
      await navigator.clipboard.writeText(liveHome);
      setCopiedKey('live_site');
      onNotify?.('คัดลอกลิงก์เว็บหลัก barnhembare.vercel.app เรียบร้อยแล้ว');
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === 'live_site' ? null : curr));
      }, 2200);
    } catch {
      onNotify?.('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกลิงก์เว็บหลักด้วยตนเอง');
    }
  };

  const handleSaveSingleLink = (key: BearEyeQuickLinkKey) => {
    const raw = draftUrls[key] ?? '';
    const trimmed = raw.trim();
    if (!trimmed) {
      const nextLinks: BearEyeQuickLinks = { ...(settings.bearEyeQuickLinks ?? {}) };
      delete nextLinks[key];
      onSaveQuickLinks(nextLinks);
      setUrlErrors((prev) => ({ ...prev, [key]: undefined }));
      onNotify?.('ล้างลิงก์เรียบร้อยแล้ว');
      return;
    }

    const cleaned = sanitizeQuickLinkUrl(trimmed);
    if (!cleaned) {
      setUrlErrors((prev) => ({
        ...prev,
        [key]: 'ลิงก์ไม่ถูกต้อง กรุณาใส่ URL ที่ขึ้นต้นด้วย https:// หรือ http://',
      }));
      return;
    }

    const nextLinks: BearEyeQuickLinks = {
      ...(settings.bearEyeQuickLinks ?? {}),
      [key]: cleaned,
    };
    setDraftUrls((prev) => ({ ...prev, [key]: cleaned }));
    setUrlErrors((prev) => ({ ...prev, [key]: undefined }));
    onSaveQuickLinks(nextLinks);
    onNotify?.('บันทึกลิงก์ลงระบบและซิงค์ทุกเครื่องเรียบร้อยแล้ว');
  };

  const handleClearSingleLink = (key: BearEyeQuickLinkKey) => {
    const nextLinks: BearEyeQuickLinks = { ...(settings.bearEyeQuickLinks ?? {}) };
    delete nextLinks[key];
    setDraftUrls((prev) => ({ ...prev, [key]: '' }));
    setUrlErrors((prev) => ({ ...prev, [key]: undefined }));
    onSaveQuickLinks(nextLinks);
    onNotify?.('ลบลิงก์ออกจากช่องเรียบร้อยแล้ว');
  };

  const handleFillBuiltinDeepLink = (key: BearEyeQuickLinkKey) => {
    const deepLink = buildInternalDeepLink(key);
    const nextLinks: BearEyeQuickLinks = {
      ...(settings.bearEyeQuickLinks ?? {}),
      [key]: deepLink,
    };
    setDraftUrls((prev) => ({ ...prev, [key]: deepLink }));
    setUrlErrors((prev) => ({ ...prev, [key]: undefined }));
    onSaveQuickLinks(nextLinks);
    onNotify?.('ใส่ลิงก์ตรงของเมนูนี้และบันทึกให้เรียบร้อยแล้ว');
  };

  const handleCopyUrl = async (key: BearEyeQuickLinkKey) => {
    const saved = settings.bearEyeQuickLinks?.[key];
    const targetUrl = saved || buildInternalDeepLink(key);
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedKey(key);
      onNotify?.('คัดลอกลิงก์เรียบร้อยแล้ว');
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2200);
    } catch {
      onNotify?.('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณากดคัดลอกจากช่องข้อความ');
    }
  };

  const savedCount = BEAR_EYE_QUICK_LINK_KEYS.filter((k) =>
    Boolean(settings.bearEyeQuickLinks?.[k])
  ).length;

  const kidsCards = cards.filter((c) => c.group === 'kids');
  const adultCards = cards.filter((c) => c.group === 'adults');

  const renderCard = (card: HubCardDefinition) => {
    const Icon = card.icon;
    const isKids = card.group === 'kids';
    const savedUrl = settings.bearEyeQuickLinks?.[card.key] ?? '';
    const draftUrl = draftUrls[card.key] ?? '';
    const hasUnsavedChange = draftUrl.trim() !== savedUrl;
    const errText = urlErrors[card.key];

    return (
      <article
        key={card.key}
        className={`rounded-2xl border p-3.5 @tablet:p-4 flex flex-col justify-between gap-3 shadow-2xs transition-colors ${
          isKids
            ? 'bg-[#FFF5F7] border-[#F6C8D5]'
            : 'bg-[#EEF7F2] border-[#B6DACA]'
        }`}
      >
        {/* Top Info + Live Data */}
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                  isKids
                    ? 'bg-white border-[#F4BDCB] text-[#B84B6B]'
                    : 'bg-white border-[#B6DACA] text-[#3F7862]'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="font-display font-bold text-sm @tablet:text-[15px] text-[#3B261C] leading-snug">
                  {card.orderNumber}. {card.title}
                </h4>
                <p className="text-[11px] text-[#6B5449] leading-snug line-clamp-1">
                  {card.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Prepared Live Summary Box */}
          <div
            className={`rounded-xl border px-3 py-2.5 space-y-0.5 ${
              isKids
                ? 'bg-white/90 border-[#F7D7E0]'
                : 'bg-white/90 border-[#C8E4D6]'
            }`}
          >
            <p
              className={`font-display font-bold text-xs ${
                isKids ? 'text-[#9F3656]' : 'text-[#2D614D]'
              }`}
            >
              {card.liveSummary}
            </p>
            <p className="text-[11px] text-[#6B5449] leading-relaxed">
              {card.liveDetail}
            </p>
          </div>

          {/* Primary Action Button */}
          <button
            type="button"
            onClick={() => onLaunchAction(card.key)}
            className={`w-full min-h-[44px] px-3.5 rounded-xl font-display font-bold text-xs @tablet:text-sm text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs ${
              isKids
                ? 'bg-[#C85A7C] hover:bg-[#AE4566]'
                : 'bg-[#48826C] hover:bg-[#386B58]'
            }`}
          >
            <span>{card.launchLabel}</span>
          </button>
        </div>

        {/* Editable Link Slot */}
        <div
          className={`pt-2.5 border-t space-y-2 ${
            isKids ? 'border-[#F4C6D3]' : 'border-[#BFE0CF]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`bear-eye-link-${card.key}`}
              className="text-[11px] font-display font-bold text-[#4A2511] inline-flex items-center gap-1"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0 text-[#7C4D33]" />
              <span>ช่องใส่ลิงก์</span>
            </label>
            <button
              type="button"
              onClick={() => handleFillBuiltinDeepLink(card.key)}
              className="text-[11px] font-display font-semibold text-[#5B4438] hover:text-[#2D1A10] underline underline-offset-2 cursor-pointer"
            >
              ใช้ลิงก์เว็บจริง
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              id={`bear-eye-link-${card.key}`}
              type="url"
              value={draftUrl}
              onChange={(e) => {
                setDraftUrls((prev) => ({ ...prev, [card.key]: e.target.value }));
                if (urlErrors[card.key]) {
                  setUrlErrors((prev) => ({ ...prev, [card.key]: undefined }));
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveSingleLink(card.key);
                }
              }}
              placeholder={card.placeholderUrl}
              className="flex-1 min-w-0 min-h-[40px] px-2.5 rounded-xl bg-white border border-[#DFD3C8] focus:border-[#9E7B66] focus:outline-none text-xs text-[#2D1A10] placeholder:text-[#A49488]"
            />
            <button
              type="button"
              onClick={() => handleSaveSingleLink(card.key)}
              title="บันทึกลิงก์"
              className={`min-h-[40px] px-3 rounded-xl font-display font-bold text-xs inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                hasUnsavedChange
                  ? 'bg-[#4A2511] hover:bg-[#34190B] text-white'
                  : 'bg-white hover:bg-[#FAF5F0] border border-[#DFD3C8] text-[#4A2511]'
              }`}
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              <span>บันทึก</span>
            </button>
          </div>

          {errText && (
            <p className="text-[11px] text-[#BE123C] font-medium leading-snug">
              {errText}
            </p>
          )}

          {/* Open / Copy / Clear controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            {savedUrl ? (
              <a
                href={savedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex-1 min-h-[40px] px-2.5 rounded-xl bg-white border font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors ${
                  isKids
                    ? 'border-[#F4BDCB] text-[#9F3656] hover:bg-[#FDF2F6]'
                    : 'border-[#B6DACA] text-[#2D614D] hover:bg-[#E7F4EC]'
                }`}
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">เปิดลิงก์ที่บันทึก</span>
              </a>
            ) : (
              <span className="flex-1 text-[11px] text-[#7A685D] px-1">
                ยังไม่ได้บันทึกลิงก์ภายนอก
              </span>
            )}

            <button
              type="button"
              onClick={() => void handleCopyUrl(card.key)}
              title="คัดลอกลิงก์"
              className="min-h-[40px] px-2.5 rounded-xl bg-white hover:bg-[#FAF5F0] border border-[#DFD3C8] text-[#4A2511] text-xs font-display font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              {copiedKey === card.key ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#059669]" />
                  <span>คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>คัดลอก</span>
                </>
              )}
            </button>

            {savedUrl && (
              <button
                type="button"
                onClick={() => handleClearSingleLink(card.key)}
                aria-label={`ล้างลิงก์ ${card.title}`}
                title="ล้างลิงก์"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white hover:bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3B261C]/45 backdrop-blur-xs flex items-end @tablet:items-center justify-center p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bear-eye-hub-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-5xl h-[93dvh] @tablet:h-auto @tablet:max-h-[92dvh] bg-[#FCFBF7] border-2 border-[#F4C6D3] rounded-t-3xl @tablet:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-4 @tablet:px-6 py-3.5 bg-gradient-to-r from-[#FFF5F7] via-[#FCFBF7] to-[#EEF7F2] border-b border-[#EFE3DA] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl bg-white border border-[#F4BDCB] flex items-center justify-center shrink-0 shadow-2xs"
              aria-hidden="true"
            >
              <Sparkles className="w-5 h-5 text-[#C85A7C]" />
            </div>
            <div className="min-w-0">
              <h2
                id="bear-eye-hub-title"
                className="font-display font-bold text-base @tablet:text-lg text-[#3B261C] truncate"
              >
                ศูนย์รวม 6 เมนูเตรียมพร้อม & ช่องใส่ลิงก์ (ดวงตาข้างขวา)
              </h2>
              <p className="text-xs text-[#6B5449] truncate">
                เตรียมข้อมูลล่าสุดพร้อมใช้ 6 รายการ · บันทึกลิงก์แล้ว {savedCount}/6 ช่อง (ซิงค์ข้ามเครื่องอัตโนมัติ)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPosterPreview((v) => !v)}
              className="min-h-[44px] px-3 rounded-xl bg-white hover:bg-[#FFF5F7] border border-[#E7D8CE] text-[#5B4438] text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span className="hidden @tablet:inline">
                {showPosterPreview ? 'ซ่อนภาพแผนผัง' : 'ดูภาพแผนผัง'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างศูนย์รวม 6 เมนู"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white hover:bg-[#FFF5F7] border border-[#E7D8CE] text-[#5B4438] hover:text-[#2D1A10] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 @tablet:p-6 space-y-5">
          {/* Live Online Website Connection Strip */}
          <div className="rounded-2xl bg-white border border-[#E7D8CE] p-3.5 flex flex-col @tablet:flex-row @tablet:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#EEF7F2] border border-[#B6DACA] text-[#356351] flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-xs @tablet:text-sm text-[#3B261C]">
                  เว็บออนไลน์หลักที่เชื่อมต่อ
                </p>
                <a
                  href={`${LIVE_ONLINE_APP_URL}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-[#356351] hover:underline truncate block"
                >
                  {LIVE_ONLINE_APP_URL}/
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`${LIVE_ONLINE_APP_URL}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#FAF5F0] border border-[#DFD3C8] text-[#3B261C] text-xs font-display font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>เปิดเว็บหลัก</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopyLiveSiteUrl()}
                className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-[#FAF5F0] border border-[#DFD3C8] text-[#3B261C] text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedKey === 'live_site' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#059669]" />
                    <span>คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>คัดลอกเว็บหลัก</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleConnectAllLiveLinks}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#48826C] hover:bg-[#386B58] text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" />
                <span>เชื่อม 6 ช่องเข้าเว็บนี้ทั้งหมด</span>
              </button>
            </div>
          </div>

          {/* Optional Collapsible Reference Poster */}
          {showPosterPreview && (
            <div className="bg-white border border-[#EFE3DA] rounded-2xl p-3 flex flex-col items-center gap-2">
              <img
                src={REFERENCE_IMAGE_URL}
                alt="ภาพแผนผัง 6 รายการสำหรับเด็กและสำหรับผู้ใหญ่"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
                className="w-full max-w-2xl rounded-xl object-contain"
              />
            </div>
          )}

          {/* Group 1: Kids (สำหรับเด็ก) */}
          <section className="space-y-3" aria-labelledby="hub-kids-heading">
            <div className="rounded-2xl bg-[#FDEBF0] border border-[#F4BDCB] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3
                id="hub-kids-heading"
                className="font-display font-bold text-sm @tablet:text-base text-[#8F3A55]"
              >
                สำหรับเด็ก (Kids)
              </h3>
              <p className="text-xs text-[#9F4D66]">
                เช็กอินตื่นเช้า · เบิกรายการซื้อของใช้ · อัปเดตข้อมูลสุขภาพประจำเดือน
              </p>
            </div>
            <div className="grid grid-cols-1 @tablet:grid-cols-3 gap-3.5">
              {kidsCards.map(renderCard)}
            </div>
          </section>

          {/* Group 2: Adults/Staff (สำหรับผู้ใหญ่) */}
          <section className="space-y-3" aria-labelledby="hub-adults-heading">
            <div className="rounded-2xl bg-[#E7F4EC] border border-[#B6DACA] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3
                id="hub-adults-heading"
                className="font-display font-bold text-sm @tablet:text-base text-[#356351]"
              >
                สำหรับผู้ใหญ่ (Adults/Staff)
              </h3>
              <p className="text-xs text-[#487B67]">
                เข้า-ออกงาน · แจ้งลางาน · ตั้งค่าปุ่มคำสั่งเด็ก
              </p>
            </div>
            <div className="grid grid-cols-1 @tablet:grid-cols-3 gap-3.5">
              {adultCards.map(renderCard)}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
