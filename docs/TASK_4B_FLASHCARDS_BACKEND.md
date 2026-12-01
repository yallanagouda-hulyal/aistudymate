# AI StudyMate — Feature 4: AI Flashcards
## Task 4B: Backend Foundation, SM-2 Engine & AI Generation Engine

> **Status:** Implementation Complete & Fully Verified  
> **Author:** Antigravity Backend & AI Engineer  
> **Baseline Commit:** `bb9f18b` (Task 1K Hardened Baseline)  
> **Test Coverage:** 16 / 16 Scenarios Passed (100%)  
> **Build Status:** Both Client and Server Production Builds Passing Cleanly (0 errors)  

---

## 1. Executive Summary

Task 4B establishes the complete backend infrastructure for **Feature 4: AI Flashcards & Spaced Repetition System**. It delivers:
1. **Extended `IFlashcard` Model:** Preserves canonical `studentId` ownership, BSON validation, and adds learning state (`new`, `learning`, `review`, `relearning`), consecutive repetition tracking, lapse counters, bookmarks, and verified source citations.
2. **Dedicated `FlashcardReviewLog` Model:** Tracks the full review history of every card, capturing state transitions, interval growth, ease factor changes, review duration, and submission idempotency.
3. **Deterministic SM-2 Scheduling Engine (`SpacedRepetitionService`):** Implements the modified SuperMemo-2 spaced repetition algorithm with four recall ratings (*Again*, *Hard*, *Good*, *Easy*), ease factor clamping ($[1.3, 3.0]$), and UTC date math.
4. **Gemini AI Flashcard Generator (`AIProviderService`):** Supports document, chapter, topic, and page-range flashcard generation with Zod validation, zero-fabrication citation grounding, strict English-only enforcement, and a 120-second provider timeout.
5. **Background Worker Integration (`AIJobProcessorService`):** Expands `AIJobType` to include `'flashcards'`, inheriting distributed job leasing, 30s heartbeat renewals, stale recovery, concurrent document-deletion protection, and idempotent persistence.
6. **Complete REST API Suite:** 8 authenticated endpoints in `AIController` covering generation, deck aggregation, due-card retrieval, review submission with idempotency protection, manual card editing, and deck deletion.
7. **Comprehensive Test Suite:** 16 verification scenarios in `server/src/tests/flashcard.test.ts`.

---

## 2. Schema Changes & Models

### 2.1 Extended `IFlashcard` Model (`server/src/models/NoteAndSummary.ts`)

```typescript
export type FlashcardDifficulty = 'easy' | 'medium' | 'hard';
export type FlashcardState = 'new' | 'learning' | 'review' | 'relearning';
export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';

export interface IFlashcard extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId; // Virtual getter for backward compatibility
  documentId?: mongoose.Types.ObjectId | null;
  sourceJobId?: mongoose.Types.ObjectId | null;
  deckName: string;
  chapter?: string;
  topic?: string;
  frontQuestion: string;
  backAnswer: string;
  explanation?: string;
  language: 'en';
  difficulty: FlashcardDifficulty;
  pageReferences: number[];
  sourcePageReferences: number[];
  intervalDays: number;
  easeFactor: number;
  repetition: number;
  reviewCount: number;
  lapses: number;
  state: FlashcardState;
  nextReviewDate: Date;
  lastReviewedAt?: Date;
  lastRating?: FlashcardRating | null;
  isBookmarked: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Indexes Applied:
- `{ studentId: 1, nextReviewDate: 1 }` (Due-card revision queue)
- `{ studentId: 1, createdAt: -1 }` (Recent cards)
- `{ studentId: 1, deckName: 1 }` (Deck-level filtering and grouping)
- `{ studentId: 1, documentId: 1 }` (Study Workspace document tab)
- `{ studentId: 1, isBookmarked: 1 }` (Bookmarked cards filter)
- `{ sourceJobId: 1 }` (Sparse index for idempotent background worker retries)

### 2.2 `FlashcardReviewLog` Model (`server/src/models/FlashcardReviewLog.ts`)

```typescript
export interface IFlashcardReviewLog extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  flashcardId: mongoose.Types.ObjectId;
  submissionId?: string;
  rating: FlashcardRating;
  ratingNumeric: number; // 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
  previousState: FlashcardState;
  resultingState: FlashcardState;
  previousInterval: number;
  resultingInterval: number;
  previousEaseFactor: number;
  resultingEaseFactor: number;
  reviewDurationSeconds: number;
  reviewedAt: Date;
  nextReviewDate: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Unique Idempotency Index:
