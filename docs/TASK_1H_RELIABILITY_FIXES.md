# AI StudyMate — Task 1H: Critical Backend Reliability Fixes

## 1. Overview

Task 1H resolves six critical backend reliability, concurrency, lifecycle, and security issues identified during the Task 1G Production Architecture and Storage Audit and verified directly against the AI StudyMate codebase and MongoDB runtime.

All changes preserve existing Phase 1–7 and Task 1A–1F functionality without replacing the MERN architecture or introducing external dependencies.

---

## 2. Verified Problems & Root Causes

| Part | Verified Problem | Root Cause |
| :--- | :--- | :--- |
| **Part 1: Dashboard MongoDB Queries** | `GET /api/student/dashboard` returned `0` for `notesGenerated`, `summariesCreated`, `totalQuizzesAttempted`, `averageScorePercentage`, and `todayProgress.minutesSpent`, and omitted generated notes and quiz attempts from `recentActivities`. | In `NoteAndSummary.ts` (`Note`, `Summary`) and `Quiz.ts` (`Quiz`, `QuizAttempt`), the stored MongoDB schema field is `studentId` with `alias: 'userId'`. In Mongoose 8 (`^8.9.5`), schema aliases are virtual getters/setters on hydrated documents and do **not** translate raw query filter objects in `Model.countDocuments({ userId })` or `Model.find({ userId })`. Queries filtering by `{ userId: studentId }` searched for a non-existent BSON field `"userId"`. |
| **Part 2: Worker Execution Control** | The web server unconditionally started `AIJobProcessorService.startBackgroundQueue(10000)` in `server.ts`, while `submitJob()` unconditionally triggered `setImmediate(() => this.processJob(...))` and `failOrRetryJobWithOwnership()` scheduled `setTimeout` retries, even when a dedicated standalone worker (`aiWorker.ts`) was intended to handle jobs. | No `ENABLE_INLINE_WORKER` configuration toggle existed, and `startBackgroundQueue` lacked an overlap guard (`isQueuePolling`) to prevent concurrent interval ticks within the same process. |
| **Part 3: Job Lease & Timeout Reconciliation** | While `AI_JOB_STALE_TIMEOUT_MS` was set to `180000` ms (3 minutes), there was no periodic lease heartbeat during active job execution and no bounded timeout on upstream Gemini requests (`executeGeminiGeneration`). | A stalled upstream LLM socket could hang beyond the 3-minute lease without failing, or a genuinely active slow job had no periodic heartbeat to extend `leaseExpiresAt` while waiting on the LLM provider. |
| **Part 4: Server & Worker Graceful Shutdown** | `aiWorker.ts` waited a fixed `500ms` on `SIGINT`/`SIGTERM` and immediately called `disconnectDatabase()`, and `server.ts` called `disconnectDatabase()` inside `server.close()` without waiting for active in-flight AI jobs to finish persisting their results. | Neither `AIJobProcessorService`, `server.ts`, nor `aiWorker.ts` tracked active in-flight job promises (`activeJobPromises`) or deduplicated repeated shutdown signals. Disconnecting MongoDB mid-job caused persistence errors when an active job tried to save its generated resource. |
| **Part 5: Internal Storage Path Exposure** | `DocumentModel` did not strip `storagePath`, `storedFileName`, or `extractedText` in `toJSON` transforms, and `downloadDocumentFile` resolved `document.storagePath` without verifying confinement inside the configured storage directory. | Relying solely on per-query `.select()` projections risked leaking internal filesystem paths if a `DocumentModel` instance was serialized directly. |
| **Part 6: Error Logging Sanitization** | `errorHandler.ts` logged raw `err.message`, `err.details`, and `err.stack` without passing them through `sanitizer.ts`, and `sanitizer.ts` did not redact standalone JWTs (`eyJ...`), `Cookie`/`Set-Cookie` headers, MongoDB connection URI credentials (`mongodb+srv://user:pass@host`), or JSON/query passwords. | `sanitizer.ts` originally focused on Gemini/OpenAI API keys and `Bearer` headers, and controller/middleware `console.error` calls logged raw `Error` objects. |

---

## 3. Files Changed

