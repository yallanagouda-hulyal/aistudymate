# AI StudyMate — Task 1I: Database and Data Architecture Audit

- **Audit Date:** 2026-11-15
- **Baseline Checkpoint:** `5b9af02` (`fix: harden backend reliability and security`)
- **Audit Scope:** Strictly Read-Only inspection of all MongoDB/Mongoose models (`server/src/models/`), controllers (`server/src/controllers/`), services (`server/src/services/`), routes (`server/src/routes/`), auth middleware (`server/src/middlewares/auth.middleware.ts`), and database configuration (`server/src/config/database.ts`).

---

## 1. Executive Summary

This audit inspected the complete MongoDB data layer of **AI StudyMate** across **5 model files (defining 10 Mongoose models)**, **4 controllers**, **3 services**, **5 route modules**, and the database connection configuration.

### Key Conclusions
1. **Solid Core Foundations (Post-Task 1H):**
   - Active collections (`students`, `documents`, `documentpages`, `notes`, `summaries`, `quizzes`, `quizattempts`, `aijobs`) use `studentId` as the canonical student ownership field (with `DocumentPage` owned indirectly through `documentId`).
   - Background job persistence (`AIJob`) has well-structured atomic lease-claiming indexes and idempotent result-linking partial unique indexes (`{ sourceJobId: 1 }` on `Note`, `Summary`, and `Quiz`).
   - All active controller queries scope reads, updates, and deletions by the authenticated `req.student._id`, preventing direct cross-tenant IDOR on active endpoints.

2. **Critical & High-Priority Data Architecture Issues Identified:**
   - **P0 — Quadruple/Triple Text Duplication Across MongoDB & Disk:** Every uploaded PDF's extracted text is stored **three times inside MongoDB** (`Document.extractedText`, `DocumentPage.rawText`, and `DocumentPage.cleanedText`, plus 150-char previews in `Document.pageMetadata`) in addition to the physical PDF file on disk. On a 512 MB MongoDB Atlas Free Tier (M0), this inflates BSON storage by **~3x** and risks hitting the **16 MB BSON document limit** on `Document` for text-dense textbooks.
   - **P0 — Incomplete Cascade Lifecycle on Document Deletion:** `DocumentProcessingService.deleteDocument()` deletes only the physical PDF, `DocumentPage` rows, and the `DocumentModel` record. It leaves behind orphaned `AIJob`, `Note`, `Summary`, `Quiz`, and `QuizAttempt` records—including active `pending` `AIJob` rows that workers later claim and fail on.
   - **P1 — Missing Compound Indexes & Redundant Left-Prefix Indexes:** Several high-frequency sorted queries (`QuizAttempt` dashboard overview, document-filtered `Note`/`Summary`/`Quiz` lists) perform in-memory sorts due to missing compound indexes, while 9 single-field indexes duplicate the left prefix of existing compound indexes and waste Atlas RAM/storage.
   - **P1 — Unbounded List Queries & Full-Body Payloads:** `listDocuments`, `listNotes`, `listSummaries`, `listQuizzes`, and `listQuizAttempts` execute `.find()` without `.limit()` or pagination, and `listNotes`/`listSummaries` return full markdown bodies (`content`) on list endpoints.
   - **P1 — Schema Ownership Field Mismatch in Prototype Models (`MindMap` & `Flashcard`):** Unlike all active models (which store `studentId` in MongoDB with a virtual `userId` alias), `MindMap` and `Flashcard` define `userId` as the physical BSON field without a `studentId` field, which will re-introduce the `{ studentId }` vs. `{ userId }` query mismatch bug fixed in Task 1H as soon as Mind Maps or Flashcards are wired up.

---

## 2. Complete Model Inventory

The codebase contains **5 model files** in `server/src/models/` defining **10 Mongoose models**:

| # | Model Name | Collection Name | Source File | Status | Ownership Field | Timestamps |
|---|---|---|---|---|---|---|
| 1 | `Student` | `students` | `server/src/models/Student.ts` | **Active** | Self (`_id`) | `createdAt`, `updatedAt` |
| 2 | `Document` (`DocumentModel`) | `documents` | `server/src/models/Document.ts` | **Active** | `studentId` (alias: `userId`) | `createdAt`, `updatedAt` |
| 3 | `DocumentPage` | `documentpages` | `server/src/models/Document.ts` | **Active** | Indirect via `documentId` | `createdAt`, `updatedAt` |
| 4 | `Note` | `notes` | `server/src/models/NoteAndSummary.ts` | **Active** | `studentId` (alias: `userId`) | `createdAt`, `updatedAt` |
| 5 | `Summary` | `summaries` | `server/src/models/NoteAndSummary.ts` | **Active** | `studentId` (alias: `userId`) | `createdAt`, `updatedAt` |
| 6 | `MindMap` | `mindmaps` | `server/src/models/NoteAndSummary.ts` | **Unused Prototype** | `userId` *(inconsistent!)* | `createdAt`, `updatedAt` |
| 7 | `Flashcard` | `flashcards` | `server/src/models/NoteAndSummary.ts` | **Unused Prototype** | `userId` *(inconsistent!)* | `createdAt`, `updatedAt` |
| 8 | `AIJob` | `aijobs` | `server/src/models/AIJob.ts` | **Active** | `studentId` (alias: `userId`) | `createdAt`, `updatedAt` |
| 9 | `Quiz` | `quizzes` | `server/src/models/Quiz.ts` | **Active** | `studentId` (alias: `userId`) | `createdAt`, `updatedAt` |
| 10 | `QuizAttempt` | `quizattempts` | `server/src/models/Quiz.ts` | **Active** | `studentId` (alias: `userId`) | `createdAt`, `updatedAt` |

---

### 2.1 `Student` (`students`) — `server/src/models/Student.ts`
- **Status:** Active (`auth.controller.ts`, `student.controller.ts`, `auth.middleware.ts`)
- **Fields:**
  - `name`: `String`, required, trimmed
  - `email`: `String`, required, unique, lowercase, trimmed, indexed
  - `password`: `String`, required *(Note: `select: false` is NOT set on the schema)*
  - `preferredLanguage`: `String`, enum `['English', 'Kannada']`, default `'English'` *(Legacy enum; product rule is English-only)*
  - `targetExams`: `[String]`, default `[]`
  - `subjects`: `[String]`, default `[]`
  - `dailyStudyGoal`: `Number`, default `45`, min `10`, max `480`
  - `onboardingCompleted`: `Boolean`, default `false`, indexed
- **Indexes:**
  - `{ email: 1 }` (defined both via field `unique: true, index: true` and `studentSchema.index({ email: 1 })` — duplicate index declaration)
  - `{ onboardingCompleted: 1 }` (field-level `index: true`)

### 2.2 `Document` (`documents`) — `server/src/models/Document.ts`
- **Status:** Active (`document.service.ts`, `document.controller.ts`, `student.controller.ts`, `aiJobProcessor.service.ts`)
- **Ownership:** `studentId` (`ObjectId`, ref `'Student'`, required, indexed, `alias: 'userId'`)
- **Fields:**
  - `originalFileName`: `String`, required, trimmed
  - `storedFileName`: `String`, required, unique
  - `storagePath`: `String`, required
  - `fileSize`: `Number`, required
  - `pageCount`: `Number`, required, default `0`
  - `extractedText`: `String`, default `''`
  - `pageMetadata`: Embedded array `[pageMetadataSchema]` (`_id: false`) with `{ pageNumber: Number (req), wordCount: Number (default 0), charCount: Number (default 0), previewText: String (default '') }`
  - `mimeType`: `String`, default `'application/pdf'`
  - `processingStatus`: `String`, enum `['pending', 'processing', 'ready', 'failed']`, default `'ready'`, indexed
  - `contentHash`: `String`, required, indexed (SHA-256 hex digest of PDF buffer)
  - `errorMessage`: `String`, optional
