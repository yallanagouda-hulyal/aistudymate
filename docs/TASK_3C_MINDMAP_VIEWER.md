# AI StudyMate — Feature 3: AI Mind Maps
## Task 3C: Interactive Mind Map Viewer Implementation Report

**Status:** Completed & Verified  
**Date:** 2026-11-17  
**Git Baseline:** `bb9f18b` (Task 1K committed)  
**Execution Scope:** Frontend Visualization Engine (`client/src/components/mindmap/*`, `client/src/types/ai.ts`, `client/src/services/aiApi.ts`, `client/src/tests/mindmap-viewer.test.ts`)

---

## 1. Executive Summary

Task 3C establishes the frontend interactive visualization engine for **AI Mind Maps (Feature 3)** in AI StudyMate. Building upon the verified MongoDB data model and Gemini generation engine from Task 3B, Task 3C delivers a responsive, high-performance, collision-free SVG hierarchical mind map visualizer built strictly with React 18, TypeScript, and Tailwind CSS.

### Key Highlights
- **Zero Heavy Graph Dependencies:** Built with pure SVG rendering, eliminating bloated graph libraries (e.g., D3 or React Flow) to achieve instant render times, small bundle footprint, and full design system cohesion.
- **Collision-Free Deterministic Layout:** An $O(N)$ bottom-up subtree height calculation layout algorithm guarantees that sibling and branch nodes never collide or overlap, even across dense multi-tier hierarchies.
- **Full Interactive Canvas Suite:** Smooth mouse/touch pan, wheel zoom, zoom controls (`+`, `-`, reset to 100%, and auto-fit to screen), branch expand/collapse with hidden descendant counters (`+N`), and keyboard shortcuts.
- **Intelligent Search with Ancestor Auto-Expansion:** Real-time query matching across concept labels, categories, and explanations with next/previous match navigation. When a match is concealed inside a collapsed branch, ancestor nodes are automatically expanded to reveal the concept.
- **Strict Grounding & Zero Citation Fabrication:** Deep inspection drawer strictly verifies source page citations. When a node lacks page citations, the UI presents an explicit *"Source pages unavailable"* badge and never fabricates or falls back to whole-document page ranges.

---

## 2. Component Architecture

```
client/src/components/mindmap/
├── InteractiveMindMapViewer.tsx      # Main interactive SVG canvas, controls, search, layout engine
└── MindMapNodeInspector.tsx          # Right-side sliding concept inspector with zero-fabrication citations
```

### 2.1 `InteractiveMindMapViewer.tsx`
- **Canvas Dimensions & Coordinates:** Computes dynamic canvas bounds and handles pan/zoom transformations via SVG `<g transform="translate(x, y) scale(s)">`.
- **Connecting Bezier Curves:** Draws smooth horizontal cubic bezier paths (`M startX startY C cp1X cp1Y, cp2X cp2Y, endX endY`) from parent node right edges to child node left edges, rendering relationship labels at curve midpoints.
- **Node Cards:** High-contrast, Notion/Linear-inspired cards with depth-aware accent borders, category pills, concept labels, citation indicators, and branch toggle buttons.
- **Active Node Highlighting:** Selected nodes and their immediate incoming/outgoing paths are emphasized with a violet glow and high-contrast stroke.
- **Keyboard Shortcuts:** `+` / `-` for zoom, `0` for 100% reset, `Escape` to close drawers/help modal, and a built-in help cheat sheet.

### 2.2 `MindMapNodeInspector.tsx`
- **Taxonomy & Hierarchy Badges:** Displays concept title, category badge, and hierarchy depth level (e.g., "Level 0 • Root Concept", "Level 1 • Chapter / Topic", "Level 2 • Subtopic").
- **Detailed Concept Explanation:** Formatted explanation block providing clear study notes for competitive exam preparation.
- **Parent Concept Navigation:** Clickable parent node card allowing students to traverse up the hierarchy.
- **Subtopics Exploration:** Displays an interactive list of child nodes with total count, allowing direct lateral navigation.
- **Strict Citation Grounding:** Clickable page reference chips (`Page 4`, `Page 5`) that invoke `onNavigateToPage(pageNumber)`. If citations are missing or empty, it renders an explicit, non-fabricated notice: *"Source pages unavailable for this subtopic in the current document extraction."*

---

## 3. Mathematical Tree Layout Algorithm

The layout engine executes in two linear passes over the graph:

