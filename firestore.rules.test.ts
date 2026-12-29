/**
 * Phase 0 Security Specification Test Suite (Dirty Dozen Verification)
 * Run against the Firebase Emulator with @firebase/rules-unit-testing when testing locally.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: "Unauthenticated write to /site/live", path: "/site/live", op: "create", auth: null, expect: "PERMISSION_DENIED" },
  { id: 2, name: "Non-admin authenticated write to /media", path: "/media/m1", op: "create", auth: { uid: "u2", email: "attacker@example.com", email_verified: true }, expect: "PERMISSION_DENIED" },
  { id: 3, name: "Unverified admin email spoof", path: "/site/live", op: "update", auth: { uid: "u3", email: "leunammeyetten@gmail.com", email_verified: false }, expect: "PERMISSION_DENIED" },
  { id: 4, name: "Shadow/ghost field injection", path: "/site/live", op: "update", payloadExtra: { ghostField: true }, expect: "PERMISSION_DENIED" },
  { id: 5, name: "Arbitrary site document ID", path: "/site/rogue", op: "create", expect: "PERMISSION_DENIED" },
  { id: 6, name: "Forged createdBy UID on /media", path: "/media/m1", op: "create", payloadOverride: { createdBy: "someone-else" }, expect: "PERMISSION_DENIED" },
  { id: 7, name: "Forged updatedAt timestamp", path: "/site/live", op: "update", payloadOverride: { updatedAt: "2020-01-01T00:00:00Z" }, expect: "PERMISSION_DENIED" },
  { id: 8, name: "Mutating immutable /media doc", path: "/media/m1", op: "update", expect: "PERMISSION_DENIED" },
  { id: 9, name: "Oversized work array (>50)", path: "/site/live", op: "update", payloadOverride: { work: Array(51).fill({}) }, expect: "PERMISSION_DENIED" },
  { id: 10, name: "Non-WebP SVG upload to /media", path: "/media/m1", op: "create", payloadOverride: { mimeType: "image/svg+xml", dataUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" }, expect: "PERMISSION_DENIED" },
  { id: 11, name: "Collection list scraping on /media", path: "/media", op: "list", auth: null, expect: "PERMISSION_DENIED" },
  { id: 12, name: "Self-escalation write to /admins", path: "/admins/u2", op: "create", auth: { uid: "u2", email: "attacker@example.com", email_verified: true }, expect: "PERMISSION_DENIED" },
];
