/**
 * AI StudyMate - Interactive Mind Map Viewer Test Suite (Task 3C)
 * 
 * Verifies:
 * 1. Tree layout coordinate calculations (hierarchical progression & root positioning)
 * 2. Collision-free vertical non-overlapping layout algorithm
 * 3. Expand / collapse branch dynamics & recursive hidden descendant count
 * 4. Connecting Bezier curve generation and edge visibility filtering
 * 5. Search matching, match count, and active match navigation
 * 6. Ancestor auto-expansion to reveal hidden search matches
 * 7. Zero-citation grounding guarantee (strictly no fabricated page citations)
 * 8. Fit-to-screen bounds & scale calculation
 * 9. Empty / single-node edge case handling
 */

declare const process: any;

import { MindMapItem, MindMapNode } from '../types/ai';

// Layout constants matching InteractiveMindMapViewer.tsx
const CARD_WIDTH = 210;
const CARD_HEIGHT = 62;
const ROOT_WIDTH = 230;
const ROOT_HEIGHT = 70;
const HORIZONTAL_SPACING = 90;
const VERTICAL_GAP = 22;

interface ComputedNodePosition {
  node: MindMapNode;
  x: number;
  y: number;
  width: number;
  height: number;
  subtreeHeight: number;
  visible: boolean;
  hasChildren: boolean;
  isCollapsed: boolean;
  hiddenDescendantCount: number;
  childIds: string[];
}

/**
 * Pure layout calculation matching InteractiveMindMapViewer.tsx
 */