- **Serialization (`toJSON`):** Strips `storagePath`, `storedFileName`, `extractedText`, and `__v`.
- **Indexes:**
  - `{ studentId: 1 }` (field-level)
  - `{ storedFileName: 1 }` (unique, field-level)
  - `{ processingStatus: 1 }` (field-level)
  - `{ contentHash: 1 }` (field-level)
  - `{ studentId: 1, createdAt: -1 }` (compound)
  - `{ studentId: 1, contentHash: 1 }` (compound)

### 2.3 `DocumentPage` (`documentpages`) — `server/src/models/Document.ts`
- **Status:** Active (`document.service.ts`, `document.controller.ts`, `aiJobProcessor.service.ts`)
- **Ownership:** Indirect via `documentId` (`ObjectId`, ref `'Document'`, required, indexed). No `studentId` field.
- **Fields:**
  - `documentId`: `ObjectId`, ref `'Document'`, required, indexed
  - `pageNumber`: `Number`, required
  - `rawText`: `String`, required
  - `cleanedText`: `String`, required
  - `wordCount`: `Number`, default `0`
  - `tokenEstimate`: `Number`, default `0`
- **Indexes:**
  - `{ documentId: 1 }` (field-level)
  - `{ documentId: 1, pageNumber: 1 }` (unique compound)

### 2.4 `Note` (`notes`) — `server/src/models/NoteAndSummary.ts`
- **Status:** Active (`ai.controller.ts`, `student.controller.ts`, `aiJobProcessor.service.ts`)
- **Ownership:** `studentId` (`ObjectId`, ref `'Student'`, required, indexed, `alias: 'userId'`)
- **Fields:**
  - `documentId`: `ObjectId`, ref `'Document'`, optional, indexed
  - `sourceJobId`: `ObjectId`, ref `'AIJob'`, default `null`
  - `title`: `String`, required, trimmed
  - `noteType`: `String`, enum `['detailed', 'short', 'chapter_wise', 'key_points', 'definitions', 'formulas_and_definitions']`, default `'detailed'`
  - `examCode`: `String`, default `'ssc'`, indexed
  - `subjectCode`: `String`, optional
  - `topicCode`: `String`, optional
  - `language`: `String`, enum `['en', 'kn']`, default `'en'` *(Legacy enum)*
  - `content`: `String`, required, `alias: 'contentMarkdown'`
  - `keyPoints`: `[String]`, default `[]`
  - `definitions`: Embedded array `[{ term: String (req), explanation: String (req) }]` (creates subdocument `_id`s)
  - `formulas`: Embedded array `[{ name: String (req), formula: String (req), context: String }]` (creates subdocument `_id`s)
  - `pageReferences`: `[Number]`, default `[]`, `alias: 'sourcePageReferences'`
- **Indexes:**
  - `{ studentId: 1 }`, `{ documentId: 1 }`, `{ examCode: 1 }` (field-level)
  - `{ studentId: 1, createdAt: -1 }` (compound)
  - `{ sourceJobId: 1 }` (unique, `partialFilterExpression: { sourceJobId: { $type: 'objectId' } }`)

### 2.5 `Summary` (`summaries`) — `server/src/models/NoteAndSummary.ts`
- **Status:** Active (`ai.controller.ts`, `student.controller.ts`, `aiJobProcessor.service.ts`)
- **Ownership:** `studentId` (`ObjectId`, ref `'Student'`, required, indexed, `alias: 'userId'`)
- **Fields:**
  - `documentId`: `ObjectId`, ref `'Document'`, optional, indexed
  - `sourceJobId`: `ObjectId`, ref `'AIJob'`, default `null`
  - `title`: `String`, required, trimmed
  - `summaryType`: `String`, enum `['short', 'detailed', 'key_takeaways', 'revision', 'chapter', 'topic', 'quick_revision']`, default `'short'`
  - `examCode`: `String`, default `'ssc'`, indexed
  - `language`: `String`, enum `['en', 'kn']`, default `'en'` *(Legacy enum)*
  - `content`: `String`, required, `alias: 'summaryText'`
  - `keyTakeaways`: `[String]`, default `[]`
  - `pageReferences`: `[Number]`, default `[]`, `alias: 'sourcePageReferences'`
- **Indexes:**
  - `{ studentId: 1 }`, `{ documentId: 1 }`, `{ examCode: 1 }` (field-level)
  - `{ studentId: 1, createdAt: -1 }` (compound)
  - `{ sourceJobId: 1 }` (unique, `partialFilterExpression: { sourceJobId: { $type: 'objectId' } }`)

### 2.6 `MindMap` (`mindmaps`) — `server/src/models/NoteAndSummary.ts`
- **Status:** **Unused Prototype** (exported in `NoteAndSummary.ts`, never imported by any controller, service, or route)
- **Ownership:** `userId` (`ObjectId`, ref `'Student'`, required, indexed) — **Inconsistent with `studentId` used in active models**
- **Fields:**
  - `documentId`: `ObjectId`, ref `'Document'`, optional, indexed
  - `title`: `String`, required, trimmed
  - `examCode`: `String`, default `'ssc'`, indexed
  - `language`: `String`, enum `['en', 'kn']`, default `'en'`
  - `nodes`: Embedded array `[{ id: String, label: String, category: String, details: String }]`
  - `edges`: Embedded array `[{ from: String, to: String, relationship: String }]`
- **Indexes:** `{ userId: 1 }`, `{ documentId: 1 }`, `{ examCode: 1 }`, `{ userId: 1, createdAt: -1 }`

### 2.7 `Flashcard` (`flashcards`) — `server/src/models/NoteAndSummary.ts`
- **Status:** **Unused Prototype** (exported in `NoteAndSummary.ts`, never imported by any controller, service, or route)
- **Ownership:** `userId` (`ObjectId`, ref `'Student'`, required, indexed) — **Inconsistent with `studentId` used in active models**
- **Fields:**
  - `documentId`: `ObjectId`, ref `'Document'`, optional, indexed
  - `deckName`: `String`, required, trimmed, indexed
  - `frontQuestion`: `String`, required
  - `backAnswer`: `String`, required
  - `explanation`: `String`, optional
  - `language`: `String`, enum `['en', 'kn']`, default `'en'`
  - `difficulty`: `String`, enum `['easy', 'medium', 'hard']`, default `'medium'`
  - `intervalDays`: `Number`, default `1`
  - `easeFactor`: `Number`, default `2.5`
  - `reviewCount`: `Number`, default `0`
  - `nextReviewDate`: `Date`, default `Date.now`, indexed
  - `lastReviewedAt`: `Date`, optional
- **Indexes:** `{ userId: 1 }`, `{ documentId: 1 }`, `{ deckName: 1 }`, `{ nextReviewDate: 1 }`, `{ userId: 1, nextReviewDate: 1 }`

### 2.8 `AIJob` (`aijobs`) — `server/src/models/AIJob.ts`
- **Status:** Active (`aiJobProcessor.service.ts`, `ai.controller.ts`)
- **Ownership:** `studentId` (`ObjectId`, ref `'Student'`, required, indexed, `alias: 'userId'`)
- **Fields:**
  - `documentId`: `ObjectId`, ref `'Document'`, required, indexed
  - `jobType`: `String`, enum `['notes', 'summary', 'quiz']`, required, indexed
  - `configuration`: `Schema.Types.Mixed`, required, default `{}`
  - `status`: `String`, enum `['pending', 'processing', 'completed', 'failed']`, default `'pending'`, indexed
  - `progressPercentage`: `Number`, default `0`, min `0`, max `100`
  - `resultId`: `ObjectId`, optional, default `null` (polymorphic reference to `Note._id`, `Summary._id`, or `Quiz._id` depending on `jobType`)
  - `errorMessage`: `String`, default `null`
  - `lastErrorCategory`: `String`, enum `['retryable', 'permanent', null]`, default `null`
  - `attempts`: `Number`, default `0`
  - `maxAttempts`: `Number`, default `3`
  - `claimedBy`: `String`, default `null`
  - `claimToken`: `String`, default `null`
  - `claimedAt`: `Date`, default `null`
  - `processingStartedAt`: `Date`, default `null`
  - `leaseExpiresAt`: `Date`, default `null`
  - `nextRetryAt`: `Date`, default `null`
  - `estimatedInputTokens`: `Number`, default `0`
  - `estimatedOutputTokens`: `Number`, default `0`
  - `estimatedCost`: `Number`, default `0`
  - `completedAt`: `Date`, default `null`
