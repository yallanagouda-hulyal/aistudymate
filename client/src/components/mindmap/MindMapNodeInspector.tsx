import React from 'react';
import {
  X,
  BookOpen,
  ArrowRight,
  CornerDownRight,
  ExternalLink,
  Layers,
  Sparkles,
  Info,
  CheckCircle2,
  FolderTree,
} from 'lucide-react';
import { MindMapNode, MindMapEdge } from '../../types/ai';

export interface MindMapNodeInspectorProps {
  selectedNode: MindMapNode | null;
  allNodes: MindMapNode[];
  edges?: MindMapEdge[];
  onSelectNode: (nodeId: string) => void;
  onClose: () => void;
  onNavigateToPage?: (pageNumber: number) => void;
  documentTitle?: string;
  totalDocumentPages?: number;
}

export const MindMapNodeInspector: React.FC<MindMapNodeInspectorProps> = ({
  selectedNode,
  allNodes,
  edges = [],
  onSelectNode,
  onClose,
  onNavigateToPage,
  documentTitle,
  totalDocumentPages,
}) => {
  if (!selectedNode) return null;

  // Find parent node
  const parentNode = selectedNode.parentId
    ? allNodes.find((n) => n.id === selectedNode.parentId)
    : null;

  // Find child nodes
  const childNodes = allNodes.filter((n) => n.parentId === selectedNode.id);

  // Find direct relationship label if defined in edges
  const parentEdge = selectedNode.parentId
    ? edges.find((e) => e.from === selectedNode.parentId && e.to === selectedNode.id)
    : null;

  // Level badge configuration
  const level = selectedNode.level ?? 0;
  const levelLabels = ['Central Theme', 'Primary Branch', 'Subtopic', 'Detail Point'];
  const levelLabel = levelLabels[level] || `Level ${level}`;

  const levelColorMap: Record<number, { bg: string; text: string; border: string }> = {
    0: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
    1: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
    2: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
    3: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  };
  const colorScheme = levelColorMap[level] || {
    bg: 'bg-slate-50',
    text: 'text-slate-700',
    border: 'border-slate-200',
  };

  const citations = selectedNode.pageReferences || [];
  const hasCitations = citations.length > 0;

  return (
    <aside
      role="complementary"
      aria-label="Node Inspector"
      className="w-full sm:w-80 md:w-96 bg-white border-l border-slate-200 flex flex-col h-full shadow-lg z-20 shrink-0"
    >
      {/* Inspector Header */}
      <div className="p-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50/70">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${colorScheme.bg} ${colorScheme.text} ${colorScheme.border}`}
            >
              <Layers className="w-3 h-3" />
              <span>{levelLabel}</span>
            </span>

            {selectedNode.category && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                {selectedNode.category}
              </span>
            )}
          </div>

          <h3 className="text-base font-semibold text-slate-900 leading-snug break-words">
            {selectedNode.label}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Inspector"
          className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">
        {/* Concept Details */}
        <section aria-labelledby="concept-details-heading">
          <h4
            id="concept-details-heading"
            className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-brand-600" />
            <span>Concept Explanation</span>
          </h4>
          <div className="bg-slate-50 border border-slate-200/90 rounded-lg p-3 text-slate-700 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
            {selectedNode.details ? (
              selectedNode.details
            ) : (
              <span className="text-slate-400 italic">No additional details recorded for this concept.</span>
            )}
          </div>
        </section>

        {/* Source Page Citations (Critical Grounding Rule) */}
        <section aria-labelledby="source-citations-heading">
          <h4
            id="source-citations-heading"
            className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5 text-slate-500" />
            <span>Source Grounding</span>
          </h4>

          {hasCitations ? (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50/80 border border-emerald-200/90 rounded px-2.5 py-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                <span>Verified against document source pages:</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {citations.map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => onNavigateToPage?.(page)}
                    disabled={!onNavigateToPage}
                    title={
                      onNavigateToPage
                        ? `Jump to Page ${page} in PDF reader`
                        : `Cited on Page ${page}`
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-white border border-slate-300 text-slate-800 shadow-sm hover:border-brand-500 hover:text-brand-700 hover:bg-brand-50/50 transition-all cursor-pointer disabled:cursor-default"
                  >
                    <BookOpen className="w-3 h-3 text-brand-600" />
                    <span>Page {page}</span>
                    {onNavigateToPage && (
                      <ExternalLink className="w-2.5 h-2.5 text-slate-400 group-hover:text-brand-600" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 p-3 bg-amber-50/70 border border-amber-200/80 rounded-lg text-xs text-amber-800">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-900">Source pages unavailable</p>
                <p className="mt-0.5 text-amber-700 text-[11px] leading-normal">
                  No specific source page citations are attached to this conceptual node. Citations were not fabricated.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Parent Concept Navigation */}
        <section aria-labelledby="parent-concept-heading">
          <h4
            id="parent-concept-heading"
            className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"
          >
            <FolderTree className="w-3.5 h-3.5 text-slate-500" />
            <span>Parent Concept</span>
          </h4>

          {parentNode ? (
            <button
              type="button"
              onClick={() => onSelectNode(parentNode.id)}
              className="w-full text-left p-2.5 bg-white border border-slate-200 rounded-lg hover:border-brand-400 hover:bg-slate-50/70 transition-all flex items-center justify-between group cursor-pointer"
            >
              <div className="flex-1 min-w-0 pr-2">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                  {parentEdge?.relationship ? `Relationship: ${parentEdge.relationship}` : 'Parent Branch'}
                </span>
                <span className="text-xs font-medium text-slate-800 group-hover:text-brand-700 truncate block">
                  {parentNode.label}
                </span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-600 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </button>
          ) : (
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              <span>Central Root Concept (Root node has no parent)</span>
            </div>
          )}
        </section>

        {/* Child Subtopics Navigation */}
        <section aria-labelledby="child-concepts-heading">
          <h4
            id="child-concepts-heading"
            className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center justify-between"
          >
            <span className="flex items-center gap-1.5">
              <CornerDownRight className="w-3.5 h-3.5 text-slate-500" />
              <span>Subtopics & Details</span>
            </span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
              {childNodes.length}
            </span>
          </h4>

          {childNodes.length > 0 ? (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
              {childNodes.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => onSelectNode(child.id)}
                  className="w-full text-left p-2 bg-white border border-slate-200 rounded-md hover:border-brand-400 hover:bg-slate-50/70 transition-all flex items-center justify-between group cursor-pointer"
                >
                  <div className="flex-1 min-w-0 pr-2">
                    <span className="text-xs font-medium text-slate-800 group-hover:text-brand-700 truncate block">
                      {child.label}
                    </span>
                    {child.category && (
                      <span className="text-[10px] text-slate-400 truncate block">
                        {child.category}
                      </span>
                    )}
                  </div>
                  <ArrowRight className="w-3 h-3 text-slate-300 group-hover:text-brand-600 shrink-0" />
                </button>
              ))}
            </div>
          ) : (
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-400 italic">
              Leaf node (No further subtopics beneath this point).
            </div>
          )}
        </section>
      </div>

      {/* Inspector Footer with Document Provenance */}
      {documentTitle && (
        <div className="p-3 border-t border-slate-200 bg-slate-50/80 text-[11px] text-slate-500 flex items-center justify-between">
          <span className="truncate pr-2 font-medium text-slate-600" title={documentTitle}>
            {documentTitle}
          </span>
          {typeof totalDocumentPages === 'number' && (
            <span className="text-slate-400 shrink-0 font-mono">
              {totalDocumentPages} page(s)
            </span>
          )}
        </div>
      )}
    </aside>
  );
};
