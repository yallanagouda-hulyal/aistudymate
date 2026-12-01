# AI StudyMate — Feature 4: AI Flashcards
## Task 4A: Codebase Inspection & Architecture Blueprint

> **Status:** Architecture Proposal & Inspection Complete (Awaiting User Approval)  
> **Author:** Antigravity Architect  
> **Baseline Commit:** `bb9f18b` (Task 1K Hardened Baseline)  
> **Scope:** Feature 4 — AI Flashcards & Spaced Repetition Engine  

---

## 1. Executive Summary

Feature 4 introduces an AI-powered Flashcards and Spaced Repetition System into the AI StudyMate learning platform. Competitive examination aspirants (SSC, UPSC, Banking, Defence, State PSC) require active recall and spaced interval revision to convert complex syllabus material into durable long-term memory.

This document presents a comprehensive codebase audit of the existing flashcard artifacts, provides a gap analysis of missing backend and frontend layers, and specifies the complete end-to-end architecture for:
1. **PDF-Grounded AI Flashcard Generation:** Automatically creating high-yield concept question-answer pairs with verified source page citations.
2. **Topic & Chapter Deck Organization:** Categorizing flashcards into structured decks mapped to documents, chapters, or exam focus areas.
3. **Interactive 3D Active Recall Viewer:** Presenting question prompts on card fronts with 3D flip interaction to reveal answers, explanations, and citation badges.
4. **Modified SuperMemo-2 (SM-2) Spaced Repetition Algorithm:** Scheduling daily revision intervals based on student recall ratings (*Again*, *Hard*, *Good*, *Easy*).
5. **Daily Revision Queue & Progress Tracking:** Delivering daily revision sessions, tracking retention rates, and maintaining study streaks.

---

## 2. Existing Codebase Audit

An exhaustive inspection of the current repository revealed the following state:

### 2.1 Database Model (`server/src/models/NoteAndSummary.ts`)
* **Status:** Partially defined initial schema; dormant and unused by runtime routes.
* **Current Fields in `IFlashcard` & `flashcardSchema`:**
  * `studentId`: Schema.Types.ObjectId (canonical BSON field with `userId` virtual alias, ref `'Student'`).
  * `documentId`: Schema.Types.ObjectId (nullable, ref `'Document'`).
  * `deckName`: String (required, trimmed, indexed).
  * `frontQuestion`: String (required).
  * `backAnswer`: String (required).
  * `explanation`: String (optional).
  * `language`: `'en'` (enforced English-only enum).
  * `difficulty`: `'easy' | 'medium' | 'hard'` (default: `'medium'`).
  * `intervalDays`: Number (default: `1`).
  * `easeFactor`: Number (default: `2.5`).
  * `reviewCount`: Number (default: `0`).
  * `nextReviewDate`: Date (default: `Date.now`, indexed).
  * `lastReviewedAt`: Date (optional).
  * Timestamps: `createdAt`, `updatedAt`.
  * Indexes: `{ studentId: 1, nextReviewDate: 1 }` and `{ studentId: 1, createdAt: -1 }`.
* **Preservation & Reusability:**
  * The existing schema was hardened during Task 1K (`bb9f18b`) and verified in `server/src/tests/schema-security.test.ts`.
  * The fields `studentId`, `deckName`, `easeFactor`, `intervalDays`, `nextReviewDate`, and `language` can be 100% reused and safely extended without breaking existing migrations or test suites.

### 2.2 Background Job Queue (`server/src/models/AIJob.ts` & `aiJobProcessor.service.ts`)
* **Status:** Missing flashcard support.
* **Observations:**
  * `AIJobType` union only contains `'notes' | 'summary' | 'quiz' | 'mindmap'`.
  * `aiJobSchema` enum in `server/src/models/AIJob.ts` does not include `'flashcards'`.
  * `AIJobProcessorService.runClaimedJobInternal()` lacks a dispatch branch for flashcards; any submitted flashcard job currently reaches line 1188: `throw new Error('Unsupported AI job type: ...')`.
  * `AIJobProcessorService` lease renewal, heartbeat (30s), stale recovery, and document-deletion rollback protections are robust and will be fully inherited once the flashcard branch is added.

