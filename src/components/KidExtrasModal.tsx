import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  History,
  ImagePlus,
  KeyRound,
  LayoutGrid,
  Receipt,
  Search,
  Shirt,
  ShoppingBag,
  Thermometer,
  Trash2,
  X,
} from 'lucide-react';
import { CREATOR_DEFAULT_PIN, TEAM_META } from '../data/initialData';
import {
  AppSettings,
  Caregiver,
  CheckInLog,
  KidExtraCategory,
  KidExtraRecord,
  Member,
  TeamId,
} from '../types/routine';
import {
  createLogPhotoThumbnail,
  createSheetPhotoDataUrl,
} from '../services/internetTimeAndLine';
import { EffectiveClock } from '../utils/scheduleEngine';
import { CameraCheckInView } from './CameraCheckInView';
import { PinPad } from './PinPad';

export interface KidExtraSubmissionPayload {
  category: KidExtraCategory;
  memberId: string;
  memberNickname: string;
  memberTeam: TeamId | 'house';
  title: string;
  details?: string;
  severity?: 'low' | 'medium' | 'high';
  temperatureC?: number;
  location?: string;
  amountBaht?: number;
  shirtSize?: string;
  pantsSize?: string;
  shoeSize?: string;
  weightKg?: number;
  heightCm?: number;
  healthNote?: string;
  photoDataUrl?: string; // Local thumbnail
  sheetPhotoDataUrl?: string; // Crisp 600px JPEG for Google Drive/Sheet
}

interface KidExtrasModalProps {
  members: Member[];
  caregivers: Caregiver[];
  logs?: CheckInLog[];
  records: KidExtraRecord[];
  settings: AppSettings;
  clock: EffectiveClock;
  internetTimeOffsetMs: number;
  internetTimeSynced: boolean;
  onSubmitRecord: (payload: KidExtraSubmissionPayload) => Promise<void> | void;
  onUpdateRecordStatus: (
    recordId: string,
    status: 'pending' | 'resolved',
    handledBy: string,
    handledNote?: string
  ) => void;
  onDeleteRecord: (recordId: string) => void;
  onOpenChangePin: () => void;
  onClose: () => void;
  initialCategory?: KidExtraCategory | null;
  initialTab?: 'menu' | 'history' | 'checkin_history';
}

interface CategoryConfig {
  id: KidExtraCategory;
  number: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  emoji: string;
  icon: React.FC<{ className?: string }>;
  cardBg: string;
  cardBorder: string;
  badgeBg: string;
  badgeText: string;
  accentBg: string;
  supportsPhoto: boolean;
  allowsHouseMember: boolean;
  pendingLabel: string;
  resolvedLabel: string;
}

export const KID_EXTRA_CATEGORIES: CategoryConfig[] = [
  {
    id: 'illness',
    number: '1',
    label: 'แจ้งเจ็บป่วย',
    shortLabel: 'เจ็บป่วย',
    subtitle: 'แจ้งอาการไม่สบาย มีไข้ แผล หรือขอรับยา',
    emoji: '🤒',
    icon: Thermometer,
    cardBg: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]',
    cardBorder: 'border-[#FDA4AF]',
    badgeBg: 'bg-[#FFE4E6]',
    badgeText: 'text-[#BE123C]',
    accentBg: 'bg-[#E11D48] hover:bg-[#BE123C]',
    supportsPhoto: true,
    allowsHouseMember: false,
    pendingLabel: 'รอพี่เลี้ยงดูแล',
    resolvedLabel: 'ดูแลแล้ว',
  },
  {
    id: 'lost_item',
    number: '2',
    label: 'แจ้งของหาย',
    shortLabel: 'ของหาย',
    subtitle: 'แจ้งสิ่งของหายและสถานที่ล่าสุดที่จำได้',
    emoji: '🔍',
    icon: Search,
    cardBg: 'bg-[#FFFBEB] hover:bg-[#FEF3C7]',
    cardBorder: 'border-[#FCD34D]',
    badgeBg: 'bg-[#FEF3C7]',
    badgeText: 'text-[#B45309]',
    accentBg: 'bg-[#D97706] hover:bg-[#B45309]',
    supportsPhoto: true,
    allowsHouseMember: false,
    pendingLabel: 'กำลังตามหา',
    resolvedLabel: 'เจอของแล้ว',
  },
  {
    id: 'purchase_request',
    number: '3',
    label: 'เบิกซื้อของ / ใบเสร็จ',
    shortLabel: 'เบิกซื้อของ',
    subtitle: 'แจ้งรายการเบิกซื้อของพร้อมจำนวนเงินและใบเสร็จ',
    emoji: '🛒',
    icon: ShoppingBag,
    cardBg: 'bg-[#FDF2F8] hover:bg-[#FCE7F3]',
    cardBorder: 'border-[#F9A8D4]',
    badgeBg: 'bg-[#FCE7F3]',
    badgeText: 'text-[#9D174D]',
    accentBg: 'bg-[#DB2777] hover:bg-[#BE185D]',
    supportsPhoto: true,
    allowsHouseMember: true,
    pendingLabel: 'รอเบิกจ่าย',
    resolvedLabel: 'เบิกจ่ายแล้ว',
  },
  {
    id: 'receipt',
    number: '4',
    label: 'ใบเสร็จต่างๆ',
    shortLabel: 'ใบเสร็จต่างๆ',
    subtitle: 'ถ่ายรูปหรือแนบใบเสร็จค่าใช้จ่ายต่างๆ ส่งเข้าบันทึก',
    emoji: '🧾',
    icon: Receipt,
    cardBg: 'bg-[#EFF6FF] hover:bg-[#DBEAFE]',
    cardBorder: 'border-[#93C5FD]',
    badgeBg: 'bg-[#DBEAFE]',
    badgeText: 'text-[#1D4ED8]',
    accentBg: 'bg-[#2563EB] hover:bg-[#1D4ED8]',
    supportsPhoto: true,
    allowsHouseMember: true,
    pendingLabel: 'รอตรวจสอบ',
    resolvedLabel: 'บันทึกแล้ว',
  },
  {
    id: 'clothing_size',
    number: '5',
    label: 'อัพเดทไซส์เสื้อผ้ารองเท้า',
    shortLabel: 'ไซส์เสื้อผ้า',
    subtitle: 'บันทึกขนาดเสื้อ กางเกง/กระโปรง และเบอร์รองเท้าล่าสุด',
    emoji: '👟',
    icon: Shirt,
    cardBg: 'bg-[#F5F3FF] hover:bg-[#EDE9FE]',
    cardBorder: 'border-[#C4B5FD]',
    badgeBg: 'bg-[#EDE9FE]',
    badgeText: 'text-[#6D28D9]',
    accentBg: 'bg-[#7C3AED] hover:bg-[#6D28D9]',
    supportsPhoto: false,
    allowsHouseMember: false,
    pendingLabel: 'รออัปเดต',
    resolvedLabel: 'อัปเดตล่าสุด',
  },
  {
    id: 'health_metrics',
    number: '6',
    label: 'อัพเดทสุขภาพ น้ำหนัก–ส่วนสูง',
    shortLabel: 'น้ำหนัก–ส่วนสูง',
    subtitle: 'บันทึกน้ำหนัก ส่วนสูง และข้อมูลสุขภาพล่าสุดของน้อง',
    emoji: '📏',
    icon: Activity,
    cardBg: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]',
    cardBorder: 'border-[#6EE7B7]',
    badgeBg: 'bg-[#D1FAE5]',
    badgeText: 'text-[#047857]',
    accentBg: 'bg-[#059669] hover:bg-[#047857]',
    supportsPhoto: false,
    allowsHouseMember: false,
    pendingLabel: 'รออัปเดต',
    resolvedLabel: 'อัปเดตล่าสุด',
  },
];