| File | Summary of Changes |
| :--- | :--- |
| `server/src/controllers/student.controller.ts` | Replaced `{ userId: studentId }` and `$or` filters with `{ studentId }` across `DocumentModel`, `Note`, `Summary`, and `QuizAttempt` dashboard queries; sanitized error logging. |
| `server/src/controllers/ai.controller.ts` | Standardized ownership queries on `AIJob`, `Note`, `Summary`, `Quiz`, and `QuizAttempt` to use the indexed `{ studentId: student._id }` field. |
| `server/src/config/env.ts` | Added `ENABLE_INLINE_WORKER`, `AI_JOB_LEASE_DURATION_MS` (reconciled with `AI_JOB_STALE_TIMEOUT_MS`), `AI_JOB_HEARTBEAT_INTERVAL_MS`, `AI_PROVIDER_TIMEOUT_MS`, `WORKER_POLL_INTERVAL_MS`, and `SHUTDOWN_TIMEOUT_MS`. |
| `server/src/services/aiProvider.service.ts` | Added `withProviderTimeout()` enforcing bounded request timeouts (`AI_PROVIDER_TIMEOUT_MS`, default `60000` ms) with retryable `504` status on upstream LLM calls. |
| `server/src/services/aiJobProcessor.service.ts` | Added `ENABLE_INLINE_WORKER` enforcement, reconciled lease & heartbeat renewal (`refreshJobLeaseWithOwnership`), active in-flight job tracking (`activeJobPromises`), non-overlapping poll guard, and bounded `gracefulShutdown()`. |
| `server/src/server.ts` | Added exported idempotent `createServerShutdownHandler()` that stops HTTP intake and drains active AI jobs before calling `disconnectDatabase()`, and guarded inline queue startup with `isInlineWorkerEnabled()`. |
| `server/src/workers/aiWorker.ts` | Refactored `startAIWorker()` with interruptible poll sleep, idempotent signal handling, and active-job draining via `AIJobProcessorService.gracefulShutdown()` before disconnecting MongoDB. |
| `server/package.json` | Added `"start:worker": "node dist/workers/aiWorker.js"` production worker start script. |
| `server/src/models/Document.ts` | Added `toJSON` schema transform stripping `storagePath`, `storedFileName`, `extractedText`, and `__v`, plus compound index `{ studentId: 1, contentHash: 1 }`. |
| `server/src/controllers/document.controller.ts` | Added `DocumentController.toPublicDocument()` whitelist sanitizer across upload, list, and detail responses; enforced storage directory path confinement in `downloadDocumentFile`; sanitized error logs. |
| `server/src/services/document.service.ts` | Sanitized file deletion warning logs to avoid leaking absolute filesystem paths or raw error objects. |
| `server/src/controllers/auth.controller.ts` | Sanitized all error logging with `sanitizeErrorMessage()`. |
| `server/src/utils/sanitizer.ts` | Added redaction for standalone JWTs, `Cookie`/`Set-Cookie` headers, `ai_studymate_token`, `Basic` auth, database URI credentials (`mongodb://`, `mongodb+srv://`), and passwords, plus recursive `sanitizeLogDetails()`. |
| `server/src/middlewares/errorHandler.ts` | Sanitized `console.error` output (`sanitizeSecretStrings`, `sanitizeLogDetails`) and prevented internal 500 error details from leaking in production responses. |
| `server/src/tests/student.test.ts` | Added Scenarios 7–10 testing zero-resource, populated-resource, two-student comparison, and cross-student dashboard isolation. |
| `server/src/tests/document.test.ts` | Added Scenarios 12–13 verifying zero `storagePath`/`storedFileName` exposure across upload, list, detail, and `toJSON()`, and cross-student `/file` isolation. |
| `server/src/tests/security.test.ts` | Added Scenarios 21–25 testing JWT, Cookie, MongoDB URI credential, password, and global `errorHandler` secret redaction. |
| `server/src/tests/job-reliability.test.ts` | Added Scenarios 13–18 testing `ENABLE_INLINE_WORKER=false`, standalone worker execution, lease heartbeat renewal, provider timeout, graceful shutdown draining, and bounded shutdown timeout recovery. |

---

## 4. Worker Execution Architecture & Environment Variables

### Execution Modes Controlled by `ENABLE_INLINE_WORKER`

1. **Inline Worker Mode (`ENABLE_INLINE_WORKER=true`, default):**
   - Intended for local development and single-service deployments (e.g., a single Render Web Service).
   - `server.ts` starts the standing background queue (`AIJobProcessorService.startBackgroundQueue(10000)`).
   - `AIJobProcessorService.submitJob()` triggers `setImmediate(() => this.processJob(jobId))` for low-latency execution while the standing queue sweeps for due retries and stale jobs.
