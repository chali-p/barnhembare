import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ActionCheckInModal, CheckInSubmissionMeta } from './components/ActionCheckInModal';
import { ActionPermissionModal } from './components/ActionPermissionModal';
import { AddCustomActionModal } from './components/AddCustomActionModal';
import { AdminPanel } from './components/AdminPanel';
import { AdminPinModal } from './components/AdminPinModal';
import { BearMascotHero } from './components/BearMascotHero';
import { BirthdayCakeFollower } from './components/BirthdayCakeFollower';
import { BirthdayCakeModal } from './components/BirthdayCakeModal';
import {
  CaregiverAttendanceSubmissionMeta,
  CaregiverShiftModal,
} from './components/CaregiverShiftModal';
import { ChangePinModal } from './components/ChangePinModal';
import { DevicePreviewMode, DevicePreviewSwitcher } from './components/DevicePreviewSwitcher';
import { DynamicActionGrid } from './components/DynamicActionGrid';
import {
  GoogleSheetConfirmModal,
  GoogleSheetConfirmRequest,
} from './components/GoogleSheetsAuthPanel';
import { LaundryScheduleModal } from './components/LaundryScheduleModal';
import { MockTimeModal } from './components/MockTimeModal';
import { QuickQaModal } from './components/QuickQaModal';
import {
  appendCaregiverLogsToGoogleSheet,
  appendKidLogsToGoogleSheet,
  buildSpreadsheetUrl,
  createBaanNongMeeSpreadsheet,
  fetchSharedSheetConfig,
  initGoogleSheetsAuth,
  isValidAppsScriptWebhookUrl,
  pushCaregiverLogsViaWebhook,
  pushKidLogsViaWebhook,
  saveSharedSheetConfigOnServer,
  SHEET_TAB_CAREGIVERS,
  SHEET_TAB_KIDS,
  signInWithGoogleSheets,
  signOutGoogleSheets,
  testSharedSheetWebhook,
} from './services/googleSheetsService';
import {
  deleteCaregiverLogFromCloud,
  deleteCheckInLogFromCloud,
  deleteCustomActionFromCloud,
  deleteMemberFromCloud,
  markCaregiverLogSheetSyncedInCloud,
  markCheckInLogSheetSyncedInCloud,
  saveCaregiverClockInToCloud,
  saveCaregiverClockOutToCloud,
  saveCaregiverToCloud,
  saveCheckInLogToCloud,
  saveCustomActionToCloud,
  saveHouseConfigToCloud,
  saveMemberToCloud,
  savePermissionToCloud,
  subscribeToHouseholdRealtime,
  updateCheckInLogFinePaidInCloud,
} from './services/firestoreSyncService';
import {
  createLogPhotoThumbnail,
  fetchInternetTimeOffset,
} from './services/internetTimeAndLine';
import { routineRepository } from './services/storageRepository';
import {
  ActionDefinition,
  ActionId,
  ActionPermission,
  AppSettings,
  AppStateData,
  BirthdayCakeDesign,
  Caregiver,
  CaregiverShiftCode,
  CaregiverShiftLog,
  CheckInLog,
  CustomAction,
  FaqItem,
  Member,
  PhoneStatus,
} from './types/routine';
import { getBirthdayMembersForDate } from './utils/birthdayUtils';
import {
  CAREGIVER_SHIFT_DURATION_MS,
  CAREGIVER_SHIFTS,
  formatTimeFromMs,
  getEffectiveTimestampMs,
} from './utils/caregiverSchedule';
import { getLaundryScheduleForDate } from './utils/laundrySchedule';
import {
  calculateSchoolLateFee,
  getActiveSchedule,
  getEffectiveClock,
} from './utils/scheduleEngine';

