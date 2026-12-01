import React, { useState, useMemo } from 'react';
import {
  Layers,
  Search,
  BookOpen,
  Eye,
  FileText,
  CheckCircle2,
  AlertCircle,
  Copy,
} from 'lucide-react';
import { DocumentItem, PageMetadata } from '../../types/document';

export interface PageBreakdownProps {
  document: DocumentItem;
  pageMetadata?: PageMetadata[];
  loading: boolean;
  selectedPageNumber: number;
  onSelectPage: (pageNumber: number) => void;
  onOpenPdfPage: (pageNumber: number) => void;
}

export const PageBreakdown: React.FC<PageBreakdownProps> = ({
  document: doc,
  pageMetadata = [],
  loading,
  selectedPageNumber,
  onSelectPage,
  onOpenPdfPage,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedText, setCopiedText] = useState(false);

  const filteredPages = useMemo(() => {
    if (!searchQuery.trim()) return pageMetadata;
    const q = searchQuery.toLowerCase().trim();
    return pageMetadata.filter(
      (p) =>
        p.pageNumber.toString().includes(q) ||
        (p.previewText && p.previewText.toLowerCase().includes(q))
    );
  }, [pageMetadata, searchQuery]);

  const activePageMeta = useMemo(() => {
    return (
      pageMetadata.find((p) => p.pageNumber === selectedPageNumber) ||
      pageMetadata[0] ||
      null
    );
  }, [pageMetadata, selectedPageNumber]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const totalWords = useMemo(
    () => pageMetadata.reduce((acc, curr) => acc + (curr.wordCount || 0), 0),
    [pageMetadata]
  );

  return (
    <div className="flex flex-col lg:flex-row h-full bg-white overflow-hidden">
      {/* Left Column: Page List & Search */}
      <aside className="w-full lg:w-[280px] xl:w-[320px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200/90 bg-slate-50/70 flex flex-col max-h-[300px] lg:max-h-none lg:h-full">
        {/* Header & Stats */}
        <div className="p-3.5 border-b border-slate-200/80 bg-white/60 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-brand-600" />
              <span className="text-xs font-semibold text-slate-900">Extracted Pages</span>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-200/80">
              {pageMetadata.length} indexed
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>{totalWords.toLocaleString()} total words</span>
            <span>{doc.pageCount} total pages</span>
          </div>

          {/* Page Search Filter */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search extracted text or page #..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>

        {/* Scrollable Page List */}
        <div className="p-2.5 space-y-1.5 overflow-y-auto flex-1">
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-400 space-y-2">
              <div className="w-6 h-6 border-2 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <span>Loading extracted pages...</span>
            </div>
          ) : filteredPages.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No matching pages found for &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            filteredPages.map((page) => {
              const isSelected = activePageMeta?.pageNumber === page.pageNumber;
              return (
                <button
                  key={page.pageNumber}
                  type="button"
                  onClick={() => onSelectPage(page.pageNumber)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer relative group ${
                    isSelected
                      ? 'bg-white border-brand-300 shadow-2xs ring-1 ring-brand-500/10'
                      : 'bg-transparent border-transparent hover:bg-white/80 hover:border-slate-200/80'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-brand-600" />
                  )}

                  <div className="pl-1.5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`font-semibold ${
                          isSelected ? 'text-brand-700' : 'text-slate-900 group-hover:text-brand-700'
                        }`}
                      >
                        Page {page.pageNumber}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {page.wordCount} words
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {page.previewText || 'No text extracted on this page'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Column: Selected Page Inspection & Extracted Text Preview */}
      <main className="flex-1 bg-white flex flex-col min-w-0 overflow-hidden">
        {activePageMeta ? (
          <>
            {/* Header with Page Info & Actions */}
            <div className="px-5 sm:px-7 py-3.5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 bg-white">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Page {activePageMeta.pageNumber} Details
                  </h3>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-200/70">
                    {activePageMeta.wordCount} words
                  </span>
                  <span className="text-[11px] text-slate-400">
                    ({activePageMeta.charCount} chars)
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Extracted and verified text chunk used for AI generation grounding.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(activePageMeta.previewText || '')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200/90 transition-colors cursor-pointer"
                >
                  {copiedText ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700 font-semibold">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                      <span>Copy Text</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenPdfPage(activePageMeta.pageNumber)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer shadow-2xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>View in PDF Reader</span>
                </button>
              </div>
            </div>

            {/* Extracted Text Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-7">
              <div className="max-w-3xl mx-auto space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5">
                  <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-200/70 text-xs font-semibold text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-brand-600" />
                      <span>Exact Extracted Text Content</span>
                    </span>
                    <span className="text-[11px] text-slate-400 font-normal">
                      Verified from PDF Catalog
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap font-sans">
                    {activePageMeta.previewText || 'No text snippet available on this page.'}
                  </p>
                </div>

                {/* Grounding Attribution Note */}
                <div className="p-3.5 rounded-xl bg-brand-50/50 border border-brand-200/70 text-xs text-slate-600 flex items-start gap-2.5 leading-relaxed">
                  <BookOpen className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-800">Factual Grounding Guarantee: </span>
                    AI StudyMate extracts text directly from page streams. Notes and quizzes targeting Page{' '}
                    {activePageMeta.pageNumber} are constrained strictly to the contents shown above.
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="p-12 text-center text-slate-400 space-y-2 my-auto">
            <AlertCircle className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">No page selected</p>
            <p className="text-xs text-slate-500">
              Select a page on the left to inspect its extracted text snippet.
            </p>
          </div>
        )}
      </main>
    </div>
  );
};
