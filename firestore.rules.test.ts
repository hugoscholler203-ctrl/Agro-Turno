/**
 * Reference security rule assertions for AgroTurno's Dirty Dozen payloads.
 * Run against the Firestore Rules Emulator when @firebase/rules-unit-testing is installed.
 */
export const dirtyDozenCases = [
  { id: 1, name: 'Shadow field injection on farmer create', expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Identity spoofing on appointment create', expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email spoof as admin', expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Orphan appointment with nonexistent farmerId', expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Cross-tenant farmer reference in appointment', expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Ghost field update on settings', expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'ID poisoning (>128 chars or invalid chars)', expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Value poisoning on notes (>500 chars)', expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Terminal state reopening on canceled appointment', expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'Non-atomic waitlist promotion without appointment', expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'Timestamp forgery on create', expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Blanket list query scraping without ownerId filter', expect: 'PERMISSION_DENIED' },
] as const;
