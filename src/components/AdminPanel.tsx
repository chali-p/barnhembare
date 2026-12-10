import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  CalendarClock,
  CalendarDays,
  Camera,
  Car,
  Check,
  Clock,
  Coins,
  Copy,
  Dices,
  Download,
  Edit3,
  FileBarChart2,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  MessageCircleQuestion,
  MessageSquareShare,
  Plus,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ACTION_CATALOG, TEAM_META } from '../data/initialData';
import {
  ActionDefinition,
  ActionId,
  ActionPenaltyType,
  ActionPermission,
  ActionScheduleDayKey,
  AppSettings,
  AppStateData,
  BirthdayCakeDesign,
  BuiltInActionId,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverLeaveUpdatePatch,
  CaregiverShiftLog,
  CheckInLog,
  CustomAction,
  CustomActionScheduleType,
  DrivingOtDriverId,
  DrivingOtLog,
  DrivingOtRedemption,
  FaqItem,
  FestivalThemeOverride,
  Gender,
  HolidaySubMode,
  KidExtraRecord,
  Member,
  OffHoursDailySummary,
  OffHoursLog,
  OffHoursOtp,
  PhoneStatus,
  TeamId,
  VerificationMode,
} from '../types/routine';
import {
  getFestivalThemeById,
  getUpcomingFestivalsPreview,
  resolveActiveBearFestival,
} from '../utils/bearFestivals';
import { formatTimeFromMs } from '../utils/caregiverSchedule';
import { resizeImageFileToAvatarDataUrl } from '../services/internetTimeAndLine';
import {
  BirthdayCelebrant,
  calculateAgeOnDate,
  createDefaultWhiteCake,
  formatThaiBirthDate,
} from '../utils/birthdayUtils';
import {
  applyParsedActionButtonsBatch,
  applyParsedExcelImport,
  exportActionButtonsToExcel,
  exportAppStateToExcel,
  parseActionButtonsExcelFile,
  ParsedActionButtonsBatch,
  ParsedExcelImport,
  parseExcelFile,
} from '../utils/excelSync';
import {
  ACTION_SETTINGS_ZONE_LIST,
  ActionSettingsZone,
  addMinutesToHHMM,
  BUILTIN_DEFAULT_FINE_CONFIG,
  BUILTIN_DEFAULT_TIME_WINDOWS,
  classifyActionSettingsZones,
  customActionToDefinition,
  EffectiveClock,
  getActionSchoolPeriod,
  getBuiltInDefaultDayRuleNote,
  getHolidayBannerInfo,
  isBuiltInActionEnabled,
  isCustomActionEnabled,
  isEffectiveHolidayMode,
  pad2,
  resolveActionDefinition,
  resolveActionPenaltyType,
  resolveActiveScheduleMode,
  resolveBuiltInFineConfig,
  sanitizeActionScheduleDays,
  SCHOOL_PERIOD_GROUPS,
  SchoolTimePeriod,
  THAI_DAY_SHORT,
} from '../utils/scheduleEngine';
import { ActionFineSelector } from './ActionFineSelector';
import { ActionScheduleDaysSelector } from './ActionScheduleDaysSelector';
import { AddCustomActionModal } from './AddCustomActionModal';
import { AdminCaregiverTab } from './AdminCaregiverTab';
import { AdminLineCameraTab } from './AdminLineCameraTab';
import type { AdminAccountRole } from './AdminPinModal';
import { BirthdayCakeSvg } from './BirthdayCakeSvg';
import { DrivingOtSection } from './DrivingOtSection';
import { MemberAvatar } from './MemberAvatar';
import type { OffHoursSummaryLockPayload } from './OffHoursModal';

interface AdminPanelProps {
  members: Member[];
  logs: CheckInLog[];
  permissions: Record<string, ActionPermission>;
  customActions: CustomAction[];
  birthdayCakes: Record<string, BirthdayCakeDesign>;
  birthdayCelebrants: BirthdayCelebrant[];
  faqItems: FaqItem[];
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  kidExtraRecords?: KidExtraRecord[];
  settings: AppSettings;
  clock: EffectiveClock;
  onClose: () => void;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onUpdatePermission: (actionId: ActionId, next: ActionPermission) => void;
  onAddCustomAction: (
    action: Omit<CustomAction, 'id'>,
    permission: Omit<ActionPermission, 'actionId'>
  ) => void;
  onUpdateCustomAction: (updated: CustomAction) => void;
  onDeleteCustomAction: (actionId: ActionId) => void;
  onAddMember: (member: Omit<Member, 'id' | 'phoneStatus' | 'noFreeDayPenalty'>) => void;
  onUpdateMember: (memberId: string, patch: Partial<Member>) => void;
  onDeleteMember: (memberId: string) => void;
  onMarkMemberFinesPaid: (memberId: string) => void;
  onDeleteLog: (logId: string) => void;
  onClearTodayLogs: () => void;
  onResetAllData: () => void;
  onImportState: (nextState: AppStateData) => void;
  onOpenBirthdayCake: (cakeKey: string) => void;
  onAddFaq: (faq: Omit<FaqItem, 'id'>) => void;
  onUpdateFaq: (id: string, patch: Partial<FaqItem>) => void;
  onDeleteFaq: (id: string) => void;
  onUpdateCaregiver: (caregiverId: string, patch: Partial<Caregiver>) => void;
  onToggleCaregiverEarlyUnlock: (caregiverId: string, dateKey: string, unlocked: boolean) => void;
  onForceClockOutCaregiver: (logId: string) => void;
  onDeleteCaregiverLog: (logId: string) => void;
  onClearCaregiverLogs: (mode: 'on_duty' | 'today' | 'all') => void;
  onAddCaregiverLeave: (leave: CaregiverLeaveRequest) => void;
  onUpdateCaregiverLeave: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
  onDeleteCaregiverLeave: (leaveId: string) => void;
  internetTimeSynced?: boolean;
  googleUserEmail: string | null;
  isGoogleConnected: boolean;
  isGoogleSigningIn: boolean;
  hasZeroLoginWebhook: boolean;
  sharedSheetViewUrl: string;
  sheetStatusMessage: { type: 'success' | 'error'; text: string } | null;
  onSaveSharedWebhook: (payload: {
    webhookUrl: string;
    sheetViewUrl?: string;
    sheetTitle?: string;
  }) => Promise<boolean>;
  onTestSharedWebhook: (webhookUrl?: string) => Promise<void>;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onRequestCreateSheet: (customTitle?: string) => void;
  onRequestSyncKids: (onlyUnsynced: boolean) => void;
  onRequestSyncKidExtras?: (onlyUnsynced: boolean) => void;
  onRequestSyncCaregivers: (onlyUnsynced: boolean) => void;
  onRequestSyncCaregiverLeaves?: () => void;
  onRequestSyncBoth: () => void;
  adminRole?: AdminAccountRole;
  deviceSwitcherSlot?: React.ReactNode;
  offHoursLogs?: OffHoursLog[];
  offHoursSummaries?: OffHoursDailySummary[];
  offHoursOtps?: OffHoursOtp[];
  internetTimeOffsetMs?: number;
  onCreateOffHoursOtp?: (role: 'admin' | 'creator') => OffHoursOtp;
  onDeleteOffHoursOtp?: (otpId: string) => void;
  onCompleteOffHoursLog?: (logId: string, note?: string) => void;
  onDeleteOffHoursLog?: (logId: string) => void;
  onLockOffHoursSummary?: (payload: OffHoursSummaryLockPayload) => void;
  onDeleteOffHoursSummary?: (summaryId: string) => void;
  onOpenOffHours?: () => void;
  drivingOtLogs?: DrivingOtLog[];
  drivingOtRedemptions?: DrivingOtRedemption[];
  onStartDrivingOt?: (payload: {
    driverId: DrivingOtDriverId;
    destination: string;
    note?: string;
  }) => void;
  onArriveHomeDrivingOt?: (logId: string, note?: string) => void;
  onReviewDrivingOtLog?: (
    logId: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ) => void;
  onDeleteDrivingOtLog?: (logId: string) => void;
  onRequestDrivingOtRedemption?: (payload: {
    driverId: DrivingOtDriverId;
    leaveDate: string;
    daysRequested: number;
    reason?: string;
  }) => void;
  onReviewDrivingOtRedemption?: (
    redemptionId: string,
    status: 'approved' | 'rejected',
    reviewNote?: string
  ) => void;
  onDeleteDrivingOtRedemption?: (redemptionId: string) => void;
}

type AdminTab =
  | 'schedule'
  | 'caregivers'
  | 'driving_ot'
  | 'permissions'
  | 'members'
  | 'line_camera'
  | 'faq'
  | 'reports';

const TEAM_ORDER: TeamId[] = ['elder', 'senior', 'junior'];