### 2.3 AI Provider (`server/src/services/aiProvider.service.ts`)
* **Status:** Completely missing flashcard generation.
* **Observations:**
  * Contains generators for Notes (`generateNotes`), Summaries (`generateSummary`), Quizzes (`generateQuiz`), and Mind Maps (`generateMindMap`).
  * Zero Zod schemas exist for flashcard validation.
  * No `generateFlashcards()` or `generateMockFlashcards()` functions exist.
  * Must be added with strict English-only enforcement, zero-fabrication page citations, and deterministic offline mock support.

### 2.4 Controllers, Routes & Validators
* **Status:** Completely missing.
* **Observations:**
  * `server/src/routes/ai.routes.ts`: Has endpoints for notes, summaries, quizzes, mindmaps, and job polling; zero flashcard endpoints.
  * `server/src/controllers/ai.controller.ts`: Zero flashcard controller methods.
  * `server/src/validators/ai.validator.ts`: Zero flashcard request validation schemas.

### 2.5 Frontend Pages, Components & Types
* **Status:** Placeholder / Coming Soon state.
* **Observations:**
  * `client/src/App.tsx` (line 91): Route `/dashboard/flashcards` renders `<ComingSoonWorkspacePage moduleKey="flashcards" />`.
  * `client/src/components/dashboard/DashboardLayout.tsx` (line 104): Sidebar item `flashcards` has `isAvailable: false`.
  * `client/src/components/workspace/WorkspaceNavigation.tsx`: `WorkspaceTab` union does not include `'flashcards'`.
  * `client/src/types/ai.ts`: Has zero flashcard interfaces.
  * `client/src/services/aiApi.ts`: Zero flashcard API methods.
  * No card viewer, 3D flip card, deck overview, or revision session components exist in `client/src/components/`.

---

## 3. Gap Analysis Matrix

| Capability | Current State | Required State | Task Phase |
| :--- | :--- | :--- | :--- |
| **Model Fields** | Basic `IFlashcard` with `intervalDays`, `easeFactor` | Add `repetition`, `lapses`, `state`, `lastRating`, `isBookmarked`, `sourceJobId`, `pageReferences`, `chapter`, `topic` | Task 4B |
| **Review History** | Single `lastReviewedAt` field | Dedicated `FlashcardReviewLog` model for daily revision statistics and retention analytics | Task 4B |
| **AI Job Enum** | `'notes' \| 'summary' \| 'quiz' \| 'mindmap'` | Add `'flashcards'` to `AIJobType` and schema enum | Task 4B |
| **Worker Dispatch** | Throws `Unsupported AI job type` | Complete asynchronous execution with document-deletion safety and idempotent persistence | Task 4B |
| **AI Provider** | None | Zod schema + Gemini structured JSON generation + deterministic mock generator | Task 4B |
| **REST Endpoints** | None | 8 endpoints (`generate`, `list`, `decks`, `due`, `getById`, `update`, `review`, `delete`) | Task 4B |
| **SM-2 Algorithm** | Static defaults (`2.5`, `1`) | Fully implemented SM-2 calculation engine (`Again`, `Hard`, `Good`, `Easy`) | Task 4B |
| **Interactive Viewer** | None | 3D SVG/CSS flip card component with keyboard shortcuts and citation chips | Task 4C |
| **Study Session UI**| None | Daily revision player with progress bar, streak counter, and completion summary | Task 4C |
| **Decks Library** | Placeholder | Standalone `AIFlashcardsPage.tsx` with deck cards, filter tabs, search, and generation modal | Task 4D |
| **Workspace Modal** | None | Tab `'flashcards'` inside `StudyWorkspaceModal.tsx` filtered by active PDF document | Task 4D |

---

## 4. Student Experience Specification

