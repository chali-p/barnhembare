import React, { useState } from 'react';
import { Settings, X } from 'lucide-react';
import { ActionId, ActionPermission, AppSettings, Caregiver, CustomAction, Member } from '../types/routine';
import type { ActiveScheduleMode } from '../utils/scheduleEngine';
import { AddCustomActionModal } from './AddCustomActionModal';
import { CaregiverActionPermissionsTab } from './CaregiverActionPermissionsTab';

interface ActionSettingsModalProps {
  open: boolean;
  members: Member[];
  caregivers: Caregiver[];
  permissions: Record<string, ActionPermission>;
  customActions: CustomAction[];
  settings: AppSettings;
  isHolidayMode?: boolean;
  activeScheduleMode?: ActiveScheduleMode;
  activeOffHoursCount?: number;
  onClose: () => void;
  onUpdatePermission: (actionId: ActionId, next: ActionPermission) => void;
  onAddCustomAction: (
    action: Omit<CustomAction, 'id'>,
    permission: Omit<ActionPermission, 'actionId'>
  ) => void;
  onUpdateCustomAction: (updated: CustomAction) => void;
  onDeleteCustomAction: (actionId: ActionId) => void;
  onOpenOffHours?: () => void;
}

export const ActionSettingsModal: React.FC<ActionSettingsModalProps> = ({
  open,
  members,
  caregivers,
  permissions,
  customActions,
  settings,
  isHolidayMode = false,
  activeScheduleMode,
  activeOffHoursCount = 0,
  onClose,
  onUpdatePermission,
  onAddCustomAction,
  onUpdateCustomAction,
  onDeleteCustomAction,
  onOpenOffHours,
}) => {
  const [addActionOpen, setAddActionOpen] = useState(false);
  const [addActionDefaultZone, setAddActionDefaultZone] = useState<'school' | 'holiday'>(
    isHolidayMode ? 'holiday' : 'school'
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D2D26]/45 backdrop-blur-xs p-3 @tablet:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="ตั้งค่าปุ่มคำสั่ง"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-[#FAFCFB] border-2 border-[#B7E4CE] rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 @tablet:px-6 py-3.5 bg-[#E8F8F0] border-b border-[#B7E4CE] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white border border-[#B7E4CE] text-[#0E5A44] flex items-center justify-center shrink-0 shadow-xs">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base @tablet:text-lg text-[#1D2D26] truncate">
                ตั้งค่าปุ่มคำสั่ง (วันไปโรงเรียน · วันหยุด · วันหยุดสุดสัปดาห์)
              </h2>
              <p className="text-[11px] @tablet:text-xs text-[#52645B] truncate">
                จัดหมวดหมู่เหมือนหน้าเด็ก · เลือกเปิด-ปิด เลือกชื่อ เลือกวัน และบทลงโทษได้ทันที
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตั้งค่าปุ่มคำสั่ง"
            className="min-h-[40px] min-w-[40px] rounded-2xl hover:bg-white text-[#1D2D26] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 @tablet:p-6 overflow-y-auto flex-1">
          <CaregiverActionPermissionsTab
            members={members}
            caregivers={caregivers}
            permissions={permissions}
            customActions={customActions}
            adminPin={settings.adminPin}
            isHolidayMode={isHolidayMode}
            activeScheduleMode={activeScheduleMode}
            onUpdatePermission={onUpdatePermission}
            onUpdateCustomAction={onUpdateCustomAction}
            onDeleteCustomAction={onDeleteCustomAction}
            onOpenAddCustomAction={(zone) => {
              setAddActionDefaultZone(zone ?? (isHolidayMode ? 'holiday' : 'school'));
              setAddActionOpen(true);
            }}
            activeOffHoursCount={activeOffHoursCount}
            onOpenOffHours={
              onOpenOffHours
                ? () => {
                    onClose();
                    onOpenOffHours();
                  }
                : undefined
            }
          />
        </div>
      </div>

      {/* Add Custom Action Modal (already unlocked via Caregiver/Admin PIN inside tab) */}
      <AddCustomActionModal
        open={addActionOpen}
        members={members}
        caregivers={caregivers}
        adminPin={settings.adminPin}
        skipPinCheck
        defaultZone={addActionDefaultZone}
        onClose={() => setAddActionOpen(false)}
        onCreateAction={onAddCustomAction}
      />
    </div>
  );
};