const CATEGORY_MAP: Record<KidExtraCategory, CategoryConfig> = KID_EXTRA_CATEGORIES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<KidExtraCategory, CategoryConfig>
);

const ILLNESS_QUICK_CHIPS = [
  'มีไข้',
  'ไอ / เจ็บคอ',
  'น้ำมูก / คัดจมูก',
  'ปวดหัว',
  'ปวดท้อง',
  'ผื่น / คัน',
  'หกล้ม / มีแผล',
  'ท้องเสีย',
];

const LOST_ITEM_QUICK_CHIPS = [
  'รองเท้า',
  'ชุดนักเรียน',
  'มือถือ',
  'กระเป๋า / เงิน',
  'กล่องดินสอ',
  'เสื้อกันหนาว',
];

const RECEIPT_QUICK_CHIPS = [
  'ค่าอุปกรณ์การเรียน',
  'ค่ากิจกรรมโรงเรียน',
  'ค่ายา / หาหมอ',
  'ค่าของใช้ส่วนตัว',
  'ค่าของใช้ส่วนกลางบ้าน',
];

function formatThaiShortDateKey(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateKey;
  const [y, m, d] = parts;
  const thaiMonths = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  return `${d} ${thaiMonths[(m - 1) % 12]} ${y + 543}`;
}

