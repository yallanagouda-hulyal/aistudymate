import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Flag,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Check,
  Send,
  RotateCcw,
  BookOpen,
  ExternalLink,
  Keyboard,
  Shuffle,
  Loader2,
  CloudOff,
} from 'lucide-react';
import {
  QuizItem,
  QuizQuestionItem,
  QuizAttemptItem,
  QuizDisplayOrder,
} from '../../types/ai';
import { aiApi } from '../../services/aiApi';
import { ExamCountdownTimer } from '../mock/ExamCountdownTimer';
import {
  shuffleQuizForRetake,
  mapSubmissionAnswers,
  ShuffledQuestionItem,
} from '../../utils/quizShuffle';

interface QuizPlayerProps {
  quiz: QuizItem;
  onExit: () => void;
  onComplete: (result: { attempt: QuizAttemptItem; questions: QuizQuestionItem[] }) => void;
  onNavigateToPage?: (pageNumber: number) => void;
  isRetake?: boolean;
  rng?: () => number;
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  quiz,
  onExit,
  onComplete,
  onNavigateToPage,
  isRetake = false,
  rng,
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<number, boolean>>({});
  const [timeSpentSeconds, setTimeSpentSeconds] = useState<number>(0);

  // Initialize questions (shuffled on retake, or standard on initial attempt)
  const [activeQuestions, setActiveQuestions] = useState<ShuffledQuestionItem[]>(() => {
    if (isRetake) {
      const { questions } = shuffleQuizForRetake(quiz.questions, {
        shuffleQuestions: true,
        shuffleOptions: true,
        rng,
      });
      return questions;
    }
    return quiz.questions.map((q, idx) => ({
      ...q,
      originalQuestionIndex: idx,
      optionOriginalIndices: Array.from({ length: q.options.length }, (_, i) => i),
    }));
  });

  // Distinguish competitive mock test from practice quiz
  const isMock = quiz.testType === 'mock_test';

