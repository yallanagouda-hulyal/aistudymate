import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
  BookOpen,
  HelpCircle,
  Download,
} from 'lucide-react';
import { MindMapItem, MindMapNode } from '../../types/ai';
import { MindMapNodeInspector } from './MindMapNodeInspector';

export interface InteractiveMindMapViewerProps {
  mindMap: MindMapItem;
  onNavigateToPage?: (pageNumber: number) => void;
  onExportClick?: () => void;
  className?: string;
  initialSelectedNodeId?: string;
}

// Layout constants for collision-free hierarchical rendering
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

export const InteractiveMindMapViewer: React.FC<InteractiveMindMapViewerProps> = ({
  mindMap,
  onNavigateToPage,
  onExportClick,
  className = '',
  initialSelectedNodeId,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Interaction State
  const [scale, setScale] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(initialSelectedNodeId || null);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());

  // Search State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeMatchIndex, setActiveMatchIndex] = useState<number>(0);
  const [showInspector, setShowInspector] = useState<boolean>(true);
  const [showHelp, setShowHelp] = useState<boolean>(false);

  // Map Data Guard
  const rawNodes = mindMap?.nodes || [];
  const rawEdges = mindMap?.edges || [];

  // Graph Adjacency Structures
  const { nodeMap, childrenMap, rootNode } = useMemo(() => {
    const nMap = new Map<string, MindMapNode>();
    const cMap = new Map<string, string[]>();

    for (const node of rawNodes) {
      nMap.set(node.id, node);
      cMap.set(node.id, []);
    }

    let root: MindMapNode | undefined;
    for (const node of rawNodes) {
      if (node.id === mindMap.rootNodeId || !node.parentId || node.level === 0) {
        if (!root) root = node;
      }
      if (node.parentId && cMap.has(node.parentId)) {
        cMap.get(node.parentId)!.push(node.id);
      }
    }

    if (!root && rawNodes.length > 0) {
      root = rawNodes[0];
    }

    return { nodeMap: nMap, childrenMap: cMap, rootNode: root };
  }, [rawNodes, mindMap.rootNodeId]);

  // Compute Descendant Counts
  const getDescendantCount = useCallback(
    (nodeId: string): number => {
      const children = childrenMap.get(nodeId) || [];
      let total = children.length;
      for (const childId of children) {
        total += getDescendantCount(childId);
      }
      return total;
    },
    [childrenMap]
  );

  // Search Matching Nodes
  const matchingNodeIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return rawNodes
      .filter(
        (n) =>
          n.label.toLowerCase().includes(q) ||
          (n.details && n.details.toLowerCase().includes(q)) ||
          (n.category && n.category.toLowerCase().includes(q))
      )
      .map((n) => n.id);
  }, [rawNodes, searchQuery]);

  // Auto-expand ancestors when search matches
  useEffect(() => {
    if (matchingNodeIds.length > 0) {
      const newCollapsed = new Set(collapsedIds);
      let changed = false;

      for (const matchId of matchingNodeIds) {
        let curr = nodeMap.get(matchId);
        while (curr && curr.parentId) {
          if (newCollapsed.has(curr.parentId)) {
            newCollapsed.delete(curr.parentId);
            changed = true;
          }
          curr = nodeMap.get(curr.parentId);
        }
      }

      if (changed) {
        setCollapsedIds(newCollapsed);
      }

      const targetId = matchingNodeIds[activeMatchIndex] || matchingNodeIds[0];
      setSelectedNodeId(targetId);
    }
  }, [matchingNodeIds, activeMatchIndex, nodeMap]);

  // ---------------------------------------------------------------------------
  // DETERMINISTIC HIERARCHICAL TREE LAYOUT ALGORITHM
  // ---------------------------------------------------------------------------
  const { positions, bounds } = useMemo(() => {
    if (!rootNode) {
      return {
        positions: new Map<string, ComputedNodePosition>(),
        bounds: { minX: 0, maxX: 400, minY: 0, maxY: 300 },
      };
    }

    const posMap = new Map<string, ComputedNodePosition>();

    // 1. Recursive Subtree Height Calculation (Post-order traversal)
    const computeSubtreeHeights = (nodeId: string): number => {
      const node = nodeMap.get(nodeId);
      if (!node) return 0;

      const isRoot = node.id === rootNode.id;
      const w = isRoot ? ROOT_WIDTH : CARD_WIDTH;
      const h = isRoot ? ROOT_HEIGHT : CARD_HEIGHT;
      const children = childrenMap.get(nodeId) || [];
      const hasChildren = children.length > 0;
      const isCollapsed = collapsedIds.has(nodeId);

      if (!hasChildren || isCollapsed) {
        posMap.set(nodeId, {
          node,
          x: 0,
          y: 0,
          width: w,
          height: h,
          subtreeHeight: h,
          visible: true,
          hasChildren,
          isCollapsed,
          hiddenDescendantCount: isCollapsed ? getDescendantCount(nodeId) : 0,
          childIds: children,
        });
        return h;
      }

      let totalChildHeight = 0;
      for (const childId of children) {
        totalChildHeight += computeSubtreeHeights(childId);
      }
      totalChildHeight += (children.length - 1) * VERTICAL_GAP;

      const subtreeH = Math.max(h, totalChildHeight);

      posMap.set(nodeId, {
        node,
        x: 0,
        y: 0,
        width: w,
        height: h,
        subtreeHeight: subtreeH,
        visible: true,
        hasChildren,
        isCollapsed: false,
        hiddenDescendantCount: 0,
        childIds: children,
      });

      return subtreeH;
    };

    computeSubtreeHeights(rootNode.id);

    // 2. Recursive Position Assignment (Top-down traversal)
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    const assignCoordinates = (nodeId: string, currentX: number, topY: number) => {
      const pos = posMap.get(nodeId);
      if (!pos) return;

      const children = pos.childIds;
      const isCollapsed = pos.isCollapsed;

      if (!pos.hasChildren || isCollapsed || children.length === 0) {
        // Center node vertically in its single-card slot
        pos.x = currentX;
        pos.y = topY + (pos.subtreeHeight - pos.height) / 2;
      } else {
        // Place visible children
        let currentChildTop = topY;
        const childYs: number[] = [];

        for (const childId of children) {
          const childPos = posMap.get(childId);
          if (!childPos) continue;

          assignCoordinates(
            childId,
            currentX + pos.width + HORIZONTAL_SPACING,
            currentChildTop
          );

          childYs.push(childPos.y + childPos.height / 2);
          currentChildTop += childPos.subtreeHeight + VERTICAL_GAP;
        }

        // Center parent vertically relative to its children's center-points
        const firstChildCenter = childYs[0];
        const lastChildCenter = childYs[childYs.length - 1];
        const childrenCenter = (firstChildCenter + lastChildCenter) / 2;

        pos.x = currentX;
        pos.y = childrenCenter - pos.height / 2;
      }

      minX = Math.min(minX, pos.x);
      maxX = Math.max(maxX, pos.x + pos.width);
      minY = Math.min(minY, pos.y);
      maxY = Math.max(maxY, pos.y + pos.height);
    };

    assignCoordinates(rootNode.id, 40, 40);

    return {
      positions: posMap,
      bounds: {
        minX: Number.isFinite(minX) ? minX : 0,
        maxX: Number.isFinite(maxX) ? maxX : 500,
        minY: Number.isFinite(minY) ? minY : 0,
        maxY: Number.isFinite(maxY) ? maxY : 400,
      },
    };
  }, [rootNode, nodeMap, childrenMap, collapsedIds, getDescendantCount]);

  // Fit to Screen Functionality
  const fitToScreen = useCallback(() => {
    if (!containerRef.current) return;
    const { clientWidth, clientHeight } = containerRef.current;
    if (clientWidth === 0 || clientHeight === 0) return;

    const inspectorOffset = showInspector && selectedNodeId ? 320 : 0;
    const availableWidth = Math.max(200, clientWidth - inspectorOffset - 80);
    const availableHeight = Math.max(200, clientHeight - 80);

    const treeWidth = bounds.maxX - bounds.minX;
    const treeHeight = bounds.maxY - bounds.minY;

    if (treeWidth <= 0 || treeHeight <= 0) return;

    const scaleX = availableWidth / treeWidth;
    const scaleY = availableHeight / treeHeight;
    const newScale = Math.min(Math.max(Math.min(scaleX, scaleY), 0.35), 1.25);

    const centeredX = 40 + (availableWidth - treeWidth * newScale) / 2 - bounds.minX * newScale;
    const centeredY = (clientHeight - treeHeight * newScale) / 2 - bounds.minY * newScale;

    setScale(newScale);
    setPan({ x: Math.max(20, centeredX), y: Math.max(20, centeredY) });
  }, [bounds, showInspector, selectedNodeId]);

  // Auto-fit on initial render or when mind map changes
  useEffect(() => {
    const timer = setTimeout(() => {
      fitToScreen();
    }, 50);
    return () => clearTimeout(timer);
  }, [mindMap._id, fitToScreen]);

  // Zoom Controls
  const handleZoomIn = () => setScale((s) => Math.min(2.5, +(s * 1.2).toFixed(2)));
  const handleZoomOut = () => setScale((s) => Math.max(0.3, +(s / 1.2).toFixed(2)));
  const handleResetZoom = () => {
    setScale(1);
    setPan({ x: 50, y: 50 });
  };

  // Toggle Branch Collapse
  const handleToggleCollapse = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  // Pan via Mouse / Touch Drag
  const handleMouseDown = (e: React.MouseEvent) => {
    // Only pan if clicking canvas background (not buttons or cards)
    if ((e.target as HTMLElement).closest('.interactive-node-card')) return;
    setIsPanning(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => setIsPanning(false);

  // Wheel Zoom / Pan
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92;
      setScale((s) => Math.min(2.5, Math.max(0.3, +(s * zoomFactor).toFixed(2))));
    } else {
      setPan((p) => ({
        x: p.x - e.deltaX * 0.7,
        y: p.y - e.deltaY * 0.7,
      }));
    }
  };

  // Search Navigation
  const handleNextMatch = () => {
    if (matchingNodeIds.length === 0) return;
    const nextIdx = (activeMatchIndex + 1) % matchingNodeIds.length;
    setActiveMatchIndex(nextIdx);
    setSelectedNodeId(matchingNodeIds[nextIdx]);
  };

  const handlePrevMatch = () => {
    if (matchingNodeIds.length === 0) return;
    const prevIdx = (activeMatchIndex - 1 + matchingNodeIds.length) % matchingNodeIds.length;
    setActiveMatchIndex(prevIdx);
    setSelectedNodeId(matchingNodeIds[prevIdx]);
  };

  // Keyboard Navigation Support
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setSelectedNodeId(null);
      setSearchQuery('');
    } else if (e.key === '+' || e.key === '=') {
      handleZoomIn();
    } else if (e.key === '-' || e.key === '_') {
      handleZoomOut();
    } else if (e.key === '0') {
      handleResetZoom();
    }
  };

  // Selected Node Reference
  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) || null : null;

  // Connecting Edges between visible nodes
  const visibleEdges = useMemo(() => {
    const edgeList: Array<{
      id: string;
      fromPos: ComputedNodePosition;
      toPos: ComputedNodePosition;
      relationship?: string;
    }> = [];

    positions.forEach((pos, nodeId) => {
      if (!pos.visible || pos.isCollapsed) return;

      for (const childId of pos.childIds) {
        const childPos = positions.get(childId);
        if (childPos && childPos.visible) {
          const directEdge = rawEdges.find((e) => e.from === nodeId && e.to === childId);
          edgeList.push({
            id: `${nodeId}->${childId}`,
            fromPos: pos,
            toPos: childPos,
            relationship: directEdge?.relationship,
          });
        }
      }
    });

    return edgeList;
  }, [positions, rawEdges]);

  // Color mapping helper
  const getNodeColorTheme = (level: number, isSelected: boolean, isMatching: boolean) => {
    if (isMatching) {
      return {
        cardBg: 'bg-amber-50',
        cardBorder: 'border-amber-400 ring-2 ring-amber-300',
        badgeBg: 'bg-amber-200 text-amber-900',
        badgeText: 'text-amber-900',
        textColor: 'text-amber-950',
        accentColor: '#f59e0b',
      };
    }
    if (isSelected) {
      return {
        cardBg: 'bg-brand-50/90',
        cardBorder: 'border-brand-500 ring-2 ring-brand-400/80 shadow-md',
        badgeBg: 'bg-brand-100 text-brand-800',
        badgeText: 'text-brand-800',
        textColor: 'text-brand-950',
        accentColor: '#7c3aed',
      };
    }

    switch (level) {
      case 0:
        return {
          cardBg: 'bg-gradient-to-br from-purple-50 via-white to-purple-50/40',
          cardBorder: 'border-purple-300 shadow-sm',
          badgeBg: 'bg-purple-100 text-purple-800',
          badgeText: 'text-purple-800',
          textColor: 'text-purple-950',
          accentColor: '#9333ea',
        };
      case 1:
        return {
          cardBg: 'bg-white',
          cardBorder: 'border-indigo-200 shadow-xs hover:border-indigo-300',
          badgeBg: 'bg-indigo-50 text-indigo-700',
          badgeText: 'text-indigo-700',
          textColor: 'text-slate-900',
          accentColor: '#4f46e5',
        };
      case 2:
        return {
          cardBg: 'bg-white',
          cardBorder: 'border-teal-200/90 shadow-xs hover:border-teal-300',
          badgeBg: 'bg-teal-50 text-teal-700',
          badgeText: 'text-teal-700',
          textColor: 'text-slate-800',
          accentColor: '#0d9488',
        };
      default:
        return {
          cardBg: 'bg-white',
          cardBorder: 'border-slate-200 shadow-xs hover:border-slate-300',
          badgeBg: 'bg-slate-100 text-slate-600',
          badgeText: 'text-slate-600',
          textColor: 'text-slate-800',
          accentColor: '#64748b',
        };
    }
  };

  // Empty / Malformed Guard
  if (!rawNodes || rawNodes.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center p-8 bg-slate-50 border border-slate-200 rounded-xl text-center ${className}`}>
        <Layers className="w-10 h-10 text-slate-300 mb-3" />
        <h4 className="text-sm font-semibold text-slate-700">Mind Map Empty or Unavailable</h4>
        <p className="text-xs text-slate-500 max-w-sm mt-1">
          This mind map contains no concept nodes. Try re-generating the map from your study document.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Interactive Mind Map"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onWheel={handleWheel}
      className={`relative w-full h-full min-h-[500px] flex overflow-hidden bg-slate-100/60 select-none outline-none ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      } ${className}`}
    >
      {/* ------------------------------------------------------------- */}
      {/* TOP FLOATING CONTROLS TOOLBAR                                 */}
      {/* ------------------------------------------------------------- */}
      <div className="absolute top-3 left-3 right-3 sm:right-auto z-10 flex flex-wrap items-center gap-2 pointer-events-auto">
        {/* Search Input Bar */}
        <div className="flex items-center bg-white/95 backdrop-blur-xs border border-slate-200/90 rounded-lg shadow-xs px-2.5 py-1.5 text-xs text-slate-700">
          <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setActiveMatchIndex(0);
            }}
            placeholder="Search concepts, topics, facts..."
            aria-label="Search mind map concepts"
            className="bg-transparent border-none outline-none text-xs text-slate-800 w-36 sm:w-52 placeholder:text-slate-400"
          />
          {searchQuery && (
            <div className="flex items-center gap-1 border-l border-slate-200 pl-2 ml-1">
              <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                {matchingNodeIds.length > 0
                  ? `${activeMatchIndex + 1}/${matchingNodeIds.length}`
                  : '0 found'}
              </span>
              <button
                type="button"
                onClick={handlePrevMatch}
                disabled={matchingNodeIds.length <= 1}
                aria-label="Previous match"
                className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
              >
                <ChevronUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleNextMatch}
                disabled={matchingNodeIds.length <= 1}
                aria-label="Next match"
                className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
              >
                <ChevronDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveMatchIndex(0);
                }}
                aria-label="Clear search"
                className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {/* Viewport Zoom & Action Controls */}
        <div className="flex items-center bg-white/95 backdrop-blur-xs border border-slate-200/90 rounded-lg shadow-xs px-1 py-1 gap-0.5 text-slate-700">
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom In (+)"
            aria-label="Zoom in"
            className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom Out (-)"
            aria-label="Zoom out"
            className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetZoom}
            title="Reset Zoom (100%)"
            aria-label="Reset zoom"
            className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer text-[11px] font-mono px-2"
          >
            {Math.round(scale * 100)}%
          </button>
          <div className="w-px h-4 bg-slate-200 mx-0.5" />
          <button
            type="button"
            onClick={fitToScreen}
            title="Fit to Screen"
            aria-label="Fit to screen"
            className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setCollapsedIds(new Set());
              setTimeout(fitToScreen, 40);
            }}
            title="Expand All Branches"
            aria-label="Expand all branches"
            className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowHelp((h) => !h)}
            title="Keyboard shortcuts & Navigation help"
            aria-label="Help"
            className={`p-1.5 rounded transition-colors cursor-pointer ${
              showHelp ? 'bg-purple-100 text-purple-700' : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          {onExportClick && (
            <>
              <div className="w-px h-4 bg-slate-200 mx-0.5" />
              <button
                type="button"
                onClick={onExportClick}
                title="Export Mind Map"
                aria-label="Export mind map"
                className="p-1.5 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Map Type & Node Stats Pill */}
        <div className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 bg-white/90 backdrop-blur-xs border border-slate-200/90 rounded-lg shadow-xs text-xs text-slate-600 font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="capitalize">{mindMap.mapType.replace('_', ' ')}</span>
          <span className="text-slate-300">|</span>
          <span className="font-mono text-[11px] text-slate-500">{rawNodes.length} nodes</span>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* KEYBOARD SHORTCUTS HELP OVERLAY                               */}
      {/* ------------------------------------------------------------- */}
      {showHelp && (
        <div className="absolute top-16 left-3 z-30 bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl shadow-xl p-4 w-72 text-xs text-slate-700 space-y-2 pointer-events-auto animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-200">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              <span>Mind Map Navigation</span>
            </span>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="p-0.5 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <ul className="space-y-1.5 text-[11px]">
            <li className="flex justify-between">
              <span className="text-slate-500">Pan Canvas:</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">Click & Drag</kbd>
            </li>
            <li className="flex justify-between">
              <span className="text-slate-500">Zoom:</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">Ctrl + Scroll / + -</kbd>
            </li>
            <li className="flex justify-between">
              <span className="text-slate-500">Select Node:</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">Click Node Card</kbd>
            </li>
            <li className="flex justify-between">
              <span className="text-slate-500">Expand / Collapse:</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">Click [+/-] Pill</kbd>
            </li>
            <li className="flex justify-between">
              <span className="text-slate-500">Fit View:</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">Fit Button</kbd>
            </li>
            <li className="flex justify-between">
              <span className="text-slate-500">Deselect / Close:</span>
              <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono">Escape</kbd>
            </li>
          </ul>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* INTERACTIVE SVG CANVAS LAYER                                  */}
      {/* ------------------------------------------------------------- */}
      <div className="flex-1 w-full h-full relative overflow-hidden">
        <svg
          ref={svgRef}
          aria-hidden="true"
          className="w-full h-full absolute inset-0 pointer-events-none"
        >
          <defs>
            {/* Smooth drop shadow for node cards */}
            <filter id="node-shadow" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.06" />
            </filter>
            {/* Highlighted node glow */}
            <filter id="node-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#7c3aed" floodOpacity="0.3" />
            </filter>
          </defs>

          {/* Canvas Transform Group */}
          <g transform={`translate(${pan.x}, ${pan.y}) scale(${scale})`}>
            {/* 1. Connecting Cubic Bezier Paths */}
            {visibleEdges.map(({ id, fromPos, toPos, relationship }) => {
              const startX = fromPos.x + fromPos.width;
              const startY = fromPos.y + fromPos.height / 2;
              const endX = toPos.x;
              const endY = toPos.y + toPos.height / 2;
              const deltaX = endX - startX;

              const cp1X = startX + deltaX * 0.45;
              const cp1Y = startY;
              const cp2X = startX + deltaX * 0.55;
              const cp2Y = endY;

              const pathD = `M ${startX} ${startY} C ${cp1X} ${cp1Y}, ${cp2X} ${cp2Y}, ${endX} ${endY}`;
              const isPathActive =
                selectedNodeId === fromPos.node.id || selectedNodeId === toPos.node.id;

              const midX = (startX + endX) / 2;
              const midY = (startY + endY) / 2;

              return (
                <g key={id} className="transition-opacity duration-200">
                  <path
                    d={pathD}
                    fill="none"
                    stroke={isPathActive ? '#7c3aed' : '#cbd5e1'}
                    strokeWidth={isPathActive ? 2.5 : 1.75}
                    strokeDasharray={relationship ? '4,4' : undefined}
                  />

                  {/* Optional Relationship Label Pill along edge */}
                  {relationship && deltaX > 70 && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x="-28"
                        y="-8"
                        width="56"
                        height="16"
                        rx="4"
                        fill="#ffffff"
                        stroke="#e2e8f0"
                        strokeWidth="1"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fontSize="9"
                        fill="#64748b"
                        fontFamily="system-ui, -apple-system, sans-serif"
                      >
                        {relationship.length > 10 ? `${relationship.slice(0, 9)}…` : relationship}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {/* ------------------------------------------------------------- */}
        {/* INTERACTIVE HTML NODE CARDS LAYER                            */}
        {/* ------------------------------------------------------------- */}
        <div
          className="absolute inset-0 pointer-events-none origin-top-left"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          }}
        >
          {Array.from(positions.values()).map((pos) => {
            const { node, x, y, width, height, isCollapsed, hasChildren, hiddenDescendantCount } = pos;
            const isSelected = selectedNodeId === node.id;
            const isMatching = matchingNodeIds.includes(node.id);
            const level = node.level ?? 0;
            const isRoot = level === 0;

            const theme = getNodeColorTheme(level, isSelected, isMatching);
            const citations = node.pageReferences || [];

            return (
              <div
                key={node.id}
                role="button"
                tabIndex={0}
                aria-label={`Concept: ${node.label}, ${node.category || 'Topic'}, ${isCollapsed ? 'collapsed' : 'expanded'}`}
                aria-pressed={isSelected}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedNodeId(node.id);
                  setShowInspector(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedNodeId(node.id);
                    setShowInspector(true);
                  }
                }}
                style={{
                  position: 'absolute',
                  left: `${x}px`,
                  top: `${y}px`,
                  width: `${width}px`,
                  height: `${height}px`,
                }}
                className={`interactive-node-card pointer-events-auto rounded-xl border p-2.5 flex flex-col justify-between transition-all duration-150 cursor-pointer ${
                  theme.cardBg
                } ${theme.cardBorder} hover:shadow-md hover:-translate-y-0.5`}
              >
                {/* Node Header Row: Category Badge & Citation pill */}
                <div className="flex items-center justify-between gap-1 w-full overflow-hidden">
                  <div className="flex items-center gap-1 min-w-0">
                    <span
                      className={`inline-block px-1.5 py-0.2 text-[9.5px] font-semibold rounded truncate max-w-[110px] ${theme.badgeBg}`}
                    >
                      {node.category || (isRoot ? 'Central Theme' : `Level ${level}`)}
                    </span>

                    {/* Verified Page Citation Badge on Node Card */}
                    {citations.length > 0 && (
                      <span
                        title={`Verified citations on page(s): ${citations.join(', ')}`}
                        className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded text-[9px] font-mono font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0"
                      >
                        <BookOpen className="w-2.5 h-2.5 text-emerald-600" />
                        <span>p.{citations.slice(0, 2).join(',')}{citations.length > 2 ? '…' : ''}</span>
                      </span>
                    )}
                  </div>

                  {/* Expand / Collapse Pill Button */}
                  {hasChildren && (
                    <button
                      type="button"
                      onClick={(e) => handleToggleCollapse(node.id, e)}
                      aria-label={isCollapsed ? `Expand ${hiddenDescendantCount} subtopics` : 'Collapse subtopics'}
                      title={isCollapsed ? `Expand ${hiddenDescendantCount} subtopics` : 'Collapse branch'}
                      className={`px-1.5 py-0.2 text-[10px] font-semibold rounded-full border transition-transform hover:scale-105 cursor-pointer shrink-0 ${
                        isCollapsed
                          ? 'bg-purple-600 text-white border-purple-700 shadow-xs'
                          : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {isCollapsed ? `+${hiddenDescendantCount}` : '−'}
                    </button>
                  )}
                </div>

                {/* Node Concept Title */}
                <div className="flex-1 flex items-center min-w-0 mt-0.5">
                  <h4
                    className={`text-xs font-semibold leading-tight line-clamp-2 ${theme.textColor}`}
                    title={node.label}
                  >
                    {node.label}
                  </h4>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* RIGHT NODE INSPECTOR DRAWER                                   */}
      {/* ------------------------------------------------------------- */}
      {showInspector && selectedNode && (
        <MindMapNodeInspector
          selectedNode={selectedNode}
          allNodes={rawNodes}
          edges={rawEdges}
          onSelectNode={(nodeId) => setSelectedNodeId(nodeId)}
          onClose={() => setSelectedNodeId(null)}
          onNavigateToPage={onNavigateToPage}
          documentTitle={
            typeof mindMap.documentId === 'object' && mindMap.documentId
              ? mindMap.documentId.originalFileName
              : undefined
          }
          totalDocumentPages={
            typeof mindMap.documentId === 'object' && mindMap.documentId
              ? mindMap.documentId.pageCount
              : undefined
          }
        />
      )}
    </div>
  );
};