### 4.1 Generation Workflow
1. **Document Selection:** Student chooses an uploaded study document from their library.
2. **Configuration Modal:**
   * **Scope:** Entire Document, Specific Chapter/Topic, or Custom Page Range (e.g. pages 1–15).
   * **Target Card Count:** 10, 15, 20, or 25 cards.
   * **Deck Title:** Auto-suggested (e.g., `Indian Polity: Fundamental Rights`) or custom editable.
   * **Difficulty Mix:** Mixed (balanced), Focus on Hard concepts, or Foundational.
   * **Custom Prompt Focus (Optional):** E.g. *"Focus on constitutional articles, landmark Supreme Court cases, and amendment years."*
3. **Background Job Queue:**
   * Instant submission returning HTTP `202 Accepted` with a tracking job ID.
   * Modal shows real-time progress (`pending` -> `processing (50%)` -> `processing (80%)` -> `completed`).
   * 5-minute polling window with automatic completion recovery (identical to Feature 3 reliability pattern).

### 4.2 Active Recall & Card Flip Interaction
* **Front Face:**
  * Category / Deck tag and Difficulty badge (*Easy*, *Medium*, *Hard*).
  * Card index counter (e.g. `Card 4 of 20`).
  * Primary Question or Conceptual Prompt in clear, readable typography.
  * Subtle "Flip to reveal answer" hint (or press `Space`/`Enter`).
  * Bookmark icon button.
* **Back Face:**
  * Complete, accurate Answer.
  * In-depth Conceptual Explanation.
  * Source Page Badges (e.g., `📄 Page 4, 5`). Clicking badge opens PDF Reader directly at that page.
  * Four Review Rating Buttons with expected next-review intervals:
    1. **Again (1):** `< 1 day` (Red/Rose)
    2. **Hard (2):** `1–2 days` (Amber/Orange)
    3. **Good (3):** `4–6 days` (Blue/Brand)
    4. **Easy (4):** `8–14 days` (Emerald/Green)
* **Accessibility:** Full keyboard navigation (`Space` = Flip, `1` = Again, `2` = Hard, `3` = Good, `4` = Easy, `B` = Bookmark, `Left`/`Right` = Navigate).

### 4.3 Daily Revision Session
* The dashboard displays a **"Daily Revision Ready"** banner indicating due cards across all decks.
* Starting a revision session loads all cards where `nextReviewDate <= Date.now()`.
* End-of-session screen presents:
  * Cards reviewed count.
  * Retention accuracy score (% rated Good or Easy).
  * Learning state breakdown (New, Learning, Review, Mastered).
  * Next revision schedule summary.

### 4.4 Card & Deck Management
* Edit Card Modal: Students can update the front question, back answer, or explanation.
* Delete Card & Delete Deck actions with confirmation dialogs.
* Bookmark filter to quickly review flagged high-priority cards before an exam.

---

## 5. Spaced Repetition Engine (Modified SuperMemo-2 / SM-2)

The spaced repetition system adapts the established SuperMemo-2 (SM-2) algorithm optimized for competitive examination study cycles:

### 5.1 Card States
Each card occupies one of four learning states:
* `new`: Never reviewed by the student.
* `learning`: Undergoing initial recall acquisition (repetition count < 2).
* `review`: Graduated to long-term memory maintenance (repetition count >= 2).
* `relearning`: Failed during a review session; undergoing re-acquisition.

### 5.2 Recall Rating Options

| Rating | Name | Meaning | SM-2 Grade ($q$) | Next Interval Effect | Ease Factor ($EF$) Effect |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **1** | **Again** | Complete blackout / incorrect recall | $q = 1$ | Reset interval to 1 day; increment lapses | $EF \leftarrow \max(1.3, EF - 0.20)$ |
| **2** | **Hard** | Correct recall with serious hesitation | $q = 3$ | $I \leftarrow \max(1, \text{round}(I \times 1.2))$ | $EF \leftarrow \max(1.3, EF - 0.15)$ |
| **3** | **Good** | Correct recall after reasonable delay | $q = 4$ | If $n=0 \to 1$, if $n=1 \to 6$, else $I \leftarrow \text{round}(I \times EF)$ | $EF$ unchanged ($\pm 0.00$) |
| **4** | **Easy** | Immediate, confident recall | $q = 5$ | If $n=0 \to 4$, if $n=1 \to 10$, else $I \leftarrow \text{round}(I \times EF \times 1.3)$ | $EF \leftarrow \min(3.0, EF + 0.15)$ |