- `{ studentId: 1, submissionId: 1 }` with `{ unique: true, partialFilterExpression: { submissionId: { $type: 'string' } } }`
- Prevents network retries or client double-taps from recording duplicate reviews or advancing the card schedule multiple times.

---

## 3. SuperMemo-2 (SM-2) Scheduling Engine

Implemented in `server/src/services/spacedRepetition.service.ts`:

### 3.1 Grade & Rating Mapping

| Rating | Semantic Meaning | Numeric Grade | Ease Factor Change ($\Delta EF$) | Interval Calculation ($I'$) | Resulting State |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **Again** | Complete blackout | 1 | $-0.20$ | $1$ day | `relearning` |
| **Hard** | Hesitant / difficult | 2 | $-0.15$ | $n=0 \to 1$, $n=1 \to 2$, $n\ge 2 \to \max(I+1, \text{round}(I \times 1.2))$ | $n \ge 2 \to$ `review`, else `learning` |
| **Good** | Standard recall | 3 | $\pm 0.00$ | $n=0 \to 1$, $n=1 \to 6$, $n\ge 2 \to \text{round}(I \times EF)$ | $n \ge 2 \to$ `review`, else `learning` |
| **Easy** | Effortless recall | 4 | $+0.15$ | $n=0 \to 4$, $n=1 \to 10$, $n\ge 2 \to \text{round}(I \times EF \times 1.3)$ | `review` |

### 3.2 Clamping & Boundary Rules
- **Minimum Ease Factor:** $1.30$
- **Maximum Ease Factor:** $3.00$
- **Minimum Interval:** $1$ day
- **Maximum Interval Cap:** $365$ days (prevents cards from disappearing beyond the academic year)
- **UTC Date Handling:** `nextReviewDate = new Date(reviewedAt.getTime() + intervalDays * 86400000)`

---

## 4. AI Provider & Generation Engine

Implemented in `server/src/services/aiProvider.service.ts`:

### 4.1 Zod Schemas
- `AIFlashcardItemSchema`: Validates `frontQuestion` (5–500 chars), `backAnswer` (3–1000 chars), `explanation` ($\le 1500$ chars), `difficulty` (`easy`, `medium`, `hard`), and `pageReferences`.
- `AIFlashcardsOutputSchema`: Validates `deckName`, `targetExam`, `flashcards` (3–50 items), and `sourcePageReferences`.

### 4.2 Guardrails & Quality Controls
1. **Deduplication:** Normalizes and detects duplicate question stems within the generated batch, rejecting non-distinct cards.
2. **Strict English Validation:** Rejects non-Latin Unicode scripts (specifically Kannada `[\u0C80-\u0CFF]`) in deck names, questions, answers, and explanations.
3. **Zero-Fabrication Citation Rule:** Rejects any page citation outside the valid document page numbers supplied to the model.
4. **Provider Timeout:** Dedicated 120-second timeout budget (`AIProviderService.FLASHCARD_PROVIDER_TIMEOUT_MS = 120000`), preserving 180s for Mind Maps and 60s for Notes/Summaries/Quizzes.
5. **Deterministic Mock Generator (`generateMockFlashcards`):** Extracts definitions, formulas, and sentences from source pages for deterministic, offline testing.

---

## 5. Background Worker Integration

Integrated into `server/src/services/aiJobProcessor.service.ts`:

- Expanded `AIJobType` and `aiJobSchema` with `'flashcards'`.
- Configuration parameters supported: `deckName`, `cardCount`, `difficulty`, `chapter`, `topic`, `pageRange`, `targetExam`, `customFocus`.
- Worker lifecycle execution:
  1. Claims job with distributed lease.
  2. Loads canonical `DocumentPage.cleanedText` chunks.
  3. Validates source text sufficiency (`MIN_SOURCE_TEXT_CHARS = 40`, `MIN_SOURCE_WORD_COUNT = 8`).
  4. Generates flashcards via Gemini / mock provider.
  5. Updates progress to 80% while verifying lease ownership.
  6. Atomic idempotency cleanup: `Flashcard.deleteMany({ sourceJobId: job._id })` clears previous cards if retried.
  7. Inserts new cards in bulk (`Flashcard.insertMany`).
  8. Finalizes job with document guard (`finalizePersistedResourceWithDocumentGuard`), rolling back inserted cards if the document was deleted concurrently during generation.

---

## 6. REST API Endpoints

All endpoints require student authentication (`authenticateStudent`) and rate limiting.

| Method | Endpoint | Description | Status Code |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/flashcards/generate` | Queue AI flashcards generation job | `202 Accepted` |
| `GET` | `/api/ai/flashcards` | List cards with filters (`deckName`, `documentId`, `isBookmarked`, `difficulty`, `state`) | `200 OK` |
| `GET` | `/api/ai/flashcards/decks` | Aggregated decks view with counts (`total`, `due`, `new`, `learning`, `mastered`) | `200 OK` |
| `GET` | `/api/ai/flashcards/due` | Retrieve due cards for daily revision queue (`nextReviewDate <= now`) | `200 OK` |
| `GET` | `/api/ai/flashcards/:id` | Get single flashcard by ID | `200 OK` / `404` |
| `PATCH`| `/api/ai/flashcards/:id` | Update question, answer, explanation, or bookmark status | `200 OK` / `404` |
| `POST` | `/api/ai/flashcards/:id/review` | Submit review rating with SM-2 update & submissionId idempotency | `200 OK` / `404` |
| `GET` | `/api/ai/flashcards/:id/history` | Retrieve review audit log for a card | `200 OK` / `404` |
| `DELETE`| `/api/ai/flashcards/:id` | Delete an individual flashcard and its review logs | `200 OK` / `404` |
| `DELETE`| `/api/ai/flashcards/decks/:deckName` | Delete an entire deck of flashcards and review logs | `200 OK` / `404` |

---

## 7. Verification Results (`server/src/tests/flashcard.test.ts`)

```
======================================================
       FEATURE 4: AI FLASHCARDS TEST RESULTS
======================================================
✅ PASS - 1. Flashcard model enforces canonical studentId in BSON, userId virtual alias, and SM-2 defaults
         Details: studentId=6afc8b4801a4445b10fc40be, state=new, interval=1, EF=2.5
✅ PASS - 2. SM-2 Scheduling Engine correctly calculates initial review intervals and states for all 4 ratings
         Details: again(I=1,EF=2.3), hard(I=1,EF=2.35), good(I=1,EF=2.5), easy(I=4,EF=2.65)
✅ PASS - 3. SM-2 Graduated Reviews (rep>=2) scales intervals using 1.2x (Hard), EF (Good), and EF*1.3 (Easy)
         Details: hard=7d, good=15d, easy=20d
✅ PASS - 4. SM-2 Ease Factor respects absolute minimum of 1.3 and maximum cap of 3.0
         Details: minClamped=1.3, maxClamped=3
✅ PASS - 5. SpacedRepetitionService calculates nextReviewDate accurately in UTC without timezone drift
         Details: expected=2026-06-21T08:30:00.000Z, actual=2026-06-21T08:30:00.000Z
✅ PASS - 6. AIProviderService.generateFlashcards produces valid structured output with questions, answers, and token usage
         Details: cardsCount=5, totalTokens=450, cost=$0.00018
✅ PASS - 7. validateAndSanitizeFlashcardsOutput rejects duplicate question stems and empty questions
         Details: dupCaught=true, emptyQCaught=true
✅ PASS - 8. validateAndSanitizeFlashcardsOutput strictly enforces English-only content and rejects non-Latin scripts
         Details: deckRejected=true, cardRejected=true
✅ PASS - 9. Critical Citation Rule: rejects fabricated page citations outside the document page range
         Details: fabricatedCaught=true
✅ PASS - 10. Background worker retries are idempotent and sourceJobId prevents duplicate Flashcard persistence
         Details: count1=4, count2=4
✅ PASS - 11. Document deletion during flashcard generation cancels the job safely and rolls back persisted cards
         Details: resultStatus=failed, jobStatus=failed, orphanedCardsCount=0
✅ PASS - 12. Student ownership isolation: Student B cannot read or delete Student A Flashcard (returns 404)
         Details: getB=404, delB=404, getA=200
✅ PASS - 13. Full REST API lifecycle (generate -> list -> decks -> get -> update -> delete) succeeds
         Details: gen=202, list=4cards, hasDeck=true, updateBookmark=true, del=200
✅ PASS - 14. Review submission idempotency: retrying exact same submissionId does not duplicate review logs
         Details: res1=false, res2=true, totalLogsInMongo=1
✅ PASS - 15. Due-card revision queue (/due) retrieves only cards where nextReviewDate <= now
         Details: overdueFound=true, futureExcluded=true, dueCount=1
✅ PASS - 16. AIProviderService configures 120-second timeout specific to flashcards without affecting other modules
         Details: flashcardTimeout=120000ms, mindMapTimeout=180000ms, globalTimeout=60000ms
======================================================
Total: 16 | Passed: 16 | Failed: 0
======================================================
```

### Regression Verification
- `test:mindmap`: 15 / 15 Passed
- `test:schema` (Task 1K Regression): 10 / 10 Passed
- Server Production Build (`tsc`): 0 errors
- Client Production Build (`tsc -b && vite build`): 0 errors

---

## 8. Modified & Created Files

| File | Status | Description |
| :--- | :--- | :--- |
| `server/src/models/NoteAndSummary.ts` | Modified | Extended `IFlashcard` model with SM-2, bookmarks, citations, and indexes. |
| `server/src/models/FlashcardReviewLog.ts` | Created | Review history model with unique submissionId index for idempotency. |
| `server/src/services/spacedRepetition.service.ts` | Created | Mathematical SM-2 engine for interval, ease factor, and state calculations. |
| `server/src/services/aiProvider.service.ts` | Modified | Added Flashcard Zod schemas, 120s timeout, validation, and generation methods. |
| `server/src/models/AIJob.ts` | Modified | Extended `AIJobType` and configuration schema with `'flashcards'`. |
| `server/src/services/aiJobProcessor.service.ts` | Modified | Added `'flashcards'` worker dispatch, retry cleanup, and document guard. |
| `server/src/validators/ai.validator.ts` | Modified | Added `generateFlashcardsSchema`, `reviewFlashcardSchema`, `updateFlashcardSchema`. |
| `server/src/controllers/ai.controller.ts` | Modified | Implemented 10 Flashcard endpoints with authorization and atomic review logic. |
| `server/src/routes/ai.routes.ts` | Modified | Registered all Flashcard endpoints with rate limiting and auth middlewares. |
| `server/package.json` | Modified | Added `"test:flashcard": "tsx src/tests/flashcard.test.ts"`. |
| `server/src/tests/flashcard.test.ts` | Created | 16 comprehensive backend verification scenarios. |
| `docs/TASK_4B_FLASHCARDS_BACKEND.md` | Created | This complete architectural and implementation report. |

---

## 9. Next Steps

With the backend foundation, SM-2 scheduling engine, AI generation pipeline, and REST APIs fully operational and verified, we are ready to proceed to:
* **Task 4C — Interactive 3D Flashcard Viewer & Study Session Component** (3D flip card, SM-2 rating controls, streak tracking, keyboard accessibility, PDF citation integration).
