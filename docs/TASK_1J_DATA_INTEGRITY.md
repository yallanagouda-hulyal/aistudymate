# AI StudyMate — Task 1J: Data Integrity and Extracted Text Storage Consolidation

- **Baseline Checkpoint:** `7366f8c` (`docs: add database architecture audit`)
- **Scope:** Consolidate extracted PDF text storage onto `DocumentPage.cleanedText`, provide a safe idempotent migration utility, and implement a race-safe document deletion and related-resource retention lifecycle.

---

## 1. Initial Storage Architecture

Prior to Task 1J, `DocumentProcessingService.processAndStoreDocument` stored extracted PDF text across four MongoDB locations in addition to the physical PDF file on local disk (`uploads/documents/`):

1. **`Document.extractedText` (`documents` collection):** Full concatenated raw text across all pages of the PDF.
2. **`Document.pageMetadata` (`documents` collection):** Embedded per-page metadata array (`pageNumber`, `wordCount`, `charCount`, and 150-character `previewText`).
3. **`DocumentPage.rawText` (`documentpages` collection):** Uncleaned per-page text extracted from `pdf-parse`.
4. **`DocumentPage.cleanedText` (`documentpages` collection):** Whitespace-normalized per-page text.

Storing `Document.extractedText`, `DocumentPage.rawText`, and `DocumentPage.cleanedText` simultaneously tripled BSON text storage on MongoDB Atlas and risked hitting the 16 MB BSON document limit on `Document` for large multi-page PDFs.

---

## 2. Text Dependency Map

A complete codebase audit identified every writer and reader of extracted text fields:

| Field | Writers (Before Task 1J) | Readers (Before Task 1J) | Action Taken in Task 1J |
|---|---|---|---|
| `DocumentPage.cleanedText` | `DocumentProcessingService.processAndStoreDocument` | `AIJobProcessorService.runClaimedJobInternal`, `DocumentProcessingService.getDocumentContentForAI` | **Retained as Canonical Source.** Primary text source for all AI generation (Notes, Summary, Quiz) and page-range extraction. |
| `Document.pageMetadata` (`previewText`, `wordCount`, `charCount`, `pageNumber`) | `DocumentProcessingService.processAndStoreDocument` | `GET /api/documents/:id`, `StudyWorkspaceModal.tsx`, `StudyLibraryPage.tsx` | **Retained.** Required by the frontend Study Library and Workspace modals to render page index cards and 150-character previews. |
| `Document.extractedText` | `DocumentProcessingService.processAndStoreDocument`, synthetic test fixtures (`DocumentModel.create`) | Only `AIJobProcessorService.runClaimedJobInternal` as a fallback when `DocumentPage` count was `0`. Stripped from all API responses. | **Retired on New Writes.** New uploads write `extractedText: ''`. `AIJobProcessorService` excludes `-extractedText` when loading `Document` and only falls back to `extractedText` if a legacy/synthetic document has `0` `DocumentPage` rows. |
| `DocumentPage.rawText` | `DocumentProcessingService.processAndStoreDocument` | Only `AIJobProcessorService` fallback (`p.cleanedText \|\| p.rawText`). | **Retired on New Writes.** Made optional (`default: ''`) on `documentPageSchema`; new uploads write `rawText: ''`. |

---

## 3. Final Canonical Text Architecture

1. **`DocumentPage.cleanedText` is the single canonical source of extracted page text.**
2. **Ingestion (`DocumentProcessingService.processAndStoreDocument`):**
   - Validates the PDF buffer, extracts per-page text, normalizes whitespace via `DocumentProcessingService.normalizePageText`, and persists:
     - `DocumentModel` with `extractedText: ''` and lightweight `pageMetadata` (150-char previews per page).
     - `DocumentPage` rows with `cleanedText`, `pageNumber`, `wordCount`, `tokenEstimate`, and `rawText: ''`.