  // Unique idempotency submissionId per quiz attempt session
  const [submissionId, setSubmissionId] = useState<string>(
    () => `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
  );

  // Server-authoritative exam deadline for mock tests
  const [examDeadline, setExamDeadline] = useState<Date | string | null>(() => {
    if (isMock && quiz.durationMinutes) {
      return new Date(Date.now() + quiz.durationMinutes * 60 * 1000);
    }
    return null;
  });

  // Submission & Modals
  const [showSubmitConfirm, setShowSubmitConfirm] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isAutoSubmitting, setIsAutoSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const isSubmittingRef = useRef<boolean>(false);

  // Autosave state & references for Mock Tests
  const [, setActiveAttemptId] = useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<
    'saved' | 'saving' | 'error' | 'offline' | null
  >(isMock ? 'saved' : null);
  const [, setLastSavedAt] = useState<Date | null>(null);

  const activeAttemptIdRef = useRef<string | null>(null);
  const currentRevisionRef = useRef<number>(0);
  const latestSavedRevisionRef = useRef<number>(0);
  const hasUnsavedChangesRef = useRef<boolean>(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedAnswersRef = useRef<Record<number, number>>(selectedAnswers);
  const markedForReviewRef = useRef<Record<number, boolean>>(markedForReview);
  const activeQuestionsRef = useRef<ShuffledQuestionItem[]>(activeQuestions);

  // Keep refs synchronized with state
  useEffect(() => {
    selectedAnswersRef.current = selectedAnswers;
  }, [selectedAnswers]);

  useEffect(() => {
    markedForReviewRef.current = markedForReview;
  }, [markedForReview]);

  useEffect(() => {
    activeQuestionsRef.current = activeQuestions;
  }, [activeQuestions]);

  // Initialize server-authoritative mock test session (or resume active session)
  useEffect(() => {
    if (!isMock) return;

    let isMounted = true;

    // Build initial display order for server persistence
    const initialDisplayOrder: QuizDisplayOrder = {
      questionIds: activeQuestions.map((q) => q.questionId),
      optionOrders: activeQuestions.reduce((acc, q) => {
        acc[q.questionId] = q.optionOriginalIndices;
        return acc;
      }, {} as Record<string, number[]>),
    };

    aiApi
      .startQuizAttempt(quiz._id, {
        submissionId,
        displayOrder: initialDisplayOrder,
      })
      .then((data) => {
        if (!isMounted) return;
        if (data.deadline) {
          setExamDeadline(data.deadline);
        }
        if (data.submissionId) {
          setSubmissionId(data.submissionId);
        }
        if (data.attemptId) {
          setActiveAttemptId(data.attemptId);
          activeAttemptIdRef.current = data.attemptId;
        }

        // If resuming an active session with saved display order, restore question layout
        let currentQuestions = activeQuestions;
        if (
          data.isResumed &&
          data.displayOrder?.questionIds &&
          data.displayOrder.questionIds.length > 0
        ) {
          const reconstructed: ShuffledQuestionItem[] = [];
          const questionMap = new Map<string, { q: QuizQuestionItem; origIdx: number }>();
          quiz.questions.forEach((q, origIdx) => {
            questionMap.set(q.questionId, { q, origIdx });
          });

          data.displayOrder.questionIds.forEach((qId) => {
            const entry = questionMap.get(qId);
            if (entry) {
              const { q, origIdx } = entry;
              const optOrder =
                data.displayOrder?.optionOrders?.[qId] ||
                Array.from({ length: q.options.length }, (_, i) => i);
              const reorderedOptions = optOrder.map((origIdxOpt) => q.options[origIdxOpt]);
              reconstructed.push({
                ...q,
                options: reorderedOptions,
                originalQuestionIndex: origIdx,
                optionOriginalIndices: optOrder,
              });
            }
          });

          if (reconstructed.length === quiz.questions.length) {
            currentQuestions = reconstructed;
            setActiveQuestions(reconstructed);
            activeQuestionsRef.current = reconstructed;
          }
        }

        // If resuming with saved draft answers, restore them
        if (data.isResumed && Array.isArray(data.draftAnswers) && data.draftAnswers.length > 0) {
          const restoredAnswers: Record<number, number> = {};
          const restoredReview: Record<number, boolean> = {};

          data.draftAnswers.forEach((d) => {
            let displayIdx = currentQuestions.findIndex((q) => q.questionId === d.questionId);
            if (displayIdx === -1 && typeof d.questionIndex === 'number') {
              displayIdx = d.questionIndex;
            }
            if (displayIdx >= 0 && displayIdx < currentQuestions.length) {
              if (
                typeof d.selectedOptionIndex === 'number' &&
                d.selectedOptionIndex >= 0 &&
                d.selectedOptionIndex <= 3
              ) {
                restoredAnswers[displayIdx] = d.selectedOptionIndex;
              }
              if (d.isMarkedForReview) {
                restoredReview[displayIdx] = true;
              }
            }
          });

          setSelectedAnswers(restoredAnswers);
          setMarkedForReview(restoredReview);
          selectedAnswersRef.current = restoredAnswers;
          markedForReviewRef.current = restoredReview;

          const rev = typeof data.draftRevision === 'number' ? data.draftRevision : 0;
          currentRevisionRef.current = rev;
          latestSavedRevisionRef.current = rev;
          hasUnsavedChangesRef.current = false;
          setAutosaveStatus('saved');
          if (data.lastSavedAt) {
            setLastSavedAt(new Date(data.lastSavedAt));
          }
        }
      })
      .catch((err) => {
        console.warn('Failed to start/resume server mock test session:', err);
        if (isMock) {
          setAutosaveStatus(!navigator.onLine ? 'offline' : 'error');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isMock, quiz._id, quiz.questions]);

  // Execute progress autosave to backend
  const performAutosave = useCallback(
    async (
      targetRevision: number,
      answersToSave: Record<number, number>,
      reviewToSave: Record<number, boolean>
    ) => {
      if (!isMock) return;
      const attemptId = activeAttemptIdRef.current;
      if (!attemptId) return;

      if (!navigator.onLine) {
        setAutosaveStatus('offline');
        return;
      }

      setAutosaveStatus('saving');

      const questionsList = activeQuestionsRef.current;
      const drafts: {
        questionIndex: number;
        questionId: string;
        selectedOptionIndex?: number | null;
        isMarkedForReview?: boolean;
      }[] = [];

      questionsList.forEach((q, idx) => {
        const selected = answersToSave[idx];
        const marked = !!reviewToSave[idx];
        if (selected !== undefined || marked) {
          drafts.push({
            questionIndex: idx,
            questionId: q.questionId,
            selectedOptionIndex: selected !== undefined ? selected : null,
            isMarkedForReview: marked,
          });
        }
      });

      const displayOrderPayload: QuizDisplayOrder = {
        questionIds: questionsList.map((q) => q.questionId),
        optionOrders: questionsList.reduce((acc, q) => {
          acc[q.questionId] = q.optionOriginalIndices;
          return acc;
        }, {} as Record<string, number[]>),
      };

      try {
        const data = await aiApi.saveAttemptProgress(quiz._id, attemptId, {
          draftAnswers: drafts,
          revision: targetRevision,
          timeSpentSeconds,
          displayOrder: displayOrderPayload,
        });

        if (data) {
          const savedRev = data.revision;
          latestSavedRevisionRef.current = Math.max(latestSavedRevisionRef.current, savedRev);
          if (targetRevision >= currentRevisionRef.current) {
            hasUnsavedChangesRef.current = false;
            setAutosaveStatus('saved');
            if (data.lastSavedAt) {
              setLastSavedAt(new Date(data.lastSavedAt));
            }
          }
        }
      } catch (err: unknown) {
        console.warn('Mock test autosave failed:', err);
        if (!navigator.onLine) {
          setAutosaveStatus('offline');
        } else {
          setAutosaveStatus('error');
        }

        // Schedule auto-retry in 3 seconds if not already scheduled
        if (!retryTimerRef.current && isMock && !isSubmittingRef.current) {
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            if (hasUnsavedChangesRef.current && !isSubmittingRef.current) {
              performAutosave(
                currentRevisionRef.current,
                selectedAnswersRef.current,
                markedForReviewRef.current
              );
            }
          }, 3000);
        }
      }
    },
    [isMock, quiz._id, timeSpentSeconds]
  );

  // Debounce autosave triggers
  const scheduleAutosave = useCallback(
    (nextAnswers: Record<number, number>, nextReview: Record<number, boolean>) => {
      if (!isMock) return;

      currentRevisionRef.current += 1;
      const revision = currentRevisionRef.current;
      hasUnsavedChangesRef.current = true;
      setAutosaveStatus('saving');

      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }

      autosaveTimerRef.current = setTimeout(() => {
        autosaveTimerRef.current = null;
        performAutosave(revision, nextAnswers, nextReview);
      }, 800);
    },
    [isMock, performAutosave]
  );

  // Manual retry handler
  const handleManualRetrySave = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    performAutosave(
      currentRevisionRef.current,
      selectedAnswersRef.current,
      markedForReviewRef.current
    );
  }, [performAutosave]);

  // Online / offline event listeners
  useEffect(() => {
    if (!isMock) return;

    const handleOnline = () => {
      if (hasUnsavedChangesRef.current) {
        performAutosave(
          currentRevisionRef.current,
          selectedAnswersRef.current,
          markedForReviewRef.current
        );
      } else {
        setAutosaveStatus('saved');
      }
    };

    const handleOffline = () => {
      setAutosaveStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
      }
    };
  }, [isMock, performAutosave]);

  // Timer ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeSpentSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const totalQuestions = activeQuestions.length;
  const currentQuestion = activeQuestions[currentIndex];
  const selectedOptionIndex = selectedAnswers[currentIndex];
  const isCurrentMarked = !!markedForReview[currentIndex];

  const answeredCount = Object.keys(selectedAnswers).length;
  const unansweredCount = totalQuestions - answeredCount;
  const markedCount = Object.values(markedForReview).filter(Boolean).length;

  const handleSelectOption = useCallback(
    (optionIndex: number) => {
      if (isSubmitting || showSubmitConfirm || showExitConfirm) return;
      setSelectedAnswers((prev) => {
        const next = {
          ...prev,
          [currentIndex]: optionIndex,
        };
        scheduleAutosave(next, markedForReviewRef.current);
        return next;
      });
    },
    [currentIndex, isSubmitting, showSubmitConfirm, showExitConfirm, scheduleAutosave]
  );

  const handleClearSelection = useCallback(() => {
    if (isSubmitting || showSubmitConfirm || showExitConfirm) return;
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[currentIndex];
      scheduleAutosave(next, markedForReviewRef.current);
      return next;
    });
  }, [currentIndex, isSubmitting, showSubmitConfirm, showExitConfirm, scheduleAutosave]);

  const handleToggleMarkForReview = useCallback(() => {
    if (isSubmitting || showSubmitConfirm || showExitConfirm) return;
    setMarkedForReview((prev) => {
      const next = {
        ...prev,
        [currentIndex]: !prev[currentIndex],
      };
      scheduleAutosave(selectedAnswersRef.current, next);
      return next;
    });
  }, [currentIndex, isSubmitting, showSubmitConfirm, showExitConfirm, scheduleAutosave]);

  const handlePrev = useCallback(() => {
    if (isSubmitting || showSubmitConfirm || showExitConfirm) return;
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  }, [currentIndex, isSubmitting, showSubmitConfirm, showExitConfirm]);

  const handleNext = useCallback(() => {
    if (isSubmitting || showSubmitConfirm || showExitConfirm) return;
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setShowSubmitConfirm(true);
    }
  }, [currentIndex, totalQuestions, isSubmitting, showSubmitConfirm, showExitConfirm]);

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Prevent action if repeating or modifiers held (Ctrl, Alt, Meta, Shift)
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;

      // 2. Prevent action if modal is active or submitting
      if (showSubmitConfirm || showExitConfirm || isSubmitting) return;

      // 3. Prevent action if student is actively typing inside an input/textarea/editable
      const target = e.target as HTMLElement | null;
      if (target) {
        const tagName = target.tagName.toLowerCase();
        if (tagName === 'input' || tagName === 'textarea' || target.isContentEditable) {
          return;
        }
      }

      const key = e.key.toLowerCase();

      // Options: A / 1 -> 0, B / 2 -> 1, C / 3 -> 2, D / 4 -> 3
      if (key === 'a' || key === '1') {
        e.preventDefault();
        handleSelectOption(0);
      } else if (key === 'b' || key === '2') {
        e.preventDefault();
        handleSelectOption(1);
      } else if (key === 'c' || key === '3') {
        e.preventDefault();
        handleSelectOption(2);
      } else if (key === 'd' || key === '4') {
        e.preventDefault();
        handleSelectOption(3);
      } else if (e.key === 'ArrowLeft') {
        // Arrow Left: Previous Question
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        // Arrow Right: Next Question
        e.preventDefault();
        handleNext();
      } else if (key === 'm') {
        // M: Toggle Mark for Review
        e.preventDefault();
        handleToggleMarkForReview();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    handleSelectOption,
    handlePrev,
    handleNext,
    handleToggleMarkForReview,
    showSubmitConfirm,
    showExitConfirm,
    isSubmitting,
  ]);

  const handleSubmitQuiz = useCallback(
    async (reason: 'manual' | 'time_expired' = 'manual') => {
      if (isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setIsSubmitting(true);
      setSubmitError(null);

      // Cancel pending autosave timers on submit
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }

      if (reason === 'time_expired') {
        setIsAutoSubmitting(true);
        setShowSubmitConfirm(false);
      }

      try {
        // Build canonical answer submissions array using mapSubmissionAnswers
        const answersPayload = mapSubmissionAnswers(selectedAnswers, activeQuestions);

        const result = await aiApi.submitQuizAttempt(quiz._id, {
          submissionId,
          answers: answersPayload,
          timeSpentSeconds,
          submissionReason: reason,
        });

        setShowSubmitConfirm(false);
        onComplete(result);
      } catch (err: unknown) {
        console.error('Failed to submit quiz:', err);
        const msg =
          (err as any)?.response?.data?.error?.message ||
          (err as any)?.message ||
          'Failed to submit quiz attempt.';
        setSubmitError(msg);
        isSubmittingRef.current = false;
        setIsSubmitting(false);
        setIsAutoSubmitting(false);
      }
    },
    [quiz._id, submissionId, selectedAnswers, activeQuestions, timeSpentSeconds, onComplete]
  );

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-fade-in pb-12">
      {/* Top Header & Ticker Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowExitConfirm(true)}
            disabled={isSubmitting}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-40 transition-colors flex items-center space-x-1 text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Exit Quiz</span>
          </button>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-darkText truncate max-w-xs sm:max-w-md">
              {quiz.title}
            </h2>
            <div className="flex items-center space-x-2 mt-0.5 text-[11px] text-slate-500">
              <span className="capitalize font-semibold text-primaryPurple px-2 py-0.5 rounded-md bg-lavender">
                {quiz.difficulty}
              </span>
              <span>•</span>
              <span className="uppercase font-semibold tracking-wider text-slate-600">
                {quiz.targetExam}
              </span>
              {isMock && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200/80 text-primaryPurple font-semibold text-[10px]">
                    Mock Test ({quiz.durationMinutes || 30}m)
                  </span>
                </>
              )}
              {isRetake && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200/80 text-primaryPurple font-semibold text-[10px]">
                    <Shuffle className="w-3 h-3 text-primaryPurple" />
                    <span>Retake (Shuffled)</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Timer, Autosave Status & Submit Trigger */}
        <div className="flex items-center space-x-3">
          {/* Autosave Status Indicator for Mock Tests */}
          {isMock && (
            <div className="flex items-center text-xs">
              {autosaveStatus === 'saving' && (
                <span
                  className="inline-flex items-center gap-1.5 text-slate-500 font-medium px-2.5 py-1 rounded-full bg-slate-100 text-[11px]"
                  title="Saving answers to server..."
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primaryPurple" />
                  <span className="hidden sm:inline">Saving...</span>
                </span>
              )}
              {autosaveStatus === 'saved' && (
                <span
                  className="inline-flex items-center gap-1.5 text-emerald-700 font-medium px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px]"
                  title="All answers and progress saved"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">Saved</span>
                </span>
              )}
              {autosaveStatus === 'offline' && (
                <span
                  className="inline-flex items-center gap-1.5 text-amber-700 font-medium px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-[11px]"
                  title="Offline — answers preserved in memory"
                >
                  <CloudOff className="w-3.5 h-3.5 text-amber-600" />
                  <span className="hidden sm:inline">Offline (Saved locally)</span>
                  <span className="sm:hidden">Offline</span>
                </span>
              )}
              {autosaveStatus === 'error' && (
                <button
                  onClick={handleManualRetrySave}
                  className="inline-flex items-center gap-1.5 text-rose-700 font-medium px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200/80 hover:bg-rose-100 text-[11px] transition-colors"
                  title="Autosave issue — click to retry saving"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Save failed (Retry)</span>
                </button>
              )}
            </div>
          )}

          {isMock && examDeadline ? (
            <ExamCountdownTimer
              deadline={examDeadline}
              onExpire={() => handleSubmitQuiz('time_expired')}
              enabled={!isSubmitting}
            />
          ) : (
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
              <Clock className="w-3.5 h-3.5 text-primaryPurple animate-pulse" />
              <span className="font-mono">{formatTime(timeSpentSeconds)}</span>
            </div>
          )}
          <button
            onClick={() => setShowSubmitConfirm(true)}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm disabled:opacity-50 transition-all flex items-center space-x-1.5"
          >
            <span>{isSubmitting ? 'Submitting...' : 'Finish & Submit'}</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Network autosave error banner */}
      {isMock && autosaveStatus === 'error' && (
        <div className="bg-rose-50 border border-rose-200/90 rounded-2xl p-3 px-4 flex items-center justify-between text-xs text-rose-800 shadow-sm animate-fade-in">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Autosave couldn&apos;t reach the server. Your answers remain safe in this tab.
            </span>
          </div>
          <button
            onClick={handleManualRetrySave}
            className="px-3 py-1 bg-rose-600 text-white font-medium rounded-lg hover:bg-rose-700 transition-colors shrink-0 ml-3"
          >
            Retry Sync
          </button>
        </div>
      )}

      {/* Auto-submission alert banner if time expired */}
      {isAutoSubmitting && (
        <div className="p-3 sm:p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 flex items-center gap-3 animate-fade-in text-xs sm:text-sm font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
          <span>Exam time has expired! Submitting your answers automatically...</span>
        </div>
      )}

      {/* Submission error with retry option */}
      {submitError && (
        <div className="p-3 sm:p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3 animate-fade-in">
          <span>Submission error: {submitError}</span>
          <button
            type="button"
            onClick={() => handleSubmitQuiz(isAutoSubmitting ? 'time_expired' : 'manual')}
            className="px-3 py-1 rounded-lg bg-red-600 text-white font-semibold text-xs hover:bg-red-700 transition-colors"
          >
            Retry Submission
          </button>
        </div>
      )}

      {/* Progress Bar */}
      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
        <div
          className="bg-primaryPurple h-full rounded-full transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / totalQuestions) * 100}%` }}
        />
      </div>

      {/* Question Palette / Bubble Navigator */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-700">Question Navigator</span>
          <div className="flex items-center space-x-3 text-[11px]">
            <span className="flex items-center space-x-1 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              <span>Answered ({answeredCount})</span>
            </span>
            <span className="flex items-center space-x-1 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
              <span>Review ({markedCount})</span>
            </span>
            <span className="flex items-center space-x-1 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-200 inline-block" />
              <span>Unanswered ({unansweredCount})</span>
            </span>
          </div>
        </div>

        {/* Bubbles Grid */}
        <div className="flex flex-wrap gap-2 pt-1">
          {activeQuestions.map((_, idx) => {
            const isCurrent = idx === currentIndex;
            const isAnswered = selectedAnswers[idx] !== undefined;
            const isMarked = !!markedForReview[idx];

            let bubbleClass = 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300';
            if (isAnswered) {
              bubbleClass = 'bg-emerald-50 border-emerald-400 text-emerald-700 font-bold';
            }
            if (isMarked) {
              bubbleClass = 'bg-amber-50 border-amber-400 text-amber-700 font-bold';
            }
            if (isCurrent) {
              bubbleClass = 'bg-primaryPurple border-primaryPurple text-white font-bold ring-2 ring-primaryPurple/30';
            }

            return (
              <button
                key={idx}
                onClick={() => setCurrentIndex(idx)}
                className={`w-8 h-8 rounded-xl border text-xs flex items-center justify-center transition-all ${bubbleClass}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Question Card */}
      {currentQuestion && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-6">
          {/* Question Subheader */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs">
                Question {currentIndex + 1} of {totalQuestions}
              </span>
              <span className="capitalize text-[11px] font-semibold text-slate-500 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200">
                {currentQuestion.difficulty}
              </span>
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleToggleMarkForReview}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center space-x-1.5 transition-all ${
                  isCurrentMarked
                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{isCurrentMarked ? 'Marked for Review' : 'Mark for Review'}</span>
              </button>

              {selectedOptionIndex !== undefined && (
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50 text-xs transition-colors"
                  title="Clear selected option"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Question Text */}
          <div className="text-base sm:text-lg font-bold text-darkText leading-relaxed">
            {currentQuestion.questionText}
          </div>

          {/* Exactly 4 Options */}
          <div className="space-y-3 pt-2">
            {currentQuestion.options.map((optionText, optIdx) => {
              const isSelected = selectedOptionIndex === optIdx;
              const letter = String.fromCharCode(65 + optIdx); // A, B, C, D

              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => handleSelectOption(optIdx)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start space-x-3.5 ${
                    isSelected
                      ? 'border-primaryPurple bg-lavender/60 text-darkText shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/50'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-primaryPurple text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {letter}
                  </div>
                  <div className="flex-1 text-sm font-medium pt-0.5 leading-relaxed">
                    {optionText}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Question Footer Navigation */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center space-x-1.5"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            {/* Clickable Source Citation Badge */}
            {typeof currentQuestion.sourcePageNumber === 'number' && currentQuestion.sourcePageNumber > 0 ? (
              <button
                type="button"
                onClick={() => {
                  if (onNavigateToPage) {
                    onNavigateToPage(currentQuestion.sourcePageNumber);
                  }
                }}
                disabled={!onNavigateToPage}
                title={
                  onNavigateToPage
                    ? `Jump to Page ${currentQuestion.sourcePageNumber} in PDF Reader`
                    : `Grounded in source PDF (Page ${currentQuestion.sourcePageNumber})`
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  onNavigateToPage
                    ? 'bg-purple-50 hover:bg-purple-100 text-primaryPurple border border-purple-200/80 shadow-2xs hover:shadow-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-primaryPurple/40'
                    : 'bg-slate-50 text-slate-500 border border-slate-200/80 cursor-default'
                }`}
                aria-label={`Source citation: PDF Page ${currentQuestion.sourcePageNumber}`}
              >
                <BookOpen className="w-3.5 h-3.5 text-primaryPurple shrink-0" />
                <span>PDF Page {currentQuestion.sourcePageNumber}</span>
                {onNavigateToPage && (
                  <ExternalLink className="w-2.5 h-2.5 opacity-60 ml-0.5" />
                )}
              </button>
            ) : (
              <span className="text-xs text-slate-400 font-medium hidden sm:inline">
                General Concept Assessment
              </span>
            )}

            <button
              onClick={handleNext}
              className="px-5 py-2.5 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm transition-all flex items-center space-x-1.5"
            >
              <span>{currentIndex === totalQuestions - 1 ? 'Review & Submit' : 'Next Question'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Unobtrusive Keyboard Shortcuts Helper Bar */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5 font-medium text-slate-500">
              <Keyboard className="w-3.5 h-3.5 text-primaryPurple shrink-0" />
              <span>Keyboard Shortcuts:</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">A</kbd>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">B</kbd>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">C</kbd>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">D</kbd>
                <span>or</span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">1–4</kbd>
                <span>Select</span>
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">←</kbd>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">→</kbd>
                <span>Navigate</span>
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">M</kbd>
                <span>Review Flag</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Submission Confirmation Modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-base font-bold text-darkText">Ready to Submit Quiz?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Your answers will be graded by the server and full explanations will be revealed.
              </p>
            </div>

            {/* Quiz Summary Stats */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Total Questions:</span>
                <span className="font-bold text-darkText">{totalQuestions}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Answered:</span>
                <span className="font-bold">{answeredCount}</span>
              </div>
              <div className="flex justify-between text-rose-600">
                <span>Unanswered:</span>
                <span className="font-bold">{unansweredCount}</span>
              </div>
              {markedCount > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>Marked for Review:</span>
                  <span className="font-bold">{markedCount}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600 border-t border-slate-200 pt-1.5">
                <span>Time Spent:</span>
                <span className="font-mono font-bold text-darkText">{formatTime(timeSpentSeconds)}</span>
              </div>
            </div>

            {unansweredCount > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  You have {unansweredCount} unanswered question{unansweredCount > 1 ? 's' : ''}. Unanswered questions will be scored as 0 marks.
                </span>
              </div>
            )}

            {submitError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {submitError}
              </div>
            )}

            <div className="flex items-center space-x-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Return to Quiz
              </button>
              <button
                type="button"
                onClick={() => handleSubmitQuiz('manual')}
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm disabled:opacity-50 transition-all flex items-center justify-center space-x-1.5"
              >
                {isSubmitting ? (
                  <span>Grading Answers...</span>
                ) : (
                  <>
                    <span>Confirm & Submit</span>
                    <Check className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Confirmation Modal */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-center">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-darkText">Exit this Quiz?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Your current selected answers will be discarded if you leave without submitting.
              </p>
            </div>
            <div className="flex items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Keep Practicing
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-sm"
              >
                Yes, Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
