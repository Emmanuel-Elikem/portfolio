# Firestore Security Specification

## Data Invariants
1. Only the single canonical document `/site/live` is publicly readable (`get`); collection listing (`list`) on `/site` is denied.
2. Only a verified admin (`leunammeyetten@gmail.com` with `email_verified == true`, or a UID present in `/admins/{uid}`) may create or update `/site/live` or create/delete `/media/{mediaId}`.
3. Every write to `/site/live` must match the exact `SiteConfig` schema (`hasAll` + `hasOnly`), enforce string/list size limits, bind `updatedBy == request.auth.uid`, enforce `updatedAt == request.time`, and keep `createdAt` immutable after creation.
4. Every create on `/media/{mediaId}` must be an immutable `image/webp` payload (`mimeType == 'image/webp'`, `dataUrl` matching `^data:image/webp;base64,[A-Za-z0-9+/=]+$` and `<= 600000` chars), bound to `createdBy == request.auth.uid` and `createdAt == request.time`. Updates and collection listing on `/media` are denied.
5. No client may write to `/admins/{adminId}`, delete `/site/live`, or access any undeclared path.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated write to `/site/live`**: Anonymous client calls `setDoc('/site/live', validSite)` -> DENIED.
2. **Non-admin authenticated write**: Signed-in user `attacker@example.com` (`email_verified: true`) writes `/site/live` or `/media/m1` -> DENIED.
3. **Unverified admin email spoof**: Token claims `email: 'leunammeyetten@gmail.com'` with `email_verified: false` -> DENIED.
4. **Shadow/ghost field injection**: Admin sends valid payload plus `{ isSuperAdmin: true }` to `/site/live` or `/media/m1` -> DENIED by `hasOnly()`.
5. **Wrong document ID / path poisoning**: Admin attempts to create `/site/other-doc` or a 200-char ID -> DENIED (`siteId == 'live'` and `isValidId`).
6. **Forged `updatedBy`/`createdBy` UID**: Admin sends another UID instead of `request.auth.uid` -> DENIED.
7. **Forged timestamp**: Admin sends client timestamp instead of `request.time` -> DENIED.
8. **Mutating immutable `createdAt` or updating `/media/{id}`**: Admin modifies `createdAt` on `/site/live` or calls `updateDoc` on `/media/m1` -> DENIED.
9. **Oversized array or media payload**: Admin sends `work` list with 51 items or `dataUrl` > 600000 chars -> DENIED.
10. **Non-WebP / XSS media upload**: Admin tries to store `image/svg+xml` or `text/html` in `/media/m1` -> DENIED (`mimeType == 'image/webp'` and regex check).
11. **Collection scraping via `list`**: Client calls `getDocs(collection(db, 'site'))` or `getDocs(collection(db, 'media'))` -> DENIED (`allow list: if false`).
12. **Privilege escalation into `/admins`**: Signed-in user attempts to create `/admins/{theirUid}` -> DENIED (`allow create, update, delete: if false`).