### 5.3 Mathematical Specification

Given current values:
* Ease Factor $EF \in [1.3, 3.0]$ (initial default: $2.5$)
* Repetition count $n \ge 0$ (consecutive successful reviews)
* Current interval in days $I \ge 1$

Upon student review with rating $r \in \{1, 2, 3, 4\}$:

1. **If $r = 1$ (Again):**
   $$\begin{aligned}
   n' &= 0 \\
   I' &= 1 \\
   EF' &= \max(1.3, EF - 0.20) \\
   \text{lapses}' &= \text{lapses} + 1 \\
   \text{state}' &= \text{relearning}
   \end{aligned}$$

2. **If $r = 2$ (Hard):**
   $$\begin{aligned}
   n' &= n + 1 \\
   I' &= \begin{cases} 1 & \text{if } n = 0 \\ 2 & \text{if } n = 1 \\ \max(I + 1, \text{round}(I \times 1.2)) & \text{if } n \ge 2 \end{cases} \\
   EF' &= \max(1.3, EF - 0.15) \\
   \text{state}' &= \begin{cases} \text{learning} & \text{if } n' < 2 \\ \text{review} & \text{if } n' \ge 2 \end{cases}
   \end{aligned}$$

3. **If $r = 3$ (Good):**
   $$\begin{aligned}
   n' &= n + 1 \\
   I' &= \begin{cases} 1 & \text{if } n = 0 \\ 6 & \text{if } n = 1 \\ \text{round}(I \times EF) & \text{if } n \ge 2 \end{cases} \\
   EF' &= EF \\
   \text{state}' &= \begin{cases} \text{learning} & \text{if } n' < 2 \\ \text{review} & \text{if } n' \ge 2 \end{cases}
   \end{aligned}$$

4. **If $r = 4$ (Easy):**
   $$\begin{aligned}
   n' &= n + 1 \\
   I' &= \begin{cases} 4 & \text{if } n = 0 \\ 10 & \text{if } n = 1 \\ \text{round}(I \times EF \times 1.3) & \text{if } n \ge 2 \end{cases} \\
   EF' &= \min(3.0, EF + 0.15) \\
   \text{state}' &= \text{review}
   \end{aligned}$$

5. **Schedule Next Review Timestamp:**
   $$\text{nextReviewDate}' = \text{now} + (I' \times 86,400,000 \text{ ms})$$

---

## 6. Proposed Database Architecture

### 6.1 Extended `IFlashcard` Model (`server/src/models/NoteAndSummary.ts`)

```typescript
export type FlashcardDifficulty = 'easy' | 'medium' | 'hard';
export type FlashcardState = 'new' | 'learning' | 'review' | 'relearning';
export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';

export interface IFlashcard extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId; // Virtual compatibility alias
  documentId?: mongoose.Types.ObjectId | null;
  sourceJobId?: mongoose.Types.ObjectId | null;
  
  // Categorization
  deckName: string;
  chapter?: string;
  topic?: string;
  
  // Card Content
  frontQuestion: string;
  backAnswer: string;
  explanation?: string;
  language: 'en';
  difficulty: FlashcardDifficulty;
  pageReferences: number[];
  sourcePageReferences: number[];
  
  // Spaced Repetition (SM-2) Tracking
  intervalDays: number;
  easeFactor: number;
  repetition: number;
  reviewCount: number;
  lapses: number;
  state: FlashcardState;
  nextReviewDate: Date;
  lastReviewedAt?: Date;
  lastRating?: FlashcardRating;
  
  // Customization & Bookmarks
  isBookmarked: boolean;
  isUserEdited: boolean;
  
  createdAt: Date;
  updatedAt: Date;
}
```

