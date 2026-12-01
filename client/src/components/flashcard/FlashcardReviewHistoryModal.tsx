import React, { useState, useEffect } from 'react';
import { X, History, Clock, Calendar, AlertCircle, Loader2 } from 'lucide-react';
import { FlashcardItem, FlashcardReviewLogItem, FlashcardRating } from '../../types/ai';
import { aiApi } from '../../services/aiApi';

export interface FlashcardReviewHistoryModalProps {
  card: FlashcardItem | null;
  isOpen: boolean;
  onClose: () => void;
}

export const FlashcardReviewHistoryModal: React.FC<FlashcardReviewHistoryModalProps> = ({
  card,
  isOpen,
  onClose,
}) => {
  const [logs, setLogs] = useState<FlashcardReviewLogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && card) {
      setLoading(true);
      setError(null);
      aiApi
        .getFlashcardReviewHistory(card._id)
        .then((fetched) => {
          setLogs(fetched);
          setLoading(false);
        })
        .catch((err) => {
          console.error('Failed to load review history:', err);
          setError('Failed to load review history.');
          setLoading(false);
        });
    }
  }, [isOpen, card]);

  if (!isOpen || !card) return null;

  const ratingColors: Record<FlashcardRating, string> = {
    again: 'bg-rose-100 text-rose-800 border-rose-200',
    hard: 'bg-amber-100 text-amber-800 border-amber-200',
    good: 'bg-brand-100 text-brand-800 border-brand-200',
    easy: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
    >
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-100 text-purple-700">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 id="history-modal-title" className="text-base font-bold text-slate-900">
                Review History
              </h3>
              <p className="text-xs text-slate-500">
                Spaced repetition SM-2 progress log for this flashcard
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <p className="text-xs font-semibold text-slate-800 line-clamp-2">
              Q: {card.frontQuestion || card.question}
            </p>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
              <span>Current Interval: {card.intervalDays} days</span>
              <span>•</span>
              <span>Ease: {card.easeFactor.toFixed(2)}</span>
              <span>•</span>
              <span>State: <strong className="capitalize">{card.state}</strong></span>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-brand-600 mx-auto mb-2" />
              <p className="text-xs text-slate-500">Loading review timeline...</p>
            </div>
          ) : error ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-xs">No review sessions recorded for this card yet.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {logs.map((log) => (
                <div
                  key={log._id}
                  className="p-3 border border-slate-200 rounded-xl bg-white hover:border-slate-300 transition-colors flex items-center justify-between text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-md uppercase border ${
                          ratingColors[log.rating] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {log.rating}
                      </span>
                      <span className="text-slate-600 font-medium">
                        {log.previousState} → {log.resultingState}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(log.reviewedAt).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {log.reviewDurationSeconds}s
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-semibold text-slate-800">
                      Interval: {log.resultingInterval}d
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Ease: {log.resultingEaseFactor.toFixed(2)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