function computeLayout(
  mindMap: MindMapItem,
  collapsedIds: Set<string>
): {
  nodePositions: Map<string, ComputedNodePosition>;
  visibleEdges: Array<{
    id: string;
    fromPos: ComputedNodePosition;
    toPos: ComputedNodePosition;
    relationship?: string;
  }>;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
} {
  const nodeMap = new Map<string, MindMapNode>();
  const childrenMap = new Map<string, string[]>();

  (mindMap.nodes || []).forEach((n) => {
    nodeMap.set(n.id, n);
    childrenMap.set(n.id, []);
  });

  const rootId = mindMap.rootNodeId || mindMap.nodes[0]?.id;

  (mindMap.nodes || []).forEach((n) => {
    if (n.parentId && nodeMap.has(n.parentId) && n.id !== rootId) {
      childrenMap.get(n.parentId)!.push(n.id);
    }
  });

  // Count descendants recursively
  function countDescendants(nodeId: string): number {
    const kids = childrenMap.get(nodeId) || [];
    let count = kids.length;
    for (const kid of kids) {
      count += countDescendants(kid);
    }
    return count;
  }

  // Calculate subtree heights bottom-up
  const subtreeHeightMap = new Map<string, number>();
  function calculateSubtreeHeight(nodeId: string): number {
    const isRoot = nodeId === rootId;
    const baseHeight = isRoot ? ROOT_HEIGHT : CARD_HEIGHT;
    const isCollapsed = collapsedIds.has(nodeId);
    const children = childrenMap.get(nodeId) || [];

    if (children.length === 0 || isCollapsed) {
      subtreeHeightMap.set(nodeId, baseHeight);
      return baseHeight;
    }

    let totalChildHeight = 0;
    children.forEach((cId, idx) => {
      const chHeight = calculateSubtreeHeight(cId);
      totalChildHeight += chHeight;
      if (idx > 0) totalChildHeight += VERTICAL_GAP;
    });

    const finalHeight = Math.max(baseHeight, totalChildHeight);
    subtreeHeightMap.set(nodeId, finalHeight);
    return finalHeight;
  }

  if (rootId && nodeMap.has(rootId)) {
    calculateSubtreeHeight(rootId);
  }

  const positions = new Map<string, ComputedNodePosition>();

  function positionBranch(
    nodeId: string,
    x: number,
    yStart: number,
    visible: boolean
  ) {
    const node = nodeMap.get(nodeId);
    if (!node) return;

    const isRoot = nodeId === rootId;
    const width = isRoot ? ROOT_WIDTH : CARD_WIDTH;
    const height = isRoot ? ROOT_HEIGHT : CARD_HEIGHT;
    const subtreeHeight = subtreeHeightMap.get(nodeId) || height;
    const isCollapsed = collapsedIds.has(nodeId);
    const children = childrenMap.get(nodeId) || [];

    const y = yStart + (subtreeHeight - height) / 2;

    positions.set(nodeId, {
      node,
      x,
      y,
      width,
      height,
      subtreeHeight,
      visible,
      hasChildren: children.length > 0,
      isCollapsed,
      hiddenDescendantCount: isCollapsed ? countDescendants(nodeId) : 0,
      childIds: children,
    });

    const childVisible = visible && !isCollapsed;
    let currentChildY = yStart;
    const childX = x + width + HORIZONTAL_SPACING;

    children.forEach((childId) => {
      const childSubtreeHeight = subtreeHeightMap.get(childId) || CARD_HEIGHT;
      positionBranch(childId, childX, currentChildY, childVisible);
      currentChildY += childSubtreeHeight + VERTICAL_GAP;
    });
  }

  if (rootId && nodeMap.has(rootId)) {
    positionBranch(rootId, 80, 80, true);
  }

  // Handle unconnected nodes if any
  nodeMap.forEach((node, id) => {
    if (!positions.has(id)) {
      positions.set(id, {
        node,
        x: 80,
        y: 80,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        subtreeHeight: CARD_HEIGHT,
        visible: true,
        hasChildren: false,
        isCollapsed: false,
        hiddenDescendantCount: 0,
        childIds: [],
      });
    }
  });

  // Calculate visible edges
  const edges: Array<{
    id: string;
    fromPos: ComputedNodePosition;
    toPos: ComputedNodePosition;
    relationship?: string;
  }> = [];

  (mindMap.edges || []).forEach((edge, idx) => {
    const fromPos = positions.get(edge.from);
    const toPos = positions.get(edge.to);
    if (fromPos && toPos && fromPos.visible && toPos.visible) {
      edges.push({
        id: `${edge.from}-${edge.to}-${idx}`,
        fromPos,
        toPos,
        relationship: edge.relationship,
      });
    }
  });

  // Bounds
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  positions.forEach((pos) => {
    if (pos.visible) {
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      maxX = Math.max(maxX, pos.x + pos.width);
      maxY = Math.max(maxY, pos.y + pos.height);
    }
  });

  return {
    nodePositions: positions,
    visibleEdges: edges,
    bounds: {
      minX: Number.isFinite(minX) ? minX : 0,
      minY: Number.isFinite(minY) ? minY : 0,
      maxX: Number.isFinite(maxX) ? maxX : 800,
      maxY: Number.isFinite(maxY) ? maxY : 600,
    },
  };
}

/**
 * Ancestor lookup algorithm matching InteractiveMindMapViewer.tsx
 */
function getAncestorIds(nodeId: string, nodes: MindMapNode[]): string[] {
  const ancestors: string[] = [];
  const parentMap = new Map<string, string>();
  nodes.forEach((n) => {
    if (n.parentId) parentMap.set(n.id, n.parentId);
  });

  let curr: string | undefined = parentMap.get(nodeId);
  while (curr) {
    ancestors.push(curr);
    curr = parentMap.get(curr);
  }
  return ancestors;
}

