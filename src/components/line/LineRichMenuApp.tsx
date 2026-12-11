import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  HeartPulse,
  KeyRound,
  LogOut,
  Settings,
  ShoppingBag,
  Sparkles,
  Sun,
  UserPlus,
} from 'lucide-react';
import {
  DEFAULT_SYSTEM_SETTINGS_V2,
  lookupUserV2ByPin,
  subscribeSystemSettingsV2,
} from '../../services/lineRichMenuFirestoreService';
import {
  AppSettings,
  Caregiver,
  CaregiverLeaveRequest,
  CaregiverLeaveUpdatePatch,
  CaregiverShiftCode,
  CaregiverShiftLog,
  LinePageParam,
  SystemSettingsV2,
  UserV2Record,
  UserV2Role,
} from '../../types/routine';
import { EffectiveClock } from '../../utils/scheduleEngine';
import {
  CaregiverAttendanceSubmissionMeta,
  CaregiverAttendanceSyncResult,
} from '../CaregiverShiftModal';
import { PinPad } from '../PinPad';
import { LineHealthPage, LineShoppingPage, LineWakeupPage } from './LineKidPages';
import { LineRegisterPage } from './LineRegisterPage';
import {
  LineSettingsPage,
  LineStaffAttendancePage,
  LineStaffLeavePage,
} from './LineStaffPages';

interface LineRichMenuAppProps {
  initialPage: LinePageParam;
  caregivers: Caregiver[];
  caregiverLogs: CaregiverShiftLog[];
  caregiverLeaves: CaregiverLeaveRequest[];
  clock: EffectiveClock;
  settings: AppSettings;
  internetTimeOffsetMs: number;
  internetTimeSynced: boolean;
  onClockIn: (
    caregiver: Caregiver,
    shiftCode: CaregiverShiftCode,
    isSwapShift: boolean,
    meta: CaregiverAttendanceSubmissionMeta
  ) => Promise<CaregiverAttendanceSyncResult | void> | void;
  onClockOut: (
    logId: string,
    meta?: CaregiverAttendanceSubmissionMeta
  ) => Promise<CaregiverAttendanceSyncResult | void> | void;
  onAddCaregiverLeave: (leave: CaregiverLeaveRequest) => void;
  onUpdateCaregiverLeave: (leaveId: string, patch: CaregiverLeaveUpdatePatch) => void;
  onDeleteCaregiverLeave: (leaveId: string) => void;
}

interface PageMeta {
  title: string;
  subtitle: string;
  requiredRole: UserV2Role | 'any';
  accentClass: string;
  iconBgClass: string;
  icon: React.ReactNode;
}

function getPageMeta(page: LinePageParam): PageMeta {
  switch (page) {
    case 'register':
      return {
        title: 'ลงทะเบียนใช้งานครั้งแรก',
        subtitle: 'ตั้งชื่อเล่น เลือกบทบาท และตั้งรหัส PIN 4 หลัก',
        requiredRole: 'any',
        accentClass: 'border-[#FBCFE8]',
        iconBgClass: 'bg-[#FDF2F8] text-[#DB2777] border-[#FBCFE8]',
        icon: <UserPlus className="w-6 h-6" />,
      };
    case 'wakeup':
      return {
        title: 'เช็กอินตื่นเช้า',
        subtitle: 'เฉพาะน้อง (Kid) · กรอกรหัส PIN 4 หลักเพื่อเช็กอิน',
        requiredRole: 'kid',
        accentClass: 'border-[#A7F3D0]',
        iconBgClass: 'bg-[#EEF7F2] text-[#059669] border-[#A7F3D0]',
        icon: <Sun className="w-6 h-6" />,
      };
    case 'shopping':
      return {
        title: 'เบิกรายการซื้อของใช้',
        subtitle: 'เฉพาะน้อง (Kid) · ส่งคำขอซื้อของใช้และแนบรูปภาพ/ใบเสร็จ',
        requiredRole: 'kid',
        accentClass: 'border-[#FBCFE8]',
        iconBgClass: 'bg-[#FDF2F8] text-[#DB2777] border-[#FBCFE8]',
        icon: <ShoppingBag className="w-6 h-6" />,
      };
    case 'health':
      return {
        title: 'อัปเดตสุขภาพประจำเดือน',
        subtitle: 'เฉพาะน้อง (Kid) · บันทึกน้ำหนัก ส่วนสูง และอาการเบื้องต้น',
        requiredRole: 'kid',
        accentClass: 'border-[#FDE68A]',
        iconBgClass: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
        icon: <HeartPulse className="w-6 h-6" />,
      };
    case 'attendance':
      return {
        title: 'ลงเวลาเข้า–ออกงาน',
        subtitle: 'เฉพาะพี่เลี้ยง/ผู้ใหญ่ (Staff) · เชื่อมต่อระบบเข้าเวรหลัก',
        requiredRole: 'staff',
        accentClass: 'border-[#A7F3D0]',
        iconBgClass: 'bg-[#EEF7F2] text-[#059669] border-[#A7F3D0]',
        icon: <Clock className="w-6 h-6" />,
      };
    case 'leave':
      return {
        title: 'แจ้งลางานพี่เลี้ยง',
        subtitle: 'เฉพาะพี่เลี้ยง/ผู้ใหญ่ (Staff) · ลาล่วงหน้าหรือแจ้งลาด่วน',
        requiredRole: 'staff',
        accentClass: 'border-[#FBCFE8]',
        iconBgClass: 'bg-[#FDF2F8] text-[#DB2777] border-[#FBCFE8]',
        icon: <CalendarDays className="w-6 h-6" />,
      };
    case 'settings':
      return {
        title: 'ตั้งค่า & สรุปข้อมูลน้อง',
        subtitle: 'เฉพาะพี่เลี้ยง/ผู้ใหญ่ (Staff) · จัดการปุ่มเด็กและดูสรุปเรียลไทม์',
        requiredRole: 'staff',
        accentClass: 'border-[#FDE68A]',
        iconBgClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
        icon: <Settings className="w-6 h-6" />,
      };
  }
}

