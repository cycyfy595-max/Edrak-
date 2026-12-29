# EDRAK | إدراك — Firestore Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every student record (`courses`, `lectures`, `quizzes`, `studyTasks`, `libraryItems`, `atharSessions`, `savedTools`, `memory`) lives strictly under `/users/{userId}/...` where `ownerId == userId == request.auth.uid`.
2. **PII Isolation**: User profiles (`/users/{userId}`) contain emails and personal details and are readable only by the profile owner or a verified admin.
3. **Immutable Identity & RBAC**: On profile creation, `role` is restricted to `'student'` unless created by a verified admin. Non-admins cannot mutate `role`, `uid`, `email`, or `createdAt`.
4. **Verified Admin Gate**: Admin privileges require either `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or `request.auth.token.email_verified == true && request.auth.token.email == 'cycyfy595@gmail.com'`.
5. **Terminal Quiz State**: Once a quiz record reaches `status == 'completed'`, non-admins cannot alter answers or scores.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.
7. **Dynamic Faculties Protection**: Any authenticated user can read `/faculties`, while only verified admins can create, update, or delete faculties, departments, or default courses.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. Cross-user profile read (`GET /users/otherUid` as student A).
2. Self-elevation on signup (`CREATE /users/uidA` with `role: "admin"`).
3. Role escalation on update (`UPDATE /users/uidA` with `{ role: "admin" }`).
4. Shadow field injection (`CREATE /users/uidA/courses/c1` with `isVerified: true`).
5. Spoofed author in community post (`CREATE /communityPosts/p1` with `authorId: "otherUid"`).
6. Unverified admin email spoof (`email: "cycyfy595@gmail.com", email_verified: false`).
7. ID poisoning (`CREATE /users/uidA/courses/<1500 char string>`).
8. Completed quiz score tampering (`UPDATE /users/uidA/quizzes/q1` where existing `status == 'completed'` with `{ score: 100 }`).
9. Non-admin faculty mutation (`CREATE /faculties/fake` as student).
10. Fake client timestamp (`CREATE /users/uidA/studyTasks/t1` with `createdAt: 2020-01-01`).
11. Student reading moderation reports (`LIST /reports` as student).
12. Value poisoning on likes (`UPDATE /communityPosts/p1` with `{ likesCount: 99999 }`).