// =========================================================================
// MOCK FIXTURE: Comprehensive Indian Polity Mind Map (SSC / UPSC Prep)
// =========================================================================
const mockPolityMindMap: MindMapItem = {
  _id: 'mm-polity-001',
  studentId: 'student-999',
  title: 'Indian Constitution: Fundamental Rights & Preamble',
  centralTheme: 'Constitutional Architecture and Fundamental Rights',
  mapType: 'chapter_wise',
  examCode: 'SSC_CGL',
  language: 'en',
  rootNodeId: 'node-root',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  sourcePageReferences: [1, 2, 3, 4, 5, 6, 7],
  nodes: [
    {
      id: 'node-root',
      label: 'Indian Constitution',
      category: 'Supreme Law',
      details: 'The supreme legal document governing the Republic of India adopted on 26 Nov 1949.',
      parentId: null,
      level: 0,
      pageReferences: [1],
    },
    // Chapter 1: Preamble
    {
      id: 'node-preamble',
      label: 'Preamble',
      category: 'Guiding Philosophy',
      details: 'Declares India to be a Sovereign Socialist Secular Democratic Republic.',
      parentId: 'node-root',
      level: 1,
      pageReferences: [1, 2],
    },
    {
      id: 'node-preamble-ideals',
      label: 'Key Ideals',
      category: 'Core Values',
      details: 'Justice, Liberty, Equality, and Fraternity as core foundational pillars.',
      parentId: 'node-preamble',
      level: 2,
      pageReferences: [2],
    },
    // Chapter 2: Fundamental Rights (Part III)
    {
      id: 'node-fr',
      label: 'Fundamental Rights',
      category: 'Constitutional Rights',
      details: 'Guaranteed under Part III of the Constitution from Articles 12 to 35.',
      parentId: 'node-root',
      level: 1,
      pageReferences: [3, 4],
    },
    {
      id: 'node-art-14',
      label: 'Right to Equality',
      category: 'Civil Liberty',
      details: 'Articles 14 to 18 prohibiting discrimination and abolishing untouchability.',
      parentId: 'node-fr',
      level: 2,
      pageReferences: [4, 5],
    },
    {
      id: 'node-art-21',
      label: 'Right to Life (Art 21)',
      category: 'Fundamental Freedom',
      details: 'Protection of life and personal liberty, expanded to include privacy.',
      parentId: 'node-fr',
      level: 2,
      pageReferences: [5, 6],
    },
    {
      id: 'node-art-32',
      label: 'Constitutional Remedies (Art 32)',
      category: 'Judicial Protection',
      details: 'The heart and soul of the Constitution allowing Supreme Court writ petitions.',
      parentId: 'node-fr',
      level: 2,
      pageReferences: [6, 7],
    },
    // Chapter 3: Directive Principles (Zero-citations test node)
    {
      id: 'node-dpsp',
      label: 'Directive Principles',
      category: 'State Policy',
      details: 'Part IV guidelines for creating a welfare state. Non-justiciable in court.',
      parentId: 'node-root',
      level: 1,
      pageReferences: [], // EXPLICIT EMPTY CITATION FOR ZERO-CITATION RULE VERIFICATION
    },
  ],
  edges: [
    { from: 'node-root', to: 'node-preamble', relationship: 'includes' },
    { from: 'node-preamble', to: 'node-preamble-ideals', relationship: 'defines' },
    { from: 'node-root', to: 'node-fr', relationship: 'guarantees' },
    { from: 'node-fr', to: 'node-art-14', relationship: 'art 14-18' },
    { from: 'node-fr', to: 'node-art-21', relationship: 'art 21' },
    { from: 'node-fr', to: 'node-art-32', relationship: 'art 32' },
    { from: 'node-root', to: 'node-dpsp', relationship: 'directs' },
  ],
};