- **Indexes:**
  - `{ studentId: 1 }`, `{ documentId: 1 }`, `{ jobType: 1 }`, `{ status: 1 }` (field-level)
  - `{ studentId: 1, createdAt: -1 }`
  - `{ status: 1, createdAt: 1 }`
  - `{ status: 1, nextRetryAt: 1, createdAt: 1 }`
  - `{ status: 1, leaseExpiresAt: 1 }`
  - `{ studentId: 1, documentId: 1, jobType: 1, status: 1 }`

### 2.9 `Quiz` (`quizzes`) — `server/src/models/Quiz.ts`
- **Status:** Active (`ai.controller.ts`, `student.controller.ts`, `aiJobProcessor.service.ts`)
- **Ownership:** `studentId` (`ObjectId`, ref `'Student'`, required, indexed, `alias: 'userId'`)
- **Fields:**
  - `documentId`: `ObjectId`, ref `'Document'`, required, indexed
  - `sourceJobId`: `ObjectId`, ref `'AIJob'`, default `null`
  - `title`: `String`, required, trimmed
  - `numQuestions`: `Number`, enum `[5, 10, 15, 20]`, default `10`, required
  - `difficulty`: `String`, enum `['easy', 'medium', 'hard', 'mixed']`, default `'medium'`
  - `targetExam`: `String`, default `'ssc'`, indexed
  - `customFocus`: `String`, optional, trimmed
  - `pageRange`: Embedded `{ allPages: Boolean (default true), startPage: Number, endPage: Number }`
  - `questions`: Embedded array `[quizQuestionSchema]` (`_id: false`):
    - `questionId`: `String`, required
    - `questionText`: `String`, required
    - `options`: `[String]`, required, custom validator `v.length === 4`
    - `correctOptionIndex`: `Number`, required, min `0`, max `3`
    - `explanation`: `String`, required
    - `sourcePageNumber`: `Number`, optional
    - `difficulty`: `String`, enum `['easy', 'medium', 'hard']`, default `'medium'`
  - `totalAttemptsCount`: `Number`, default `0`
  - `highestScore`: `Number`, default `0`
- **Indexes:**
  - `{ studentId: 1 }`, `{ documentId: 1 }`, `{ targetExam: 1 }` (field-level)
  - `{ studentId: 1, createdAt: -1 }`
  - `{ studentId: 1, documentId: 1 }`
  - `{ sourceJobId: 1 }` (unique, `partialFilterExpression: { sourceJobId: { $type: 'objectId' } }`)

### 2.10 `QuizAttempt` (`quizattempts`) — `server/src/models/Quiz.ts`
- **Status:** Active (`ai.controller.ts`, `student.controller.ts`)
- **Ownership:** `studentId` (`ObjectId`, ref `'Student'`, required, indexed, `alias: 'userId'`)
- **Fields:**
  - `quizId`: `ObjectId`, ref `'Quiz'`, required, indexed
  - `documentId`: `ObjectId`, ref `'Document'`, optional, indexed
  - `answers`: Embedded array `[attemptAnswerSchema]` (`_id: false`):
    - `questionIndex`: `Number`, required
    - `questionId`: `String`, optional
    - `selectedOptionIndex`: `Number | null`, default `null`
    - `isCorrect`: `Boolean`, required, default `false`
  - `totalQuestions`: `Number`, required
  - `correctAnswers`: `Number`, required, default `0`
  - `incorrectAnswers`: `Number`, required, default `0`
  - `unansweredCount`: `Number`, required, default `0`
  - `scorePercentage`: `Number`, required, default `0`
  - `timeSpentSeconds`: `Number`, default `0`
  - `status`: `String`, enum `['in_progress', 'completed', 'abandoned']`, default `'completed'`, indexed
  - `startedAt`: `Date`, default `Date.now`
  - `completedAt`: `Date`, optional
- **Indexes:**
  - `{ studentId: 1 }`, `{ quizId: 1 }`, `{ documentId: 1 }`, `{ status: 1 }` (field-level)
  - `{ studentId: 1, quizId: 1, createdAt: -1 }`

---

## 3. Collection Relationships & Mermaid ER Diagram

```mermaid
erDiagram
    STUDENT ||--o{ DOCUMENT : "owns (studentId)"
    STUDENT ||--o{ AI_JOB : "triggers (studentId)"
    STUDENT ||--o{ NOTE : "owns (studentId)"
    STUDENT ||--o{ SUMMARY : "owns (studentId)"
    STUDENT ||--o{ QUIZ : "owns (studentId)"
    STUDENT ||--o{ QUIZ_ATTEMPT : "submits (studentId)"
    STUDENT ||--o{ MIND_MAP : "prototype (userId)"
    STUDENT ||--o{ FLASHCARD : "prototype (userId)"

    DOCUMENT ||--|{ DOCUMENT_PAGE : "splits into (documentId)"
    DOCUMENT ||--o{ AI_JOB : "processed by (documentId)"
    DOCUMENT |o--o{ NOTE : "grounds (documentId)"
    DOCUMENT |o--o{ SUMMARY : "grounds (documentId)"
    DOCUMENT ||--o{ QUIZ : "grounds (documentId)"
    DOCUMENT |o--o{ QUIZ_ATTEMPT : "tracks (documentId)"
    DOCUMENT |o--o{ MIND_MAP : "grounds (documentId)"
    DOCUMENT |o--o{ FLASHCARD : "grounds (documentId)"

    AI_JOB |o--|| NOTE : "produces (sourceJobId / resultId)"
    AI_JOB |o--|| SUMMARY : "produces (sourceJobId / resultId)"
    AI_JOB |o--|| QUIZ : "produces (sourceJobId / resultId)"

    QUIZ ||--o{ QUIZ_ATTEMPT : "evaluated in (quizId)"

    DOCUMENT {
        ObjectId _id PK
        ObjectId studentId FK
        string storedFileName UK
        string contentHash
        string extractedText "Duplicate full text"
        array pageMetadata "Embedded previews"
    }

    DOCUMENT_PAGE {
        ObjectId _id PK
        ObjectId documentId FK
        int pageNumber
        string rawText "Duplicate raw text"
        string cleanedText "Primary AI source text"
    }

    AI_JOB {
        ObjectId _id PK
        ObjectId studentId FK
        ObjectId documentId FK
        string jobType "notes | summary | quiz"
        string status "pending | processing | completed | failed"
        ObjectId resultId "Polymorphic FK (no ref)"
    }

    NOTE {
        ObjectId _id PK
        ObjectId studentId FK
        ObjectId documentId FK
        ObjectId sourceJobId FK "Partial UK"
        string content
    }

    SUMMARY {
        ObjectId _id PK
        ObjectId studentId FK
        ObjectId documentId FK
        ObjectId sourceJobId FK "Partial UK"
        string content
    }

    QUIZ {
        ObjectId _id PK
        ObjectId studentId FK
        ObjectId documentId FK
        ObjectId sourceJobId FK "Partial UK"
        array questions "Embedded MCQs"
    }

    QUIZ_ATTEMPT {
        ObjectId _id PK
        ObjectId studentId FK
        ObjectId quizId FK
        ObjectId documentId FK
        array answers "Embedded grading"
    }
```

### Relationship Enforcement Analysis