const MOCK_PRESETS: {
  label: string;
  dateString: string;
  dayOfWeek: number;
  hour: number;
  minute: number;
}[] = [
  { label: 'วันธรรมดา 06:35 กินข้าวเช้า (ตรงเวลา)', dateString: '2026-12-08', dayOfWeek: 2, hour: 6, minute: 35 },
  { label: 'วันธรรมดา 06:50 เด็กเล็กไป รร. (ตรงเวลา)', dateString: '2026-12-08', dayOfWeek: 2, hour: 6, minute: 50 },
  { label: 'วันธรรมดา 07:04 เด็กเล็กไป รร. (สาย 3 น.)', dateString: '2026-12-08', dayOfWeek: 2, hour: 7, minute: 4 },
  { label: 'วันธรรมดา 07:15 เด็กโตไป รร. (ตรงเวลา)', dateString: '2026-12-08', dayOfWeek: 2, hour: 7, minute: 15 },
  { label: 'วันธรรมดา 07:27 เด็กโตไป รร. (สาย 6 น.)', dateString: '2026-12-08', dayOfWeek: 2, hour: 7, minute: 27 },
  { label: 'วันธรรมดา 16:00 กลับบ้าน', dateString: '2026-12-08', dayOfWeek: 2, hour: 16, minute: 0 },
  { label: 'วันธรรมดา 19:00 ตรวจชุด/การ์ตูน', dateString: '2026-12-08', dayOfWeek: 2, hour: 19, minute: 0 },
  { label: 'ศุกร์ 19:00 งดตรวจชุด', dateString: '2026-12-11', dayOfWeek: 5, hour: 19, minute: 0 },
  { label: 'วันธรรมดา 20:35 ขอขยายเวลา', dateString: '2026-12-08', dayOfWeek: 2, hour: 20, minute: 35 },
  { label: 'เสาร์ 14:00 Free Day', dateString: '2026-12-12', dayOfWeek: 6, hour: 14, minute: 0 },
  { label: 'อาทิตย์ 08:10 ตื่นนอน', dateString: '2026-12-13', dayOfWeek: 0, hour: 8, minute: 10 },
  { label: 'อาทิตย์ 19:00 รีดผ้าตรวจชุด', dateString: '2026-12-13', dayOfWeek: 0, hour: 19, minute: 0 },
  { label: 'นักขัตฤกษ์ 10 ธ.ค. 19:00 (รัฐธรรมนูญ)', dateString: '2026-12-10', dayOfWeek: 4, hour: 19, minute: 0 },
  { label: 'หยุดยาว 5 ธ.ค. 19:00 (วันพ่อ)', dateString: '2026-12-05', dayOfWeek: 6, hour: 19, minute: 0 },
  { label: 'ชดเชย 7 ธ.ค. 19:00 (คืนก่อนเปิดเรียน)', dateString: '2026-12-07', dayOfWeek: 1, hour: 19, minute: 0 },
  { label: 'สงกรานต์ 13 เม.ย. 19:00 (หยุดยาว)', dateString: '2026-04-13', dayOfWeek: 1, hour: 19, minute: 0 },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  members,
  logs,
  permissions,
  customActions,
  birthdayCakes,
  birthdayCelebrants,
  faqItems,
  caregivers,
  caregiverLogs,
  caregiverLeaves,
  kidExtraRecords = [],
  settings,
  clock,
  onClose,
  onUpdateSettings,
  onUpdatePermission,
  onAddCustomAction,
  onUpdateCustomAction,
  onDeleteCustomAction,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onMarkMemberFinesPaid,
  onDeleteLog,
  onClearTodayLogs,
  onResetAllData,
  onImportState,
  onOpenBirthdayCake,
  onAddFaq,
  onUpdateFaq,
  onDeleteFaq,
  onUpdateCaregiver,
  onToggleCaregiverEarlyUnlock,
  onForceClockOutCaregiver,
  onDeleteCaregiverLog,
  onClearCaregiverLogs,
  onAddCaregiverLeave,
  onUpdateCaregiverLeave,
  onDeleteCaregiverLeave,
  internetTimeSynced = false,
  googleUserEmail,
  isGoogleConnected,
  isGoogleSigningIn,
  hasZeroLoginWebhook,
  sharedSheetViewUrl,
  sheetStatusMessage,
  onSaveSharedWebhook,
  onTestSharedWebhook,
  onGoogleSignIn,
  onGoogleSignOut,
  onRequestCreateSheet,
  onRequestSyncKids,
  onRequestSyncKidExtras,
  onRequestSyncCaregivers,
  onRequestSyncCaregiverLeaves,
  onRequestSyncBoth,
  adminRole = 'admin',
  deviceSwitcherSlot,
  offHoursLogs = [],
  offHoursSummaries = [],
  offHoursOtps = [],
  internetTimeOffsetMs = 0,
  onCreateOffHoursOtp,
  onDeleteOffHoursOtp,
  onCompleteOffHoursLog,
  onDeleteOffHoursLog,
  onLockOffHoursSummary,
  onDeleteOffHoursSummary,
  onOpenOffHours,
  drivingOtLogs = [],
  drivingOtRedemptions = [],
  onStartDrivingOt,
  onArriveHomeDrivingOt,
  onReviewDrivingOtLog,
  onDeleteDrivingOtLog,
  onRequestDrivingOtRedemption,
  onReviewDrivingOtRedemption,
  onDeleteDrivingOtRedemption,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('caregivers');
  const [otpQuickModalOpen, setOtpQuickModalOpen] = useState(false);
  const [copiedQuickOtpId, setCopiedQuickOtpId] = useState<string | null>(null);
  const [addCustomActionOpen, setAddCustomActionOpen] = useState(false);
  const [confirmDeleteActionId, setConfirmDeleteActionId] = useState<string | null>(null);
  const [editingActionId, setEditingActionId] = useState<string | null>(null);
  const [editActionLabel, setEditActionLabel] = useState('');
  const [editActionDescription, setEditActionDescription] = useState('');
  const [editActionStartTime, setEditActionStartTime] = useState('08:00');
  const [editActionEndTime, setEditActionEndTime] = useState('20:00');
  const [editActionTimeWindowLabel, setEditActionTimeWindowLabel] = useState('');
  const [editActionScheduleType, setEditActionScheduleType] =
    useState<CustomActionScheduleType>('everyday');
  const [editActionScheduleDays, setEditActionScheduleDays] = useState<
    ActionScheduleDayKey[] | undefined
  >(undefined);
  const [editActionFineEnabled, setEditActionFineEnabled] = useState(false);
  const [editActionPenaltyType, setEditActionPenaltyType] = useState<ActionPenaltyType>('none');
  const [editActionFineStartTime, setEditActionFineStartTime] = useState('07:21');
  const [editActionFinePerMinute, setEditActionFinePerMinute] = useState(5);
  const [editActionFineCap, setEditActionFineCap] = useState(0);
  const [editActionError, setEditActionError] = useState('');
  const isHolidayMode = useMemo(() => isEffectiveHolidayMode(clock, settings), [clock, settings]);
  const activeScheduleMode = useMemo(() => resolveActiveScheduleMode(settings), [settings]);
  const [actionZoneFilter, setActionZoneFilter] = useState<ActionSettingsZone>(activeScheduleMode);
  const [schoolPeriodFilter, setSchoolPeriodFilter] = useState<SchoolTimePeriod | 'all'>('all');
  useEffect(() => {
    setActionZoneFilter(activeScheduleMode);
  }, [activeScheduleMode]);
  const [previewPhotoLog, setPreviewPhotoLog] = useState<CheckInLog | null>(null);
  const [avatarUploadError, setAvatarUploadError] = useState<string | null>(null);

  // Quick Q&A FAQ Management state
  const [newFaqQuestion, setNewFaqQuestion] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');
  const [newFaqKeywords, setNewFaqKeywords] = useState('');
  const [newFaqPopular, setNewFaqPopular] = useState(true);
  const [faqFormError, setFaqFormError] = useState('');
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [editFaqQuestion, setEditFaqQuestion] = useState('');
  const [editFaqAnswer, setEditFaqAnswer] = useState('');
  const [editFaqKeywords, setEditFaqKeywords] = useState('');
  const [editFaqPopular, setEditFaqPopular] = useState(true);
  const [confirmDeleteFaqId, setConfirmDeleteFaqId] = useState<string | null>(null);

  // Excel Export & Import state (Full backup)
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [excelStatusMessage, setExcelStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [pendingExcelImport, setPendingExcelImport] = useState<ParsedExcelImport | null>(null);
  const [excelImportMode, setExcelImportMode] = useState<'replace' | 'merge'>('replace');

  // Dedicated Action Buttons Batch Excel Export & Import state
  const actionExcelInputRef = useRef<HTMLInputElement | null>(null);
  const [actionExcelStatus, setActionExcelStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [pendingActionBatch, setPendingActionBatch] = useState<ParsedActionButtonsBatch | null>(null);
  const [actionBatchReplaceCustom, setActionBatchReplaceCustom] = useState(false);

  // Add Member form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newNickname, setNewNickname] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newGender, setNewGender] = useState<Gender>('หญิง');
  const [newTeam, setNewTeam] = useState<TeamId>('junior');
  const [newBirthDate, setNewBirthDate] = useState('');
  const [newPin, setNewPin] = useState(() => pad2(members.length + 1).padStart(4, '0'));
  const [formError, setFormError] = useState('');

  // Inline Edit Member state
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editNickname, setEditNickname] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editGender, setEditGender] = useState<Gender>('หญิง');
  const [editTeam, setEditTeam] = useState<TeamId>('junior');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editPin, setEditPin] = useState('');

  // Confirm delete member / reset state (no window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  // Report filter
  const [reportMemberFilter, setReportMemberFilter] = useState<string>('all');

  // Custom Holiday / School Break form state
  const [holidayNameInput, setHolidayNameInput] = useState('');
  const [holidayStartInput, setHolidayStartInput] = useState('');
  const [holidayEndInput, setHolidayEndInput] = useState('');

  const handleAddCustomHoliday = (e: React.FormEvent) => {
    e.preventDefault();
    const name = holidayNameInput.trim();
    if (!name || !holidayStartInput) return;
    const end = holidayEndInput && holidayEndInput >= holidayStartInput ? holidayEndInput : holidayStartInput;
    onUpdateSettings((prev) => ({
      ...prev,
      customHolidays: [
        ...prev.customHolidays,
        {
          id: `ch-${Date.now()}`,
          name,
          startDate: holidayStartInput,
          endDate: end,
        },
      ],
    }));
    setHolidayNameInput('');
    setHolidayStartInput('');
    setHolidayEndInput('');
  };

  const handleRemoveCustomHoliday = (id: string) => {
    onUpdateSettings((prev) => ({
      ...prev,
      customHolidays: prev.customHolidays.filter((h) => h.id !== id),
    }));
  };

  const handleExportExcel = () => {
    try {
      const fileName = exportAppStateToExcel(
        {
          members,
          logs,
          permissions,
          customActions,
          birthdayCakes,
          faqItems,
          caregivers,
          caregiverLogs,
          caregiverLeaves,
          kidExtraRecords,
          offHoursLogs,
          offHoursSummaries,
          offHoursOtps,
          drivingOtLogs,
          drivingOtRedemptions,
          settings,
        },
        clock.dateKey
      );
      setExcelStatusMessage({
        type: 'success',
        text: `ส่งออกไฟล์ ${fileName} เรียบร้อยแล้ว (ครบทั้ง 9 ตารางข้อมูลรวมพี่เลี้ยง)`,
      });
    } catch {
      setExcelStatusMessage({
        type: 'error',
        text: 'ไม่สามารถสร้างไฟล์ Excel ได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  };

  const handleSelectExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setExcelStatusMessage(null);
    try {
      const parsed = await parseExcelFile(file);
      setPendingExcelImport(parsed);
      setExcelImportMode('replace');
    } catch (err) {
      setPendingExcelImport(null);
      setExcelStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ Excel นี้ได้',
      });
    }
  };

  const handleConfirmExcelImport = () => {
    if (!pendingExcelImport) return;
    const currentState: AppStateData = {
      members,
      logs,
      permissions,
      customActions,
      birthdayCakes,
      faqItems,
      caregivers,
      caregiverLogs,
      caregiverLeaves,
      kidExtraRecords,
      offHoursLogs,
      offHoursSummaries,
      offHoursOtps,
      drivingOtLogs,
      drivingOtRedemptions,
      settings,
    };
    const nextState = applyParsedExcelImport(currentState, pendingExcelImport, excelImportMode);
    onImportState(nextState);
    setPendingExcelImport(null);
    setExcelStatusMessage({
      type: 'success',
      text: `นำเข้าข้อมูลจากไฟล์ ${pendingExcelImport.fileName} เรียบร้อยแล้ว (${
        excelImportMode === 'replace' ? 'แทนที่ข้อมูลเดิม' : 'ผสานเพิ่มจากข้อมูลเดิม'
      })`,
    });
  };

  const handleExportActionButtonsExcel = () => {
    try {
      const fileName = exportActionButtonsToExcel(
        {
          members,
          logs,
          permissions,
          customActions,
          birthdayCakes,
          faqItems,
          caregivers,
          caregiverLogs,
          caregiverLeaves,
          kidExtraRecords,
          offHoursLogs,
          offHoursSummaries,
          offHoursOtps,
          drivingOtLogs,
          drivingOtRedemptions,
          settings,
        },
        clock.dateKey
      );
      setActionExcelStatus({
        type: 'success',
        text: `ส่งออกไฟล์ ${fileName} เรียบร้อยแล้ว (มีชื่อปุ่มและรายชื่อผู้มีสิทธิ์กดครบทุกปุ่ม)`,
      });
    } catch {
      setActionExcelStatus({
        type: 'error',
        text: 'ไม่สามารถสร้างไฟล์ Excel ปุ่มคำสั่งได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  };

  const handleSelectActionButtonsExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setActionExcelStatus(null);
    try {
      const currentState: AppStateData = {
        members,
        logs,
        permissions,
        customActions,
        birthdayCakes,
        faqItems,
        caregivers,
        caregiverLogs,
        caregiverLeaves,
        kidExtraRecords,
        offHoursLogs,
        offHoursSummaries,
        offHoursOtps,
        drivingOtLogs,
        drivingOtRedemptions,
        settings,
      };
      const parsed = await parseActionButtonsExcelFile(file, currentState);
      setPendingActionBatch(parsed);
      setActionBatchReplaceCustom(false);
    } catch (err) {
      setPendingActionBatch(null);
      setActionExcelStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ Excel ปุ่มคำสั่งได้',
      });
    }
  };

  const handleConfirmActionButtonsBatch = () => {
    if (!pendingActionBatch) return;
    const currentState: AppStateData = {
      members,
      logs,
      permissions,
      customActions,
      birthdayCakes,
      faqItems,
      caregivers,
      caregiverLogs,
      caregiverLeaves,
      kidExtraRecords,
      offHoursLogs,
      offHoursSummaries,
      offHoursOtps,
      drivingOtLogs,
      drivingOtRedemptions,
      settings,
    };
    const nextState = applyParsedActionButtonsBatch(
      currentState,
      pendingActionBatch,
      actionBatchReplaceCustom
    );
    onImportState(nextState);
    const { createCount, updateCount, fileName } = pendingActionBatch;
    setPendingActionBatch(null);
    setActionExcelStatus({
      type: 'success',
      text: `นำเข้าปุ่มคำสั่งจากไฟล์ ${fileName} เรียบร้อยแล้ว (สร้างใหม่ ${createCount} ปุ่ม · อัปเดตสิทธิ์ ${updateCount} ปุ่ม)`,
    });
  };

  const parseKeywordInput = (raw: string): string[] =>
    raw
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

  const handleCreateFaq = (e: React.FormEvent) => {
    e.preventDefault();
    const q = newFaqQuestion.trim();
    const a = newFaqAnswer.trim();
    if (!q || !a) {
      setFaqFormError('กรุณากรอกทั้งคำถามและคำตอบให้ครบนะ');
      return;
    }
    onAddFaq({
      question: q,
      answer: a,
      keywords: parseKeywordInput(newFaqKeywords),
      isPopular: newFaqPopular,
    });
    setNewFaqQuestion('');
    setNewFaqAnswer('');
    setNewFaqKeywords('');
    setNewFaqPopular(true);
    setFaqFormError('');
  };

  const startEditingFaq = (faq: FaqItem) => {
    setEditingFaqId(faq.id);
    setEditFaqQuestion(faq.question);
    setEditFaqAnswer(faq.answer);
    setEditFaqKeywords((faq.keywords ?? []).join(', '));
    setEditFaqPopular(faq.isPopular);
  };

  const saveEditFaq = (id: string) => {
    const q = editFaqQuestion.trim();
    const a = editFaqAnswer.trim();
    if (!q || !a) return;
    onUpdateFaq(id, {
      question: q,
      answer: a,
      keywords: parseKeywordInput(editFaqKeywords),
      isPopular: editFaqPopular,
    });
    setEditingFaqId(null);
  };

  const tabs: { id: AdminTab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'caregivers', label: 'พี่เลี้ยง & เวร', Icon: Briefcase },
    { id: 'driving_ot', label: 'OT ขับรถ (กระปุก)', Icon: Car },
    { id: 'schedule', label: 'โหมดวัน & จำลองเวลา', Icon: CalendarClock },
    { id: 'permissions', label: 'สิทธิ์ปุ่มคำสั่ง', Icon: SlidersHorizontal },
    { id: 'members', label: 'สมาชิก & โปรไฟล์', Icon: Users },
    ...(adminRole === 'creator'
      ? [{ id: 'line_camera' as const, label: 'กล้อง & ซิงก์ / Sheet', Icon: MessageSquareShare }]
      : []),
    { id: 'faq', label: 'ถามไวตอบไว', Icon: MessageCircleQuestion },
    { id: 'reports', label: 'รายงาน & Excel / Sheet', Icon: FileBarChart2 },
  ];

  const handleUploadMemberAvatar = async (memberId: string, file?: File) => {
    if (!file) return;
    setAvatarUploadError(null);
    try {
      const avatarUrl = await resizeImageFileToAvatarDataUrl(file, 160);
      onUpdateMember(memberId, { avatarUrl });
    } catch (err) {
      setAvatarUploadError(err instanceof Error ? err.message : 'อัปโหลดรูปโปรไฟล์ไม่สำเร็จ');
    }
  };

  // Aggregate fine statistics per member
  const fineSummaries = useMemo(() => {
    return members.map((member) => {
      const memberLateLogs = logs.filter((l) => l.memberId === member.id && l.fineAmount > 0);
      const unpaidLogs = memberLateLogs.filter((l) => !l.finePaid);
      const totalLateCount = memberLateLogs.length;
      const totalLateMinutes = memberLateLogs.reduce((acc, l) => acc + l.lateMinutes, 0);
      const unpaidFine = unpaidLogs.reduce((acc, l) => acc + l.fineAmount, 0);
      const totalFine = memberLateLogs.reduce((acc, l) => acc + l.fineAmount, 0);
      return {
        member,
        totalLateCount,
        totalLateMinutes,
        unpaidFine,
        totalFine,
      };
    });
  }, [members, logs]);

  const totalUnpaidFines = fineSummaries.reduce((sum, s) => sum + s.unpaidFine, 0);
  const phonesOut = members.filter((m) => m.phoneStatus === 'with_kid').length;

  const filteredLogs = useMemo(() => {
    if (reportMemberFilter === 'all') return logs;
    return logs.filter((l) => l.memberId === reportMemberFilter);
  }, [logs, reportMemberFilter]);

  const handleCreateMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNick = newNickname.trim();
    const trimmedFull = newFullName.trim();
    const trimmedPin = newPin.trim();

    if (!trimmedNick || !trimmedFull) {
      setFormError('กรุณากรอกชื่อเล่นและชื่อ-นามสกุลให้ครบ');
      return;
    }
    if (!/^\d{4}$/.test(trimmedPin)) {
      setFormError('รหัส PIN ต้องเป็นตัวเลข 4 หลักเท่านั้น');
      return;
    }

    onAddMember({
      nickname: trimmedNick,
      fullName: trimmedFull,
      gender: newGender,
      team: newTeam,
      birthDate: newBirthDate || undefined,
      pin: trimmedPin,
    });

    setNewNickname('');
    setNewFullName('');
    setNewBirthDate('');
    setNewPin(String(members.length + 2).padStart(4, '0'));
    setFormError('');
    setShowAddForm(false);
  };

  const startEditingMember = (m: Member) => {
    setEditingMemberId(m.id);
    setEditNickname(m.nickname);
    setEditFullName(m.fullName);
    setEditGender(m.gender);
    setEditTeam(m.team);
    setEditBirthDate(m.birthDate ?? '');
    setEditPin(m.pin);
  };

  const saveEditMember = (memberId: string) => {
    if (!editNickname.trim() || !editFullName.trim() || !/^\d{4}$/.test(editPin.trim())) return;
    onUpdateMember(memberId, {
      nickname: editNickname.trim(),
      fullName: editFullName.trim(),
      gender: editGender,
      team: editTeam,
      birthDate: editBirthDate || undefined,
      pin: editPin.trim(),
    });
    setEditingMemberId(null);
  };

  const getPermissionOrDefault = (actionId: ActionId): ActionPermission =>
    permissions[actionId] ?? {
      actionId,
      mode: 'team',
      allowedTeams: ['elder', 'senior', 'junior'],
      allowedMemberIds: members.map((m) => m.id),
    };

  const togglePermissionTeam = (actionId: ActionId, team: TeamId) => {
    const current = getPermissionOrDefault(actionId);
    const exists = current.allowedTeams.includes(team);
    const nextTeams = exists
      ? current.allowedTeams.filter((t) => t !== team)
      : [...current.allowedTeams, team];
    onUpdatePermission(actionId, {
      ...current,
      mode: 'team',
      allowedTeams: nextTeams,
    });
  };

  const togglePermissionMember = (actionId: ActionId, memberId: string) => {
    const current = getPermissionOrDefault(actionId);
    const exists = current.allowedMemberIds.includes(memberId);
    const nextIds = exists
      ? current.allowedMemberIds.filter((id) => id !== memberId)
      : [...current.allowedMemberIds, memberId];
    onUpdatePermission(actionId, {
      ...current,
      mode: 'individual',
      allowedMemberIds: nextIds,
    });
  };

  const switchPermissionMode = (actionId: ActionId, mode: 'team' | 'individual') => {
    const current = getPermissionOrDefault(actionId);
    if (mode === 'individual' && current.mode === 'team') {
      // Seed individual selection from currently allowed teams for convenience
      const seededIds = members
        .filter((m) => current.allowedTeams.includes(m.team))
        .map((m) => m.id);
      onUpdatePermission(actionId, {
        ...current,
        mode: 'individual',
        allowedMemberIds: seededIds,
      });
    } else {
      onUpdatePermission(actionId, {
        ...current,
        mode,
      });
    }
  };

  const allActionDefinitions: ActionDefinition[] = useMemo(() => {
    const builtIns = (Object.keys(ACTION_CATALOG) as BuiltInActionId[])
      .filter((id) => id !== 'deposit_charge')
      .map((id) => resolveActionDefinition(ACTION_CATALOG[id], permissions[id]));
    const customs = customActions.map(customActionToDefinition);
    return [...customs, ...builtIns];
  }, [customActions, permissions]);

  const customActionMap = useMemo(
    () => new Map(customActions.map((ca) => [ca.id, ca])),
    [customActions]
  );

  const actionsByZone = useMemo(() => {
    const grouped: Record<ActionSettingsZone, ActionDefinition[]> = {
      school: [],
      holiday: [],
      weekend: [],
    };
    for (const def of allActionDefinitions) {
      const zones = classifyActionSettingsZones(
        def,
        def.isCustom ? customActionMap.get(def.id) : undefined,
        permissions[def.id]
      );
      for (const zone of zones) {
        grouped[zone].push(def);
      }
    }
    return grouped;
  }, [allActionDefinitions, customActionMap, permissions]);

  const schoolGroupedSections = useMemo(() => {
    const order: SchoolTimePeriod[] = ['morning', 'evening', 'night'];
    const sections: {
      id: SchoolTimePeriod | 'always';
      emoji: string;
      label: string;
      timeHint: string;
      items: ActionDefinition[];
    }[] = order.map((periodId) => ({
      id: periodId,
      emoji: SCHOOL_PERIOD_GROUPS[periodId].emoji,
      label: SCHOOL_PERIOD_GROUPS[periodId].label,
      timeHint: SCHOOL_PERIOD_GROUPS[periodId].timeHint,
      items: [],
    }));
    const alwaysItems: ActionDefinition[] = [];

    for (const def of actionsByZone.school) {
      const ca = def.isCustom ? customActionMap.get(def.id) : undefined;
      const p = getActionSchoolPeriod(def, ca);
      if (p === 'always') {
        alwaysItems.push(def);
      } else {
        const target = sections.find((s) => s.id === p);
        if (target) target.items.push(def);
      }
    }
    if (alwaysItems.length > 0) {
      sections.push({
        id: 'always',
        emoji: '✨',
        label: 'ปุ่มเพิ่มเติมที่แสดงตลอด 24 ชม.',
        timeHint: 'แสดงทุกช่วงเวลา',
        items: alwaysItems,
      });
    }
    return sections;
  }, [actionsByZone.school, customActionMap]);

  const isActionEnabled = (def: ActionDefinition): boolean => {
    if (def.isCustom) {
      const ca = customActionMap.get(def.id);
      return ca ? isCustomActionEnabled(ca, permissions) : permissions[def.id]?.enabled !== false;
    }
    return isBuiltInActionEnabled(def.id as BuiltInActionId, permissions);
  };

  const handleToggleActionEnabled = (def: ActionDefinition) => {
    const nextEnabled = !isActionEnabled(def);
    const currentPerm = getPermissionOrDefault(def.id);
    onUpdatePermission(def.id, {
      ...currentPerm,
      enabled: nextEnabled,
    });
    if (def.isCustom) {
      const ca = customActionMap.get(def.id);
      if (ca) {
        onUpdateCustomAction({
          ...ca,
          enabled: nextEnabled,
        });
      }
    }
  };

  const startEditAction = (def: ActionDefinition) => {
    setEditActionError('');
    setConfirmDeleteActionId(null);
    if (def.isCustom) {
      const ca = customActions.find((item) => item.id === def.id);
      if (!ca) return;
      setEditingActionId(ca.id);
      setEditActionLabel(ca.label);
      setEditActionDescription(ca.description);
      setEditActionStartTime(ca.startTime);
      setEditActionEndTime(ca.endTime);
      setEditActionScheduleType(ca.scheduleType);
      setEditActionScheduleDays(sanitizeActionScheduleDays(ca.scheduleDays));
      setEditActionTimeWindowLabel('');
      const resolvedCustomPenalty = resolveActionPenaltyType(ca.fineEnabled, ca.penaltyType);
      setEditActionPenaltyType(resolvedCustomPenalty);
      setEditActionFineEnabled(resolvedCustomPenalty !== 'none');
      setEditActionFineStartTime(ca.fineStartTime || ca.endTime);
      setEditActionFinePerMinute(ca.finePerMinute ?? 5);
      setEditActionFineCap(ca.fineCap ?? 0);
    } else {
      const builtInId = def.id as BuiltInActionId;
      const perm = permissions[builtInId];
      const defaultTimes = BUILTIN_DEFAULT_TIME_WINDOWS[builtInId] ?? {
        startTime: '08:00',
        endTime: '20:00',
      };
      const resolvedFine = resolveBuiltInFineConfig(builtInId, perm);
      setEditingActionId(builtInId);
      setEditActionLabel(perm?.customLabel || ACTION_CATALOG[builtInId].label);
      setEditActionDescription(perm?.customDescription || ACTION_CATALOG[builtInId].description);
      setEditActionStartTime(perm?.customStartTime || defaultTimes.startTime);
      setEditActionEndTime(perm?.customEndTime || defaultTimes.endTime);
      setEditActionTimeWindowLabel(
        perm?.customTimeWindowLabel ||
          def.ruleWindowLabel ||
          ACTION_CATALOG[builtInId].timeWindowLabel
      );
      setEditActionScheduleType('everyday');
      setEditActionScheduleDays(sanitizeActionScheduleDays(perm?.customScheduleDays));
      setEditActionPenaltyType(resolvedFine.penaltyType);
      setEditActionFineEnabled(resolvedFine.enabled);
      setEditActionFineStartTime(resolvedFine.startTime);
      setEditActionFinePerMinute(resolvedFine.perMinute);
      setEditActionFineCap(resolvedFine.cap);
    }
  };

  const cancelEditAction = () => {
    setEditingActionId(null);
    setEditActionError('');
  };

  const saveEditAction = (def: ActionDefinition) => {
    const trimmedLabel = editActionLabel.trim();
    const trimmedDesc = editActionDescription.trim();
    const start = editActionStartTime.trim();
    const end = editActionEndTime.trim();
    const fineStart = editActionFineStartTime.trim();
    const finePerMin = Math.min(500, Math.max(1, Math.round(editActionFinePerMinute || 5)));
    const fineCap = Math.min(5000, Math.max(0, Math.round(editActionFineCap || 0)));
    const cleanScheduleDays = sanitizeActionScheduleDays(editActionScheduleDays);

    if (!trimmedLabel) {
      setEditActionError('กรุณากรอกชื่อปุ่มคำสั่ง');
      return;
    }
    if (!/^[0-2][0-9]:[0-5][0-9]$/.test(start) || !/^[0-2][0-9]:[0-5][0-9]$/.test(end)) {
      setEditActionError('กรุณาระบุเวลาเริ่มและเวลาสิ้นสุดให้ถูกต้อง (เช่น 08:00)');
      return;
    }
    const hasPenalty = editActionPenaltyType !== 'none';
    if (hasPenalty && !/^[0-2][0-9]:[0-5][0-9]$/.test(fineStart)) {
      setEditActionError('กรุณาระบุเวลาเริ่มคิดบทลงโทษสายให้ถูกต้อง (เช่น 07:21)');
      return;
    }

    if (def.isCustom) {
      const orig = customActions.find((item) => item.id === def.id);
      if (!orig) return;
      onUpdateCustomAction({
        ...orig,
        label: trimmedLabel.slice(0, 80),
        description: trimmedDesc.slice(0, 160),
        startTime: start,
        endTime: end,
        scheduleType: editActionScheduleType,
        scheduleDays: cleanScheduleDays,
        fineEnabled: hasPenalty,
        penaltyType: editActionPenaltyType,
        fineStartTime: fineStart,
        finePerMinute: finePerMin,
        fineCap,
      });
    } else {
      const builtInId = def.id as BuiltInActionId;
      const currentPerm = getPermissionOrDefault(builtInId);
      const base = ACTION_CATALOG[builtInId];
      const defaultTimes = BUILTIN_DEFAULT_TIME_WINDOWS[builtInId];
      const defaultFine = BUILTIN_DEFAULT_FINE_CONFIG[builtInId];
      const trimmedTimeLabel = editActionTimeWindowLabel.trim();

      const timesChanged =
        start !== defaultTimes.startTime || end !== defaultTimes.endTime;
      const autoTimeLabel =
        trimmedTimeLabel && trimmedTimeLabel !== base.timeWindowLabel
          ? trimmedTimeLabel.slice(0, 80)
          : timesChanged
          ? `${start}–${end} น.`
          : undefined;

      const fineChanged =
        editActionPenaltyType !== defaultFine.penaltyType ||
        fineStart !== defaultFine.startTime ||
        finePerMin !== defaultFine.perMinute ||
        fineCap !== defaultFine.cap;

      onUpdatePermission(builtInId, {
        ...currentPerm,
        customLabel: trimmedLabel !== base.label ? trimmedLabel.slice(0, 100) : undefined,
        customDescription:
          trimmedDesc && trimmedDesc !== base.description ? trimmedDesc.slice(0, 200) : undefined,
        customStartTime: timesChanged ? start : undefined,
        customEndTime: timesChanged ? end : undefined,
        customTimeWindowLabel: autoTimeLabel,
        customScheduleDays: cleanScheduleDays,
        customFineEnabled: fineChanged ? hasPenalty : undefined,
        customPenaltyType: fineChanged ? editActionPenaltyType : undefined,
        customFineStartTime: fineChanged ? fineStart : undefined,
        customFinePerMinute: fineChanged ? finePerMin : undefined,
        customFineCap: fineChanged ? fineCap : undefined,
      });
    }

    setEditingActionId(null);
    setEditActionError('');
  };

  const resetBuiltInAction = (actionId: BuiltInActionId) => {
    const currentPerm = getPermissionOrDefault(actionId);
    onUpdatePermission(actionId, {
      actionId: currentPerm.actionId,
      allowedTeams: currentPerm.allowedTeams,
      mode: currentPerm.mode,
      allowedMemberIds: currentPerm.allowedMemberIds,
      verificationMode: currentPerm.verificationMode,
      enabled: currentPerm.enabled,
    });
    setEditingActionId(null);
    setEditActionError('');
  };

  return (
    <div className="min-h-full pastel-canvas pb-14">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b-2 border-[#FCE7F3]">
        <div className="max-w-6xl mx-auto px-3.5 @tablet:px-6 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-2.5 @tablet:gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="font-display font-bold text-sm @tablet:text-lg text-[#4A2511] flex items-center gap-2 min-w-0">
              <span className="truncate">
                {adminRole === 'creator'
                  ? 'ระบบจัดการผู้สร้าง (Creator · สิทธิ์เต็ม Admin)'
                  : 'ผู้จัดการ'}
              </span>
              {adminRole === 'creator' && (
                <span className="px-2 py-0.5 rounded-lg bg-[#FEF3C7] border border-[#FCD34D] text-[#B45309] text-[10px] @tablet:text-xs font-bold shrink-0">
                  ผู้สร้าง
                </span>
              )}
            </h1>
            <p className="text-[11px] @tablet:text-xs text-[#7C4D33] tabular-nums truncate">
              เวลาในระบบ: {clock.dayName} {clock.thaiDateDisplay}
              {(() => {
                const hb = getHolidayBannerInfo(clock, settings);
                return hb ? ` ${hb.shortTag}` : '';
              })()} · {clock.timeWithSeconds} น.
              {clock.isMocked ? ' (กำลังจำลองเวลา)' : ' (เวลาจริง)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {deviceSwitcherSlot}

            {onCreateOffHoursOtp && (
              <button
                type="button"
                onClick={() => setOtpQuickModalOpen(true)}
                className="min-h-[40px] px-3 py-1.5 rounded-2xl bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#A5B4FC] text-[#3730A3] font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                title="สุ่มเลข 4 ตัวให้คนขับรถหรือผู้ใช้งานนอกเวลางานทางไกล"
              >
                <Dices className="w-4 h-4 text-[#4338CA]" />
                <span>เลขสุ่มนอกเวลางาน</span>
              </button>
            )}

            {birthdayCelebrants.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenBirthdayCake(birthdayCelebrants[0].cakeKey)}
                className="min-h-[40px] pl-2 pr-2.5 @tablet:pr-3.5 py-1 rounded-2xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] inline-flex items-center gap-2 cursor-pointer transition-colors"
                title="วันนี้มีน้องเกิด! แตะเพื่อดูเค้กวันเกิด"
              >
                <div className="w-7 h-7 @tablet:w-8 @tablet:h-8 shrink-0">
                  <BirthdayCakeSvg
                    design={
                      birthdayCakes[birthdayCelebrants[0].cakeKey] ?? createDefaultWhiteCake()
                    }
                    age={birthdayCelebrants[0].age}
                  />
                </div>
                <span className="hidden @tablet:inline font-display font-semibold text-xs text-[#9D174D] whitespace-nowrap">
                  วันนี้วันเกิด {birthdayCelebrants.map((c) => `${c.member.nickname} (${c.age} ปี)`).join(' & ')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3.5 @tablet:px-4 py-2 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-xs @tablet:text-sm inline-flex items-center gap-1.5 @tablet:gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>กลับหน้าเด็ก</span>
            </button>
          </div>
        </div>

        {/* Admin Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-3.5 @tablet:px-6 pb-3 flex items-center gap-1.5 overflow-x-auto">
          {tabs.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            const pendingCount =
              id === 'caregivers'
                ? caregiverLeaves.filter((l) => l.status === 'pending').length
                : id === 'driving_ot'
                ? drivingOtLogs.filter((l) => l.status === 'pending').length +
                  drivingOtRedemptions.filter((r) => r.status === 'pending').length
                : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[40px] px-3.5 @tablet:px-4 py-2 rounded-xl text-xs @tablet:text-sm font-display font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#4A2511] text-white'
                    : 'bg-[#FDF2F8] text-[#7C4D33] hover:text-[#4A2511] hover:bg-[#FCE7F3]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
                {pendingCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                      active ? 'bg-[#FB923C] text-white' : 'bg-[#EA580C] text-white'
                    }`}
                  >
                    รออนุมัติ {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3.5 @tablet:px-6 pt-5 @tablet:pt-6 space-y-5 @tablet:space-y-6">
        {/* ================= TAB 1: SCHEDULE, MOCK TIME & PENALTIES ================= */}
        {activeTab === 'schedule' && (
          <div className="space-y-5 @tablet:space-y-6">
            {/* Festival Theme & Background Selector Card */}
            {(() => {
              const currentOverride: FestivalThemeOverride =
                settings.festivalThemeOverride ?? 'auto';
              const resolvedFest = resolveActiveBearFestival(clock.dateKey, currentOverride);
              const upcomingFestivals = getUpcomingFestivalsPreview(clock.dateKey);
              const normalTheme = getFestivalThemeById('normal');

              return (
                <section
                  className="bg-white border-2 rounded-3xl p-4 @tablet:p-6 space-y-4"
                  style={{ borderColor: resolvedFest.theme.palette.cardBorderHex }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
                        <Sparkles
                          className="w-5 h-5 shrink-0"
                          style={{ color: resolvedFest.theme.palette.primaryTextHex }}
                        />
                        <span>ธีมเทศกาลหน้าแรก &amp; สีพื้นหลัง (เลือกก่อนวันเทศกาลได้)</span>
                      </h2>
                      <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
                        กำลังแสดง:{' '}
                        <strong className="text-[#4A2511]">
                          {resolvedFest.theme.emoji} {resolvedFest.theme.name}
                        </strong>{' '}
                        ·{' '}
                        {resolvedFest.isManualOverride
                          ? 'เลือกเปิดธีมล่วงหน้า (ซิงก์ทุกเครื่อง)'
                          : 'โหมดอัตโนมัติตามวันจริง'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings((prev) => ({ ...prev, festivalThemeOverride: 'auto' }))
                      }
                      className={`min-h-[40px] px-3.5 py-2 rounded-2xl text-xs font-display font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                        currentOverride === 'auto'
                          ? 'text-white border-transparent'
                          : 'bg-[#FDF2F8] hover:bg-[#FCE7F3] text-[#4A2511] border-[#FBCFE8]'
                      }`}
                      style={
                        currentOverride === 'auto'
                          ? { backgroundColor: resolvedFest.theme.palette.primaryBgHex }
                          : undefined
                      }
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        อัตโนมัติ (วันนี้: {resolvedFest.autoTheme.emoji}{' '}
                        {resolvedFest.autoTheme.shortName})
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 @tablet:grid-cols-3 @desktop:grid-cols-4 gap-2">
                    {upcomingFestivals.map(({ theme, statusLabel }) => {
                      const active =
                        currentOverride === theme.id ||
                        (currentOverride === 'auto' && resolvedFest.autoTheme.id === theme.id);
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings((prev) => ({
                              ...prev,
                              festivalThemeOverride: theme.id,
                            }))
                          }
                          className={`p-2.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2.5 bg-white hover:shadow-xs ${
                            active ? 'ring-2 ring-offset-1' : ''
                          }`}
                          style={{
                            borderColor: active
                              ? theme.palette.primaryBgHex
                              : theme.palette.cardBorderHex,
                            ['--tw-ring-color' as string]: active
                              ? theme.palette.primaryBgHex
                              : undefined,
                          }}
                        >
                          <div
                            className="w-10 h-10 rounded-xl border flex items-center justify-center text-lg shrink-0 relative overflow-hidden"
                            style={{
                              background: theme.palette.canvasGradient,
                              borderColor: theme.palette.cardBorderHex,
                            }}
                          >
                            <span>{theme.emoji}</span>
                            <span
                              className="absolute bottom-0 inset-x-0 h-1.5"
                              style={{ backgroundColor: theme.palette.primaryBgHex }}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-display font-bold text-xs text-[#4A2511] truncate">
                              {theme.shortName}
                            </div>
                            <div className="text-[11px] text-[#7C4D33] truncate">
                              {statusLabel}
                            </div>
                          </div>
                          {active && (
                            <Check
                              className="w-4 h-4 shrink-0"
                              style={{ color: theme.palette.primaryTextHex }}
                            />
                          )}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          festivalThemeOverride: 'normal',
                        }))
                      }
                      className={`p-2.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-2.5 bg-white hover:shadow-xs ${
                        currentOverride === 'normal' ? 'ring-2 ring-offset-1' : ''
                      }`}
                      style={{
                        borderColor:
                          currentOverride === 'normal'
                            ? normalTheme.palette.primaryBgHex
                            : normalTheme.palette.cardBorderHex,
                        ['--tw-ring-color' as string]:
                          currentOverride === 'normal'
                            ? normalTheme.palette.primaryBgHex
                            : undefined,
                      }}
                    >
                      <div
                        className="w-10 h-10 rounded-xl border flex items-center justify-center text-lg shrink-0 relative overflow-hidden"
                        style={{
                          background: normalTheme.palette.canvasGradient,
                          borderColor: normalTheme.palette.cardBorderHex,
                        }}
                      >
                        <span>{normalTheme.emoji}</span>
                        <span
                          className="absolute bottom-0 inset-x-0 h-1.5"
                          style={{ backgroundColor: normalTheme.palette.primaryBgHex }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-display font-bold text-xs text-[#4A2511] truncate">
                          ชุดประจำวัน
                        </div>
                        <div className="text-[11px] text-[#7C4D33] truncate">ธีมสีบ้านปกติ</div>
                      </div>
                      {currentOverride === 'normal' && (
                        <Check
                          className="w-4 h-4 shrink-0"
                          style={{ color: normalTheme.palette.primaryTextHex }}
                        />
                      )}
                    </button>
                  </div>
                </section>
              );
            })()}

            {/* Mock Time Simulator Card */}
            <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
                    <Clock className="w-5 h-5 text-[#DB2777] shrink-0" />
                    <span>แถบจำลองเวลา (Mock Time) สำหรับทดสอบปุ่มคำสั่ง</span>
                  </h2>
                  <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
                    เปิดโหมดจำลองเวลาเพื่อทดสอบการแสดงผลของปุ่มอัตโนมัติในทุกช่วงเวลาและทุกวัน
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#FDF2F8] border border-[#FBCFE8]">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        mockTime: { ...prev.mockTime, enabled: false },
                      }))
                    }
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      !settings.mockTime.enabled
                        ? 'bg-[#F472B6] text-white'
                        : 'text-[#7C4D33] hover:text-[#4A2511]'
                    }`}
                  >
                    เวลาจริง
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        mockTime: { ...prev.mockTime, enabled: true },
                      }))
                    }
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-display font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      settings.mockTime.enabled
                        ? 'bg-[#F472B6] text-white'
                        : 'text-[#7C4D33] hover:text-[#4A2511]'
                    }`}
                  >
                    เปิดจำลองเวลา
                  </button>
                </div>
              </div>

              {/* Date + Day of week + Time Picker */}
              <div className="grid grid-cols-1 @desktop:grid-cols-3 gap-4 pt-2 border-t border-[#FCE7F3]">
                <div>
                  <label
                    htmlFor="mock-date-input"
                    className="block text-xs font-semibold text-[#7C4D33] mb-2"
                  >
                    เลือกวันที่จำลอง (คำนวณนักขัตฤกษ์/หยุดยาวอัตโนมัติ)
                  </label>
                  <input
                    id="mock-date-input"
                    type="date"
                    value={settings.mockTime.dateString || clock.dateKey}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) return;
                      const [y, m, d] = val.split('-').map(Number);
                      const picked = new Date(y, m - 1, d, 12, 0, 0);
                      onUpdateSettings((prev) => ({
                        ...prev,
                        mockTime: {
                          ...prev.mockTime,
                          enabled: true,
                          dateString: val,
                          dayOfWeek: picked.getDay(),
                        },
                      }));
                    }}
                    className="w-full h-11 px-3 rounded-xl border-2 border-[#FCE7F3] bg-[#FDF2F8]/50 font-mono font-semibold text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                  />
                  <p className="text-[11px] text-[#DB2777] font-medium mt-1.5">
                    ปฏิทินตรวจพบ: {clock.calendarInfo.badgeText}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#7C4D33] mb-2">
                    หรือเลือกวันในสัปดาห์
                  </label>
                  <div className="grid grid-cols-7 gap-1">
                    {THAI_DAY_SHORT.map((dayLabel, idx) => {
                      const active = settings.mockTime.enabled && clock.dayOfWeek === idx;
                      return (
                        <button
                          key={dayLabel}
                          type="button"
                          onClick={() =>
                            onUpdateSettings((prev) => ({
                              ...prev,
                              mockTime: {
                                ...prev.mockTime,
                                enabled: true,
                                dateString: '',
                                dayOfWeek: idx,
                              },
                            }))
                          }
                          className={`min-h-[42px] rounded-xl text-xs font-display font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#F472B6] text-white'
                              : 'bg-[#FFFBEB] border border-[#FDE68A] text-[#4A2511] hover:bg-[#FEF3C7]'
                          }`}
                        >
                          {dayLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="mock-time-input"
                    className="block text-xs font-semibold text-[#7C4D33] mb-2"
                  >
                    กำหนดเวลาจำลอง (ชั่วโมง:นาที)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="mock-time-input"
                      type="time"
                      value={`${pad2(settings.mockTime.hour)}:${pad2(settings.mockTime.minute)}`}
                      onChange={(e) => {
                        const [h, m] = e.target.value.split(':').map(Number);
                        if (!Number.isFinite(h) || !Number.isFinite(m)) return;
                        onUpdateSettings((prev) => ({
                          ...prev,
                          mockTime: { ...prev.mockTime, enabled: true, hour: h, minute: m },
                        }));
                      }}
                      className="h-11 px-3 rounded-xl border-2 border-[#FCE7F3] bg-[#FDF2F8]/50 font-mono font-semibold text-base text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                    />
                    <input
                      type="range"
                      min={0}
                      max={1439}
                      step={5}
                      value={settings.mockTime.hour * 60 + settings.mockTime.minute}
                      onChange={(e) => {
                        const total = Number(e.target.value);
                        onUpdateSettings((prev) => ({
                          ...prev,
                          mockTime: {
                            ...prev.mockTime,
                            enabled: true,
                            hour: Math.floor(total / 60),
                            minute: total % 60,
                          },
                        }));
                      }}
                      className="flex-1 accent-[#F472B6] cursor-pointer"
                      aria-label="เลื่อนเวลาจำลอง"
                    />
                  </div>
                </div>
              </div>

              {/* Quick Time Presets */}
              <div>
                <p className="text-xs font-semibold text-[#7C4D33] mb-2">
                  ทางลัดทดสอบทุกช่วงเวลา ทั้งวันธรรมดา เสาร์ อาทิตย์ วันนักขัตฤกษ์ และวันหยุดยาว:
                </p>
                <div className="flex flex-wrap gap-2">
                  {MOCK_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          dayMode: 'auto',
                          mockTime: {
                            enabled: true,
                            dateString: preset.dateString,
                            dayOfWeek: preset.dayOfWeek,
                            hour: preset.hour,
                            minute: preset.minute,
                          },
                        }))
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#FBCFE8] text-xs font-medium text-[#4A2511] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Day Mode & Holiday Auto-Calendar + Late Cutoff */}
            <div className="grid grid-cols-1 @desktop:grid-cols-2 gap-5 @tablet:gap-6">
              <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 space-y-4">
                <div>
                  <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511]">
                    โหมดคำนวณวัน (อัตโนมัติ / วันหยุดยาว)
                  </h2>
                  <p className="text-xs text-[#7C4D33] mt-0.5">
                    โหมดอัตโนมัติจะแยกวันธรรมดา (ยกเว้นวันนักขัตฤกษ์/ชดเชย), เสาร์ Free Day, อาทิตย์ และวันหยุดยาว พร้อมคำนวณคืนสุดท้ายก่อนเปิดเรียนให้เอง
                  </p>
                </div>

                <div className="grid grid-cols-2 @tablet:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings((prev) => ({ ...prev, dayMode: 'auto' }))}
                    className={`min-h-[48px] px-3 py-2 rounded-2xl text-xs @tablet:text-sm font-display font-semibold border-2 transition-colors cursor-pointer ${
                      settings.dayMode === 'auto'
                        ? 'bg-[#F472B6] border-[#F472B6] text-white'
                        : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:bg-[#FDF2F8]'
                    }`}
                  >
                    อัตโนมัติ (ปฏิทินไทย)
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings((prev) => ({ ...prev, dayMode: 'school' }))}
                    className={`min-h-[48px] px-3 py-2 rounded-2xl text-xs @tablet:text-sm font-display font-semibold border-2 transition-colors cursor-pointer ${
                      settings.dayMode === 'school'
                        ? 'bg-[#059669] border-[#059669] text-white'
                        : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:bg-[#ECFDF5]'
                    }`}
                  >
                    บังคับวันไปโรงเรียน
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings((prev) => ({ ...prev, dayMode: 'holiday' }))}
                    className={`min-h-[48px] px-3 py-2 rounded-2xl text-xs @tablet:text-sm font-display font-semibold border-2 transition-colors cursor-pointer ${
                      settings.dayMode === 'holiday'
                        ? 'bg-[#F472B6] border-[#F472B6] text-white'
                        : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:bg-[#FDF2F8]'
                    }`}
                  >
                    บังคับวันหยุด
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings((prev) => ({ ...prev, dayMode: 'normal' }))}
                    className={`min-h-[48px] px-3 py-2 rounded-2xl text-xs @tablet:text-sm font-display font-semibold border-2 transition-colors cursor-pointer ${
                      settings.dayMode === 'normal'
                        ? 'bg-[#F472B6] border-[#F472B6] text-white'
                        : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:bg-[#FDF2F8]'
                    }`}
                  >
                    บังคับ จ.–อา. ปกติ
                  </button>
                </div>

                {settings.dayMode === 'auto' && (
                  <div className="space-y-3 pt-2 border-t border-[#FCE7F3]">
                    <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-3.5 text-xs text-[#4A2511]">
                      <div className="font-semibold">
                        ผลคำนวณวันปัจจุบัน ({clock.dayName} {clock.thaiDateDisplay}):{' '}
                        <span className="text-[#DB2777]">{clock.calendarInfo.badgeText}</span>
                      </div>
                      <p className="text-[#7C4D33] mt-1">
                        เมื่อตรงวันหยุดนักขัตฤกษ์หรือวันหยุดยาว ระบบจะใช้เงื่อนไขพี่เลี้ยงด้านล่าง และคืนก่อนเปิดเรียนจะเปิดปุ่มเตรียมชุด 18:15–20:20 น. พร้อมลงทะเบียนขอขยายเวลา 20:30–20:45 น. (คืนมือถือไม่เกิน 22:45 น.) อัตโนมัติ
                      </p>
                    </div>

                    <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings((prev) => ({ ...prev, autoHolidayHasCaretaker: true }))
                        }
                        className={`p-3 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                          settings.autoHolidayHasCaretaker
                            ? 'bg-[#FDF2F8] border-[#F472B6]'
                            : 'bg-white border-[#FCE7F3] hover:bg-[#FFFBEB]'
                        }`}
                      >
                        <div className="font-display font-semibold text-xs @tablet:text-sm text-[#4A2511]">
                          วันหยุด: มีพี่เลี้ยงอยู่
                        </div>
                        <div className="text-[11px] text-[#7C4D33] mt-0.5">
                          ขอขยายเวลา 20:30–20:45 น. · คืนไม่เกิน 22:45 น.
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings((prev) => ({ ...prev, autoHolidayHasCaretaker: false }))
                        }
                        className={`p-3 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                          !settings.autoHolidayHasCaretaker
                            ? 'bg-[#FDF2F8] border-[#F472B6]'
                            : 'bg-white border-[#FCE7F3] hover:bg-[#FFFBEB]'
                        }`}
                      >
                        <div className="font-display font-semibold text-xs @tablet:text-sm text-[#4A2511]">
                          วันหยุด: ไม่มีพี่เลี้ยง
                        </div>
                        <div className="text-[11px] text-[#7C4D33] mt-0.5">
                          ขอขยายเวลา 20:30–20:45 น. · คืนไม่เกิน 22:45 น.
                        </div>
                      </button>
                    </div>

                    {/* Custom School Breaks / Special Holidays */}
                    <div className="pt-2 border-t border-[#FCE7F3] space-y-2.5">
                      <p className="text-xs font-semibold text-[#7C4D33]">
                        เพิ่มวันหยุดพิเศษ / ช่วงปิดเทอม (เพื่อให้นับเป็นวันหยุดยาวอัตโนมัติ):
                      </p>
                      <form onSubmit={handleAddCustomHoliday} className="grid grid-cols-1 @tablet:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={holidayNameInput}
                          onChange={(e) => setHolidayNameInput(e.target.value)}
                          placeholder="ชื่อวันหยุด เช่น ปิดเทอม"
                          className="h-10 px-3 rounded-xl border border-[#FBCFE8] text-xs text-[#4A2511]"
                        />
                        <input
                          type="date"
                          value={holidayStartInput}
                          onChange={(e) => setHolidayStartInput(e.target.value)}
                          aria-label="วันเริ่มต้น"
                          className="h-10 px-2.5 rounded-xl border border-[#FBCFE8] font-mono text-xs text-[#4A2511]"
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="date"
                            value={holidayEndInput}
                            onChange={(e) => setHolidayEndInput(e.target.value)}
                            aria-label="วันสิ้นสุด"
                            className="flex-1 min-w-0 h-10 px-2.5 rounded-xl border border-[#FBCFE8] font-mono text-xs text-[#4A2511]"
                          />
                          <button
                            type="submit"
                            className="h-10 px-3 rounded-xl bg-[#F472B6] hover:bg-[#EC4899] text-white text-xs font-semibold cursor-pointer shrink-0"
                          >
                            เพิ่ม
                          </button>
                        </div>
                      </form>

                      {settings.customHolidays.length > 0 && (
                        <div className="space-y-1.5">
                          {settings.customHolidays.map((h) => (
                            <div
                              key={h.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FDF2F8] text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-[#4A2511]">{h.name}</span>
                                <span className="ml-2 font-mono text-[#7C4D33]">
                                  {h.startDate}
                                  {h.endDate !== h.startDate ? ` ถึง ${h.endDate}` : ''}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomHoliday(h.id)}
                                aria-label="ลบวันหยุดพิเศษ"
                                className="text-[#BE123C] hover:underline font-semibold cursor-pointer shrink-0"
                              >
                                ลบ
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {settings.dayMode === 'holiday' && (
                  <div className="space-y-2 pt-2 border-t border-[#FCE7F3]">
                    <p className="text-xs font-semibold text-[#7C4D33]">
                      ระบุเงื่อนไขย่อยของวันหยุด (บังคับใช้ทันที):
                    </p>
                    {(
                      [
                        {
                          id: 'with_caretaker',
                          title: 'มีพี่เลี้ยงอยู่',
                          desc: 'ลงทะเบียนขอขยายเวลาทำการบ้าน 20:30–20:45 น. · คืนมือถือไม่เกิน 22:45 น.',
                        },
                        {
                          id: 'no_caretaker',
                          title: 'ไม่มีพี่เลี้ยง',
                          desc: 'ลงทะเบียนขอขยายเวลาทำการบ้าน 20:30–20:45 น. · คืนมือถือไม่เกิน 22:45 น.',
                        },
                        {
                          id: 'last_night',
                          title: 'คืนสุดท้ายก่อนเปิดเรียน',
                          desc: 'รีดผ้าตรวจชุด 18:15–20:20 น. · ขอขยายเวลา 20:30–20:45 น. · คืนไม่เกิน 22:45 น.',
                        },
                      ] as { id: HolidaySubMode; title: string; desc: string }[]
                    ).map((opt) => {
                      const selected = settings.holidaySubMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings((prev) => ({ ...prev, holidaySubMode: opt.id }))
                          }
                          className={`w-full p-3.5 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#FDF2F8] border-[#F472B6]'
                              : 'bg-white border-[#FCE7F3] hover:bg-[#FFFBEB]'
                          }`}
                        >
                          <div className="font-display font-semibold text-sm text-[#4A2511]">
                            {opt.title}
                          </div>
                          <div className="text-xs text-[#7C4D33] mt-0.5">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* School Late Cutoff Settings (Junior & Senior) */}
                <div className="pt-3 border-t border-[#FCE7F3] space-y-3">
                  <div>
                    <div className="font-display font-semibold text-sm text-[#4A2511]">
                      เวลาเริ่มปรับเงินปุ่มไปโรงเรียน (แก้ไขแยกได้ทุกคำสั่งที่แท็บสิทธิ์ปุ่มคำสั่ง)
                    </div>
                    <p className="text-xs text-[#7C4D33]">
                      เด็กเล็กเริ่มปรับ {resolveBuiltInFineConfig('go_school_junior', permissions['go_school_junior']).startTime} น. (เพดาน 20 บ.) · เด็กโตเริ่มปรับ {resolveBuiltInFineConfig('go_school_senior', permissions['go_school_senior']).startTime} น. (เพดาน 50 บ.)
                    </p>
                  </div>
                  <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A]">
                      <label htmlFor="school-cutoff-junior" className="text-xs font-semibold text-[#4A2511]">
                        เด็กเล็กเริ่มปรับตั้งแต่
                      </label>
                      <input
                        id="school-cutoff-junior"
                        type="time"
                        value={resolveBuiltInFineConfig('go_school_junior', permissions['go_school_junior']).startTime}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          const curr = getPermissionOrDefault('go_school_junior');
                          const resolvedPenalty =
                            curr.customPenaltyType && curr.customPenaltyType !== 'none'
                              ? curr.customPenaltyType
                              : 'money';
                          onUpdatePermission('go_school_junior', {
                            ...curr,
                            customFineEnabled: true,
                            customPenaltyType: resolvedPenalty,
                            customFineStartTime: val,
                          });
                          onUpdateSettings((prev) => ({
                            ...prev,
                            schoolJuniorCutoff: addMinutesToHHMM(val, -1),
                          }));
                        }}
                        className="h-9 px-2.5 rounded-xl border border-[#FBCFE8] bg-white font-mono font-semibold text-sm text-[#4A2511]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#FDF2F8] border border-[#FBCFE8]">
                      <label htmlFor="school-cutoff-senior" className="text-xs font-semibold text-[#4A2511]">
                        เด็กโตเริ่มปรับตั้งแต่
                      </label>
                      <input
                        id="school-cutoff-senior"
                        type="time"
                        value={resolveBuiltInFineConfig('go_school_senior', permissions['go_school_senior']).startTime}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          const curr = getPermissionOrDefault('go_school_senior');
                          const resolvedPenalty =
                            curr.customPenaltyType && curr.customPenaltyType !== 'none'
                              ? curr.customPenaltyType
                              : 'money';
                          onUpdatePermission('go_school_senior', {
                            ...curr,
                            customFineEnabled: true,
                            customPenaltyType: resolvedPenalty,
                            customFineStartTime: val,
                          });
                          onUpdateSettings((prev) => ({
                            ...prev,
                            schoolSeniorCutoff: addMinutesToHHMM(val, -1),
                          }));
                        }}
                        className="h-9 px-2.5 rounded-xl border border-[#FBCFE8] bg-white font-mono font-semibold text-sm text-[#4A2511]"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Penalty Management: งด Free Day วันเสาร์ */}
              <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 space-y-4">
                <div>
                  <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-[#BE123C] shrink-0" />
                    <span>บทลงโทษ &quot;งด Free Day วันเสาร์&quot;</span>
                  </h2>
                  <p className="text-xs text-[#7C4D33] mt-0.5">
                    แตะเลือกเด็กที่ทำผิดกติกาช่วง จ.–ศ. เพื่อติดหรือปลดป้ายงด Free Day ในวันเสาร์
                  </p>
                </div>

                <div className="grid grid-cols-2 @tablet:grid-cols-3 gap-2 max-h-[320px] overflow-y-auto pr-1">
                  {members.map((kid) => {
                    const active = kid.noFreeDayPenalty;
                    return (
                      <button
                        key={kid.id}
                        type="button"
                        onClick={() =>
                          onUpdateMember(kid.id, {
                            noFreeDayPenalty: !active,
                            penaltyNote: !active ? 'ทำผิดกติกา จ.–ศ.' : undefined,
                          })
                        }
                        className={`min-h-[52px] p-2.5 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FFF1F2] border-[#FB7185] text-[#9F1239]'
                            : 'bg-white border-[#FCE7F3] text-[#4A2511] hover:bg-[#FDF2F8]'
                        }`}
                      >
                        <div className="font-display font-bold text-sm truncate">
                          {kid.nickname}
                        </div>
                        <div className="text-[11px] truncate opacity-80">
                          {active ? 'ติดโทษงด Free Day' : TEAM_META[kid.team].shortName}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ================= TAB 2: ACTION PERMISSIONS ================= */}
        {activeTab === 'permissions' && (
          <section className="space-y-4">
            <div className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511]">
                    ตั้งค่าปุ่มคำสั่ง &amp; สิทธิ์ผู้มีสิทธิ์กด ({allActionDefinitions.length} ปุ่ม)
                  </h2>
                  <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
                    เพิ่มปุ่มคำสั่งใหม่ ส่งออกเป็น Excel เพื่อแก้ไขชื่อปุ่มกับรายชื่อคนกด หรือนำเข้าทีเดียวเป็นชุดได้เลย
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full @tablet:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={handleExportActionButtonsExcel}
                    className="flex-1 @tablet:flex-none justify-center min-h-[42px] px-3.5 py-2 rounded-2xl bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FDE68A] text-[#4A2511] font-display font-semibold text-xs @tablet:text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-[#B45309]" />
                    <span>ส่งออก Excel ปุ่มคำสั่ง</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => actionExcelInputRef.current?.click()}
                    className="flex-1 @tablet:flex-none justify-center min-h-[42px] px-3.5 py-2 rounded-2xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-[#9D174D] font-display font-semibold text-xs @tablet:text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4 text-[#DB2777]" />
                    <span>นำเข้า Excel เป็นชุด</span>
                  </button>

                  <input
                    ref={actionExcelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleSelectActionButtonsExcel}
                    className="hidden"
                    aria-label="เลือกไฟล์ Excel ปุ่มคำสั่งเพื่อนำเข้าเป็นชุด"
                  />

                  <button
                    type="button"
                    onClick={() => setAddCustomActionOpen(true)}
                    className="w-full @tablet:w-auto justify-center min-h-[42px] px-4 py-2 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-xs @tablet:text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>เพิ่มปุ่มคำสั่งใหม่</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FFFBEB]/80 border border-[#FDE68A]/80 px-3.5 py-2.5 text-xs text-[#7C4D33] flex flex-wrap items-center gap-x-2 gap-y-1">
                <FileSpreadsheet className="w-4 h-4 text-[#B45309] shrink-0" />
                <span>
                  รูปแบบ Excel แบบเร็ว: ใช้แค่ 2 คอลัมน์ <strong className="text-[#4A2511]">ชื่อปุ่ม</strong> และ{' '}
                  <strong className="text-[#4A2511]">ผู้มีสิทธิ์กด</strong> (ใส่ชื่อเล่นคั่นด้วย , เช่น เสือ, โบว์, กวาง หรือพิมพ์ ทุกคน / พี่ใหญ่ / พี่โต / น้องเล็ก / ผู้ชาย / ผู้หญิง) ก็นำเข้าเป็นชุดได้ทันที
                </span>
              </div>

              {/* Inline Status Message */}
              {actionExcelStatus && (
                <div
                  role="status"
                  className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium border ${
                    actionExcelStatus.type === 'success'
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                      : 'bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]'
                  }`}
                >
                  {actionExcelStatus.text}
                </div>
              )}

              {/* Inline Batch Import Confirmation Preview */}
              {pendingActionBatch && (
                <div className="bg-[#FDF2F8] border-2 border-[#F9A8D4] rounded-2xl p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display font-bold text-sm text-[#4A2511]">
                        ตรวจสอบรายการปุ่มคำสั่งก่อนนำเข้า: {pendingActionBatch.fileName}
                      </p>
                      <p className="text-xs text-[#7C4D33] mt-0.5 tabular-nums">
                        ชีต &quot;{pendingActionBatch.sheetName}&quot; · ทั้งหมด {pendingActionBatch.rows.length} แถว
                        {pendingActionBatch.createCount > 0 && ` · สร้างปุ่มใหม่ ${pendingActionBatch.createCount} ปุ่ม`}
                        {pendingActionBatch.updateCount > 0 && ` · อัปเดตสิทธิ์ ${pendingActionBatch.updateCount} ปุ่ม`}
                      </p>
                    </div>
                    {pendingActionBatch.unknownNamesCount > 0 && (
                      <span className="px-2.5 py-1 rounded-xl bg-[#FEF9C3] border border-[#FACC15] text-[11px] font-semibold text-[#854D0E]">
                        มีรายชื่อที่ไม่พบในระบบ {pendingActionBatch.unknownNamesCount} ชื่อ (จะข้ามชื่อนั้นอัตโนมัติ)
                      </span>
                    )}
                  </div>

                  {/* Scrollable Preview Table */}
                  <div className="max-h-[240px] overflow-y-auto rounded-xl border border-[#FBCFE8] bg-white">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-[#FDF2F8] border-b border-[#FCE7F3] text-[#7C4D33]">
                        <tr>
                          <th className="py-2 px-3">ชื่อปุ่ม</th>
                          <th className="py-2 px-3 whitespace-nowrap">การดำเนินการ</th>
                          <th className="py-2 px-3">ผู้มีสิทธิ์กดที่ตรวจพบ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FCE7F3]">
                        {pendingActionBatch.rows.map((row) => (
                          <tr key={`${row.actionId}-${row.rowNumber}`}>
                            <td className="py-2 px-3 font-display font-semibold text-[#4A2511] whitespace-nowrap">
                              {row.emoji} {row.label}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {row.kind === 'create_custom' ? (
                                <span className="px-2 py-0.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] font-semibold">
                                  สร้างปุ่มใหม่
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] font-semibold">
                                  อัปเดตสิทธิ์
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-[#4A2511]">
                              <div>{row.resolvedSummary}</div>
                              {row.unknownNames.length > 0 && (
                                <div className="text-[11px] text-[#B45309] mt-0.5">
                                  ไม่พบชื่อ: {row.unknownNames.join(', ')}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#FBCFE8]">
                    <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white border border-[#FBCFE8]">
                      <button
                        type="button"
                        onClick={() => setActionBatchReplaceCustom(false)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          !actionBatchReplaceCustom
                            ? 'bg-[#F472B6] text-white'
                            : 'text-[#7C4D33]'
                        }`}
                      >
                        เพิ่ม/อัปเดตต่อจากเดิม
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionBatchReplaceCustom(true)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          actionBatchReplaceCustom
                            ? 'bg-[#F472B6] text-white'
                            : 'text-[#7C4D33]'
                        }`}
                      >
                        แทนที่ปุ่มที่สร้างเพิ่มทั้งหมด
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingActionBatch(null)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-white border border-[#FCE7F3] text-xs font-semibold text-[#7C4D33] cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmActionButtonsBatch}
                        className="min-h-[38px] px-4 rounded-xl bg-[#4A2511] hover:bg-[#3A1B0C] text-white text-xs font-display font-semibold cursor-pointer"
                      >
                        ยืนยันนำเข้าเป็นชุด ({pendingActionBatch.rows.length} ปุ่ม)
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Mode Switcher Capsule matching Kid Zone: วันไปโรงเรียน · วันหยุด · วันหยุดสุดสัปดาห์ */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-2 rounded-2xl bg-white border-2 border-[#B7E4CE]">
              <div
                role="group"
                aria-label="เลือกโหมดปุ่มคำสั่ง"
                className="inline-flex flex-wrap items-center p-1 rounded-full bg-[#E6F4ED] border border-[#B7E4CE] gap-0.5"
              >
                {ACTION_SETTINGS_ZONE_LIST.map((zoneMeta) => {
                  const zoneDefs = actionsByZone[zoneMeta.id];
                  const enabledCount = zoneDefs.filter(isActionEnabled).length;
                  const active = actionZoneFilter === zoneMeta.id;
                  return (
                    <button
                      key={zoneMeta.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActionZoneFilter(zoneMeta.id)}
                      className={`min-h-[34px] px-3 @tablet:px-4 py-1.5 rounded-full text-xs @tablet:text-[13px] font-display inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#0E5A44] text-white font-bold shadow-xs'
                          : 'bg-[#E6F4ED] text-[#0E5A44]/75 hover:text-[#0E5A44] font-semibold'
                      }`}
                    >
                      <span>{zoneMeta.shortLabel}</span>
                      <span className="opacity-85 font-mono text-[11px]">
                        ({enabledCount}/{zoneDefs.length})
                      </span>
                    </button>
                  );
                })}
              </div>
              <span className="px-3 py-1 rounded-xl text-xs font-display font-semibold border bg-[#E8F8F0] border-[#B7E4CE] text-[#0E5A44]">
                {activeScheduleMode === 'weekend'
                  ? 'โหมดปัจจุบัน: วันหยุดสุดสัปดาห์'
                  : activeScheduleMode === 'holiday'
                  ? 'โหมดปัจจุบัน: วันหยุด'
                  : 'โหมดปัจจุบัน: วันไปโรงเรียน'}
              </span>
            </div>

            {/* Selected Zone ONLY matching Kid Zone */}
            {(() => {
              const zoneMeta =
                ACTION_SETTINGS_ZONE_LIST.find((z) => z.id === actionZoneFilter) ??
                ACTION_SETTINGS_ZONE_LIST[0];
              const zoneDefs = actionsByZone[zoneMeta.id];
              const enabledCount = zoneDefs.filter(isActionEnabled).length;

              const renderAdminActionCard = (def: ActionDefinition) => {
                const actionId = def.id;
                const perm = getPermissionOrDefault(actionId);
                const isEnabled = isActionEnabled(def);
                const ruleDisplayTime = def.ruleWindowLabel || def.timeWindowLabel;
                const daySummaryLabel = def.scheduleDaysLabel
                  ? def.scheduleDaysLabel
                  : actionId === 'friday_phone'
                  ? 'เฉพาะวันศุกร์'
                  : zoneMeta.id === 'school'
                  ? 'ตามโหมดวันไปโรงเรียน'
                  : zoneMeta.id === 'weekend'
                  ? 'ตามโหมดวันหยุดสุดสัปดาห์'
                  : 'ตามโหมดวันหยุด';

                const fineSummaryLabel = def.fineConfig?.enabled
                  ? def.fineConfig.penaltyType === 'free_day'
                    ? `หักฟรีเดย์ตั้งแต่ ${def.fineConfig.startTime} น.`
                    : `ปรับ ${def.fineConfig.perMinute} บ./นาที ตั้งแต่ ${def.fineConfig.startTime} น.${
                        def.fineConfig.cap > 0 ? ` (เพดาน ${def.fineConfig.cap} บ.)` : ''
                      }`
                  : 'ไม่มีค่าปรับสาย';

                return (
                  <div
                    key={actionId}
                    className={`border-2 rounded-3xl overflow-hidden flex flex-col transition-all ${
                      !isEnabled
                        ? 'bg-slate-50 border-slate-200 opacity-80'
                        : 'bg-white border-[#B7E4CE] shadow-[0_6px_18px_rgba(14,90,68,0.06)]'
                    }`}
                  >
                    {/* Kid-Zone Style Header */}
                    <div
                      className={`px-4 py-3.5 border-b flex flex-wrap items-start justify-between gap-2.5 ${
                        !isEnabled
                          ? 'bg-slate-100 border-slate-200 text-slate-600'
                          : 'bg-[#E8F8F0] border-[#B7E4CE] text-[#1D2D26]'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isEnabled}
                            aria-label={`${isEnabled ? 'ปิด' : 'เปิด'}ใช้งานปุ่ม ${def.shortLabel}`}
                            onClick={() => handleToggleActionEnabled(def)}
                            className={`min-h-[28px] px-2.5 py-0.5 rounded-xl border text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                              isEnabled
                                ? 'bg-[#0E5A44] border-[#0E5A44] text-white hover:opacity-90'
                                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                                isEnabled
                                  ? 'bg-white border-white text-[#0E5A44]'
                                  : 'bg-white border-slate-400'
                              }`}
                            >
                              {isEnabled && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span>{isEnabled ? 'เปิดใช้งาน' : 'ปิดปุ่ม'}</span>
                          </button>
                          <h3 className="font-display font-bold text-base text-[#1D2D26]">
                            {def.label}
                          </h3>
                        </div>
                        <p className="text-xs font-semibold text-[#0E5A44] tabular-nums">
                          เวลากติกา: {ruleDisplayTime}
                          {def.isCustom ? ' · ปุ่มสร้างเพิ่ม' : ''}
                        </p>
                        {def.description && (
                          <p className="text-[11px] text-[#52645B] leading-snug">
                            {def.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            editingActionId === actionId
                              ? cancelEditAction()
                              : startEditAction(def)
                          }
                          aria-label={`แก้ไขรายละเอียดและเวลาของ ${def.shortLabel}`}
                          className={`min-h-[34px] px-2.5 rounded-xl border text-xs font-display font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            editingActionId === actionId
                              ? 'bg-[#0E5A44] border-[#0E5A44] text-white'
                              : 'bg-white hover:bg-[#FFFBEB] border-[#B7E4CE] text-[#0E5A44]'
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5 shrink-0" />
                          <span>แก้ไขเวลา/วัน/โทษ</span>
                        </button>

                        {def.isCustom &&
                          (confirmDeleteActionId === actionId ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteCustomAction(actionId);
                                  setConfirmDeleteActionId(null);
                                }}
                                className="min-h-[34px] px-2.5 rounded-xl bg-[#BE123C] text-white text-xs font-semibold cursor-pointer"
                              >
                                ลบ
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteActionId(null)}
                                className="min-h-[34px] px-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteActionId(actionId)}
                              aria-label={`ลบปุ่ม ${def.shortLabel}`}
                              className="min-h-[34px] min-w-[34px] rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-[#BE123C] flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ))}
                      </div>
                    </div>

                    <div className="p-4 space-y-3 bg-white flex-1">
                      {/* Quick Day + Penalty Summary Badges */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            editingActionId === actionId
                              ? cancelEditAction()
                              : startEditAction(def)
                          }
                          className="px-2.5 py-1 rounded-xl bg-[#F4FBF7] hover:bg-[#E6F4ED] border border-[#B7E4CE] text-[11px] font-display font-semibold text-[#0E5A44] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <CalendarDays className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                          <span>วัน: {daySummaryLabel}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            editingActionId === actionId
                              ? cancelEditAction()
                              : startEditAction(def)
                          }
                          className={`px-2.5 py-1 rounded-xl border text-[11px] font-display font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            def.fineConfig?.enabled
                              ? def.fineConfig.penaltyType === 'free_day'
                                ? 'bg-[#FFF1F2] hover:bg-[#FFE4E6] border-[#FDA4AF] text-[#9F1239]'
                                : 'bg-[#FFFBEB] hover:bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                              : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                          }`}
                        >
                          {def.fineConfig?.enabled && def.fineConfig.penaltyType === 'free_day' ? (
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Coins className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>ลงโทษ: {fineSummaryLabel}</span>
                        </button>
                      </div>

                      {/* Inline Edit Panel */}
                      {editingActionId === actionId && (
                        <div className="rounded-2xl bg-[#F4FBF7] border-2 border-[#6EE7B7] p-3.5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-xs text-[#0E5A44] inline-flex items-center gap-1.5">
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>ตั้งค่าเวลา · เลือกวัน · เลือกบทลงโทษ</span>
                            </span>
                            {!def.isCustom &&
                              (perm.customLabel ||
                                perm.customDescription ||
                                perm.customStartTime ||
                                perm.customEndTime ||
                                perm.customTimeWindowLabel ||
                                perm.customScheduleDays ||
                                perm.customFineEnabled !== undefined ||
                                perm.customPenaltyType !== undefined ||
                                perm.customFineStartTime ||
                                perm.customFinePerMinute !== undefined ||
                                perm.customFineCap !== undefined) && (
                                <button
                                  type="button"
                                  onClick={() => resetBuiltInAction(actionId as BuiltInActionId)}
                                  className="text-[11px] font-semibold text-[#9D174D] hover:underline inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>คืนค่าเริ่มต้น</span>
                                </button>
                              )}
                          </div>

                          <div className="space-y-2.5">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                                ชื่อปุ่มคำสั่ง
                              </label>
                              <input
                                type="text"
                                value={editActionLabel}
                                onChange={(e) => setEditActionLabel(e.target.value)}
                                maxLength={def.isCustom ? 80 : 100}
                                placeholder="ระบุชื่อปุ่มคำสั่ง"
                                className="w-full h-10 px-3 rounded-xl bg-white border border-[#B7E4CE] text-xs @tablet:text-sm text-[#1D2D26] focus:outline-none focus:border-[#0E5A44]"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                                รายละเอียด / ข้อความอธิบาย
                              </label>
                              <textarea
                                rows={2}
                                value={editActionDescription}
                                onChange={(e) => setEditActionDescription(e.target.value)}
                                maxLength={def.isCustom ? 160 : 200}
                                placeholder="ระบุรายละเอียดข้อความที่จะแสดงบนปุ่ม"
                                className="w-full px-3 py-2 rounded-xl bg-white border border-[#B7E4CE] text-xs text-[#1D2D26] focus:outline-none focus:border-[#0E5A44] resize-none"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                                  เวลาเปิดระบบให้กด
                                </label>
                                <input
                                  type="time"
                                  value={editActionStartTime}
                                  onChange={(e) => {
                                    const nextStart = e.target.value;
                                    setEditActionStartTime(nextStart);
                                    if (!def.isCustom && nextStart && editActionEndTime) {
                                      setEditActionTimeWindowLabel(
                                        `${nextStart}–${editActionEndTime} น.`
                                      );
                                    }
                                  }}
                                  className="w-full h-10 px-2.5 rounded-xl bg-white border border-[#B7E4CE] font-mono text-xs text-[#1D2D26] focus:outline-none focus:border-[#0E5A44]"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                                  เวลาปิดระบบปุ่ม
                                </label>
                                <input
                                  type="time"
                                  value={editActionEndTime}
                                  onChange={(e) => {
                                    const nextEnd = e.target.value;
                                    setEditActionEndTime(nextEnd);
                                    if (!def.isCustom && editActionStartTime && nextEnd) {
                                      setEditActionTimeWindowLabel(
                                        `${editActionStartTime}–${nextEnd} น.`
                                      );
                                    }
                                  }}
                                  className="w-full h-10 px-2.5 rounded-xl bg-white border border-[#B7E4CE] font-mono text-xs text-[#1D2D26] focus:outline-none focus:border-[#0E5A44]"
                                />
                              </div>
                            </div>

                            <ActionScheduleDaysSelector
                              scheduleDays={editActionScheduleDays}
                              defaultNote={
                                def.isCustom
                                  ? 'แสดงตามโหมดวันที่เลือกด้านล่าง'
                                  : getBuiltInDefaultDayRuleNote(actionId as BuiltInActionId)
                              }
                              onChange={setEditActionScheduleDays}
                            />

                            <ActionFineSelector
                              enabled={editActionFineEnabled}
                              penaltyType={editActionPenaltyType}
                              fineStartTime={editActionFineStartTime}
                              perMinute={editActionFinePerMinute}
                              cap={editActionFineCap}
                              buttonStartTime={editActionStartTime}
                              buttonEndTime={editActionEndTime}
                              isAlwaysAvailable={def.isCustom && editActionScheduleType === 'always'}
                              onChange={(next) => {
                                setEditActionFineEnabled(next.enabled);
                                setEditActionPenaltyType(next.penaltyType);
                                setEditActionFineStartTime(next.fineStartTime);
                                setEditActionFinePerMinute(next.perMinute);
                                setEditActionFineCap(next.cap);
                              }}
                            />

                            {def.isCustom ? (
                              <div>
                                <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                                  โหมดวันที่เปิดใช้
                                </label>
                                <select
                                  value={editActionScheduleType}
                                  onChange={(e) =>
                                    setEditActionScheduleType(
                                      e.target.value as CustomActionScheduleType
                                    )
                                  }
                                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#B7E4CE] text-xs text-[#1D2D26] focus:outline-none focus:border-[#0E5A44]"
                                >
                                  <option value="school_weekdays">🏫 เฉพาะวันไปโรงเรียน</option>
                                  <option value="weekends_holidays">
                                    🏖️ เฉพาะวันหยุด / วันหยุดสุดสัปดาห์
                                  </option>
                                  <option value="everyday">
                                    ทั้งวันไปโรงเรียนและวันหยุด (ตามเวลาที่กำหนด)
                                  </option>
                                  <option value="always">แสดงตลอด 24 ชม. (ทุกวัน)</option>
                                </select>
                              </div>
                            ) : (
                              <div>
                                <label className="block text-[11px] font-semibold text-[#33413A] mb-1">
                                  ข้อความเวลากติกาที่แสดงบนปุ่มเด็ก
                                </label>
                                <input
                                  type="text"
                                  value={editActionTimeWindowLabel}
                                  onChange={(e) => setEditActionTimeWindowLabel(e.target.value)}
                                  maxLength={80}
                                  placeholder="เช่น 18:30 – 21:00 น."
                                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#B7E4CE] text-xs text-[#1D2D26] focus:outline-none focus:border-[#0E5A44]"
                                />
                              </div>
                            )}

                            {editActionError && (
                              <p className="text-xs font-semibold text-[#BE123C]">
                                {editActionError}
                              </p>
                            )}

                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={cancelEditAction}
                                className="min-h-[38px] px-3.5 rounded-xl bg-white hover:bg-slate-50 border border-[#B7E4CE] text-xs font-semibold text-[#33413A] cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEditAction(def)}
                                className="min-h-[38px] px-4 rounded-xl bg-[#0E5A44] hover:opacity-95 text-white text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>บันทึกการแก้ไข</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Verification Method Toggle */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#F4FBF7] border border-[#B7E4CE]">
                        <span className="text-[11px] font-display font-semibold text-[#0E5A44] inline-flex items-center gap-1">
                          <Camera className="w-3.5 h-3.5 text-[#059669]" />
                          <span>วิธียืนยัน:</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-xl bg-white border border-[#B7E4CE]">
                          {(
                            [
                              { id: 'no_pin', label: 'กดชื่อ/NO-PIN', Icon: UserCheck },
                              { id: 'pin', label: 'กดชื่อ/PIN', Icon: KeyRound },
                              { id: 'both', label: 'ชื่อ + กล้อง', Icon: Sparkles },
                              { id: 'camera', label: 'กล้องเท่านั้น', Icon: Camera },
                            ] as {
                              id: VerificationMode;
                              label: string;
                              Icon: React.ComponentType<{ className?: string }>;
                            }[]
                          ).map(({ id, label, Icon }) => {
                            const currentVerif: VerificationMode = perm.verificationMode ?? 'pin';
                            const active = currentVerif === id;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() =>
                                  onUpdatePermission(actionId, {
                                    ...perm,
                                    verificationMode: id,
                                  })
                                }
                                className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                                  active
                                    ? 'bg-[#0E5A44] text-white'
                                    : 'text-[#52645B] hover:text-[#0E5A44]'
                                }`}
                              >
                                <Icon className="w-3 h-3 shrink-0" />
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Member / Team Selection */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-display font-bold text-[#1D2D26]">
                            เลือกชื่อคนกดปุ่มนี้:
                          </span>
                          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#E6F4ED] border border-[#B7E4CE]">
                            <button
                              type="button"
                              onClick={() => switchPermissionMode(actionId, 'team')}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                                perm.mode === 'team'
                                  ? 'bg-[#0E5A44] text-white'
                                  : 'text-[#0E5A44]/80'
                              }`}
                            >
                              ตามทีม
                            </button>
                            <button
                              type="button"
                              onClick={() => switchPermissionMode(actionId, 'individual')}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                                perm.mode === 'individual'
                                  ? 'bg-[#0E5A44] text-white'
                                  : 'text-[#0E5A44]/80'
                              }`}
                            >
                              เลือกชื่อรายบุคคล
                            </button>
                          </div>
                        </div>

                        {perm.mode === 'team' ? (
                          <div className="grid grid-cols-3 gap-2">
                            {TEAM_ORDER.map((teamId) => {
                              const checked = perm.allowedTeams.includes(teamId);
                              return (
                                <button
                                  key={teamId}
                                  type="button"
                                  onClick={() => togglePermissionTeam(actionId, teamId)}
                                  className={`min-h-[40px] px-2.5 @tablet:px-3 py-1.5 rounded-2xl border-2 text-xs @tablet:text-sm font-display font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                    checked
                                      ? 'bg-[#E8F8F0] border-[#0E5A44] text-[#0E5A44]'
                                      : 'bg-white border-slate-200 text-slate-500 hover:border-[#B7E4CE]'
                                  }`}
                                >
                                  {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                                  <span>{TEAM_META[teamId].shortName}</span>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] text-[#52645B]">
                                เลือกเฉพาะน้องที่มีสิทธิ์กด ({perm.allowedMemberIds.length}/
                                {members.length} คน)
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdatePermission(actionId, {
                                      ...perm,
                                      mode: 'individual',
                                      allowedMemberIds: members.map((m) => m.id),
                                    })
                                  }
                                  className="text-xs font-semibold text-[#0E5A44] hover:underline cursor-pointer"
                                >
                                  เลือกทุกคน
                                </button>
                                <span className="text-[#B7E4CE]" aria-hidden="true">
                                  ·
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdatePermission(actionId, {
                                      ...perm,
                                      mode: 'individual',
                                      allowedMemberIds: [],
                                    })
                                  }
                                  className="text-xs font-semibold text-[#52645B] hover:underline cursor-pointer"
                                >
                                  ล้างทั้งหมด
                                </button>
                              </div>
                            </div>
                            <div className="grid grid-cols-3 @tablet:grid-cols-4 gap-1.5">
                              {members.map((kid) => {
                                const checked = perm.allowedMemberIds.includes(kid.id);
                                return (
                                  <button
                                    key={kid.id}
                                    type="button"
                                    onClick={() => togglePermissionMember(actionId, kid.id)}
                                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                      checked
                                        ? 'bg-[#0E5A44] border-[#0E5A44] text-white'
                                        : 'bg-[#F4FBF7] border-[#B7E4CE] text-[#1D2D26] hover:bg-[#E6F4ED]'
                                    }`}
                                  >
                                    <span className="truncate">
                                      {checked ? '✓ ' : ''}
                                      {kid.nickname}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              };

              return (
                <div className="rounded-3xl border-2 border-[#B7E4CE] bg-[#F4FBF7] p-4 @tablet:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#B7E4CE]/70">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs @tablet:text-sm font-display font-bold bg-[#0E5A44] text-white">
                          <span>{zoneMeta.emoji}</span>
                          <span>{zoneMeta.title}</span>
                        </span>
                        <span className="text-xs font-mono font-bold text-[#0E5A44]">
                          เปิดอยู่ {enabledCount} / {zoneDefs.length} ปุ่ม
                        </span>
                      </div>
                      <p className="text-xs text-[#52645B] mt-1">{zoneMeta.subtitle}</p>
                    </div>

                    {zoneMeta.id === 'school' && (
                      <div className="inline-flex flex-wrap items-center p-1 rounded-full bg-[#E6F4ED] border border-[#B7E4CE] gap-0.5">
                        <button
                          type="button"
                          onClick={() => setSchoolPeriodFilter('all')}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-display font-semibold cursor-pointer transition-colors ${
                            schoolPeriodFilter === 'all'
                              ? 'bg-[#0E5A44] text-white font-bold shadow-xs'
                              : 'text-[#0E5A44]/80 hover:text-[#0E5A44]'
                          }`}
                        >
                          ทั้งหมด ({actionsByZone.school.length})
                        </button>
                        {(['morning', 'evening', 'night'] as SchoolTimePeriod[]).map((periodId) => {
                          const meta = SCHOOL_PERIOD_GROUPS[periodId];
                          const count =
                            schoolGroupedSections.find((s) => s.id === periodId)?.items.length ?? 0;
                          const active = schoolPeriodFilter === periodId;
                          return (
                            <button
                              key={periodId}
                              type="button"
                              onClick={() => setSchoolPeriodFilter(periodId)}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-display font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-[#0E5A44] text-white font-bold shadow-xs'
                                  : 'text-[#0E5A44]/80 hover:text-[#0E5A44]'
                              }`}
                            >
                              {meta.emoji} {meta.label} ({count})
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {zoneDefs.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-dashed border-[#B7E4CE] py-8 text-center text-xs text-[#52645B]">
                      ยังไม่มีปุ่มคำสั่งในหมวด{zoneMeta.shortLabel}
                    </div>
                  ) : zoneMeta.id === 'school' ? (
                    <div className="space-y-5">
                      {schoolGroupedSections
                        .filter(
                          (sec) =>
                            sec.items.length > 0 &&
                            (schoolPeriodFilter === 'all' ||
                              sec.id === schoolPeriodFilter ||
                              sec.id === 'always')
                        )
                        .map((sec) => (
                          <div key={sec.id} className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                              <div className="inline-flex items-center gap-2 text-xs @tablet:text-sm font-display font-bold text-[#0E5A44]">
                                <span>{sec.emoji}</span>
                                <span>
                                  {sec.label} ({sec.items.length} ปุ่ม)
                                </span>
                              </div>
                              <span className="text-[11px] font-medium text-[#52645B] tabular-nums">
                                เวลากติกา: {sec.timeHint}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 @desktop:grid-cols-2 gap-4">
                              {sec.items.map(renderAdminActionCard)}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 @desktop:grid-cols-2 gap-4">
                      {zoneDefs.map(renderAdminActionCard)}
                    </div>
                  )}
                </div>
              );
            })()}
          </section>
        )}

        {/* ================= TAB 3: MEMBERS & PIN MANAGEMENT ================= */}
        {activeTab === 'members' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-5">
              <div>
                <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511]">
                  รายชื่อสมาชิกทั้งหมด ({members.length} คน) และรหัส PIN ปัจจุบัน
                </h2>
                <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
                  หากเด็กเปลี่ยนรหัส PIN เองจากหน้าหลัก ตัวเลขในตารางนี้จะอัปเดตทันทีโดยอัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm((v) => !v);
                  setNewPin(String(members.length + 1).padStart(4, '0'));
                }}
                className="w-full @tablet:w-auto justify-center min-h-[44px] px-4 py-2 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มสมาชิกใหม่</span>
              </button>
            </div>

            {/* Add Member Form */}
            {showAddForm && (
              <form
                onSubmit={handleCreateMember}
                className="bg-white border-2 border-[#F9A8D4] rounded-3xl p-4 @tablet:p-5 space-y-4"
              >
                <h3 className="font-display font-bold text-base text-[#4A2511]">
                  เพิ่มสมาชิกใหม่เข้าสู่ระบบ
                </h3>
                <div className="grid grid-cols-1 @tablet:grid-cols-2 @desktop:grid-cols-6 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#7C4D33] mb-1">ชื่อเล่น</label>
                    <input
                      type="text"
                      value={newNickname}
                      onChange={(e) => setNewNickname(e.target.value)}
                      placeholder="เช่น น้องมินต์"
                      className="w-full h-11 px-3 rounded-xl border-2 border-[#FCE7F3] text-sm focus:outline-none focus:border-[#F472B6]"
                    />
                  </div>
                  <div className="@tablet:col-span-2 @desktop:col-span-1">
                    <label className="block text-xs font-semibold text-[#7C4D33] mb-1">
                      ชื่อ-นามสกุลจริง
                    </label>
                    <input
                      type="text"
                      value={newFullName}
                      onChange={(e) => setNewFullName(e.target.value)}
                      placeholder="ชื่อจริง นามสกุล"
                      className="w-full h-11 px-3 rounded-xl border-2 border-[#FCE7F3] text-sm focus:outline-none focus:border-[#F472B6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#7C4D33] mb-1">เพศ</label>
                    <select
                      value={newGender}
                      onChange={(e) => setNewGender(e.target.value as Gender)}
                      className="w-full h-11 px-3 rounded-xl border-2 border-[#FCE7F3] text-sm bg-white"
                    >
                      <option value="หญิง">หญิง</option>
                      <option value="ชาย">ชาย</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#7C4D33] mb-1">ทีม</label>
                    <select
                      value={newTeam}
                      onChange={(e) => setNewTeam(e.target.value as TeamId)}
                      className="w-full h-11 px-3 rounded-xl border-2 border-[#FCE7F3] text-sm bg-white"
                    >
                      <option value="elder">ทีมพี่ใหญ่ (เกณฑ์เด็กโต)</option>
                      <option value="senior">ทีมพี่โต (เกณฑ์เด็กโต)</option>
                      <option value="junior">ทีมน้องเล็ก (เกณฑ์เด็กเล็ก)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#7C4D33] mb-1">
                      วันเกิด
                    </label>
                    <input
                      type="date"
                      value={newBirthDate}
                      onChange={(e) => setNewBirthDate(e.target.value)}
                      className="w-full h-11 px-2.5 rounded-xl border-2 border-[#FCE7F3] font-mono text-xs text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#7C4D33] mb-1">
                      รหัส PIN 4 หลัก
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      inputMode="numeric"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="w-full h-11 px-3 rounded-xl border-2 border-[#FCE7F3] font-mono font-semibold text-sm focus:outline-none focus:border-[#F472B6]"
                    />
                  </div>
                </div>

                {formError && <p className="text-xs font-semibold text-[#BE123C]">{formError}</p>}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="min-h-[42px] px-4 rounded-xl bg-[#FDF2F8] text-[#7C4D33] font-semibold text-sm cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] px-5 rounded-xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-sm cursor-pointer"
                  >
                    บันทึกสมาชิกใหม่
                  </button>
                </div>
              </form>
            )}

            {avatarUploadError && (
              <div className="rounded-2xl px-4 py-2.5 bg-[#FFF1F2] border border-[#FECDD3] text-xs font-semibold text-[#BE123C]">
                {avatarUploadError}
              </div>
            )}

            {/* Members Table */}
            <div className="bg-white border-2 border-[#FCE7F3] rounded-3xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#FCE7F3] bg-[#FDF2F8]/70 text-xs font-semibold text-[#7C4D33]">
                      <th className="py-3.5 px-4">รูปโปรไฟล์ / ชื่อเล่น</th>
                      <th className="py-3.5 px-4">ชื่อ-นามสกุล</th>
                      <th className="py-3.5 px-4">วันเกิด / อายุ</th>
                      <th className="py-3.5 px-4">ทีม / เกณฑ์</th>
                      <th className="py-3.5 px-4">PIN ปัจจุบัน</th>
                      <th className="py-3.5 px-4">สถานะมือถือ</th>
                      <th className="py-3.5 px-4 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FCE7F3] text-sm">
                    {members.map((kid, idx) => {
                      const isEditing = editingMemberId === kid.id;
                      return (
                        <tr key={kid.id} className="hover:bg-[#FFFBEB]/60">
                          <td className="py-3 px-4 font-display font-bold text-[#4A2511] whitespace-nowrap">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editNickname}
                                onChange={(e) => setEditNickname(e.target.value)}
                                className="w-24 h-9 px-2 rounded-lg border border-[#F9A8D4] text-sm"
                              />
                            ) : (
                              <div className="flex items-center gap-2.5">
                                <label
                                  className="relative group cursor-pointer shrink-0"
                                  title="แตะเพื่ออัปโหลด/เปลี่ยนรูปโปรไฟล์ (แสดงในกล้องและส่งเข้า LINE)"
                                >
                                  <MemberAvatar member={kid} size="sm" />
                                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#F472B6] text-white flex items-center justify-center shadow-xs">
                                    <Camera className="w-2.5 h-2.5" />
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      void handleUploadMemberAvatar(kid.id, f);
                                    }}
                                  />
                                </label>
                                <div>
                                  <span className="font-mono text-xs text-[#7C4D33] mr-1.5 tabular-nums">
                                    {pad2(idx + 1)}
                                  </span>
                                  <span>{kid.nickname}</span>
                                  {kid.avatarUrl && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdateMember(kid.id, { avatarUrl: undefined })}
                                      className="block text-[10px] font-sans font-normal text-[#7C4D33] hover:text-[#BE123C] cursor-pointer"
                                    >
                                      ลบรูปโปรไฟล์
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 text-[#4A2511] whitespace-nowrap">
                            {isEditing ? (
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={editFullName}
                                  onChange={(e) => setEditFullName(e.target.value)}
                                  className="w-40 h-9 px-2 rounded-lg border border-[#F9A8D4] text-sm"
                                />
                                <select
                                  value={editGender}
                                  onChange={(e) => setEditGender(e.target.value as Gender)}
                                  className="h-9 px-2 rounded-lg border border-[#F9A8D4] text-xs bg-white"
                                >
                                  <option value="ชาย">ชาย</option>
                                  <option value="หญิง">หญิง</option>
                                </select>
                              </div>
                            ) : (
                              <span>
                                {kid.fullName}{' '}
                                <span className="text-xs text-[#7C4D33]">({kid.gender})</span>
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap text-xs text-[#4A2511] tabular-nums">
                            {isEditing ? (
                              <input
                                type="date"
                                value={editBirthDate}
                                onChange={(e) => setEditBirthDate(e.target.value)}
                                className="h-9 px-2 rounded-lg border border-[#F9A8D4] font-mono text-xs bg-white"
                              />
                            ) : (
                              <div>
                                <span>{formatThaiBirthDate(kid.birthDate)}</span>
                                {kid.birthDate && (
                                  <span className="ml-1.5 text-[#7C4D33]">
                                    ({calculateAgeOnDate(kid.birthDate, clock.dateKey)} ปี)
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap text-xs text-[#7C4D33]">
                            {isEditing ? (
                              <select
                                value={editTeam}
                                onChange={(e) => setEditTeam(e.target.value as TeamId)}
                                className="h-9 px-2 rounded-lg border border-[#F9A8D4] text-xs bg-white"
                              >
                                <option value="elder">ทีมพี่ใหญ่</option>
                                <option value="senior">ทีมพี่โต</option>
                                <option value="junior">ทีมน้องเล็ก</option>
                              </select>
                            ) : (
                              <span>
                                {TEAM_META[kid.team].name} · {TEAM_META[kid.team].criteria}
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            {isEditing ? (
                              <input
                                type="text"
                                maxLength={4}
                                inputMode="numeric"
                                value={editPin}
                                onChange={(e) =>
                                  setEditPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                                }
                                className="w-20 h-9 px-2 rounded-lg border border-[#F9A8D4] font-mono font-semibold text-sm"
                              />
                            ) : (
                              <span className="font-mono font-semibold text-base text-[#DB2777] tabular-nums">
                                {kid.pin}
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <select
                              value={kid.phoneStatus}
                              onChange={(e) =>
                                onUpdateMember(kid.id, {
                                  phoneStatus: e.target.value as PhoneStatus,
                                })
                              }
                              aria-label={`สถานะมือถือของ ${kid.nickname}`}
                              className="h-9 px-2.5 rounded-xl border border-[#FCE7F3] bg-[#FDF2F8]/60 text-xs font-medium text-[#4A2511] cursor-pointer"
                            >
                              <option value="stored">เก็บมือถือแล้ว</option>
                              <option value="with_kid">กำลังใช้มือถือ</option>
                              <option value="charging_deposit">ฝากคืน / ชาร์จแบต</option>
                            </select>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => saveEditMember(kid.id)}
                                  className="px-3 py-1.5 rounded-xl bg-[#F472B6] text-white text-xs font-semibold cursor-pointer"
                                >
                                  บันทึก
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMemberId(null)}
                                  className="px-2.5 py-1.5 rounded-xl bg-[#FDF2F8] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            ) : confirmDeleteId === kid.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteMember(kid.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-[#E11D48] text-white text-xs font-semibold cursor-pointer"
                                >
                                  ยืนยันลบ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-1.5 rounded-xl bg-[#FDF2F8] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEditingMember(kid)}
                                  title="แก้ไขข้อมูล / รีเซ็ต PIN"
                                  className="min-h-[36px] px-2.5 rounded-xl hover:bg-[#FDF2F8] text-[#7C4D33] hover:text-[#4A2511] inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>แก้ไข/PIN</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateMember(kid.id, {
                                      pin: String(idx + 1).padStart(4, '0'),
                                    })
                                  }
                                  title="รีเซ็ต PIN ตามลำดับ"
                                  className="min-h-[36px] min-w-[36px] rounded-xl hover:bg-[#FFFBEB] text-[#B45309] inline-flex items-center justify-center cursor-pointer"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(kid.id)}
                                  title="ลบสมาชิก"
                                  className="min-h-[36px] min-w-[36px] rounded-xl hover:bg-[#FFF1F2] text-[#BE123C] inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ================= TAB 4: REPORTS, FINES & EXCEL SYNC ================= */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            {/* Excel Export & Import Card */}
            <section className="bg-white border-2 border-[#F9A8D4] rounded-3xl p-4 @tablet:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-[#DB2777] shrink-0" />
                    <span>ส่งออก &amp; นำเข้าข้อมูลตารางทั้งหมด (Excel .xlsx)</span>
                  </h2>
                  <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
                    ส่งออกครบทุกตาราง: สมาชิกและ PIN, ประวัติเช็คอิน, สรุปค่าปรับ, ปุ่มคำสั่งเพิ่มเติม, สิทธิ์ปุ่มคำสั่ง, วันหยุดพิเศษ และตั้งค่าระบบ
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full @tablet:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="flex-1 @tablet:flex-none justify-center min-h-[44px] px-4 py-2 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-xs @tablet:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>ส่งออก Excel ทั้งหมด</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => excelInputRef.current?.click()}
                    className="flex-1 @tablet:flex-none justify-center min-h-[44px] px-4 py-2 rounded-2xl bg-[#FFFBEB] hover:bg-[#FEF3C7] border-2 border-[#FDE68A] text-[#4A2511] font-display font-semibold text-xs @tablet:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4 text-[#DB2777]" />
                    <span>นำเข้าไฟล์ Excel</span>
                  </button>

                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleSelectExcelFile}
                    className="hidden"
                    aria-label="เลือกไฟล์ Excel เพื่อนำเข้าข้อมูล"
                  />
                </div>
              </div>

              {/* Inline Status Message */}
              {excelStatusMessage && (
                <div
                  role="status"
                  className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium border ${
                    excelStatusMessage.type === 'success'
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                      : 'bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]'
                  }`}
                >
                  {excelStatusMessage.text}
                </div>
              )}

              {/* Inline Confirmation Preview when Excel file is parsed */}
              {pendingExcelImport && (
                <div className="bg-[#FDF2F8] border-2 border-[#F9A8D4] rounded-2xl p-4 space-y-3">
                  <div>
                    <p className="font-display font-bold text-sm text-[#4A2511]">
                      ตรวจสอบข้อมูลก่อนนำเข้า: {pendingExcelImport.fileName}
                    </p>
                    <p className="text-xs text-[#7C4D33] mt-1">
                      ตรวจพบ {pendingExcelImport.detectedSheets.length} ตาราง:{' '}
                      {pendingExcelImport.detectedSheets.join(' · ')}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-[#4A2511] mt-2 tabular-nums">
                      {pendingExcelImport.members && (
                        <span>สมาชิก {pendingExcelImport.members.length} คน</span>
                      )}
                      {pendingExcelImport.logs && (
                        <span>ประวัติเช็คอิน {pendingExcelImport.logs.length} รายการ</span>
                      )}
                      {pendingExcelImport.customActions && (
                        <span>ปุ่มคำสั่งเพิ่ม {pendingExcelImport.customActions.length} ปุ่ม</span>
                      )}
                      {pendingExcelImport.permissions && (
                        <span>
                          สิทธิ์ปุ่มคำสั่ง {Object.keys(pendingExcelImport.permissions).length} รายการ
                        </span>
                      )}
                      {pendingExcelImport.customHolidays && (
                        <span>วันหยุดพิเศษ {pendingExcelImport.customHolidays.length} รายการ</span>
                      )}
                      {pendingExcelImport.faqItems && (
                        <span>คำถามยอดฮิต {pendingExcelImport.faqItems.length} รายการ</span>
                      )}
                      {pendingExcelImport.settingsPatch && <span>ตั้งค่าระบบ</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#FBCFE8]">
                    <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white border border-[#FBCFE8]">
                      <button
                        type="button"
                        onClick={() => setExcelImportMode('replace')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          excelImportMode === 'replace'
                            ? 'bg-[#F472B6] text-white'
                            : 'text-[#7C4D33]'
                        }`}
                      >
                        แทนที่ข้อมูลเดิม
                      </button>
                      <button
                        type="button"
                        onClick={() => setExcelImportMode('merge')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          excelImportMode === 'merge'
                            ? 'bg-[#F472B6] text-white'
                            : 'text-[#7C4D33]'
                        }`}
                      >
                        ผสานเพิ่มจากเดิม
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingExcelImport(null)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-white border border-[#FCE7F3] text-xs font-semibold text-[#7C4D33] cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmExcelImport}
                        className="min-h-[38px] px-4 rounded-xl bg-[#4A2511] hover:bg-[#3A1B0C] text-white text-xs font-display font-semibold cursor-pointer"
                      >
                        ยืนยันนำเข้าข้อมูล
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Summary Strip */}
            <div className="grid grid-cols-2 @desktop:grid-cols-4 gap-3 @tablet:gap-3.5">
              <div className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-5">
                <div className="text-[11px] @tablet:text-xs text-[#7C4D33]">จำนวนเช็คอินทั้งหมด</div>
                <div className="font-display font-bold text-xl @tablet:text-2xl text-[#4A2511] tabular-nums mt-1">
                  {logs.length} ครั้ง
                </div>
              </div>
              <div className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-5">
                <div className="text-[11px] @tablet:text-xs text-[#7C4D33]">ยอดค่าปรับสายค้างชำระ</div>
                <div className="font-display font-bold text-xl @tablet:text-2xl text-[#BE123C] tabular-nums mt-1">
                  {totalUnpaidFines} บาท
                </div>
              </div>
              <div className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-5">
                <div className="text-[11px] @tablet:text-xs text-[#7C4D33]">มือถือที่อยู่กับเด็ก</div>
                <div className="font-display font-bold text-xl @tablet:text-2xl text-[#DB2777] tabular-nums mt-1">
                  {phonesOut} เครื่อง
                </div>
              </div>
              <div className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-5">
                <div className="text-[11px] @tablet:text-xs text-[#7C4D33]">มือถือเก็บ/ชาร์จแล้ว</div>
                <div className="font-display font-bold text-xl @tablet:text-2xl text-[#15803D] tabular-nums mt-1">
                  {members.length - phonesOut} เครื่อง
                </div>
              </div>
            </div>

            {/* Per-Member Late Fee Table */}
            <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl overflow-hidden">
              <div className="p-5 border-b border-[#FCE7F3]">
                <h2 className="font-display font-bold text-lg text-[#4A2511]">
                  สรุปยอดค่าปรับมาสายรายบุคคล (ปุ่มไปโรงเรียน)
                </h2>
                <p className="text-xs text-[#7C4D33] mt-0.5">
                  อัตราปรับนาทีละ 5 บ. · เพดานทีมน้องเล็ก 20 บ. / ทีมพี่โตและพี่ใหญ่ 50 บ.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#FCE7F3] bg-[#FDF2F8]/70 text-xs font-semibold text-[#7C4D33]">
                      <th className="py-3 px-4">ชื่อเล่น (ชื่อจริง)</th>
                      <th className="py-3 px-4">ทีม</th>
                      <th className="py-3 px-4 text-right">จำนวนครั้งที่สาย</th>
                      <th className="py-3 px-4 text-right">สายรวม (นาที)</th>
                      <th className="py-3 px-4 text-right">ยอดค้างชำระ</th>
                      <th className="py-3 px-4 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#FCE7F3] text-sm tabular-nums">
                    {fineSummaries.map((row) => (
                      <tr key={row.member.id} className="hover:bg-[#FFFBEB]/60">
                        <td className="py-3 px-4 font-medium text-[#4A2511] whitespace-nowrap">
                          <span className="font-display font-bold">{row.member.nickname}</span>{' '}
                          <span className="text-xs text-[#7C4D33]">({row.member.fullName})</span>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#7C4D33] whitespace-nowrap">
                          {TEAM_META[row.member.team].shortName} (ตัน {TEAM_META[row.member.team].fineCap} บ.)
                        </td>
                        <td className="py-3 px-4 text-right text-[#4A2511]">{row.totalLateCount}</td>
                        <td className="py-3 px-4 text-right text-[#4A2511]">{row.totalLateMinutes}</td>
                        <td
                          className={`py-3 px-4 text-right font-semibold ${
                            row.unpaidFine > 0 ? 'text-[#BE123C]' : 'text-[#15803D]'
                          }`}
                        >
                          {row.unpaidFine} บ.
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {row.unpaidFine > 0 ? (
                            <button
                              type="button"
                              onClick={() => onMarkMemberFinesPaid(row.member.id)}
                              className="px-3 py-1.5 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-xs font-semibold text-[#9D174D] cursor-pointer"
                            >
                              บันทึกชำระแล้ว
                            </button>
                          ) : (
                            <span className="text-xs text-[#7C4D33]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Full Check-in History Log */}
            <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl overflow-hidden">
              <div className="p-5 border-b border-[#FCE7F3] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#4A2511]">
                    ประวัติการเช็คอินล่าสุด ({filteredLogs.length} รายการ)
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={reportMemberFilter}
                    onChange={(e) => setReportMemberFilter(e.target.value)}
                    className="h-10 px-3 rounded-xl border-2 border-[#FCE7F3] text-xs font-medium text-[#4A2511] bg-white"
                  >
                    <option value="all">ดูทุกคน</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nickname} ({m.fullName})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      const unsynced = logs.filter((l) => !l.sheetSynced).length;
                      if (hasZeroLoginWebhook) {
                        onRequestSyncKids(unsynced > 0);
                        return;
                      }
                      if (!isGoogleConnected) {
                        onGoogleSignIn();
                        return;
                      }
                      if (!settings.googleSheetId) {
                        onRequestCreateSheet();
                        return;
                      }
                      onRequestSyncKids(unsynced > 0);
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>
                      {hasZeroLoginWebhook || settings.googleSheetId
                        ? 'ส่งขึ้น Google Sheet'
                        : 'สร้าง Google Sheet เด็ก & พี่เลี้ยง'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onClearTodayLogs}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#FDE68A] text-xs font-semibold text-[#7C4D33] cursor-pointer"
                  >
                    ล้างเช็คอินวันนี้
                  </button>

                  {confirmResetAll ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onResetAllData();
                          setConfirmResetAll(false);
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#E11D48] text-white text-xs font-semibold cursor-pointer"
                      >
                        ยืนยันรีเซ็ตทั้งหมด
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetAll(false)}
                        className="min-h-[40px] px-3 rounded-xl bg-[#FDF2F8] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(true)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-xs font-semibold text-[#BE123C] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>รีเซ็ตระบบกลับค่าเริ่มต้น</span>
                    </button>
                  )}
                </div>
              </div>

              {filteredLogs.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#7C4D33]">
                  ยังไม่มีประวัติการเช็คอินในระบบ
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#FCE7F3] bg-[#FDF2F8]/70 text-xs font-semibold text-[#7C4D33]">
                        <th className="py-3 px-4">วันที่ / เวลา</th>
                        <th className="py-3 px-4">สมาชิก</th>
                        <th className="py-3 px-4">รายการกิจวัตร</th>
                        <th className="py-3 px-4">รายละเอียด / ค่าปรับ</th>
                        <th className="py-3 px-4 text-right">ลบ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#FCE7F3] text-sm tabular-nums">
                      {filteredLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-[#FFFBEB]/60">
                          <td className="py-3 px-4 whitespace-nowrap text-xs text-[#7C4D33] font-mono">
                            {log.dateKey} · {log.timeString} น.
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-display font-bold text-[#4A2511]">
                            {log.memberNickname}{' '}
                            <span className="font-sans font-normal text-xs text-[#7C4D33]">
                              ({TEAM_META[log.memberTeam].shortName})
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-[#4A2511]">
                            {log.actionLabel}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#7C4D33]">
                            <div className="flex flex-wrap items-center gap-2">
                              {log.photoDataUrl && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewPhotoLog(log)}
                                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] border border-[#F9A8D4] text-[#9D174D] font-semibold cursor-pointer"
                                  title="แตะเพื่อดูภาพถ่ายเช็คอิน"
                                >
                                  <img
                                    src={log.photoDataUrl}
                                    alt={`ภาพเช็คอินของ ${log.memberNickname}`}
                                    className="w-6 h-8 rounded object-cover border border-white"
                                  />
                                  <span>ดูภาพ</span>
                                </button>
                              )}
                              {log.lineDeliveryStatus === 'sent' && (
                                <span className="px-2 py-0.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-[11px] font-semibold">
                                  ส่ง LINE แล้ว
                                </span>
                              )}
                              {log.sheetSynced && (
                                <span className="px-2 py-0.5 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-[#047857] text-[11px] font-semibold">
                                  Sheet ✓
                                </span>
                              )}
                              <div>
                                {log.fineAmount > 0 ? (
                                  <span className="font-semibold text-[#BE123C]">
                                    {log.note?.includes('เกินเวลา / ย้อนหลัง')
                                      ? 'เกินเวลา / ย้อนหลัง · '
                                      : ''}
                                    สาย {log.lateMinutes} นาที · ปรับ {log.fineAmount} บ.
                                    {log.finePaid ? ' (ชำระแล้ว)' : ''}
                                  </span>
                                ) : log.penaltyType === 'free_day' && log.lateMinutes > 0 ? (
                                  <span className="font-semibold text-[#BE123C]">
                                    เกินเวลา / ย้อนหลัง · สาย {log.lateMinutes} นาที · หักวันฟรีเดย์ (ไม่หักเงิน)
                                  </span>
                                ) : log.verifiedByAdmin ? (
                                  <span>
                                    {log.note ? `${log.note} · พี่เลี้ยงช่วยกดยืนยัน` : 'พี่เลี้ยงช่วยกดยืนยัน'}
                                  </span>
                                ) : (
                                  <span
                                    className={
                                      log.note?.includes('เกินเวลา / ย้อนหลัง')
                                        ? 'font-semibold text-[#B45309]'
                                        : log.note?.includes('ตรงเวลา')
                                        ? 'font-semibold text-[#15803D]'
                                        : undefined
                                    }
                                  >
                                    {log.verificationMethod === 'camera' && !log.note
                                      ? 'ยืนยันด้วยกล้อง'
                                      : log.verificationMethod === 'no_pin' && !log.note
                                      ? 'กดชื่ออย่างเดียว (NO-PIN)'
                                      : log.note || 'ตรงเวลา'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteLog(log.id)}
                              aria-label="ลบประวัติรายการนี้"
                              className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-[#FFF1F2] text-[#BE123C] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
        {/* ================= TAB 5: QUICK Q&A FAQ MANAGEMENT ================= */}
        {activeTab === 'faq' && (
          <div className="space-y-6">
            {/* Add Popular FAQ Form */}
            <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 space-y-4">
              <div>
                <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
                  <MessageCircleQuestion className="w-5 h-5 text-[#DB2777] shrink-0" />
                  <span>เพิ่มคำถาม-คำตอบยอดฮิต (ระบบถามไวตอบไวที่อุ้งเท้าขวาน้องหมี)</span>
                </h2>
                <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
                  น้องหมีจะดึงข้อมูลจริงทั้งหมดในบ้าน (วันเกิด สถานะมือถือ ค่าปรับ ปุ่มคำสั่ง ตารางเวลา) มาตอบอัตโนมัติอยู่แล้ว และพี่เลี้ยงสามารถเพิ่มคำถาม-คำตอบเฉพาะของบ้านไว้ตรงนี้ได้ด้วย
                </p>
              </div>

              <form onSubmit={handleCreateFaq} className="space-y-3.5 pt-2 border-t border-[#FCE7F3]">
                <div>
                  <label
                    htmlFor="faq-question-input"
                    className="block text-xs font-semibold text-[#7C4D33] mb-1.5"
                  >
                    คำถาม
                  </label>
                  <input
                    id="faq-question-input"
                    type="text"
                    value={newFaqQuestion}
                    onChange={(e) => {
                      setNewFaqQuestion(e.target.value);
                      setFaqFormError('');
                    }}
                    placeholder="เช่น วันอาทิตย์ต้องตื่นกี่โมง? หรือ วางมือถือไว้ตรงไหนตอนอาบน้ำ?"
                    className="w-full h-11 px-3.5 rounded-xl border-2 border-[#FCE7F3] bg-[#FDF2F8]/30 text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="faq-answer-input"
                    className="block text-xs font-semibold text-[#7C4D33] mb-1.5"
                  >
                    คำตอบอัตโนมัติของน้องหมี
                  </label>
                  <textarea
                    id="faq-answer-input"
                    rows={3}
                    value={newFaqAnswer}
                    onChange={(e) => {
                      setNewFaqAnswer(e.target.value);
                      setFaqFormError('');
                    }}
                    placeholder="พิมพ์คำตอบแบบเป็นกันเองที่ต้องการให้น้องหมีตอบ..."
                    className="w-full p-3.5 rounded-xl border-2 border-[#FCE7F3] bg-[#FDF2F8]/30 text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6] resize-y"
                  />
                </div>

                <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3 items-end">
                  <div>
                    <label
                      htmlFor="faq-keywords-input"
                      className="block text-xs font-semibold text-[#7C4D33] mb-1.5"
                    >
                      คำค้นหาเพิ่มเติม (ไม่บังคับ · คั่นด้วยเครื่องหมาย ,)
                    </label>
                    <input
                      id="faq-keywords-input"
                      type="text"
                      value={newFaqKeywords}
                      onChange={(e) => setNewFaqKeywords(e.target.value)}
                      placeholder="เช่น ตื่นนอน, วันอาทิตย์, อาบน้ำ"
                      className="w-full h-11 px-3.5 rounded-xl border-2 border-[#FCE7F3] bg-white text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#4A2511] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={newFaqPopular}
                        onChange={(e) => setNewFaqPopular(e.target.checked)}
                        className="w-4 h-4 accent-[#F472B6] rounded cursor-pointer"
                      />
                      <span>แสดงเป็นปุ่มคำถามยอดฮิตด้านบนแชท</span>
                    </label>

                    <button
                      type="submit"
                      className="min-h-[44px] px-5 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>เพิ่มคำถาม-คำตอบ</span>
                    </button>
                  </div>
                </div>

                {faqFormError && (
                  <p className="text-xs font-semibold text-[#BE123C]">{faqFormError}</p>
                )}
              </form>
            </section>

            {/* Saved FAQs List */}
            <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl overflow-hidden">
              <div className="p-5 border-b border-[#FCE7F3] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base sm:text-lg text-[#4A2511]">
                    รายการคำถาม-คำตอบที่ตั้งไว้ ({faqItems.length} รายการ)
                  </h3>
                  <p className="text-xs text-[#7C4D33] mt-0.5">
                    กดปุ่มดาวเพื่อสลับการแสดงเป็นปุ่มลัดคำถามยอดฮิตในหน้าต่างถามไวตอบไว
                  </p>
                </div>
              </div>

              {faqItems.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#7C4D33]">
                  ยังไม่มีคำถามยอดฮิตที่ตั้งไว้ เพิ่มรายการแรกด้านบนได้เลย
                </div>
              ) : (
                <div className="divide-y divide-[#FCE7F3]">
                  {faqItems.map((faq) => {
                    const isEditing = editingFaqId === faq.id;
                    return (
                      <div key={faq.id} className="p-4 sm:p-5 hover:bg-[#FFFBEB]/40 transition-colors">
                        {isEditing ? (
                          <div className="space-y-3">
                            <input
                              type="text"
                              value={editFaqQuestion}
                              onChange={(e) => setEditFaqQuestion(e.target.value)}
                              className="w-full h-10 px-3 rounded-xl border-2 border-[#F9A8D4] text-sm font-semibold text-[#4A2511]"
                              placeholder="คำถาม"
                            />
                            <textarea
                              rows={3}
                              value={editFaqAnswer}
                              onChange={(e) => setEditFaqAnswer(e.target.value)}
                              className="w-full p-3 rounded-xl border-2 border-[#F9A8D4] text-sm text-[#4A2511]"
                              placeholder="คำตอบ"
                            />
                            <input
                              type="text"
                              value={editFaqKeywords}
                              onChange={(e) => setEditFaqKeywords(e.target.value)}
                              className="w-full h-10 px-3 rounded-xl border border-[#FCE7F3] text-xs text-[#4A2511]"
                              placeholder="คำค้นหาเพิ่มเติม (คั่นด้วย ,)"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#4A2511] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={editFaqPopular}
                                  onChange={(e) => setEditFaqPopular(e.target.checked)}
                                  className="w-4 h-4 accent-[#F472B6]"
                                />
                                <span>แสดงเป็นคำถามยอดฮิต</span>
                              </label>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingFaqId(null)}
                                  className="min-h-[36px] px-3.5 rounded-xl bg-[#FDF2F8] text-xs font-semibold text-[#7C4D33] cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveEditFaq(faq.id)}
                                  className="min-h-[36px] px-4 rounded-xl bg-[#4A2511] text-white text-xs font-display font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>บันทึก</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col @tablet:flex-row @tablet:items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-display font-bold text-sm @tablet:text-base text-[#4A2511]">
                                  {faq.question}
                                </span>
                                {faq.isPopular && (
                                  <span className="px-2.5 py-0.5 rounded-lg bg-[#FDF2F8] border border-[#F9A8D4] text-[11px] font-semibold text-[#9D174D]">
                                    ยอดฮิต
                                  </span>
                                )}
                              </div>
                              <p className="text-xs @tablet:text-sm text-[#7C4D33] leading-relaxed whitespace-pre-line">
                                {faq.answer}
                              </p>
                              {faq.keywords && faq.keywords.length > 0 && (
                                <p className="text-[11px] text-[#7C4D33]/80">
                                  คำค้นหา: {faq.keywords.join(', ')}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onUpdateFaq(faq.id, { isPopular: !faq.isPopular })}
                                title={faq.isPopular ? 'นำออกจากคำถามยอดฮิต' : 'ตั้งเป็นคำถามยอดฮิต'}
                                className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  faq.isPopular
                                    ? 'bg-[#FEF9C3] border-[#FACC15] text-[#854D0E]'
                                    : 'bg-white border-[#FCE7F3] text-[#7C4D33] hover:bg-[#FFFBEB]'
                                }`}
                              >
                                <Star
                                  className={`w-3.5 h-3.5 ${faq.isPopular ? 'fill-[#EAB308] text-[#EAB308]' : ''}`}
                                />
                                <span className="hidden @tablet:inline">ยอดฮิต</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => startEditingFaq(faq)}
                                aria-label="แก้ไขคำถาม"
                                className="min-h-[36px] min-w-[36px] rounded-xl bg-[#FDF2F8] hover:bg-[#FCE7F3] text-[#7C4D33] inline-flex items-center justify-center cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {confirmDeleteFaqId === faq.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteFaq(faq.id);
                                      setConfirmDeleteFaqId(null);
                                    }}
                                    className="min-h-[36px] px-2.5 rounded-xl bg-[#E11D48] text-white text-xs font-semibold cursor-pointer"
                                  >
                                    ยืนยันลบ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteFaqId(null)}
                                    className="min-h-[36px] px-2.5 rounded-xl bg-[#FDF2F8] text-[#7C4D33] text-xs font-semibold cursor-pointer"
                                  >
                                    ยกเลิก
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteFaqId(faq.id)}
                                  aria-label="ลบคำถาม"
                                  className="min-h-[36px] min-w-[36px] rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#BE123C] inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
        {/* ================= TAB 6: CAMERA, LINE OA & GOOGLE SHEETS (CREATOR ONLY) ================= */}
        {activeTab === 'line_camera' && adminRole === 'creator' && (
          <AdminLineCameraTab
            settings={settings}
            internetTimeSynced={internetTimeSynced}
            googleUserEmail={googleUserEmail}
            isGoogleConnected={isGoogleConnected}
            isGoogleSigningIn={isGoogleSigningIn}
            hasZeroLoginWebhook={hasZeroLoginWebhook}
            sharedSheetViewUrl={sharedSheetViewUrl}
            unsyncedKidCount={logs.filter((l) => !l.sheetSynced).length}
            unsyncedKidExtrasCount={kidExtraRecords.filter((r) => !r.sheetSynced).length}
            unsyncedCaregiverCount={caregiverLogs.filter((l) => !l.sheetSynced).length}
            totalKidCount={logs.length}
            totalKidExtrasCount={kidExtraRecords.length}
            totalCaregiverCount={caregiverLogs.length}
            totalCaregiverLeavesCount={caregiverLeaves.length}
            sheetStatusMessage={sheetStatusMessage}
            onUpdateSettings={onUpdateSettings}
            onSaveSharedWebhook={onSaveSharedWebhook}
            onTestSharedWebhook={onTestSharedWebhook}
            onGoogleSignIn={onGoogleSignIn}
            onGoogleSignOut={onGoogleSignOut}
            onRequestCreateSheet={onRequestCreateSheet}
            onRequestSyncKids={onRequestSyncKids}
            onRequestSyncKidExtras={onRequestSyncKidExtras}
            onRequestSyncCaregivers={onRequestSyncCaregivers}
            onRequestSyncCaregiverLeaves={onRequestSyncCaregiverLeaves}
            onRequestSyncBoth={onRequestSyncBoth}
          />
        )}

        {/* ================= TAB 7: CAREGIVER SHIFTS & ATTENDANCE ================= */}
        {activeTab === 'caregivers' && (
          <AdminCaregiverTab
            caregivers={caregivers}
            caregiverLogs={caregiverLogs}
            caregiverLeaves={caregiverLeaves}
            clock={clock}
            settings={settings}
            isGoogleConnected={isGoogleConnected}
            hasZeroLoginWebhook={hasZeroLoginWebhook}
            onUpdateSettings={onUpdateSettings}
            onUpdateCaregiver={onUpdateCaregiver}
            onToggleCaregiverEarlyUnlock={onToggleCaregiverEarlyUnlock}
            onForceClockOut={onForceClockOutCaregiver}
            onDeleteCaregiverLog={onDeleteCaregiverLog}
            onClearCaregiverLogs={onClearCaregiverLogs}
            onAddCaregiverLeave={onAddCaregiverLeave}
            onUpdateCaregiverLeave={onUpdateCaregiverLeave}
            onDeleteCaregiverLeave={onDeleteCaregiverLeave}
            onGoogleSignIn={onGoogleSignIn}
            onRequestCreateSheet={onRequestCreateSheet}
            onRequestSyncCaregivers={onRequestSyncCaregivers}
            adminRole={adminRole === 'creator' ? 'creator' : 'admin'}
            offHoursLogs={offHoursLogs}
            offHoursSummaries={offHoursSummaries}
            offHoursOtps={offHoursOtps}
            internetTimeOffsetMs={internetTimeOffsetMs}
            onCreateOffHoursOtp={onCreateOffHoursOtp}
            onDeleteOffHoursOtp={onDeleteOffHoursOtp}
            onCompleteOffHoursLog={onCompleteOffHoursLog}
            onDeleteOffHoursLog={onDeleteOffHoursLog}
            onLockOffHoursSummary={onLockOffHoursSummary}
            onDeleteOffHoursSummary={onDeleteOffHoursSummary}
            onOpenOffHours={onOpenOffHours}
            onOpenPermissionsTab={() => setActiveTab('permissions')}
          />
        )}

        {/* ================= TAB 8: DRIVING OT (STAR JAR & MANAGER APPROVAL) ================= */}
        {activeTab === 'driving_ot' &&
          onStartDrivingOt &&
          onArriveHomeDrivingOt &&
          onReviewDrivingOtLog &&
          onRequestDrivingOtRedemption &&
          onReviewDrivingOtRedemption && (
            <DrivingOtSection
              drivingOtLogs={drivingOtLogs}
              drivingOtRedemptions={drivingOtRedemptions}
              clock={clock}
              isManager
              reviewerLabel={adminRole === 'creator' ? 'ผู้สร้าง' : 'พี่เหว่า (ผู้จัดการ)'}
              onStartDriving={onStartDrivingOt}
              onArriveHome={onArriveHomeDrivingOt}
              onReviewDrivingLog={onReviewDrivingOtLog}
              onDeleteDrivingLog={onDeleteDrivingOtLog}
              onRequestRedemption={onRequestDrivingOtRedemption}
              onReviewRedemption={onReviewDrivingOtRedemption}
              onDeleteRedemption={onDeleteDrivingOtRedemption}
            />
          )}
      </main>

      {/* Quick 4-Digit Random OTP Modal (Available from any Admin tab) */}
      {otpQuickModalOpen && onCreateOffHoursOtp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#4A2511]/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOtpQuickModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border-2 border-[#A5B4FC] rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#EEF2FF] border-b border-[#C7D2FE] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#4338CA] text-white flex items-center justify-center shrink-0">
                  <Dices className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base text-[#312E81]">
                    สุ่มเลข 4 ตัว นอกเวลางาน
                  </h2>
                  <p className="text-xs text-[#4338CA]">
                    ออกโดย{adminRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ'} · ใช้ได้ 1 ครั้ง (15 นาที)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOtpQuickModalOpen(false)}
                aria-label="ปิดหน้าต่างเลขสุ่ม"
                className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#3730A3] hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <button
                type="button"
                onClick={() => onCreateOffHoursOtp(adminRole === 'creator' ? 'creator' : 'admin')}
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#4338CA] hover:bg-[#3730A3] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <Dices className="w-4 h-4" />
                <span>สุ่มเลข 4 ตัวใหม่ทันที</span>
              </button>

              {offHoursOtps.length === 0 ? (
                <p className="text-xs text-center text-[#7C4D33] py-4">
                  กดปุ่มด้านบนเพื่อสุ่มเลข 4 ตัว แล้วคัดลอกส่งทาง LINE ให้คนขับรถหรือผู้ใช้งานที่อยู่ไกลกันได้เลยค่ะ
                </p>
              ) : (
                <div className="space-y-2.5">
                  {offHoursOtps.slice(0, 6).map((otp) => {
                    const realNowMs = Date.now() + internetTimeOffsetMs;
                    const isExpired = !otp.used && realNowMs > otp.expiresAtMs;
                    const isActive = !otp.used && !isExpired;
                    const minsLeft = Math.max(1, Math.ceil((otp.expiresAtMs - realNowMs) / 60000));
                    return (
                      <div
                        key={otp.id}
                        className={`rounded-2xl border-2 p-3 flex items-center justify-between gap-2 ${
                          isActive
                            ? 'bg-[#EEF2FF] border-[#A5B4FC]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] opacity-75'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xl tracking-widest text-[#312E81]">
                              {otp.code}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-white border border-[#C7D2FE] text-[10px] font-semibold text-[#4338CA]">
                              {otp.issuedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#475569] mt-0.5 tabular-nums">
                            {otp.used
                              ? `ใช้แล้วโดย ${otp.usedByName || 'ผู้ใช้งาน'}`
                              : isExpired
                              ? `หมดอายุแล้ว (${formatTimeFromMs(otp.expiresAtMs)} น.)`
                              : `เหลือ ${minsLeft} นาที (ถึง ${formatTimeFromMs(otp.expiresAtMs)} น.)`}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isActive && (
                            <button
                              type="button"
                              onClick={async () => {
                                const issuer = otp.issuedByRole === 'creator' ? 'ผู้สร้าง' : 'ผู้จัดการ';
                                const text = `รหัสยืนยันนอกเวลางาน บ้านน้องหมี: ${otp.code} (ใช้ได้ 1 ครั้ง ถึงเวลา ${formatTimeFromMs(otp.expiresAtMs)} น. · ออกโดย${issuer})`;
                                try {
                                  await navigator.clipboard.writeText(text);
                                } catch {
                                  // Ignore clipboard errors
                                }
                                setCopiedQuickOtpId(otp.id);
                                window.setTimeout(
                                  () => setCopiedQuickOtpId((cur) => (cur === otp.id ? null : cur)),
                                  2000
                                );
                              }}
                              className="min-h-[34px] px-2.5 rounded-xl bg-white hover:bg-[#E0E7FF] border border-[#A5B4FC] text-[#3730A3] text-[11px] font-display font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedQuickOtpId === otp.id ? (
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
                          )}
                          {onDeleteOffHoursOtp && (
                            <button
                              type="button"
                              onClick={() => onDeleteOffHoursOtp(otp.id)}
                              aria-label="ลบเลขสุ่ม 4 ตัว"
                              className="min-h-[34px] min-w-[34px] rounded-xl bg-white hover:bg-[#FFE4E6] border border-[#FECDD3] text-[#BE123C] inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal to view saved check-in photo in Admin */}
      {previewPhotoLog?.photoDataUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#4A2511]/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewPhotoLog(null)}
        >
          <div
            className="w-full max-w-sm bg-white border-2 border-[#F9A8D4] rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#FDF2F8] border-b border-[#FCE7F3]">
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-[#4A2511] truncate">
                  {previewPhotoLog.memberNickname} · {previewPhotoLog.actionLabel}
                </p>
                <p className="text-[11px] text-[#7C4D33] font-mono">
                  {previewPhotoLog.dateKey} · {previewPhotoLog.timeString} น.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhotoLog(null)}
                aria-label="ปิดภาพตัวอย่าง"
                className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#7C4D33] hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#FFFBEB]">
              <img
                src={previewPhotoLog.photoDataUrl}
                alt={`ภาพเช็คอินของ ${previewPhotoLog.memberNickname}`}
                className="w-full h-auto rounded-2xl border border-[#FBCFE8]"
              />
            </div>
          </div>
        </div>
      )}

      <AddCustomActionModal
        open={addCustomActionOpen}
        members={members}
        caregivers={caregivers}
        adminPin={settings.adminPin}
        skipPinCheck
        defaultZone={actionZoneFilter === 'school' ? 'school' : 'holiday'}
        onClose={() => setAddCustomActionOpen(false)}
        onCreateAction={onAddCustomAction}
      />
    </div>
  );
};
