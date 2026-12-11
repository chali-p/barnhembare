import { createInitialAppState, createDefaultPermissions, INITIAL_MEMBERS } from '../data/initialData';
import { ActionPermission, AppStateData, CustomAction } from '../types/routine';
import { buildDefaultBearEyeQuickLinks, sanitizeBearEyeQuickLinks } from '../utils/quickLinks';
import { sanitizeActionScheduleDays } from '../utils/scheduleEngine';

const STORAGE_KEY = 'baan_nong_mee_routine_state_v1';

/**
 * Storage Repository Interface
 * Designed with an async-friendly contract so LocalStorageRepository can be
 * swapped for a SupabaseRepository (tables: members, checkin_logs, action_permissions, app_settings)
 * without changing any UI components.
 */
export interface RoutineRepository {
  loadState(): AppStateData;
  saveState(state: AppStateData): void;
  resetState(): AppStateData;
}

class LocalStorageRoutineRepository implements RoutineRepository {
  loadState(): AppStateData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createInitialAppState();
        this.saveState(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw) as Partial<AppStateData>;
      const fallback = createInitialAppState();
      const defaultPermissions = createDefaultPermissions();

      // Merge built-in defaults with any saved permissions (including custom actions)
      const rawPermissions: Record<string, ActionPermission> = {
        ...defaultPermissions,
        ...(parsed.permissions ?? {}),
      };
      const mergedPermissions: Record<string, ActionPermission> = {};
      Object.entries(rawPermissions).forEach(([id, perm]) => {
        if (!perm || typeof perm !== 'object') return;
        const cleanDays = sanitizeActionScheduleDays(perm.customScheduleDays);
        mergedPermissions[id] = {
          ...perm,
          customScheduleDays: cleanDays,
        };
      });

      const isLegacyPreAuto = parsed.settings && !('customHolidays' in parsed.settings);

      const loadedSettings = {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
        dayMode: isLegacyPreAuto && parsed.settings?.dayMode === 'normal'
          ? 'auto'
          : (parsed.settings?.dayMode ?? 'auto'),
        schoolJuniorCutoff: parsed.settings?.schoolJuniorCutoff || fallback.settings.schoolJuniorCutoff,
        schoolSeniorCutoff: parsed.settings?.schoolSeniorCutoff || fallback.settings.schoolSeniorCutoff,
        customHolidays: Array.isArray(parsed.settings?.customHolidays)
          ? parsed.settings.customHolidays
          : [],
        autoHolidayHasCaretaker:
          typeof parsed.settings?.autoHolidayHasCaretaker === 'boolean'
            ? parsed.settings.autoHolidayHasCaretaker
            : true,
        mockTime: {
          ...fallback.settings.mockTime,
          ...(parsed.settings?.mockTime ?? {}),
        },
        cameraWatermarkText:
          typeof parsed.settings?.cameraWatermarkText === 'string' &&
          parsed.settings.cameraWatermarkText.trim().length > 0
            ? parsed.settings.cameraWatermarkText.trim()
            : 'barnhem',
        cameraFrameStyle: parsed.settings?.cameraFrameStyle ?? 'bear_pink',
        festivalThemeOverride: parsed.settings?.festivalThemeOverride ?? 'auto',
        lineNotifyEnabled:
          typeof parsed.settings?.lineNotifyEnabled === 'boolean'
            ? parsed.settings.lineNotifyEnabled
            : true,
        lineNotifyOnPinCheckIn:
          typeof parsed.settings?.lineNotifyOnPinCheckIn === 'boolean'
            ? parsed.settings.lineNotifyOnPinCheckIn
            : false,
        lineCustomTargetId:
          typeof parsed.settings?.lineCustomTargetId === 'string'
            ? parsed.settings.lineCustomTargetId
            : '',
        caregiverWeekendSchoolDay: false,
        caregiverAttendanceEnabled:
          typeof parsed.settings?.caregiverAttendanceEnabled === 'boolean'
            ? parsed.settings.caregiverAttendanceEnabled
            : true,
        caregiverRequirePin:
          typeof parsed.settings?.caregiverRequirePin === 'boolean'
            ? parsed.settings.caregiverRequirePin
            : true,
        caregiverRequireCamera:
          typeof parsed.settings?.caregiverRequireCamera === 'boolean'
            ? parsed.settings.caregiverRequireCamera
            : false,
        caregiverLineNotifyEnabled:
          typeof parsed.settings?.caregiverLineNotifyEnabled === 'boolean'
            ? parsed.settings.caregiverLineNotifyEnabled
            : true,
        caregiverBlockedLeaveDates: Array.isArray(parsed.settings?.caregiverBlockedLeaveDates)
          ? parsed.settings.caregiverBlockedLeaveDates
              .map(String)
              .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
              .sort()
          : [],
        caregiverBlockedLeaveNote:
          typeof parsed.settings?.caregiverBlockedLeaveNote === 'string'
            ? parsed.settings.caregiverBlockedLeaveNote
            : '',
        googleSheetId:
          typeof parsed.settings?.googleSheetId === 'string'
            ? parsed.settings.googleSheetId
            : '',
        googleSheetTitle:
          typeof parsed.settings?.googleSheetTitle === 'string'
            ? parsed.settings.googleSheetTitle
            : '',
        googleSheetUrl:
          typeof parsed.settings?.googleSheetUrl === 'string'
            ? parsed.settings.googleSheetUrl
            : '',
        googleSheetWebhookUrl:
          typeof parsed.settings?.googleSheetWebhookUrl === 'string'
            ? parsed.settings.googleSheetWebhookUrl
            : '',
        bearEyeQuickLinks: (() => {
          const sanitized = sanitizeBearEyeQuickLinks(
            parsed.settings?.bearEyeQuickLinks as Record<string, unknown> | undefined
          );
          return Object.keys(sanitized).length > 0
            ? sanitized
            : buildDefaultBearEyeQuickLinks();
        })(),
      };

