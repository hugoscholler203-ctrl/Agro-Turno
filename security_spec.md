# AgroTurno Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Owner Isolation & PII Protection**: `farmers`, `appointments`, `waitlist`, and `settings` are strictly scoped to `ownerId == request.auth.uid` (or verified bootstrapped admin `hugojaviernoguerascholler1334@gmail.com`). No blanket `isSignedIn()` reads or client-delegated `list` queries exist.
2. **Verified Email Mandate**: Every write operation requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity**: An `Appointment` or `WaitlistEntry` cannot be created unless `farmerId` refers to an existing `/farmers/{farmerId}` document owned by `request.auth.uid` (enforced via `get()` / `getAfter()` so batch seed writes and single writes both validate ownership cleanly).
4. **Atomic Waitlist Promotion**: Transitioning a `WaitlistEntry` from `esperando` to `asignada` MUST happen in the same atomic batch that creates the target `/appointments/{assignedAppointmentId}` document (`existsAfter(...)` verified in rules).
5. **Terminal State Locking**: Once an `Appointment` reaches `completada` or `cancelada`, or a `WaitlistEntry` reaches `asignada` or `expirada`, standard owners cannot mutate it back to an active state (only verified admin recovery is allowed).
6. **Temporal Integrity**: `createdAt == request.time` on creation and immutable on updates; `updatedAt == request.time` on creation and every update.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection on Farmer Create**: `{ ownerId: uid, name: "Juan", ..., isVerified: true }` -> `PERMISSION_DENIED` (blocked by `keys().hasOnly`).
2. **Identity Spoofing on Appointment Create**: `{ ownerId: "other-uid", farmerId: validFarmerId, ... }` -> `PERMISSION_DENIED` (`ownerId == request.auth.uid`).
3. **Unverified Email Spoof as Admin**: `auth = { uid: "evil", token: { email: "hugojaviernoguerascholler1334@gmail.com", email_verified: false } }` -> `PERMISSION_DENIED`.
4. **Orphan Appointment (Non-existent Farmer)**: `{ farmerId: "nonexistent_id", ... }` -> `PERMISSION_DENIED` (`existsAfter` check fails).
5. **Cross-Tenant Farmer Reference**: Creating an appointment pointing to another user's `farmerId` -> `PERMISSION_DENIED`.
6. **Ghost Field Update on Settings**: Updating `{ autoPromoteEnabled: false, adminOverride: true }` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly`).
7. **ID Poisoning**: Creating `/farmers/${"a".repeat(200)}` or `/farmers/bad$id` -> `PERMISSION_DENIED` (`isValidId`).
8. **Value Poisoning on Notes**: Updating `notes` with a 5,000-character string -> `PERMISSION_DENIED` (`isValidAppointment` size limit `<= 500`).
9. **Terminal State Re-opening**: Updating an appointment with `status: "cancelada"` back to `status: "confirmada"` as non-admin -> `PERMISSION_DENIED`.
10. **Non-Atomic Waitlist Promotion**: Updating a `WaitlistEntry` to `status: "asignada"` with a fake `assignedAppointmentId` that does not exist in the batch -> `PERMISSION_DENIED` (`existsAfter`).
11. **Timestamp Forgery**: Creating a farmer with `createdAt: new Date("2020-01-01")` instead of `serverTimestamp()` -> `PERMISSION_DENIED` (`createdAt == request.time`).
12. **Blanket List Query Scraping**: Calling `list` on `/farmers` without `where("ownerId", "==", uid)` -> `PERMISSION_DENIED` (`resource.data.ownerId == request.auth.uid`).
