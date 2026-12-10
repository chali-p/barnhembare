import React, { useEffect, useState } from 'react';
import { Check, PlusCircle, X } from 'lucide-react';
import { isAdminOrCreatorPin, TEAM_META } from '../data/initialData';
import {
  ActionPenaltyType,
  ActionPermission,
  Caregiver,
  CustomAction,
  CustomActionScheduleType,
  Member,
  PhoneStatus,
  TeamId,
} from '../types/routine';
import { ActionFineSelector } from './ActionFineSelector';
import { PinPad } from './PinPad';

interface AddCustomActionModalProps {
  open: boolean;
  members: Member[];
  caregivers?: Caregiver[];
  adminPin: string;
  skipPinCheck?: boolean;
  defaultZone?: 'school' | 'holiday';
  onClose: () => void;
  onCreateAction: (
    action: Omit<CustomAction, 'id'>,
    permission: Omit<ActionPermission, 'actionId'>
  ) => void;
}

const EMOJI_CHOICES = ['🧹', '📚', '🚿', '🍽️', '🧺', '⚽', '🎵', '💊', '🛏️', '📱', '📝', '⭐'];
const TEAM_ORDER: TeamId[] = ['elder', 'senior', 'junior'];

export const AddCustomActionModal: React.FC<AddCustomActionModalProps> = ({
  open,
  members,
  caregivers = [],
  adminPin,
  skipPinCheck = false,
  defaultZone = 'school',
  onClose,
  onCreateAction,
}) => {
  const [unlocked, setUnlocked] = useState(skipPinCheck);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  // Form fields
  const [emoji, setEmoji] = useState('🧹');
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [showOnSchool, setShowOnSchool] = useState(defaultZone === 'school');
  const [showOnHoliday, setShowOnHoliday] = useState(defaultZone === 'holiday');
  const [always24h, setAlways24h] = useState(false);
  const [startTime, setStartTime] = useState('17:00');
  const [endTime, setEndTime] = useState('18:30');
  const [phoneEffect, setPhoneEffect] = useState<'none' | PhoneStatus>('none');
  const [fineEnabled, setFineEnabled] = useState(false);
  const [penaltyType, setPenaltyType] = useState<ActionPenaltyType>('none');
  const [fineStartTime, setFineStartTime] = useState('18:20');
  const [finePerMinute, setFinePerMinute] = useState(5);
  const [fineCap, setFineCap] = useState(0);

  // Permission fields
  const [permMode, setPermMode] = useState<'team' | 'individual'>('team');
  const [allowedTeams, setAllowedTeams] = useState<TeamId[]>(['elder', 'senior', 'junior']);
  const [allowedMemberIds, setAllowedMemberIds] = useState<string[]>(() => members.map((m) => m.id));
  const [formError, setFormError] = useState('');

  const scheduleType: CustomActionScheduleType = always24h
    ? 'always'
    : showOnSchool && showOnHoliday
    ? 'everyday'
    : showOnHoliday
    ? 'weekends_holidays'
    : 'school_weekdays';

  useEffect(() => {
    if (open) {
      setUnlocked(skipPinCheck);
      setPin('');
      setPinError('');
      setEmoji('🧹');
      setLabel('');
      setDescription('');
      setShowOnSchool(defaultZone !== 'holiday');
      setShowOnHoliday(defaultZone === 'holiday');
      setAlways24h(false);
      setStartTime('17:00');
      setEndTime('18:30');
      setPhoneEffect('none');
      setFineEnabled(false);
      setPenaltyType('none');
      setFineStartTime('18:20');
      setFinePerMinute(5);
      setFineCap(0);
      setPermMode('team');
      setAllowedTeams(['elder', 'senior', 'junior']);
      setAllowedMemberIds(members.map((m) => m.id));
      setFormError('');
    }
  }, [open, skipPinCheck, defaultZone, members]);

  useEffect(() => {
    if (!open || unlocked || pin.length !== 4) return;
    const matchedCaregiver = caregivers.find((c) => c.pin === pin);
    if (isAdminOrCreatorPin(pin, adminPin) || matchedCaregiver) {
      setUnlocked(true);
      setPin('');
      setPinError('');
    } else {
      setPinError('รหัส PIN พี่เลี้ยงหรือแอดมินไม่ถูกต้อง');
      setShakeKey((k) => k + 1);
      const t = window.setTimeout(() => setPin(''), 300);
      return () => window.clearTimeout(t);
    }
  }, [pin, open, unlocked, adminPin, caregivers]);

  if (!open) return null;

  const toggleTeam = (team: TeamId) => {
    setAllowedTeams((prev) =>
      prev.includes(team) ? prev.filter((t) => t !== team) : [...prev, team]
    );
  };

  const toggleMember = (id: string) => {
    setAllowedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setFormError('กรุณากรอกชื่อปุ่มคำสั่ง');
      return;
    }

    onCreateAction(
      {
        label: trimmedLabel,
        emoji,
        description: description.trim() || 'เช็คอินทำกิจวัตรตามที่พี่เลี้ยงกำหนด',
        scheduleType,
        startTime,
        endTime,
        phoneEffect,
        fineEnabled: penaltyType !== 'none',
        penaltyType,
        fineStartTime: penaltyType !== 'none' ? fineStartTime : undefined,
        finePerMinute: penaltyType === 'money' ? finePerMinute : undefined,
        fineCap: penaltyType === 'money' ? fineCap : undefined,
        enabled: true,
      },
      {
        mode: permMode,
        allowedTeams,
        allowedMemberIds,
        enabled: true,
      }
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end @tablet:items-center justify-center bg-[#4A2511]/45 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-custom-action-title"
    >
      <div className="w-full @tablet:max-w-xl bg-white border-2 border-[#FCE7F3] rounded-t-3xl @tablet:rounded-3xl shadow-2xl max-h-[92%] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#FCE7F3] bg-[#FDF2F8]">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlusCircle className="w-5 h-5 text-[#DB2777] shrink-0" />
            <div className="min-w-0">
              <h2
                id="add-custom-action-title"
                className="font-display font-bold text-base sm:text-lg text-[#4A2511] truncate"
              >
                เพิ่มปุ่มคำสั่งใหม่
              </h2>
              <p className="text-xs text-[#7C4D33] truncate">
                {unlocked
                  ? 'กำหนดชื่อ ช่วงเวลา และผู้มีสิทธิ์กดปุ่มคำสั่งใหม่'
                  : 'กรอกรหัส PIN พี่เลี้ยงทุกคน (4 หลัก) หรือแอดมินก่อนเพิ่มปุ่มคำสั่ง'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-[#7C4D33] hover:bg-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {!unlocked ? (
            <div className="py-2">
              <PinPad
                value={pin}
                onChange={(v) => {
                  setPinError('');
                  setPin(v);
                }}
                errorMessage={pinError}
                shakeKey={shakeKey}
                label="ยืนยันรหัส PIN พี่เลี้ยง (4 หลัก) หรือแอดมิน"
                helperText="พี่เลี้ยงทุกคนใช้รหัส PIN ของตนเองเพื่อเพิ่มปุ่มคำสั่งใหม่ได้เลย"
              />
            </div>
          ) : (
            <form id="add-custom-action-form" onSubmit={handleSubmit} className="space-y-5">
              {/* Emoji picker */}
              <div>
                <label className="block text-xs font-semibold text-[#7C4D33] mb-2">
                  เลือกไอคอนประจำปุ่ม
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJI_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center border-2 transition-all cursor-pointer ${
                        emoji === em
                          ? 'bg-[#FDF2F8] border-[#F472B6] scale-105'
                          : 'bg-white border-[#FCE7F3] hover:bg-[#FFFBEB]'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Name & Description */}
              <div className="grid grid-cols-1 @tablet:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="custom-action-label"
                    className="block text-xs font-semibold text-[#7C4D33] mb-1.5"
                  >
                    ชื่อปุ่มคำสั่ง *
                  </label>
                  <input
                    id="custom-action-label"
                    type="text"
                    value={label}
                    onChange={(e) => {
                      setFormError('');
                      setLabel(e.target.value);
                    }}
                    placeholder="เช่น เวรทำความสะอาด, อาบน้ำ"
                    className="w-full h-11 px-3 rounded-xl border-2 border-[#FCE7F3] text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-action-desc"
                    className="block text-xs font-semibold text-[#7C4D33] mb-1.5"
                  >
                    คำอธิบายสั้นๆ (ไม่บังคับ)
                  </label>
                  <input
                    id="custom-action-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="เช่น กวาดบ้านถูบ้านให้เรียบร้อย"
                    className="w-full h-11 px-3 rounded-xl border-2 border-[#FCE7F3] text-sm text-[#4A2511] focus:outline-none focus:border-[#F472B6]"
                  />
                </div>
              </div>

              {/* Schedule Mode: ONLY วันไปโรงเรียน / วันหยุด + Optional 24h */}
              <div className="space-y-3 pt-2 border-t border-[#FCE7F3]">
                <label className="block text-xs font-semibold text-[#7C4D33]">
                  เลือกโหมดวันที่ใช้ปุ่มคำสั่งนี้ (เลือกอย่างใดอย่างหนึ่ง หรือทั้งคู่)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (showOnSchool && !showOnHoliday && !always24h) return;
                      setAlways24h(false);
                      setShowOnSchool((v) => !v);
                    }}
                    className={`min-h-[46px] px-3 py-2 rounded-2xl border-2 text-xs @tablet:text-sm font-display font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      showOnSchool && !always24h
                        ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                        : 'bg-white border-[#FCE7F3] text-[#7C4D33] hover:bg-[#ECFDF5]/40'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        showOnSchool && !always24h
                          ? 'bg-[#059669] border-[#059669] text-white'
                          : 'bg-white border-[#CBD5E1]'
                      }`}
                    >
                      {showOnSchool && !always24h && <Check className="w-3 h-3" />}
                    </span>
                    <span>🏫 วันไปโรงเรียน</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (showOnHoliday && !showOnSchool && !always24h) return;
                      setAlways24h(false);
                      setShowOnHoliday((v) => !v);
                    }}
                    className={`min-h-[46px] px-3 py-2 rounded-2xl border-2 text-xs @tablet:text-sm font-display font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      showOnHoliday && !always24h
                        ? 'bg-[#FFF7ED] border-[#EA580C] text-[#9A3412]'
                        : 'bg-white border-[#FCE7F3] text-[#7C4D33] hover:bg-[#FFF7ED]/40'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        showOnHoliday && !always24h
                          ? 'bg-[#EA580C] border-[#EA580C] text-white'
                          : 'bg-white border-[#CBD5E1]'
                      }`}
                    >
                      {showOnHoliday && !always24h && <Check className="w-3 h-3" />}
                    </span>
                    <span>🏖️ วันหยุด</span>
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#7C4D33] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={always24h}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setAlways24h(next);
                      if (next) {
                        setShowOnSchool(true);
                        setShowOnHoliday(true);
                      }
                    }}
                    className="w-4 h-4 accent-[#DB2777] rounded cursor-pointer"
                  />
                  <span>แสดงตลอด 24 ชม. (ไม่ต้องกำหนดเวลาปิดปุ่ม)</span>
                </label>

                {!always24h && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#7C4D33] mb-1">เริ่มเวลา</label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border-2 border-[#FCE7F3] font-mono font-semibold text-sm text-[#4A2511]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#7C4D33] mb-1">ถึงเวลา</label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border-2 border-[#FCE7F3] font-mono font-semibold text-sm text-[#4A2511]"
                      />
                    </div>
                  </div>
                )}

                <ActionFineSelector
                  enabled={fineEnabled}
                  penaltyType={penaltyType}
                  fineStartTime={fineStartTime}
                  perMinute={finePerMinute}
                  cap={fineCap}
                  buttonStartTime={startTime}
                  buttonEndTime={endTime}
                  isAlwaysAvailable={scheduleType === 'always'}
                  onChange={(next) => {
                    setFineEnabled(next.enabled);
                    setPenaltyType(next.penaltyType);
                    setFineStartTime(next.fineStartTime);
                    setFinePerMinute(next.perMinute);
                    setFineCap(next.cap);
                  }}
                />

                <div>
                  <label
                    htmlFor="custom-phone-effect"
                    className="block text-xs font-semibold text-[#7C4D33] mb-1"
                  >
                    ผลต่อสถานะมือถือเมื่อกดปุ่มนี้
                  </label>
                  <select
                    id="custom-phone-effect"
                    value={phoneEffect}
                    onChange={(e) => setPhoneEffect(e.target.value as 'none' | PhoneStatus)}
                    className="w-full h-10 px-3 rounded-xl border-2 border-[#FCE7F3] text-xs font-medium text-[#4A2511] bg-white"
                  >
                    <option value="none">ไม่เปลี่ยนสถานะมือถือ (กิจวัตรทั่วไป)</option>
                    <option value="with_kid">เปลี่ยนเป็น: กำลังใช้มือถือ (รับมือถือ)</option>
                    <option value="stored">เปลี่ยนเป็น: เก็บมือถือแล้ว (คืนมือถือ)</option>
                    <option value="charging_deposit">เปลี่ยนเป็น: ฝากคืน / ชาร์จแบต</option>
                  </select>
                </div>
              </div>

              {/* Permissions Selection */}
              <div className="space-y-3 pt-2 border-t border-[#FCE7F3]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#7C4D33]">
                    ผู้มีสิทธิ์กดชื่อในปุ่มนี้
                  </span>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FDF2F8] border border-[#FCE7F3]">
                    <button
                      type="button"
                      onClick={() => setPermMode('team')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        permMode === 'team' ? 'bg-[#F472B6] text-white' : 'text-[#7C4D33]'
                      }`}
                    >
                      ตามทีม
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (permMode === 'team') {
                          setAllowedMemberIds(
                            members.filter((m) => allowedTeams.includes(m.team)).map((m) => m.id)
                          );
                        }
                        setPermMode('individual');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        permMode === 'individual' ? 'bg-[#F472B6] text-white' : 'text-[#7C4D33]'
                      }`}
                    >
                      รายบุคคล
                    </button>
                  </div>
                </div>

                {permMode === 'team' ? (
                  <div className="grid grid-cols-3 gap-2">
                    {TEAM_ORDER.map((teamId) => {
                      const checked = allowedTeams.includes(teamId);
                      return (
                        <button
                          key={teamId}
                          type="button"
                          onClick={() => toggleTeam(teamId)}
                          className={`min-h-[42px] px-3 py-2 rounded-2xl border-2 text-xs font-display font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#FDF2F8] border-[#F472B6] text-[#9D174D]'
                              : 'bg-white border-[#FCE7F3] text-[#7C4D33]'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                          <span>{TEAM_META[teamId].shortName}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 @tablet:grid-cols-4 gap-1.5">
                    {members.map((kid) => {
                      const checked = allowedMemberIds.includes(kid.id);
                      return (
                        <button
                          key={kid.id}
                          type="button"
                          onClick={() => toggleMember(kid.id)}
                          className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#F472B6] border-[#F472B6] text-white'
                              : 'bg-[#FFFBEB] border-[#FDE68A] text-[#7C4D33]'
                          }`}
                        >
                          {kid.nickname}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {formError && <p className="text-xs font-semibold text-[#BE123C]">{formError}</p>}
            </form>
          )}
        </div>

        {/* Footer when unlocked */}
        {unlocked && (
          <div className="px-5 py-3.5 border-t border-[#FCE7F3] bg-[#FFFBEB]/60 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-2xl bg-[#FDF2F8] text-[#7C4D33] font-display font-semibold text-sm cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              form="add-custom-action-form"
              className="min-h-[42px] px-5 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-sm cursor-pointer transition-colors"
            >
              สร้างปุ่มคำสั่ง
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
