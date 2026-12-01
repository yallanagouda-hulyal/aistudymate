import React from 'react';
import {
  Trophy,
  RotateCcw,
  Layers,
  Clock,
} from 'lucide-react';
import { FlashcardRating } from '../../types/ai';

export interface FlashcardCompletionSummaryProps {
  deckName: string;
  totalReviewed: number;
  ratingCounts: Record<FlashcardRating, number>;
  durationSeconds: number;
  onRestart?: () => void;
  onExit?: () => void;
}

export const FlashcardCompletionSummary: React.FC<FlashcardCompletionSummaryProps> = ({
  deckName,
  totalReviewed,
  ratingCounts,
  durationSeconds,
  onRestart,
  onExit,
}) => {
  const goodOrEasyCount = (ratingCounts.good || 0) + (ratingCounts.easy || 0);
  const accuracyPercent =
    totalReviewed > 0 ? Math.round((goodOrEasyCount / totalReviewed) * 100) : 0;

  const minutes = Math.floor(durationSeconds / 60);
  const seconds = durationSeconds % 60;
  const timeFormatted =
    minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;

  return (
    <div className="w-full max-w-xl mx-auto bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-sm text-center">
      <div className="w-16 h-16 rounded-2xl bg-brand-50 border border-brand-100 text-brand-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
        <Trophy className="w-8 h-8 text-brand-600" />
      </div>

      <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-1">
        Session Complete!
      </h2>
      <p className="text-sm text-slate-600 mb-6">
        Great job revising <span className="font-semibold text-slate-900">{deckName}</span>
      </p>

      {/* Metrics Grid */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl">
          <p className="text-xs font-medium text-slate-500 mb-1">Cards Reviewed</p>
          <p className="text-2xl font-bold text-slate-900">{totalReviewed}</p>
        </div>

        <div className="p-3.5 bg-brand-50/70 border border-brand-200/60 rounded-xl">
          <p className="text-xs font-medium text-brand-700 mb-1">Retention Rate</p>
          <p className="text-2xl font-bold text-brand-700">{accuracyPercent}%</p>
        </div>

        <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl">
          <p className="text-xs font-medium text-slate-500 mb-1">Study Time</p>
          <div className="flex items-center justify-center gap-1">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <p className="text-lg font-bold text-slate-900">{timeFormatted}</p>
          </div>
        </div>
      </div>

      {/* Ratings Breakdown */}
      <div className="p-4 bg-slate-50/80 border border-slate-200/80 rounded-xl mb-6 text-left">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
          Recall Breakdown
        </p>
        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg">
            <span className="block font-bold text-rose-700">{ratingCounts.again || 0}</span>
            <span className="text-[11px] text-rose-600 font-medium">Again</span>
          </div>
          <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg">
            <span className="block font-bold text-amber-700">{ratingCounts.hard || 0}</span>
            <span className="text-[11px] text-amber-600 font-medium">Hard</span>
          </div>
          <div className="p-2 bg-brand-50 border border-brand-200 rounded-lg">
            <span className="block font-bold text-brand-700">{ratingCounts.good || 0}</span>
            <span className="text-[11px] text-brand-600 font-medium">Good</span>
          </div>
          <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg">
            <span className="block font-bold text-emerald-700">{ratingCounts.easy || 0}</span>
            <span className="text-[11px] text-emerald-600 font-medium">Easy</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        {onRestart && (
          <button
            type="button"
            onClick={onRestart}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-slate-300 text-sm font-semibold rounded-xl text-slate-700 bg-white hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Review Again
          </button>
        )}

        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-brand-600 text-sm font-semibold rounded-xl text-white hover:bg-brand-700 transition-colors shadow-xs cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            Back to Decks
          </button>
        )}
      </div>
    </div>
  );
};
