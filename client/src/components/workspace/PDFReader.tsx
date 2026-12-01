import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { DocumentItem, PageMetadata } from '../../types/document';

export interface PDFReaderProps {
  document: DocumentItem;
  pdfBlobUrl: string | null;
  loading: boolean;
  error: string | null;
  currentPage: number;
  onPageChange: (page: number) => void;
  onDownload: () => void;
  pageMetadata?: PageMetadata[];
}

const ZOOM_STEPS = [75, 100, 125, 150];

export const PDFReader: React.FC<PDFReaderProps> = ({
  document: doc,
  pdfBlobUrl,
  loading,
  error,
  currentPage,
  onPageChange,
  onDownload,
  pageMetadata,
}) => {
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [showExtractedSidePanel, setShowExtractedSidePanel] = useState<boolean>(false);

  const totalPages = Math.max(1, doc.pageCount || 1);
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const handlePrevPage = () => {
    if (safePage > 1) onPageChange(safePage - 1);
  };

  const handleNextPage = () => {
    if (safePage < totalPages) onPageChange(safePage + 1);
  };

  const handleZoomOut = () => {
    const idx = ZOOM_STEPS.indexOf(zoomPercent);
    if (idx > 0) setZoomPercent(ZOOM_STEPS[idx - 1]);
  };

  const handleZoomIn = () => {
    const idx = ZOOM_STEPS.indexOf(zoomPercent);
    if (idx >= 0 && idx < ZOOM_STEPS.length - 1) {
      setZoomPercent(ZOOM_STEPS[idx + 1]);
    }
  };

  const currentPageMeta = pageMetadata?.find((m) => m.pageNumber === safePage);

  // Construct fragment URL so browser PDF viewer navigates to the target page and zoom
  const viewerSrc = pdfBlobUrl
    ? `${pdfBlobUrl}#page=${safePage}&zoom=${zoomPercent}`
    : '';

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Top Reader Toolbar */}
      <div className="px-4 sm:px-5 py-2.5 bg-white border-b border-slate-200/90 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        {/* Left: Page Navigation Controls */}
        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50/70 p-0.5">
            <button
              type="button"
              onClick={handlePrevPage}
              disabled={safePage <= 1}
              title="Previous Page"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-white disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
              aria-label="Previous Page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center gap-1.5 px-2 text-xs font-medium text-slate-700">
              <span>Page</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={safePage}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!Number.isNaN(val)) {
                    onPageChange(Math.min(Math.max(1, val), totalPages));
                  }
                }}
                aria-label="Current page number"
                className="w-11 px-1.5 py-0.5 text-center rounded border border-slate-200 bg-white font-semibold text-slate-900 text-xs focus:outline-none focus:border-brand-500"
              />
              <span className="text-slate-400">of {totalPages}</span>
            </div>

            <button
              type="button"
              onClick={handleNextPage}
              disabled={safePage >= totalPages}
              title="Next Page"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-white disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
              aria-label="Next Page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-slate-50/70 p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoomPercent <= ZOOM_STEPS[0]}
              title="Zoom Out"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-white disabled:opacity-40 transition-colors cursor-pointer"
              aria-label="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>

            <span className="px-2 text-xs font-semibold text-slate-700 min-w-[46px] text-center">
              {zoomPercent}%
            </span>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoomPercent >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
              title="Zoom In"
              className="p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-white disabled:opacity-40 transition-colors cursor-pointer"
              aria-label="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            {zoomPercent !== 100 && (
              <button
                type="button"
                onClick={() => setZoomPercent(100)}
                title="Reset Zoom (100%)"
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-white transition-colors cursor-pointer"
                aria-label="Reset Zoom"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Extracted Page Text Toggle, New Tab & Download */}
        <div className="flex items-center gap-2">
          {pageMetadata && pageMetadata.length > 0 && (
            <button
              type="button"
              onClick={() => setShowExtractedSidePanel((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                showExtractedSidePanel
                  ? 'bg-brand-50 text-brand-700 border-brand-200'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Page {safePage} Text</span>
            </button>
          )}

          {pdfBlobUrl && (
            <a
              href={viewerSrc}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors"
            >
              <span className="hidden sm:inline">Open in Tab</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
            </a>
          )}

          <button
            type="button"
            onClick={onDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* Main Reader Canvas Area */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden bg-slate-100">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-3">
            <RefreshCw className="w-7 h-7 text-brand-600 animate-spin" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-800">Loading PDF Document...</p>
              <p className="text-xs text-slate-500">
                Streaming authenticated document preview ({doc.originalFileName})
              </p>
            </div>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-3 max-w-md mx-auto">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-900">{error}</p>
            <p className="text-xs text-slate-500">
              You can still download the original PDF file directly to your device.
            </p>
            <button
              type="button"
              onClick={onDownload}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer"
            >
              Download Original PDF
            </button>
          </div>
        ) : pdfBlobUrl ? (
          <>
            <div className="flex-1 h-full overflow-auto p-2 sm:p-4 flex justify-center bg-slate-800/90">
              <div
                style={{
                  width: `${zoomPercent}%`,
                  maxWidth: zoomPercent <= 100 ? '100%' : 'none',
                }}
                className="h-full min-h-[540px] bg-white rounded-lg overflow-hidden shadow-lg border border-slate-700/50 transition-all duration-150"
              >
                <iframe
                  key={`${safePage}-${zoomPercent}`}
                  src={viewerSrc}
                  title={`${doc.originalFileName} - Page ${safePage}`}
                  className="w-full h-full min-h-[540px] border-0"
                />
              </div>
            </div>

            {/* Optional Extracted Text Companion Panel */}
            {showExtractedSidePanel && (
              <aside className="w-full lg:w-[320px] xl:w-[360px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 p-4 overflow-y-auto space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-semibold text-slate-900">
                    Page {safePage} Extracted Text
                  </span>
                  {currentPageMeta && (
                    <span className="text-[11px] text-slate-500">
                      {currentPageMeta.wordCount} words
                    </span>
                  )}
                </div>
                {currentPageMeta ? (
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap font-sans">
                    {currentPageMeta.previewText || 'No selectable text preview on this page.'}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    No extracted text metadata found for Page {safePage}.
                  </p>
                )}
              </aside>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
};
