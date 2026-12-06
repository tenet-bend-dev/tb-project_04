# SysDoc Hub — Security Rules Specification

## Data Invariants
1. **Tools (`/tools/{toolId}`)**: Only verified admins (`isAdmin()`) may create, update, or delete tool records. Public users may only `get` or `list` documents where `resource.data.published == true`. `authorId` and `createdAt` are immutable after creation.
2. **User Profiles (`/users/{userId}`)**: Strictly private PII isolation. Only the owning user (`request.auth.uid == userId`) or an admin can `get` a profile. Blanket `list` is forbidden for non-admins. No role/admin fields are accepted in user documents.
3. **Inquiries (`/inquiries/{inquiryId}`)**: Only signed-in users with `authorId == request.auth.uid` may create inquiries (initial `status` MUST be `'open'`). Only the submitter or an admin may read/list/delete an inquiry. Only admins may transition `status` (`open` -> `reviewed` -> `resolved`).
4. **Admins (`/admins/{userId}`)**: Read-only self-check (`isOwner(userId) || isAdmin()`). All client writes are unconditionally denied (`if false`).
5. **Bootstrapped Admin**: `thedarkknight4564@gmail.com` is recognized as admin ONLY when `request.auth.token.email_verified == true`.

## The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated `create` to `/tools/evil-tool` -> `PERMISSION_DENIED`.
2. Non-admin authenticated `create` to `/tools/evil-tool` -> `PERMISSION_DENIED`.
3. Spoofed admin email (`thedarkknight4564@gmail.com`) with `email_verified: false` -> `PERMISSION_DENIED`.
4. Shadow field injection (`isVerified: true` / `role: 'admin'`) on `/users/{uid}` -> `PERMISSION_DENIED`.
5. Non-owner reading `/users/{otherUid}` (PII leak test) -> `PERMISSION_DENIED`.
6. Non-admin listing `/inquiries` without `where('authorId', '==', uid)` -> `PERMISSION_DENIED`.
7. Creating `/inquiries/{id}` with pre-set `status: 'resolved'` -> `PERMISSION_DENIED`.
8. Creating `/inquiries/{id}` with spoofed `authorId: 'other-uid'` -> `PERMISSION_DENIED`.
9. Non-admin updating `/inquiries/{id}` status field -> `PERMISSION_DENIED`.
10. Modifying immutable `createdAt` or `authorId` on `/tools/{toolId}` update -> `PERMISSION_DENIED`.
11. Resource poisoning: 1KB+ document ID or `message` > 600 chars -> `PERMISSION_DENIED`.
12. Client `create` on `/admins/{uid}` self-escalation -> `PERMISSION_DENIED`.
