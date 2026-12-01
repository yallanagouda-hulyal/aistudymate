import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import {
  Timer,
  Plus,
  Search,
  AlertCircle,
  Trash2,
  BookOpen,
  Play,
} from 'lucide-react';
import { aiApi } from '../../services/aiApi';
import { documentApi } from '../../services/documentApi';
import { QuizItem, QuizAttemptItem, QuizQuestionItem } from '../../types/ai';
import { DocumentItem } from '../../types/document';
import { MockTestGeneratorModal } from '../../components/mock/MockTestGeneratorModal';
import { QuizPlayer } from '../../components/quiz/QuizPlayer';
import { QuizResults } from '../../components/quiz/QuizResults';

type ViewMode = 'hub' | 'player' | 'results';

export const AIMockTestsPage: React.FC = () => {
  const { testId } = useParams<{ testId?: string }>();

  // Primary State
  const [mockTests, setMockTests] = useState<QuizItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Active Session State
  const [viewMode, setViewMode] = useState<ViewMode>('hub');
  const [activeTest, setActiveTest] = useState<QuizItem | null>(null);
  const [activeResult, setActiveResult] = useState<{
    attempt: QuizAttemptItem;
    questions: QuizQuestionItem[];
  } | null>(null);
  const [isRetakeMode, setIsRetakeMode] = useState<boolean>(false);

  // Active attempt cache by quizId: map of quizId -> remainingSeconds
  const [activeAttemptMap, setActiveAttemptMap] = useState<Record<string, { remainingSeconds: number; deadline: string }>>({});

  // Modals & Filters
  const [showGeneratorModal, setShowGeneratorModal] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedExamFilter, setSelectedExamFilter] = useState<string>('all');
  const [testToDelete, setTestToDelete] = useState<QuizItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // PDF Citation Viewer Drawer State
  const [showPdfDrawer, setShowPdfDrawer] = useState<boolean>(false);
  const [pdfDrawerDoc, setPdfDrawerDoc] = useState<DocumentItem | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [targetPdfPage, setTargetPdfPage] = useState<number>(1);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        window.URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  // Initial Data Load
  useEffect(() => {
    loadData();
  }, []);

  // Handle URL param :testId
  useEffect(() => {
    if (testId && mockTests.length > 0) {
      const match = mockTests.find((t) => t._id === testId);
      if (match) {
        startMockTest(match);
      }
    }
  }, [testId, mockTests]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [allQuizzes, docsRes] = await Promise.all([
        aiApi.listQuizzes({ testType: 'mock_test' }),
        documentApi.listDocuments(),
      ]);

      // Filter specifically for mock_test
      const filtered = allQuizzes.filter((q) => q.testType === 'mock_test');
      setMockTests(filtered);
      setDocuments(docsRes);

      // Check active attempts for tests in background
      checkActiveAttempts(filtered);
    } catch (err) {
      console.error('Failed to load mock tests:', err);
      setError('Failed to retrieve mock tests. Please check your connection and retry.');
    } finally {
      setLoading(false);
    }
  };

  const checkActiveAttempts = async (tests: QuizItem[]) => {
    const activeMap: Record<string, { remainingSeconds: number; deadline: string }> = {};
    await Promise.all(
      tests.slice(0, 10).map(async (t) => {
        try {
          const active = await aiApi.getActiveAttempt(t._id);
          if (active && active.remainingSeconds > 0) {
            activeMap[t._id] = {
              remainingSeconds: active.remainingSeconds,
              deadline: active.deadline,
            };
          }
        } catch {
          // Ignore background active-attempt check errors
        }
      })
    );
    setActiveAttemptMap(activeMap);
  };

  const startMockTest = async (test: QuizItem, isRetake: boolean = false) => {
    try {
      setLoading(true);
      setIsRetakeMode(isRetake);
      const { quiz: freshTest } = await aiApi.getQuiz(test._id);
      setActiveTest(freshTest);
      setActiveResult(null);
      setViewMode('player');
    } catch (err) {
      console.error('Failed to load mock test questions:', err);
      setError('Could not start mock test. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const reviewLastAttempt = async (test: QuizItem) => {
    try {
      setLoading(true);
      const [attempts, { quiz: fullQuiz }] = await Promise.all([
        aiApi.listQuizAttempts(test._id),
        aiApi.getQuiz(test._id, true),
      ]);

      if (attempts.length === 0) {
        await startMockTest(test);
        return;
      }

      // Pick latest completed attempt
      const latestAttempt = attempts[0];
      setActiveTest(fullQuiz);
      setActiveResult({
        attempt: latestAttempt,
        questions: fullQuiz.questions,
      });
      setViewMode('results');
    } catch (err) {
      console.error('Failed to review test attempt:', err);
      setError('Could not retrieve attempt scorecard.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMockTest = async () => {
    if (!testToDelete) return;
    try {
      setIsDeleting(true);
      await aiApi.deleteQuiz(testToDelete._id);
      setMockTests((prev) => prev.filter((t) => t._id !== testToDelete._id));
      setTestToDelete(null);
    } catch (err) {
      console.error('Failed to delete mock test:', err);
      setError('Failed to delete mock test.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Split-Screen PDF citation navigation handler
  const handleNavigateToPdfPage = async (pageNumber: number) => {
    if (!activeTest || !activeTest.documentId) return;

    const docId =
      typeof activeTest.documentId === 'object' && activeTest.documentId !== null
        ? activeTest.documentId._id
        : (activeTest.documentId as string);

    const docItem = documents.find((d) => d._id === docId);
    if (!docItem) return;

    try {
      setTargetPdfPage(pageNumber);
      setPdfDrawerDoc(docItem);
      setShowPdfDrawer(true);

      if (!pdfBlobUrl || pdfDrawerDoc?._id !== docId) {
        if (blobUrlRef.current) {
          window.URL.revokeObjectURL(blobUrlRef.current);
        }
        const newUrl = await documentApi.getPreviewBlobUrl(docId);
        blobUrlRef.current = newUrl;
        setPdfBlobUrl(newUrl);
      }
    } catch (err) {
      console.error('Failed to load PDF preview for citation:', err);
    }
  };

  // Filter & Search Logic
  const filteredTests = mockTests.filter((test) => {
    const matchesSearch =
      searchQuery.trim() === '' ||
      test.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      test.targetExam.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesExam =
      selectedExamFilter === 'all' ||
      test.targetExam.toLowerCase() === selectedExamFilter.toLowerCase();

    return matchesSearch && matchesExam;
  });

  // Active in-progress tests
  const activeInProgCount = Object.keys(activeAttemptMap).length;

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* View Mode: Quiz Player */}
      {viewMode === 'player' && activeTest && (
        <QuizPlayer
          quiz={activeTest}
          isRetake={isRetakeMode}
          onExit={() => {
            setViewMode('hub');
            setActiveTest(null);
            loadData();
          }}
          onComplete={(result) => {
            setActiveResult(result);
            setViewMode('results');
            loadData();
          }}
          onNavigateToPage={handleNavigateToPdfPage}
        />
      )}

      {/* View Mode: Quiz Results */}
      {viewMode === 'results' && activeTest && activeResult && (
        <QuizResults
          quiz={activeTest}
          attempt={activeResult.attempt}
          questions={activeResult.questions}
          onRetake={() => startMockTest(activeTest, true)}
          onGenerateAnother={() => {
            setViewMode('hub');
            setActiveTest(null);
            setShowGeneratorModal(true);
          }}
          onBackToList={() => {
            setViewMode('hub');
            setActiveTest(null);
            setActiveResult(null);
            loadData();
          }}
          onNavigateToPage={handleNavigateToPdfPage}
        />
      )}

      {/* View Mode: Main Mock Tests Hub */}
      {viewMode === 'hub' && (
        <>
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-[#2A2B4A] via-[#1E1F35] to-[#151628] rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-xl border border-slate-700/50">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-purple-200">
                  <Timer className="w-3.5 h-3.5 text-brand-300" />
                  <span>Competitive Exam Simulator</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  AI Mock Tests Workspace
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Practice with time-bounded mock examinations featuring negative marking, cutoff scoring, and grounded PDF source citations.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setShowGeneratorModal(true)}
                  className="px-5 py-3 rounded-2xl bg-gradient-to-r from-primaryPurple to-brand-500 hover:from-deepPurple hover:to-brand-600 text-white font-bold text-xs shadow-lg shadow-primaryPurple/30 transition-all flex items-center space-x-2 hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Generate New Mock Test</span>
                </button>
              </div>
            </div>

            {/* Background subtle glowing rings */}
            <div className="absolute -right-12 -top-12 w-64 h-64 bg-primaryPurple/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute right-40 -bottom-16 w-56 h-56 bg-brand-400/10 rounded-full blur-2xl pointer-events-none" />
          </div>

          {/* Active in-progress test banner if any */}
          {activeInProgCount > 0 && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-sm">
                  <Timer className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-amber-900">
                    Active Mock Test Session Detected!
                  </h4>
                  <p className="text-[11px] text-amber-700">
                    You have an ongoing exam session. Your remaining time continues ticking down from the authoritative deadline.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Search & Exam Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search mock tests by title or exam..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs text-darkText font-medium bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primaryPurple/20 focus:border-primaryPurple transition-all"
              />
            </div>

            {/* Exam Category Filters */}
            <div className="flex items-center space-x-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {[
                { id: 'all', label: 'All Exams' },
                { id: 'ssc', label: 'SSC' },
                { id: 'banking', label: 'Banking' },
                { id: 'rrb', label: 'RRB' },
                { id: 'state_psc', label: 'State PSC' },
                { id: 'general', label: 'General' },
              ].map((filter) => (
                <button
                  key={filter.id}
                  onClick={() => setSelectedExamFilter(filter.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    selectedExamFilter === filter.id
                      ? 'bg-primaryPurple text-white shadow-xs'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/70'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="py-20 text-center space-y-4">
              <div className="w-12 h-12 rounded-full border-4 border-lavender border-t-primaryPurple animate-spin mx-auto" />
              <p className="text-xs text-slate-500 font-medium">Loading your mock tests...</p>
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
              <button
                onClick={loadData}
                className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors"
              >
                Retry
              </button>
            </div>
          )}

          {/* Empty State */}
          {!loading && !error && filteredTests.length === 0 && (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-5 max-w-lg mx-auto shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mx-auto shadow-inner">
                <Timer className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold text-darkText">No Mock Tests Available</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {searchQuery || selectedExamFilter !== 'all'
                    ? 'No mock tests match your current search or category filter.'
                    : 'You haven’t generated any mock tests yet. Select a study document to build your first full-length timed mock test.'}
                </p>
              </div>
              <button
                onClick={() => setShowGeneratorModal(true)}
                className="px-5 py-2.5 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm shadow-primaryPurple/20 transition-all inline-flex items-center space-x-2"
              >
                <Plus className="w-4 h-4" />
                <span>Generate First Mock Test</span>
              </button>
            </div>
          )}

          {/* Mock Tests Cards Grid */}
          {!loading && !error && filteredTests.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredTests.map((test) => {
                const docName =
                  typeof test.documentId === 'object' && test.documentId !== null
                    ? test.documentId.originalFileName
                    : 'Study Document';

                const hasActiveSession = !!activeAttemptMap[test._id];

                return (
                  <div
                    key={test._id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 group relative overflow-hidden"
                  >
                    {/* Top Tag & Delete */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="uppercase text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-purple-50 text-primaryPurple border border-purple-200">
                          {test.targetExam}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          {test.durationMinutes || 30}m Limit
                        </span>
                        {hasActiveSession && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 animate-pulse">
                            In Progress
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => setTestToDelete(test)}
                        className="text-slate-300 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 transition-colors"
                        title="Delete mock test"
                        aria-label="Delete mock test"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Title & Document Source */}
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-darkText line-clamp-2 group-hover:text-primaryPurple transition-colors">
                        {test.title}
                      </h3>
                      <p className="text-[11px] text-slate-400 truncate flex items-center space-x-1">
                        <BookOpen className="w-3 h-3 shrink-0" />
                        <span>{docName}</span>
                      </p>
                    </div>

                    {/* Marking Scheme & Cutoff Details */}
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs space-y-1.5 font-medium">
                      <div className="flex justify-between items-center text-slate-600">
                        <span>Marking Scheme:</span>
                        <span className="font-mono font-bold text-slate-800">
                          +{test.marksPerCorrect ?? 1} / -{test.negativeMarksPerIncorrect ?? 0}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-slate-600">
                        <span>Questions & Marks:</span>
                        <span className="font-semibold text-slate-800">
                          {test.numQuestions} Qs • {(test.numQuestions * (test.marksPerCorrect || 1)).toFixed(1)} pts
                        </span>
                      </div>
                      {typeof test.cutoffScore === 'number' && test.cutoffScore > 0 && (
                        <div className="flex justify-between items-center text-slate-600">
                          <span>Target Cutoff:</span>
                          <span className="font-semibold text-emerald-700">
                            {test.cutoffScore.toFixed(1)} pts
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Attempt History / Status */}
                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                      <span>
                        {test.totalAttemptsCount > 0
                          ? `${test.totalAttemptsCount} attempt${test.totalAttemptsCount > 1 ? 's' : ''}`
                          : 'Not attempted yet'}
                      </span>
                      {test.highestScore > 0 && (
                        <span className="font-bold text-emerald-700">
                          Best: {test.highestScore.toFixed(1)}%
                        </span>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-2 flex items-center space-x-2">
                      <button
                        onClick={() => startMockTest(test)}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 ${
                          hasActiveSession
                            ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                            : 'bg-primaryPurple hover:bg-deepPurple text-white shadow-xs'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{hasActiveSession ? 'Resume Test' : 'Start Test'}</span>
                      </button>

                      {test.totalAttemptsCount > 0 && (
                        <button
                          onClick={() => reviewLastAttempt(test)}
                          className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
                          title="Review recent attempt scorecard"
                        >
                          Scorecard
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Generator Modal */}
      <MockTestGeneratorModal
        isOpen={showGeneratorModal}
        onClose={() => setShowGeneratorModal(false)}
        onTestGenerated={(newTest) => {
          setMockTests((prev) => [newTest, ...prev]);
          startMockTest(newTest);
        }}
      />

      {/* Delete Confirmation Modal */}
      {testToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-center">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-darkText">Delete Mock Test?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to delete <span className="font-semibold text-slate-700">{testToDelete.title}</span>? All attempt scores will be permanently deleted.
              </p>
            </div>
            <div className="flex items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setTestToDelete(null)}
                disabled={isDeleting}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteMockTest}
                disabled={isDeleting}
                className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 shadow-sm"
              >
                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Split-Screen PDF Drawer for Citations */}
      {showPdfDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white w-full max-w-2xl h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center space-x-2">
                <BookOpen className="w-4 h-4 text-primaryPurple" />
                <span className="text-xs font-bold text-darkText truncate max-w-md">
                  {pdfDrawerDoc?.originalFileName || 'PDF Citation Preview'} (Page {targetPdfPage})
                </span>
              </div>
              <button
                onClick={() => setShowPdfDrawer(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 bg-slate-100 p-2">
              {pdfBlobUrl ? (
                <iframe
                  src={`${pdfBlobUrl}#page=${targetPdfPage}`}
                  title="Source Document Preview"
                  className="w-full h-full rounded-xl border border-slate-200 shadow-inner bg-white"
                />
              ) : (
                <div className="flex items-center justify-center h-full text-xs text-slate-500">
                  Loading source PDF page...
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
