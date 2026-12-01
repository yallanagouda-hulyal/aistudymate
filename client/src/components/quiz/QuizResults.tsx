import React, { useState } from 'react';
import {
  HelpCircle,
  Clock,
  RotateCcw,
  Sparkles,
  ArrowLeft,
  BookOpen,
  Check,
  X,
  ExternalLink,
  Award,
  MinusCircle,
  CheckCircle2,
} from 'lucide-react';
import { QuizItem, QuizAttemptItem, QuizQuestionItem } from '../../types/ai';

interface QuizResultsProps {
  quiz: QuizItem;
  attempt: QuizAttemptItem;
  questions: QuizQuestionItem[];
  onRetake: () => void;
  onGenerateAnother: () => void;
  onBackToList: () => void;
  onNavigateToPage?: (pageNumber: number) => void;
}

type FilterOption = 'all' | 'incorrect' | 'correct' | 'unanswered';

export const QuizResults: React.FC<QuizResultsProps> = ({
  quiz,
  attempt,
  questions,
  onRetake,
  onGenerateAnother,
  onBackToList,
  onNavigateToPage,
}) => {
  const [activeFilter, setActiveFilter] = useState<FilterOption>('all');
  const isMockTest = quiz.testType === 'mock_test';
  const hasCutoff = typeof quiz.cutoffScore === 'number' && quiz.cutoffScore >= 0;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const score = attempt.scorePercentage;
  let gradeBadge = {
    title: 'Needs More Practice',
    color: 'from-rose-500 to-amber-500',
    bgColor: 'bg-rose-50 border-rose-200 text-rose-800',
  };

  if (isMockTest && hasCutoff) {
    if (attempt.isQualifiedCutoff) {
      gradeBadge = {
        title: 'Qualified Exam Cutoff',
        color: 'from-emerald-500 to-teal-500',
        bgColor: 'bg-emerald-50 border-emerald-200 text-emerald-800',
      };
    } else {
      gradeBadge = {
        title: 'Did Not Meet Cutoff Score',
        color: 'from-rose-500 to-amber-500',
        bgColor: 'bg-rose-50 border-rose-200 text-rose-800',
      };
    }
  } else if (score >= 80) {
    gradeBadge = {
      title: 'Outstanding Performance!',
      color: 'from-emerald-500 to-teal-500',
      bgColor: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    };
  } else if (score >= 60) {
    gradeBadge = {
      title: 'Good Job! Solid Understanding',
      color: 'from-primaryPurple to-brand-500',
      bgColor: 'bg-lavender border-brand-200 text-primaryPurple',
    };
  }

  // Build map of student's answers by questionIndex
  const studentAnswersMap = new Map<number, number>();
  attempt.answers.forEach((ans) => {
    studentAnswersMap.set(ans.questionIndex, ans.selectedOptionIndex);
  });

  const filteredQuestions = questions.filter((_, idx) => {
    const selectedOpt = studentAnswersMap.get(idx);
    const question = questions[idx];
    const isAnswered = selectedOpt !== undefined;
    const isCorrect = isAnswered && selectedOpt === question.correctOptionIndex;

    if (activeFilter === 'correct') return isCorrect;
    if (activeFilter === 'incorrect') return isAnswered && !isCorrect;
    if (activeFilter === 'unanswered') return !isAnswered;
    return true;
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-16">
      {/* Top Breadcrumb & Actions */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBackToList}
          className="text-xs font-semibold text-slate-500 hover:text-darkText flex items-center space-x-1.5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isMockTest ? 'Back to All Mock Tests' : 'Back to All Quizzes'}</span>
        </button>

        <div className="flex items-center space-x-2">
          <button
            onClick={onRetake}
            className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-soft-sm flex items-center space-x-1.5 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isMockTest ? 'Retake Test' : 'Retake Quiz'}</span>
          </button>
          <button
            onClick={onGenerateAnother}
            className="px-3.5 py-1.5 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm flex items-center space-x-1.5 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isMockTest ? 'New Mock Test' : 'Generate New Quiz'}</span>
          </button>
        </div>
      </div>

      {/* Hero Scorecard */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-2.5 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${gradeBadge.bgColor}`}
              >
                {gradeBadge.title}
              </span>
              {isMockTest && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-purple-50 text-primaryPurple border border-purple-200">
                  Competitive Mock Test
                </span>
              )}
              {attempt.submissionReason === 'time_expired' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                  <Clock className="w-3 h-3 text-amber-600" />
                  <span>Time Expired</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                  <CheckCircle2 className="w-3 h-3 text-slate-600" />
                  <span>Submitted Manually</span>
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-darkText">{quiz.title}</h1>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-xs text-slate-500">
              <p>
                Target Exam: <span className="uppercase font-bold text-slate-700">{quiz.targetExam}</span>
              </p>
              <span>•</span>
              <p>
                Difficulty: <span className="capitalize font-semibold text-slate-700">{quiz.difficulty}</span>
              </p>
              {isMockTest && (
                <>
                  <span>•</span>
                  <p>
                    Marking Scheme:{' '}
                    <span className="font-semibold text-slate-700">
                      +{quiz.marksPerCorrect ?? 1} / -{quiz.negativeMarksPerIncorrect ?? 0}
                    </span>
                  </p>
                  {hasCutoff && (
                    <>
                      <span>•</span>
                      <p>
                        Cutoff:{' '}
                        <span className="font-semibold text-slate-700">
                          {Number(quiz.cutoffScore).toFixed(2)} marks
                        </span>
                      </p>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Circular / Badge Score */}
          <div className="w-36 h-36 rounded-3xl bg-gradient-to-br from-lavender via-purple-50 to-white border-2 border-primaryPurple/30 flex flex-col items-center justify-center p-3 text-center shadow-inner shrink-0">
            {isMockTest ? (
              <>
                <span className="text-2xl sm:text-3xl font-extrabold text-primaryPurple">
                  {Number(attempt.netScore ?? 0).toFixed(2)}
                </span>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                  Net Score
                </span>
                <span className="text-[11px] font-semibold text-slate-600 mt-0.5">
                  / {Number(attempt.totalMarks ?? 0).toFixed(2)} ({score.toFixed(1)}%)
                </span>
              </>
            ) : (
              <>
                <span className="text-3xl font-extrabold text-primaryPurple">{score}%</span>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                  Final Score
                </span>
                <span className="text-[11px] font-semibold text-slate-600">
                  {attempt.correctAnswers} / {attempt.totalQuestions} Marks
                </span>
              </>
            )}
          </div>
        </div>

        {/* Breakdown Metric Tiles */}
        {isMockTest ? (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-6 mt-6 border-t border-slate-100">
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold">
                <Check className="w-5 h-5" />
              </div>
              <div>
                <span className="text-base sm:text-lg font-bold text-emerald-800 block leading-tight">
                  +{Number(attempt.marksObtained ?? 0).toFixed(2)}
                </span>
                <span className="text-[11px] text-emerald-600 font-medium">
                  Gross Marks ({attempt.correctAnswers} correct)
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200/80 flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-rose-500 text-white flex items-center justify-center font-bold">
                <MinusCircle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-base sm:text-lg font-bold text-rose-800 block leading-tight">
                  -{Number(attempt.negativeMarksDeducted ?? 0).toFixed(2)}
                </span>
                <span className="text-[11px] text-rose-600 font-medium">
                  Negative Marks ({attempt.incorrectAnswers} wrong)
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-purple-50/70 border border-purple-200/80 flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-primaryPurple text-white flex items-center justify-center font-bold">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <span className="text-base sm:text-lg font-bold text-primaryPurple block leading-tight">
                  {Number(attempt.netScore ?? 0).toFixed(2)}
                </span>
                <span className="text-[11px] text-purple-600 font-medium">
                  Net Score ({score.toFixed(1)}%)
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-slate-400 text-white flex items-center justify-center font-bold">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-base sm:text-lg font-bold text-slate-800 block leading-tight">
                  {attempt.unansweredCount}
                </span>
                <span className="text-[11px] text-slate-500 font-medium">Unanswered (0 deduction)</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-purple-50/70 border border-purple-200/80 flex items-center space-x-3 col-span-2 sm:col-span-1">
              <div className="w-9 h-9 rounded-lg bg-primaryPurple text-white flex items-center justify-center font-bold">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <span className="text-base sm:text-lg font-bold text-primaryPurple font-mono block leading-tight">
                  {formatTime(attempt.timeSpentSeconds)}
                </span>
                <span className="text-[11px] text-purple-600 font-medium">Time Taken</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 mt-6 border-t border-slate-100">
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold">
                <Check className="w-5 h-5" />
              </div>
              <div>
                <span className="text-lg font-bold text-emerald-800 block leading-tight">
                  {attempt.correctAnswers}
                </span>
                <span className="text-[11px] text-emerald-600 font-medium">Correct Answers</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200/80 flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-rose-500 text-white flex items-center justify-center font-bold">
                <X className="w-5 h-5" />
              </div>
              <div>
                <span className="text-lg font-bold text-rose-800 block leading-tight">
                  {attempt.incorrectAnswers}
                </span>
                <span className="text-[11px] text-rose-600 font-medium">Incorrect Answers</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-slate-400 text-white flex items-center justify-center font-bold">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-lg font-bold text-slate-800 block leading-tight">
                  {attempt.unansweredCount}
                </span>
                <span className="text-[11px] text-slate-500 font-medium">Unanswered</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-purple-50/70 border border-purple-200/80 flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-primaryPurple text-white flex items-center justify-center font-bold">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <span className="text-lg font-bold text-primaryPurple font-mono block leading-tight">
                  {formatTime(attempt.timeSpentSeconds)}
                </span>
                <span className="text-[11px] text-purple-600 font-medium">Time Taken</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Question Filter Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h3 className="text-sm font-bold text-darkText flex items-center space-x-2">
          <span>Question & Explanation Breakdown</span>
          <span className="text-xs text-slate-400 font-normal">
            ({filteredQuestions.length} shown)
          </span>
        </h3>

        <div className="flex items-center space-x-1.5 p-1 bg-white rounded-xl border border-slate-200/80 text-xs shadow-soft-sm">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeFilter === 'all'
                ? 'bg-primaryPurple text-white shadow-sm'
                : 'text-slate-600 hover:text-darkText'
            }`}
          >
            All ({questions.length})
          </button>
          <button
            onClick={() => setActiveFilter('incorrect')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeFilter === 'incorrect'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-slate-600 hover:text-darkText'
            }`}
          >
            Incorrect ({attempt.incorrectAnswers})
          </button>
          <button
            onClick={() => setActiveFilter('correct')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeFilter === 'correct'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-darkText'
            }`}
          >
            Correct ({attempt.correctAnswers})
          </button>
          {attempt.unansweredCount > 0 && (
            <button
              onClick={() => setActiveFilter('unanswered')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                activeFilter === 'unanswered'
                  ? 'bg-slate-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-darkText'
              }`}
            >
              Skipped ({attempt.unansweredCount})
            </button>
          )}
        </div>
      </div>

      {/* Questions Detailed List */}
      <div className="space-y-4">
        {filteredQuestions.map((q, filteredIdx) => {
          // Find original index in questions array
          const origIdx = questions.findIndex((item) => item.questionId === q.questionId);
          const studentSelectedOpt = studentAnswersMap.get(origIdx);
          const isAnswered = studentSelectedOpt !== undefined;
          const isCorrect = isAnswered && studentSelectedOpt === q.correctOptionIndex;

          return (
            <div
              key={q.questionId || filteredIdx}
              className={`bg-white rounded-2xl border p-5 sm:p-6 shadow-sm space-y-4 transition-all ${
                !isAnswered
                  ? 'border-slate-200'
                  : isCorrect
                  ? 'border-emerald-200 bg-emerald-50/10'
                  : 'border-rose-200 bg-rose-50/10'
              }`}
            >
              {/* Question Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-md bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center">
                    {origIdx + 1}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      !isAnswered
                        ? 'bg-slate-100 text-slate-600'
                        : isCorrect
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {!isAnswered ? 'Skipped' : isCorrect ? 'Correct' : 'Incorrect'}
                  </span>
                  <span className="text-[11px] text-slate-400 capitalize font-medium">
                    • {q.difficulty}
                  </span>
                  {isMockTest && (
                    <span
                      className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded ${
                        !isAnswered
                          ? 'bg-slate-100 text-slate-600'
                          : isCorrect
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {!isAnswered
                        ? '0.00 marks'
                        : isCorrect
                        ? `+${quiz.marksPerCorrect ?? 1} marks`
                        : `-${quiz.negativeMarksPerIncorrect ?? 0} marks`}
                    </span>
                  )}
                </div>

                {/* Source Page Citation Control */}
                {typeof q.sourcePageNumber === 'number' && q.sourcePageNumber > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigateToPage) {
                        onNavigateToPage(q.sourcePageNumber);
                      }
                    }}
                    disabled={!onNavigateToPage}
                    title={
                      onNavigateToPage
                        ? `Jump to Page ${q.sourcePageNumber} in PDF Reader`
                        : `Grounded in source PDF (Page ${q.sourcePageNumber})`
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                      onNavigateToPage
                        ? 'bg-purple-50 hover:bg-purple-100 text-primaryPurple border border-purple-200/80 shadow-2xs hover:shadow-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-primaryPurple/40'
                        : 'bg-slate-50 text-slate-500 border border-slate-200/80 cursor-default'
                    }`}
                    aria-label={`Source citation: PDF Page ${q.sourcePageNumber}`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-primaryPurple shrink-0" />
                    <span>PDF Page {q.sourcePageNumber}</span>
                    {onNavigateToPage && (
                      <ExternalLink className="w-2.5 h-2.5 opacity-60 ml-0.5" />
                    )}
                  </button>
                ) : (
                  <div className="flex items-center space-x-1.5 text-[11px] text-slate-400 font-medium">
                    <BookOpen className="w-3.5 h-3.5 text-slate-300" />
                    <span>General Citation</span>
                  </div>
                )}
              </div>

              {/* Question Text */}
              <div className="text-sm sm:text-base font-bold text-darkText leading-relaxed">
                {q.questionText}
              </div>

              {/* 4 Options with Revealed Answers */}
              <div className="space-y-2 pt-1">
                {q.options.map((optText, optIdx) => {
                  const letter = String.fromCharCode(65 + optIdx);
                  const isCorrectAnswer = optIdx === q.correctOptionIndex;
                  const isStudentPick = optIdx === studentSelectedOpt;

                  let optClass = 'border-slate-200 bg-white text-slate-700';
                  if (isCorrectAnswer) {
                    optClass = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                  } else if (isStudentPick && !isCorrect) {
                    optClass = 'border-rose-400 bg-rose-50 text-rose-950 font-medium';
                  }

                  return (
                    <div
                      key={optIdx}
                      className={`p-3 rounded-xl border-2 flex items-start space-x-3 text-xs sm:text-sm ${optClass}`}
                    >
                      <div
                        className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                          isCorrectAnswer
                            ? 'bg-emerald-600 text-white'
                            : isStudentPick && !isCorrect
                            ? 'bg-rose-500 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {letter}
                      </div>
                      <div className="flex-1 pt-0.5 leading-relaxed">{optText}</div>

                      {/* Badges for answer state */}
                      <div className="shrink-0 flex items-center space-x-1.5 pt-0.5">
                        {isCorrectAnswer && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold flex items-center space-x-1">
                            <Check className="w-3 h-3" />
                            <span>Correct Answer</span>
                          </span>
                        )}
                        {isStudentPick && !isCorrect && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-bold flex items-center space-x-1">
                            <X className="w-3 h-3" />
                            <span>Your Choice</span>
                          </span>
                        )}
                        {isStudentPick && isCorrect && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Your Choice ✓
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Grounded Explanation Box */}
              {q.explanation && (
                <div className="p-4 rounded-xl bg-lavender/60 border border-brand-200/80 text-xs space-y-1 text-slate-800">
                  <div className="font-bold text-primaryPurple flex items-center space-x-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>Detailed Explanation & Grounded Citation:</span>
                  </div>
                  <p className="leading-relaxed text-slate-700 pl-5">{q.explanation}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