### Step 1: Subtree Height Allocation (Bottom-Up DFS)
For any node $u$:
$$\text{subtreeHeight}(u) = \begin{cases} 
\text{CARD\_HEIGHT}, & \text{if } u \text{ has no children or is collapsed} \\
\max\left(\text{CARD\_HEIGHT}, \sum_{v \in \text{children}(u)} \text{subtreeHeight}(v) + (| \text{children}(u) | - 1) \cdot \text{GAP}\right), & \text{otherwise}
\end{cases}$$

Where:
- $\text{CARD\_WIDTH} = 210\text{px}$, $\text{CARD\_HEIGHT} = 62\text{px}$
- $\text{ROOT\_WIDTH} = 230\text{px}$, $\text{ROOT\_HEIGHT} = 70\text{px}$
- $\text{HORIZONTAL\_SPACING} = 90\text{px}$
- $\text{VERTICAL\_GAP} = 22\text{px}$

### Step 2: Coordinate Assignment (Top-Down BFS/DFS)
- $X_{\text{child}} = X_{\text{parent}} + \text{Width}_{\text{parent}} + \text{HORIZONTAL\_SPACING}$
- $Y_{\text{parent}} = Y_{\text{start}} + \frac{\text{subtreeHeight}(u) - \text{Height}_{\text{parent}}}{2}$ (vertically centered relative to its allocated branch height).
- Children are sequentially stacked starting at $Y_{\text{start}}$, incrementing each child by $\text{subtreeHeight}(v) + \text{VERTICAL\_GAP}$.

**Anti-Overlap Guarantee:** Because the allocated bounding box of every sibling subtree is strictly disjoint by $\ge \text{VERTICAL\_GAP}$, vertical overlap is mathematically impossible.

---

## 4. Frontend State & Services Integration

### 4.1 TypeScript Types (`client/src/types/ai.ts`)
```typescript
export type MindMapType = 'chapter_wise' | 'topic_wise' | 'comprehensive';

export interface MindMapNode {
  id: string;
  label: string;
  category?: string;
  details?: string;
  parentId?: string | null;
  level?: number;
  pageReferences?: number[];
}

export interface MindMapEdge {
  from: string;
  to: string;
  relationship?: string;
}

export interface MindMapItem {
  _id: string;
  studentId: string;
  documentId?: { _id: string; originalFileName: string; pageCount: number; } | string | null;
  sourceJobId?: string;
  title: string;
  centralTheme: string;
  mapType: MindMapType;
  examCode: string;
  language: 'en';
  rootNodeId: string;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
  sourcePageReferences: number[];
  createdAt: string;
  updatedAt: string;
}
```

### 4.2 REST API Methods (`client/src/services/aiApi.ts`)
- `aiApi.generateMindMap(payload: GenerateMindMapRequest): Promise<AIJob>`
- `aiApi.listMindMaps(documentId?: string): Promise<MindMapItem[]>`
- `aiApi.getMindMap(id: string): Promise<MindMapItem>`
- `aiApi.deleteMindMap(id: string): Promise<void>`

---

## 5. Automated Verification Results

