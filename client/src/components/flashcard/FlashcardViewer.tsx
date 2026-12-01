import React, { useState, useEffect, useCallback } from 'react';
import {
  Bookmark,
  FileText,
  RotateCw,
  Sparkles,
  HelpCircle,
  Lightbulb,
  ExternalLink,
} from 'lucide-react';
import { FlashcardItem, FlashcardDifficulty } from '../../types/ai';

export interface FlashcardViewerProps {
  flashcard: FlashcardItem;
  isFlipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
  onNavigateToPage?: (pageNumber: number) => void;
  onToggleBookmark?: (cardId: string, currentBookmarked: boolean) => void;
  cardIndex?: number;
  totalCards?: number;
}

export const FlashcardViewer: React.FC<FlashcardViewerProps> = ({
  flashcard,
  isFlipped: controlledFlipped,
  onFlipChange,
  onNavigateToPage,
  onToggleBookmark,
  cardIndex,
  totalCards,
}) => {
  const [internalFlipped, setInternalFlipped] = useState<boolean>(false);

  const isFlipped = controlledFlipped !== undefined ? controlledFlipped : internalFlipped;

  const handleToggleFlip = useCallback(() => {
    const next = !isFlipped;
    if (onFlipChange) {
      onFlipChange(next);
    } else {
      setInternalFlipped(next);
    }
  }, [isFlipped, onFlipChange]);

  // Reset flip state when card changes
  useEffect(() => {
    if (controlledFlipped === undefined) {
      setInternalFlipped(false);
    }
  }, [flashcard._id, controlledFlipped]);

  // Keyboard accessibility: Space / Enter to flip
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept typing in inputs or textareas
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === 'input' || targetTag === 'textarea') return;

      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        handleToggleFlip();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleToggleFlip]);

  const difficultyColors: Record<FlashcardDifficulty, { bg: string; text: string; border: string }> = {
    easy: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    medium: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
    hard: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
  };

  const diffStyle = difficultyColors[flashcard.difficulty] || difficultyColors.medium;

  return (
    <div className="w-full max-w-2xl mx-auto" style={{ perspective: '1200px' }}>
      <div
        role="button"
        tabIndex={0}
        aria-label={`Flashcard: ${isFlipped ? 'Answer revealed' : 'Question'}. Press Space to flip.`}
        onClick={handleToggleFlip}
        className="relative w-full min-h-[360px] sm:min-h-[380px] cursor-pointer select-none focus:outline-hidden focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 rounded-2xl"
        style={{
          transformStyle: 'preserve-3d',
          transition: 'transform 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
          transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
        }}
      >
        {/* ======================================================== */}
        {/* FRONT FACE (QUESTION)                                    */}
        {/* ======================================================== */}
        <div
          className="absolute inset-0 w-full h-full bg-white border-2 border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-sm hover:border-brand-300 hover:shadow-md transition-all duration-200"
          style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${diffStyle.bg} ${diffStyle.text} ${diffStyle.border}`}
              >
                {flashcard.difficulty.toUpperCase()}
              </span>

              {flashcard.topic && (
                <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-700 border border-slate-200 truncate max-w-[200px]">
                  {flashcard.topic}
                </span>
              )}

              {cardIndex !== undefined && totalCards !== undefined && (
                <span className="text-xs text-slate-400 font-medium">
                  {cardIndex + 1} / {totalCards}
                </span>
              )}
            </div>

            {/* Bookmark button */}
            {onToggleBookmark && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleBookmark(flashcard._id, flashcard.isBookmarked);
                }}
                aria-label={flashcard.isBookmarked ? 'Remove bookmark' : 'Bookmark card'}
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  flashcard.isBookmarked
                    ? 'bg-amber-50 border-amber-200 text-amber-600'
                    : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
                }`}
              >
                <Bookmark
                  className={`w-4 h-4 ${flashcard.isBookmarked ? 'fill-amber-500' : ''}`}
                />
              </button>
            )}
          </div>

          {/* Central Question */}
          <div className="my-auto py-6 text-center">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-brand-50 text-brand-600 mb-4">
              <HelpCircle className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug sm:leading-relaxed">
              {flashcard.frontQuestion}
            </h2>
          </div>

          {/* Footer Hint */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-brand-600">
              <RotateCw className="w-3.5 h-3.5 animate-pulse" />
              Click or press Space to reveal answer
            </span>
            <span className="text-slate-400 hidden sm:inline">Active Recall</span>
          </div>
        </div>

        {/* ======================================================== */}
        {/* BACK FACE (ANSWER + EXPLANATION)                         */}
        {/* ======================================================== */}
        <div
          className="absolute inset-0 w-full h-full bg-slate-900 border-2 border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-md text-white text-left"
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-brand-500/20 text-brand-300 border border-brand-500/30">
                <Sparkles className="w-3 h-3" />
                ANSWER
              </span>
              {flashcard.topic && (
                <span className="text-xs text-slate-400 font-medium truncate max-w-[200px]">
                  {flashcard.topic}
                </span>
              )}
            </div>

            {/* Citations Badges */}
            {flashcard.pageReferences && flashcard.pageReferences.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {flashcard.pageReferences.map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onNavigateToPage) onNavigateToPage(page);
                    }}
                    title={`View in PDF Reader (Page ${page})`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md bg-slate-800 hover:bg-brand-600 text-slate-200 hover:text-white border border-slate-700 transition-colors cursor-pointer"
                  >
                    <FileText className="w-3 h-3 text-brand-400" />
                    <span>Page {page}</span>
                    <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Central Answer & Explanation */}
          <div className="my-auto py-4 overflow-y-auto max-h-[220px] pr-1">
            <h3 className="text-base sm:text-lg font-semibold text-white leading-relaxed mb-3">
              {flashcard.backAnswer}
            </h3>

            {flashcard.explanation && (
              <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs sm:text-sm text-slate-300 leading-relaxed flex items-start gap-2.5">
                <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{flashcard.explanation}</span>
              </div>
            )}
          </div>

          {/* Footer Navigation */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
              <RotateCw className="w-3.5 h-3.5" />
              Click to flip back
            </span>
            <span className="text-slate-500 hidden sm:inline">Rate your recall below</span>
          </div>
        </div>
      </div>
    </div>
  );
};