3. **Retrieval (`DocumentProcessingService.getCanonicalPagesForAI`):**
   - Queries `DocumentPage` filtered by `documentId` and optional `pageRange` (`startPage..endPage`), sorted strictly by `{ pageNumber: 1 }`.
   - Returns `{ pageNumber, text }` using `cleanedText` (with automatic normalization of `rawText` if an unmigrated legacy page has empty `cleanedText`).
   - Avoids loading `Document.extractedText` into memory during normal operation. Only if a legacy or synthetic test document has zero `DocumentPage` records does it query `DocumentModel.findById(documentId).select('extractedText pageCount')` and segment it on the fly.

---

## 4. Fields Retained and Removed

| Model & Field | Status | Rationale |
|---|---|---|
| `DocumentPage.cleanedText` | **Retained (Required)** | Canonical per-page normalized text for AI Notes, Summaries, Quizzes, and page citations. |
| `Document.pageMetadata` | **Retained** | Used by the React frontend to render page count breakdowns and 150-char previews. |
| `Document.extractedText` | **Schema field retained (`default: ''`); no longer populated on upload** | Schema property kept optional/default `''` for backward compatibility with legacy documents and synthetic unit tests while eliminating duplicate BSON storage on all new uploads and migrated records. |
| `DocumentPage.rawText` | **Changed from `required: true` to optional (`default: ''`); no longer populated on upload** | Eliminates per-page duplicate text storage while allowing legacy documents to be read and migrated cleanly. |
| `Document.isDeleting` | **Added (`default: false`, stripped in `toJSON`)** | Lifecycle tombstone flag preventing new job submissions or in-flight worker persistence while a document is being deleted. |
| `Quiz.documentId` | **Changed from `required: true` to nullable (`default: null`)** | Allows quizzes to remain intact and playable (`documentId: null`) after their source PDF document is deleted. |

---

## 5. Migration Strategy

`DocumentProcessingService.migrateLegacyExtractedText(options?: { dryRun?: boolean; documentIds?: ... })` provides a backward-compatible, idempotent migration utility:

1. **Default Dry-Run Mode (`dryRun: true`):**
   - Inspects candidate documents and `DocumentPage` rows without mutating the database, returning a structured `TextStorageMigrationReport` (`inspectedDocuments`, `alreadyConsolidatedCount`, `migratedDocumentsCount`, `backfilledPagesCount`, `normalizedPagesFromRawCount`, `retiredDocumentExtractedTextCount`, `retiredPageRawTextCount`, `skippedInvalidDocumentsCount`, and per-document `details`).
2. **Backfill Missing or Incomplete Page Records:**
   - If a legacy document has `Document.extractedText` but is missing `DocumentPage` rows for one or more pages (`1..pageCount`), the migration segments `Document.extractedText` and upserts the missing `DocumentPage` rows with canonical `cleanedText`.
   - If an existing `DocumentPage` row has empty `cleanedText` but non-empty `rawText`, it normalizes `rawText` into `cleanedText`.
3. **Validation Before Retirement (Two-Phase Migration Verification):**
   - Phase 1 populates any missing `DocumentPage` rows and normalizes any empty `cleanedText` from `rawText` or `Document.extractedText` **without** clearing `rawText` or `Document.extractedText`.
   - Phase 2 queries `DocumentPage` sorted by `pageNumber: 1` and verifies that every page (`1..expectedPages`) exists in exact ascending order and has non-empty canonical `cleanedText`. Empty `cleanedText` never overwrites valid legacy text.
   - Phase 3 retires `DocumentPage.rawText` (`''`) and `Document.extractedText` (`''`) **only after** Phase 2 verification succeeds across all pages.
   - Documents with missing or incomplete page text where no valid fallback text exists are skipped (`action: 'skipped_invalid'`), leaving their existing legacy fields untouched.
4. **Idempotency:**
   - Re-running the migration on already-consolidated documents performs zero writes and reports all valid documents under `alreadyConsolidatedCount`.

---

## 6. Document Deletion Lifecycle & Interrupted Deletion Recovery

When a student deletes an owned document (`DELETE /api/documents/:id` -> `DocumentProcessingService.deleteDocument(documentId, studentId)`):