| Relationship | Cardinality | Database Enforcement | Application Logic Enforcement |
|---|---|---|---|
| `Student -> Document` | `1:N` | `ObjectId` (`ref: 'Student'`), non-null in Mongoose schema. MongoDB does not enforce foreign key constraints. | Scoped at creation & query time by `req.student._id`. No cascade delete hook if a `Student` is deleted. |
| `Document -> DocumentPage` | `1:N` | `ObjectId` (`ref: 'Document'`), unique compound index `{ documentId: 1, pageNumber: 1 }`. | Created in `DocumentProcessingService.processAndStoreDocument` and deleted in `deleteDocument`. **Not wrapped in a multi-document transaction** during creation or deletion. |
| `Document -> Note / Summary` | `1:N` (Optional) | `ObjectId` (`ref: 'Document'`), nullable/optional on schema (supports custom topic notes without a document). | Populated via `.populate('documentId', 'originalFileName pageCount')`. **Not cleaned up or unlinked when `Document` is deleted.** |
| `Document -> Quiz / AIJob` | `1:N` (Required) | `ObjectId` (`ref: 'Document'`), required on schema. | **Not cleaned up when `Document` is deleted**, leaving dangling `documentId` references on `Quiz`, `QuizAttempt`, and `AIJob`. |
| `AIJob <-> Note / Summary / Quiz` | `1:1` (Bidirectional) | **Forward (`AIJob.resultId`):** Untyped `ObjectId` with no `ref` or `refPath`. **Reverse (`sourceJobId`):** Enforced in MongoDB via a partial unique index (`{ sourceJobId: 1 }` where `sourceJobId` is an `ObjectId`). | `AIJobProcessorService.persistJobOutputIdempotently()` checks existing artifacts by `{ sourceJobId: job._id }` and catches `E11000` duplicate keys before updating `AIJob.resultId`. |
| `Quiz -> QuizAttempt` | `1:N` | `ObjectId` (`ref: 'Quiz'`), required on schema. | `AIController.deleteQuiz` deletes associated `QuizAttempt` records (`QuizAttempt.deleteMany({ quizId: id })`). |

---

## 4. Duplicate Data Storage Analysis

When a student uploads a PDF in `DocumentProcessingService.processAndStoreDocument()` (`server/src/services/document.service.ts:199–285`), the document's content is stored across **5 distinct locations** (1 on disk + 4 in MongoDB):

| Storage Location | Granularity | Content Stored | Populated At | Read By |
|---|---|---|---|---|
| 1. Local Disk (`uploads/documents/doc_<uuid>_<name>.pdf`) | Whole File | Original binary PDF buffer | `document.service.ts:220` | **Nothing after upload!** Only `fs.unlink` on delete (`document.service.ts:313`). |
| 2. `Document.extractedText` (`documents` collection) | Whole Document | Full concatenated raw text across all pages | `document.service.ts:247` | Only `aiJobProcessor.service.ts:648` as a fallback when `DocumentPage` count is `0`. Never returned to clients. |
| 3. `Document.pageMetadata[].previewText` (`documents` collection) | Per Page (Embedded) | First 150 characters of cleaned text per page | `document.service.ts:235` | Returned in `GET /api/documents` and `GET /api/documents/:id` metadata responses. |
| 4. `DocumentPage.rawText` (`documentpages` collection) | Per Page | Uncleaned raw text per page from `pdf-parse` | `document.service.ts:261` | Fallback in `aiJobProcessor.service.ts:639` (`p.cleanedText \|\| p.rawText`). |
| 5. `DocumentPage.cleanedText` (`documentpages` collection) | Per Page | Whitespace-normalized text per page | `document.service.ts:262` | Primary text source for `AIJobProcessorService`, `DocumentProcessingService.getDocumentContentForAI`, and `DocumentController.getDocumentPages`. |

### Answers to Audit Questions (Part 3)

1. **Where is `Document.extractedText` used?**
   - Written once during upload (`document.service.ts:247`).
   - Stripped from API responses via `.select('-extractedText')` (`document.service.ts:290`), `toPublicDocument()` (`document.controller.ts:22`), and `documentSchema.set('toJSON')` (`Document.ts:96`).
   - Read in production code **only** in `AIJobProcessorService.runClaimedJobInternal()` (`aiJobProcessor.service.ts:647–656`) as a fallback if `DocumentPage.find({ documentId })` returns an empty array (primarily used by unit tests that seed a `DocumentModel` without seeding `DocumentPage` rows).
2. **Where is `DocumentPage` (`rawText` / `cleanedText`) used?**
   - `DocumentPage.cleanedText` is the primary source for:
     - Background AI generation (`aiJobProcessor.service.ts:633–644`)
     - Page range text extraction (`document.service.ts:333–351`)
     - Paginated page viewer endpoint (`GET /api/documents/:id/pages`, `document.controller.ts:154–188`)
   - `DocumentPage.rawText` is never independently queried or displayed once `cleanedText` is computed during ingestion.
3. **Is `Document.extractedText` duplicating `DocumentPage` content?**
   - **Yes, 100%.** Furthermore, `DocumentPage.rawText` and `DocumentPage.cleanedText` duplicate each other by ~98% on every single page. For a 1 MB text layer (e.g., a 300-page NCERT or competitive exam book), MongoDB stores ~1 MB in `Document.extractedText`, ~1 MB in `DocumentPage.rawText`, and ~1 MB in `DocumentPage.cleanedText` (**~3 MB of BSON text per 1 MB of actual text**).
4. **Can `Document.extractedText` exceed or stress the MongoDB 16 MB document limit?**
   - **Yes.** While the upload multer limit is currently 20 MB (`env.MAX_FILE_SIZE_MB`), a heavily compressed text-only PDF of 15–20 MB can extract to >12–16 MB of UTF-8 text alongside `pageMetadata` array entries, risking a `BSONObjectTooLarge` (16 MB) error on the single `Document` record—whereas `DocumentPage` safely shards pages into separate BSON documents.
5. **What is the single source of truth for document text?**
   - **`DocumentPage.cleanedText`** is the de facto operational source of truth for both AI generation (with page-number grounding `[Page N]`) and the frontend page viewer.
6. **What would break if `Document.extractedText` or `DocumentPage.rawText` were removed later?**
   - Removing `Document.extractedText` would break any test in `server/tests/` that creates a synthetic `DocumentModel` with `extractedText` without inserting `DocumentPage` rows, unless those tests (or a test helper) seed a `DocumentPage` row.
   - Removing `DocumentPage.rawText` would not break any application feature or API endpoint, provided `DocumentPage.rawText` is made optional in `documentPageSchema`.
7. **What is the safest long-term design for PDF and extracted text storage?**
   - Store the binary PDF in object storage (Cloudflare R2 in production, local disk in dev).
   - Store **only `cleanedText`** (plus `pageNumber`, `wordCount`, `tokenEstimate`) in `DocumentPage` as the single source of truth for extracted text.
   - Stop storing full `Document.extractedText` and `DocumentPage.rawText` in MongoDB, reducing MongoDB text storage consumption by **~66%**.

---

## 5. Index and Query Performance Analysis

### 5.1 Query-to-Index Mapping Across Controllers & Services

