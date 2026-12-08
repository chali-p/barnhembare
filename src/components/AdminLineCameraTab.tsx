import React from 'react';
import {
  Camera,
  Cloud,
  Download,
  Globe,
  Radio,
  Sparkles,
} from 'lucide-react';
import { AppSettings, CameraFrameStyle } from '../types/routine';
import { GoogleSheetsManagerCard } from './GoogleSheetsAuthPanel';

interface AdminLineCameraTabProps {
  settings: AppSettings;
  internetTimeSynced: boolean;
  googleUserEmail: string | null;
  isGoogleConnected: boolean;
  isGoogleSigningIn: boolean;
  hasZeroLoginWebhook: boolean;
  sharedSheetViewUrl: string;
  unsyncedKidCount: number;
  unsyncedKidExtrasCount?: number;
  unsyncedCaregiverCount: number;
  totalKidCount: number;
  totalKidExtrasCount?: number;
  totalCaregiverCount: number;
  totalCaregiverLeavesCount?: number;
  sheetStatusMessage: { type: 'success' | 'error'; text: string } | null;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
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
}

const FRAME_OPTIONS: {
  id: CameraFrameStyle;
  label: string;
  desc: string;
  bg: string;
  border: string;
}[] = [
  {
    id: 'bear_pink',
    label: 'ชมพูน้องหมี',
    desc: 'กรอบชมพูพาสเทลหวานๆ',
    bg: 'bg-[#FDF2F8]',
    border: 'border-[#F9A8D4]',
  },
  {
    id: 'lemon_cream',
    label: 'ครีมเลมอน',
    desc: 'กรอบเหลืองครีมอบอุ่น',
    bg: 'bg-[#FFFBEB]',
    border: 'border-[#FCD34D]',
  },
  {
    id: 'sky_mint',
    label: 'ฟ้าพาสเทล',
    desc: 'กรอบฟ้าอ่อนสดใส',
    bg: 'bg-[#F0F9FF]',
    border: 'border-[#7DD3FC]',
  },
];

