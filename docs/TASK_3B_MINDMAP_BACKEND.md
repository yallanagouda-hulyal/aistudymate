# Task 3B: AI Mind Maps — Backend Foundation & AI Generation Engine

**Engineering Baseline Commit:** `bb9f18b` (`feat: harden schema security and data integrity`)  
**Status:** Implemented & Verified  
**Feature:** AI Mind Maps (Feature 3)  

---

## 1. Overview & Objectives

Task 3B establishes the core backend foundation, database architecture, AI generation pipeline, and strict structural/citation validation for **AI Mind Maps**.

Key capabilities implemented:
- **Extended MindMap Mongoose Schema:** Adds `mapType`, `sourceJobId`, `rootNodeId`, `centralTheme`, and `sourcePageReferences`.
- **Hierarchical Node Model:** Nodes support `parentId`, `level`, and verified `pageReferences`.
- **AI Job Integration:** Registers `'mindmap'` as a native `AIJobType` and dispatches job processing through the distributed background queue with heartbeat leases, retries, and document-deletion guards.
- **English-Only Gemini Generation:** Supports `chapter_wise`, `topic_wise`, and `comprehensive` map generation with structured JSON schema enforcement.
- **Strict Citation Grounding & Zero-Fabrication Rule:** Prevents hallucinations by rejecting citations not present in the document's actual page list.
- **Missing Citation Preservation:** If citations are omitted for a node, its `pageReferences` remains explicitly empty (`[]`), strictly preventing default attribution of all document pages.
- **REST Endpoints & Ownership Isolation:** Full student-isolated API for generation, listing, retrieval, and deletion.

---

## 2. Database Model Architecture

### Schema Definition (`server/src/models/NoteAndSummary.ts`)

```typescript
export type MindMapType = 'chapter_wise' | 'topic_wise' | 'comprehensive';

export interface IMindMapNode {
  id: string;                      // Unique identifier within the map
  label: string;                   // Concise concept or topic title
  category?: string;               // e.g., 'Primary Branch', 'Key Definitions', 'Taxonomy'
  details?: string;                // 1-3 sentences describing the concept
  parentId?: string | null;        // ID of parent node (null for root)
  level?: number;                  // 0 = Root, 1 = Primary Branch, 2 = Subtopic, 3 = Detail
  pageReferences?: number[];        // Strictly verified source page numbers
}

export interface IMindMapEdge {
  from: string;                    // Source node ID
  to: string;                      // Target node ID
  relationship?: string;           // Descriptive relationship (e.g., 'comprises', 'governs')
}

export interface IMindMap extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;  // Virtual alias for backward compatibility
  documentId?: mongoose.Types.ObjectId | null;
  sourceJobId?: mongoose.Types.ObjectId;
  title: string;
  centralTheme: string;
  mapType: MindMapType;
  examCode: string;
  language: 'en';
  rootNodeId: string;
  nodes: IMindMapNode[];
  edges: IMindMapEdge[];
  sourcePageReferences: number[];
  createdAt: Date;
  updatedAt: Date;
}
```

### Indexes
1. `{ studentId: 1, createdAt: -1 }`: Optimizes student workspace listing queries.
2. `{ documentId: 1, studentId: 1 }`: Optimizes document-specific mind map queries.
3. `{ sourceJobId: 1 }`: Unique partial index (`partialFilterExpression: { sourceJobId: { $type: 'objectId' } }`) guaranteeing idempotent worker processing and 0 duplicate documents on retries.

---

## 3. Background AI Job Integration (`server/src/services/aiJobProcessor.service.ts`)

- **Job Type Support:** Added `'mindmap'` to `AIJobType`.
- **Configuration Schema:** Supports `mindMapType` (`chapter_wise | topic_wise | comprehensive`) and `maxDepth` (default: 3).
- **Processing Lifecycle:**
  1. Worker claims pending job via `claimJob` with an atomic lease.
  2. Loads canonical page chunks using `DocumentProcessingService.getCanonicalPagesForAI`.
  3. Validates text sufficiency via `AIProviderService.validateSourcePagesSufficiency(pages, 'mindmap')`.
  4. Generates structured JSON through `AIProviderService.generateMindMap`.
  5. Updates lease heartbeat and progress to 80%.
  6. Atomic persistence guard: `verifyJobAndDocumentForPersistence` checks document ownership and guarantees that if the source document was deleted during generation, processing aborts and transitions the job to `failed`.
  7. Idempotent upsert: `MindMap.findOneAndUpdate({ sourceJobId: job._id }, { $setOnInsert: ... }, { upsert: true, new: true })`.
  8. Completion guard: `finalizePersistedResourceWithDocumentGuard` ensures clean rollback if the parent document was deleted during the upsert window.