1. **Ownership Verification & Tombstone Marker:**
   - Atomically sets `isDeleting: true` on the `Document` matching `{ _id: documentId, studentId }`. If no matching document exists (wrong owner or already deleted), returns `false` (HTTP 404).
   - While `isDeleting` is `true`, the document is immediately hidden from `listDocuments`, `getDocumentById`, `downloadDocumentFile`, and dashboard metrics, and `AIJobProcessorService.submitJob` rejects new AI jobs for it.
2. **Cancel Active AI Jobs (`pending` & `processing`):**
   - Updates all `AIJob` records for `{ documentId, studentId, status: { $in: ['pending', 'processing'] } }` to:
     - `status: 'failed'`
     - `lastErrorCategory: 'permanent'`
     - `errorMessage: 'Job cancelled because the associated study document was deleted.'`
     - `claimedBy: null`, `claimToken: null`, `leaseExpiresAt: null`, `nextRetryAt: null`
3. **Preserve Student Learning Resources & Unlink Source Document:**
   - Updates `Note`, `Summary`, `Quiz`, and `QuizAttempt` records matching `{ documentId, studentId }` with `{ $set: { documentId: null } }`.
   - All student-generated notes, summaries, quizzes, and quiz attempt histories remain intact, owned by the student, and accessible/playable in the application.
4. **Delete Page Chunks:**
   - Deletes all `DocumentPage` records for `{ documentId }`.
5. **Safe Path-Confined File Removal Before Tombstone Deletion (Preventing Orphaned Files):**
   - Calls `DocumentProcessingService.safeUnlinkStoredFile(doc.storagePath, doc.storedFileName)` **before** deleting the `DocumentModel` record.
   - If `fs.unlink` fails with a transient filesystem error (`reason: 'unlink_error'`) on a valid file inside `uploads/documents/`, the `DocumentModel` record is **retained as a durable tombstone** (`isDeleting: true`, `errorMessage: 'Pending physical file cleanup retry after transient unlink error.'`) so the physical file is never orphaned on disk.
6. **Delete Document Record & Automated Recovery Sweep (`recoverInterruptedDeletions`):**
   - Once the physical file is unlinked (or confirmed absent / outside storage directory), `DocumentModel.deleteOne({ _id: doc._id, studentId: doc.studentId })` removes the document record.
   - If a failure occurs at any step after `isDeleting: true`, repeating `deleteDocument` or running `DocumentProcessingService.recoverInterruptedDeletions()` (which is also invoked automatically by the background worker queue) resumes cleanup and removes both the physical file and the tombstone record.

---

## 7. Worker Cancellation Behaviour & Race-Condition Protections

To prevent the race where a worker claims a job, the student deletes the source document while the worker is awaiting Gemini, and the worker then tries to persist a `Note`, `Summary`, or `Quiz`:

1. **Immediate `claimToken` Revocation on Document Delete:**
   - `deleteDocument` atomically transitions any `processing` `AIJob` for the document to `status: 'failed'` and sets `claimToken: null`.
2. **Pre-Persistence Dual Guard (`verifyJobAndDocumentForPersistence`):**
   - Immediately before upserting a `Note`, `Summary`, or `Quiz` (after Gemini returns and after any `onBeforeComplete` hook), `AIJobProcessorService` verifies:
     1. The job still exists in `{ status: 'processing', claimToken }`.
     2. The source `Document` still exists in `{ _id: documentId, studentId, isDeleting: { $ne: true } }`.
   - If the document is missing or marked `isDeleting: true`, the worker immediately cancels the job with ownership and aborts persistence without writing any resource.
3. **Post-Upsert Boundary Guard (`finalizePersistedResourceWithDocumentGuard`):**
   - If a document deletion occurs in the narrow millisecond window while the resource upsert itself is executing, `finalizePersistedResourceWithDocumentGuard` detects that the source document is no longer active (`!docBeforeComplete` or `!docStillExists` after `completeJobWithOwnership` fails) and rolls back the uncommitted resource (`Model.deleteOne({ _id: resourceId, sourceJobId: job._id })`).
