import React, { useState, useEffect, useRef } from 'react';
import {
  Timer,
  X,
  AlertCircle,
  RefreshCw,
  Loader2,
  Sparkles,
  Award,
} from 'lucide-react';
import { aiApi, AIJobTimeoutError } from '../../services/aiApi';
import { documentApi } from '../../services/documentApi';
import { DocumentItem } from '../../types/document';
import { AIJob, QuizItem, QuizQuestionCount } from '../../types/ai';

interface MockTestGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedDocumentId?: string;
  onTestGenerated: (quiz: QuizItem) => void;
}

export const MOCK_TEST_POLL_TIMEOUT_MS = 300000;
export const MOCK_TEST_POLL_INTERVAL_MS = 1800;

export type MarkingPresetKey = 'ssc' | 'banking' | 'none' | 'custom';

export const EXAM_CATEGORIES = [
  { id: 'ssc', label: 'SSC Exams (CGL, CHSL, MTS)' },
  { id: 'banking', label: 'Banking Exams (IBPS, SBI PO/Clerk)' },
  { id: 'rrb', label: 'Railway Exams (RRB NTPC, Group D)' },
  { id: 'state_psc', label: 'State PSC / Civil Services' },
  { id: 'general', label: 'General Competitive Examination' },
];

export const MockTestGeneratorModal: React.FC<MockTestGeneratorModalProps> = ({
  isOpen,
  onClose,
  preselectedDocumentId,
  onTestGenerated,
}) => {
  // Document selection
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState<boolean>(false);
  const [selectedDocId, setSelectedDocId] = useState<string>(preselectedDocumentId || '');

  // Mock test configuration
  const [title, setTitle] = useState<string>('');
  const [targetExam, setTargetExam] = useState<string>('ssc');
  const [numQuestions, setNumQuestions] = useState<QuizQuestionCount>(20);
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [markingPreset, setMarkingPreset] = useState<MarkingPresetKey>('ssc');
  const [marksPerCorrect, setMarksPerCorrect] = useState<number>(2.0);
  const [negativeMarksPerIncorrect, setNegativeMarksPerIncorrect] = useState<number>(0.5);
  const [cutoffScore, setCutoffScore] = useState<string>('');
  const [customFocus, setCustomFocus] = useState<string>('');
  const [allPages, setAllPages] = useState<boolean>(true);
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(1);

  // Background job & Polling State
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [activeJob, setActiveJob] = useState<AIJob | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const [statusStep, setStatusStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Safety refs for cleanup and race prevention
  const isMountedRef = useRef<boolean>(true);
  const activePollSessionRef = useRef<number>(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activePollSessionRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadDocuments();
      setError(null);
      if (!activeJobId) {
        setIsGenerating(false);
        setActiveJob(null);
      }
    }
  }, [isOpen, preselectedDocumentId]);

  const loadDocuments = async () => {
    try {
      setLoadingDocs(true);
      const docs = await documentApi.listDocuments();
      if (!isMountedRef.current) return;
      setDocuments(docs);

      const targetId = preselectedDocumentId || (docs.length > 0 ? docs[0]._id : '');
      setSelectedDocId(targetId);

      const doc = docs.find((d) => d._id === targetId);
      if (doc) {
        setStartPage(1);
        setEndPage(doc.pageCount || 1);
        if (!title) {
          setTitle(`${doc.originalFileName.replace(/\.pdf$/i, '')} Mock Test`);
        }
      }
    } catch (err) {
      console.error('Failed to load documents for mock test generator:', err);
    } finally {
      if (isMountedRef.current) {
        setLoadingDocs(false);
      }
    }
  };

  const handleDocChange = (docId: string) => {
    setSelectedDocId(docId);
    const doc = documents.find((d) => d._id === docId);
    if (doc) {
      setStartPage(1);
      setEndPage(doc.pageCount || 1);
      setTitle(`${doc.originalFileName.replace(/\.pdf$/i, '')} Mock Test`);
    }
  };

  const handleMarkingPresetChange = (preset: MarkingPresetKey) => {
    setMarkingPreset(preset);
    if (preset === 'ssc') {
      setMarksPerCorrect(2.0);
      setNegativeMarksPerIncorrect(0.5);
    } else if (preset === 'banking') {
      setMarksPerCorrect(1.0);
      setNegativeMarksPerIncorrect(0.25);
    } else if (preset === 'none') {
      setMarksPerCorrect(1.0);
      setNegativeMarksPerIncorrect(0.0);
    }
  };

  const selectedDocument = documents.find((d) => d._id === selectedDocId);

  const pollJob = async (jobId: string, timeoutMs: number = MOCK_TEST_POLL_TIMEOUT_MS) => {
    const sessionId = ++activePollSessionRef.current;
    setActiveJobId(jobId);
    setIsGenerating(true);
    setStatusStep('AI exam engine is curating questions and grounding options...');

    const startTime = Date.now();
    let currentJob: AIJob | null = null;

    try {
      while (Date.now() - startTime < timeoutMs) {
        if (!isMountedRef.current || activePollSessionRef.current !== sessionId) {
          return;
        }

        currentJob = await aiApi.getJobStatus(jobId);
        setActiveJob(currentJob);

        if (currentJob.status === 'completed') {
          setStatusStep('Finalizing mock test paper and answer keys...');
          const quizId = currentJob.resultId;
          if (quizId) {
            const { quiz } = await aiApi.getQuiz(quizId);
            if (isMountedRef.current && activePollSessionRef.current === sessionId) {
              setIsGenerating(false);
              setActiveJob(null);
              setActiveJobId(null);
              onTestGenerated(quiz);
              onClose();
            }
          }
          return;
        }

        if (currentJob.status === 'failed') {
          if (isMountedRef.current && activePollSessionRef.current === sessionId) {
            setIsGenerating(false);
            setActiveJob(null);
            setActiveJobId(null);
            setError(
              currentJob.errorMessage ||
                'Mock test generation failed. Please review your PDF or try again.'
            );
          }
          return;
        }

        // Processing status progress updates
        if (currentJob.progressPercentage && currentJob.progressPercentage > 20) {
          setStatusStep(
            `Formatting competitive question pool (${currentJob.progressPercentage}%)...`
          );
        }

        await new Promise((resolve) => setTimeout(resolve, MOCK_TEST_POLL_INTERVAL_MS));
      }

      // Timeout occurred
      throw new AIJobTimeoutError(
        'Mock test creation is taking longer than expected due to AI exam engine load.',
        currentJob || undefined
      );
    } catch (err: unknown) {
      if (!isMountedRef.current || activePollSessionRef.current !== sessionId) return;

      if (err instanceof AIJobTimeoutError) {
        setIsGenerating(false);
        setError(
          'Mock test generation is still processing in the background. You can keep waiting or check status.'
        );
      } else {
        const errorMsg =
          (err as any)?.response?.data?.error?.message ||
          (err as any)?.message ||
          'Failed to track mock test creation progress.';
        setError(errorMsg);
        setIsGenerating(false);
      }
    }
  };

  const handleManualCheckStatus = async () => {
    if (!activeJobId) return;
    try {
      setIsCheckingStatus(true);
      setError(null);
      const job = await aiApi.getJobStatus(activeJobId);
      setActiveJob(job);

      if (job.status === 'completed') {
        const quizId = job.resultId;
        if (quizId) {
          const { quiz } = await aiApi.getQuiz(quizId);
          setIsGenerating(false);
          setActiveJob(null);
          setActiveJobId(null);
          onTestGenerated(quiz);
          onClose();
        }
      } else if (job.status === 'failed') {
        setIsGenerating(false);
        setActiveJob(null);
        setActiveJobId(null);
        setError(job.errorMessage || 'Mock test creation failed.');
      } else {
        // Resume polling
        pollJob(activeJobId, 60000);
      }
    } catch (err) {
      setError('Could not verify job status. Please try again.');
    } finally {
      if (isMountedRef.current) {
        setIsCheckingStatus(false);
      }
    }
  };

  const handleResumePolling = () => {
    if (activeJobId) {
      setError(null);
      pollJob(activeJobId, 90000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGenerating) return;

    if (!selectedDocId) {
      setError('Please select a source document.');
      return;
    }

    if (!allPages) {
      if (startPage < 1 || endPage < startPage) {
        setError('Please enter a valid page range.');
        return;
      }
      if (selectedDocument?.pageCount && endPage > selectedDocument.pageCount) {
        setError(`End page cannot exceed total pages (${selectedDocument.pageCount}).`);
        return;
      }
    }

    const parsedCutoff = cutoffScore.trim() !== '' ? parseFloat(cutoffScore) : undefined;
    if (parsedCutoff !== undefined && (isNaN(parsedCutoff) || parsedCutoff < 0)) {
      setError('Cutoff score must be a positive number.');
      return;
    }

    if (marksPerCorrect <= 0) {
      setError('Marks per correct question must be greater than 0.');
      return;
    }

    if (negativeMarksPerIncorrect < 0) {
      setError('Negative marks per incorrect question cannot be negative.');
      return;
    }

    try {
      setIsGenerating(true);
      setError(null);
      setStatusStep('Submitting mock test configuration to AI exam worker...');

      const job = await aiApi.generateQuiz({
        documentId: selectedDocId,
        numQuestions,
        difficulty: 'mixed',
        testType: 'mock_test',
        durationMinutes,
        marksPerCorrect,
        negativeMarksPerIncorrect,
        cutoffScore: parsedCutoff,
        targetExam,
        customFocus: customFocus.trim() || undefined,
        pageRange: {
          allPages,
          startPage: allPages ? 1 : startPage,
          endPage: allPages ? selectedDocument?.pageCount || 1 : endPage,
        },
      });

      setActiveJob(job);
      setActiveJobId(job._id);
      pollJob(job._id);
    } catch (err: unknown) {
      console.error('Failed to initiate mock test generation:', err);
      const msg =
        (err as any)?.response?.data?.error?.message ||
        (err as any)?.message ||
        'Failed to start mock test generation.';
      setError(msg);
      setIsGenerating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative my-8">
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={isGenerating}
          className="absolute top-6 right-6 p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-30"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-primaryPurple to-brand-500 text-white flex items-center justify-center shadow-md shadow-primaryPurple/20 shrink-0">
            <Timer className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-darkText">Generate AI Mock Test</h2>
            <p className="text-xs text-slate-500">
              Create a competitive timed examination with negative marking grounded in your document.
            </p>
          </div>
        </div>

        {/* Active Generation Loader State */}
        {isGenerating ? (
          <div className="py-12 px-4 text-center space-y-5 animate-fade-in">
            <div className="relative w-16 h-16 mx-auto">
              <div className="w-16 h-16 rounded-full border-4 border-lavender border-t-primaryPurple animate-spin" />
              <Timer className="w-6 h-6 text-primaryPurple absolute inset-0 m-auto" />
            </div>

            <div className="space-y-1.5 max-w-sm mx-auto">
              <h3 className="text-base font-bold text-darkText">Generating Your Mock Test</h3>
              <p className="text-xs text-slate-500">{statusStep}</p>
            </div>

            {activeJob && (
              <div className="w-full bg-slate-100 rounded-full h-2 max-w-xs mx-auto overflow-hidden">
                <div
                  className="bg-primaryPurple h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(15, activeJob.progressPercentage || 25)}%` }}
                />
              </div>
            )}

            <p className="text-[11px] text-slate-400">
              Exam questions, distractor options, and page citations are being verified for accuracy.
            </p>
          </div>
        ) : (
          /* Generator Configuration Form */
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Source Document Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>Select Source PDF</span>
                {loadingDocs && <span className="text-[11px] text-slate-400">Loading documents...</span>}
              </label>
              {documents.length === 0 && !loadingDocs ? (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                  No documents found in your library. Please upload a study PDF first.
                </div>
              ) : (
                <select
                  value={selectedDocId}
                  onChange={(e) => handleDocChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-darkText font-medium bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primaryPurple/20 focus:border-primaryPurple transition-all"
                  required
                >
                  {documents.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.originalFileName} ({d.pageCount} pages)
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Target Exam & Duration Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Target Exam Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Exam Category</label>
                <select
                  value={targetExam}
                  onChange={(e) => setTargetExam(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-darkText font-medium bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primaryPurple/20 focus:border-primaryPurple"
                >
                  {EXAM_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Exam Duration */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Exam Duration</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[15, 30, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDurationMinutes(mins)}
                      className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                        durationMinutes === mins
                          ? 'bg-primaryPurple text-white border-primaryPurple shadow-xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Question Count Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Number of Questions</label>
              <div className="grid grid-cols-4 gap-2">
                {([15, 20, 25, 30] as QuizQuestionCount[]).map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setNumQuestions(count)}
                    className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                      numQuestions === count
                        ? 'bg-primaryPurple text-white border-primaryPurple shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {count} Questions
                  </button>
                ))}
              </div>
            </div>

            {/* Marking Scheme Presets */}
            <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
                  <Award className="w-3.5 h-3.5 text-primaryPurple" />
                  <span>Marking Scheme</span>
                </label>
                <span className="text-[11px] font-mono font-bold text-primaryPurple">
                  +{marksPerCorrect} / -{negativeMarksPerIncorrect}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleMarkingPresetChange('ssc')}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                    markingPreset === 'ssc'
                      ? 'bg-white border-primaryPurple text-primaryPurple shadow-2xs font-bold'
                      : 'border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  +2 / -0.5 (SSC)
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkingPresetChange('banking')}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                    markingPreset === 'banking'
                      ? 'bg-white border-primaryPurple text-primaryPurple shadow-2xs font-bold'
                      : 'border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  +1 / -0.25 (Bank)
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkingPresetChange('none')}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                    markingPreset === 'none'
                      ? 'bg-white border-primaryPurple text-primaryPurple shadow-2xs font-bold'
                      : 'border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  +1 / 0 (No Neg)
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkingPresetChange('custom')}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                    markingPreset === 'custom'
                      ? 'bg-white border-primaryPurple text-primaryPurple shadow-2xs font-bold'
                      : 'border-slate-200 text-slate-600 hover:bg-white'
                  }`}
                >
                  Custom
                </button>
              </div>

              {/* Custom Marking Inputs */}
              {markingPreset === 'custom' && (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                      Marks Per Correct
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      max="10"
                      value={marksPerCorrect}
                      onChange={(e) => setMarksPerCorrect(parseFloat(e.target.value) || 1)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                      Negative Per Wrong
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="5"
                      value={negativeMarksPerIncorrect}
                      onChange={(e) => setNegativeMarksPerIncorrect(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium"
                      required
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Cutoff & Focus Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Optional Cutoff Score */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Cutoff Score</span>
                  <span className="text-[10px] text-slate-400 font-normal">Optional</span>
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  placeholder="e.g. 24.5"
                  value={cutoffScore}
                  onChange={(e) => setCutoffScore(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-darkText font-medium bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primaryPurple/20"
                />
              </div>

              {/* Custom Chapter or Focus */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Topic / Chapter Focus</span>
                  <span className="text-[10px] text-slate-400 font-normal">Optional</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Fundamental Rights, Economics"
                  value={customFocus}
                  onChange={(e) => setCustomFocus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-darkText font-medium bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primaryPurple/20"
                  maxLength={150}
                />
              </div>
            </div>

            {/* Page Range Option */}
            <div className="space-y-2 pt-1 border-t border-slate-100">
              <div className="flex items-center space-x-3">
                <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="pageScope"
                    checked={allPages}
                    onChange={() => setAllPages(true)}
                    className="text-primaryPurple focus:ring-primaryPurple"
                  />
                  <span>All Document Pages</span>
                </label>
                <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="pageScope"
                    checked={!allPages}
                    onChange={() => setAllPages(false)}
                    className="text-primaryPurple focus:ring-primaryPurple"
                  />
                  <span>Select Page Range</span>
                </label>
              </div>

              {!allPages && (
                <div className="flex items-center space-x-3 pt-1">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-xs text-slate-500 font-medium">Page</span>
                    <input
                      type="number"
                      min={1}
                      max={endPage}
                      value={startPage}
                      onChange={(e) => setStartPage(parseInt(e.target.value) || 1)}
                      className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-center font-bold"
                    />
                  </div>
                  <span className="text-xs text-slate-400">to</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-xs text-slate-500 font-medium">Page</span>
                    <input
                      type="number"
                      min={startPage}
                      max={selectedDocument?.pageCount || 100}
                      value={endPage}
                      onChange={(e) => setEndPage(parseInt(e.target.value) || 1)}
                      className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-center font-bold"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Error Message & Polling Recovery Actions */}
            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-2">
                <div className="flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                  <span>{error}</span>
                </div>
                {activeJobId && (
                  <div className="flex items-center space-x-2 pt-1">
                    <button
                      type="button"
                      onClick={handleResumePolling}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold text-[11px] hover:bg-rose-700"
                    >
                      Continue Waiting
                    </button>
                    <button
                      type="button"
                      onClick={handleManualCheckStatus}
                      disabled={isCheckingStatus}
                      className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-700 font-semibold text-[11px] hover:bg-rose-100 flex items-center space-x-1"
                    >
                      {isCheckingStatus ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3" />
                      )}
                      <span>Check Status</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Submit Action */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isGenerating || documents.length === 0}
                className="w-full py-3 rounded-2xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm shadow-primaryPurple/20 disabled:opacity-50 transition-all flex items-center justify-center space-x-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Generate & Create Mock Test</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