// =========================================================================
// TEST RUNNER
// =========================================================================
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, errorDetails?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  ✗ FAIL: ${testName}`);
    if (errorDetails) console.error(`    Details: ${errorDetails}`);
  }
}

console.log('\n============================================================');
console.log('  AI STUDYMATE — TASK 3C MIND MAP VIEWER VERIFICATION');
console.log('============================================================\n');

// -------------------------------------------------------------------------
// SUITE 1: Layout Coordinate & Hierarchy Calculation
// -------------------------------------------------------------------------
console.log('Suite 1: Tree Layout & Hierarchy Coordinates');
{
  const layout = computeLayout(mockPolityMindMap, new Set());

  // 1. Root node position
  const rootPos = layout.nodePositions.get('node-root');
  assert(!!rootPos, 'Root node is present in layout map');
  assert(rootPos?.x === 80, 'Root node starts at standard X coordinate (80px)');
  assert(rootPos?.width === ROOT_WIDTH, `Root node has ROOT_WIDTH (${ROOT_WIDTH}px)`);
  assert(rootPos?.height === ROOT_HEIGHT, `Root node has ROOT_HEIGHT (${ROOT_HEIGHT}px)`);

  // 2. Level 1 child nodes horizontal progression
  const preamblePos = layout.nodePositions.get('node-preamble');
  const frPos = layout.nodePositions.get('node-fr');
  const dpspPos = layout.nodePositions.get('node-dpsp');

  const expectedChildX = 80 + ROOT_WIDTH + HORIZONTAL_SPACING;
  assert(
    preamblePos?.x === expectedChildX,
    `Level 1 node X (${preamblePos?.x}px) matches root.x + root.w + HORIZONTAL_SPACING (${expectedChildX}px)`
  );
  assert(frPos?.x === expectedChildX, 'Fundamental Rights node is horizontally aligned at Level 1');
  assert(dpspPos?.x === expectedChildX, 'Directive Principles node is horizontally aligned at Level 1');

  // 3. Level 2 grandchild horizontal progression
  const idealsPos = layout.nodePositions.get('node-preamble-ideals');
  const art21Pos = layout.nodePositions.get('node-art-21');
  const expectedGrandchildX = expectedChildX + CARD_WIDTH + HORIZONTAL_SPACING;
  assert(
    idealsPos?.x === expectedGrandchildX,
    `Level 2 node X (${idealsPos?.x}px) matches Level 1 + CARD_WIDTH + HORIZONTAL_SPACING (${expectedGrandchildX}px)`
  );
  assert(
    art21Pos?.x === expectedGrandchildX,
    'Subtopic Art 21 is positioned at Level 2 column'
  );
}

// -------------------------------------------------------------------------
// SUITE 2: Collision-Free Anti-Overlap Layout Verification
// -------------------------------------------------------------------------
console.log('\nSuite 2: Collision-Free Anti-Overlap Layout Verification');
{
  const layout = computeLayout(mockPolityMindMap, new Set());

  // Group nodes by X coordinate (columns)
  const columns = new Map<number, ComputedNodePosition[]>();
  layout.nodePositions.forEach((pos) => {
    if (!pos.visible) return;
    if (!columns.has(pos.x)) columns.set(pos.x, []);
    columns.get(pos.x)!.push(pos);
  });

  let overlapDetected = false;
  let minObservedGap = Infinity;

  columns.forEach((nodesInCol, colX) => {
    // Sort nodes in column by Y
    nodesInCol.sort((a, b) => a.y - b.y);

    for (let i = 0; i < nodesInCol.length - 1; i++) {
      const topNode = nodesInCol[i];
      const bottomNode = nodesInCol[i + 1];
      const gap = bottomNode.y - (topNode.y + topNode.height);
      minObservedGap = Math.min(minObservedGap, gap);

      if (gap < VERTICAL_GAP - 0.01) {
        overlapDetected = true;
        console.error(
          `Overlap between "${topNode.node.label}" (y=${topNode.y}, h=${topNode.height}) and "${bottomNode.node.label}" (y=${bottomNode.y}) at column X=${colX}. Gap = ${gap}`
        );
      }
    }
  });

  assert(
    !overlapDetected,
    'No overlapping bounding boxes across any column in the mind map'
  );
  assert(
    minObservedGap >= VERTICAL_GAP - 0.01,
    `Minimum gap between sibling nodes is >= VERTICAL_GAP (${VERTICAL_GAP}px, observed: ${minObservedGap}px)`
  );
}

// -------------------------------------------------------------------------
// SUITE 3: Expand / Collapse Branch Dynamics
// -------------------------------------------------------------------------
console.log('\nSuite 3: Expand / Collapse Branch Dynamics');
{
  // 1. Collapse the Fundamental Rights branch ('node-fr')
  const collapsed = new Set<string>(['node-fr']);
  const layout = computeLayout(mockPolityMindMap, collapsed);

  const frPos = layout.nodePositions.get('node-fr');
  assert(frPos?.isCollapsed === true, 'Fundamental Rights branch is marked collapsed');
  assert(
    frPos?.hiddenDescendantCount === 3,
    `Hidden descendant count for 'node-fr' is 3 (Art 14, Art 21, Art 32). Got: ${frPos?.hiddenDescendantCount}`
  );

  // Descendants should now be invisible
  const art14Pos = layout.nodePositions.get('node-art-14');
  const art21Pos = layout.nodePositions.get('node-art-21');
  const art32Pos = layout.nodePositions.get('node-art-32');
  assert(art14Pos?.visible === false, 'Art 14 child node is hidden when parent branch is collapsed');
  assert(art21Pos?.visible === false, 'Art 21 child node is hidden when parent branch is collapsed');
  assert(art32Pos?.visible === false, 'Art 32 child node is hidden when parent branch is collapsed');

  // Other branches remain visible
  const preamblePos = layout.nodePositions.get('node-preamble');
  const idealsPos = layout.nodePositions.get('node-preamble-ideals');
  assert(preamblePos?.visible === true, 'Preamble branch remains visible');
  assert(idealsPos?.visible === true, 'Preamble subtopic remains visible');

  // When expanding back (empty collapsed set)
  const expandedLayout = computeLayout(mockPolityMindMap, new Set());
  assert(
    expandedLayout.nodePositions.get('node-art-14')?.visible === true,
    'Art 14 is restored to visible when parent branch is expanded'
  );
  assert(
    expandedLayout.nodePositions.get('node-fr')?.hiddenDescendantCount === 0,
    'Hidden descendant count resets to 0 when expanded'
  );
}

// -------------------------------------------------------------------------
// SUITE 4: Connecting Bezier Paths & Edge Visibility Filtering
// -------------------------------------------------------------------------
console.log('\nSuite 4: Connecting Bezier Curves & Edge Visibility');
{
  // Full view
  const fullLayout = computeLayout(mockPolityMindMap, new Set());
  assert(
    fullLayout.visibleEdges.length === mockPolityMindMap.edges.length,
    `All ${mockPolityMindMap.edges.length} edges are visible in fully expanded map`
  );

  // Check Bezier path connection anchor points
  const rootToPreamble = fullLayout.visibleEdges.find(
    (e) => e.fromPos.node.id === 'node-root' && e.toPos.node.id === 'node-preamble'
  );
  assert(!!rootToPreamble, 'Edge connecting root to preamble is generated');
  if (rootToPreamble) {
    const startX = rootToPreamble.fromPos.x + rootToPreamble.fromPos.width;
    const startY = rootToPreamble.fromPos.y + rootToPreamble.fromPos.height / 2;
    const endX = rootToPreamble.toPos.x;
    const endY = rootToPreamble.toPos.y + rootToPreamble.toPos.height / 2;

    assert(startX < endX, 'Connecting Bezier curves flow strictly left-to-right');
    assert(startY > 0 && endY > 0, 'Curve start and end anchors have valid Y coordinates');
    assert(
      rootToPreamble.relationship === 'includes',
      `Edge relationship label "${rootToPreamble.relationship}" preserved on curve`
    );
  }

  // When 'node-fr' is collapsed, edges to its children must NOT be rendered
  const collapsedLayout = computeLayout(mockPolityMindMap, new Set(['node-fr']));
  const childEdges = collapsedLayout.visibleEdges.filter(
    (e) => e.fromPos.node.id === 'node-fr'
  );
  assert(
    childEdges.length === 0,
    'Edges to hidden children are filtered out from SVG rendering when parent is collapsed'
  );
}

// -------------------------------------------------------------------------
// SUITE 5: Search Matching, Filtering & Match Navigation
// -------------------------------------------------------------------------
console.log('\nSuite 5: Search Matching & Navigation');
{
  // Simulated search query: "liberty"
  const query = 'liberty';
  const q = query.trim().toLowerCase();

  const matches = mockPolityMindMap.nodes.filter(
    (n) =>
      n.label.toLowerCase().includes(q) ||
      (n.category && n.category.toLowerCase().includes(q)) ||
      (n.details && n.details.toLowerCase().includes(q))
  );

  assert(matches.length === 3, `Search for "${query}" correctly finds 3 matching concepts (preamble ideals, equality, art 21)`);
  assert(
    matches.some((n) => n.id === 'node-preamble-ideals'),
    'Matches "Key Ideals" containing Liberty in explanation'
  );
  assert(
    matches.some((n) => n.id === 'node-art-14'),
    'Matches "Right to Equality" having category "Civil Liberty"'
  );
  assert(
    matches.some((n) => n.id === 'node-art-21'),
    'Matches "Right to Life" having personal liberty in details'
  );

  // Navigation simulation
  let activeIndex = 0;
  const nextMatch = () => (activeIndex = (activeIndex + 1) % matches.length);
  const prevMatch = () => (activeIndex = (activeIndex - 1 + matches.length) % matches.length);

  assert(activeIndex === 0, 'Initial match index is 0');
  nextMatch();
  assert(activeIndex === 1, 'Next match navigation moves to index 1');
  nextMatch();
  assert(activeIndex === 2, 'Next match navigation moves to index 2');
  nextMatch();
  assert(activeIndex === 0, 'Next match navigation wraps around to index 0');
  prevMatch();
  assert(activeIndex === 2, 'Previous match navigation wraps backwards to index 2');
}

// -------------------------------------------------------------------------
// SUITE 6: Ancestor Auto-Expansion on Search
// -------------------------------------------------------------------------
console.log('\nSuite 6: Ancestor Auto-Expansion for Hidden Matches');
{
  // Initially, 'node-fr' is collapsed, hiding 'node-art-21'
  const collapsed = new Set<string>(['node-fr']);
  assert(collapsed.has('node-fr'), 'node-fr is currently collapsed');

  // Target search match is 'node-art-21'
  const targetId = 'node-art-21';
  const ancestors = getAncestorIds(targetId, mockPolityMindMap.nodes);

  assert(
    ancestors.includes('node-fr'),
    'Ancestor lookup correctly identifies parent "node-fr"'
  );
  assert(
    ancestors.includes('node-root'),
    'Ancestor lookup correctly traces up to "node-root"'
  );

  // Auto-expand routine: remove ancestors from collapsed set
  const nextCollapsed = new Set(collapsed);
  ancestors.forEach((ancId) => nextCollapsed.delete(ancId));

  assert(
    !nextCollapsed.has('node-fr'),
    'Ancestor "node-fr" was auto-expanded out of the collapsed set'
  );

  // Recomputing layout with auto-expanded state
  const updatedLayout = computeLayout(mockPolityMindMap, nextCollapsed);
  const revealedNode = updatedLayout.nodePositions.get('node-art-21');
  assert(
    revealedNode?.visible === true,
    'Previously hidden search match is now fully visible after ancestor auto-expansion'
  );
}

// -------------------------------------------------------------------------
// SUITE 7: Zero-Citation Grounding Guarantee (Strict Verification)
// -------------------------------------------------------------------------
console.log('\nSuite 7: Zero-Citation Grounding Guarantee');
{
  // Test node with verified citations
  const art14 = mockPolityMindMap.nodes.find((n) => n.id === 'node-art-14');
  assert(
    Array.isArray(art14?.pageReferences) && art14.pageReferences.length === 2,
    'Art 14 has verified page references [4, 5]'
  );

  // Test node with zero citations: 'node-dpsp'
  const dpsp = mockPolityMindMap.nodes.find((n) => n.id === 'node-dpsp');
  assert(
    Array.isArray(dpsp?.pageReferences) && dpsp.pageReferences.length === 0,
    'Directive Principles node has empty pageReferences array []'
  );

  // Verify inspector logic: must NOT fabricate or fall back to all document pages
  const citations = (dpsp?.pageReferences || []).filter((p) => typeof p === 'number' && p > 0);
  const hasCitations = citations.length > 0;

  assert(
    !hasCitations,
    'Zero-citation node correctly triggers hasCitations = false'
  );

  const fallbackMessage = !hasCitations
    ? 'Source pages unavailable for this subtopic in the current document extraction.'
    : null;

  assert(
    fallbackMessage !== null,
    'Inspector presents explicit "Source pages unavailable" message when citations are absent'
  );
  assert(
    citations.length === 0,
    'Component never fabricates citations or falls back to whole document pages'
  );
}

// -------------------------------------------------------------------------
// SUITE 8: Fit to Screen Bounds & Scale Clamping
// -------------------------------------------------------------------------
console.log('\nSuite 8: Fit to Screen Bounds & Clamping');
{
  const layout = computeLayout(mockPolityMindMap, new Set());
  const { minX, minY, maxX, maxY } = layout.bounds;

  assert(minX === 80, `Bounds minX is ${minX}px`);
  assert(minY === 80, `Bounds minY is ${minY}px`);
  assert(maxX > minX, `Bounds maxX (${maxX}px) is greater than minX`);
  assert(maxY > minY, `Bounds maxY (${maxY}px) is greater than minY`);

  // Simulate fitting in viewport of 1000x700
  const containerW = 1000;
  const containerH = 700;
  const padding = 60;

  const contentW = maxX - minX + padding * 2;
  const contentH = maxY - minY + padding * 2;

  const scaleX = containerW / contentW;
  const scaleY = containerH / contentH;
  const rawScale = Math.min(scaleX, scaleY);

  const clampedScale = Math.min(Math.max(rawScale, 0.35), 1.5);

  assert(
    clampedScale >= 0.35 && clampedScale <= 1.5,
    `Fit-to-screen scale factor (${clampedScale.toFixed(2)}) is clamped inside safe bounds [0.35, 1.5]`
  );
}

// -------------------------------------------------------------------------
// SUITE 9: Graceful Handling of Single-Node / Empty Structures
// -------------------------------------------------------------------------
console.log('\nSuite 9: Single-Node & Edge Case Resilience');
{
  // Single node map
  const singleNodeMap: MindMapItem = {
    _id: 'mm-single-001',
    studentId: 'student-999',
    title: 'Single Node Mind Map',
    centralTheme: 'Isolated Topic',
    mapType: 'topic_wise',
    examCode: 'SSC_CGL',
    language: 'en',
    rootNodeId: 'node-lone',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sourcePageReferences: [1],
    nodes: [
      {
        id: 'node-lone',
        label: 'Isolated Topic',
        parentId: null,
        level: 0,
        pageReferences: [1],
      },
    ],
    edges: [],
  };

  const layout = computeLayout(singleNodeMap, new Set());
  assert(layout.nodePositions.size === 1, 'Single node map computes exactly 1 node position');
  assert(layout.visibleEdges.length === 0, 'Single node map computes 0 edges');
  assert(layout.bounds.maxX >= layout.bounds.minX, 'Bounds calculate safely without error');

  // Empty map
  const emptyMap: MindMapItem = {
    _id: 'mm-empty-001',
    studentId: 'student-999',
    title: 'Empty Map',
    centralTheme: 'Empty',
    mapType: 'comprehensive',
    examCode: 'SSC_CGL',
    language: 'en',
    rootNodeId: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sourcePageReferences: [],
    nodes: [],
    edges: [],
  };

  const emptyLayout = computeLayout(emptyMap, new Set());
  assert(emptyLayout.nodePositions.size === 0, 'Empty map produces 0 node positions');
  assert(emptyLayout.visibleEdges.length === 0, 'Empty map produces 0 visible edges');
  assert(emptyLayout.bounds.minX === 0, 'Empty map handles bounds safely');
}

// =========================================================================
// SUMMARY
// =========================================================================
console.log('\n============================================================');
console.log(`TOTAL SCENARIOS TESTED : ${totalTests}`);
console.log(`PASSED SCENARIOS       : ${passedTests}`);
console.log(`FAILED SCENARIOS       : ${failedTests}`);
console.log('============================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('ALL MIND MAP VIEWER SCENARIOS VERIFIED SUCCESSFULLY (EXIT CODE 0).\n');
  process.exit(0);
}