2. **Standalone Worker Mode (`ENABLE_INLINE_WORKER=false` on Web Service + Separate Worker Process):**
   - Intended for multi-service deployments where the Web Service only handles HTTP requests and a separate Render Background Worker runs `npm run start:worker` (`node dist/workers/aiWorker.js`).
   - When `ENABLE_INLINE_WORKER=false`, the Web Service does **not** start `startBackgroundQueue`, `submitJob()` does **not** trigger `setImmediate(() => this.processJob(...))`, and `failOrRetryJobWithOwnership()` does **not** schedule in-process retry timers.
   - Jobs created by the Web Service remain in `status: 'pending'` in MongoDB until claimed atomically by the standalone `aiWorker.ts` process via `pollAndProcessNextJob()`.

### Environment Variables Introduced / Reconciled

| Variable Name | Default | Description |
| :--- | :--- | :--- |
| `ENABLE_INLINE_WORKER` | `true` | Enables (`true`/`1`) or disables (`false`/`0`) inline AI job processing inside the Express web server process. |
| `AI_JOB_LEASE_DURATION_MS` | `180000` (3m) | Duration in milliseconds for which a claimed job lease is valid before becoming eligible for stale recovery. Reconciled with `AI_JOB_STALE_TIMEOUT_MS`. |
| `AI_JOB_STALE_TIMEOUT_MS` | `180000` (3m) | Reconciled alias for `AI_JOB_LEASE_DURATION_MS`. |
| `AI_JOB_HEARTBEAT_INTERVAL_MS` | `30000` (30s) | Interval at which an active worker renews `leaseExpiresAt` while executing a claimed job (`min(30000, leaseDurationMs / 3)`). |
| `AI_PROVIDER_TIMEOUT_MS` | `60000` (60s) | Maximum duration allowed for a single upstream Gemini API call before aborting with a retryable `504` timeout error. |
| `WORKER_POLL_INTERVAL_MS` | `2000` (2s) | Polling interval for the standalone `aiWorker.ts` process when the queue is idle. |
| `SHUTDOWN_TIMEOUT_MS` | `15000` (15s) | Maximum grace period during `SIGTERM`/`SIGINT` shutdown to wait for active in-flight jobs to complete before disconnecting MongoDB. |

---

## 5. Final Lease, Heartbeat & Timeout Strategy

The timeout hierarchy is strictly ordered so that active jobs never expire prematurely while hung requests fail deterministically:

$$\text{Heartbeat Interval } (30\text{s}) < \text{Provider Request Timeout } (60\text{s}) < \text{Job Lease Duration } (180\text{s})$$

1. **Atomic Claim (`claimJob` / `claimNextPendingJob`):**
   - Sets `status: 'processing'`, assigns a unique `claimToken` (UUID v4 fencing token), increments `attempts`, and sets `leaseExpiresAt = now + leaseDurationMs` (`180,000` ms).
2. **In-Flight Heartbeat (`refreshJobLeaseWithOwnership`) & Progress Updates (`updateJobProgressWithOwnership`):**
   - Every `30,000` ms (or `leaseDurationMs / 3` for shorter test leases), the active worker extends `leaseExpiresAt = now + leaseDurationMs`, conditioned on `{ _id: jobId, status: 'processing', claimToken }`.
3. **Bounded Upstream Provider Timeout (`withProviderTimeout`):**
   - Each Gemini request in `executeGeminiGeneration` is bounded to `AI_PROVIDER_TIMEOUT_MS` (`60,000` ms). If exceeded, it throws a `504` retryable timeout error well before the 180s lease expires.
4. **Stale Recovery (`recoverStaleJobs`) & Fencing Protection:**
   - Only jobs with `status: 'processing'` and `leaseExpiresAt <= now` are eligible for recovery.
   - Recovery uses an atomic filter matching the expired `claimToken` and clears `claimToken: null` as it transitions the job to `'pending'` (if `attempts < maxAttempts`) or `'failed'`.
   - Any delayed/preempted worker holding an old `claimToken` is blocked at `updateJobProgressWithOwnership`, pre-upsert ownership verification, `completeJobWithOwnership`, and `failOrRetryJobWithOwnership`.

---

## 6. Graceful Shutdown Behaviour

When `SIGTERM` or `SIGINT` is received by either `server.ts` (`createServerShutdownHandler`) or `aiWorker.ts` (`startAIWorker`):