### 6.2 Flashcard Review Log Model (`server/src/models/FlashcardReviewLog.ts`)

To support learning analytics, daily revision session history, and retention rate calculation:

```typescript
export interface IFlashcardReviewLog extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  flashcardId: mongoose.Types.ObjectId;
  deckName: string;
  documentId?: mongoose.Types.ObjectId | null;
  rating: FlashcardRating;
  ratingNumeric: number; // 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
  previousIntervalDays: number;
  newIntervalDays: number;
  previousEaseFactor: number;
  newEaseFactor: number;
  reviewDurationSeconds: number;
  reviewedAt: Date;
}
```

### 6.3 Database Indexes Strategy

```typescript
// Fast lookup of due cards for daily revision sessions
flashcardSchema.index({ studentId: 1, nextReviewDate: 1 });

// Deck-level filtering and grouping
flashcardSchema.index({ studentId: 1, deckName: 1 });

// Document workspace tab queries
flashcardSchema.index({ studentId: 1, documentId: 1 });

// Fast bookmark retrieval
flashcardSchema.index({ studentId: 1, isBookmarked: 1 });

// Idempotent background worker persistence
flashcardSchema.index({ sourceJobId: 1 }, { sparse: true });

// Review log indexing for daily analytics & streaks
reviewLogSchema.index({ studentId: 1, reviewedAt: -1 });
reviewLogSchema.index({ studentId: 1, flashcardId: 1 });
```

---

## 7. AI Generation Pipeline & Prompt Engineering

### 7.1 Structured Output Zod Schema (`server/src/services/aiProvider.service.ts`)

```typescript
export const AIFlashcardItemSchema = z.object({
  frontQuestion: z.string().trim().min(5, 'Question must be at least 5 characters').max(500),
  backAnswer: z.string().trim().min(3, 'Answer must be at least 3 characters').max(1000),
  explanation: z.string().trim().max(1500).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  topic: z.string().trim().max(100).optional(),
  pageReferences: z.array(z.number().int().min(1)).default([]),
});

export const AIFlashcardsOutputSchema = z.object({
  deckName: z.string().trim().min(3).max(150),
  targetExam: z.string().trim().max(100).optional(),
  flashcards: z.array(AIFlashcardItemSchema).min(3, 'Must generate at least 3 flashcards').max(50),
  sourcePageReferences: z.array(z.number().int().min(1)).default([]),
});
```

### 7.2 Strict Grounding & Zero-Fabrication Rules
1. **Source Grounding:** Cards must be derived exclusively from the provided `DocumentPage.cleanedText` chunks.
2. **Citation Validation:** Every number in `pageReferences` must strictly exist within the requested input pages. Any hallucinated page number is rejected or stripped.
3. **Question Formulation:** High-yield exam focus:
   * Constitutional articles, statutory provisions, key definitions.
   * Distinction between similar concepts (e.g., *Ordinary Bill vs Money Bill*).
   * Landmark judgments, historical events, scientific laws, formula applications.
4. **No Triviality:** Front questions must test comprehension and recall rather than yes/no trivia.
5. **Deduplication:** Questions within a batch must have distinct conceptual targets (no identical or overlapping question stems).

### 7.3 Gemini Configuration & Timeout Budget
* **Model:** Gemini 2.5 Flash (`gemini-2.5-flash`).
* **Provider Timeout:** `AIProviderService.FLASHCARD_PROVIDER_TIMEOUT_MS = 120000` (120 seconds).
* **Worker Lease:** 180 seconds with 30-second heartbeat renewal.

---

## 8. REST API Specification

All endpoints require student authentication (`authenticateStudent` middleware) and rate limiting.

### 8.1 Endpoint Catalog