export default function App() {
  // Single central source of truth persisted to LocalStorage (Supabase-ready adapter)
  const [state, setState] = useState<AppStateData>(() => routineRepository.loadState());
  const [now, setNow] = useState<Date>(() => new Date());

  // Modals & Admin view state (isBearExpanded: false = centered bear only, true = announcement + action buttons)
  const [isBearExpanded, setIsBearExpanded] = useState(false);
  const [selectedAction, setSelectedAction] = useState<ActionDefinition | null>(null);
  const [permissionConfigAction, setPermissionConfigAction] = useState<ActionDefinition | null>(null);
  const [addCustomActionOpen, setAddCustomActionOpen] = useState(false);
  const [caregiverModalOpen, setCaregiverModalOpen] = useState(false);
  const [birthdayModalCakeKey, setBirthdayModalCakeKey] = useState<string | null>(null);
  const [quickQaOpen, setQuickQaOpen] = useState(false);
  const [laundryModalOpen, setLaundryModalOpen] = useState(false);
  const [changePinOpen, setChangePinOpen] = useState(false);
  const [mockTimeModalOpen, setMockTimeModalOpen] = useState(false);
  const [adminPinOpen, setAdminPinOpen] = useState(false);
  const [isAdminView, setIsAdminView] = useState(false);
  const [deviceMode, setDeviceMode] = useState<DevicePreviewMode>('desktop');

  // Authoritative Internet Time offset synced from server (/api/time) — independent of personal mobile clock
  const [internetTimeOffsetMs, setInternetTimeOffsetMs] = useState(0);
  const [internetTimeSynced, setInternetTimeSynced] = useState(false);

  // Subtle confirmation toast after check-in
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Google Sheets OAuth (strictly in-memory token inside googleSheetsService) + mandatory confirm dialog
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [sheetStatusMessage, setSheetStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [sheetConfirmRequest, setSheetConfirmRequest] = useState<GoogleSheetConfirmRequest | null>(
    null
  );
  const [isSheetBusy, setIsSheetBusy] = useState(false);
  const [hasServerSheetWebhook, setHasServerSheetWebhook] = useState(false);
  const [sharedSheetViewUrl, setSharedSheetViewUrl] = useState('');

  const hasZeroLoginWebhook =
    hasServerSheetWebhook || isValidAppsScriptWebhookUrl(state.settings.googleSheetWebhookUrl);

  const effectiveSheetViewUrl =
    sharedSheetViewUrl ||
    state.settings.googleSheetUrl ||
    (state.settings.googleSheetId ? buildSpreadsheetUrl(state.settings.googleSheetId) : '');

  // Load shared zero-login Google Sheet config from server so EVERY phone works automatically
  useEffect(() => {
    let active = true;
    void fetchSharedSheetConfig().then((cfg) => {
      if (!active) return;
      setHasServerSheetWebhook(cfg.configured);
      if (cfg.sheetViewUrl) {
        setSharedSheetViewUrl(cfg.sheetViewUrl);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Observe Firebase Auth state for Google Sheets
  useEffect(() => {
    const unsubscribe = initGoogleSheetsAuth(
      (user) => {
        setGoogleUserEmail(user.email || user.displayName || 'บัญชี Google');
        setIsGoogleConnected(true);
      },
      () => {
        setGoogleUserEmail(null);
        setIsGoogleConnected(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // Real-time multi-device sync via Firebase Firestore (zero Gmail sign-in required for house devices)
  useEffect(() => {
    const unsubscribe = subscribeToHouseholdRealtime({
      onConfig: (patch) => {
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            ...patch,
            mockTime: prev.settings.mockTime, // Keep mock time testing strictly local to this browser
          },
        }));
        if (patch.googleSheetUrl) {
          setSharedSheetViewUrl(patch.googleSheetUrl);
        }
      },
      onMembers: (cloudMembers) => {
        setState((prev) => {
          const localAvatarMap = new Map(prev.members.map((m) => [m.id, m.avatarUrl]));
          const cloudById = new Map(cloudMembers.map((m) => [m.id, m]));
          // Merge cloud updates into existing roster + append any newly added members from other devices
          const merged = prev.members.map((existing) => {
            const remote = cloudById.get(existing.id);
            if (!remote) return existing;
            return { ...remote, avatarUrl: localAvatarMap.get(existing.id) };
          });
          cloudMembers.forEach((remote) => {
            if (!prev.members.some((m) => m.id === remote.id)) {
              merged.push({ ...remote, avatarUrl: localAvatarMap.get(remote.id) });
            }
          });
          return { ...prev, members: merged };
        });
      },
      onCheckInLogs: (cloudLogs) => {
        setState((prev) => {
          const localThumbMap = new Map(prev.logs.map((l) => [l.id, l.photoDataUrl]));
          const mergedLogs = cloudLogs.map((l) => ({
            ...l,
            photoDataUrl: localThumbMap.get(l.id),
          }));
          return { ...prev, logs: mergedLogs };
        });
      },
      onCaregivers: (cloudCaregivers) => {
        setState((prev) => {
          const cloudById = new Map(cloudCaregivers.map((c) => [c.id, c]));
          const merged = prev.caregivers.map((existing) => cloudById.get(existing.id) ?? existing);
          cloudCaregivers.forEach((remote) => {
            if (!prev.caregivers.some((c) => c.id === remote.id)) {
              merged.push(remote);
            }
          });
          return { ...prev, caregivers: merged };
        });
      },
      onCaregiverLogs: (cloudLogs) => {
        setState((prev) => {
          const localPhotos = new Map(
            prev.caregiverLogs.map((l) => [
              l.id,
              { inPhoto: l.photoDataUrl, outPhoto: l.clockOutPhotoDataUrl },
            ])
          );
          const mergedLogs = cloudLogs.map((l) => {
            const cached = localPhotos.get(l.id);
            return {
              ...l,
              photoDataUrl: cached?.inPhoto,
              clockOutPhotoDataUrl: cached?.outPhoto,
            };
          });
          return { ...prev, caregiverLogs: mergedLogs };
        });
      },
      onPermissions: (cloudPerms) => {
        setState((prev) => ({
          ...prev,
          permissions: {
            ...prev.permissions,
            ...cloudPerms,
          },
        }));
      },
      onCustomActions: (cloudActions) => {
        setState((prev) => ({
          ...prev,
          customActions: cloudActions,
        }));
      },
    });
    return () => unsubscribe();
  }, []);

  // Sync state to LocalStorage whenever it changes (offline cache & local photo thumbnails)
  useEffect(() => {
    routineRepository.saveState(state);
  }, [state]);

  // Sync authoritative Internet Time from server on mount & every 5 minutes
  useEffect(() => {
    let active = true;
    const doSync = async () => {
      const synced = await fetchInternetTimeOffset();
      if (!active) return;
      setInternetTimeOffsetMs(synced.offsetMs);
      setInternetTimeSynced(synced.synced);
    };
    void doSync();
    const resyncInterval = window.setInterval(() => void doSync(), 5 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(resyncInterval);
    };
  }, []);

  // Live clock tick every 1 second using authoritative internet time offset
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date(Date.now() + internetTimeOffsetMs));
    }, 1_000);
    return () => window.clearInterval(interval);
  }, [internetTimeOffsetMs]);

  // Auto-hide toast after 3.5s
  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const clock = useMemo(() => getEffectiveClock(now, state.settings), [now, state.settings]);

  const schedule = useMemo(
    () => getActiveSchedule(clock, state.settings, state.members, state.customActions),
    [clock, state.settings, state.members, state.customActions]
  );

  const birthdayCelebrants = useMemo(
    () => getBirthdayMembersForDate(clock.dateKey, state.members),
    [clock.dateKey, state.members]
  );

  const todayLaundry = useMemo(
    () => getLaundryScheduleForDate(clock.dateKey, state.members),
    [clock.dateKey, state.members]
  );

  const handleConfirmCheckIn = useCallback(
    async (member: Member, verifiedByAdmin: boolean, meta?: CheckInSubmissionMeta) => {
      if (!selectedAction) return;

      const method = meta?.method ?? 'pin';
      let lateMinutes = 0;
      let fineAmount = 0;
      let note = '';

      if (selectedAction.id === 'go_school_junior') {
        const fee = calculateSchoolLateFee(clock, member, state.settings.schoolJuniorCutoff);
        lateMinutes = fee.lateMinutes;
        fineAmount = fee.fineAmount;
        note = lateMinutes === 0 ? 'เด็กเล็กไปโรงเรียนตรงเวลา' : `สาย ${lateMinutes} นาที`;
      } else if (selectedAction.id === 'go_school_senior') {
        const fee = calculateSchoolLateFee(clock, member, state.settings.schoolSeniorCutoff);
        lateMinutes = fee.lateMinutes;
        fineAmount = fee.fineAmount;
        note = lateMinutes === 0 ? 'เด็กโตไปโรงเรียนตรงเวลา' : `สาย ${lateMinutes} นาที`;
      } else if (selectedAction.id === 'homework_extend') {
        note = 'ได้รับสิทธิ์คืนมือถือ 22:45 น.';
      } else if (selectedAction.id === 'deposit_charge') {
        note = 'ฝากคืน / ฝากชาร์จแบต';
      } else if (method === 'camera') {
        note = 'ยืนยันด้วยภาพถ่ายกล้อง';
      } else if (method === 'no_pin') {
        note = 'กดชื่ออย่างเดียว (NO-PIN)';
      }

      // Determine updated phone status based on the action
      let nextPhoneStatus: PhoneStatus = member.phoneStatus;
      const matchedCustom = state.customActions.find((ca) => ca.id === selectedAction.id);
      if (matchedCustom) {
        if (matchedCustom.phoneEffect !== 'none') {
          nextPhoneStatus = matchedCustom.phoneEffect;
        }
      } else if (
        selectedAction.id === 'uniform_and_phone' ||
        selectedAction.id === 'friday_phone' ||
        selectedAction.id === 'sunday_prep_phone' ||
        selectedAction.id === 'holiday_phone'
      ) {
        nextPhoneStatus = 'with_kid';
      } else if (
        selectedAction.id === 'return_home' ||
        selectedAction.id === 'bedtime_return' ||
        selectedAction.id === 'sunday_bedtime'
      ) {
        nextPhoneStatus = 'stored';
      } else if (selectedAction.id === 'deposit_charge') {
        nextPhoneStatus = 'charging_deposit';
      }

      const photoThumb = meta?.photoDataUrl
        ? await createLogPhotoThumbnail(meta.photoDataUrl, 240)
        : undefined;

      const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newLog: CheckInLog = {
        id: logId,
        memberId: member.id,
        memberNickname: member.nickname,
        memberTeam: member.team,
        actionId: selectedAction.id,
        actionLabel: selectedAction.label,
        dateKey: clock.dateKey,
        timeString: clock.timeString,
        timestamp: new Date(Date.now() + internetTimeOffsetMs).toISOString(),
        lateMinutes,
        fineAmount,
        finePaid: false,
        verifiedByAdmin,
        verificationMethod: method,
        photoDataUrl: photoThumb || undefined,
        note,
      };

      setState((prev) => {
        // Keep stored photo thumbnails capped at latest 25 camera logs so LocalStorage stays fast
        let photoCount = newLog.photoDataUrl ? 1 : 0;
        const prunedPrevLogs = prev.logs.map((existing) => {
          if (!existing.photoDataUrl) return existing;
          photoCount += 1;
          if (photoCount > 25) {
            const { photoDataUrl: _drop, ...rest } = existing;
            return rest;
          }
          return existing;
        });

        return {
          ...prev,
          members: prev.members.map((m) =>
            m.id === member.id ? { ...m, phoneStatus: nextPhoneStatus } : m
          ),
          logs: [newLog, ...prunedPrevLogs],
        };
      });

      // Sync new check-in log and updated phone status to Firebase Firestore in real time
      void saveCheckInLogToCloud(newLog);
      if (nextPhoneStatus !== member.phoneStatus) {
        void saveMemberToCloud({ ...member, phoneStatus: nextPhoneStatus });
      }

      const fineText = fineAmount > 0 ? ` (สาย ${lateMinutes} นาที · ค่าปรับ ${fineAmount} บ.)` : '';
      setToastMessage(
        `${member.nickname} บันทึก "${selectedAction.shortLabel}" เวลา ${clock.timeString} น.${fineText}`
      );

      // Zero-login auto-sync to shared Google Sheet if Apps Script Webhook is configured
      if (hasZeroLoginWebhook) {
        void pushKidLogsViaWebhook(state.settings.googleSheetWebhookUrl, [newLog]).then((res) => {
          if (res.ok) {
            setState((prev) => ({
              ...prev,
              logs: prev.logs.map((l) => (l.id === logId ? { ...l, sheetSynced: true } : l)),
            }));
            void markCheckInLogSheetSyncedInCloud(logId);
          }
        });
      }
    },
    [
      selectedAction,
      clock,
      internetTimeOffsetMs,
      hasZeroLoginWebhook,
      state.settings.googleSheetWebhookUrl,
      state.settings.schoolJuniorCutoff,
      state.settings.schoolSeniorCutoff,
      state.customActions,
    ]
  );

  const handleUpdateMemberPin = useCallback((memberId: string, newPin: string) => {
    setState((prev) => {
      const nextMembers = prev.members.map((m) =>
        m.id === memberId ? { ...m, pin: newPin } : m
      );
      const updated = nextMembers.find((m) => m.id === memberId);
      if (updated) void saveMemberToCloud(updated);
      return { ...prev, members: nextMembers };
    });
  }, []);

  const handleUpdateSettings = useCallback((updater: (prev: AppSettings) => AppSettings) => {
    setState((prev) => {
      const nextSettings = updater(prev.settings);
      // Only push to cloud if shared settings changed (keep mockTime changes strictly local)
      const onlyMockChanged =
        prev.settings.mockTime !== nextSettings.mockTime &&
        prev.settings.dayMode === nextSettings.dayMode &&
        prev.settings.holidaySubMode === nextSettings.holidaySubMode &&
        prev.settings.autoHolidayHasCaretaker === nextSettings.autoHolidayHasCaretaker &&
        prev.settings.schoolJuniorCutoff === nextSettings.schoolJuniorCutoff &&
        prev.settings.schoolSeniorCutoff === nextSettings.schoolSeniorCutoff &&
        prev.settings.adminPin === nextSettings.adminPin &&
        prev.settings.cameraWatermarkText === nextSettings.cameraWatermarkText &&
        prev.settings.cameraFrameStyle === nextSettings.cameraFrameStyle &&
        prev.settings.caregiverWeekendSchoolDay === nextSettings.caregiverWeekendSchoolDay &&
        prev.settings.caregiverRequirePin === nextSettings.caregiverRequirePin &&
        prev.settings.googleSheetUrl === nextSettings.googleSheetUrl &&
        prev.settings.googleSheetWebhookUrl === nextSettings.googleSheetWebhookUrl;
      if (!onlyMockChanged) {
        void saveHouseConfigToCloud(nextSettings);
      }
      return {
        ...prev,
        settings: nextSettings,
      };
    });
  }, []);

  const handleUpdatePermission = useCallback((actionId: ActionId, next: ActionPermission) => {
    setState((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [actionId]: next,
      },
    }));
    void savePermissionToCloud(next);
  }, []);

  const handleAddCustomAction = useCallback(
    (payload: Omit<CustomAction, 'id'>, permPayload: Omit<ActionPermission, 'actionId'>) => {
      const id = `custom-${Date.now()}`;
      const newCustomAction: CustomAction = {
        ...payload,
        id,
      };
      const newPerm: ActionPermission = {
        actionId: id,
        ...permPayload,
      };
      setState((prev) => ({
        ...prev,
        customActions: [newCustomAction, ...prev.customActions],
        permissions: {
          ...prev.permissions,
          [id]: newPerm,
        },
      }));
      void saveCustomActionToCloud(newCustomAction);
      void savePermissionToCloud(newPerm);
      setToastMessage(`เพิ่มปุ่มคำสั่ง "${payload.emoji} ${payload.label}" เรียบร้อยแล้ว`);
    },
    []
  );

  const handleDeleteCustomAction = useCallback((actionId: ActionId) => {
    setState((prev) => {
      const nextPermissions = { ...prev.permissions };
      delete nextPermissions[actionId];
      return {
        ...prev,
        customActions: prev.customActions.filter((ca) => ca.id !== actionId),
        permissions: nextPermissions,
      };
    });
    void deleteCustomActionFromCloud(String(actionId));
    setSelectedAction((prev) => (prev?.id === actionId ? null : prev));
    setToastMessage('ลบปุ่มคำสั่งที่สร้างเพิ่มเรียบร้อยแล้ว');
  }, []);

  const handleAddMember = useCallback(
    (payload: Omit<Member, 'id' | 'phoneStatus' | 'noFreeDayPenalty'>) => {
      const id = `m-${Date.now()}`;
      const newMember: Member = {
        ...payload,
        id,
        phoneStatus: 'stored',
        noFreeDayPenalty: false,
      };

      setState((prev) => {
        // Also grant default individual permissions for actions that include their team
        const nextPermissions = { ...prev.permissions };
        (Object.keys(nextPermissions) as ActionId[]).forEach((actionId) => {
          const perm = nextPermissions[actionId];
          if (perm.allowedTeams.includes(newMember.team)) {
            nextPermissions[actionId] = {
              ...perm,
              allowedMemberIds: [...perm.allowedMemberIds, id],
            };
          }
        });

        return {
          ...prev,
          members: [...prev.members, newMember],
          permissions: nextPermissions,
        };
      });
      void saveMemberToCloud(newMember);
    },
    []
  );

  const handleUpdateMember = useCallback((memberId: string, patch: Partial<Member>) => {
    setState((prev) => {
      const nextMembers = prev.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m));
      const updated = nextMembers.find((m) => m.id === memberId);
      if (updated) void saveMemberToCloud(updated);
      return {
        ...prev,
        members: nextMembers,
      };
    });
  }, []);

  const handleDeleteMember = useCallback((memberId: string) => {
    setState((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
    }));
    void deleteMemberFromCloud(memberId);
  }, []);

  const handleMarkMemberFinesPaid = useCallback((memberId: string) => {
    setState((prev) => {
      const unpaidIds = prev.logs
        .filter((l) => l.memberId === memberId && l.fineAmount > 0 && !l.finePaid)
        .map((l) => l.id);
      unpaidIds.forEach((id) => void updateCheckInLogFinePaidInCloud(id, true));
      return {
        ...prev,
        logs: prev.logs.map((l) =>
          l.memberId === memberId && l.fineAmount > 0 ? { ...l, finePaid: true } : l
        ),
      };
    });
  }, []);

  const handleDeleteLog = useCallback((logId: string) => {
    setState((prev) => ({
      ...prev,
      logs: prev.logs.filter((l) => l.id !== logId),
    }));
    void deleteCheckInLogFromCloud(logId);
  }, []);

  const handleClearTodayLogs = useCallback(() => {
    setState((prev) => {
      const todayIds = prev.logs.filter((l) => l.dateKey === clock.dateKey).map((l) => l.id);
      todayIds.forEach((id) => void deleteCheckInLogFromCloud(id));
      const nextMembers = prev.members.map((m) => ({ ...m, phoneStatus: 'stored' as PhoneStatus }));
      nextMembers.forEach((m) => {
        if (prev.members.find((pm) => pm.id === m.id)?.phoneStatus !== 'stored') {
          void saveMemberToCloud(m);
        }
      });
      return {
        ...prev,
        logs: prev.logs.filter((l) => l.dateKey !== clock.dateKey),
        members: nextMembers,
      };
    });
  }, [clock.dateKey]);

  const handleResetAllData = useCallback(() => {
    const fresh = routineRepository.resetState();
    setState(fresh);
  }, []);

  const handleImportState = useCallback((nextState: AppStateData) => {
    setState(nextState);
  }, []);

  const handleSaveBirthdayCake = useCallback((cakeKey: string, design: BirthdayCakeDesign) => {
    setState((prev) => ({
      ...prev,
      birthdayCakes: {
        ...prev.birthdayCakes,
        [cakeKey]: design,
      },
    }));
    setToastMessage('บันทึกการตกแต่งเค้กวันเกิดเรียบร้อยแล้ว 🎂');
  }, []);

  const handleAddFaq = useCallback((payload: Omit<FaqItem, 'id'>) => {
    const newFaq: FaqItem = {
      ...payload,
      id: `faq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      faqItems: [newFaq, ...prev.faqItems],
    }));
    setToastMessage('เพิ่มคำถามยอดฮิตในระบบถามไวตอบไวแล้ว');
  }, []);

  const handleUpdateFaq = useCallback((id: string, patch: Partial<FaqItem>) => {
    setState((prev) => ({
      ...prev,
      faqItems: prev.faqItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }, []);

  const handleDeleteFaq = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      faqItems: prev.faqItems.filter((item) => item.id !== id),
    }));
  }, []);

  const handleCaregiverClockIn = useCallback(
    async (
      caregiver: Caregiver,
      shiftCode: CaregiverShiftCode,
      isSwapShift: boolean,
      meta: CaregiverAttendanceSubmissionMeta = { method: 'pin' }
    ) => {
      const effectiveNowMs = getEffectiveTimestampMs(clock);
      const unlockClockOutMs = effectiveNowMs + CAREGIVER_SHIFT_DURATION_MS;
      const logId = `cglog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const photoThumb = meta.photoDataUrl
        ? await createLogPhotoThumbnail(meta.photoDataUrl, 240)
        : undefined;

      const newLog: CaregiverShiftLog = {
        id: logId,
        caregiverId: caregiver.id,
        caregiverNickname: caregiver.nickname,
        shiftCode,
        dateKey: clock.dateKey,
        clockInTime: clock.timeString,
        clockInMs: effectiveNowMs,
        unlockClockOutMs,
        status: 'on_duty',
        isSwapShift,
        verificationMethod: meta.method,
        photoDataUrl: photoThumb || undefined,
        note: isSwapShift
          ? 'แลกกะ / เข้าแทน'
          : meta.method === 'camera'
          ? 'เข้างานพร้อมภาพถ่ายกล้อง barnhem'
          : undefined,
      };

      setState((prev) => {
        // Keep caregiver stored thumbnails capped at latest 20 so LocalStorage stays fast
        let photoCount = newLog.photoDataUrl ? 1 : 0;
        const prunedPrev = prev.caregiverLogs.map((existing) => {
          if (!existing.photoDataUrl && !existing.clockOutPhotoDataUrl) return existing;
          photoCount += 1;
          if (photoCount > 20) {
            const {
              photoDataUrl: _dropIn,
              clockOutPhotoDataUrl: _dropOut,
              ...rest
            } = existing;
            return rest;
          }
          return existing;
        });

        return {
          ...prev,
          caregiverLogs: [newLog, ...prunedPrev],
        };
      });

      // Sync caregiver clock-in immediately to Firebase Firestore so every device updates in real time!
      void saveCaregiverClockInToCloud(newLog);

      const shiftDef = CAREGIVER_SHIFTS[shiftCode];
      setToastMessage(
        `${caregiver.nickname} เข้างาน${shiftDef.label} เวลา ${clock.timeString} น. · ปุ่มออกงานจะเปิดเวลา ${formatTimeFromMs(unlockClockOutMs)} น. (ครบ 8 ชม.)`
      );

      // Zero-login auto-sync to shared Google Sheet if Apps Script Webhook is configured
      if (hasZeroLoginWebhook) {
        void pushCaregiverLogsViaWebhook(state.settings.googleSheetWebhookUrl, [newLog]).then(
          (res) => {
            if (res.ok) {
              setState((prev) => ({
                ...prev,
                caregiverLogs: prev.caregiverLogs.map((l) =>
                  l.id === logId ? { ...l, sheetSynced: true } : l
                ),
              }));
              void markCaregiverLogSheetSyncedInCloud(logId);
            }
          }
        );
      }
    },
    [
      clock,
      hasZeroLoginWebhook,
      state.settings.googleSheetWebhookUrl,
    ]
  );

  const handleCaregiverClockOut = useCallback(
    async (logId: string, meta?: CaregiverAttendanceSubmissionMeta) => {
      const effectiveNowMs = getEffectiveTimestampMs(clock);
      const targetLog = state.caregiverLogs.find((l) => l.id === logId);
      const photoThumb = meta?.photoDataUrl
        ? await createLogPhotoThumbnail(meta.photoDataUrl, 240)
        : undefined;
      const computedWorkedMin = targetLog
        ? Math.max(0, Math.round((effectiveNowMs - targetLog.clockInMs) / 60000))
        : 480;

      setState((prev) => ({
        ...prev,
        caregiverLogs: prev.caregiverLogs.map((l) => {
          if (l.id !== logId) return l;
          const workedMinutes = Math.max(0, Math.round((effectiveNowMs - l.clockInMs) / 60000));
          return {
            ...l,
            clockOutTime: clock.timeString,
            clockOutMs: effectiveNowMs,
            workedMinutes,
            status: 'completed',
            clockOutPhotoDataUrl: photoThumb || l.clockOutPhotoDataUrl,
            sheetSynced: false,
          };
        }),
      }));

      // Sync caregiver clock-out immediately to Firebase Firestore so every device updates in real time!
      void saveCaregiverClockOutToCloud(logId, {
        clockOutTime: clock.timeString,
        clockOutMs: effectiveNowMs,
        workedMinutes: computedWorkedMin,
      });

      const completedNickname = targetLog?.caregiverNickname || 'พี่เลี้ยง';
      setToastMessage(`${completedNickname} บันทึกออกงานเรียบร้อยแล้ว เวลา ${clock.timeString} น.`);

      // Zero-login auto-sync completed clock-out row to shared Google Sheet
      if (hasZeroLoginWebhook && targetLog) {
        const completedRow: CaregiverShiftLog = {
          ...targetLog,
          clockOutTime: clock.timeString,
          clockOutMs: effectiveNowMs,
          workedMinutes: computedWorkedMin,
          status: 'completed',
        };
        void pushCaregiverLogsViaWebhook(state.settings.googleSheetWebhookUrl, [completedRow]).then(
          (res) => {
            if (res.ok) {
              setState((prev) => ({
                ...prev,
                caregiverLogs: prev.caregiverLogs.map((l) =>
                  l.id === logId ? { ...l, sheetSynced: true } : l
                ),
              }));
              void markCaregiverLogSheetSyncedInCloud(logId);
            }
          }
        );
      }
    },
    [
      clock,
      state.caregiverLogs,
      hasZeroLoginWebhook,
      state.settings.googleSheetWebhookUrl,
    ]
  );

  const handleUpdateCaregiver = useCallback((caregiverId: string, patch: Partial<Caregiver>) => {
    setState((prev) => {
      const nextCaregivers = prev.caregivers.map((c) =>
        c.id === caregiverId ? { ...c, ...patch } : c
      );
      const updated = nextCaregivers.find((c) => c.id === caregiverId);
      if (updated) void saveCaregiverToCloud(updated);
      return {
        ...prev,
        caregivers: nextCaregivers,
      };
    });
  }, []);

  // Google Sheets Auth & Confirmed Mutations (NEVER writes without explicit GoogleSheetConfirmModal!)
  const handleGoogleSignIn = useCallback(async () => {
    setIsGoogleSigningIn(true);
    setSheetStatusMessage(null);
    try {
      const { user } = await signInWithGoogleSheets();
      setGoogleUserEmail(user.email || user.displayName || 'บัญชี Google');
      setIsGoogleConnected(true);
      setToastMessage(`เชื่อมต่อ Google Sheets ด้วยบัญชี ${user.email || 'Google'} สำเร็จ`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'ไม่สามารถลงชื่อเข้าใช้ด้วย Google ได้ กรุณาลองใหม่';
      setSheetStatusMessage({ type: 'error', text: msg });
      setToastMessage(msg);
    } finally {
      setIsGoogleSigningIn(false);
    }
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    await signOutGoogleSheets();
    setGoogleUserEmail(null);
    setIsGoogleConnected(false);
    setSheetStatusMessage(null);
    setToastMessage('ออกจากระบบ Google Sheets แล้ว');
  }, []);

  const handleSaveSharedWebhook = useCallback(
    async (payload: { webhookUrl: string; sheetViewUrl?: string; sheetTitle?: string }) => {
      setSheetStatusMessage(null);
      const res = await saveSharedSheetConfigOnServer(state.settings.adminPin, payload);
      setState((prev) => {
        const nextSettings: AppSettings = {
          ...prev.settings,
          googleSheetWebhookUrl: payload.webhookUrl.trim(),
          googleSheetUrl: payload.sheetViewUrl?.trim() || prev.settings.googleSheetUrl,
          googleSheetTitle: payload.sheetTitle?.trim() || prev.settings.googleSheetTitle,
        };
        void saveHouseConfigToCloud(nextSettings);
        return {
          ...prev,
          settings: nextSettings,
        };
      });
      if (res.ok) {
        setHasServerSheetWebhook(res.configured);
        if (payload.sheetViewUrl !== undefined) {
          setSharedSheetViewUrl(payload.sheetViewUrl.trim());
        }
        setSheetStatusMessage({ type: 'success', text: res.message });
        setToastMessage(res.message);
        return true;
      }
      setSheetStatusMessage({ type: 'error', text: res.message });
      setToastMessage(res.message);
      return false;
    },
    [state.settings.adminPin]
  );

  const handleTestSharedWebhook = useCallback(
    async (webhookUrl?: string) => {
      setSheetStatusMessage(null);
      const res = await testSharedSheetWebhook(
        state.settings.adminPin,
        webhookUrl || state.settings.googleSheetWebhookUrl
      );
      setSheetStatusMessage({ type: res.ok ? 'success' : 'error', text: res.message });
      setToastMessage(res.message);
    },
    [state.settings.adminPin, state.settings.googleSheetWebhookUrl]
  );

  const handleRequestCreateSheet = useCallback(
    (customTitle?: string) => {
      const title = (customTitle || 'บ้านน้องหมี — บันทึกเวลาเด็กและพี่เลี้ยง').trim();
      setSheetConfirmRequest({
        title: 'ยืนยันการสร้างไฟล์ Google Sheet',
        description: `ระบบจะสร้างไฟล์ Google Sheet ใหม่ชื่อ "${title}" ในบัญชี Google ของคุณ พร้อมหัวตารางสำหรับทั้งเด็กและพี่เลี้ยง`,
        details: [
          `แท็บที่ 1: ${SHEET_TAB_KIDS} (สำหรับบันทึกกิจวัตรและเวลาเช็คอินเด็ก)`,
          `แท็บที่ 2: ${SHEET_TAB_CAREGIVERS} (สำหรับบันทึกเข้า–ออกงาน 8 ชม. ของพี่เลี้ยง)`,
          'เมื่อสร้างเสร็จ สามารถกดเปิดดูและส่งข้อมูลเพิ่มเติมได้ตลอดเวลา',
        ],
        confirmLabel: 'ยืนยันสร้าง Google Sheet',
        onConfirm: async () => {
          setIsSheetBusy(true);
          setSheetStatusMessage(null);
          try {
            const created = await createBaanNongMeeSpreadsheet(title);
            setState((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                googleSheetId: created.spreadsheetId,
                googleSheetTitle: created.title,
                googleSheetUrl: created.spreadsheetUrl,
              },
            }));
            setSheetStatusMessage({
              type: 'success',
              text: `สร้างไฟล์ "${created.title}" เรียบร้อยแล้ว (พร้อม 2 แท็บ: เด็ก & พี่เลี้ยง)`,
            });
            setToastMessage(`สร้าง Google Sheet "${created.title}" สำเร็จแล้ว!`);
            setSheetConfirmRequest(null);
          } catch (err) {
            const msg =
              err instanceof Error ? err.message : 'สร้าง Google Sheet ไม่สำเร็จ กรุณาลองใหม่';
            setSheetStatusMessage({ type: 'error', text: msg });
            setToastMessage(msg);
          } finally {
            setIsSheetBusy(false);
          }
        },
      });
    },
    []
  );

  const handleRequestSyncKidLogs = useCallback(
    (onlyUnsynced: boolean) => {
      const targetLogs = onlyUnsynced
        ? state.logs.filter((l) => !l.sheetSynced)
        : state.logs;
      if (targetLogs.length === 0) {
        setToastMessage('ไม่มีรายการเช็คอินของเด็กที่รอส่งขึ้น Google Sheet');
        return;
      }
      const ordered = [...targetLogs].reverse();
      const targetIdSet = new Set(ordered.map((l) => l.id));

      // Zero-login Webhook mode: push directly without requiring Gmail Sign-In
      if (hasZeroLoginWebhook) {
        setSheetStatusMessage(null);
        void pushKidLogsViaWebhook(state.settings.googleSheetWebhookUrl, ordered).then((res) => {
          if (res.ok) {
            setState((prev) => ({
              ...prev,
              logs: prev.logs.map((l) =>
                targetIdSet.has(l.id) ? { ...l, sheetSynced: true } : l
              ),
            }));
            setSheetStatusMessage({
              type: 'success',
              text: `ส่งบันทึกเช็คอินเด็ก ${res.appended} รายการขึ้น Google Sheet เรียบร้อยแล้ว`,
            });
            setToastMessage(`ส่งบันทึกเด็ก ${res.appended} รายการขึ้น Google Sheet แล้ว`);
          } else {
            setSheetStatusMessage({ type: 'error', text: res.message });
            setToastMessage(res.message);
          }
        });
        return;
      }

      if (!state.settings.googleSheetId) {
        handleRequestCreateSheet();
        return;
      }

      setSheetConfirmRequest({
        title: 'ยืนยันส่งบันทึกเช็คอินเด็กขึ้น Google Sheet',
        description: `ต้องการเพิ่มข้อมูลการเช็คอินของเด็กจำนวน ${ordered.length} รายการ ลงในแท็บ "${SHEET_TAB_KIDS}" ใช่หรือไม่?`,
        details: [
          `ไฟล์ปลายทาง: ${state.settings.googleSheetTitle || state.settings.googleSheetId}`,
          `จำนวนแถวที่จะเพิ่ม: ${ordered.length} แถว`,
        ],
        confirmLabel: `ส่ง ${ordered.length} รายการขึ้น Sheet`,
        onConfirm: async () => {
          setIsSheetBusy(true);
          setSheetStatusMessage(null);
          try {
            const appended = await appendKidLogsToGoogleSheet(
              state.settings.googleSheetId,
              ordered
            );
            setState((prev) => ({
              ...prev,
              logs: prev.logs.map((l) =>
                targetIdSet.has(l.id) ? { ...l, sheetSynced: true } : l
              ),
            }));
            setSheetStatusMessage({
              type: 'success',
              text: `ส่งบันทึกเช็คอินเด็ก ${appended} รายการขึ้น Google Sheet เรียบร้อยแล้ว`,
            });
            setToastMessage(`ส่งบันทึกเด็ก ${appended} รายการขึ้น Google Sheet แล้ว`);
            setSheetConfirmRequest(null);
          } catch (err) {
            const msg =
              err instanceof Error ? err.message : 'ส่งบันทึกเด็กขึ้น Google Sheet ไม่สำเร็จ';
            setSheetStatusMessage({ type: 'error', text: msg });
            setToastMessage(msg);
          } finally {
            setIsSheetBusy(false);
          }
        },
      });
    },
    [
      state.logs,
      hasZeroLoginWebhook,
      state.settings.googleSheetWebhookUrl,
      state.settings.googleSheetId,
      state.settings.googleSheetTitle,
      handleRequestCreateSheet,
    ]
  );

  const handleRequestSyncCaregiverLogs = useCallback(
    (onlyUnsynced: boolean) => {
      const targetLogs = onlyUnsynced
        ? state.caregiverLogs.filter((l) => !l.sheetSynced)
        : state.caregiverLogs;
      if (targetLogs.length === 0) {
        setToastMessage('ไม่มีรายการเข้า–ออกงานพี่เลี้ยงที่รอส่งขึ้น Google Sheet');
        return;
      }
      const ordered = [...targetLogs].reverse();
      const targetIdSet = new Set(ordered.map((l) => l.id));

      // Zero-login Webhook mode: push directly without requiring Gmail Sign-In
      if (hasZeroLoginWebhook) {
        setSheetStatusMessage(null);
        void pushCaregiverLogsViaWebhook(state.settings.googleSheetWebhookUrl, ordered).then(
          (res) => {
            if (res.ok) {
              setState((prev) => ({
                ...prev,
                caregiverLogs: prev.caregiverLogs.map((l) =>
                  targetIdSet.has(l.id) ? { ...l, sheetSynced: true } : l
                ),
              }));
              setSheetStatusMessage({
                type: 'success',
                text: `ส่งบันทึกเวลาพี่เลี้ยง ${res.appended} รายการขึ้น Google Sheet เรียบร้อยแล้ว`,
              });
              setToastMessage(`ส่งบันทึกพี่เลี้ยง ${res.appended} รายการขึ้น Google Sheet แล้ว`);
            } else {
              setSheetStatusMessage({ type: 'error', text: res.message });
              setToastMessage(res.message);
            }
          }
        );
        return;
      }

      if (!state.settings.googleSheetId) {
        handleRequestCreateSheet();
        return;
      }

      setSheetConfirmRequest({
        title: 'ยืนยันส่งบันทึกเวลาพี่เลี้ยงขึ้น Google Sheet',
        description: `ต้องการเพิ่มข้อมูลเข้า–ออกงานพี่เลี้ยงจำนวน ${ordered.length} รายการ ลงในแท็บ "${SHEET_TAB_CAREGIVERS}" ใช่หรือไม่?`,
        details: [
          `ไฟล์ปลายทาง: ${state.settings.googleSheetTitle || state.settings.googleSheetId}`,
          `จำนวนแถวที่จะเพิ่ม: ${ordered.length} แถว`,
        ],
        confirmLabel: `ส่ง ${ordered.length} รายการขึ้น Sheet`,
        onConfirm: async () => {
          setIsSheetBusy(true);
          setSheetStatusMessage(null);
          try {
            const appended = await appendCaregiverLogsToGoogleSheet(
              state.settings.googleSheetId,
              ordered
            );
            setState((prev) => ({
              ...prev,
              caregiverLogs: prev.caregiverLogs.map((l) =>
                targetIdSet.has(l.id) ? { ...l, sheetSynced: true } : l
              ),
            }));
            setSheetStatusMessage({
              type: 'success',
              text: `ส่งบันทึกเวลาพี่เลี้ยง ${appended} รายการขึ้น Google Sheet เรียบร้อยแล้ว`,
            });
            setToastMessage(`ส่งบันทึกพี่เลี้ยง ${appended} รายการขึ้น Google Sheet แล้ว`);
            setSheetConfirmRequest(null);
          } catch (err) {
            const msg =
              err instanceof Error ? err.message : 'ส่งบันทึกพี่เลี้ยงขึ้น Google Sheet ไม่สำเร็จ';
            setSheetStatusMessage({ type: 'error', text: msg });
            setToastMessage(msg);
          } finally {
            setIsSheetBusy(false);
          }
        },
      });
    },
    [
      state.caregiverLogs,
      hasZeroLoginWebhook,
      state.settings.googleSheetWebhookUrl,
      state.settings.googleSheetId,
      state.settings.googleSheetTitle,
      handleRequestCreateSheet,
    ]
  );

  const handleRequestSyncBothToSheet = useCallback(() => {
    const unsyncedKids = [...state.logs.filter((l) => !l.sheetSynced)].reverse();
    const unsyncedCg = [...state.caregiverLogs.filter((l) => !l.sheetSynced)].reverse();
    if (unsyncedKids.length === 0 && unsyncedCg.length === 0) {
      setToastMessage('ข้อมูลทั้งหมดถูกส่งขึ้น Google Sheet ครบแล้ว');
      return;
    }
    const kidIdSet = new Set(unsyncedKids.map((l) => l.id));
    const cgIdSet = new Set(unsyncedCg.map((l) => l.id));

    // Zero-login Webhook mode: push both tabs directly with 1 tap
    if (hasZeroLoginWebhook) {
      setSheetStatusMessage(null);
      void (async () => {
        let kidCount = 0;
        let cgCount = 0;
        if (unsyncedKids.length > 0) {
          const r1 = await pushKidLogsViaWebhook(state.settings.googleSheetWebhookUrl, unsyncedKids);
          if (!r1.ok) {
            setSheetStatusMessage({ type: 'error', text: r1.message });
            setToastMessage(r1.message);
            return;
          }
          kidCount = r1.appended;
        }
        if (unsyncedCg.length > 0) {
          const r2 = await pushCaregiverLogsViaWebhook(
            state.settings.googleSheetWebhookUrl,
            unsyncedCg
          );
          if (!r2.ok) {
            setSheetStatusMessage({ type: 'error', text: r2.message });
            setToastMessage(r2.message);
            return;
          }
          cgCount = r2.appended;
        }
        setState((prev) => ({
          ...prev,
          logs: prev.logs.map((l) => (kidIdSet.has(l.id) ? { ...l, sheetSynced: true } : l)),
          caregiverLogs: prev.caregiverLogs.map((l) =>
            cgIdSet.has(l.id) ? { ...l, sheetSynced: true } : l
          ),
        }));
        setSheetStatusMessage({
          type: 'success',
          text: `ส่งข้อมูลขึ้น Google Sheet สำเร็จ (เด็ก ${kidCount} รายการ · พี่เลี้ยง ${cgCount} รายการ)`,
        });
        setToastMessage(`ส่งขึ้น Google Sheet สำเร็จ (เด็ก ${kidCount} · พี่เลี้ยง ${cgCount})`);
      })();
      return;
    }

    if (!state.settings.googleSheetId) {
      handleRequestCreateSheet();
      return;
    }

    setSheetConfirmRequest({
      title: 'ยืนยันส่งข้อมูลใหม่ทั้งหมดขึ้น Google Sheet',
      description: 'ระบบจะอัปเดตข้อมูลใหม่ลงในทั้ง 2 แท็บของไฟล์ Google Sheet บ้านน้องหมี',
      details: [
        `แท็บ "${SHEET_TAB_KIDS}": เพิ่ม ${unsyncedKids.length} รายการ`,
        `แท็บ "${SHEET_TAB_CAREGIVERS}": เพิ่ม ${unsyncedCg.length} รายการ`,
      ],
      confirmLabel: 'ยืนยันส่งขึ้น Google Sheet',
      onConfirm: async () => {
        setIsSheetBusy(true);
        setSheetStatusMessage(null);
        try {
          let kidCount = 0;
          let cgCount = 0;
          if (unsyncedKids.length > 0) {
            kidCount = await appendKidLogsToGoogleSheet(state.settings.googleSheetId, unsyncedKids);
          }
          if (unsyncedCg.length > 0) {
            cgCount = await appendCaregiverLogsToGoogleSheet(
              state.settings.googleSheetId,
              unsyncedCg
            );
          }
          setState((prev) => ({
            ...prev,
            logs: prev.logs.map((l) => (kidIdSet.has(l.id) ? { ...l, sheetSynced: true } : l)),
            caregiverLogs: prev.caregiverLogs.map((l) =>
              cgIdSet.has(l.id) ? { ...l, sheetSynced: true } : l
            ),
          }));
          setSheetStatusMessage({
            type: 'success',
            text: `ส่งข้อมูลขึ้น Google Sheet สำเร็จ (เด็ก ${kidCount} รายการ · พี่เลี้ยง ${cgCount} รายการ)`,
          });
          setToastMessage(`ส่งขึ้น Google Sheet สำเร็จ (เด็ก ${kidCount} · พี่เลี้ยง ${cgCount})`);
          setSheetConfirmRequest(null);
        } catch (err) {
          const msg =
            err instanceof Error ? err.message : 'ส่งข้อมูลขึ้น Google Sheet ไม่สำเร็จ';
          setSheetStatusMessage({ type: 'error', text: msg });
          setToastMessage(msg);
        } finally {
          setIsSheetBusy(false);
        }
      },
    });
  }, [
    state.logs,
    state.caregiverLogs,
    hasZeroLoginWebhook,
    state.settings.googleSheetWebhookUrl,
    state.settings.googleSheetId,
    handleRequestCreateSheet,
  ]);

  const handleDeleteCaregiverLog = useCallback((logId: string) => {
    setState((prev) => ({
      ...prev,
      caregiverLogs: prev.caregiverLogs.filter((l) => l.id !== logId),
    }));
    void deleteCaregiverLogFromCloud(logId);
  }, []);

  const isFramedPreview = deviceMode !== 'desktop';

  const appContent = (
    <>
      {isAdminView ? (
        <AdminPanel
          members={state.members}
          logs={state.logs}
          permissions={state.permissions}
          customActions={state.customActions}
          birthdayCakes={state.birthdayCakes}
          birthdayCelebrants={birthdayCelebrants}
          faqItems={state.faqItems}
          caregivers={state.caregivers}
          caregiverLogs={state.caregiverLogs}
          settings={state.settings}
          clock={clock}
          deviceSwitcherSlot={
            !isFramedPreview ? (
              <DevicePreviewSwitcher mode={deviceMode} onChange={setDeviceMode} compact />
            ) : undefined
          }
          onClose={() => setIsAdminView(false)}
          onUpdateSettings={handleUpdateSettings}
          onUpdatePermission={handleUpdatePermission}
          onAddCustomAction={handleAddCustomAction}
          onDeleteCustomAction={handleDeleteCustomAction}
          onAddMember={handleAddMember}
          onUpdateMember={handleUpdateMember}
          onDeleteMember={handleDeleteMember}
          onMarkMemberFinesPaid={handleMarkMemberFinesPaid}
          onDeleteLog={handleDeleteLog}
          onClearTodayLogs={handleClearTodayLogs}
          onResetAllData={handleResetAllData}
          onImportState={handleImportState}
          onOpenBirthdayCake={(cakeKey) => setBirthdayModalCakeKey(cakeKey)}
          onAddFaq={handleAddFaq}
          onUpdateFaq={handleUpdateFaq}
          onDeleteFaq={handleDeleteFaq}
          onUpdateCaregiver={handleUpdateCaregiver}
          onForceClockOutCaregiver={(logId) => void handleCaregiverClockOut(logId)}
          onDeleteCaregiverLog={handleDeleteCaregiverLog}
          internetTimeSynced={internetTimeSynced}
          googleUserEmail={googleUserEmail}
          isGoogleConnected={isGoogleConnected}
          isGoogleSigningIn={isGoogleSigningIn}
          hasZeroLoginWebhook={hasZeroLoginWebhook}
          sharedSheetViewUrl={effectiveSheetViewUrl}
          sheetStatusMessage={sheetStatusMessage}
          onSaveSharedWebhook={handleSaveSharedWebhook}
          onTestSharedWebhook={handleTestSharedWebhook}
          onGoogleSignIn={() => void handleGoogleSignIn()}
          onGoogleSignOut={() => void handleGoogleSignOut()}
          onRequestCreateSheet={handleRequestCreateSheet}
          onRequestSyncKids={handleRequestSyncKidLogs}
          onRequestSyncCaregivers={handleRequestSyncCaregiverLogs}
          onRequestSyncBoth={handleRequestSyncBothToSheet}
        />
      ) : (
        /* Kids Main Screen (Landing shows only 1 centered sitting bear; Tap tummy 1x = announcement + action buttons) */
        <div className="pastel-canvas min-h-full flex flex-col">
            <div
              className={`w-full max-w-6xl mx-auto px-3.5 @tablet:px-6 my-auto transition-all duration-200 ${
                !isBearExpanded
                  ? 'py-8'
                  : 'py-6 @tablet:py-10 space-y-5 @tablet:space-y-7'
              }`}
            >
              {/* Sitting Bear SVG — Tummy toggles announcement + action buttons; Right Paw = Quick Q&A, Right Ear = Change PIN, Left Cheek = Mock Time, Right Eye = Admin */}
              <BearMascotHero
                clock={clock}
                schedule={schedule}
                laundrySchedule={todayLaundry}
                isExpanded={isBearExpanded}
                birthdayCelebrants={birthdayCelebrants}
                birthdayCakes={state.birthdayCakes}
                deviceSwitcherSlot={
                  <DevicePreviewSwitcher mode={deviceMode} onChange={setDeviceMode} compact blink />
                }
                onTummyClick={() => setIsBearExpanded((prev) => !prev)}
                onOpenQuickQa={() => setQuickQaOpen(true)}
                onOpenLaundrySchedule={() => setLaundryModalOpen(true)}
                onOpenBirthdayCake={(cakeKey) => setBirthdayModalCakeKey(cakeKey)}
                onOpenChangePin={() => setChangePinOpen(true)}
                onSecretMockTimeTrigger={() => setMockTimeModalOpen(true)}
                onSecretAdminTrigger={() => setAdminPinOpen(true)}
              />

            {/* Pop-out Action Panel revealed underneath immediately on 1st tummy tap */}
            <AnimatePresence initial={false}>
              {isBearExpanded && (
                <motion.div
                  key="tummy-action-panel"
                  initial={{ opacity: 0, y: -12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  <DynamicActionGrid
                    schedule={schedule}
                    clock={clock}
                    members={state.members}
                    logs={state.logs}
                    permissions={state.permissions}
                    caregivers={state.caregivers}
                    caregiverLogs={state.caregiverLogs}
                    settings={state.settings}
                    schoolJuniorCutoff={state.settings.schoolJuniorCutoff}
                    schoolSeniorCutoff={state.settings.schoolSeniorCutoff}
                    onSelectAction={(action) => setSelectedAction(action)}
                    onConfigureActionPermission={(action) => setPermissionConfigAction(action)}
                    onOpenAddAction={() => setAddCustomActionOpen(true)}
                    onOpenCaregiverModal={() => setCaregiverModalOpen(true)}
                    onClosePanel={() => setIsBearExpanded(false)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Caregiver Clock-In / Clock-Out (8-hour rule), Schedule & Attendance History Modal */}
          <CaregiverShiftModal
            open={caregiverModalOpen}
            caregivers={state.caregivers}
            caregiverLogs={state.caregiverLogs}
            clock={clock}
            settings={state.settings}
            internetTimeOffsetMs={internetTimeOffsetMs}
            internetTimeSynced={internetTimeSynced}
            isGoogleConnected={isGoogleConnected}
            isGoogleSigningIn={isGoogleSigningIn}
            hasZeroLoginWebhook={hasZeroLoginWebhook}
            sharedSheetViewUrl={effectiveSheetViewUrl}
            googleUserEmail={googleUserEmail}
            onClose={() => setCaregiverModalOpen(false)}
            onClockIn={handleCaregiverClockIn}
            onClockOut={handleCaregiverClockOut}
            onUpdateCaregiver={handleUpdateCaregiver}
            onGoogleSignIn={() => void handleGoogleSignIn()}
            onRequestCreateSheet={handleRequestCreateSheet}
            onRequestSyncCaregivers={handleRequestSyncCaregiverLogs}
          />

          {/* Step-by-Step Name Picker + 4-Digit PIN or Camera Verification Modal */}
          <ActionCheckInModal
            action={selectedAction}
            members={state.members}
            logs={state.logs}
            permissions={state.permissions}
            clock={clock}
            isSaturdayFreeDay={schedule.isSaturdayFreeDay}
            schoolJuniorCutoff={state.settings.schoolJuniorCutoff}
            schoolSeniorCutoff={state.settings.schoolSeniorCutoff}
            adminPin={state.settings.adminPin}
            cameraWatermarkText={state.settings.cameraWatermarkText}
            cameraFrameStyle={state.settings.cameraFrameStyle}
            internetTimeOffsetMs={internetTimeOffsetMs}
            internetTimeSynced={internetTimeSynced}
            lineNotifyEnabled={state.settings.lineNotifyEnabled}
            onClose={() => setSelectedAction(null)}
            onConfirmCheckIn={handleConfirmCheckIn}
            onOpenPermissionSettings={(action) => setPermissionConfigAction(action)}
          />

          {/* Quick Action Permission Settings Modal (Admin PIN protected) */}
          <ActionPermissionModal
            action={permissionConfigAction}
            permission={permissionConfigAction ? state.permissions[permissionConfigAction.id] : null}
            members={state.members}
            adminPin={state.settings.adminPin}
            onClose={() => setPermissionConfigAction(null)}
            onUpdatePermission={handleUpdatePermission}
            onDeleteCustomAction={handleDeleteCustomAction}
          />

          {/* Add Custom Action Modal (Admin PIN protected) */}
          <AddCustomActionModal
            open={addCustomActionOpen}
            members={state.members}
            adminPin={state.settings.adminPin}
            onClose={() => setAddCustomActionOpen(false)}
            onCreateAction={handleAddCustomAction}
          />

          {/* Kid Self-Service Change PIN Modal */}
          <ChangePinModal
            open={changePinOpen}
            members={state.members}
            onClose={() => setChangePinOpen(false)}
            onUpdateMemberPin={handleUpdateMemberPin}
          />

          {/* Secret Left-Cheek Mock Time Simulator Modal */}
          <MockTimeModal
            open={mockTimeModalOpen}
            settings={state.settings}
            clock={clock}
            onClose={() => setMockTimeModalOpen(false)}
            onUpdateSettings={handleUpdateSettings}
          />

          {/* Laundry Schedule Modal */}
          <LaundryScheduleModal
            open={laundryModalOpen}
            clock={clock}
            members={state.members}
            todayLaundry={todayLaundry}
            onClose={() => setLaundryModalOpen(false)}
          />

          {/* Quick Q&A Modal triggered by tapping bear's right hind paw */}
          <QuickQaModal
            open={quickQaOpen}
            state={state}
            clock={clock}
            schedule={schedule}
            birthdayCelebrants={birthdayCelebrants}
            onClose={() => setQuickQaOpen(false)}
          />

          {/* Secret Admin PIN Modal (PIN: 9292) */}
          <AdminPinModal
            open={adminPinOpen}
            adminPin={state.settings.adminPin}
            onClose={() => setAdminPinOpen(false)}
            onSuccess={() => {
              setAdminPinOpen(false);
              setIsAdminView(true);
            }}
          />
        </div>
      )}

      {/* Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md bg-[#4A2511] text-white px-4 py-3.5 rounded-2xl shadow-xl flex items-center gap-2.5 text-sm font-medium"
        >
          <CheckCircle2 className="w-5 h-5 text-[#F9A8D4] shrink-0" />
          <span className="leading-snug">{toastMessage}</span>
        </div>
      )}

      {/* Persistent Birthday Cake Follower — Follows across ALL pages including Admin for full 24h */}
      <BirthdayCakeFollower
        celebrants={birthdayCelebrants}
        birthdayCakes={state.birthdayCakes}
        onOpenCakeModal={(cakeKey) => setBirthdayModalCakeKey(cakeKey)}
      />

      {/* Interactive Birthday Cake Decorator Modal */}
      <BirthdayCakeModal
        open={birthdayModalCakeKey !== null}
        celebrants={birthdayCelebrants}
        selectedCakeKey={birthdayModalCakeKey}
        birthdayCakes={state.birthdayCakes}
        adminPin={state.settings.adminPin}
        isAdminMode={isAdminView}
        onClose={() => setBirthdayModalCakeKey(null)}
        onSaveCake={handleSaveBirthdayCake}
      />

      {/* Mandatory Explicit Confirmation Modal for all Google Sheets Create / Write actions */}
      <GoogleSheetConfirmModal
        request={sheetConfirmRequest}
        isBusy={isSheetBusy}
        onCancel={() => {
          if (!isSheetBusy) setSheetConfirmRequest(null);
        }}
      />
    </>
  );

  if (isFramedPreview) {
    return (
      <div className="min-h-dvh bg-gradient-to-b from-[#FDF2F8] via-[#FFFBEB] to-[#FEF9C3] flex flex-col items-center">
        {/* Top Preview Toolbar */}
        <div className="w-full sticky top-0 z-50 h-14 bg-white/95 backdrop-blur-md border-b border-[#FCE7F3] px-4 flex items-center justify-between sm:justify-center gap-4">
          <span className="text-xs font-display font-semibold text-[#7C4D33]">
            จำลองหน้าจอ:{' '}
            <strong className="text-[#DB2777]">
              {deviceMode === 'mobile' ? 'มือถือ (390px)' : 'แท็บเล็ต / iPad (820px)'}
            </strong>
          </span>
          <DevicePreviewSwitcher mode={deviceMode} onChange={setDeviceMode} />
        </div>

        {/* Framed Device Viewport — transform isolates fixed modals inside the simulated device screen */}
        <div className="w-full flex-1 flex items-center justify-center p-3 sm:p-5">
          <div
            className={`relative w-full h-[calc(100dvh-5.5rem)] rounded-[28px] border-4 border-white ring-2 ring-[#F9A8D4]/80 shadow-[0_20px_60px_rgba(74,37,17,0.16)] overflow-hidden [transform:translateZ(0)] bg-[#FEF9C3] transition-[max-width] duration-200 ${
              deviceMode === 'mobile' ? 'max-w-[390px]' : 'max-w-[820px]'
            }`}
          >
            <div className="w-full h-full overflow-y-auto overflow-x-hidden @container">
              {appContent}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="@container w-full min-h-dvh relative">
      {appContent}
    </div>
  );
}
