import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Loader2,
  AlertCircle,
  Sparkles,
  Layers,
  ArrowLeft,
  RotateCcw,
} from 'lucide-react';
import { FlashcardItem, FlashcardRating } from '../../types/ai';
import { aiApi } from '../../services/aiApi';
import { FlashcardViewer } from './FlashcardViewer';
import { FlashcardRatingControls } from './FlashcardRatingControls';
import { FlashcardProgress } from './FlashcardProgress';
import { FlashcardCompletionSummary } from './FlashcardCompletionSummary';

export interface FlashcardStudySessionProps {
  initialCards?: FlashcardItem[];
  deckName?: string;
  onExit?: () => void;
  onNavigateToPage?: (pageNumber: number) => void;
}

export const FlashcardStudySession: React.FC<FlashcardStudySessionProps> = ({
  initialCards,
  deckName: propDeckName,
  onExit,
  onNavigateToPage,
}) => {
  // Session Cards State
  const [cards, setCards] = useState<FlashcardItem[]>(initialCards || []);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(!initialCards);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Interaction State
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [isSubmittingRating, setIsSubmittingRating] = useState<boolean>(false);
  const [ratingError, setRatingError] = useState<string | null>(null);

  // Analytics & Completion State
  const [isSessionComplete, setIsSessionComplete] = useState<boolean>(false);
  const [completedCount, setCompletedCount] = useState<number>(0);
  const [streakCount, setStreakCount] = useState<number>(0);
  const [ratingCounts, setRatingCounts] = useState<Record<FlashcardRating, number>>({
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
  });

  // Duration Tracking
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const timerRef = useRef<any>(null);
  const cardStartTimeRef = useRef<number>(Date.now());

  // Load due cards if initialCards were not supplied
  useEffect(() => {
    if (!initialCards) {
      let isMounted = true;
      setIsLoading(true);
      setErrorMessage(null);

      aiApi
        .getDueFlashcards({ deckName: propDeckName })
        .then((dueCards) => {
          if (!isMounted) return;
          setCards(dueCards);
          setIsLoading(false);
        })
        .catch((err) => {
          if (!isMounted) return;
          setIsLoading(false);
          setErrorMessage(err.response?.data?.error?.message || 'Failed to load due flashcards.');
        });

      return () => {
        isMounted = false;
      };
    }
  }, [initialCards, propDeckName]);

  // Session duration timer
  useEffect(() => {
    if (!isSessionComplete && !isLoading && cards.length > 0) {
      timerRef.current = setInterval(() => {
        setDurationSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isSessionComplete, isLoading, cards.length]);

  const currentCard = cards[currentIndex];
  const activeDeckName = propDeckName || currentCard?.deckName || 'Flashcard Deck';

  // Rate Flashcard Handler
  const handleRateCard = useCallback(
    async (rating: FlashcardRating) => {
      if (!currentCard || isSubmittingRating || isSessionComplete) return;

      setIsSubmittingRating(true);
      setRatingError(null);

      const reviewDurationSeconds = Math.max(
        1,
        Math.round((Date.now() - cardStartTimeRef.current) / 1000)
      );

      // Generate unique submissionId for idempotency
      const submissionId = `sub-${currentCard._id}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

      try {
        await aiApi.reviewFlashcard(currentCard._id, {
          submissionId,
          rating,
          reviewDurationSeconds,
        });

        // Update rating counters
        setRatingCounts((prev) => ({
          ...prev,
          [rating]: (prev[rating] || 0) + 1,
        }));

        // Update streak: increment on Good or Easy; reset on Again
        if (rating === 'good' || rating === 'easy') {
          setStreakCount((prev) => prev + 1);
        } else if (rating === 'again') {
          setStreakCount(0);
        }

        const newCompleted = completedCount + 1;
        setCompletedCount(newCompleted);

        // Move to next card or complete session
        if (currentIndex + 1 < cards.length) {
          setCurrentIndex((prev) => prev + 1);
          setIsFlipped(false);
          cardStartTimeRef.current = Date.now();
        } else {
          setIsSessionComplete(true);
        }
      } catch (err: any) {
        setRatingError(
          err.response?.data?.error?.message ||
            'Failed to record review rating. Please try again.'
        );
      } finally {
        setIsSubmittingRating(false);
      }
    },
    [currentCard, isSubmittingRating, isSessionComplete, completedCount, currentIndex, cards.length]
  );

  // Global Keyboard Shortcuts (1 = Again, 2 = Hard, 3 = Good, 4 = Easy)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === 'input' || targetTag === 'textarea') return;

      if (!isFlipped || isSubmittingRating || isSessionComplete) return;

      switch (e.key) {
        case '1':
          e.preventDefault();
          handleRateCard('again');
          break;
        case '2':
          e.preventDefault();
          handleRateCard('hard');
          break;
        case '3':
          e.preventDefault();
          handleRateCard('good');
          break;
        case '4':
          e.preventDefault();
          handleRateCard('easy');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFlipped, isSubmittingRating, isSessionComplete, handleRateCard]);

  // Bookmark Toggle Handler
  const handleToggleBookmark = async (cardId: string, currentBookmarked: boolean) => {
    try {
      const updated = await aiApi.updateFlashcard(cardId, {
        isBookmarked: !currentBookmarked,
      });
      // Update local card state
      setCards((prev) =>
        prev.map((c) => (c._id === cardId ? { ...c, isBookmarked: updated.isBookmarked } : c))
      );
    } catch (err) {
      console.error('Failed to update card bookmark:', err);
    }
  };

  // Restart Handler
  const handleRestart = () => {
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsSessionComplete(false);
    setCompletedCount(0);
    setStreakCount(0);
    setDurationSeconds(0);
    setRatingCounts({ again: 0, hard: 0, good: 0, easy: 0 });
    cardStartTimeRef.current = Date.now();
  };

  // 1. Loading State
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8 text-center">
        <Loader2 className="w-10 h-10 animate-spin text-brand-600 mb-4" />
        <h3 className="text-base font-semibold text-slate-900 mb-1">
          Loading Due Flashcards...
        </h3>
        <p className="text-sm text-slate-500">
          Preparing your spaced repetition revision session.
        </p>
      </div>
    );
  }

  // 2. Error Loading State
  if (errorMessage) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-rose-50 border border-rose-200 rounded-2xl text-center">
        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-rose-900 mb-1">
          Unable to Load Session
        </h3>
        <p className="text-sm text-rose-700 mb-6">{errorMessage}</p>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors"
          >
            Back to Decks
          </button>
        )}
      </div>
    );
  }

  // 3. Empty Queue State
  if (cards.length === 0) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 bg-white border border-slate-200/90 rounded-2xl text-center shadow-xs">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
          <Sparkles className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-slate-900 mb-2">
          All Caught Up!
        </h3>
        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
          You have no flashcards due for revision right now in{' '}
          <span className="font-semibold text-slate-900">{activeDeckName}</span>.
          Check back tomorrow or generate more cards from your study library!
        </p>
        <div className="flex items-center justify-center gap-3">
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-xs transition-colors"
            >
              <Layers className="w-4 h-4" />
              View All Decks
            </button>
          )}
        </div>
      </div>
    );
  }

  // 4. Session Complete State
  if (isSessionComplete) {
    return (
      <div className="py-8 px-4">
        <FlashcardCompletionSummary
          deckName={activeDeckName}
          totalReviewed={completedCount}
          ratingCounts={ratingCounts}
          durationSeconds={durationSeconds}
          onRestart={handleRestart}
          onExit={onExit}
        />
      </div>
    );
  }

  // 5. Active Study Session Interface
  return (
    <div className="w-full max-w-3xl mx-auto space-y-6 py-4 px-2 sm:px-4">
      {/* Top Session Bar */}
      <div className="flex items-center justify-between gap-3">
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Exit Session</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleRestart}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restart</span>
        </button>
      </div>

      {/* Progress Card */}
      <FlashcardProgress
        currentIndex={currentIndex}
        totalCards={cards.length}
        completedCount={completedCount}
        deckName={activeDeckName}
        streakCount={streakCount}
      />

      {/* Rating Error Alert (if network failed) */}
      {ratingError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{ratingError}</span>
          </div>
          <button
            type="button"
            onClick={() => setRatingError(null)}
            className="text-xs font-bold text-rose-800 underline hover:no-underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Interactive 3D Card */}
      <FlashcardViewer
        flashcard={currentCard}
        isFlipped={isFlipped}
        onFlipChange={setIsFlipped}
        onNavigateToPage={onNavigateToPage}
        onToggleBookmark={handleToggleBookmark}
        cardIndex={currentIndex}
        totalCards={cards.length}
      />

      {/* SM-2 Recall Rating Controls (Revealed when card is flipped to answer) */}
      {isFlipped ? (
        <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
          <FlashcardRatingControls
            onRate={handleRateCard}
            isSubmitting={isSubmittingRating}
          />
        </div>
      ) : (
        <div className="text-center py-4">
          <p className="text-xs text-slate-400 font-medium">
            Flip the card to reveal the answer and rate your memory recall
          </p>
        </div>
      )}
    </div>
  );
};