| Model | Query Pattern (Location) | Filter & Sort | Existing Index Used | Performance Verdict |
|---|---|---|---|---|
| `Student` | `AuthController.login` (`auth.controller.ts:75`) | `{ email }` | `{ email: 1 }` (unique) | Optimal (`IXSCAN`). Duplicate index definition in `Student.ts` should be cleaned up. |
| `Document` | `DocumentProcessingService.getStudentDocuments` (`document.service.ts:289`) | `{ studentId }`, sort `{ createdAt: -1 }` | `{ studentId: 1, createdAt: -1 }` | Optimal (`IXSCAN`), but **unbounded** (no `.limit()`). |
| `Document` | `DocumentProcessingService.processAndStoreDocument` (`document.service.ts:207`) | `{ studentId, contentHash }` | `{ studentId: 1, contentHash: 1 }` | Optimal (`IXSCAN`). |
| `DocumentPage` | `DocumentController.getDocumentPages` (`document.controller.ts:171`) & `AIJobProcessorService` (`aiJobProcessor.service.ts:633`) | `{ documentId, pageNumber: { $gte, $lte } }`, sort `{ pageNumber: 1 }` | `{ documentId: 1, pageNumber: 1 }` (unique) | Optimal covered range scan (`IXSCAN`). |
| `Note` | `AIController.listNotes` (`ai.controller.ts:179`) | `{ studentId, documentId?, examCode? }`, sort `{ createdAt: -1 }` | `{ studentId: 1, createdAt: -1 }` | **Suboptimal when `documentId` is passed:** filters `studentId` then scans or sorts in-memory. Also returns full `content` without pagination. |
| `Summary` | `AIController.listSummaries` (`ai.controller.ts:364`) | `{ studentId, documentId?, summaryType? }`, sort `{ createdAt: -1 }` | `{ studentId: 1, createdAt: -1 }` | **Suboptimal when `documentId` is passed.** Also returns full `content` without pagination. |
| `Quiz` | `AIController.listQuizzes` (`ai.controller.ts:541`) | `{ studentId, documentId? }`, sort `{ createdAt: -1 }` | `{ studentId: 1, createdAt: -1 }` or `{ studentId: 1, documentId: 1 }` | **Missing sort suffix on `{ studentId: 1, documentId: 1 }`:** filtering by `documentId` forces an in-memory `SORT` stage. |
| `QuizAttempt` | `StudentController.getDashboardOverview` (`student.controller.ts:31`) | `{ studentId, status: 'completed' }`, sort `{ createdAt: -1 }`, limit `10` | `{ studentId: 1 }` | **Missing Compound Index:** Scans all attempts for `studentId`, filters `status: 'completed'`, and performs an in-memory `SORT` on every Dashboard load! |
| `QuizAttempt` | `AIController.listQuizAttempts` (`ai.controller.ts:747`) | `{ studentId, quizId? }`, sort `{ createdAt: -1 }` | `{ studentId: 1, quizId: 1, createdAt: -1 }` (when `quizId` present), else `{ studentId: 1 }` | **Missing `{ studentId: 1, createdAt: -1 }`:** when `quizId` is omitted, performs an in-memory `SORT` across all student attempts! |
| `AIJob` | `AIJobProcessorService.claimNextPendingJob` (`aiJobProcessor.service.ts:360`) | `{ status: 'pending', $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: now } }] }`, sort `{ createdAt: 1 }` | `{ status: 1, nextRetryAt: 1, createdAt: 1 }` / `{ status: 1, createdAt: 1 }` | Good (`IXSCAN`). |
| `AIJob` | `AIJobProcessorService.recoverExpiredProcessingJobs` (`aiJobProcessor.service.ts:289`) | `{ status: 'processing', leaseExpiresAt: { $lte: now } }` | `{ status: 1, leaseExpiresAt: 1 }` | Optimal (`IXSCAN`). |
| `AIJob` | `AIJobProcessorService.enqueueOrReuseJob` (`aiJobProcessor.service.ts:127`) | `{ studentId, documentId, jobType, status: { $in: ['pending', 'processing'] } }`, sort `{ createdAt: -1 }` | `{ studentId: 1, documentId: 1, jobType: 1, status: 1 }` | Good (`IXSCAN`). |

### 5.2 Redundant Single-Field Indexes (Left-Prefix Duplicates)

In MongoDB, a compound index `{ A: 1, B: 1 }` fully serves queries on `{ A: 1 }`. Declaring `index: true` on the field `A` **in addition to** `schema.index({ A: 1, B: 1 })` creates a redundant B-tree index that slows down every insert/update and consumes Atlas RAM:

1. `Student`: `email` has both `index: true, unique: true` on the field (`Student.ts:28`) and `studentSchema.index({ email: 1 })` (`Student.ts:62`).
2. `Document`: `{ studentId: 1 }` (`Document.ts:44`) is a redundant prefix of `{ studentId: 1, createdAt: -1 }` (`Document.ts:106`).
3. `DocumentPage`: `{ documentId: 1 }` (`Document.ts:130`) is a redundant prefix of `{ documentId: 1, pageNumber: 1 }` (`Document.ts:154`).
4. `Note`: `{ studentId: 1 }` (`NoteAndSummary.ts:52`) is a redundant prefix of `{ studentId: 1, createdAt: -1 }` (`NoteAndSummary.ts:75`).
5. `Summary`: `{ studentId: 1 }` (`NoteAndSummary.ts:104`) is a redundant prefix of `{ studentId: 1, createdAt: -1 }` (`NoteAndSummary.ts:120`).
6. `Quiz`: `{ studentId: 1 }` (`Quiz.ts:95`) is a redundant prefix of `{ studentId: 1, createdAt: -1 }` (`Quiz.ts:116`).
7. `QuizAttempt`: `{ studentId: 1 }` (`Quiz.ts:171`) is a redundant prefix of `{ studentId: 1, quizId: 1, createdAt: -1 }` (`Quiz.ts:199`).
8. `AIJob`: `{ studentId: 1 }` (`AIJob.ts:52`) is a redundant prefix of `{ studentId: 1, createdAt: -1 }` (`AIJob.ts:144`), and `{ status: 1 }` (`AIJob.ts:73`) is a redundant prefix of `{ status: 1, createdAt: 1 }` (`AIJob.ts:147`).

### 5.3 Exact Recommended Index Additions

```ts
// 1. QuizAttempt (server/src/models/Quiz.ts)
// Supports StudentController.getDashboardOverview ({ studentId, status: 'completed' } sorted by createdAt: -1)
// and AIController.listQuizAttempts when quizId is not passed:
quizAttemptSchema.index({ studentId: 1, status: 1, createdAt: -1 });
quizAttemptSchema.index({ studentId: 1, createdAt: -1 });

// 2. Quiz (server/src/models/Quiz.ts)
// Replace { studentId: 1, documentId: 1 } with compound sort index:
quizSchema.index({ studentId: 1, documentId: 1, createdAt: -1 });

// 3. Note & Summary (server/src/models/NoteAndSummary.ts)
// Supports document-filtered lists sorted by newest first:
noteSchema.index({ studentId: 1, documentId: 1, createdAt: -1 });
summarySchema.index({ studentId: 1, documentId: 1, createdAt: -1 });
```

---

## 6. Student Data Isolation & Integrity Review

### 6.1 Controller & Service Ownership Scoping Audit

| Module | Inspected Methods | Student Ownership Scoping (`studentId`) | Findings |
|---|---|---|---|
| `AuthController` (`auth.controller.ts`) | `register`, `login`, `logout`, `getCurrentStudent` | Self (`req.student._id`) | Uses `toSafeObject()` to strip `password`. **Safe.** |
| `StudentController` (`student.controller.ts`) | `getDashboardOverview`, `updateOnboarding`, `updateProfile` | All 6 `countDocuments`/`find` calls in `getDashboardOverview` scope by `{ studentId }`. | **Safe** (fixed in Task 1H). |
| `DocumentController` (`document.controller.ts`) | `uploadDocument`, `listDocuments`, `getDocumentById`, `getDocumentPages`, `deleteDocument` | Every method passes `req.student!._id` to `DocumentProcessingService` or verifies `DocumentModel.findOne({ _id: id, studentId })` before querying `DocumentPage`. | **Safe.** `DocumentPage` lacks `studentId`, so `getDocumentPages` properly verifies parent `Document` ownership first (`document.controller.ts:160`). |
| `AIController` (`ai.controller.ts`) | `triggerJob` (Notes/Summary/Quiz), `getJobStatus`, `listNotes`, `getNoteById`, `updateNote`, `deleteNote`, `listSummaries`, `getSummaryById`, `deleteSummary`, `listQuizzes`, `getQuizById`, `submitQuizAttempt`, `listQuizAttempts`, `getQuizAttemptById`, `deleteQuiz` | All queries include `studentId: student._id`. `triggerJob` verifies `DocumentModel.findOne({ _id: documentId, studentId: student._id })` before enqueueing. | **Safe** on all primary lookups. Minor hardening items noted below. |

### 6.2 Integrity & Security Hardening Findings

