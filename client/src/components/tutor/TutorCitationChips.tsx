import React from 'react';
import { BookOpen } from 'lucide-react';

export interface TutorCitationChipsProps {
  citedPages: number[];
  retrievedPages?: number[];
  onOpenPdfPage?: (pageNumber: number) => void;
  className?: string;
}

export const TutorCitationChips: React.FC<TutorCitationChipsProps> = ({
  citedPages = [],
  retrievedPages: _retrievedPages = [],
  onOpenPdfPage,
  className = '',
}) => {
  // Verified cited pages are those explicitly cited by the model
  const uniqueCited = Array.from(new Set(citedPages.filter((p) => typeof p === 'number' && p > 0))).sort(
    (a, b) => a - b
  );

  if (uniqueCited.length === 0) {
    return null;
  }

  return (
    <div className={`flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 ${className}`}>
      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
        <BookOpen className="w-3 h-3 text-brand-600" />
        Verified Citations:
      </span>
      {uniqueCited.map((pageNum) => (
        <button
          key={`cited-page-${pageNum}`}
          type="button"
          onClick={() => onOpenPdfPage?.(pageNum)}
          title={`Jump to Page ${pageNum} in PDF Reader`}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200/90 transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-2xs"
        >
          <span>Page {pageNum}</span>
        </button>
      ))}
    </div>
  );
};
