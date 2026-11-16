# AI StudyMate — Task 1K: Schema and Security Hardening

**Baseline Commit:** `a47cb6a` (`feat: consolidate document storage and deletion lifecycle`)
**Scope:** Student Password Projection Hardening, Atomic Quiz Statistics, Canonical `MindMap`/`Flashcard` Ownership, Legacy Language Enum Removal, and Safe Idempotent Schema Migration

---

## 1. Executive Summary

Task 1K resolves the remaining schema and application-security findings identified in the Task 1I Database Architecture Audit:

1. **Part 1 — Student Password Protection (`select: false`):**
   - Configured `password: { type: String, required: true, select: false }` on `Student` (`server/src/models/Student.ts`) along with `toJSON` and `toObject` transforms that unconditionally strip `password`.
   - Updated `AuthController.login` (`server/src/controllers/auth.controller.ts`) to explicitly select `.select('+password')` during credential verification.
   - All default `Student` queries — including `authenticateStudent` (`req.student`) and profile/dashboard controllers — no longer load bcrypt password hashes into application memory.

2. **Part 2 — Concurrency-Safe Atomic Quiz Statistics & Duplicate Submission Protection:**
   - Added a `submissionKey` field (`id:<submissionId>` or a deterministic SHA-256 fingerprint of `{ answers, timeSpentSeconds }`) with a unique partial index (`{ studentId: 1, quizId: 1, submissionKey: 1 }`) on `QuizAttempt` (`server/src/models/Quiz.ts`) and atomic upsert via `QuizAttempt.findOneAndUpdate(..., { upsert: true, includeResultMetadata: true })` so submitting the same logical attempt twice never creates a duplicate `QuizAttempt` record or double-increments `totalAttemptsCount`.
   - Replaced the non-atomic read-modify-save pattern (`quiz.totalAttemptsCount += 1; ... await quiz.save();`) in `AIController.submitQuizAttempt` (`server/src/controllers/ai.controller.ts`) with a single atomic MongoDB update scoped by student ownership, executed only when a new completed attempt is inserted (`isNewAttempt && attempt.status === 'completed'`):
     ```ts
     await Quiz.findOneAndUpdate(
       { _id: quiz._id, studentId: student._id },
       {
         $inc: { totalAttemptsCount: 1 },
         $max: { highestScore: scorePercentage },
       },
       { new: true }
     );
     ```
   - Added validation guards rejecting duplicate `questionIndex` entries or out-of-bounds `questionIndex` values before creating a `QuizAttempt` or updating quiz counters.
   - Scoped cascading attempt deletion in `AIController.deleteQuiz` (`QuizAttempt.deleteMany({ quizId: quiz._id, studentId: student._id })`) by `studentId` for defense-in-depth.

3. **Part 3 — Canonical `MindMap` and `Flashcard` Ownership (`studentId`):**
   - Standardized the physical BSON ownership field on `MindMap` and `Flashcard` (`server/src/models/NoteAndSummary.ts`) from `userId` to `studentId` (`alias: 'userId'`), matching `Document`, `Note`, `Summary`, `Quiz`, `QuizAttempt`, and `AIJob`.
   - Added compound indexes (`{ studentId: 1, createdAt: -1 }` and `{ studentId: 1, nextReviewDate: 1 }`) for tenant-isolated queries.
   - Added `SchemaMigrationService.migrateLegacyOwnershipFields()` (`server/src/services/schemaMigration.service.ts`) with `dryRun` support to idempotently migrate any prototype BSON documents that stored `userId` without `studentId`.

4. **Part 4 — Removal of Legacy Kannada Schema Enums (`'English'` / `'en'` Only):**
   - Removed `'Kannada'` and `'kn'` from Mongoose schema enums across `Student.preferredLanguage`, `Note.language`, `Summary.language`, `MindMap.language`, and `Flashcard.language`.
   - Updated Zod validators (`registerSchema`, `onboardingSchema` in `server/src/validators/auth.validator.ts`, and `updateProfileSchema` in `server/src/validators/student.validator.ts`) to enforce `z.enum(['English'])` with default `'English'`.
   - Added `SchemaMigrationService.migrateLegacyLanguageFields()` (`server/src/services/schemaMigration.service.ts`) to safely and idempotently normalize legacy language metadata (`'Kannada' -> 'English'` on `Student`; `'kn' -> 'en'` on `Note`, `Summary`, `MindMap`, and `Flashcard`) only when the resource text is English, skipping any record containing Kannada Unicode script (`/[\u0C80-\u0CFF]/`) so actual generated content is never mislabeled or modified.

