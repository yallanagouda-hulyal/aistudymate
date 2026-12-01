import React, { useState, useMemo } from 'react';
import {
  FileText,
  ExternalLink,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react';
import { PageMetadata } from '../../types/document';

export interface SourceCitationPanelProps {
  documentName: string;
  totalDocumentPages: number;
  pageReferences?: number[];
  pageMetadata?: PageMetadata[];
  onOpenPdfPage: (pageNumber: number) => void;
  onInspectPageBreakdown?: (pageNumber: number) => void;
}

const INITIAL_VISIBLE_CHIPS = 10;

export const SourceCitationPanel: React.FC<SourceCitationPanelProps> = ({
  documentName,
  totalDocumentPages,
  pageReferences = [],
  pageMetadata,
  onOpenPdfPage,
  onInspectPageBreakdown,
}) => {
  const [expanded, setExpanded] = useState(false);

  const { verifiedPages, unverifiedPages, pageMetaMap } = useMemo(() => {
    const metaMap = new Map<number, PageMetadata>();
    if (pageMetadata && pageMetadata.length > 0) {
      for (const meta of pageMetadata) {
        metaMap.set(meta.pageNumber, meta);
      }
    }

    const uniqueSorted = Array.from(
      new Set(
        (pageReferences || []).filter(
          (pg): pg is number => typeof pg === 'number' && Number.isFinite(pg)
        )
      )
    ).sort((a, b) => a - b);

    const verified: number[] = [];
    const unverified: number[] = [];

    for (const pg of uniqueSorted) {
      const inRange = pg >= 1 && pg <= Math.max(1, totalDocumentPages);
      if (!inRange) {
        unverified.push(pg);
        continue;
      }

      if (metaMap.size > 0) {
        const meta = metaMap.get(pg);
        if (meta && meta.wordCount > 0) {
          verified.push(pg);
        } else {
          unverified.push(pg);
        }
      } else {
        verified.push(pg);
      }
    }

    return {
      verifiedPages: verified,
      unverifiedPages: unverified,
      pageMetaMap: metaMap,
    };
  }, [pageReferences, totalDocumentPages, pageMetadata]);

  const visibleVerifiedPages = expanded
    ? verifiedPages
    : verifiedPages.slice(0, INITIAL_VISIBLE_CHIPS);
  const hiddenCount = Math.max(0, verifiedPages.length - INITIAL_VISIBLE_CHIPS);

  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-2.5 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        {/* Source Attribution & Page Chips */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 mr-1 shrink-0">
            <FileText className="w-3.5 h-3.5 text-brand-600 shrink-0" />
            <span>Sources</span>
            <span className="text-slate-400 font-normal">
              ({verifiedPages.length} {verifiedPages.length === 1 ? 'page' : 'pages'} cited)
            </span>
          </span>

          {verifiedPages.length > 0 ? (
            <>
              {visibleVerifiedPages.map((pg) => {
                const meta = pageMetaMap.get(pg);
                const tooltipText = meta
                  ? `Page ${pg} (${meta.wordCount} extracted words) — Click to open in PDF Reader`
                  : `Page ${pg} in ${documentName} — Click to open in PDF Reader`;

                return (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => onOpenPdfPage(pg)}
                    title={tooltipText}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-slate-200/90 hover:border-brand-300 font-medium text-[11px] transition-all cursor-pointer shadow-2xs group"
                  >
                    <span>p. {pg}</span>
                    <ExternalLink className="w-2.5 h-2.5 text-slate-400 group-hover:text-brand-600 transition-colors" />
                  </button>
                );
              })}

              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-50/80 hover:bg-brand-100 text-brand-700 border border-brand-200/70 font-semibold text-[11px] transition-colors cursor-pointer"
                >
                  {expanded ? (
                    <>
                      <span>Show less</span>
                      <ChevronUp className="w-3 h-3" />
                    </>
                  ) : (
                    <>
                      <span>+{hiddenCount} more</span>
                      <ChevronDown className="w-3 h-3" />
                    </>
                  )}
                </button>
              )}
            </>
          ) : (
            <span className="text-[11px] text-slate-500">
              No specific page citations returned — attributed to {documentName}
            </span>
          )}
        </div>

        {/* Right Attribution Metadata & Quick Jump to Page Breakdown */}
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          {onInspectPageBreakdown && verifiedPages.length > 0 && (
            <button
              type="button"
              onClick={() => onInspectPageBreakdown(verifiedPages[0])}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-brand-700 transition-colors cursor-pointer"
              title="Inspect extracted source text by page"
            >
              <Layers className="w-3 h-3" />
              <span>Inspect text</span>
            </button>
          )}
        </div>
      </div>

      {/* Unverified References Warning (if any out-of-range or empty page citations exist) */}
      {unverifiedPages.length > 0 && (
        <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-1.5 text-[11px] text-amber-800">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span className="font-medium">Unverified page references:</span>
          {unverifiedPages.map((pg) => (
            <span
              key={pg}
              className="px-1.5 py-0.2 rounded bg-amber-50 border border-amber-200 text-amber-800 font-medium text-[10px]"
              title="Page reference could not be matched to extracted text in this document"
            >
              p. {pg} (unverified)
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