1. **Idempotent Signal Deduplication:** Repeated signals return the same in-flight shutdown promise, preventing duplicate cleanup or double database disconnection.
2. **Stop New Work Intake:**
   - `server.ts` stops the inline background queue (`stopBackgroundQueue()`) and calls `server.close()` to stop accepting new HTTP connections.
   - `aiWorker.ts` sets `isRunning = false` and immediately wakes any idle poll sleep.
3. **Drain Active Jobs (`AIJobProcessorService.gracefulShutdown`):**
   - Marks `shuttingDown = true`, cancels scheduled retry timers, and waits for all tracked promises in `activeJobPromises` to finish persisting their results to MongoDB, bounded by `SHUTDOWN_TIMEOUT_MS` (`15,000` ms).
4. **Timeout Fallback Without Data Corruption:**
   - If an active job cannot finish within `SHUTDOWN_TIMEOUT_MS`, the process logs a warning and leaves the job's lease and `claimToken` intact in MongoDB so another worker will safely recover it once `leaseExpiresAt` passes.
5. **Clean Database Disconnection:**
   - `disconnectDatabase()` is called **only after** active jobs have finished (or the bounded timeout has elapsed).

---

## 7. API Security & Error Sanitization Improvements

1. **Internal Storage Path Protection (`Document.ts`, `document.controller.ts`):**
   - `documentSchema` defines a `toJSON` transform that strips `storagePath`, `storedFileName`, `extractedText`, and `__v`.
   - `DocumentController.toPublicDocument()` enforces an explicit field whitelist for upload (`POST /api/documents/upload`), list (`GET /api/documents`), and detail (`GET /api/documents/:id`) endpoints while keeping `document.storagePath` available on Mongoose documents for backend file streaming and deletion.
   - `DocumentController.downloadDocumentFile` (`GET /api/documents/:id/file`) verifies student ownership first and validates that the resolved file path is strictly inside `DocumentProcessingService.getStorageDirectory()`.
2. **Secret Redaction in Logs & Error Responses (`sanitizer.ts`, `errorHandler.ts`):**
   - Redacts Gemini keys (`AIza...`), OpenAI keys (`sk-...`), standalone JWTs (`eyJ...`), `Bearer` and `Basic` headers, `Cookie`/`Set-Cookie` headers, `ai_studymate_token`, database connection credentials (`mongodb://`, `mongodb+srv://`), and passwords in JSON, query strings, and key-value logs.
   - Global `errorHandler` sanitizes all error messages, details, and stack traces before logging or responding.

---

## 8. Tests Executed & Actual Results

All 10 backend integration, security, reliability, quality, and benchmark suites (**139/139 scenarios**) and both production builds passed:

| Test Suite / Command | Scenarios Passed | Status |
| :--- | :---: | :---: |
| `npm --prefix server run test:auth` | 11 / 11 | PASS |
| `npm --prefix server run test:student` | 10 / 10 | PASS |
| `npm --prefix server run test:document` | 14 / 14 | PASS |
| `npm --prefix server run test:ai` | 15 / 15 | PASS |
| `npm --prefix server run test:quiz` | 16 / 16 | PASS |
| `npm --prefix server run test:security` | 25 / 25 | PASS |
| `npm --prefix server run test:ratelimit` | 9 / 9 | PASS |
| `npm --prefix server run test:reliability` | 18 / 18 | PASS |
| `npm --prefix server run test:quality` | 14 / 14 | PASS |
| `npm --prefix server run test:benchmark` | 7 / 7 | PASS |
| **Total Backend Scenarios** | **139 / 139** | **100% PASS** |
| `npm --prefix server run build` (`tsc`) | 0 errors | PASS |
| `npm --prefix client run build` (`tsc -b && vite build`) | 0 errors | PASS |

---

## 9. Remaining Limitations & Future Work

1. **Cloudflare R2 Object Storage Migration (Deferred per Task 1H Rules):**
   - Uploaded PDFs are still stored on the local filesystem (`uploads/documents`). Before deploying to ephemeral container hosting (Render), PDF storage must be migrated to Cloudflare R2 (or an S3-compatible bucket).
2. **Cross-Site Cookie Configuration for Production Domains:**
   - When deploying the frontend to Hostinger and the API to Render, either configure a custom subdomain (`api.<yourdomain>`) on the same root domain or introduce configurable `COOKIE_SAME_SITE` / `COOKIE_DOMAIN` settings.
3. **Hostinger SPA Rewrite Rule (`.htaccess`):**
   - A `client/public/.htaccess` rewrite file will be needed when deploying the static Vite build to Hostinger Apache/LiteSpeed hosting.
