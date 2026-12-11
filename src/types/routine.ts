export type TeamId = 'elder' | 'senior' | 'junior';

export type Gender = 'ชาย' | 'หญิง';

export type PhoneStatus = 'stored' | 'with_kid' | 'charging_deposit';

export type DayMode = 'auto' | 'normal' | 'holiday' | 'school';

export type HolidaySubMode = 'with_caretaker' | 'no_caretaker' | 'last_night';

export type VerificationMode = 'no_pin' | 'pin' | 'both' | 'camera';

export type CameraFrameStyle = 'bear_pink' | 'lemon_cream' | 'sky_mint';

export interface CustomHoliday {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

export type BuiltInActionId =
  | 'breakfast'
  | 'go_school_junior'
  | 'go_school_senior'
  | 'return_home'
  | 'uniform_and_phone'
  | 'cartoon_register'
  | 'friday_phone'
  | 'homework_extend'
  | 'bedtime_return'
  | 'sunday_wakeup'
  | 'sunday_prep_phone'
  | 'sunday_bedtime'
  | 'holiday_phone'
  | 'deposit_charge';

export type ActionId = BuiltInActionId | (string & {});

export type CustomActionScheduleType =
  | 'always'
  | 'everyday'
  | 'school_weekdays'
  | 'weekends_holidays';

export type ActionScheduleDayKey =
  | 'mon'
  | 'tue'
  | 'wed'
  | 'thu'
  | 'fri'
  | 'sat'
  | 'sun'
  | 'holiday';

export type ActionPenaltyType = 'none' | 'money' | 'free_day';

export interface ActionFineConfig {
  enabled: boolean;
  penaltyType: ActionPenaltyType; // 'none' = no penalty, 'money' = fine per minute, 'free_day' = deduct Saturday Free Day (no money fine)
  startTime: string; // "HH:MM" — starts penalty AT this exact minute (e.g. "07:21")
  perMinute: number; // Baht per minute (default 5)
  cap: number; // Max Baht per check-in (0 = unlimited)
}

export interface CustomAction {
  id: string;
  label: string;
  emoji: string;
  description: string;
  scheduleType: CustomActionScheduleType;
  scheduleDays?: ActionScheduleDayKey[]; // Optional explicit day filter (Mon..Sun + Public Holiday)
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  phoneEffect: 'none' | PhoneStatus;
  fineEnabled?: boolean;
  penaltyType?: ActionPenaltyType;
  fineStartTime?: string; // "HH:MM"
  finePerMinute?: number;
  fineCap?: number; // 0 = unlimited
  enabled?: boolean; // Toggle button ON/OFF in settings (default true)
}

export interface Member {
  id: string;
  nickname: string;
  fullName: string;
  gender: Gender;
  team: TeamId;
  birthDate?: string; // YYYY-MM-DD (Gregorian, e.g. "2006-10-12")
  pin: string; // 4-digit PIN, hidden on kid screen, visible/editable in Admin
  avatarUrl?: string; // Optional profile photo (compressed JPEG Data URL) shown on check-in & sent to LINE OA
  phoneStatus: PhoneStatus;
  noFreeDayPenalty: boolean; // สถานะติดโทษ "งด Free Day วันเสาร์"
  penaltyNote?: string;
}

export type CakeToppingType =
  | 'strawberry'
  | 'cherry'
  | 'star'
  | 'heart'
  | 'cream'
  | 'bow'
  | 'choco_chip'
  | 'blueberry';

export interface CakeToppingPlacement {
  id: string;
  type: CakeToppingType;
  x: number; // Relative X inside cake decoration box (0..100)
  y: number; // Relative Y inside cake decoration box (0..100)
}

export interface BirthdayCakeDesign {
  baseColor: string; // Default "#FFFFFF" (plain white minimalist cake)
  frostingColor: string; // Default "none" (plain white) or hex color for icing drip
  candleColor: string; // Default "#F472B6"
  sprinkles: boolean; // Rainbow sprinkles across the top
  toppings: CakeToppingPlacement[];
  decoratedByOwner?: boolean;
}

export interface CheckInLog {
  id: string;
  memberId: string;
  memberNickname: string;
  memberTeam: TeamId;
  actionId: ActionId;
  actionLabel: string;
  dateKey: string; // YYYY-MM-DD (derived from active or mocked day)
  timeString: string; // HH:MM
  timestamp: string; // ISO string
  lateMinutes: number;
  fineAmount: number;
  penaltyType?: ActionPenaltyType;
  finePaid?: boolean;
  verifiedByAdmin?: boolean;
  verificationMethod?: 'no_pin' | 'pin' | 'camera';
  photoDataUrl?: string; // Thumbnail preview of framed barnhem check-in photo
  lineDeliveryStatus?: 'sent' | 'skipped' | 'failed';
  sheetSynced?: boolean;
  note?: string;
}

export interface ActionPermission {
  actionId: ActionId;
  allowedTeams: TeamId[];
  mode: 'team' | 'individual';
  allowedMemberIds: string[];
  verificationMode?: VerificationMode; // Default 'pin' — Admin must explicitly enable 'both' or 'camera'
  customLabel?: string; // Optional admin-edited title override
  customDescription?: string; // Optional admin-edited description override
  customStartTime?: string; // Optional admin-edited start time ("HH:MM")
  customEndTime?: string; // Optional admin-edited end time ("HH:MM")
  customTimeWindowLabel?: string; // Optional admin-edited displayed time text
  customScheduleDays?: ActionScheduleDayKey[]; // Optional explicit day filter (Mon..Sun + Public Holiday)
  customFineEnabled?: boolean; // Separate late-penalty toggle per command
  customPenaltyType?: ActionPenaltyType; // 'none' | 'money' | 'free_day'
  customFineStartTime?: string; // "HH:MM" — starts fining/penalizing AT this time (separate from button close time)
  customFinePerMinute?: number; // Baht per late minute (1..500)
  customFineCap?: number; // Max Baht per check-in (0 = unlimited)
  enabled?: boolean; // Toggle button ON/OFF in settings (default true)
}

export interface MockTimeConfig {
  enabled: boolean;
  dateString?: string; // Optional YYYY-MM-DD for testing exact holidays/long weekends
  dayOfWeek: number; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  hour: number;
  minute: number;
}

export type FestivalThemeOverride =
  | 'auto'
  | 'normal'
  | 'new_year'
  | 'childrens_day'
  | 'chinese_new_year'
  | 'valentine'
  | 'songkran'
  | 'mothers_day'
  | 'halloween'
  | 'loy_krathong'
  | 'fathers_day'
  | 'christmas';

export type BearEyeQuickLinkKey =
  | 'morning_checkin'
  | 'purchase_request'
  | 'health_update'
  | 'staff_attendance'
  | 'staff_leave'
  | 'action_settings';

export type BearEyeQuickLinks = Partial<Record<BearEyeQuickLinkKey, string>>;

export interface AppSettings {
  dayMode: DayMode;
  holidaySubMode: HolidaySubMode;
  autoHolidayHasCaretaker: boolean; // Used when dayMode === 'auto' detects a public holiday / long weekend
  customHolidays: CustomHoliday[];
  schoolJuniorCutoff: string; // "06:45" — late fee for junior starts after this minute
  schoolSeniorCutoff: string; // "07:10" — late fee for senior/elder starts after this minute
  mockTime: MockTimeConfig;
  adminPin: string; // Default "9292"
  cameraWatermarkText: string; // Centered watermark text on camera photos (default "barnhem")
  cameraFrameStyle: CameraFrameStyle; // Cute frame theme for camera check-in photos
  festivalThemeOverride: FestivalThemeOverride; // 'auto' or pre-selected festival theme ahead of festival day
  lineNotifyEnabled: boolean; // Send camera check-in photos automatically to LINE Official Account
  lineNotifyOnPinCheckIn: boolean; // Also send text/flex alert to LINE OA when confirming via Name+PIN
  lineCustomTargetId: string; // Optional LINE Group/User ID override (non-secret routing ID)
  caregiverWeekendSchoolDay: boolean; // ถ้ามีเด็กไปโรงเรียนวันเสาร์-อาทิตย์ ย้ายกะ B -> กะ A
  caregiverAttendanceEnabled?: boolean; // เปิด-ปิดโหมดลงเวลาเข้า-ออกงานพนักงาน (ค่าเริ่มต้น true · ปิด = เหลือเฉพาะแจ้งลาปฏิทิน + ขึ้นเวรเข้างานอัตโนมัติ)
  caregiverRequirePin: boolean; // บังคับใส่ PIN 4 หลักก่อนกดเข้างานพี่เลี้ยง (ค่าเริ่มต้น true)
  caregiverRequireCamera?: boolean; // บังคับเช็คอิน-เช็คเอาท์ด้วยกล้องเท่านั้น (ค่าเริ่มต้น false)
  caregiverLineNotifyEnabled: boolean; // ส่งแจ้งเตือน/ภาพถ่ายเข้า-ออกงานพี่เลี้ยงเข้า LINE OA
  caregiverEarlyUnlockDateKey?: string; // YYYY-MM-DD ที่ผู้จัดการ/ผู้สร้างปลดล็อคให้เข้างานก่อนเวลาได้
  caregiverEarlyUnlockIds?: string[]; // รายชื่อ ID พี่เลี้ยงที่ได้รับสิทธิ์เข้างานก่อนเวลาของวันนั้น
  caregiverBlockedLeaveDates?: string[]; // วันที่ผู้จัดการล็อคว่าไม่สมควรหยุด (ห้ามแจ้งลา)
  caregiverBlockedLeaveNote?: string; // หมายเหตุแจ้งเตือนจากผู้จัดการสำหรับวันที่งดลา
  googleSheetId: string; // Non-secret Google Spreadsheet ID created or linked by user
  googleSheetTitle: string; // Friendly title of the linked Google Spreadsheet
  googleSheetUrl: string; // Direct URL to open the linked Google Spreadsheet
  googleSheetWebhookUrl: string; // Optional Google Apps Script Web App URL (no Gmail sign-in required!)
  bearEyeQuickLinks?: BearEyeQuickLinks; // Editable custom links for the 6 right-eye hub items
}

export type CaregiverShiftCode = 'A' | 'B' | 'C' | 'D';

export interface Caregiver {
  id: string;
  nickname: string; // e.g. พี่กุ๊ก, พี่เอก, พี่เกด, พี่กิ๊ก
  englishName: string; // e.g. P'Kuk, P'Ek, P'Kade, P'Kik
  emoji: string;
  pin: string; // 4-digit PIN (default 1111/2222/3333/4444, editable by caregiver & visible to admin)
}

export interface CaregiverShiftLog {
  id: string;
  caregiverId: string;
  caregiverNickname: string;
  shiftCode: CaregiverShiftCode;
  dateKey: string; // YYYY-MM-DD when clocked in
  clockInTime: string; // HH:MM
  clockInMs: number; // Effective timestamp in ms when clocked in
  unlockClockOutMs: number; // clockInMs + 8 hours
  clockOutTime?: string; // HH:MM
  clockOutMs?: number; // Effective timestamp in ms when clocked out
  workedMinutes?: number;
  status: 'on_duty' | 'completed';
  isSwapShift?: boolean;
  verificationMethod?: 'pin' | 'camera';
  photoDataUrl?: string; // Thumbnail preview of framed barnhem clock-in photo
  clockOutPhotoDataUrl?: string; // Optional thumbnail of clock-out photo
  lineDeliveryStatus?: 'sent' | 'skipped' | 'failed';
  sheetSynced?: boolean;
  note?: string;
}

export type CaregiverLeaveFormKind = 'advance' | 'urgent';

export type CaregiverAdvanceLeaveType =
  | 'quota_30' // ใช้วันหยุด 30 วัน
  | 'personal' // ลากิจ
  | 'sick_cert' // ลาป่วย (มีใบรับรองแพทย์)
  | 'sick_no_cert'; // ลาป่วย (ไม่มีใบรับรองแพทย์)

export type CaregiverUrgentLeaveType =
  | 'sudden' // ลากะทันหัน
  | 'sick' // ลาป่วย
  | 'personal' // ลากิจ
  | 'swap_shift' // แลกกะ
  | 'early_exit'; // ลางานด่วน 10 วิ (ออกก่อนเวลา · บริษัทอนุญาตไม่หักวันลา)

export type CaregiverLeaveType = CaregiverAdvanceLeaveType | CaregiverUrgentLeaveType;

export type CaregiverLeaveStatus =
  | 'pending' // รออนุมัติ (สีส้มบนปฏิทิน)
  | 'approved' // อนุมัติแล้ว / รับทราบแล้ว (สีเขียวบนปฏิทิน)
  | 'admin_recorded' // แอดมินบันทึกโดยตรง (สีน้ำเงินบนปฏิทิน)
  | 'cancelled'; // ยกเลิกลา

export type CaregiverUrgentPeriod = 'full_day' | 'half_morning' | 'from_time';

export interface CaregiverLeaveRequest {
  id: string;
  formKind: CaregiverLeaveFormKind;
  caregiverId: string;
  caregiverNickname: string;
  leaveType: CaregiverLeaveType;
  dates: string[]; // Sorted unique YYYY-MM-DD (weekly off days excluded for advance leave)
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  quotaDays: number; // Quota days deducted (0 for swap_shift; weekly off days excluded)
  year: number; // Gregorian year (e.g. 2026) — quota resets every year, no rollover
  noticeDays: number; // Calendar days between submission date and startDate
  status: CaregiverLeaveStatus;
  reason?: string;
  urgentPeriod?: CaregiverUrgentPeriod;
  urgentFromTime?: string; // e.g. '11:00' | '13:00' | '15:00' | '17:00'
  replacementCaregiverId?: string; // Caregiver ID or 'manager_assign'
  replacementCaregiverName?: string;
  affectedShiftCode?: CaregiverShiftCode | 'OFF';
  affectsNightWatch?: boolean;
  createdAtIso: string; // Used for FIFO admin consideration order
  updatedAtIso?: string;
  adminNote?: string;
}

export interface CaregiverLeaveUpdatePatch {
  leaveType?: CaregiverLeaveType;
  dates?: string[];
  startDate?: string;
  endDate?: string;
  quotaDays?: number;
  year?: number;
  noticeDays?: number;
  reason?: string;
  status?: CaregiverLeaveStatus;
  replacementCaregiverId?: string;
  replacementCaregiverName?: string;
  adminNote?: string;
  updatedAtIso?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  keywords?: string[]; // Extra Thai keywords to trigger this answer automatically
  isPopular: boolean; // Show as a quick-tap chip in the Q&A modal
}

export type KidExtraCategory =
  | 'illness' // 1. แจ้งเจ็บป่วย
  | 'lost_item' // 2. แจ้งของหาย
  | 'purchase_request' // 3. เบิกซื้อของ/ใบเสร็จ
  | 'receipt' // 4. ใบเสร็จต่างๆ
  | 'clothing_size' // 5. อัพเดทไซส์เสื้อผ้ารองเท้า
  | 'health_metrics'; // 6. อัพเดทสุขภาพ น้ำหนัก ส่วนสูง

export type KidExtraStatus = 'pending' | 'resolved';

export interface KidExtraRecord {
  id: string;
  category: KidExtraCategory;
  memberId: string; // Child member ID or 'house' for general house receipt
  memberNickname: string;
  memberTeam: TeamId | 'house';
  dateKey: string; // YYYY-MM-DD
  timeString: string; // HH:MM
  title: string; // Primary item / symptom / summary
  details?: string; // Symptoms, lost location, notes
  severity?: 'low' | 'medium' | 'high'; // For illness
  temperatureC?: number; // Optional body temperature for illness
  location?: string; // Last seen location for lost_item
  amountBaht?: number; // For purchase_request / receipt
  shirtSize?: string; // For clothing_size
  pantsSize?: string; // For clothing_size
  shoeSize?: string; // For clothing_size
  weightKg?: number; // For health_metrics
  heightCm?: number; // For health_metrics
  healthNote?: string; // Allergies / health observations for health_metrics
  photoDataUrl?: string; // Local-only compressed JPEG thumbnail (never stored in Firestore)
  status: KidExtraStatus;
  handledBy?: string; // Caregiver / Admin nickname who resolved it
  handledNote?: string;
  sheetSynced?: boolean;
  createdAtIso: string;
}

export type OffHoursPersonRole = 'driver' | 'caregiver' | 'member' | 'other';

export type OffHoursAuthMethod = 'admin_pin' | 'creator_pin' | 'admin_otp' | 'creator_otp';

export interface OffHoursLog {
  id: string;
  personRole: OffHoursPersonRole;
  personId?: string;
  personName: string;
  dateKey: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  startMs: number;
  endTime?: string; // HH:MM
  endMs?: number;
  durationMinutes?: number;
  status: 'active' | 'completed';
  reason: string;
  note?: string;
  authMethod: OffHoursAuthMethod;
  authOtpCode?: string; // Recorded only when verified via 1-time random 4-digit OTP
  authorizedByRole: 'admin' | 'creator';
  verificationMethod?: 'pin' | 'camera';
  photoDataUrl?: string; // Local-only thumbnail (never stored in Firestore)
  endPhotoDataUrl?: string; // Local-only thumbnail
  sheetSynced?: boolean;
  createdAtIso: string;
}

export interface OffHoursOtp {
  id: string;
  code: string; // 4-digit random code
  issuedByRole: 'admin' | 'creator';
  createdAtMs: number;
  expiresAtMs: number;
  used: boolean;
  usedByName?: string;
  usedAtMs?: number;
}

export interface OffHoursDailySummary {
  id: string; // Deterministic per dateKey + person key (e.g. ohsum-2026-12-08-abc123)
  dateKey: string; // YYYY-MM-DD
  personRole: OffHoursPersonRole;
  personId?: string;
  personName: string;
  sessionCount: number; // Number of completed rounds summarized
  sessionIds: string[]; // IDs of included OffHoursLog entries
  totalMinutes: number; // Locked total off-hours minutes for this day
  lockedTime: string; // HH:MM when summary was locked
  lockedAtMs: number;
  authMethod: OffHoursAuthMethod;
  authOtpCode?: string;
  authorizedByRole: 'admin' | 'creator';
  note?: string;
  sheetSynced?: boolean;
  createdAtIso: string;
}

export type DrivingOtDriverId = 'cg-kik' | 'cg-kuk';

export type DrivingOtLogStatus = 'driving' | 'pending' | 'approved' | 'rejected';

export interface DrivingOtLog {
  id: string;
  driverId: DrivingOtDriverId;
  driverName: string; // e.g., 'พี่กิ๊ก' | 'พี่กุ๊ก'
  destination: string; // Selected Quick Chip or custom location
  note?: string; // Additional mission details
  dateKey: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  startMs: number;
  endTime?: string; // HH:MM
  endMs?: number;
  durationMinutes?: number; // Integer net minutes
  hoursNet?: number; // Rounded decimal hours (e.g. 2.5)
  status: DrivingOtLogStatus;
  reviewedBy?: string; // e.g., 'พี่เหว่า (ผู้จัดการ)'
  reviewedAtIso?: string;
  reviewNote?: string;
  createdAtIso: string;
}

export type DrivingOtRedemptionStatus = 'pending' | 'approved' | 'rejected';

export interface DrivingOtRedemption {
  id: string;
  driverId: DrivingOtDriverId;
  driverName: string; // 'พี่กิ๊ก' | 'พี่กุ๊ก'
  leaveDate: string; // YYYY-MM-DD requested holiday date
  daysRequested: number; // Default 1 (1 day = 8 hours)
  hoursDeducted: number; // Default 8 (daysRequested * 8)
  reason?: string;
  status: DrivingOtRedemptionStatus;
  reviewedBy?: string;
  reviewedAtIso?: string;
  reviewNote?: string;
  createdAtIso: string;
}

export interface AppStateData {
  members: Member[];
  logs: CheckInLog[];
  permissions: Record<string, ActionPermission>;
  customActions: CustomAction[];
  birthdayCakes: Record<string, BirthdayCakeDesign>; // Keyed by `${memberId}-${year}`
  faqItems: FaqItem[];
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  kidExtraRecords: KidExtraRecord[];
  offHoursLogs: OffHoursLog[];
  offHoursOtps: OffHoursOtp[];
  offHoursSummaries: OffHoursDailySummary[];
  drivingOtLogs: DrivingOtLog[];
  drivingOtRedemptions: DrivingOtRedemption[];
  settings: AppSettings;
}

export interface ActionDefinition {
  id: ActionId;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
  timeWindowLabel: string;
  scheduleDaysLabel?: string;
  category: 'routine' | 'phone' | 'special';
  requiresUniformChecked?: boolean;
  caretakerAssistsJunior?: boolean; // For Sunday morning wake-up
  isAlwaysAvailable?: boolean;
  isCustom?: boolean;
  fineConfig?: ActionFineConfig;
  resolvedStartTime?: string;
  resolvedEndTime?: string;
  isLockedOutsideWindow?: boolean;
  ruleStartTime?: string;
  ruleEndTime?: string;
  ruleWindowLabel?: string;
}

// ---------------------------------------------------------------------------
// LINE OA Rich Menu Standalone Pages (?page=...) & Dedicated Firestore v2 Types
// ---------------------------------------------------------------------------

export type LinePageParam =
  | 'register'
  | 'wakeup'
  | 'shopping'
  | 'health'
  | 'attendance'
  | 'leave'
  | 'settings';

export type UserV2Role = 'kid' | 'staff';

export interface UserV2Record {
  id: string;
  nickname: string;
  role: UserV2Role;
  pin: string;
  createdAtMs?: number;
}

export type WakeupAllowedMode = 'sunday_only' | 'everyday' | 'custom_days';

export interface SystemSettingsV2 {
  id: 'kid_controls';
  wakeupAllowedMode: WakeupAllowedMode;
  wakeupAllowedDays: number[]; // 0 = Sun, 1 = Mon, ..., 6 = Sat (default: [0] Sunday only)
  wakeupEnabled: boolean;
  shoppingEnabled: boolean;
  healthEnabled: boolean;
  updatedBy?: string;
  updatedAtMs?: number;
}

export interface MorningCheckInV2Record {
  id: string;
  userId: string;
  nickname: string;
  wakeUpTime: string; // HH:MM
  dateKey: string; // YYYY-MM-DD
  note?: string;
  createdAtMs?: number;
}

export type SupplyRequestV2Status = 'pending' | 'approved' | 'purchased';

export interface SupplyRequestV2Record {
  id: string;
  userId: string;
  nickname: string;
  itemName: string;
  quantity: string;
  estimatedPrice?: number;
  receiptImageUrl?: string;
  note?: string;
  dateKey: string; // YYYY-MM-DD
  timeString: string; // HH:MM
  status: SupplyRequestV2Status;
  createdAtMs?: number;
}

export interface HealthLogV2Record {
  id: string;
  userId: string;
  nickname: string;
  weightKg: number;
  heightCm: number;
  symptoms?: string;
  monthKey: string; // YYYY-MM
  dateKey: string; // YYYY-MM-DD
  timeString: string; // HH:MM
  createdAtMs?: number;
}

