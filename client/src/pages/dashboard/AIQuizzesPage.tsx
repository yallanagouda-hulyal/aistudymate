import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Sparkles,
  Trash2,
  Award,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Play,
  Eye,
  FileText,
  X,
} from 'lucide-react';
import { aiApi } from '../../services/aiApi';
import { documentApi } from '../../services/documentApi';
import {
  QuizItem,
  QuizAttemptItem,
  QuizQuestionItem,
} from '../../types/ai';
import { DocumentItem } from '../../types/document';
import { QuizGeneratorModal } from '../../components/quiz/QuizGeneratorModal';
import { QuizPlayer } from '../../components/quiz/QuizPlayer';
import { QuizResults } from '../../components/quiz/QuizResults';
import { PDFReader } from '../../components/workspace/PDFReader';

type PageViewMode = 'list' | 'player' | 'results';

export const AIQuizzesPage: React.FC = () => {
  const { quizId } = useParams<{ quizId?: string }>();
  const navigate = useNavigate();

  // Primary page mode
  const [viewMode, setViewMode] = useState<PageViewMode>('list');

  // Quizzes list & library
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedDocFilter, setSelectedDocFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Active quiz playing or reviewing
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [isRetakeMode, setIsRetakeMode] = useState<boolean>(false);
  const [activeResult, setActiveResult] = useState<{
    attempt: QuizAttemptItem;
    questions: QuizQuestionItem[];
  } | null>(null);

  // Quiz Generator modal
  const [showGeneratorModal, setShowGeneratorModal] = useState<boolean>(false);
  const [preselectedDocId, setPreselectedDocId] = useState<string | undefined>(undefined);

  // Deletion modal
  const [quizToDelete, setQuizToDelete] = useState<QuizItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Split-Screen PDF Citation Reader Drawer
  const [showPdfDrawer, setShowPdfDrawer] = useState<boolean>(false);
  const [pdfDrawerDoc, setPdfDrawerDoc] = useState<DocumentItem | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [targetPdfPage, setTargetPdfPage] = useState<number>(1);
  const blobUrlRef = useRef<string | null>(null);

  // Clean up PDF blob url on unmount
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        window.URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  // Load initial quizzes & documents
  useEffect(() => {
    loadData();
  }, []);

  // Handle URL param `:quizId` on load or change
  useEffect(() => {
    if (quizId && quizzes.length > 0) {
      const targetQuiz = quizzes.find((q) => q._id === quizId);
      if (targetQuiz) {
        startQuiz(targetQuiz);
      }
    }
  }, [quizId, quizzes]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [quizzesRes, docsRes] = await Promise.all([
        aiApi.listQuizzes(),
        documentApi.listDocuments(),
      ]);
      setQuizzes(quizzesRes);
      setDocuments(docsRes);
    } catch (err) {
      console.error('Failed to load quizzes:', err);
    } finally {
      setLoading(false);
    }
  };

  const startQuiz = async (quiz: QuizItem, isRetake: boolean = false) => {
    try {
      setIsRetakeMode(isRetake);
      setLoading(true);
      // Fetch fresh sanitized quiz
      const { quiz: freshQuiz } = await aiApi.getQuiz(quiz._id);
      setActiveQuiz(freshQuiz);
      setActiveResult(null);
      setViewMode('player');
    } catch (err) {
      console.error('Failed to start quiz:', err);
      setActionMessage({ type: 'error', text: 'Could not load quiz questions.' });
    } finally {
      setLoading(false);
    }
  };

  const reviewBestAttempt = async (quiz: QuizItem) => {
    try {
      setLoading(true);
      // Fetch attempt history
      const attempts = await aiApi.listQuizAttempts(quiz._id);
      if (attempts.length === 0) {
        // No attempts yet, start the quiz instead
        await startQuiz(quiz);
        return;
      }

      // Best attempt
      const bestAttempt = [...attempts].sort((a, b) => b.scorePercentage - a.scorePercentage)[0];

      // Fetch quiz including answers now authorized after submission
      const { quiz: freshQuiz } = await aiApi.getQuiz(quiz._id, true);

      setActiveQuiz(freshQuiz);
      setActiveResult({
        attempt: bestAttempt,
        questions: freshQuiz.questions,
      });
      setViewMode('results');
    } catch (err) {
      console.error('Failed to load quiz results:', err);
      setActionMessage({ type: 'error', text: 'Failed to retrieve quiz attempt results.' });
    } finally {
      setLoading(false);
    }
  };

  const handleQuizGenerated = (newQuiz: QuizItem) => {
    setQuizzes((prev) => [newQuiz, ...prev]);
    setActionMessage({
      type: 'success',
      text: `Quiz "${newQuiz.title}" generated successfully!`,
    });
    // Immediately launch player
    startQuiz(newQuiz);
  };

  // Open PDF Reader Drawer to a specific cited page
  const handleNavigateToPage = async (pageNumber: number) => {
    if (!activeQuiz) return;

    let docId: string | null = null;
    if (typeof activeQuiz.documentId === 'string') {
      docId = activeQuiz.documentId;
    } else if (activeQuiz.documentId && typeof activeQuiz.documentId === 'object') {
      docId = (activeQuiz.documentId as any)._id;
    }

    if (!docId) return;

    const docObj = documents.find((d) => d._id === docId);
    if (!docObj) return;

    setPdfDrawerDoc(docObj);
    setTargetPdfPage(pageNumber);
    setShowPdfDrawer(true);

    if (!pdfBlobUrl || pdfDrawerDoc?._id !== docId) {
      try {
        setLoadingPdf(true);
        setPdfError(null);
        const url = await documentApi.getPreviewBlobUrl(docId);
        if (blobUrlRef.current) {
          window.URL.revokeObjectURL(blobUrlRef.current);
        }
        blobUrlRef.current = url;
        setPdfBlobUrl(url);
      } catch (err: any) {
        console.error('Failed to stream PDF preview:', err);
        setPdfError('Unable to load PDF preview in drawer.');
      } finally {
        setLoadingPdf(false);
      }
    }
  };

  const handleDeleteQuiz = async () => {
    if (!quizToDelete) return;
    try {
      setIsDeleting(true);
      await aiApi.deleteQuiz(quizToDelete._id);
      setQuizzes((prev) => prev.filter((q) => q._id !== quizToDelete._id));
      setActionMessage({ type: 'success', text: 'Quiz deleted successfully.' });
      setQuizToDelete(null);
    } catch (err) {
      console.error('Failed to delete quiz:', err);
      setActionMessage({ type: 'error', text: 'Failed to delete quiz.' });
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter quizzes by document and search query
  const filteredQuizzes = quizzes.filter((q) => {
    const docId = typeof q.documentId === 'object' ? q.documentId?._id : q.documentId;
    const matchesDoc = selectedDocFilter === 'all' || docId === selectedDocFilter;
    const matchesQuery =
      searchQuery.trim() === '' ||
      q.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (q.customFocus && q.customFocus.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesDoc && matchesQuery;
  });

  // Calculate overall metrics
  const totalQuizzes = quizzes.length;
  const attemptedQuizzes = quizzes.filter((q) => q.totalAttemptsCount > 0);
  const highestOverallScore = quizzes.reduce(
    (max, q) => Math.max(max, q.highestScore || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Action Notification Toast */}
      {actionMessage && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between shadow-soft-sm animate-fade-in ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center space-x-2">
            {actionMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-medium">{actionMessage.text}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-slate-400 hover:text-slate-600 text-xs font-bold ml-3"
          >
            ✕
          </button>
        </div>
      )}

      {/* Render Active View Mode */}
      {viewMode === 'player' && activeQuiz ? (
        <QuizPlayer
          quiz={activeQuiz}
          isRetake={isRetakeMode}
          onExit={() => {
            setViewMode('list');
            setIsRetakeMode(false);
            navigate('/dashboard/quizzes');
          }}
          onComplete={(result) => {
            setActiveResult(result);
            setViewMode('results');
            setIsRetakeMode(false);
            // Refresh quizzes list in background to update attempts & scores
            loadData();
          }}
          onNavigateToPage={handleNavigateToPage}
        />
      ) : viewMode === 'results' && activeQuiz && activeResult ? (
        <QuizResults
          quiz={activeQuiz}
          attempt={activeResult.attempt}
          questions={activeResult.questions}
          onRetake={() => startQuiz(activeQuiz, true)}
          onGenerateAnother={() => {
            setViewMode('list');
            setPreselectedDocId(
              typeof activeQuiz.documentId === 'object'
                ? activeQuiz.documentId?._id
                : activeQuiz.documentId
            );
            setShowGeneratorModal(true);
          }}
          onBackToList={() => {
            setViewMode('list');
            navigate('/dashboard/quizzes');
          }}
          onNavigateToPage={handleNavigateToPage}
        />
      ) : (
        /* Quiz Hub & Library View */
        <div className="space-y-6 animate-fade-in">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-lavender/60 via-purple-50/40 to-white rounded-2xl border border-brand-200/60 p-6 shadow-soft-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-primaryPurple text-white uppercase tracking-wider">
                  Phase 7 Active
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Indian Competitive Exams MCQ Engine
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-darkText">
                AI Practice Quiz Generator
              </h1>
              <p className="text-xs text-slate-600 max-w-xl">
                Turn your textbook PDFs into 4-option MCQs with server-side scoring, time tracking,
                and grounded citations for SSC, Railway, and Police exams.
              </p>
            </div>

            <button
              onClick={() => {
                setPreselectedDocId(undefined);
                setShowGeneratorModal(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-primaryPurple text-white font-bold text-xs hover:bg-deepPurple shadow-sm hover:shadow-md transition-all flex items-center space-x-2 shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate New Quiz</span>
            </button>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-soft-sm flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-lavender text-primaryPurple flex items-center justify-center font-bold">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xl font-bold text-darkText block leading-tight">
                  {totalQuizzes}
                </span>
                <span className="text-xs text-slate-500 font-medium">Quizzes Generated</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-soft-sm flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xl font-bold text-emerald-700 block leading-tight">
                  {attemptedQuizzes.length}
                </span>
                <span className="text-xs text-slate-500 font-medium">Quizzes Practiced</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-soft-sm flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xl font-bold text-primaryPurple block leading-tight">
                  {highestOverallScore}%
                </span>
                <span className="text-xs text-slate-500 font-medium">Personal Best Score</span>
              </div>
            </div>
          </div>

          {/* Search & Document Filter Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-soft-sm">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search quizzes by title or topic..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-primaryPurple/30"
              />
            </div>

            <div className="flex items-center space-x-2 w-full sm:w-auto">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedDocFilter}
                onChange={(e) => setSelectedDocFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-slate-50 text-slate-700 focus:outline-none w-full sm:w-auto"
              >
                <option value="all">All Documents ({quizzes.length})</option>
                {documents.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.originalFileName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quizzes Grid */}
          {loading ? (
            <div className="p-12 text-center space-y-3">
              <RefreshCw className="w-6 h-6 text-primaryPurple animate-spin mx-auto" />
              <p className="text-xs text-slate-500 font-medium">Loading your practice quizzes...</p>
            </div>
          ) : filteredQuizzes.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-slate-200 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mx-auto">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-darkText">No Practice Quizzes Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {searchQuery || selectedDocFilter !== 'all'
                  ? 'No quizzes match your active filters. Try clearing your search.'
                  : 'You have not generated any quizzes yet. Click below to generate your first 4-option practice test from your study PDF.'}
              </p>
              <button
                onClick={() => setShowGeneratorModal(true)}
                className="px-4 py-2 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm"
              >
                Create First Quiz
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredQuizzes.map((quiz) => {
                const docName =
                  typeof quiz.documentId === 'object' && quiz.documentId?.originalFileName
                    ? quiz.documentId.originalFileName
                    : 'Study Material';
                const hasAttempts = quiz.totalAttemptsCount > 0;

                return (
                  <div
                    key={quiz._id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-soft-sm hover:shadow-soft-md hover:border-brand-200 transition-all flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2.5">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="capitalize font-bold text-primaryPurple px-2.5 py-0.5 rounded-md bg-lavender">
                          {quiz.difficulty} • {quiz.numQuestions} MCQs
                        </span>
                        <span className="uppercase text-slate-500 font-semibold tracking-wider">
                          {quiz.targetExam}
                        </span>
                      </div>

                      {/* Quiz Title */}
                      <h4 className="text-sm font-bold text-darkText line-clamp-2 leading-snug">
                        {quiz.title}
                      </h4>

                      {/* Source Document Tag */}
                      <div className="flex items-center space-x-1.5 text-[11px] text-slate-500 truncate">
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{docName}</span>
                      </div>

                      {/* Custom Topic Focus if set */}
                      {quiz.customFocus && (
                        <div className="text-[11px] text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/80 truncate">
                          🎯 Focus: <span className="font-semibold">{quiz.customFocus}</span>
                        </div>
                      )}
                    </div>

                    {/* Footer Stats & Actions */}
                    <div className="pt-3 border-t border-slate-100 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        {hasAttempts ? (
                          <div className="flex items-center space-x-1.5 text-emerald-700 font-bold">
                            <Award className="w-4 h-4" />
                            <span>Best: {quiz.highestScore}%</span>
                            <span className="text-[10px] text-slate-400 font-normal">
                              ({quiz.totalAttemptsCount} attempt{quiz.totalAttemptsCount > 1 ? 's' : ''})
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">
                            Not attempted yet
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setQuizToDelete(quiz)}
                          className="p-1 text-slate-300 hover:text-rose-500 transition-colors"
                          title="Delete Quiz"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => startQuiz(quiz, hasAttempts)}
                          className="flex-1 py-2 px-3 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm flex items-center justify-center space-x-1.5 transition-all"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>{hasAttempts ? 'Retake' : 'Start Quiz'}</span>
                        </button>

                        {hasAttempts && (
                          <button
                            onClick={() => reviewBestAttempt(quiz)}
                            className="py-2 px-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center space-x-1 transition-all"
                            title="Review Explanations"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Review</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Quiz Generator Modal */}
      <QuizGeneratorModal
        isOpen={showGeneratorModal}
        onClose={() => setShowGeneratorModal(false)}
        preselectedDocumentId={preselectedDocId}
        onQuizGenerated={handleQuizGenerated}
      />

      {/* PDF Citation Reader Split-Screen Drawer */}
      {showPdfDrawer && pdfDrawerDoc && (
        <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] lg:w-[540px] bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-primaryPurple shrink-0" />
              <span className="text-xs font-bold text-darkText truncate">
                {pdfDrawerDoc.originalFileName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowPdfDrawer(false)}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close PDF Reader"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-hidden">
            <PDFReader
              document={pdfDrawerDoc}
              pdfBlobUrl={pdfBlobUrl}
              loading={loadingPdf}
              error={pdfError}
              currentPage={targetPdfPage}
              onPageChange={(pg) => setTargetPdfPage(pg)}
              onDownload={() =>
                documentApi.downloadDocumentFile(pdfDrawerDoc._id, pdfDrawerDoc.originalFileName)
              }
              pageMetadata={pdfDrawerDoc.pageMetadata}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {quizToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-center">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-darkText">Delete Practice Quiz?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to delete &ldquo;{quizToDelete.title}&rdquo;? All past attempts and scoring
                history will be removed permanently.
              </p>
            </div>
            <div className="flex items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setQuizToDelete(null)}
                disabled={isDeleting}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteQuiz}
                disabled={isDeleting}
                className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-sm disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