1. **`Student.password` Lacks Schema-Level `select: false` (`server/src/models/Student.ts:31`):**
   - `auth.middleware.ts:50` loads `const student = await Student.findById(decoded.id);` and attaches `req.student = student`. Because `password` does not have `select: false`, the bcrypt hash remains attached to `req.student` in memory throughout every authenticated request. While `AuthController.toSafeObject` and `StudentController` manually pick safe fields, any future endpoint that serializes `req.student` directly would leak the bcrypt password hash.
2. **Non-Atomic Read-Modify-Write on `Quiz` Attempt Counters (`server/src/controllers/ai.controller.ts:712–716`):**
   - In `AIController.submitQuizAttempt`:
     ```ts
     quiz.totalAttemptsCount += 1;
     if (scorePercentage > quiz.highestScore) {
       quiz.highestScore = scorePercentage;
     }
     await quiz.save();
     ```
   - Concurrent quiz attempt submissions perform a non-atomic read-modify-write instead of an atomic MongoDB update (`Quiz.updateOne({ _id: quiz._id, studentId: student._id }, { $inc: { totalAttemptsCount: 1 }, $max: { highestScore: scorePercentage } })`).
3. **Secondary `QuizAttempt.deleteMany` in `AIController.deleteQuiz` (`server/src/controllers/ai.controller.ts:808`):**
   - After verifying ownership via `Quiz.findOneAndDelete({ _id: id, studentId: student._id })`, line 808 executes `await QuizAttempt.deleteMany({ quizId: id })`. Including `studentId: student._id` in the `deleteMany` filter is recommended for defense-in-depth.
4. **`MindMap` and `Flashcard` Schema Ownership Field Mismatch (`server/src/models/NoteAndSummary.ts:138, 179`):**
   - Both unused models define `userId` as the physical BSON property without `studentId`. When activated in future tasks, queries using `{ studentId }` will silently match `0` documents unless `MindMap` and `Flashcard` are updated to `studentId: { type: Schema.Types.ObjectId, ref: 'Student', required: true, index: true, alias: 'userId' }`.

---

## 7. Deletion and Data Lifecycle Review

### 7.1 Current Deletion Behavior Trace

| User Action | Handler | Records Deleted Today | Records Left Behind (Orphaned) |
|---|---|---|---|
| **Delete Document** (`DELETE /api/documents/:id`) | `DocumentProcessingService.deleteDocument` (`document.service.ts:304–327`) | 1. Local PDF file (`fs.unlink`)<br>2. `DocumentPage` rows (`{ documentId }`)<br>3. `Document` record (`{ _id }`) | - **`AIJob` records** (`pending`, `processing`, `completed`, `failed`)<br>- **`Note` records** (`documentId` points to deleted `Document`)<br>- **`Summary` records** (`documentId` points to deleted `Document`)<br>- **`Quiz` records** (`documentId` points to deleted `Document`)<br>- **`QuizAttempt` records** (`documentId` points to deleted `Document`) |
| **Delete Note** (`DELETE /api/ai/notes/:id`) | `AIController.deleteNote` (`ai.controller.ts:276–299`) | `Note` record (`{ _id, studentId }`) | `AIJob.resultId` on the originating `AIJob` still points to the deleted `Note._id`. |
| **Delete Summary** (`DELETE /api/ai/summaries/:id`) | `AIController.deleteSummary` (`ai.controller.ts:421–444`) | `Summary` record (`{ _id, studentId }`) | `AIJob.resultId` on the originating `AIJob` still points to the deleted `Summary._id`. |
| **Delete Quiz** (`DELETE /api/ai/quizzes/:id`) | `AIController.deleteQuiz` (`ai.controller.ts:793–822`) | 1. `Quiz` record (`{ _id, studentId }`)<br>2. `QuizAttempt` records (`{ quizId }`) | `AIJob.resultId` on the originating `AIJob` still points to the deleted `Quiz._id`. |

### 7.2 Risks of Current Lifecycle Gaps

1. **In-Flight AI Jobs Fail Unnecessarily After Document Deletion:**
   - If a student uploads a PDF, triggers AI Notes/Summary/Quiz jobs, and immediately deletes the PDF, the `pending` `AIJob` records remain in `aijobs`. The background worker claims the job, fails to find the `DocumentModel`, and records an error (`Associated study document no longer exists`).
2. **Orphaned `AIJob` History Bloats `aijobs`:**
   - Completed and failed `AIJob` rows have no TTL index and are never deleted when a document or student artifact is deleted.
3. **Product Decision Required for Generated Study Materials (`Note`, `Summary`, `Quiz`) on Document Delete:**
   - **Recommended Policy ("Preserve Study Library + Unlink Source Document + Cancel Jobs"):**
     - Students often delete a large source PDF after generating their study notes, summaries, and quizzes, expecting their Personal Study Library to retain those generated notes/summaries/quizzes.
     - Therefore, when a `Document` is deleted:
       1. Cancel/delete any `pending` or `processing` `AIJob` records for `{ documentId, studentId }` and delete terminal (`completed`/`failed`) `AIJob` records for `{ documentId, studentId }`.
       2. Unlink (`$set: { documentId: null }`) on `Note`, `Summary`, `Quiz`, and `QuizAttempt` (making `Quiz.documentId` nullable, just like `Note.documentId` and `Summary.documentId` already are), **or** provide an explicit `?cascade=true` option if the student chooses to delete generated artifacts along with the PDF.

---

## 8. MongoDB Atlas Storage and Scalability Review

### 8.1 Document Size & 16 MB BSON Limit Assessment

| Collection | Typical Document Size | Maximum Potential Size | 16 MB BSON Limit Risk | Growth Rate |
|---|---|---|---|---|
| `students` | ~0.5 KB | ~2 KB | Negligible | 1 per registered user |
| `documents` | **200 KB – 2 MB** (due to `extractedText` + `pageMetadata`) | **5 MB – 16+ MB** on 500-page text-dense PDFs | **HIGH** while `extractedText` is stored on `Document` | 1 per uploaded PDF |
| `documentpages` | **3 KB – 10 KB** (`rawText` + `cleanedText`) | ~30 KB per page | Low (1 doc per page) | **100–400 docs per uploaded PDF** (fastest growing collection by document count) |
| `notes` | 5 KB – 25 KB | ~150 KB | Low | 1 per AI Notes job |
| `summaries` | 3 KB – 15 KB | ~80 KB | Low | 1 per AI Summary job |
| `quizzes` | 8 KB – 25 KB (5–20 embedded MCQs) | ~60 KB | Low | 1 per AI Quiz job |
| `quizattempts` | 1 KB – 4 KB | ~15 KB | Low | Many per student over time |
| `aijobs` | 1 KB – 2 KB | ~5 KB | Low | 1 per AI generation request (unbounded without TTL cleanup) |

### 8.2 MongoDB Atlas Free Tier (M0 — 512 MB Storage / 500 Max Connections) Bottlenecks

1. **Storage Exhaustion from Triple Text Storage:**
   - An average 150-page competitive exam PDF has ~450 KB of extracted text. Storing `Document.extractedText` (450 KB) + `DocumentPage.rawText` (450 KB) + `DocumentPage.cleanedText` (450 KB) + `pageMetadata.previewText` (30 KB) consumes **~1.4 MB of BSON storage per PDF**.
   - On an M0 cluster (512 MB limit including indexes), **~300–350 uploaded PDFs across all students will completely fill the database!**
   - Removing `Document.extractedText` and `DocumentPage.rawText` reduces per-PDF BSON storage from ~1.4 MB to **~480 KB**, nearly **tripling** capacity on M0.
2. **Connection Pool & `autoIndex` Configuration (`server/src/config/database.ts:18–22`):**
   - Currently, `database.ts` connects with:
     ```ts
     await mongoose.connect(env.MONGODB_URI, {
       autoIndex: true,
       serverSelectionTimeoutMS: 5000,
       socketTimeoutMS: 45000,
     });
     ```
   - **Issues:**
     - `maxPoolSize` is not configured (Mongoose defaults to `100` per Node process). With separate API and Worker processes on Render + scaling instances, default pool sizes can quickly consume Atlas M0's 500-connection ceiling. Setting an explicit `maxPoolSize: 10` (configurable via env) is recommended.
     - `autoIndex: true` runs index builds automatically on every production boot. It should default to `env.NODE_ENV !== 'production'` (or an explicit `MONGODB_AUTO_INDEX` env flag).

