# Security Specification — Iron Cape

## 1. Data Invariants
- Public `profiles/{userId}` documents contain zero PII (no email, phone, or address). `email` is strictly isolated in `profiles/{userId}/private/account` readable only by the owner.
- Every `decks/{deckId}`, `quests/{questId}`, and `matches/{matchId}` document is owned by `ownerId`/`playerId == request.auth.uid`, enforced on `get`, `list`, `create`, `update`, and `delete`.
- Guild memberships live in `/guilds/{guildId}/members/{memberId}` (no unbounded member arrays). Subcollection writes verify parent guild existence via `exists()`.
- Every timestamp field (`createdAt`, `updatedAt`, `joinedAt`) must equal `request.time`.
- Every document ID passed to single-document rules validates via `isValidId(id)`.
- Every `create` enforces exact required and allowed keys via `hasAll` and `hasOnly`. Every `update` wraps `isValid[Entity](incoming())` and uses `affectedKeys().hasOnly(...)` action branches.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Shadow field `isAdmin: true` injected on `profiles/{uid}` create.
2. Reading another user's `profiles/{otherUid}/private/account` document containing email.
3. Forged `ownerId` on `decks/{id}` create pointing to another user's UID.
4. Oversized 1500-char string in `decks/{id}` `name` field.
5. Client-forged `createdAt` timestamp on `matches/{id}` create (`!= request.time`).
6. Cross-user `list` query on `quests` without `ownerId == request.auth.uid`.
7. Updating immutable `ownerId` or `createdAt` on an existing `decks/{id}`.
8. Modifying `mmr` with a string value `"9999"` instead of a bounded number on `profiles/{uid}`.
9. Non-member creating a `guilds/{guildId}/logs/{logId}` entry.
10. Injecting a 25-element `cardIds` list into `decks/{id}` (cap is 20).
11. Modifying a claimed `quests/{id}` back to `claimed: false`.
12. Deleting a `guilds/{guildId}` document as a regular member (not `leaderId`).

## 3. Red Team Audit Summary
- Default-deny catch-all sits at the top of `match /databases/{database}/documents`.
- All `allow update` blocks begin with `isSignedIn() && isValid[Entity](incoming())`.
- All `allow list` rules explicitly gate on `resource.data` (or public ladder/guild directory without PII).
- `isValidId()` guards every single-doc operation, omitted on `list`.
- Zero blanket `allow read: if isSignedIn()` on private/PII collections.