```
POST   /api/ai/flashcards/generate       -> Queue AI generation job (returns 202)
GET    /api/ai/flashcards                -> List cards with filters (deck, doc, bookmark, difficulty)
GET    /api/ai/flashcards/decks          -> List all decks with aggregate stats (total, due, learned)
GET    /api/ai/flashcards/due            -> Get cards due for review today (daily revision queue)
GET    /api/ai/flashcards/:id            -> Get a single flashcard by ID
PATCH  /api/ai/flashcards/:id            -> Edit card content (question, answer, explanation, bookmark)
POST   /api/ai/flashcards/:id/review     -> Submit review rating (Again, Hard, Good, Easy) -> update SM-2
DELETE /api/ai/flashcards/:id            -> Delete a single flashcard
DELETE /api/ai/flashcards/decks/:deckName-> Delete an entire deck of flashcards
```

### 8.2 Key Request & Response Payloads

#### `POST /api/ai/flashcards/generate`
```json
{
  "documentId": "6afc82ed23816dc9a6fe3b7c",
  "deckName": "Indian Polity: Part III Fundamental Rights",
  "cardCount": 15,
  "difficulty": "mixed",
  "pageRange": { "startPage": 1, "endPage": 10 },
  "customFocus": "Focus on Articles 14 to 32 and landmark constitutional cases."
}
```
**Response (`202 Accepted`):**
```json
{
  "success": true,
  "message": "AI Flashcards generation job queued successfully.",
  "data": {
    "job": {
      "_id": "6afc8512398418ab28c91102",
      "jobType": "flashcards",
      "status": "pending",
      "progressPercentage": 0
    },
    "isDuplicate": false
  }
}
```

#### `POST /api/ai/flashcards/:id/review`
```json
{
  "rating": "good",
  "reviewDurationSeconds": 8
}
```
**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Card review recorded successfully.",
  "data": {
    "flashcardId": "6afc8512398418ab28c91199",
    "rating": "good",
    "repetition": 2,
    "intervalDays": 6,
    "easeFactor": 2.5,
    "state": "review",
    "nextReviewDate": "2026-11-23T16:50:00.000Z"
  }
}
```

---

## 9. Frontend Architecture

### 9.1 Component Hierarchy

```
client/src/
├── pages/
│   └── dashboard/
│       └── AIFlashcardsPage.tsx              # Standalone Flashcards feature page
├── components/
│   ├── flashcard/
│   │   ├── FlashcardDeckCard.tsx             # Deck card tile showing progress ring & due count
│   │   ├── FlashcardViewer.tsx               # 3D Flip Card presentation component
│   │   ├── FlashcardStudySession.tsx         # Active review session manager with progress bar
│   │   ├── FlashcardGeneratorModal.tsx       # AI generation settings & polling modal
│   │   ├── FlashcardEditModal.tsx            # Manual card editor dialog
│   │   └── FlashcardListTable.tsx            # Table/grid list of cards with search & bulk actions
│   └── workspace/
│       └── WorkspaceNavigation.tsx           # Register 'flashcards' tab
└── types/
    └── ai.ts                                 # Flashcard TypeScript interfaces & request schemas
```

### 9.2 CSS 3D Card Flip Implementation
Smooth 3D perspective transforms without layout reflow:
* Container: `perspective: 1000px;`
* Inner wrapper: `transform-style: preserve-3d; transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);`
* Front & Back faces: `backface-visibility: hidden; position: absolute; inset: 0;`
* Flipped state: `transform: rotateY(180deg);`

---

## 10. Security, Isolation & AI Usage Governance

1. **Student Ownership Isolation:** All queries strictly filter by authenticated `studentId` from JWT session. No student can read, review, or delete another student's flashcards.
2. **Safe Virtual Aliasing:** Consistent with Task 1K architecture, `userId` is exposed as a virtual getter for backward compatibility while physical BSON documents store `studentId`.
3. **Daily AI Quota:** Job submissions enforce `env.DAILY_AI_JOB_LIMIT` across all AI features.
4. **Document Deletion Protection:** If a document is deleted while a flashcard generation job is in flight, the background worker safely cancels the job and rolls back any orphaned cards.
5. **Strict English Validation:** Schemas reject non-Latin scripts to maintain platform compliance.

---

## 11. Phased Implementation Roadmap

```
Task 4A: Codebase Inspection & Architecture Plan (THIS TASK)
└── Audit existing schema, design SM-2 engine, Zod schemas, API endpoints, and component hierarchy.

