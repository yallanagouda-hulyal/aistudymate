import React from 'react';
import { RotateCcw, AlertTriangle, Check, Sparkles, Loader2 } from 'lucide-react';
import { FlashcardRating } from '../../types/ai';

export interface FlashcardRatingControlsProps {
  onRate: (rating: FlashcardRating) => void;
  isSubmitting?: boolean;
  disabled?: boolean;
  intervalHints?: {
    again?: string;
    hard?: string;
    good?: string;
    easy?: string;
  };
}

export const FlashcardRatingControls: React.FC<FlashcardRatingControlsProps> = ({
  onRate,
  isSubmitting = false,
  disabled = false,
  intervalHints = {
    again: '< 1 day',
    hard: '1–2 days',
    good: '4–6 days',
    easy: '8–14 days',
  },
}) => {
  const ratings: Array<{
    id: FlashcardRating;
    label: string;
    keyNum: string;
    hint: string;
    icon: React.FC<{ className?: string }>;
    baseClasses: string;
    activeClasses: string;
  }> = [
    {
      id: 'again',
      label: 'Again',
      keyNum: '1',
      hint: intervalHints.again || '< 1 day',
      icon: RotateCcw,
      baseClasses: 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100 hover:border-rose-300',
      activeClasses: 'focus:ring-rose-500',
    },
    {
      id: 'hard',
      label: 'Hard',
      keyNum: '2',
      hint: intervalHints.hard || '1–2 days',
      icon: AlertTriangle,
      baseClasses: 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100 hover:border-amber-300',
      activeClasses: 'focus:ring-amber-500',
    },
    {
      id: 'good',
      label: 'Good',
      keyNum: '3',
      hint: intervalHints.good || '4–6 days',
      icon: Check,
      baseClasses: 'bg-brand-50 border-brand-200 text-brand-700 hover:bg-brand-100 hover:border-brand-300',
      activeClasses: 'focus:ring-brand-500',
    },
    {
      id: 'easy',
      label: 'Easy',
      keyNum: '4',
      hint: intervalHints.easy || '8–14 days',
      icon: Sparkles,
      baseClasses: 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 hover:border-emerald-300',
      activeClasses: 'focus:ring-emerald-500',
    },
  ];

  return (
    <div className="w-full pt-4">
      <div className="text-center mb-3">
        <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
          How well did you recall this answer?
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {ratings.map((r) => {
          const Icon = r.icon;
          return (
            <button
              key={r.id}
              type="button"
              disabled={disabled || isSubmitting}
              onClick={() => onRate(r.id)}
              aria-label={`Rate ${r.label} (Keyboard shortcut: ${r.keyNum})`}
              className={`group relative flex flex-col items-center justify-center p-3 sm:p-3.5 border rounded-xl transition-all duration-150 cursor-pointer text-center select-none shadow-xs disabled:opacity-50 disabled:cursor-not-allowed focus:outline-hidden focus:ring-2 focus:ring-offset-1 ${r.baseClasses} ${r.activeClasses}`}
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin mb-1 text-slate-400" />
              ) : (
                <div className="flex items-center gap-1.5 mb-1">
                  <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110" />
                  <span className="text-sm font-bold">{r.label}</span>
                </div>
              )}

              <span className="text-[11px] font-medium opacity-80">{r.hint}</span>

              {/* Keyboard badge */}
              <kbd className="hidden sm:inline-block absolute top-1.5 right-1.5 px-1.5 py-0.5 text-[9px] font-mono font-semibold bg-white/70 text-slate-600 rounded border border-slate-200/60 shadow-2xs">
                {r.keyNum}
              </kbd>
            </button>
          );
        })}
      </div>
    </div>
  );
};
