import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, X } from 'lucide-react';
import { TEAM_META } from '../data/initialData';
import { Member, TeamId } from '../types/routine';
import { PinPad } from './PinPad';

interface ChangePinModalProps {
  open: boolean;
  members: Member[];
  onClose: () => void;
  onUpdateMemberPin: (memberId: string, newPin: string) => void;
}

type Step = 'select' | 'verify_old' | 'enter_new' | 'confirm_new' | 'success';
const TEAM_ORDER: TeamId[] = ['elder', 'senior', 'junior'];

export const ChangePinModal: React.FC<ChangePinModalProps> = ({
  open,
  members,
  onClose,
  onUpdateMemberPin,
}) => {
  const [step, setStep] = useState<Step>('select');
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [newPinDraft, setNewPinDraft] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (open) {
      setStep('select');
      setSelectedMember(null);
      setPinInput('');
      setNewPinDraft('');
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open || !selectedMember || pinInput.length !== 4) return;

    if (step === 'verify_old') {
      if (pinInput === selectedMember.pin) {
        setPinInput('');
        setError('');
        setStep('enter_new');
      } else {
        setError('รหัส PIN เดิมไม่ถูกต้อง กรุณาลองใหม่');
        setShakeKey((k) => k + 1);
        const t = window.setTimeout(() => setPinInput(''), 300);
        return () => window.clearTimeout(t);
      }
    } else if (step === 'enter_new') {
      setNewPinDraft(pinInput);
      setPinInput('');
      setError('');
      setStep('confirm_new');
    } else if (step === 'confirm_new') {
      if (pinInput === newPinDraft) {
        onUpdateMemberPin(selectedMember.id, pinInput);
        setStep('success');
      } else {
        setError('รหัส PIN ใหม่ทั้ง 2 ครั้งไม่ตรงกัน ลองตั้งใหม่อีกครั้ง');
        setShakeKey((k) => k + 1);
        const t = window.setTimeout(() => {
          setPinInput('');
          setNewPinDraft('');
          setStep('enter_new');
        }, 600);
        return () => window.clearTimeout(t);
      }
    }
  }, [pinInput, step, open, selectedMember, newPinDraft, onUpdateMemberPin]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end @tablet:items-center justify-center bg-[#4A2511]/40 backdrop-blur-xs p-0 @tablet:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-pin-title"
    >
      <div className="w-full @tablet:max-w-lg bg-white border-2 border-[#FCE7F3] rounded-t-3xl @tablet:rounded-3xl shadow-2xl max-h-[92%] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2.5 px-4 @tablet:px-5 py-3.5 @tablet:py-4 border-b border-[#FCE7F3] bg-[#FDF2F8]/70">
          <div className="flex items-center gap-2.5 min-w-0">
            {step !== 'select' && step !== 'success' && (
              <button
                type="button"
                onClick={() => {
                  setStep('select');
                  setSelectedMember(null);
                  setPinInput('');
                  setError('');
                }}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white border border-[#FCE7F3] flex items-center justify-center text-[#7C4D33] cursor-pointer shrink-0"
                aria-label="ย้อนกลับ"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <KeyRound className="w-5 h-5 text-[#DB2777] shrink-0" />
            <div className="min-w-0">
              <h2 id="change-pin-title" className="font-display font-bold text-base @tablet:text-lg text-[#4A2511] truncate">
                เปลี่ยนรหัส PIN ของฉัน
              </h2>
              <p className="text-xs text-[#7C4D33] truncate">
                {selectedMember ? `${selectedMember.nickname} (${selectedMember.fullName})` : 'เลือกชื่อตัวเองก่อนเปลี่ยนรหัส'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#7C4D33] hover:bg-white cursor-pointer shrink-0"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 @tablet:p-5 overflow-y-auto flex-1">
          {step === 'select' && (
            <div className="space-y-4">
              {TEAM_ORDER.map((teamId) => {
                const list = members.filter((m) => m.team === teamId);
                if (list.length === 0) return null;
                return (
                  <div key={teamId}>
                    <h3 className="font-display font-semibold text-sm text-[#7C4D33] mb-2">
                      {TEAM_META[teamId].name}
                    </h3>
                    <div className="grid grid-cols-2 @tablet:grid-cols-3 gap-2">
                      {list.map((kid) => (
                        <button
                          key={kid.id}
                          type="button"
                          onClick={() => {
                            setSelectedMember(kid);
                            setPinInput('');
                            setError('');
                            setStep('verify_old');
                          }}
                          className="min-h-[54px] p-3 rounded-2xl bg-white border border-[#FBCFE8] hover:border-[#F472B6] hover:bg-[#FDF2F8] active:scale-[0.98] text-left transition-all cursor-pointer"
                        >
                          <div className="font-display font-bold text-base text-[#4A2511]">
                            {kid.nickname}
                          </div>
                          <div className="text-[11px] text-[#7C4D33] truncate">{kid.fullName}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {step === 'verify_old' && selectedMember && (
            <PinPad
              value={pinInput}
              onChange={(v) => {
                setError('');
                setPinInput(v);
              }}
              errorMessage={error}
              shakeKey={shakeKey}
              label="ขั้นตอนที่ 1: กรอกรหัส PIN เดิม"
              helperText={`ยืนยันตัวตนของ ${selectedMember.nickname}`}
            />
          )}

          {step === 'enter_new' && selectedMember && (
            <PinPad
              value={pinInput}
              onChange={(v) => {
                setError('');
                setPinInput(v);
              }}
              errorMessage={error}
              shakeKey={shakeKey}
              label="ขั้นตอนที่ 2: ตั้งรหัส PIN ใหม่ 4 หลัก"
              helperText="เลือกตัวเลข 4 หลักที่จำได้ง่ายและไม่บอกเพื่อน"
            />
          )}

          {step === 'confirm_new' && selectedMember && (
            <PinPad
              value={pinInput}
              onChange={(v) => {
                setError('');
                setPinInput(v);
              }}
              errorMessage={error}
              shakeKey={shakeKey}
              label="ขั้นตอนที่ 3: ยืนยันรหัส PIN ใหม่อีกครั้ง"
              helperText="กรอกตัวเลข 4 หลักเดิมซ้ำอีกครั้งเพื่อยืนยัน"
            />
          )}

          {step === 'success' && selectedMember && (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <h3 className="font-display font-bold text-xl text-[#4A2511]">
                  เปลี่ยนรหัส PIN เรียบร้อยแล้ว!
                </h3>
                <p className="text-sm text-[#7C4D33] mt-1">
                  รหัสใหม่ของ {selectedMember.nickname} บันทึกเข้าสู่ระบบและอัปเดตให้พี่เลี้ยงแล้ว
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full max-w-[240px] h-12 rounded-2xl bg-[#F472B6] hover:bg-[#EC4899] text-white font-display font-semibold text-base transition-colors cursor-pointer"
              >
                ตกลง
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
