import React from 'react';
import { Layers, Flame, CheckCircle2 } from 'lucide-react';

export interface FlashcardProgressProps {
  currentIndex: number;
  totalCards: number;
  completedCount: number;
  deckName?: string;
  streakCount?: number;
}

export const FlashcardProgress: React.FC<FlashcardProgressProps> = ({
  currentIndex,
  totalCards,
  completedCount,
  deckName,
  streakCount = 0,
}) => {
  const percentage = totalCards > 0 ? Math.round((completedCount / totalCards) * 100) : 0;
  const remainingCount = Math.max(0, totalCards - completedCount);

  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-xl p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 truncate">
              {deckName || 'Study Session'}
            </h3>
            <p className="text-xs text-slate-500">
              Card {currentIndex + 1} of {totalCards}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {streakCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 rounded-full">
              <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              {streakCount} streak
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />
            {completedCount} reviewed
          </span>
          <span className="px-2.5 py-1 text-xs font-medium bg-slate-50 text-slate-600 border border-slate-200 rounded-full">
            {remainingCount} left
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
        <div
          className="bg-brand-600 h-2 rounded-full transition-all duration-300 ease-out"
          style={{ width: `${percentage}%` }}
          role="progressbar"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </div>
  );
};