---

## 9. Future 12-Feature Data Readiness Assessment

| # | Planned Feature | Readiness Status | Existing Models | What Exists Today | What Is Missing / Needs Adjustment |
|---|---|---|---|---|---|
| 1 | **AI Notes Maker** | **Ready** | `Note`, `AIJob`, `DocumentPage` | Complete schema (`noteType`, `content`, `keyPoints`, `definitions`, `formulas`, `pageReferences`, `sourceJobId`), background job worker, and CRUD endpoints. | Add `{ studentId: 1, documentId: 1, createdAt: -1 }` index; exclude full `content` from list endpoint or paginate. |
| 2 | **AI Summarizer** | **Ready** | `Summary`, `AIJob`, `DocumentPage` | Complete schema (`summaryType`, `content`, `keyTakeaways`, `pageReferences`, `sourceJobId`), background worker, and CRUD endpoints. | Add `{ studentId: 1, documentId: 1, createdAt: -1 }` index; paginate list endpoint. |
| 3 | **Mind Maps** | **Partially Ready** | `MindMap` (prototype in `NoteAndSummary.ts`) | `MindMap` schema defines `nodes` and `edges` embedded arrays. | Fix ownership field from `userId` to `studentId` (with `alias: 'userId'`), add `sourceJobId` partial unique index, add `'mindmap'` to `AIJob.jobType`, and build service/controller endpoints. |
| 4 | **Flashcards** | **Partially Ready** | `Flashcard` (prototype in `NoteAndSummary.ts`) | Individual card schema with SM-2 spaced repetition fields (`intervalDays`, `easeFactor`, `reviewCount`, `nextReviewDate`). | Fix `userId` -> `studentId`, add `sourceJobId` or a parent `FlashcardDeck` grouping model (currently cards only group by string `deckName`), and add `'flashcards'` to `AIJob.jobType`. |
| 5 | **AI Quiz Generator** | **Ready** | `Quiz`, `QuizAttempt`, `AIJob` | Full MCQ generation, page-range filtering, attempt grading, explanations, and score tracking. | Use atomic `$inc`/`$max` on `Quiz` attempt stats; add missing compound indexes on `Quiz` and `QuizAttempt`. |
| 6 | **Mock Tests** | **Partially Ready** | `Quiz`, `QuizAttempt` | `Quiz` and `QuizAttempt` support timed attempts (`timeSpentSeconds`, `status: 'in_progress' \| 'completed' \| 'abandoned'`). | Needs multi-section exam structure, negative marking rules (e.g., `-0.25` per wrong answer for SSC/UPSC), larger question counts (`numQuestions` currently restricted to enum `[5, 10, 15, 20]`), and server-enforced timer expiry. |
| 7 | **AI Study Tutor** | **Not Ready** | None | No chat session or message history models exist. | Requires `TutorSession` and `TutorMessage` collections (scoped by `studentId` and optional `documentId`) with token budget tracking. |
| 8 | **Study Planner** | **Not Ready** | `Student` (`dailyStudyGoal`, `targetExams`, `subjects`) | Only basic goal preferences on `Student`. | Requires `StudyPlan` / `StudyTask` / `StudyStreak` models to track scheduled study blocks, completion status, and exam target dates. |
| 9 | **Performance Analytics** | **Partially Ready** | `QuizAttempt`, `Document`, `Note`, `Summary` | `StudentController.getDashboardOverview` computes basic counts, average score, and last 10 quiz attempts. | Lacks topic/subject tagging on `QuizQuestion` and `QuizAttempt` for weak-area analysis, time-series aggregation indexes, and study-time tracking. |
| 10 | **Previous Year Questions (PYQs)** | **Not Ready** | None | No shared/curated question bank model exists (`Quiz` is strictly per-student and per-document). | Requires a shared/global `QuestionBank` or `PYQPaper` model (indexed by `examCode`, `year`, `subject`, `topic`) decoupled from single-student PDF uploads. |
| 11 | **Current Affairs** | **Not Ready** | None | No daily/monthly current affairs article or digest models exist. | Requires a `CurrentAffairsArticle` / `DailyDigest` collection (indexed by `publishedDate`, `category`, `examRelevance`). |
| 12 | **Personal Study Library** | **Ready** | `Document`, `Note`, `Summary`, `Quiz` | Unified storage of a student's uploaded PDFs and generated study artifacts. | Needs pagination on list endpoints, document-deletion unlinking policy (`documentId: null` instead of dangling refs), and search/filter indexes. |

---

## 10. Prioritized Recommendations

### P0 — Critical (Fix Before Production / Next Engineering Task)

#### P0-1: Eliminate Triple Extracted Text Storage in MongoDB (`Document.extractedText` & `DocumentPage.rawText`)
- **Problem:** Every PDF's text is stored 3 times in MongoDB (`Document.extractedText`, `DocumentPage.rawText`, `DocumentPage.cleanedText`).
- **Root Cause:** `DocumentProcessingService.processAndStoreDocument` persists full `extractedText` on `DocumentModel` and both `rawText` and `cleanedText` on `DocumentPage`.
- **Impact:** 3x BSON storage bloat on MongoDB Atlas M0 (exhausting 512 MB after ~300 PDFs) and high risk of hitting MongoDB's 16 MB BSON limit on `DocumentModel` for large books.
- **Recommended Solution:**
  1. Make `DocumentPage.cleanedText` the single source of truth in MongoDB.
  2. Stop writing `Document.extractedText` (set to `''` or remove field) and make `DocumentPage.rawText` optional/omitted during ingestion.
  3. Update `AIJobProcessorService` and any unit tests that rely on `Document.extractedText` without `DocumentPage` rows.
- **Files / Models Likely to Change:** `server/src/models/Document.ts`, `server/src/services/document.service.ts`, `server/src/services/aiJobProcessor.service.ts`, test fixtures in `server/tests/`.
- **Risks:** Synthetic unit tests that instantiate `DocumentModel` with `extractedText` without inserting `DocumentPage` documents will need a helper or fallback during test mode.
- **Tests Required:** Document upload/extraction tests, AI job processor grounding tests, and storage payload assertions.

#### P0-2: Fix Orphaned Records & Active Jobs on Document Deletion
- **Problem:** Deleting a `Document` leaves behind active/completed `AIJob` rows and dangling `documentId` references on `Note`, `Summary`, `Quiz`, and `QuizAttempt`.
- **Root Cause:** `DocumentProcessingService.deleteDocument` (`document.service.ts:304–327`) only deletes the PDF file, `DocumentPage` rows, and the `DocumentModel` record.
- **Impact:** In-flight `pending` `AIJob`s are claimed by workers and fail; `aijobs` accumulates orphaned job records; `Quiz.documentId` (currently `required: true`) points to a non-existent `Document`.
- **Recommended Solution:**
  1. Make `Quiz.documentId` optional/nullable (`default: null`) so generated quizzes survive source PDF deletion just like `Note` and `Summary`.
  2. In `DocumentProcessingService.deleteDocument(documentId, studentId)`:
     - Delete (or cancel) `AIJob` records for `{ documentId, studentId }`.
     - Unlink generated study artifacts (`Note.updateMany`, `Summary.updateMany`, `Quiz.updateMany`, `QuizAttempt.updateMany` with `{ documentId, studentId }, { $set: { documentId: null } }`).
- **Files / Models Likely to Change:** `server/src/services/document.service.ts`, `server/src/models/Quiz.ts`.
- **Risks:** Any frontend view assuming `quiz.documentId` is always non-null must handle `null` gracefully (just as Notes and Summaries already do).
- **Tests Required:** Integration test verifying that deleting a document cancels/removes its `AIJob`s and cleanly unlinks `documentId` on `Note`, `Summary`, `Quiz`, and `QuizAttempt` while preserving the student's study artifacts.