Task 4B: Backend Foundation, SM-2 Engine & AI Generation Engine
├── Extend IFlashcard model & FlashcardReviewLog schema.
├── Implement calculateSM2ReviewSchedule utility with full edge case coverage.
├── Implement AIProviderService.generateFlashcards & deterministic mock generator.
├── Integrate 'flashcards' AIJobType in AIJobProcessorService with document deletion protection.
├── Implement AIController flashcard endpoints and ai.validator.ts schemas.
└── Comprehensive backend test suite (server/src/tests/flashcard.test.ts) covering 15+ scenarios.

Task 4C: Interactive 3D Flashcard Viewer & Study Session Component
├── Build FlashcardViewer.tsx with 3D CSS flip animations and keyboard accessibility.
├── Build FlashcardStudySession.tsx with SM-2 rating buttons, timer, and streak counters.
├── Add source citation navigation to PDF viewer.
└── Comprehensive frontend component test suite.

Task 4D: Full Workspace Integration, Decks Library & End-to-End Verification
├── Build standalone AIFlashcardsPage.tsx with decks overview, filters, and generator modal.
├── Connect 'flashcards' tab in StudyWorkspaceModal.tsx and WorkspaceNavigation.tsx.
├── Enable Flashcards sidebar navigation link in DashboardLayout.tsx.
├── Integration test suite verifying generation, deck aggregation, and daily revision flow.
└── Production builds (client + server) verification.
```

---

## 12. Verification & Test Plan (Target: 15+ Scenarios)

The backend test suite (`server/src/tests/flashcard.test.ts`) will verify:
1. `IFlashcard` model enforces canonical `studentId` in BSON, virtual `userId` alias, and required defaults.
2. Zod validation rejects invalid generation payloads (out-of-bounds page ranges, negative card counts).
3. `AIProviderService.generateFlashcards` produces valid schema-compliant cards with questions, answers, and difficulty.
4. Zero-fabrication citation rule: page citations strictly fall within requested PDF page range.
5. Deterministic mock flashcard generator produces realistic grounded cards during offline test mode.
6. SM-2 calculation engine: Rating 1 (*Again*) resets repetition to 0, interval to 1, and decreases ease factor.
7. SM-2 calculation engine: Rating 2 (*Hard*) increases repetition and applies 1.2x conservative interval multiplier.
8. SM-2 calculation engine: Rating 3 (*Good*) scales interval by current ease factor ($I \times EF$).
9. SM-2 calculation engine: Rating 4 (*Easy*) scales interval by bonus ($I \times EF \times 1.3$) and increases ease factor.
10. Background worker retries are idempotent: `sourceJobId` prevents duplicate flashcard creation.
11. Document deletion during card generation cancels the job safely and rolls back persisted cards.
12. Student ownership isolation: Student B cannot read, review, edit, or delete Student A's flashcards (returns 404).
13. Decks aggregation endpoint returns accurate counts (`totalCards`, `dueCards`, `newCards`, `masteredCards`).
14. Daily revision queue (`/due`) correctly returns only cards where `nextReviewDate <= Date.now()`.
15. Card edit and bookmark toggle endpoints update BSON records atomically without altering SM-2 schedule.

---

## 13. Conclusion

The existing Flashcard data model provides a solid, hardened foundation with `studentId` canonical storage and basic SM-2 fields. By implementing the missing AI generation pipeline, the SM-2 mathematical transition engine, and the modern 3D flip frontend, AI StudyMate will deliver a world-class active recall experience for Indian competitive exam aspirants.

**Recommendation:** Proceed to **Task 4B — Backend Foundation, SM-2 Engine & AI Generation Engine** upon review and approval of this architectural plan.