export const LineRichMenuApp: React.FC<LineRichMenuAppProps> = ({
  initialPage,
  caregivers,
  caregiverLogs,
  caregiverLeaves,
  clock,
  settings,
  internetTimeOffsetMs,
  internetTimeSynced,
  onClockIn,
  onClockOut,
  onAddCaregiverLeave,
  onUpdateCaregiverLeave,
  onDeleteCaregiverLeave,
}) => {
  const [activePage, setActivePage] = useState<LinePageParam>(initialPage);
  const [systemSettings, setSystemSettings] = useState<SystemSettingsV2>(
    DEFAULT_SYSTEM_SETTINGS_V2
  );
  const [unlockedUser, setUnlockedUser] = useState<UserV2Record | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinNotFound, setPinNotFound] = useState(false);
  const [pinShakeKey, setPinShakeKey] = useState(0);
  const [isLookingUpPin, setIsLookingUpPin] = useState(false);
  const [successResetState, setSuccessResetState] = useState<{
    title: string;
    subtitle?: string;
  } | null>(null);

  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = subscribeSystemSettingsV2((next) => {
      setSystemSettings(next);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const clearResetTimer = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  const resetToPinGate = useCallback(() => {
    clearResetTimer();
    setSuccessResetState(null);
    setUnlockedUser(null);
    setPinValue('');
    setPinError('');
    setPinNotFound(false);
  }, [clearResetTimer]);

  const handleNavigatePage = useCallback(
    (nextPage: LinePageParam) => {
      clearResetTimer();
      setActivePage(nextPage);
      setSuccessResetState(null);
      setUnlockedUser(null);
      setPinValue('');
      setPinError('');
      setPinNotFound(false);

      if (typeof window !== 'undefined') {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('page', nextPage);
          window.history.replaceState({}, '', url.toString());
        } catch {
          // Ignore URL history errors inside constrained webviews
        }
      }
    },
    [clearResetTimer]
  );

  const triggerSuccessAutoReset = useCallback(
    (title: string, subtitle?: string) => {
      clearResetTimer();
      setSuccessResetState({ title, subtitle });
      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        setSuccessResetState(null);
        setUnlockedUser(null);
        setPinValue('');
        setPinError('');
        setPinNotFound(false);
      }, 2000);
    },
    [clearResetTimer]
  );

  const pageMeta = useMemo(() => getPageMeta(activePage), [activePage]);

  const verifyPinAndUnlock = useCallback(
    async (digits: string) => {
      if (digits.length !== 4 || isLookingUpPin) return;
      setIsLookingUpPin(true);
      setPinError('');
      setPinNotFound(false);
      try {
        const found = await lookupUserV2ByPin(digits);
        if (!found) {
          setPinError('ไม่พบรหัส PIN นี้ กรุณากดลงทะเบียนใช้งานครั้งแรก');
          setPinNotFound(true);
          setPinValue('');
          setPinShakeKey((k) => k + 1);
          return;
        }

        if (pageMeta.requiredRole === 'kid' && found.role !== 'kid') {
          setPinError('หน้านี้สำหรับน้อง (Kid) เท่านั้น');
          setPinValue('');
          setPinShakeKey((k) => k + 1);
          return;
        }

        if (pageMeta.requiredRole === 'staff' && found.role !== 'staff') {
          setPinError('หน้านี้สำหรับพี่เลี้ยง/ผู้ใหญ่เท่านั้น');
          setPinValue('');
          setPinShakeKey((k) => k + 1);
          return;
        }

        setUnlockedUser(found);
        setPinValue('');
        setPinError('');
        setPinNotFound(false);
      } finally {
        setIsLookingUpPin(false);
      }
    },
    [isLookingUpPin, pageMeta.requiredRole]
  );

  const handlePinChange = useCallback(
    (next: string) => {
      if (isLookingUpPin) return;
      setPinValue(next);
      if (pinError) setPinError('');
      if (pinNotFound) setPinNotFound(false);
      if (next.length === 4) {
        void verifyPinAndUnlock(next);
      }
    },
    [isLookingUpPin, pinError, pinNotFound, verifyPinAndUnlock]
  );

  return (
    <div className="min-h-dvh w-full bg-gradient-to-b from-[#FFF5F7] via-[#FCFBF7] to-[#EEF7F2] px-3 py-5 @tablet:px-6 @tablet:py-8">
      <div className="w-full max-w-xl mx-auto space-y-4">
        {/* Clean Minimal LINE App Header (No main Navbar/Tabs) */}
        <header
          className={`rounded-3xl bg-white/95 border-2 ${pageMeta.accentClass} shadow-sm px-4 py-4 @tablet:px-5 flex items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${pageMeta.iconBgClass}`}
            >
              {pageMeta.icon}
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] leading-snug">
                {pageMeta.title}
              </h1>
              <p className="text-xs text-[#7C4D33] truncate">{pageMeta.subtitle}</p>
            </div>
          </div>

          {activePage !== 'register' && unlockedUser && !successResetState && (
            <button
              type="button"
              onClick={resetToPinGate}
              className="shrink-0 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFFDF9] hover:bg-[#FFFBEB] border border-[#FDE68A] text-xs font-display font-semibold text-[#7C4D33] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>เปลี่ยนคน</span>
            </button>
          )}
        </header>

        {/* Main Content Switcher */}
        {activePage === 'register' ? (
          <LineRegisterPage onNavigatePage={handleNavigatePage} />
        ) : successResetState ? (
          /* 2-Second Confirmation Card before auto-resetting back to PIN Pad */
          <div className="rounded-3xl bg-white/95 border-2 border-[#A7F3D0] shadow-xl p-7 text-center space-y-5">
            <div className="w-16 h-16 rounded-3xl bg-[#ECFDF5] border-2 border-[#6EE7B7] text-[#059669] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display font-bold text-xl text-[#065F46]">
                {successResetState.title}
              </h2>
              {successResetState.subtitle && (
                <p className="text-sm text-[#5C321A]">{successResetState.subtitle}</p>
              )}
            </div>
            <div className="rounded-2xl bg-[#EEF7F2] border border-[#A7F3D0] px-4 py-2.5 text-xs text-[#047857] inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>กำลังรีเซ็ตหน้าจอเพื่อรอรับรหัส PIN คนถัดไป...</span>
            </div>
            <div>
              <button
                type="button"
                onClick={resetToPinGate}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-display font-bold text-sm cursor-pointer transition-colors"
              >
                ตกลง / คนถัดไป
              </button>
            </div>
          </div>
        ) : !unlockedUser ? (
          /* Shared Full-Screen 4-Digit PIN Gate */
          <div className="rounded-3xl bg-white/95 border-2 border-[#FBCFE8] shadow-xl p-5 @tablet:p-7 space-y-5">
            <div className="text-center space-y-1.5">
              <div className="w-14 h-14 rounded-2xl bg-[#FDF2F8] border-2 border-[#FBCFE8] text-[#DB2777] flex items-center justify-center mx-auto">
                <KeyRound className="w-7 h-7" />
              </div>
              <h2 className="font-display font-bold text-lg text-[#4A2511]">
                กรอกรหัส PIN 4 หลักเพื่อเข้าใช้งาน
              </h2>
              <p className="text-xs text-[#7C4D33]">
                {pageMeta.requiredRole === 'kid'
                  ? 'สำหรับน้อง (Kid) ที่ลงทะเบียนรหัสไว้แล้ว'
                  : 'สำหรับพี่เลี้ยง / ผู้ใหญ่ (Staff) ที่ลงทะเบียนรหัสไว้แล้ว'}
              </p>
            </div>

            <PinPad
              value={pinValue}
              onChange={handlePinChange}
              errorMessage={pinError || undefined}
              shakeKey={pinShakeKey}
              label={isLookingUpPin ? 'กำลังตรวจสอบรหัส PIN...' : 'แตะปุ่มตัวเลข 4 หลัก'}
              helperText="ระบบจะเข้าสู่หน้าใช้งานอัตโนมัติเมื่อกรอกครบ 4 หลัก"
            />

            {pinError && (
              <div
                role="alert"
                className="rounded-2xl bg-[#FFF1F2] border-2 border-[#FDA4AF] p-4 space-y-3 text-center"
              >
                <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#BE123C]">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <span>{pinError}</span>
                </div>
                {pinNotFound && (
                  <button
                    type="button"
                    onClick={() => handleNavigatePage('register')}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#DB2777] hover:bg-[#BE185D] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>ไปหน้าลงทะเบียนใช้งานครั้งแรก</span>
                  </button>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-[#FCE7F3] text-center">
              <button
                type="button"
                onClick={() => handleNavigatePage('register')}
                className="text-xs font-display font-semibold text-[#9D174D] hover:underline cursor-pointer"
              >
                ยังไม่มีรหัส 4 หลัก? กดลงทะเบียนใช้งานครั้งแรกที่นี่
              </button>
            </div>
          </div>
        ) : (
          /* Unlocked User Greeting + Active Feature Screen */
          <div className="space-y-4">
            <div className="rounded-3xl bg-white/95 border-2 border-[#A7F3D0] shadow-sm px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#6EE7B7] text-[#059669] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display font-bold text-base text-[#065F46] truncate">
                    สวัสดี {unlockedUser.nickname}
                  </p>
                  <p className="text-xs text-[#047857]">
                    {unlockedUser.role === 'staff'
                      ? 'ยืนยันตัวตนพี่เลี้ยง/ผู้ใหญ่เรียบร้อยแล้ว'
                      : 'ยืนยันตัวตนน้องเรียบร้อยแล้ว'}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-white/95 border-2 border-[#FCE7F3] shadow-xl p-4 @tablet:p-6">
              {activePage === 'wakeup' && (
                <LineWakeupPage
                  user={unlockedUser}
                  clock={clock}
                  systemSettings={systemSettings}
                  onSuccessAutoReset={triggerSuccessAutoReset}
                />
              )}
              {activePage === 'shopping' && (
                <LineShoppingPage
                  user={unlockedUser}
                  clock={clock}
                  systemSettings={systemSettings}
                  onSuccessAutoReset={triggerSuccessAutoReset}
                />
              )}
              {activePage === 'health' && (
                <LineHealthPage
                  user={unlockedUser}
                  clock={clock}
                  systemSettings={systemSettings}
                  onSuccessAutoReset={triggerSuccessAutoReset}
                />
              )}
              {activePage === 'attendance' && (
                <LineStaffAttendancePage
                  user={unlockedUser}
                  caregivers={caregivers}
                  caregiverLogs={caregiverLogs}
                  caregiverLeaves={caregiverLeaves}
                  clock={clock}
                  settings={settings}
                  internetTimeOffsetMs={internetTimeOffsetMs}
                  internetTimeSynced={internetTimeSynced}
                  onClockIn={onClockIn}
                  onClockOut={onClockOut}
                  onSuccessAutoReset={triggerSuccessAutoReset}
                />
              )}
              {activePage === 'leave' && (
                <LineStaffLeavePage
                  user={unlockedUser}
                  caregivers={caregivers}
                  caregiverLeaves={caregiverLeaves}
                  clock={clock}
                  settings={settings}
                  onAddCaregiverLeave={onAddCaregiverLeave}
                  onUpdateCaregiverLeave={onUpdateCaregiverLeave}
                  onDeleteCaregiverLeave={onDeleteCaregiverLeave}
                  onSuccessAutoReset={triggerSuccessAutoReset}
                />
              )}
              {activePage === 'settings' && (
                <LineSettingsPage
                  user={unlockedUser}
                  clock={clock}
                  systemSettings={systemSettings}
                  onSuccessAutoReset={triggerSuccessAutoReset}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
