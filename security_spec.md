# Security Specification — Baan Nong Mee Real-Time Firestore Sync

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every path outside `/households/baan-nong-mee/...`, `/admins/{uid}`, and the explicitly matched LINE Rich Menu v2 collections (`users_v2`, `system_settings`, `morning_checkins_v2`, `supply_requests_v2`, `health_logs_v2`) is strictly denied (`allow read, write: if false`).
2. **Scoped Household Boundary**: Only the dedicated household document ID `baan-nong-mee` is accessible by the shared house kiosk and caregiver phones (explicitly requested zero-login workflow with no Gmail sign-in on caregiver phones/kids' tablets). No cross-tenant household enumeration is permitted (`allow list` on `/households` is denied).
3. **Bounded Payloads & Size Caps**: Household documents store zero base64 blobs; LINE Rich Menu `supply_requests_v2` optional receipts are compressed JPEG thumbnails strictly capped at `<= 140000` chars.
4. **Strict Schema & Size Blueprint**: Every write (`create` and `update`) must pass its dedicated `isValid[Entity]()` validator enforcing `hasAll()`, `hasOnly()`, strict types, regex IDs (`^[a-zA-Z0-9_\\-]+$`), and `.size()` caps on every string and array.
5. **Immutable Fields & Temporal Integrity**: `id`, `caregiverId`, `memberId`, `userId`, `clockInMs`, `unlockClockOutMs`, and `createdAt` cannot be modified after creation. Server timestamps (`request.time`) are required on `createdAt`/`updatedAt`.
6. **Terminal State Locking**: Once a `caregiverLogs/{logId}` document reaches `status == 'completed'`, it cannot be reverted or modified by non-admin clients (only `sheetSynced` may be flipped from `false` to `true`, or overridden by a verified Google Admin).


## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Caregiver Clock-In**: Creating `/households/baan-nong-mee/caregiverLogs/cg-1` with an extra field `{ isSuperAdmin: true }` → rejected by `hasOnly()`.
2. **ID Poisoning**: Creating `/households/baan-nong-mee/checkinLogs/../../admins/evil` or a 200-char ID → rejected by `isValidId(logId)`.
3. **Oversized Base64 Image Injection**: Writing a 500KB string into `note` or `actionLabel` → rejected by `.size() <= 160`.
4. **Cross-Household Access**: Reading or writing `/households/other-house/members/m1` → rejected by `isHouseWorkspace(householdId)`.
5. **Terminal State Tampering**: Updating a `completed` caregiver shift log to change `status` back to `'on_duty'` or alter `workedMinutes` → rejected by terminal state gate.
6. **Immutable Clock-In Timestamp Forgery**: Updating an `on_duty` caregiver shift log to change `clockInMs` or `unlockClockOutMs` to bypass the 8-hour shift rule → rejected by `affectedKeys().hasOnly(...)` + immutability check.
7. **Invalid Shift Code**: Creating a caregiver log with `shiftCode: "Z"` → rejected by enum allowlist `['A', 'B', 'C', 'D']`.
8. **Invalid PIN Format**: Updating a caregiver's `pin` to `"abc"` or `"123456"` → rejected by regex `^[0-9]{4}$`.
9. **Client Timestamp Spoofing**: Creating a `checkinLogs` record with a backdated `createdAt` timestamp instead of `request.time` → rejected by `incoming().createdAt == request.time`.
10. **Unbounded Array Injection**: Writing 100 entries into `permissions/{actionId}.allowedMemberIds` → rejected by `.size() <= 60`.
11. **Admin Privilege Escalation**: Attempting to create `/admins/{uid}` from a non-admin client → rejected (`allow write: if false`).
12. **Email Spoofing**: Attempting admin access with an unverified email token (`email_verified == false`) → rejected by `request.auth.token.email_verified == true`.