export const AdminLineCameraTab: React.FC<AdminLineCameraTabProps> = ({
  settings,
  internetTimeSynced,
  googleUserEmail,
  isGoogleConnected,
  isGoogleSigningIn,
  hasZeroLoginWebhook,
  sharedSheetViewUrl,
  unsyncedKidCount,
  unsyncedKidExtrasCount = 0,
  unsyncedCaregiverCount,
  totalKidCount,
  totalKidExtrasCount = 0,
  totalCaregiverCount,
  totalCaregiverLeavesCount = 0,
  sheetStatusMessage,
  onUpdateSettings,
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
}) => {
  return (
    <div className="space-y-5 @tablet:space-y-6">
      {/* 1. Firebase Real-Time Multi-Device Cloud Sync Summary */}
      <section className="bg-white border-2 border-[#86EFAC] rounded-3xl p-4 @tablet:p-6 space-y-4 shadow-[0_6px_22px_rgba(22,163,74,0.08)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-base @tablet:text-lg text-[#14532D] flex items-center gap-2">
              <Cloud className="w-5 h-5 text-[#16A34A] shrink-0" />
              <span>ซิงก์ข้อมูลทุกเครื่องแบบเรียลไทม์ (Firebase Cloud)</span>
            </h2>
            <p className="text-xs @tablet:text-sm text-[#166534] mt-0.5 leading-relaxed">
              เชื่อมต่อฐานข้อมูลกลางเรียบร้อยแล้ว เมื่อพี่เลี้ยงกดเข้า–ออกงานจากมือถือส่วนตัว หรือน้องเช็คอินจากแท็บเล็ต หน้าจอทุกเครื่องในบ้านจะอัปเดตให้เห็นตรงกันทันทีโดยไม่ต้องล็อกอิน Gmail
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F0FDF4] border border-[#86EFAC] text-[#15803D] font-display font-bold text-xs shrink-0">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>ซิงก์เรียลไทม์ทำงานอยู่</span>
          </span>
        </div>

        <div className="grid grid-cols-1 @tablet:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-2xl bg-[#F0FDF4]/80 border border-[#BBF7D0] p-3">
            <p className="font-display font-bold text-[#14532D]">มือถือพี่เลี้ยง ↔ จอกลางที่บ้าน</p>
            <p className="text-[#166534] mt-0.5">
              พี่เลี้ยงกดเข้า–ออกงานจากเครื่องตัวเองแล้วชื่อคนเข้าเวรจะเด้งขึ้นทุกจอทันที
            </p>
          </div>
          <div className="rounded-2xl bg-[#F0F9FF]/80 border border-[#BAE6FD] p-3">
            <p className="font-display font-bold text-[#0C4A6E] flex items-center gap-1">
              <Download className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>บันทึกรูปภาพลงเครื่องได้ทันที</span>
            </p>
            <p className="text-[#0369A1] mt-0.5">
              หลังถ่ายภาพกรอบ barnhem สามารถกดเซฟลงมือถือเพื่อส่งต่อในกลุ่ม LINE เองได้เลย
            </p>
          </div>
          <div className="rounded-2xl bg-[#FFFBEB]/80 border border-[#FDE68A] p-3">
            <p className="font-display font-bold text-[#78350F] flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-[#D97706]" />
              <span>เวลาอินเทอร์เน็ตกลาง</span>
            </p>
            <p className="text-[#92400E] mt-0.5">
              {internetTimeSynced
                ? 'ซิงก์เวลาอินเทอร์เน็ต (GMT+7) อัตโนมัติแล้ว'
                : 'กำลังซิงก์เวลาอินเทอร์เน็ต (GMT+7)'}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Google Sheets Integration (Both Kids & Caregivers — Zero-Login Mode First) */}
      <GoogleSheetsManagerCard
        settings={settings}
        googleUserEmail={googleUserEmail}
        isGoogleConnected={isGoogleConnected}
        isSigningIn={isGoogleSigningIn}
        hasZeroLoginWebhook={hasZeroLoginWebhook}
        sharedSheetViewUrl={sharedSheetViewUrl}
        unsyncedKidCount={unsyncedKidCount}
        unsyncedKidExtrasCount={unsyncedKidExtrasCount}
        unsyncedCaregiverCount={unsyncedCaregiverCount}
        totalKidCount={totalKidCount}
        totalKidExtrasCount={totalKidExtrasCount}
        totalCaregiverCount={totalCaregiverCount}
        totalCaregiverLeavesCount={totalCaregiverLeavesCount}
        sheetStatusMessage={sheetStatusMessage}
        onGoogleSignIn={onGoogleSignIn}
        onGoogleSignOut={onGoogleSignOut}
        onUpdateSettings={onUpdateSettings}
        onSaveSharedWebhook={onSaveSharedWebhook}
        onTestSharedWebhook={onTestSharedWebhook}
        onRequestCreateSheet={onRequestCreateSheet}
        onRequestSyncKids={onRequestSyncKids}
        onRequestSyncKidExtras={onRequestSyncKidExtras}
        onRequestSyncCaregivers={onRequestSyncCaregivers}
        onRequestSyncCaregiverLeaves={onRequestSyncCaregiverLeaves}
        onRequestSyncBoth={onRequestSyncBoth}
      />

      {/* 3. Cute Camera Frame & Centered "barnhem" Watermark Settings */}
      <section className="bg-white border-2 border-[#FCE7F3] rounded-3xl p-4 @tablet:p-6 space-y-5">
        <div>
          <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#DB2777] shrink-0" />
            <span>ตั้งค่ากรอบรูปน่ารัก ลายน้ำกลางภาพ และเวลาอินเทอร์เน็ต</span>
          </h2>
          <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5">
            ภาพถ่ายทุกใบจะดึงเวลาจากอินเทอร์เน็ต (GMT+7) โดยตรง ไม่ใช้เวลาจากมือถือส่วนตัว พร้อมปุ่มบันทึกรูปลงเครื่องเพื่อส่งใน LINE เองได้ทันที
          </p>
        </div>

        <div className="grid grid-cols-1 @desktop:grid-cols-2 gap-5 items-start">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="watermark-text-input"
                className="block text-xs font-semibold text-[#7C4D33] mb-1.5"
              >
                ข้อความลายน้ำตรงกลางภาพ (ค่าเริ่มต้น: barnhem)
              </label>
              <input
                id="watermark-text-input"
                type="text"
                maxLength={24}
                value={settings.cameraWatermarkText}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    cameraWatermarkText: e.target.value,
                  }))
                }
                placeholder="barnhem"
                className="w-full h-11 px-3.5 rounded-xl border-2 border-[#FCE7F3] bg-[#FDF2F8]/30 font-display font-bold text-base text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#7C4D33] mb-2">
                เลือกธีมกรอบรูปน่ารัก:
              </span>
              <div className="grid grid-cols-1 @tablet:grid-cols-3 gap-2">
                {FRAME_OPTIONS.map((opt) => {
                  const active = settings.cameraFrameStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings((prev) => ({ ...prev, cameraFrameStyle: opt.id }))
                      }
                      className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                        opt.bg
                      } ${
                        active
                          ? 'border-[#DB2777] ring-2 ring-[#F9A8D4]'
                          : `${opt.border} opacity-80 hover:opacity-100`
                      }`}
                    >
                      <div className="font-display font-bold text-xs text-[#4A2511] flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-[#DB2777]" />
                        <span>{opt.label}</span>
                      </div>
                      <div className="text-[11px] text-[#7C4D33] mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Mini Frame Preview */}
          <div className="flex justify-center">
            <div
              className={`w-full max-w-[250px] rounded-3xl p-2.5 border-2 shadow-sm ${
                FRAME_OPTIONS.find((f) => f.id === settings.cameraFrameStyle)?.bg ?? 'bg-[#FDF2F8]'
              } ${
                FRAME_OPTIONS.find((f) => f.id === settings.cameraFrameStyle)?.border ??
                'border-[#F9A8D4]'
              }`}
            >
              <div className="flex items-center justify-between px-1.5 pb-1.5 text-[11px] font-display font-bold text-[#4A2511]">
                <span>🐻 ตัวอย่างกรอบภาพ</span>
                <span className="text-[#DB2777]">หน้า/หลัง</span>
              </div>
              <div className="relative aspect-[4/3] rounded-2xl bg-gradient-to-br from-[#F9A8D4]/50 via-[#FDE68A]/40 to-[#BFDBFE]/50 border-2 border-white flex flex-col items-center justify-center overflow-hidden">
                <span
                  className="font-display font-extrabold text-2xl text-white/90 tracking-wide"
                  style={{ textShadow: '0 2px 8px rgba(74,37,17,0.45)' }}
                >
                  {settings.cameraWatermarkText.trim() || 'barnhem'}
                </span>
                <span className="mt-3 px-2.5 py-0.5 rounded-xl bg-[#4A2511]/50 border border-[#F9A8D4]/75 text-white font-mono text-xs font-bold inline-flex items-center gap-1">
                  <span>07:00:00 น.</span>
                </span>
              </div>
              <div className="mt-2 bg-white rounded-xl px-2.5 py-1.5 border border-[#FCE7F3] flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-[#FCE7F3] text-xs flex items-center justify-center shrink-0">
                  🐯
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-[11px] text-[#4A2511] truncate">
                    เสือ · รูปโปรไฟล์ &amp; ชื่อ
                  </div>
                  <div className="text-[9px] text-[#7C4D33] truncate">
                    กดบันทึกรูปไปส่งใน LINE เองได้
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
