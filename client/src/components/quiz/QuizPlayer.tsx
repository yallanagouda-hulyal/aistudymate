import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { QuizItem, QuizQuestionItem, QuizAttemptItem } from '../../types/ai';
import { aiApi } from '../../services/aiApi';

interface QuizPlayerProps {
  quiz: QuizItem;
  onExit: () => void;
  onComplete: (result: { attempt: QuizAttemptItem; questions: QuizQuestionItem[] }) => void;
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({ quiz, onExit, onComplete }) => {
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<number, boolean>>({});
  const [timeSpentSeconds, setTimeSpentSeconds] = useState<number>(0);

  // Submission & Modals
  const [showSubmitConfirm, setShowSubmitConfirm] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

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

  const totalQuestions = quiz.questions.length;
  const currentQuestion = quiz.questions[currentIndex];
  const selectedOptionIndex = selectedAnswers[currentIndex];
  const isCurrentMarked = !!markedForReview[currentIndex];

  const answeredCount = Object.keys(selectedAnswers).length;
  const unansweredCount = totalQuestions - answeredCount;
  const markedCount = Object.values(markedForReview).filter(Boolean).length;

  const handleSelectOption = (optionIndex: number) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentIndex]: optionIndex,
    }));
  };

  const handleClearSelection = () => {
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      delete next[currentIndex];
      return next;
    });
  };

  const handleToggleMarkForReview = () => {
    setMarkedForReview((prev) => ({
      ...prev,
      [currentIndex]: !prev[currentIndex],
    }));
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setShowSubmitConfirm(true);
    }
  };

  const handleSubmitQuiz = async () => {
    try {
      setIsSubmitting(true);
      setSubmitError(null);

      // Build answer submissions array
      const answersPayload = Object.entries(selectedAnswers).map(([qIdxStr, optIdx]) => {
        const qIdx = parseInt(qIdxStr);
        return {
          questionIndex: qIdx,
          questionId: quiz.questions[qIdx]?.questionId,
          selectedOptionIndex: optIdx,
        };
      });

      const result = await aiApi.submitQuizAttempt(quiz._id, {
        answers: answersPayload,
        timeSpentSeconds,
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
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-fade-in pb-12">
      {/* Top Header & Ticker Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowExitConfirm(true)}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors flex items-center space-x-1 text-xs font-semibold"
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
            </div>
          </div>
        </div>

        {/* Timer & Submit Trigger */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
            <Clock className="w-3.5 h-3.5 text-primaryPurple animate-pulse" />
            <span className="font-mono">{formatTime(timeSpentSeconds)}</span>
          </div>
          <button
            onClick={() => setShowSubmitConfirm(true)}
            className="px-4 py-2 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm transition-all flex items-center space-x-1.5"
          >
            <span>Finish & Submit</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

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
          {quiz.questions.map((_, idx) => {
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

            <span className="text-xs text-slate-400 font-medium hidden sm:inline">
              Source grounded in PDF (Page {currentQuestion.sourcePageNumber})
            </span>

            <button
              onClick={handleNext}
              className="px-5 py-2.5 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm transition-all flex items-center space-x-1.5"
            >
              <span>{currentIndex === totalQuestions - 1 ? 'Review & Submit' : 'Next Question'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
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
                onClick={handleSubmitQuiz}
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