4. **Permanent Failure Classification:**
   - Both `'Associated study document no longer exists'` and `'Job cancelled because the associated study document was deleted'` are classified as `'permanent'` errors so a cancelled or deleted-document job is never retried.

---

## 8. Transaction and Cleanup Strategy

- **Why Ordered Idempotent Tombstoning is Used:**
  - Filesystem `fs.unlink` cannot participate in a MongoDB transaction, and background workers run outside any request transaction session.
  - By marking `Document.isDeleting = true` first, cancelling `AIJob`s second, unlinking `Note`/`Summary`/`Quiz`/`QuizAttempt` references third, deleting `DocumentPage`s fourth, deleting `DocumentModel` fifth, and unlinking the disk file last:
    - Any database error before `DocumentModel.deleteOne` leaves `isDeleting: true` on the document so no new jobs or worker outputs can be created, and a subsequent retry of `deleteDocument` idempotently finishes all cleanup steps.
    - Repeated deletion requests after completion safely return `false` (HTTP 404).
    - `safeUnlinkStoredFile` verifies via `isPathWithinStorageDirectory` that `storagePath` resolves strictly inside `uploads/documents/` before calling `fs.unlink`, preventing accidental deletion of any file outside the storage directory and handling `ENOENT` or filesystem errors gracefully without exposing secrets.

---

## 9. Tests and Validation Results

- **New Regression Suite (`server/src/tests/data-integrity.test.ts` — 16/16 scenarios passed):**
  1. PDF ingestion stores canonical `DocumentPage.cleanedText` without duplicating `Document.extractedText` or `DocumentPage.rawText` while retaining `pageMetadata`.
  2. Canonical page retrieval preserves strict ascending page order and page-range filtering.
  3. AI Notes, Summary, and Quiz generation succeed from canonical `DocumentPage.cleanedText` with grounded page citations.
  4. Missing or empty canonical page text fails permanently and safely on the first attempt.
  5. Legacy text migration supports dry-run, backfills missing pages, retires duplicate fields, skips invalid docs, and is idempotent.
  6. Cross-student deletion is blocked (`HTTP 404`).
  7. Owner deletion removes `Document`, `DocumentPage`s, and PDF file while cancelling pending `AIJob`s.
  8. Student-generated `Note`s, `Summary`s, `Quiz`zes, and `QuizAttempt`s are preserved with `documentId: null` and remain usable (including submitting new quiz attempts).
  9. Unrelated student documents, pages, notes, and pending jobs remain completely unaffected.
  10. Repeated document deletion requests are safe and idempotent.
  11. Processing worker race protection: deleting a document after LLM completion prevents saving new resources.
  12. Stale worker with pre-deletion `claimToken` cannot persist resources or mark a job completed after document deletion.
  13. Filesystem cleanup handles missing files gracefully and refuses to delete files outside the storage directory.
  14. Failed deletion recovery: a document interrupted at `isDeleting: true` blocks new AI job submissions and in-flight worker persistence, and safely completes cleanup via retry or `recoverInterruptedDeletions`.
  15. Simulated PDF unlink failure keeps a durable tombstone (`isDeleting: true`, hidden from user lists) so the physical file is never orphaned, and cleans up both the physical file and tombstone on retry.
  16. Migration edge-case safety: empty `cleanedText` never overwrites valid legacy text, page ordering (`1..N`) is verified before retiring legacy fields, and incomplete multi-page documents are skipped without data loss.
- **Full Backend Regression Suite:** All 11 test suites (**155/155 total scenarios**) and both backend and frontend production builds passed.

---

## 10. Remaining Limitations

1. **Legacy Schema Properties Retained as Optional:** `Document.extractedText` and `DocumentPage.rawText` remain defined as optional (`default: ''`) fields on the Mongoose schemas so existing unmigrated database records and synthetic test fixtures continue to function without breaking changes.
2. **Existing Terminal `AIJob` History:** Completed/failed `AIJob` records are retained for auditability and daily quota calculation (`getDailyUsageCount`). Adding a TTL archival policy for old `AIJob` records can be scheduled in a future maintenance task.