---

## 4. Output Validation & Sanitization Engine

Implemented in `AIProviderService.validateAndSanitizeMindMapOutput()`:

| Rule | Enforcement Behavior |
| :--- | :--- |
| **Node ID Uniqueness** | Every node must have a unique, non-empty ID; duplicate IDs throw validation errors. |
| **Single Root** | Exactly one node must have `parentId: null` or `level: 0`. Multiple roots or zero roots are rejected. |
| **Parent-Child Integrity** | Every non-root node's `parentId` must point to an existing node ID in the graph. |
| **Cycle & Self-Reference Prevention** | Rejects direct self-referencing (`parentId === id`) and multi-hop circular references via DFS recursion stack. |
| **Orphan Node Prevention** | Traverses from root; any node unreachable from the root is rejected as an orphan. |
| **Maximum Depth** | Traversal calculates true topological depth. Throws if depth exceeds `maxDepth` (default: 4). |
| **Minimum Node Count** | Requires at least 3 nodes (root + branches). |
| **English-Only Content** | Rejects non-Latin scripts (e.g. Kannada Unicode `[\u0C80-\u0CFF]`) in titles, themes, labels, or details. |
| **Critical Citation Rule** | Validates cited page numbers against actual document pages. Rejects fabricated citations. Nodes with omitted/missing citations remain `pageReferences: []` (unavailable) and are **never** populated with all document pages. |

---

## 5. REST Endpoints (`server/src/routes/ai.routes.ts`)

All endpoints require student authentication via `authenticateStudent`:

- `POST /api/ai/mindmaps/generate`: Validates input with `generateMindMapSchema`, queues job, and returns `HTTP 202 Accepted`.
- `GET /api/ai/mindmaps`: Lists mind maps owned by the student, with optional `?documentId=` filter.
- `GET /api/ai/mindmaps/:id`: Retrieves a single mind map with strict student ownership checks (`HTTP 404` for non-owners).
- `DELETE /api/ai/mindmaps/:id`: Deletes a mind map owned by the student (`HTTP 404` for non-owners).

---

## 6. Test Suite & Verification Results

A dedicated test suite was created in `server/src/tests/mindmap.test.ts` containing **13 automated integration scenarios**:

1. **Scenario 1:** Model validation & canonical `studentId` BSON storage with virtual `userId` alias.
2. **Scenario 2:** Schema acceptance of `chapter_wise`, `topic_wise`, `comprehensive` map types and rejection of invalid types.
3. **Scenario 3:** AI structured output generation producing valid hierarchy, root node, edges, and token telemetry.
4. **Scenario 4:** Rejection of malformed JSON and null payloads.
5. **Scenario 5:** Rejection of duplicate node IDs, multiple roots, orphan nodes, and missing parent references.
6. **Scenario 6:** Rejection of self-referential and multi-hop circular hierarchies.
7. **Scenario 7:** Rejection of fabricated page citations outside document page range.
8. **Scenario 8:** Critical Citation Rule verification: missing node citations remain explicitly empty (`[]`) and are never populated with all document pages.
9. **Scenario 9:** Strict English-only enforcement rejecting non-Latin / Kannada scripts.
10. **Scenario 10:** Idempotent background worker processing and `sourceJobId` duplicate persistence prevention.
11. **Scenario 11:** Document deletion during generation guard preventing orphaned persistence and cancelling job safely.
12. **Scenario 12:** Multi-tenant ownership isolation: Student B receiving `404` on Student A's mind maps.
13. **Scenario 13:** Full REST API lifecycle (`POST` generate $\to$ `GET` list $\to$ `GET` detail $\to$ `DELETE`).

### Test Suite Execution Summary
- **Feature 3 Mind Map Suite (`test:mindmap`):** **13 / 13 passed (100%)**
- **Complete Backend Regression Suites (13 suites total):** **181 / 181 scenarios passed (100%)**
  - `test:auth` (11/11), `test:student` (10/10), `test:document` (17/17), `test:ai` (15/15), `test:quiz` (16/16), `test:security` (25/25), `test:ratelimit` (9/9), `test:reliability` (18/18), `test:quality` (14/14), `test:benchmark` (7/7), `test:integrity` (16/16), `test:schema` (10/10), `test:mindmap` (13/13).
- **Production Builds:**
  - Backend (`tsc`): **Passed with 0 errors**
  - Frontend (`tsc -b && vite build`): **Passed with 0 errors (1701 modules transformed in 17.33s)**