---

## 2. Modified and Added Files

| File | Change Summary |
|---|---|
| `server/src/models/Student.ts` | Added `select: false` on `password`, restricted `preferredLanguage` enum to `['English']`, and added `toJSON` / `toObject` transforms stripping `password`. |
| `server/src/controllers/auth.controller.ts` | Updated `AuthController.login` to query `Student.findOne({ email }).select('+password')`. |
| `server/src/models/Quiz.ts` | Added `submissionKey` and unique partial index `{ studentId: 1, quizId: 1, submissionKey: 1 }` on `QuizAttempt` for idempotent duplicate-submission protection. |
| `server/src/validators/ai.validator.ts` | Added optional `submissionId` to `submitQuizAttemptSchema`. |
| `server/src/controllers/ai.controller.ts` | Added atomic `QuizAttempt` upsert deduplication, replaced `quiz.save()` in `submitQuizAttempt` with atomic `$inc` + `$max` via `Quiz.findOneAndUpdate`, added duplicate/out-of-bounds `questionIndex` guards, and scoped `QuizAttempt.deleteMany` by `studentId`. |
| `server/src/models/NoteAndSummary.ts` | Standardized `MindMap` and `Flashcard` ownership to physical `studentId` (`alias: 'userId'`), added compound indexes, and restricted `language` enum across `Note`, `Summary`, `MindMap`, and `Flashcard` to `['en']`. |
| `server/src/validators/auth.validator.ts` | Restricted `preferredLanguage` in `registerSchema` and `onboardingSchema` to `z.enum(['English']).default('English')`. |
| `server/src/validators/student.validator.ts` | Restricted `preferredLanguage` in `updateProfileSchema` to `z.enum(['English']).optional()`. |
| `server/src/services/schemaMigration.service.ts` | Added idempotent `migrateLegacyOwnershipFields`, `migrateLegacyLanguageFields`, and `runAllSchemaMigrations` helpers with `dryRun` support. |
| `server/src/tests/schema-security.test.ts` | Added 10 end-to-end regression scenarios covering password projection, login, atomic parallel quiz submissions, `MindMap`/`Flashcard` ownership, English-only validation, and idempotent legacy migrations. |
| `server/src/tests/auth.test.ts`, `student.test.ts`, `document.test.ts` | Updated valid test fixture payloads to use `preferredLanguage: 'English'`. |
| `server/package.json` | Added `"test:schema": "tsx src/tests/schema-security.test.ts"`. |

---

## 3. Verification and Regression Results

All **12 backend test suites (165/165 scenarios)** and both production builds (`server` and `client`) pass with zero errors:

| Test Suite | Command | Scenarios Passed |
|---|---|---|
| Phase 3 Auth & Onboarding | `npm run test:auth` | 11 / 11 |
| Phase 4 Student Dashboard & Profile | `npm run test:student` | 10 / 10 |
| Phase 5 Document Upload & PDF Extraction | `npm run test:document` | 14 / 14 |
| Phase 6 AI Notes & Summarizer | `npm run test:ai` | 15 / 15 |
| Phase 7 AI Quiz Generator | `npm run test:quiz` | 16 / 16 |
| Task 1B/1H Security Hardening | `npm run test:security` | 25 / 25 |
| Task 1C Rate Limiting & Abuse Protection | `npm run test:ratelimit` | 9 / 9 |
| Task 1D/1H Background Job Reliability | `npm run test:reliability` | 18 / 18 |
| Task 1E AI Output Validation & Grounding | `npm run test:quality` | 14 / 14 |
| Task 1F Real-World AI Quality Benchmark | `npm run test:benchmark` | 7 / 7 |
| Task 1J Data Integrity & Deletion Lifecycle | `npm run test:integrity` | 16 / 16 |
| **Task 1K Schema & Security Hardening** | `npm run test:schema` | **10 / 10** |
| **Total** | **All 12 Suites** | **165 / 165 (100%)** |