export const KidExtrasModal: React.FC<KidExtrasModalProps> = ({
  members,
  caregivers,
  logs = [],
  records,
  settings,
  clock,
  internetTimeOffsetMs,
  internetTimeSynced,
  onSubmitRecord,
  onUpdateRecordStatus,
  onDeleteRecord,
  onOpenChangePin,
  onClose,
  initialCategory = null,
  initialTab = 'menu',
}) => {
  const [activeTab, setActiveTab] = useState<'menu' | 'history' | 'checkin_history'>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<KidExtraCategory | null>(initialCategory);
  const [historyFilter, setHistoryFilter] = useState<KidExtraCategory | 'all'>('all');
  const [checkInDateFilter, setCheckInDateFilter] = useState<string>('all');
  const [checkInMemberFilter, setCheckInMemberFilter] = useState<string>('all');
  const [checkInActionFilter, setCheckInActionFilter] = useState<string>('all');

  // Shared Form State
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high'>('medium');
  const [temperatureInput, setTemperatureInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [shirtSize, setShirtSize] = useState('');
  const [pantsSize, setPantsSize] = useState('');
  const [shoeSize, setShoeSize] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [heightInput, setHeightInput] = useState('');
  const [healthNote, setHealthNote] = useState('');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [rawPhotoDataUrl, setRawPhotoDataUrl] = useState<string | null>(null);
  const [showCameraView, setShowCameraView] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Lightbox & Staff PIN Gate for resolving/deleting records
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [pendingStaffAction, setPendingStaffAction] = useState<{
    type: 'resolve' | 'reopen' | 'delete';
    record: KidExtraRecord;
  } | null>(null);
  const [staffPin, setStaffPin] = useState('');
  const [staffPinError, setStaffPinError] = useState('');
  const [staffPinShakeKey, setStaffPinShakeKey] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const pendingCount = useMemo(
    () => records.filter((r) => r.status === 'pending').length,
    [records]
  );

  const todayCheckInCount = useMemo(
    () => logs.filter((l) => l.dateKey === clock.dateKey).length,
    [logs, clock.dateKey]
  );

  const availableCheckInDates = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (l.dateKey) set.add(l.dateKey);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [logs]);

  const availableCheckInActions = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (l.actionLabel) set.add(l.actionLabel);
    }
    return Array.from(set);
  }, [logs]);

  const filteredCheckInLogs = useMemo(() => {
    return logs.filter((l) => {
      if (checkInDateFilter === 'today' && l.dateKey !== clock.dateKey) return false;
      if (
        checkInDateFilter !== 'all' &&
        checkInDateFilter !== 'today' &&
        l.dateKey !== checkInDateFilter
      ) {
        return false;
      }
      if (checkInMemberFilter !== 'all' && l.memberId !== checkInMemberFilter) return false;
      if (checkInActionFilter !== 'all' && l.actionLabel !== checkInActionFilter) return false;
      return true;
    });
  }, [logs, checkInDateFilter, checkInMemberFilter, checkInActionFilter, clock.dateKey]);

  // Latest clothing size & health metrics per member
  const latestSizeByMember = useMemo(() => {
    const map = new Map<string, KidExtraRecord>();
    for (const r of records) {
      if (r.category === 'clothing_size' && !map.has(r.memberId)) {
        map.set(r.memberId, r);
      }
    }
    return map;
  }, [records]);

  const latestHealthByMember = useMemo(() => {
    const map = new Map<string, KidExtraRecord>();
    for (const r of records) {
      if (r.category === 'health_metrics' && !map.has(r.memberId)) {
        map.set(r.memberId, r);
      }
    }
    return map;
  }, [records]);

  const groupedMembers = useMemo(() => {
    const groups: { team: TeamId; list: Member[] }[] = [
      { team: 'elder', list: [] },
      { team: 'senior', list: [] },
      { team: 'junior', list: [] },
    ];
    for (const m of members) {
      const bucket = groups.find((g) => g.team === m.team);
      if (bucket) bucket.list.push(m);
    }
    return groups.filter((g) => g.list.length > 0);
  }, [members]);

  const resetFormFields = () => {
    setSelectedMemberId('');
    setTitle('');
    setDetails('');
    setSelectedSymptoms([]);
    setSeverity('medium');
    setTemperatureInput('');
    setLocationInput('');
    setAmountInput('');
    setShirtSize('');
    setPantsSize('');
    setShoeSize('');
    setWeightInput('');
    setHeightInput('');
    setHealthNote('');
    setPhotoPreviewUrl(null);
    setRawPhotoDataUrl(null);
    setShowCameraView(false);
    setFormError('');
  };

  const handleOpenCategory = (cat: KidExtraCategory) => {
    resetFormFields();
    setSelectedCategory(cat);
    setActiveTab('menu');
  };

  const handleSelectMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    setFormError('');
    if (selectedCategory === 'clothing_size') {
      const prev = latestSizeByMember.get(memberId);
      if (prev) {
        setShirtSize(prev.shirtSize || '');
        setPantsSize(prev.pantsSize || '');
        setShoeSize(prev.shoeSize || '');
      }
    } else if (selectedCategory === 'health_metrics') {
      const prev = latestHealthByMember.get(memberId);
      if (prev) {
        setWeightInput(typeof prev.weightKg === 'number' ? String(prev.weightKg) : '');
        setHeightInput(typeof prev.heightCm === 'number' ? String(prev.heightCm) : '');
        setHealthNote(prev.healthNote || '');
      }
    }
  };

  const handleToggleSymptom = (symptom: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]
    );
    setFormError('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:image/')) return;
      const thumb = await createLogPhotoThumbnail(result);
      setRawPhotoDataUrl(result);
      setPhotoPreviewUrl(thumb);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCameraCaptured = async (dataUrl: string) => {
    const thumb = await createLogPhotoThumbnail(dataUrl);
    setRawPhotoDataUrl(dataUrl);
    setPhotoPreviewUrl(thumb);
    setShowCameraView(false);
  };

  const selectedMemberObj = useMemo(
    () => members.find((m) => m.id === selectedMemberId) ?? null,
    [members, selectedMemberId]
  );

  const computedBmi = useMemo(() => {
    const w = parseFloat(weightInput);
    const h = parseFloat(heightInput);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 40) return null;
    const hm = h / 100;
    return Math.round((w / (hm * hm)) * 10) / 10;
  }, [weightInput, heightInput]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory || isSubmitting) return;
    const cfg = CATEGORY_MAP[selectedCategory];

    if (!selectedMemberId) {
      setFormError('กรุณาเลือกชื่อน้องก่อนนะคะ');
      return;
    }

    const isHouse = selectedMemberId === 'house';
    const memberNickname = isHouse ? 'ส่วนกลางบ้าน' : selectedMemberObj?.nickname || 'น้อง';
    const memberTeam: TeamId | 'house' = isHouse ? 'house' : selectedMemberObj?.team || 'junior';

    let finalTitle = title.trim();
    let finalDetails = details.trim() || undefined;
    let parsedTemp: number | undefined;
    let parsedAmount: number | undefined;
    let parsedWeight: number | undefined;
    let parsedHeight: number | undefined;

    if (selectedCategory === 'illness') {
      const symptomText = selectedSymptoms.join(', ');
      if (!symptomText && !finalTitle) {
        setFormError('กรุณาเลือกหรือพิมพ์อาการเจ็บป่วยก่อนนะคะ');
        return;
      }
      finalTitle = finalTitle ? (symptomText ? `${symptomText} (${finalTitle})` : finalTitle) : symptomText;
      if (temperatureInput.trim()) {
        const t = parseFloat(temperatureInput.trim());
        if (!Number.isFinite(t) || t < 30 || t > 45) {
          setFormError('อุณหภูมิร่างกายควรอยู่ระหว่าง 30–45 °C ค่ะ');
          return;
        }
        parsedTemp = Math.round(t * 10) / 10;
      }
    } else if (selectedCategory === 'lost_item') {
      if (!finalTitle) {
        setFormError('กรุณาระบุชื่อสิ่งของที่หายค่ะ');
        return;
      }
    } else if (selectedCategory === 'purchase_request' || selectedCategory === 'receipt') {
      if (!finalTitle) {
        setFormError(
          selectedCategory === 'purchase_request'
            ? 'กรุณาระบุรายการที่จะเบิกซื้อค่ะ'
            : 'กรุณาระบุชื่อรายการใบเสร็จค่ะ'
        );
        return;
      }
      if (amountInput.trim()) {
        const amt = parseFloat(amountInput.trim());
        if (!Number.isFinite(amt) || amt < 0 || amt > 1000000) {
          setFormError('กรุณากรอกจำนวนเงินเป็นตัวเลขที่ถูกต้องค่ะ');
          return;
        }
        parsedAmount = Math.round(amt * 100) / 100;
      }
    } else if (selectedCategory === 'clothing_size') {
      const s = shirtSize.trim();
      const p = pantsSize.trim();
      const sh = shoeSize.trim();
      if (!s && !p && !sh) {
        setFormError('กรุณากรอกไซส์เสื้อ กางเกง/กระโปรง หรือรองเท้าอย่างน้อย 1 ช่องค่ะ');
        return;
      }
      const parts: string[] = [];
      if (s) parts.push(`เสื้อ ${s}`);
      if (p) parts.push(`กางเกง ${p}`);
      if (sh) parts.push(`รองเท้า ${sh}`);
      finalTitle = parts.join(' · ');
    } else if (selectedCategory === 'health_metrics') {
      const wStr = weightInput.trim();
      const hStr = heightInput.trim();
      if (!wStr && !hStr && !healthNote.trim()) {
        setFormError('กรุณากรอกน้ำหนัก ส่วนสูง หรือข้อมูลสุขภาพอย่างน้อย 1 ช่องค่ะ');
        return;
      }
      if (wStr) {
        const w = parseFloat(wStr);
        if (!Number.isFinite(w) || w <= 0 || w > 250) {
          setFormError('กรุณากรอกน้ำหนักที่ถูกต้อง (กก.) ค่ะ');
          return;
        }
        parsedWeight = Math.round(w * 10) / 10;
      }
      if (hStr) {
        const h = parseFloat(hStr);
        if (!Number.isFinite(h) || h <= 0 || h > 250) {
          setFormError('กรุณากรอกส่วนสูงที่ถูกต้อง (ซม.) ค่ะ');
          return;
        }
        parsedHeight = Math.round(h * 10) / 10;
      }
      const parts: string[] = [];
      if (parsedWeight !== undefined) parts.push(`หนัก ${parsedWeight} กก.`);
      if (parsedHeight !== undefined) parts.push(`สูง ${parsedHeight} ซม.`);
      finalTitle = parts.length > 0 ? parts.join(' · ') : 'อัปเดตบันทึกสุขภาพ';
    }

    setIsSubmitting(true);
    try {
      let sheetPhotoDataUrl: string | undefined;
      if (cfg.supportsPhoto && rawPhotoDataUrl) {
        sheetPhotoDataUrl = await createSheetPhotoDataUrl(rawPhotoDataUrl, 600);
      }

      await onSubmitRecord({
        category: selectedCategory,
        memberId: selectedMemberId,
        memberNickname,
        memberTeam,
        title: finalTitle.slice(0, 120),
        details: finalDetails ? finalDetails.slice(0, 300) : undefined,
        severity: selectedCategory === 'illness' ? severity : undefined,
        temperatureC: parsedTemp,
        location: selectedCategory === 'lost_item' && locationInput.trim() ? locationInput.trim().slice(0, 120) : undefined,
        amountBaht: parsedAmount,
        shirtSize: selectedCategory === 'clothing_size' && shirtSize.trim() ? shirtSize.trim().slice(0, 30) : undefined,
        pantsSize: selectedCategory === 'clothing_size' && pantsSize.trim() ? pantsSize.trim().slice(0, 30) : undefined,
        shoeSize: selectedCategory === 'clothing_size' && shoeSize.trim() ? shoeSize.trim().slice(0, 30) : undefined,
        weightKg: parsedWeight,
        heightCm: parsedHeight,
        healthNote: selectedCategory === 'health_metrics' && healthNote.trim() ? healthNote.trim().slice(0, 300) : undefined,
        photoDataUrl: photoPreviewUrl || undefined,
        sheetPhotoDataUrl,
      });

      resetFormFields();
      setHistoryFilter(selectedCategory);
      setSelectedCategory(null);
      setActiveTab('history');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStaffPinComplete = (pin: string) => {
    if (!pendingStaffAction) return;
    let actorName = '';
    if (pin === CREATOR_DEFAULT_PIN) {
      actorName = 'ผู้สร้าง';
    } else if (pin === settings.adminPin) {
      actorName = 'แอดมิน';
    } else {
      const matchedCg = caregivers.find((c) => c.pin === pin);
      if (matchedCg) {
        actorName = matchedCg.nickname;
      }
    }

    if (!actorName) {
      setStaffPinError('รหัส PIN พี่เลี้ยงหรือแอดมินไม่ถูกต้อง ลองใหม่อีกครั้งนะคะ');
      setStaffPinShakeKey((k) => k + 1);
      setStaffPin('');
      return;
    }

    if (pendingStaffAction.type === 'delete') {
      onDeleteRecord(pendingStaffAction.record.id);
    } else if (pendingStaffAction.type === 'resolve') {
      onUpdateRecordStatus(pendingStaffAction.record.id, 'resolved', actorName);
    } else if (pendingStaffAction.type === 'reopen') {
      onUpdateRecordStatus(pendingStaffAction.record.id, 'pending', actorName);
    }

    setPendingStaffAction(null);
    setStaffPin('');
    setStaffPinError('');
  };

  const filteredRecords = useMemo(() => {
    if (historyFilter === 'all') return records;
    return records.filter((r) => r.category === historyFilter);
  }, [records, historyFilter]);

  const activeCategoryCfg = selectedCategory ? CATEGORY_MAP[selectedCategory] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end @tablet:items-center justify-center bg-[#4A2511]/45 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kid-extras-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full @tablet:max-w-3xl bg-white border-2 border-[#FDA4AF] rounded-t-3xl @tablet:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 @tablet:px-6 py-3.5 @tablet:py-4 bg-[#FFF1F2] border-b border-[#FECDD3]">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedCategory && !showCameraView && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(null);
                  setFormError('');
                }}
                aria-label="กลับหน้าเลือกหมวดหมู่"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white border border-[#FECDD3] hover:bg-[#FFE4E6] text-[#9F1239] flex items-center justify-center cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="kid-extras-modal-title"
                className="font-display font-bold text-base @tablet:text-xl text-[#4A2511] flex items-center gap-2 truncate"
              >
                <LayoutGrid className="w-5 h-5 text-[#DB2777] shrink-0" />
                <span>
                  {activeCategoryCfg
                    ? `${activeCategoryCfg.emoji} ${activeCategoryCfg.label}`
                    : 'เพิ่มเติมอื่นๆ สำหรับเด็ก'}
                </span>
              </h2>
              <p className="text-xs text-[#7C4D33] truncate mt-0.5">
                {activeCategoryCfg
                  ? activeCategoryCfg.subtitle
                  : 'แจ้งเจ็บป่วย · ของหาย · เบิกซื้อของ · ใบเสร็จ · ไซส์เสื้อผ้า · น้ำหนัก–ส่วนสูง · เปลี่ยน PIN · ประวัติบันทึกรายการ'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเพิ่มเติมอื่นๆ"
            className="min-h-[40px] min-w-[40px] rounded-2xl hover:bg-[#FFE4E6] text-[#7C4D33] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Switcher Tabs (hidden when camera is active) */}
        {!showCameraView && (
          <div className="flex flex-wrap items-center gap-2 px-4 @tablet:px-6 py-2.5 bg-[#FFFDF7] border-b border-[#FCE7F3]">
            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className={`flex-1 min-w-[140px] min-h-[40px] px-3 py-1.5 rounded-2xl font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'menu'
                  ? 'bg-[#DB2777] text-white shadow-xs'
                  : 'bg-[#FDF2F8] text-[#9D174D] hover:bg-[#FCE7F3]'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>เลือกหัวข้อแจ้ง / อัพเดท</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setActiveTab('checkin_history');
              }}
              className={`flex-1 min-w-[140px] min-h-[40px] px-3 py-1.5 rounded-2xl font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'checkin_history'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
              }`}
            >
              <History className="w-4 h-4 shrink-0" />
              <span>ประวัติบันทึกรายการ ({logs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setActiveTab('history');
              }}
              className={`flex-1 min-w-[140px] min-h-[40px] px-3 py-1.5 rounded-2xl font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-[#DB2777] text-white shadow-xs'
                  : 'bg-[#FDF2F8] text-[#9D174D] hover:bg-[#FCE7F3]'
              }`}
            >
              <ClipboardList className="w-4 h-4 shrink-0" />
              <span>รายการที่บันทึก ({records.length})</span>
              {pendingCount > 0 && (
                <span
                  className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center tabular-nums ${
                    activeTab === 'history'
                      ? 'bg-white text-[#DB2777]'
                      : 'bg-[#DB2777] text-white'
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 @tablet:p-6 space-y-5">
          {/* CAMERA SUB-VIEW (Rear camera default via CameraCheckInView) */}
          {showCameraView && activeCategoryCfg ? (
            <CameraCheckInView
              member={
                selectedMemberObj ?? {
                  id: 'house',
                  nickname: 'ส่วนกลางบ้าน',
                  fullName: 'บ้านน้องหมี',
                  gender: 'หญิง',
                  team: 'elder',
                  pin: '0000',
                  phoneStatus: 'stored',
                  noFreeDayPenalty: false,
                }
              }
              action={{
                id: `kid_extra_${activeCategoryCfg.id}`,
                label: `${activeCategoryCfg.emoji} ${activeCategoryCfg.label}`,
                shortLabel: activeCategoryCfg.shortLabel,
                emoji: activeCategoryCfg.emoji,
                description: activeCategoryCfg.subtitle,
                timeWindowLabel: `${clock.timeString} น.`,
                category: 'special',
              }}
              watermarkText={settings.cameraWatermarkText}
              frameStyle={settings.cameraFrameStyle}
              internetTimeOffsetMs={internetTimeOffsetMs}
              internetTimeSynced={internetTimeSynced}
              lineNotifyEnabled={false}
              customAvatarEmoji={activeCategoryCfg.emoji}
              confirmButtonLabel="ใช้ภาพนี้แนบรายการ"
              switchToPinLabel="กลับหน้ากรอกข้อมูล"
              photoTimePrefix="📸 บันทึก:"
              defaultFacingMode="environment"
              onConfirmPhoto={(dataUrl) => {
                void handleCameraCaptured(dataUrl);
              }}
              onSwitchToPin={() => setShowCameraView(false)}
            />
          ) : activeTab === 'menu' && !selectedCategory ? (
            /* 6-CATEGORY MENU GRID */
            <div className="space-y-4">
              <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
                {KID_EXTRA_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const catPending = records.filter(
                    (r) => r.category === cat.id && r.status === 'pending'
                  ).length;
                  const catTotal = records.filter((r) => r.category === cat.id).length;

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleOpenCategory(cat.id)}
                      className={`text-left rounded-2xl border-2 p-4 transition-all cursor-pointer active:scale-[0.99] flex items-start gap-3.5 ${cat.cardBg} ${cat.cardBorder}`}
                    >
                      <div className="w-12 h-12 rounded-2xl bg-white/90 border border-white shadow-xs flex items-center justify-center text-2xl shrink-0">
                        {cat.emoji}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] leading-snug">
                            {cat.number}. {cat.label}
                          </span>
                          <Icon className={`w-4 h-4 shrink-0 ${cat.badgeText}`} />
                        </div>
                        <p className="text-xs text-[#6B442A] mt-1 leading-relaxed">
                          {cat.subtitle}
                        </p>
                        <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold">
                          {catPending > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#DB2777] text-white tabular-nums">
                              รอ {catPending} รายการ
                            </span>
                          )}
                          {catTotal > 0 && (
                            <span className={`px-2 py-0.5 rounded-full ${cat.badgeBg} ${cat.badgeText} tabular-nums`}>
                              บันทึกแล้ว {catTotal}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* 7. Kid Change PIN (moved from Bear's right ear) */}
                <button
                  type="button"
                  onClick={onOpenChangePin}
                  className="text-left rounded-2xl border-2 p-4 transition-all cursor-pointer active:scale-[0.99] flex items-start gap-3.5 bg-[#FFF7ED] hover:bg-[#FFEDD5] border-[#FDBA74]"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white/90 border border-white shadow-xs flex items-center justify-center text-2xl shrink-0">
                    🔐
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] leading-snug">
                        7. เปลี่ยนรหัส PIN เด็ก
                      </span>
                      <KeyRound className="w-4 h-4 shrink-0 text-[#C2410C]" />
                    </div>
                    <p className="text-xs text-[#6B442A] mt-1 leading-relaxed">
                      เลือกชื่อตัวเอง ยืนยันรหัสเดิม และตั้งรหัส PIN 4 หลักใหม่ด้วยตนเอง
                    </p>
                  </div>
                </button>

                {/* 8. Routine Check-In History Log */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory(null);
                    setActiveTab('checkin_history');
                  }}
                  className="text-left rounded-2xl border-2 p-4 transition-all cursor-pointer active:scale-[0.99] flex items-start gap-3.5 bg-[#ECFDF5] hover:bg-[#D1FAE5] border-[#6EE7B7]"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white/90 border border-white shadow-xs flex items-center justify-center text-2xl shrink-0">
                    📜
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm @tablet:text-base text-[#4A2511] leading-snug">
                        8. ประวัติบันทึกรายการ
                      </span>
                      <History className="w-4 h-4 shrink-0 text-[#047857]" />
                    </div>
                    <p className="text-xs text-[#6B442A] mt-1 leading-relaxed">
                      ดูประวัติการเช็คอินประจำวันของเด็กๆ ทั้งหมด แยกตามวันที่ กิจกรรม และรายชื่อ
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold">
                      <span className="px-2 py-0.5 rounded-full bg-[#D1FAE5] text-[#047857] tabular-nums">
                        วันนี้ {todayCheckInCount} รายการ
                      </span>
                      {logs.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-white text-[#4A2511] border border-[#A7F3D0] tabular-nums">
                          ทั้งหมด {logs.length}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </div>
            </div>
          ) : activeTab === 'menu' && selectedCategory && activeCategoryCfg ? (
            /* CATEGORY SUBMISSION FORM */
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Step 1: Pick Child */}
              <div className="space-y-2.5">
                <label className="block font-display font-bold text-sm text-[#4A2511]">
                  1. เลือกชื่อน้อง {activeCategoryCfg.allowsHouseMember ? '(หรือส่วนกลางบ้าน)' : ''}
                </label>

                <div className="space-y-2.5 rounded-2xl bg-[#FFFDF7] border border-[#FCE7F3] p-3">
                  {activeCategoryCfg.allowsHouseMember && (
                    <div className="pb-2 border-b border-[#FCE7F3]">
                      <button
                        type="button"
                        onClick={() => handleSelectMember('house')}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-display font-bold border transition-colors cursor-pointer ${
                          selectedMemberId === 'house'
                            ? 'bg-[#4A2511] text-white border-[#4A2511]'
                            : 'bg-white text-[#5C321A] border-[#FDE68A] hover:bg-[#FEF3C7]'
                        }`}
                      >
                        🏠 ส่วนกลางบ้านน้องหมี
                      </button>
                    </div>
                  )}

                  {groupedMembers.map(({ team, list }) => (
                    <div key={team} className="space-y-1.5">
                      <div className="text-[11px] font-display font-bold text-[#7C4D33]">
                        {TEAM_META[team].name}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {list.map((m) => {
                          const isSelected = selectedMemberId === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => handleSelectMember(m.id)}
                              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-display font-semibold border transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-[#DB2777] text-white border-[#DB2777] shadow-xs'
                                  : 'bg-white text-[#4A2511] border-[#FBCFE8] hover:bg-[#FDF2F8]'
                              }`}
                            >
                              {m.nickname}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 2: Category-specific fields */}
              {selectedCategory === 'illness' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="block font-display font-bold text-sm text-[#4A2511]">
                      2. อาการที่เป็น (เลือกได้หลายข้อ)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {ILLNESS_QUICK_CHIPS.map((chip) => {
                        const active = selectedSymptoms.includes(chip);
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => handleToggleSymptom(chip)}
                            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-display font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#E11D48] text-white border-[#E11D48]'
                                : 'bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3] hover:bg-[#FFE4E6]'
                            }`}
                          >
                            {active ? '✓ ' : ''}
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        อาการเพิ่มเติม / ระบุเอง
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        maxLength={100}
                        placeholder="เช่น ตัวร้อนตั้งแต่เช้า, เจ็บขาขวา..."
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FBCFE8] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#DB2777]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        อุณหภูมิร่างกาย (°C) — ถ้าวัดแล้ว
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="30"
                        max="45"
                        value={temperatureInput}
                        onChange={(e) => setTemperatureInput(e.target.value)}
                        placeholder="เช่น 38.2"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FBCFE8] bg-white text-sm text-[#4A2511] tabular-nums focus:outline-none focus:border-[#DB2777]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-display font-bold text-[#4A2511]">
                      ระดับอาการ
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'low', label: 'เล็กน้อย', cls: 'bg-[#FEFCE8] text-[#854D0E] border-[#FDE047]' },
                          { id: 'medium', label: 'ปานกลาง', cls: 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]' },
                          { id: 'high', label: 'เร่งด่วน', cls: 'bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF]' },
                        ] as const
                      ).map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setSeverity(lvl.id)}
                          className={`min-h-[40px] rounded-xl border text-xs font-display font-bold cursor-pointer transition-all ${
                            severity === lvl.id
                              ? 'bg-[#4A2511] text-white border-[#4A2511]'
                              : lvl.cls
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-display font-bold text-[#4A2511]">
                      รายละเอียดเพิ่มเติม (ยาที่กินแล้ว / เวลาเริ่มมีอาการ)
                    </label>
                    <textarea
                      rows={2}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      maxLength={300}
                      placeholder="เช่น กินยาพาราแล้วตอน 07:00 น. หรือ ขอนอนพัก"
                      className="w-full px-3.5 py-2 rounded-xl border border-[#FBCFE8] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#DB2777]"
                    />
                  </div>
                </div>
              )}

              {selectedCategory === 'lost_item' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="block font-display font-bold text-sm text-[#4A2511]">
                      2. ของที่หายคืออะไร?
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {LOST_ITEM_QUICK_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            setTitle(chip);
                            setFormError('');
                          }}
                          className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-display font-semibold border cursor-pointer ${
                            title === chip
                              ? 'bg-[#D97706] text-white border-[#D97706]'
                              : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] hover:bg-[#FEF3C7]'
                          }`}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={120}
                      placeholder="ระบุชื่อสิ่งของ เช่น รองเท้าผ้าใบสีขาว เบอร์ 38"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FCD34D] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#D97706]"
                    />
                  </div>

                  <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        สถานที่ล่าสุดที่จำได้
                      </label>
                      <input
                        type="text"
                        value={locationInput}
                        onChange={(e) => setLocationInput(e.target.value)}
                        maxLength={120}
                        placeholder="เช่น หน้าห้องน้ำ, โรงเรียน, จุดตากผ้า"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FDE68A] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#D97706]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        ลักษณะ / หมายเหตุเพิ่มเติม
                      </label>
                      <input
                        type="text"
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        maxLength={300}
                        placeholder="เช่น มีชื่อเขียนไว้ด้านใน, สีฟ้า"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FDE68A] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#D97706]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {(selectedCategory === 'purchase_request' || selectedCategory === 'receipt') && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="block font-display font-bold text-sm text-[#4A2511]">
                      2.{' '}
                      {selectedCategory === 'purchase_request'
                        ? 'รายการเบิกซื้อของ'
                        : 'หัวข้อใบเสร็จ'}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {RECEIPT_QUICK_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            setTitle(chip);
                            setFormError('');
                          }}
                          className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-display font-semibold border cursor-pointer ${
                            title === chip
                              ? 'bg-[#DB2777] text-white border-[#DB2777]'
                              : 'bg-[#FDF2F8] text-[#9D174D] border-[#FBCFE8] hover:bg-[#FCE7F3]'
                          }`}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={120}
                      placeholder={
                        selectedCategory === 'purchase_request'
                          ? 'เช่น สมุดรายงาน 2 เล่ม + ปากกา, แปรงสีฟัน'
                          : 'เช่น ใบเสร็จค่ารองเท้านักเรียน, ค่ายาโรงพยาบาล'
                      }
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FBCFE8] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#DB2777]"
                    />
                  </div>

                  <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        จำนวนเงิน (บาท)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="1000000"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value)}
                        placeholder="เช่น 150"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FBCFE8] bg-white text-sm text-[#4A2511] tabular-nums focus:outline-none focus:border-[#DB2777]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        รายละเอียดเพิ่มเติม / ร้านค้า
                      </label>
                      <input
                        type="text"
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        maxLength={300}
                        placeholder="เช่น ซื้อที่ร้านสหกรณ์โรงเรียน, จ่ายเงินสดไปแล้ว"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#FBCFE8] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#DB2777]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {selectedCategory === 'clothing_size' && (
                <div className="space-y-4">
                  {selectedMemberId && latestSizeByMember.has(selectedMemberId) && (
                    <div className="rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] px-3.5 py-2.5 text-xs text-[#5B21B6]">
                      ข้อมูลล่าสุดที่บันทึกไว้ ({formatThaiShortDateKey(latestSizeByMember.get(selectedMemberId)!.dateKey)}):{' '}
                      <strong>{latestSizeByMember.get(selectedMemberId)!.title}</strong>
                    </div>
                  )}

                  <div className="grid grid-cols-1 @tablet:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        ไซส์เสื้อ (นักเรียน / ลำลอง)
                      </label>
                      <input
                        type="text"
                        value={shirtSize}
                        onChange={(e) => setShirtSize(e.target.value)}
                        maxLength={30}
                        placeholder="เช่น M, L, เบอร์ 36"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#C4B5FD] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        ไซส์กางเกง / กระโปรง
                      </label>
                      <input
                        type="text"
                        value={pantsSize}
                        onChange={(e) => setPantsSize(e.target.value)}
                        maxLength={30}
                        placeholder="เช่น เอว 26, ยาว 18, M"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#C4B5FD] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        ไซส์รองเท้า
                      </label>
                      <input
                        type="text"
                        value={shoeSize}
                        onChange={(e) => setShoeSize(e.target.value)}
                        maxLength={30}
                        placeholder="เช่น เบอร์ 38 / 24 ซม."
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#C4B5FD] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-display font-bold text-[#4A2511]">
                      หมายเหตุเพิ่มเติม (เช่น ชุดพละ, รองเท้าเริ่มคับ)
                    </label>
                    <input
                      type="text"
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      maxLength={300}
                      placeholder="เช่น รองเท้านักเรียนเริ่มคับ ขอเปลี่ยนเป็นเบอร์ 39"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DDD6FE] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                </div>
              )}

              {selectedCategory === 'health_metrics' && (
                <div className="space-y-4">
                  {selectedMemberId && latestHealthByMember.has(selectedMemberId) && (
                    <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-2.5 text-xs text-[#065F46]">
                      ข้อมูลสุขภาพล่าสุด ({formatThaiShortDateKey(latestHealthByMember.get(selectedMemberId)!.dateKey)}):{' '}
                      <strong>{latestHealthByMember.get(selectedMemberId)!.title}</strong>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        น้ำหนัก (กก.)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="1"
                        max="250"
                        value={weightInput}
                        onChange={(e) => setWeightInput(e.target.value)}
                        placeholder="เช่น 42.5"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#6EE7B7] bg-white text-sm text-[#4A2511] tabular-nums focus:outline-none focus:border-[#059669]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-display font-bold text-[#4A2511]">
                        ส่วนสูง (ซม.)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="30"
                        max="250"
                        value={heightInput}
                        onChange={(e) => setHeightInput(e.target.value)}
                        placeholder="เช่น 152"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#6EE7B7] bg-white text-sm text-[#4A2511] tabular-nums focus:outline-none focus:border-[#059669]"
                      />
                    </div>
                  </div>

                  {computedBmi !== null && (
                    <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-2 text-xs text-[#047857] font-semibold tabular-nums">
                      ค่าดัชนีมวลกาย (BMI) โดยประมาณ: <strong>{computedBmi}</strong>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-xs font-display font-bold text-[#4A2511]">
                      ข้อมูลสุขภาพเพิ่มเติม (โรคประจำตัว / แพ้ยา–แพ้อาหาร / สุขภาพฟัน–สายตา)
                    </label>
                    <textarea
                      rows={2}
                      value={healthNote}
                      onChange={(e) => setHealthNote(e.target.value)}
                      maxLength={300}
                      placeholder="เช่น แข็งแรงดี, แพ้อาหารทะเล, สายตาสั้นเริ่มมองกระดานไม่ชัด"
                      className="w-full px-3.5 py-2 rounded-xl border border-[#A7F3D0] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>
              )}

              {/* Optional Photo Attachment (for illness, lost_item, purchase_request, receipt) */}
              {activeCategoryCfg.supportsPhoto && (
                <div className="space-y-2 rounded-2xl bg-[#FFFDF7] border border-[#FBCFE8] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-display font-bold text-[#4A2511]">
                      แนบภาพประกอบ / ใบเสร็จ (กล้องหลังอัตโนมัติ)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCameraView(true)}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5 shrink-0" />
                        <span>ถ่ายรูปด้วยกล้อง</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#F9A8D4] text-[#9D174D] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                        <span>เลือกรูปจากเครื่อง</span>
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </div>
                  </div>

                  {photoPreviewUrl && (
                    <div className="relative inline-block mt-2">
                      <img
                        src={photoPreviewUrl}
                        alt="ภาพประกอบที่แนบ"
                        className="h-32 w-auto rounded-xl border-2 border-[#F9A8D4] object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoPreviewUrl(null);
                          setRawPhotoDataUrl(null);
                        }}
                        aria-label="ลบภาพที่แนบ"
                        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#BE123C] text-white flex items-center justify-center shadow-sm cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {formError && (
                <div className="rounded-xl bg-[#FFF1F2] border border-[#FDA4AF] px-3.5 py-2.5 text-xs font-semibold text-[#BE123C]">
                  {formError}
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="min-h-[46px] px-4 py-2 rounded-2xl bg-[#FFFDF7] hover:bg-[#FDF2F8] border border-[#FBCFE8] text-[#7C4D33] font-display font-bold text-sm cursor-pointer"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`flex-1 min-h-[46px] px-5 py-2.5 rounded-2xl text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 ${activeCategoryCfg.accentBg}`}
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{isSubmitting ? 'กำลังบันทึก...' : `บันทึก${activeCategoryCfg.label}`}</span>
                </button>
              </div>
            </form>
          ) : activeTab === 'checkin_history' ? (
            /* CHECK-IN ROUTINE HISTORY TAB (8. ประวัติบันทึกรายการ) */
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="rounded-2xl bg-[#ECFDF5]/60 border border-[#A7F3D0] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-display font-bold text-sm text-[#065F46] flex items-center gap-1.5">
                    <History className="w-4 h-4 shrink-0" />
                    <span>ประวัติบันทึกรายการเช็คอิน ({filteredCheckInLogs.length} รายการ)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCheckInDateFilter('all')}
                      className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-display font-bold border cursor-pointer ${
                        checkInDateFilter === 'all'
                          ? 'bg-[#047857] text-white border-[#047857]'
                          : 'bg-white text-[#065F46] border-[#A7F3D0] hover:bg-[#D1FAE5]/50'
                      }`}
                    >
                      ทั้งหมด ({logs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckInDateFilter('today')}
                      className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-display font-bold border cursor-pointer ${
                        checkInDateFilter === 'today'
                          ? 'bg-[#047857] text-white border-[#047857]'
                          : 'bg-white text-[#065F46] border-[#A7F3D0] hover:bg-[#D1FAE5]/50'
                      }`}
                    >
                      วันนี้ ({todayCheckInCount})
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 @tablet:grid-cols-3 gap-2">
                  <select
                    aria-label="กรองตามวันที่"
                    value={checkInDateFilter}
                    onChange={(e) => setCheckInDateFilter(e.target.value)}
                    className="h-9 px-3 rounded-xl border border-[#A7F3D0] bg-white text-xs font-medium text-[#4A2511]"
                  >
                    <option value="all">ทุกวันที่</option>
                    <option value="today">วันนี้ ({formatThaiShortDateKey(clock.dateKey)})</option>
                    {availableCheckInDates
                      .filter((dk) => dk !== clock.dateKey)
                      .map((dk) => (
                        <option key={dk} value={dk}>
                          {formatThaiShortDateKey(dk)}
                        </option>
                      ))}
                  </select>

                  <select
                    aria-label="กรองตามรายชื่อเด็ก"
                    value={checkInMemberFilter}
                    onChange={(e) => setCheckInMemberFilter(e.target.value)}
                    className="h-9 px-3 rounded-xl border border-[#A7F3D0] bg-white text-xs font-medium text-[#4A2511]"
                  >
                    <option value="all">ดูทุกคน ({members.length} คน)</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nickname} ({m.fullName})
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="กรองตามกิจกรรม"
                    value={checkInActionFilter}
                    onChange={(e) => setCheckInActionFilter(e.target.value)}
                    className="h-9 px-3 rounded-xl border border-[#A7F3D0] bg-white text-xs font-medium text-[#4A2511]"
                  >
                    <option value="all">ทุกกิจกรรม</option>
                    {availableCheckInActions.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredCheckInLogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#A7F3D0] bg-[#FFFDF7] p-8 text-center space-y-2">
                  <p className="font-display font-bold text-sm text-[#065F46]">
                    ไม่พบประวัติบันทึกรายการตามตัวกรองที่เลือก
                  </p>
                  {(checkInDateFilter !== 'all' ||
                    checkInMemberFilter !== 'all' ||
                    checkInActionFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckInDateFilter('all');
                        setCheckInMemberFilter('all');
                        setCheckInActionFilter('all');
                      }}
                      className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-display font-bold cursor-pointer"
                    >
                      ดูทั้งหมด
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredCheckInLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-2xl border border-[#D1FAE5] bg-white p-3.5 shadow-2xs flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display font-bold text-sm text-[#4A2511]">
                            {log.memberNickname}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[#4B5563] text-[11px] font-semibold">
                            {TEAM_META[log.memberTeam]?.shortName || log.memberTeam}
                          </span>
                          <span className="text-[11px] text-[#7C4D33] tabular-nums">
                            · {formatThaiShortDateKey(log.dateKey)} {log.timeString} น.
                          </span>
                        </div>

                        <div className="text-sm font-semibold text-[#065F46]">
                          {log.actionLabel}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {log.fineAmount > 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] font-semibold tabular-nums">
                              สาย {log.lateMinutes} นาที · ปรับ {log.fineAmount} บ.
                              {log.finePaid ? ' (ชำระแล้ว)' : ''}
                            </span>
                          ) : log.verifiedByAdmin ? (
                            <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-semibold">
                              พี่เลี้ยงช่วยกดยืนยัน
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#047857] font-semibold">
                              {log.verificationMethod === 'camera'
                                ? 'ยืนยันด้วยกล้อง'
                                : log.verificationMethod === 'no_pin'
                                ? 'กดชื่ออย่างเดียว'
                                : 'ยืนยัน PIN'}
                            </span>
                          )}
                          {log.note && (
                            <span className="text-[#6B442A]">📝 {log.note}</span>
                          )}
                        </div>
                      </div>

                      {log.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxPhoto(log.photoDataUrl!)}
                          className="shrink-0 rounded-xl overflow-hidden border border-[#A7F3D0] hover:opacity-90 cursor-pointer"
                          title="แตะเพื่อดูภาพขนาดใหญ่"
                        >
                          <img
                            src={log.photoDataUrl}
                            alt={`ภาพเช็คอินของ ${log.memberNickname}`}
                            className="w-12 h-14 object-cover"
                          />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* HISTORY & SUMMARY TAB */
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setHistoryFilter('all')}
                  className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-display font-bold border cursor-pointer ${
                    historyFilter === 'all'
                      ? 'bg-[#4A2511] text-white border-[#4A2511]'
                      : 'bg-white text-[#7C4D33] border-[#FBCFE8] hover:bg-[#FDF2F8]'
                  }`}
                >
                  ทั้งหมด ({records.length})
                </button>
                {KID_EXTRA_CATEGORIES.map((cat) => {
                  const cnt = records.filter((r) => r.category === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setHistoryFilter(cat.id)}
                      className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-display font-bold border cursor-pointer ${
                        historyFilter === cat.id
                          ? 'bg-[#DB2777] text-white border-[#DB2777]'
                          : 'bg-white text-[#7C4D33] border-[#FBCFE8] hover:bg-[#FDF2F8]'
                      }`}
                    >
                      {cat.emoji} {cat.shortLabel} ({cnt})
                    </button>
                  );
                })}
              </div>

              {/* Quick Latest Table for Clothing Size or Health Metrics */}
              {historyFilter === 'clothing_size' && latestSizeByMember.size > 0 && (
                <div className="rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] p-3.5 space-y-2">
                  <div className="text-xs font-display font-bold text-[#5B21B6]">
                    👟 สรุปไซส์เสื้อผ้า–รองเท้าล่าสุดรายคน
                  </div>
                  <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2">
                    {Array.from(latestSizeByMember.values()).map((r) => (
                      <div
                        key={r.memberId}
                        className="rounded-xl bg-white border border-[#EDE9FE] px-3 py-2 text-xs flex items-center justify-between gap-2"
                      >
                        <span className="font-display font-bold text-[#4A2511]">
                          {r.memberNickname}
                        </span>
                        <span className="text-[#5B21B6] font-semibold truncate">{r.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {historyFilter === 'health_metrics' && latestHealthByMember.size > 0 && (
                <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 space-y-2">
                  <div className="text-xs font-display font-bold text-[#065F46]">
                    📏 สรุปน้ำหนัก–ส่วนสูงล่าสุดรายคน
                  </div>
                  <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2">
                    {Array.from(latestHealthByMember.values()).map((r) => (
                      <div
                        key={r.memberId}
                        className="rounded-xl bg-white border border-[#D1FAE5] px-3 py-2 text-xs flex items-center justify-between gap-2"
                      >
                        <span className="font-display font-bold text-[#4A2511]">
                          {r.memberNickname}
                        </span>
                        <span className="text-[#047857] font-semibold tabular-nums truncate">
                          {r.title}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Records List */}
              {filteredRecords.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#FBCFE8] bg-[#FFFDF7] p-8 text-center space-y-2">
                  <p className="font-display font-bold text-sm text-[#7C4D33]">
                    ยังไม่มีรายการบันทึกในหมวดนี้
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('menu')}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#DB2777] hover:bg-[#BE185D] text-white text-xs font-display font-bold cursor-pointer"
                  >
                    + แจ้งเรื่อง / อัพเดทใหม่
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredRecords.map((rec) => {
                    const cat = CATEGORY_MAP[rec.category];
                    const isResolved = rec.status === 'resolved';
                    return (
                      <div
                        key={rec.id}
                        className="rounded-2xl border border-[#FCE7F3] bg-white p-3.5 shadow-2xs flex flex-col gap-2"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="text-xl shrink-0 mt-0.5">{cat.emoji}</span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${cat.badgeBg} ${cat.badgeText}`}>
                                  {cat.shortLabel}
                                </span>
                                <span className="font-display font-bold text-sm text-[#4A2511]">
                                  {rec.memberNickname}
                                </span>
                                <span className="text-[11px] text-[#7C4D33] tabular-nums">
                                  · {formatThaiShortDateKey(rec.dateKey)} {rec.timeString} น.
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-[#4A2511] mt-1">
                                {rec.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B442A] mt-0.5">
                                {typeof rec.temperatureC === 'number' && (
                                  <span className="font-semibold text-[#BE123C] tabular-nums">
                                    🌡️ {rec.temperatureC}°C
                                  </span>
                                )}
                                {rec.severity && (
                                  <span className="font-semibold">
                                    ระดับ:{' '}
                                    {rec.severity === 'high'
                                      ? 'เร่งด่วน'
                                      : rec.severity === 'medium'
                                      ? 'ปานกลาง'
                                      : 'เล็กน้อย'}
                                  </span>
                                )}
                                {rec.location && <span>📍 {rec.location}</span>}
                                {typeof rec.amountBaht === 'number' && (
                                  <span className="font-bold text-[#9D174D] tabular-nums">
                                    💰 {rec.amountBaht.toLocaleString('th-TH')} บาท
                                  </span>
                                )}
                                {rec.details && <span>📝 {rec.details}</span>}
                                {rec.healthNote && <span>💚 {rec.healthNote}</span>}
                              </div>
                            </div>
                          </div>

                          {rec.photoDataUrl && (
                            <button
                              type="button"
                              onClick={() => setLightboxPhoto(rec.photoDataUrl!)}
                              className="shrink-0 rounded-xl overflow-hidden border border-[#FBCFE8] hover:opacity-90 cursor-pointer"
                              title="แตะเพื่อดูภาพขนาดใหญ่"
                            >
                              <img
                                src={rec.photoDataUrl}
                                alt="ภาพแนบ"
                                className="w-14 h-14 object-cover"
                              />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#FDF2F8]">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-bold inline-flex items-center gap-1 ${
                                isResolved
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#FEF3C7] text-[#B45309]'
                              }`}
                            >
                              {isResolved ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : null}
                              {isResolved ? cat.resolvedLabel : cat.pendingLabel}
                            </span>
                            {rec.handledBy && (
                              <span className="text-[#7C4D33]">โดย {rec.handledBy}</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            {cat.id !== 'clothing_size' && cat.id !== 'health_metrics' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setStaffPin('');
                                  setStaffPinError('');
                                  setPendingStaffAction({
                                    type: isResolved ? 'reopen' : 'resolve',
                                    record: rec,
                                  });
                                }}
                                className={`min-h-[30px] px-2.5 py-1 rounded-xl text-[11px] font-display font-bold border cursor-pointer ${
                                  isResolved
                                    ? 'bg-white border-[#FDE68A] text-[#B45309] hover:bg-[#FFFBEB]'
                                    : 'bg-[#ECFDF5] border-[#6EE7B7] text-[#047857] hover:bg-[#D1FAE5]'
                                }`}
                              >
                                {isResolved ? 'เปลี่ยนเป็นรอดำเนินการ' : `✓ ${cat.resolvedLabel}`}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setStaffPin('');
                                setStaffPinError('');
                                setPendingStaffAction({ type: 'delete', record: rec });
                              }}
                              aria-label="ลบรายการ"
                              className="min-h-[30px] min-w-[30px] rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] border border-[#FECDD3] text-[#BE123C] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Staff PIN Dialog for Resolving/Deleting */}
      {pendingStaffAction && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#4A2511]/55 p-4"
          onClick={() => setPendingStaffAction(null)}
        >
          <div
            className="w-full max-w-xs bg-white border-2 border-[#FBCFE8] rounded-3xl p-5 shadow-2xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 className="font-display font-bold text-base text-[#4A2511]">
                {pendingStaffAction.type === 'delete'
                  ? 'ยืนยันลบรายการ (PIN พี่เลี้ยง/แอดมิน)'
                  : 'อัปเดตสถานะ (PIN พี่เลี้ยง/แอดมิน)'}
              </h3>
              <p className="text-xs text-[#7C4D33]">
                {pendingStaffAction.record.memberNickname}: {pendingStaffAction.record.title}
              </p>
            </div>
            <PinPad
              value={staffPin}
              shakeKey={staffPinShakeKey}
              onChange={(next) => {
                setStaffPin(next);
                setStaffPinError('');
                if (next.length === 4) {
                  handleStaffPinComplete(next);
                }
              }}
              errorMessage={staffPinError}
            />
            <button
              type="button"
              onClick={() => setPendingStaffAction(null)}
              className="w-full min-h-[40px] rounded-2xl bg-[#FDF2F8] hover:bg-[#FCE7F3] text-[#9D174D] font-display font-bold text-xs cursor-pointer"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="relative max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="ปิดภาพขนาดใหญ่"
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-[#4A2511] shadow-lg flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxPhoto}
              alt="ภาพประกอบขนาดใหญ่"
              className="w-full max-h-[80dvh] object-contain rounded-2xl bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};