      const rawMembers =
        Array.isArray(parsed.members) && parsed.members.length > 0 ? parsed.members : fallback.members;

      const genderSyncKey = 'baan_nong_mee_gender_sync_v2';
      const needsGenderSync = !window.localStorage.getItem(genderSyncKey);

      // Backfill birthDate and one-time verified gender sync for existing 15 members
      const hydratedMembers = rawMembers.map((m) => {
        const match = INITIAL_MEMBERS.find(
          (init) => init.id === m.id || init.nickname === m.nickname
        );
        if (!match) return m;
        return {
          ...m,
          birthDate: m.birthDate || match.birthDate,
          gender: needsGenderSync ? match.gender : m.gender,
        };
      });

      if (needsGenderSync) {
        try {
          window.localStorage.setItem(genderSyncKey, '1');
        } catch {
          // Ignore storage errors
        }
      }

      // One-time migration for caregiver PINs (1001..1004 -> 1111..4444) and mandatory PIN on clock-in
      const cgPinSyncKey = 'baan_nong_mee_cg_pin_sync_v1';
      const needsCgPinSync = !window.localStorage.getItem(cgPinSyncKey);
      const rawCaregivers =
        Array.isArray(parsed.caregivers) && parsed.caregivers.length > 0
          ? parsed.caregivers
          : fallback.caregivers;

      const hydratedCaregivers = rawCaregivers.map((cg) => {
        const initMatch = fallback.caregivers.find((ic) => ic.id === cg.id);
        if (!initMatch) return cg;
        const isLegacyDefaultPin = ['1001', '1002', '1003', '1004'].includes(cg.pin);
        return {
          ...cg,
          pin: needsCgPinSync && isLegacyDefaultPin ? initMatch.pin : cg.pin,
        };
      });

      if (needsCgPinSync) {
        loadedSettings.caregiverRequirePin = true;
        try {
          window.localStorage.setItem(cgPinSyncKey, '1');
        } catch {
          // Ignore storage errors
        }
      }

      return {
        members: hydratedMembers,
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        permissions: mergedPermissions,
        customActions: Array.isArray(parsed.customActions)
          ? (parsed.customActions as CustomAction[]).map((ca) => ({
              ...ca,
              scheduleDays: sanitizeActionScheduleDays(ca.scheduleDays),
            }))
          : [],
        birthdayCakes:
          parsed.birthdayCakes && typeof parsed.birthdayCakes === 'object'
            ? parsed.birthdayCakes
            : {},
        faqItems: Array.isArray(parsed.faqItems) ? parsed.faqItems : fallback.faqItems,
        caregivers: hydratedCaregivers,
        caregiverLogs: Array.isArray(parsed.caregiverLogs) ? parsed.caregiverLogs : [],
        caregiverLeaves: Array.isArray(parsed.caregiverLeaves) ? parsed.caregiverLeaves : [],
        kidExtraRecords: Array.isArray(parsed.kidExtraRecords) ? parsed.kidExtraRecords : [],
        offHoursLogs: Array.isArray(parsed.offHoursLogs) ? parsed.offHoursLogs : [],
        offHoursOtps: Array.isArray(parsed.offHoursOtps) ? parsed.offHoursOtps : [],
        offHoursSummaries: Array.isArray(parsed.offHoursSummaries) ? parsed.offHoursSummaries : [],
        drivingOtLogs: Array.isArray(parsed.drivingOtLogs) ? parsed.drivingOtLogs : [],
        drivingOtRedemptions: Array.isArray(parsed.drivingOtRedemptions)
          ? parsed.drivingOtRedemptions
          : [],
        settings: loadedSettings,
      };
    } catch {
      const fresh = createInitialAppState();
      this.saveState(fresh);
      return fresh;
    }
  }

  saveState(state: AppStateData): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }

  resetState(): AppStateData {
    const fresh = createInitialAppState();
    this.saveState(fresh);
    return fresh;
  }
}

export const routineRepository: RoutineRepository = new LocalStorageRoutineRepository();