### 5.1 Frontend Verification Suite (`client/src/tests/mindmap-viewer.test.ts`)
Executed with local TypeScript runtime:
```
============================================================
  AI STUDYMATE — TASK 3C MIND MAP VIEWER VERIFICATION
============================================================

Suite 1: Tree Layout & Hierarchy Coordinates (9/9 passed)
  ✓ PASS: Root node is present in layout map
  ✓ PASS: Root node starts at standard X coordinate (80px)
  ✓ PASS: Root node has ROOT_WIDTH (230px)
  ✓ PASS: Root node has ROOT_HEIGHT (70px)
  ✓ PASS: Level 1 node X (400px) matches root.x + root.w + HORIZONTAL_SPACING (400px)
  ✓ PASS: Fundamental Rights node is horizontally aligned at Level 1
  ✓ PASS: Directive Principles node is horizontally aligned at Level 1
  ✓ PASS: Level 2 node X (700px) matches Level 1 + CARD_WIDTH + HORIZONTAL_SPACING (700px)
  ✓ PASS: Subtopic Art 21 is positioned at Level 2 column

Suite 2: Collision-Free Anti-Overlap Layout Verification (2/2 passed)
  ✓ PASS: No overlapping bounding boxes across any column in the mind map
  ✓ PASS: Minimum gap between sibling nodes is >= VERTICAL_GAP (22px, observed: 22px)

Suite 3: Expand / Collapse Branch Dynamics (8/8 passed)
  ✓ PASS: Fundamental Rights branch is marked collapsed
  ✓ PASS: Hidden descendant count for 'node-fr' is 3 (Art 14, Art 21, Art 32)
  ✓ PASS: Art 14 child node is hidden when parent branch is collapsed
  ✓ PASS: Art 21 child node is hidden when parent branch is collapsed
  ✓ PASS: Art 32 child node is hidden when parent branch is collapsed
  ✓ PASS: Preamble branch remains visible
  ✓ PASS: Preamble subtopic remains visible
  ✓ PASS: Art 14 is restored to visible when parent branch is expanded
  ✓ PASS: Hidden descendant count resets to 0 when expanded

Suite 4: Connecting Bezier Curves & Edge Visibility (5/5 passed)
  ✓ PASS: All 7 edges are visible in fully expanded map
  ✓ PASS: Edge connecting root to preamble is generated
  ✓ PASS: Connecting Bezier curves flow strictly left-to-right
  ✓ PASS: Edge relationship label "includes" preserved on curve
  ✓ PASS: Edges to hidden children are filtered out from SVG rendering when parent is collapsed

Suite 5: Search Matching & Navigation (9/9 passed)
  ✓ PASS: Search for "liberty" correctly finds 3 matching concepts
  ✓ PASS: Matches "Key Ideals" containing Liberty in explanation
  ✓ PASS: Matches "Right to Equality" having category "Civil Liberty"
  ✓ PASS: Matches "Right to Life" having personal liberty in details
  ✓ PASS: Initial match index is 0
  ✓ PASS: Next match navigation moves to index 1
  ✓ PASS: Next match navigation moves to index 2
  ✓ PASS: Next match navigation wraps around to index 0
  ✓ PASS: Previous match navigation wraps backwards to index 2

Suite 6: Ancestor Auto-Expansion for Hidden Matches (5/5 passed)
  ✓ PASS: node-fr is currently collapsed
  ✓ PASS: Ancestor lookup correctly identifies parent "node-fr"
  ✓ PASS: Ancestor lookup correctly traces up to "node-root"
  ✓ PASS: Ancestor "node-fr" was auto-expanded out of the collapsed set
  ✓ PASS: Previously hidden search match is now fully visible after ancestor auto-expansion

Suite 7: Zero-Citation Grounding Guarantee (5/5 passed)
  ✓ PASS: Art 14 has verified page references [4, 5]
  ✓ PASS: Directive Principles node has empty pageReferences array []
  ✓ PASS: Zero-citation node correctly triggers hasCitations = false
  ✓ PASS: Inspector presents explicit "Source pages unavailable" message when citations are absent
  ✓ PASS: Component never fabricates citations or falls back to whole document pages

Suite 8: Fit to Screen Bounds & Clamping (5/5 passed)
  ✓ PASS: Bounds minX is 80px
  ✓ PASS: Bounds minY is 80px
  ✓ PASS: Bounds maxX (910px) is greater than minX
  ✓ PASS: Bounds maxY (478px) is greater than minY
  ✓ PASS: Fit-to-screen scale factor (1.05) is clamped inside safe bounds [0.35, 1.5]

Suite 9: Single-Node & Edge Case Resilience (6/6 passed)
  ✓ PASS: Single node map computes exactly 1 node position
  ✓ PASS: Single node map computes 0 edges
  ✓ PASS: Bounds calculate safely without error
  ✓ PASS: Empty map produces 0 node positions
  ✓ PASS: Empty map produces 0 visible edges
  ✓ PASS: Empty map handles bounds safely

============================================================
TOTAL SCENARIOS TESTED : 55
PASSED SCENARIOS       : 55
FAILED SCENARIOS       : 0
============================================================
```

### 5.2 Backend Regression Check (`server/src/tests/mindmap.test.ts`)
- **Scenarios:** 13/13 passed (100%).

### 5.3 Production Builds
- `client`: `tsc -b && vite build` built in 12.12s with **0 errors**.
- `server`: `tsc` built with **0 errors**.

---

## 6. Files Created and Modified

| File | Type | Description |
|---|---|---|
| `client/src/components/mindmap/InteractiveMindMapViewer.tsx` | New | Main SVG interactive canvas, pan/zoom, search, layout engine |
| `client/src/components/mindmap/MindMapNodeInspector.tsx` | New | Detailed sliding drawer for concept inspection and zero-fabrication citations |
| `client/src/tests/mindmap-viewer.test.ts` | New | Automated test suite verifying 55 layout, interaction, and grounding scenarios |
| `client/src/types/ai.ts` | Modified | Added MindMapType, MindMapNode, MindMapEdge, MindMapItem, and request/response types |
| `client/src/services/aiApi.ts` | Modified | Added `generateMindMap`, `listMindMaps`, `getMindMap`, `deleteMindMap` API methods |
| `docs/TASK_3C_MINDMAP_VIEWER.md` | New | Full architectural and verification documentation |
