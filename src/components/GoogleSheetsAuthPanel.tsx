import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FlaskConical,
  Link2,
  LogOut,
  Plus,
  Save,
  Send,
  X,
  Zap,
} from 'lucide-react';
import { AppSettings } from '../types/routine';
import {
  BAAN_NONG_MEE_APPS_SCRIPT,
  buildSpreadsheetUrl,
  isValidAppsScriptWebhookUrl,
  parseSpreadsheetIdFromInput,
  SHEET_TAB_CAREGIVER_LEAVES,
  SHEET_TAB_CAREGIVERS,
  SHEET_TAB_KID_EXTRAS,
  SHEET_TAB_KIDS,
  SHEET_TAB_UNIFIED,
} from '../services/googleSheetsService';

interface GoogleSignInButtonProps {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}

/**
 * Official Google Identity Services "Sign in with Google" button styling.
 */
export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  onClick,
  disabled = false,
  label = 'Sign in with Google',
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#F8FAFC] active:bg-[#F1F5F9] border border-[#747775]/45 text-[#1F1F1F] font-medium text-sm inline-flex items-center justify-center gap-3 shadow-xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
  >
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-5 h-5 shrink-0 block"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
    <span>{label}</span>
  </button>
);

export interface GoogleSheetConfirmRequest {
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

interface GoogleSheetConfirmModalProps {
  request: GoogleSheetConfirmRequest | null;
  isBusy: boolean;
  onCancel: () => void;
}

/**
 * Mandatory explicit confirmation dialog before any Google Sheets OAuth API mutation.
 */
export const GoogleSheetConfirmModal: React.FC<GoogleSheetConfirmModalProps> = ({
  request,
  isBusy,
  onCancel,
}) => {
  if (!request) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#4A2511]/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gsheet-confirm-title"
      onClick={() => {
        if (!isBusy) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-white border-2 border-[#86EFAC] rounded-3xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#F0FDF4] border-b border-[#BBF7D0] flex items-center justify-between gap-2">
          <h3
            id="gsheet-confirm-title"
            className="font-display font-bold text-base text-[#14532D] flex items-center gap-2"
          >
            <FileSpreadsheet className="w-5 h-5 text-[#16A34A] shrink-0" />
            <span>{request.title}</span>
          </h3>
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            aria-label="ปิดหน้าต่างยืนยัน"
            className="min-h-[36px] min-w-[36px] rounded-xl hover:bg-white text-[#166534] flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[#4A2511] leading-relaxed">{request.description}</p>

          {request.details.length > 0 && (
            <ul className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-3.5 space-y-1.5 text-xs text-[#5C321A] list-disc list-inside">
              {request.details.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={isBusy}
              onClick={onCancel}
              className="min-h-[44px] px-4 rounded-2xl bg-[#FDF2F8] hover:bg-[#FCE7F3] text-[#7C4D33] font-display font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void request.onConfirm()}
              className="min-h-[44px] px-5 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{isBusy ? 'กำลังดำเนินการ...' : request.confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface GoogleSheetsManagerCardProps {
  settings: AppSettings;
  googleUserEmail: string | null;
  isGoogleConnected: boolean;
  isSigningIn: boolean;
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
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onSaveSharedWebhook: (payload: {
    webhookUrl: string;
    sheetViewUrl?: string;
    sheetTitle?: string;
  }) => Promise<boolean>;
  onTestSharedWebhook: (webhookUrl?: string) => Promise<void>;
  onRequestCreateSheet: (customTitle: string) => void;
  onRequestSyncKids: (onlyUnsynced: boolean) => void;
  onRequestSyncKidExtras?: (onlyUnsynced: boolean) => void;
  onRequestSyncCaregivers: (onlyUnsynced: boolean) => void;
  onRequestSyncCaregiverLeaves?: () => void;
  onRequestSyncBoth: () => void;
}

export const GoogleSheetsManagerCard: React.FC<GoogleSheetsManagerCardProps> = ({
  settings,
  googleUserEmail,
  isGoogleConnected,
  isSigningIn,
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
  onGoogleSignIn,
  onGoogleSignOut,
  onUpdateSettings,
  onSaveSharedWebhook,
  onTestSharedWebhook,
  onRequestCreateSheet,
  onRequestSyncKids,
  onRequestSyncKidExtras,
  onRequestSyncCaregivers,
  onRequestSyncCaregiverLeaves,
  onRequestSyncBoth,
}) => {
  const [webhookDraft, setWebhookDraft] = useState(settings.googleSheetWebhookUrl);
  const [viewUrlDraft, setViewUrlDraft] = useState(sharedSheetViewUrl || settings.googleSheetUrl);
  const [isEditingWebhook, setIsEditingWebhook] = useState(!hasZeroLoginWebhook);
  const [isSavingWebhook, setIsSavingWebhook] = useState(false);
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showOAuthOption, setShowOAuthOption] = useState(false);
  const [newSheetTitle, setNewSheetTitle] = useState('บ้านน้องหมี — รวมทุกรายการเด็กและพี่เลี้ยง');
  const [linkInput, setLinkInput] = useState(settings.googleSheetId);

  const totalAllRecords =
    totalKidCount + totalKidExtrasCount + totalCaregiverCount + totalCaregiverLeavesCount;

  useEffect(() => {
    if (settings.googleSheetWebhookUrl && !webhookDraft) {
      setWebhookDraft(settings.googleSheetWebhookUrl);
    }
  }, [settings.googleSheetWebhookUrl, webhookDraft]);

  useEffect(() => {
    if (sharedSheetViewUrl && !viewUrlDraft) {
      setViewUrlDraft(sharedSheetViewUrl);
    }
  }, [sharedSheetViewUrl, viewUrlDraft]);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(BAAN_NONG_MEE_APPS_SCRIPT);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveWebhook = async () => {
    setIsSavingWebhook(true);
    try {
      const ok = await onSaveSharedWebhook({
        webhookUrl: webhookDraft.trim(),
        sheetViewUrl: viewUrlDraft.trim(),
        sheetTitle: settings.googleSheetTitle || 'Google Sheet บ้านน้องหมี',
      });
      if (ok && webhookDraft.trim()) {
        setIsEditingWebhook(false);
      }
    } finally {
      setIsSavingWebhook(false);
    }
  };

  const handleTestWebhook = async () => {
    setIsTestingWebhook(true);
    try {
      await onTestSharedWebhook(webhookDraft.trim());
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleSaveManualLink = () => {
    const parsedId = parseSpreadsheetIdFromInput(linkInput);
    if (!parsedId) return;
    onUpdateSettings((prev) => ({
      ...prev,
      googleSheetId: parsedId,
      googleSheetUrl: buildSpreadsheetUrl(parsedId),
      googleSheetTitle: prev.googleSheetTitle || 'Google Sheet ที่เชื่อมต่อไว้',
    }));
  };

  const draftValid = isValidAppsScriptWebhookUrl(webhookDraft);
  const openUrl = sharedSheetViewUrl || settings.googleSheetUrl || (settings.googleSheetId ? buildSpreadsheetUrl(settings.googleSheetId) : '');

  return (
    <section className="bg-white border-2 border-[#86EFAC] rounded-3xl p-4 @tablet:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#16A34A] shrink-0" />
            <span>Google Sheet กลางไฟล์เดียว — รวมทุกรายการเด็กและพี่เลี้ยง</span>
          </h2>
          <p className="text-xs @tablet:text-sm text-[#7C4D33] mt-0.5 leading-relaxed">
            รวบรวมเช็คอินเด็ก · เพิ่มเติมเด็ก 6 หมวด · เข้า–ออกงานพี่เลี้ยง · แจ้งลางานพี่เลี้ยง ไว้ในไฟล์ Google Sheet เดียวกันทั้งหมด มีแท็บหลัก <strong>{SHEET_TAB_UNIFIED}</strong> ที่ดูทุกอย่างจบในแผ่นเดียว พร้อมแท็บแยกหมวดให้อัตโนมัติ
          </p>
        </div>

        {hasZeroLoginWebhook && (
          <span className="px-3 py-1.5 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] text-xs font-display font-bold inline-flex items-center gap-1.5 shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>เชื่อมต่อทุกเครื่องแล้ว</span>
          </span>
        )}
      </div>

      {/* Visual Overview of the 5 Tabs inside 1 Single Google Sheet */}
      <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#475569] space-y-1.5">
        <div className="font-display font-bold text-[#1E293B]">
          โครงสร้าง 5 แท็บในไฟล์ Google Sheet เดียวกัน:
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="px-2.5 py-1 rounded-lg bg-[#DCFCE7] border border-[#86EFAC] text-[#14532D] font-semibold">
            1. {SHEET_TAB_UNIFIED} (แผ่นเดียวรวมทุกอย่าง)
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#4A2511]">
            2. {SHEET_TAB_KIDS}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#4A2511]">
            3. {SHEET_TAB_KID_EXTRAS}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#4A2511]">
            4. {SHEET_TAB_CAREGIVERS}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#4A2511]">
            5. {SHEET_TAB_CAREGIVER_LEAVES}
          </span>
        </div>
      </div>

      {sheetStatusMessage && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-xs @tablet:text-sm font-medium border ${
            sheetStatusMessage.type === 'success'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
              : 'bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]'
          }`}
        >
          {sheetStatusMessage.text}
        </div>
      )}

      {/* ACTIVE ZERO-LOGIN STATUS & 1-TAP UNIFIED SYNC */}
      {hasZeroLoginWebhook && (
        <div className="rounded-2xl bg-[#F0FDF4] border-2 border-[#86EFAC] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-[#14532D]">
                เปิดโหมดส่งอัตโนมัติเข้า Sheet เดียวกันเรียบร้อยแล้ว
              </div>
              <p className="text-xs text-[#166534] mt-0.5">
                ทุกเช็คอินเด็ก บันทึกเพิ่มเติม เข้า–ออกงาน และแจ้งลางาน จะถูกส่งเข้าแท็บรวม &quot;{SHEET_TAB_UNIFIED}&quot; และแท็บย่อยในไฟล์เดียวกันทันที
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {openUrl && (
                <a
                  href={openUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>เปิดดู Google Sheet</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleTestWebhook()}
                disabled={isTestingWebhook}
                className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-[#FEF3C7] border border-[#86EFAC] text-[#14532D] font-display font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>{isTestingWebhook ? 'กำลังทดสอบ...' : 'ทดสอบส่งแถวตัวอย่าง'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditingWebhook((prev) => !prev)}
                className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#BBF7D0] text-[#7C4D33] text-xs font-semibold cursor-pointer"
              >
                {isEditingWebhook ? 'ซ่อนตั้งค่า / โค้ด v3' : 'แก้ลิงก์ / อัปเดตโค้ด v3'}
              </button>
            </div>
          </div>

          {/* Primary 1-tap Consolidate/Migrate All Button */}
          <div className="pt-2 border-t border-[#BBF7D0] space-y-2">
            <button
              type="button"
              onClick={onRequestSyncBoth}
              className="w-full min-h-[44px] px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span>
                รวบรวม/ย้ายข้อมูลทั้งหมดเข้า Sheet เดียวกัน ({totalAllRecords} รายการ · ไม่ซ้ำแถว)
              </span>
            </button>

            <div className="grid grid-cols-2 @desktop:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => onRequestSyncKids(unsyncedKidCount > 0)}
                className="min-h-[40px] px-2.5 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#86EFAC] text-[#14532D] font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0 text-[#DB2777]" />
                <span className="truncate">
                  เช็คอินเด็ก ({unsyncedKidCount > 0 ? `ใหม่ ${unsyncedKidCount}` : totalKidCount})
                </span>
              </button>
              {onRequestSyncKidExtras && (
                <button
                  type="button"
                  onClick={() => onRequestSyncKidExtras(unsyncedKidExtrasCount > 0)}
                  className="min-h-[40px] px-2.5 rounded-xl bg-white hover:bg-[#FDF2F8] border border-[#86EFAC] text-[#14532D] font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0 text-[#9333EA]" />
                  <span className="truncate">
                    เพิ่มเติมเด็ก ({unsyncedKidExtrasCount > 0 ? `ใหม่ ${unsyncedKidExtrasCount}` : totalKidExtrasCount})
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onRequestSyncCaregivers(unsyncedCaregiverCount > 0)}
                className="min-h-[40px] px-2.5 rounded-xl bg-white hover:bg-[#FFFBEB] border border-[#86EFAC] text-[#14532D] font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0 text-[#B45309]" />
                <span className="truncate">
                  เข้า–ออกงาน ({unsyncedCaregiverCount > 0 ? `ใหม่ ${unsyncedCaregiverCount}` : totalCaregiverCount})
                </span>
              </button>
              {onRequestSyncCaregiverLeaves && (
                <button
                  type="button"
                  onClick={onRequestSyncCaregiverLeaves}
                  className="min-h-[40px] px-2.5 rounded-xl bg-white hover:bg-[#FFFBEB] border border-[#86EFAC] text-[#14532D] font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0 text-[#0284C7]" />
                  <span className="truncate">แจ้งลางาน ({totalCaregiverLeavesCount})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SIMPLE 3-STEP ZERO-LOGIN SETUP WIZARD */}
      {(!hasZeroLoginWebhook || isEditingWebhook) && (
        <div className="rounded-2xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-4 space-y-4">
          <div className="font-display font-bold text-sm text-[#4A2511]">
            วิธีตั้งค่า / อัปเดตเป็น Google Sheet รวมไฟล์เดียว (ทำครั้งเดียว 3 ขั้นตอน · ใช้ได้ทุกเครื่อง)
          </div>

          <div className="grid grid-cols-1 @desktop:grid-cols-3 gap-3 text-xs text-[#5C321A]">
            {/* Step 1 */}
            <div className="rounded-2xl bg-white border border-[#FDE68A] p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <div className="font-display font-bold text-[#B45309]">ขั้นที่ 1 · เปิดไฟล์ Google Sheet กลาง</div>
                <p className="leading-relaxed">
                  ใช้ไฟล์ Google Sheet เดิมที่เชื่อมไว้แล้ว หรือสร้างไฟล์ใหม่ 1 ไฟล์ (ไม่ต้องสร้างแท็บเอง ระบบสร้างครบทั้ง 5 แท็บให้โดยอัตโนมัติ)
                </p>
              </div>
              <a
                href="https://sheets.new"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-3 rounded-xl bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] font-display font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เปิดไฟล์ Google Sheet ใหม่</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* Step 2 */}
            <div className="rounded-2xl bg-white border border-[#FDE68A] p-3.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <div className="font-display font-bold text-[#B45309]">ขั้นที่ 2 · วางโค้ด Apps Script v3 (รวมทุกอย่าง + รูปภาพ)</div>
                <p className="leading-relaxed">
                  ในไฟล์ Sheet กดเมนู <strong>ส่วนขยาย (Extensions) → Apps Script</strong> → ลบของเก่าแล้ววางโค้ด v3 นี้ → กด{' '}
                  <strong>ทำให้ใช้งานได้ (Deploy) → เว็บแอป → ทุกคน (Anyone)</strong> (หรือ Manage deployments → เวอร์ชันใหม่) ระบบจะรวมทุกอย่างลง <strong>{SHEET_TAB_UNIFIED}</strong> พร้อมลิงก์รูปภาพใน Google Drive อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyScript()}
                className="min-h-[38px] px-3 rounded-xl bg-[#4A2511] hover:bg-[#3A1B0C] text-white font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedScript ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedScript ? 'คัดลอกโค้ด v3 แล้ว!' : 'คัดลอกโค้ด Apps Script v3 (รวมไฟล์เดียว)'}</span>
              </button>
            </div>

            {/* Step 3 */}
            <div className="rounded-2xl bg-white border border-[#FDE68A] p-3.5 space-y-2">
              <div className="font-display font-bold text-[#B45309]">ขั้นที่ 3 · วางลิงก์แล้วกดรวบรวมข้อมูล</div>
              <p className="leading-relaxed">
                วางลิงก์เว็บแอปที่ลงท้ายด้วย <code className="font-mono text-[#92400E]">/exec</code> ด้านล่างแล้วกดบันทึก จากนั้นกดปุ่ม <strong>รวบรวม/ย้ายข้อมูลทั้งหมดเข้า Sheet เดียวกัน</strong> ได้เลยค่ะ
              </p>
            </div>
          </div>

          {/* Inputs for Webhook URL + Optional Sheet View URL */}
          <div className="space-y-2.5 pt-1">
            <div>
              <label
                htmlFor="apps-script-webhook-input"
                className="block text-xs font-semibold text-[#4A2511] mb-1"
              >
                ลิงก์ส่งอัตโนมัติ (Google Apps Script Web App URL · ลงท้ายด้วย /exec) *
              </label>
              <input
                id="apps-script-webhook-input"
                type="url"
                value={webhookDraft}
                onChange={(e) => setWebhookDraft(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full h-11 px-3.5 rounded-xl border-2 border-[#FDE68A] bg-white font-mono text-xs text-[#4A2511] focus:outline-none focus:border-[#D97706]"
              />
              {webhookDraft.trim().length > 0 && !draftValid && (
                <p className="text-[11px] text-[#BE123C] font-medium mt-1">
                  ลิงก์ต้องขึ้นต้นด้วย https://script.google.com/macros/s/ และลงท้ายด้วย /exec ค่ะ
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sheet-view-url-input"
                className="block text-xs font-semibold text-[#7C4D33] mb-1"
              >
                ลิงก์เปิดดูไฟล์ Google Sheet (ไม่บังคับ · ใส่ไว้เพื่อให้กดปุ่ม "เปิดดู Sheet" ได้ทันที)
              </label>
              <input
                id="sheet-view-url-input"
                type="url"
                value={viewUrlDraft}
                onChange={(e) => setViewUrlDraft(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="w-full h-10 px-3.5 rounded-xl border border-[#FDE68A] bg-white font-mono text-xs text-[#4A2511] focus:outline-none focus:border-[#D97706]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleSaveWebhook()}
                disabled={isSavingWebhook || (webhookDraft.trim().length > 0 && !draftValid)}
                className="min-h-[44px] px-5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-45 text-white font-display font-bold text-xs @tablet:text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4 shrink-0" />
                <span>{isSavingWebhook ? 'กำลังบันทึก...' : 'บันทึกและเชื่อมต่อทุกเครื่อง'}</span>
              </button>

              {draftValid && (
                <button
                  type="button"
                  onClick={() => void handleTestWebhook()}
                  disabled={isTestingWebhook}
                  className="min-h-[44px] px-4 rounded-xl bg-white hover:bg-[#FEF3C7] border-2 border-[#FCD34D] text-[#4A2511] font-display font-semibold text-xs @tablet:text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FlaskConical className="w-4 h-4 text-[#D97706]" />
                  <span>{isTestingWebhook ? 'กำลังทดสอบ...' : 'ทดสอบส่งข้อมูล'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* OPTIONAL COLLAPSIBLE: Direct OAuth Sign in with Google */}
      <div className="pt-2 border-t border-[#E5E7EB]">
        <button
          type="button"
          onClick={() => setShowOAuthOption((prev) => !prev)}
          className="text-xs font-display font-semibold text-[#7C4D33] hover:text-[#4A2511] inline-flex items-center gap-1.5 cursor-pointer"
        >
          {showOAuthOption ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>ทางเลือกเสริม: สร้างหรือส่งผ่านการล็อกอินบัญชี Google (Sign in with Google)</span>
        </button>

        {showOAuthOption && (
          <div className="mt-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#475569]">
                เหมาะสำหรับแอดมินที่ต้องการสร้างไฟล์ Google Sheet รวม 5 แท็บให้อัตโนมัติด้วยบัญชี Google โดยตรง
              </p>
              {isGoogleConnected ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#15803D]">{googleUserEmail}</span>
                  <button
                    type="button"
                    onClick={onGoogleSignOut}
                    className="min-h-[34px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-xs font-semibold text-[#475569] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>ออก</span>
                  </button>
                </div>
              ) : (
                <GoogleSignInButton
                  onClick={onGoogleSignIn}
                  disabled={isSigningIn}
                  label={isSigningIn ? 'กำลังลงชื่อเข้าใช้...' : 'Sign in with Google'}
                />
              )}
            </div>

            <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
              <div className="space-y-2">
                <input
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  placeholder="ชื่อไฟล์ Google Sheet..."
                  className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs text-[#1E293B]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!isGoogleConnected) {
                      onGoogleSignIn();
                      return;
                    }
                    onRequestCreateSheet(newSheetTitle);
                  }}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>สร้างไฟล์ Google Sheet รวม 5 แท็บในไฟล์เดียว</span>
                </button>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="หรือวางลิงก์ Google Sheet ที่มีอยู่แล้ว..."
                  className="w-full h-9 px-3 rounded-xl border border-[#CBD5E1] bg-white font-mono text-xs text-[#1E293B]"
                />
                <button
                  type="button"
                  onClick={handleSaveManualLink}
                  disabled={!parseSpreadsheetIdFromInput(linkInput)}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-[#4A2511] hover:bg-[#3A1B0C] disabled:opacity-40 text-white font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>ผูกไฟล์ Sheet นี้</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