---

### P1 — High Priority (Performance, Schema Consistency & Security Hardening)

#### P1-1: Add Missing Compound Indexes and Remove Redundant Left-Prefix Indexes
- **Problem:** Dashboard overview (`QuizAttempt`) and document-filtered study artifact lists (`Note`, `Summary`, `Quiz`) trigger in-memory sorts, while 9 redundant single-field indexes waste Atlas RAM/storage.
- **Root Cause:** Field-level `index: true` declarations overlap with compound indexes, and several compound filters (`{ studentId, status, createdAt }`, `{ studentId, documentId, createdAt }`) were never indexed.
- **Impact:** Slow dashboard queries as `QuizAttempt` history grows; unnecessary index memory overhead on Atlas M0.
- **Recommended Solution:**
  - Add `{ studentId: 1, status: 1, createdAt: -1 }` and `{ studentId: 1, createdAt: -1 }` to `QuizAttempt`.
  - Add `{ studentId: 1, documentId: 1, createdAt: -1 }` to `Note`, `Summary`, and `Quiz` (replacing `{ studentId: 1, documentId: 1 }` on `Quiz`).
  - Remove redundant single-field `index: true` declarations that are left-prefixes of compound indexes, and remove the duplicate `studentSchema.index({ email: 1 })`.
- **Files / Models Likely to Change:** `server/src/models/Student.ts`, `server/src/models/Document.ts`, `server/src/models/NoteAndSummary.ts`, `server/src/models/Quiz.ts`, `server/src/models/AIJob.ts`.
- **Risks:** Low; query semantics are unchanged.
- **Tests Required:** Schema index inspection tests verifying expected compound indexes exist and no duplicate index warnings are emitted by Mongoose.

#### P1-2: Fix `MindMap` & `Flashcard` Ownership Field (`userId` -> `studentId`) and Legacy Language Enums
- **Problem:** `MindMap` and `Flashcard` in `server/src/models/NoteAndSummary.ts` use `userId` as the physical BSON field instead of `studentId`, and `Student`, `Note`, `Summary`, `MindMap`, and `Flashcard` still contain `'Kannada'` / `'kn'` language enums.
- **Root Cause:** Prototype models were written before `studentId` standardization and English-only enforcement.
- **Impact:** Wiring up Mind Maps or Flashcards will cause silent ownership query bugs (`{ studentId }` vs `{ userId }`).
- **Recommended Solution:** Standardize `MindMap` and `Flashcard` to `studentId` (with `alias: 'userId'`) and restrict language enums to English (`'English'` / `'en'`).
- **Files / Models Likely to Change:** `server/src/models/NoteAndSummary.ts`, `server/src/models/Student.ts`.
- **Risks:** None (no production records exist for `MindMap` or `Flashcard`).
- **Tests Required:** Unit tests for `MindMap` and `Flashcard` ownership querying via `studentId`.

#### P1-3: Harden `Student.password` (`select: false`) and Atomic `Quiz` Score Updates
- **Problem:** `Student.password` is loaded into `req.student` on every authenticated request; `AIController.submitQuizAttempt` updates `totalAttemptsCount` and `highestScore` via non-atomic read-modify-write.
- **Root Cause:** Missing `select: false` on `studentSchema.password` (`Student.ts:31`) and manual property mutation in `ai.controller.ts:712–716`.
- **Impact:** Defense-in-depth risk of accidental password hash serialization; race condition on concurrent quiz submissions.
- **Recommended Solution:**
  - Set `select: false` on `Student.password` and explicitly add `.select('+password')` in `AuthController.login`.
  - Replace `quiz.save()` in `submitQuizAttempt` with `Quiz.findOneAndUpdate({ _id: quiz._id, studentId: student._id }, { $inc: { totalAttemptsCount: 1 }, $max: { highestScore: scorePercentage } }, { new: true })`.
  - Scope `QuizAttempt.deleteMany({ quizId: id, studentId: student._id })` in `AIController.deleteQuiz`.
- **Files / Models Likely to Change:** `server/src/models/Student.ts`, `server/src/controllers/auth.controller.ts`, `server/src/controllers/ai.controller.ts`.
- **Risks:** Any test querying `Student.findOne()` and asserting `student.password` directly will need `.select('+password')`.
- **Tests Required:** Auth login/registration tests and concurrent quiz attempt submission tests.

---

### P2 — Medium Priority (Scalability & Operational Hygiene)

#### P2-1: Add Pagination & Lightweight Projections to List Endpoints
- **Problem:** `listDocuments`, `listNotes`, `listSummaries`, `listQuizzes`, and `listQuizAttempts` return unbounded arrays, and `listNotes`/`listSummaries` include full markdown `content`.
- **Recommended Solution:** Add optional `?page=&limit=` pagination (defaulting to a safe cap such as `50` or `100`) while keeping backward-compatible response envelopes for the frontend.

#### P2-2: Configure Connection Pool Limits (`maxPoolSize`) and Conditional `autoIndex` in `database.ts`
- **Problem:** `server/src/config/database.ts` leaves `maxPoolSize` at the default (`100`) and forces `autoIndex: true` in all environments.
- **Recommended Solution:** Configure `maxPoolSize: env.MONGODB_MAX_POOL_SIZE` (default `10`) and set `autoIndex: env.NODE_ENV !== 'production'`.

#### P2-3: Add TTL Cleanup Policy for Terminal `AIJob` Records
- **Problem:** Completed and failed `AIJob` documents accumulate indefinitely in `aijobs`.
- **Recommended Solution:** Add a TTL index on `completedAt` (e.g., 30 days retention for completed/failed jobs) or a scheduled cleanup routine, since `Note`/`Summary`/`Quiz` artifacts are already permanently persisted in their own collections.

---

### P3 — Later (Future Feature Expansion)

#### P3-1: Introduce Dedicated Schemas for Mock Tests, AI Tutor, Study Planner, PYQs, and Current Affairs
- When implementing Features 6–11, introduce dedicated collections (`TutorSession`, `TutorMessage`, `StudyPlan`, `QuestionBank`, `CurrentAffairsArticle`) rather than overloading `Quiz` or `Note`.

---

## 11. Risks and Limitations

1. **Read-Only Audit Scope:** This audit inspected the static codebase, Mongoose schemas, and test suite without querying a live production MongoDB Atlas cluster.
2. **Local Disk vs. Cloud Storage Transition:** Currently, `DocumentProcessingService` writes PDFs to `uploads/documents/` even though nothing reads the PDF from disk after text extraction. Until Cloudflare R2 is integrated (or if PDFs are only needed transiently during extraction unless an in-browser PDF viewer is added), local disk writes remain ephemeral on Render.

---

## 12. Suggested Implementation Order

1. **Step 1 (Schema & Security Quick Wins — P1-2, P1-3, P2-2):**
   - Standardize `MindMap` & `Flashcard` `studentId`, add `select: false` to `Student.password` (`.select('+password')` in login), make `Quiz` attempt counter updates atomic (`$inc`/`$max`), and tune `database.ts` (`maxPoolSize`, conditional `autoIndex`).
2. **Step 2 (Index Optimization — P1-1):**
   - Add the missing compound sort indexes on `QuizAttempt`, `Quiz`, `Note`, and `Summary`, and remove the 9 redundant left-prefix single-field indexes.
3. **Step 3 (Document Deletion Lifecycle — P0-2):**
   - Update `DocumentProcessingService.deleteDocument` to cancel/delete associated `AIJob` records and cleanly unlink `documentId` (`null`) on `Note`, `Summary`, `Quiz`, and `QuizAttempt`.
4. **Step 4 (Eliminate Duplicate Text Storage — P0-1):**
   - Consolidate on `DocumentPage.cleanedText`, stop persisting full `Document.extractedText` and `DocumentPage.rawText`, and update test helpers accordingly.
