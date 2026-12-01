import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  X,
  AlertCircle,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { aiApi, AIJobTimeoutError } from '../../services/aiApi';
import { documentApi } from '../../services/documentApi';
import { DocumentItem } from '../../types/document';
import { AIJob, QuizDifficulty, QuizItem, QuizQuestionCount } from '../../types/ai';
import { useAuth } from '../../context/AuthContext';

interface QuizGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedDocumentId?: string;
  onQuizGenerated: (quiz: QuizItem) => void;
}

// 5-minute polling window (300,000 ms) matching the backend 150s Gemini timeout
export const QUIZ_POLL_TIMEOUT_MS = 300000;
export const QUIZ_POLL_INTERVAL_MS = 1800;

export const QuizGeneratorModal: React.FC<QuizGeneratorModalProps> = ({
  isOpen,
  onClose,
  preselectedDocumentId,
  onQuizGenerated,
}) => {
  const { student } = useAuth();

  // Document selection
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState<boolean>(false);
  const [selectedDocId, setSelectedDocId] = useState<string>(preselectedDocumentId || '');

  // Quiz parameters
  const [numQuestions, setNumQuestions] = useState<QuizQuestionCount>(10);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [allPages, setAllPages] = useState<boolean>(true);
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(1);
  const [customFocus, setCustomFocus] = useState<string>('');

  // Generation & Polling State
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
      // Invalidate current poll session on unmount
      activePollSessionRef.current += 1;
    };
  }, []);

  // Load documents when modal opens; preserve activeJobId if modal reopens during processing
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
      }
    } catch (err) {
      console.error('Failed to load documents for quiz modal:', err);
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
    }
  };

  const selectedDocument = documents.find((d) => d._id === selectedDocId);

  // Reusable polling function with session token protection against duplicate loops & stale writes
  const pollJob = async (jobId: string, timeoutMs: number = QUIZ_POLL_TIMEOUT_MS) => {
    const sessionId = ++activePollSessionRef.current;

    setActiveJobId(jobId);
    setIsGenerating(true);
    setError(null);
    setStatusStep('Reading document text & extracting concept chunks...');

    try {
      const completedJob = await aiApi.pollJobUntilDone(
        jobId,
        (updatedJob) => {
          if (!isMountedRef.current || activePollSessionRef.current !== sessionId) return;
          setActiveJob(updatedJob);
          if (updatedJob.progressPercentage < 40) {
            setStatusStep('Analyzing syllabus topics & key definitions...');
          } else if (updatedJob.progressPercentage < 80) {
            setStatusStep('Generating 4-option MCQs with explanations...');
          } else {
            setStatusStep('Validating source page references & scoring keys...');
          }
        },
        QUIZ_POLL_INTERVAL_MS,
        timeoutMs
      );

      if (!isMountedRef.current || activePollSessionRef.current !== sessionId) return;

      if (completedJob.status === 'completed' && completedJob.resultId) {
        setStatusStep('Quiz generated successfully! Loading questions...');
        const { quiz } = await aiApi.getQuiz(completedJob.resultId);
        if (!isMountedRef.current) return;
        setActiveJobId(null);
        setActiveJob(null);
        onQuizGenerated(quiz);
        onClose();
        return;
      } else if (completedJob.status === 'failed') {
        setError(completedJob.errorMessage || 'AI quiz generation failed. Please try again.');
        setActiveJobId(null);
      }
    } catch (err: unknown) {
      if (!isMountedRef.current || activePollSessionRef.current !== sessionId) return;
      console.error('Quiz polling error:', err);

      const isTimeout =
        err instanceof AIJobTimeoutError ||
        (err as any)?.name === 'AIJobTimeoutError' ||
        (err as any)?.message?.includes('timed out') ||
        (err as any)?.message?.includes('still processing');

      if (isTimeout) {
        // Auto-recovery attempt: check if the job actually completed just as timeout fired
        try {
          const latestJob = await aiApi.getJobStatus(jobId);
          if (!isMountedRef.current || activePollSessionRef.current !== sessionId) return;

          if (latestJob.status === 'completed' && latestJob.resultId) {
            const { quiz } = await aiApi.getQuiz(latestJob.resultId);
            if (!isMountedRef.current) return;
            setActiveJobId(null);
            setActiveJob(null);
            onQuizGenerated(quiz);
            onClose();
            return;
          } else if (latestJob.status === 'completed') {
            const list = await aiApi.listQuizzes(selectedDocId);
            if (list.length > 0) {
              const { quiz } = await aiApi.getQuiz(list[0]._id);
              if (!isMountedRef.current) return;
              setActiveJobId(null);
              setActiveJob(null);
              onQuizGenerated(quiz);
              onClose();
              return;
            }
          } else if (latestJob.status === 'failed') {
            setError(latestJob.errorMessage || 'AI quiz generation failed.');
            setActiveJobId(null);
            return;
          } else {
            setActiveJob(latestJob);
          }
        } catch (recoveryErr) {
          console.warn('Timeout recovery check error:', recoveryErr);
        }

        // Preserve activeJobId in state so the user can Continue Waiting or Check Status
        setActiveJobId(jobId);
        setError(
          'Quiz generation is taking longer than 5 minutes for this multi-page document, but is still actively processing in the background.'
        );
      } else {
        const msg =
          (err as any)?.response?.data?.error?.message ||
          (err as any)?.message ||
          'Failed to generate quiz.';
        setError(msg);
        setActiveJobId(null);
      }
    } finally {
      if (isMountedRef.current && activePollSessionRef.current === sessionId) {
        setIsGenerating(false);
      }
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId) {
      setError('Please select a study document to generate the quiz.');
      return;
    }

    if (!allPages) {
      if (startPage < 1) {
        setError('Start page must be at least 1.');
        return;
      }
      if (endPage < startPage) {
        setError('End page cannot be less than start page.');
        return;
      }
      if (selectedDocument && endPage > selectedDocument.pageCount) {
        setError(`End page (${endPage}) exceeds document page count (${selectedDocument.pageCount}).`);
        return;
      }
    }

    try {
      setIsGenerating(true);
      setError(null);
      setActiveJobId(null);
      setStatusStep('Queueing AI Quiz Generation Job...');

      const job = await aiApi.generateQuiz({
        documentId: selectedDocId,
        numQuestions,
        difficulty,
        pageRange: allPages ? { allPages: true } : { startPage, endPage, allPages: false },
        targetExam: (student?.targetExams && student.targetExams[0]) || 'ssc',
        customFocus: customFocus.trim() || undefined,
      });

      if (!isMountedRef.current) return;
      setActiveJob(job);
      await pollJob(job._id, QUIZ_POLL_TIMEOUT_MS);
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      console.error('Quiz generation error:', err);
      const msg =
        (err as any)?.response?.data?.error?.message ||
        (err as any)?.message ||
        'Failed to queue quiz generation job.';
      setError(msg);
      setIsGenerating(false);
      setActiveJobId(null);
    }
  };

  // Continue Waiting action resumes polling with the preserved activeJobId
  const handleContinueWaiting = () => {
    if (!activeJobId || isGenerating || isCheckingStatus) return;
    pollJob(activeJobId, QUIZ_POLL_TIMEOUT_MS);
  };

  // Check Status action queries actual backend job status and recovers completed quiz
  const handleCheckStatus = async () => {
    if (!activeJobId || isCheckingStatus) return;
    try {
      setIsCheckingStatus(true);
      setError(null);
      const latestJob = await aiApi.getJobStatus(activeJobId);
      if (!isMountedRef.current) return;

      setActiveJob(latestJob);

      if (latestJob.status === 'completed' && latestJob.resultId) {
        const { quiz } = await aiApi.getQuiz(latestJob.resultId);
        if (!isMountedRef.current) return;
        setActiveJobId(null);
        setActiveJob(null);
        onQuizGenerated(quiz);
        onClose();
      } else if (latestJob.status === 'completed') {
        const list = await aiApi.listQuizzes(selectedDocId);
        if (!isMountedRef.current) return;
        if (list.length > 0) {
          const { quiz } = await aiApi.getQuiz(list[0]._id);
          if (!isMountedRef.current) return;
          setActiveJobId(null);
          setActiveJob(null);
          onQuizGenerated(quiz);
          onClose();
        } else {
          setError('Job completed, but quiz record was not found. Please refresh your library.');
        }
      } else if (latestJob.status === 'failed') {
        setError(latestJob.errorMessage || 'AI quiz generation failed.');
        setActiveJobId(null);
      } else {
        // Still pending or processing
        setError(
          `Job is currently ${latestJob.status} (${latestJob.progressPercentage || 0}%). It is still actively processing in the background.`
        );
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      console.error('Failed to check quiz job status:', err);
      const msg = (err as any)?.message || 'Unable to check job status. Please try again.';
      setError(msg);
    } finally {
      if (isMountedRef.current) {
        setIsCheckingStatus(false);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-purple-50/70 via-white to-slate-50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-primaryPurple text-white flex items-center justify-center shadow-md">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-darkText">Generate AI Practice Quiz</h3>
              <p className="text-xs text-slate-500">
                Create grounded 4-option MCQs from your uploaded study materials
              </p>
            </div>
          </div>
          {!isGenerating && (
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {error && !activeJobId && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2.5 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Active Job Waiting Window Expired: Continue Waiting & Check Status Actions */}
          {activeJobId && !isGenerating && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 leading-relaxed flex-1">
                  <p className="font-bold text-sm">Quiz Generation Still Processing in Background</p>
                  <p className="text-amber-700 text-xs mt-1">
                    Multi-page documents and comprehensive question sets take up to 5 minutes to ground and sanitize. Your job ({activeJobId.slice(-6)}) is active and continuing in the background.
                  </p>
                  {error && <p className="text-amber-800 text-xs font-medium mt-1">{error}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isCheckingStatus || isGenerating}
                  onClick={handleContinueWaiting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primaryPurple hover:bg-deepPurple text-white text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Continue Waiting</span>
                </button>
                <button
                  type="button"
                  disabled={isCheckingStatus || isGenerating}
                  onClick={handleCheckStatus}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-900 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isCheckingStatus ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Checking Status...</span>
                    </>
                  ) : (
                    <span>Check Status</span>
                  )}
                </button>
              </div>
            </div>
          )}

          {isGenerating ? (
            /* Active Progress Screen */
            <div className="py-8 flex flex-col items-center text-center space-y-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-lavender flex items-center justify-center text-primaryPurple animate-pulse">
                  <Sparkles className="w-8 h-8 animate-spin" style={{ animationDuration: '3s' }} />
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primaryPurple text-white flex items-center justify-center text-[10px] font-bold shadow">
                  {activeJob?.progressPercentage || 10}%
                </div>
              </div>

              <div>
                <h4 className="text-sm font-bold text-darkText">Crafting Your Custom Quiz</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">{statusStep}</p>
              </div>

              {/* Progress bar */}
              <div className="w-full max-w-sm bg-slate-100 h-2.5 rounded-full overflow-hidden border border-slate-200">
                <div
                  className="bg-gradient-to-r from-primaryPurple to-brand-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(activeJob?.progressPercentage || 15, 12)}%` }}
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 max-w-sm w-full text-left space-y-1.5 text-[11px] text-slate-600">
                <div className="flex justify-between">
                  <span>Questions Requested:</span>
                  <span className="font-bold text-darkText">{numQuestions} MCQs</span>
                </div>
                <div className="flex justify-between">
                  <span>Difficulty Tier:</span>
                  <span className="font-bold capitalize text-darkText">{difficulty}</span>
                </div>
                <div className="flex justify-between">
                  <span>Selected PDF:</span>
                  <span className="font-bold text-darkText truncate max-w-[180px]">
                    {selectedDocument?.originalFileName}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* Generation Configuration Form */
            <form onSubmit={handleGenerate} className="space-y-4 text-xs">
              {/* Document Selection */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  1. Select Study PDF Document <span className="text-rose-500">*</span>
                </label>
                {loadingDocs ? (
                  <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center space-x-2 text-slate-400 text-xs">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Loading library documents...</span>
                  </div>
                ) : documents.length === 0 ? (
                  <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs">
                    No uploaded study documents found. Please upload a PDF to your Study Library first.
                  </div>
                ) : (
                  <select
                    value={selectedDocId}
                    onChange={(e) => handleDocChange(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-darkText font-medium focus:outline-none focus:ring-2 focus:ring-primaryPurple/30 focus:border-primaryPurple"
                  >
                    {documents.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.originalFileName} ({d.pageCount} pages, {(d.fileSize / 1024).toFixed(0)} KB)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Number of Questions */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  2. Number of Questions
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {([5, 10, 15, 20] as QuizQuestionCount[]).map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setNumQuestions(count)}
                      className={`py-2 px-3 rounded-xl border text-center font-bold transition-all ${
                        numQuestions === count
                          ? 'border-primaryPurple bg-lavender text-primaryPurple shadow-sm'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {count} MCQs
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty Level */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  3. Difficulty Level
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'easy', label: 'Easy', desc: 'Direct recall' },
                      { id: 'medium', label: 'Medium', desc: 'Standard exam' },
                      { id: 'hard', label: 'Hard', desc: 'Analytical' },
                      { id: 'mixed', label: 'Mixed', desc: 'Balanced mix' },
                    ] as const
                  ).map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setDifficulty(lvl.id)}
                      className={`p-2 rounded-xl border text-center transition-all ${
                        difficulty === lvl.id
                          ? 'border-primaryPurple bg-lavender text-primaryPurple shadow-sm font-bold'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 font-medium'
                      }`}
                    >
                      <div className="text-xs">{lvl.label}</div>
                      <div className="text-[10px] text-slate-400 font-normal">{lvl.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Page Range Scope */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">4. Page Scope</span>
                  <span className="text-[11px] text-slate-400">
                    Total: {selectedDocument?.pageCount || 1} pages
                  </span>
                </div>
                <div className="flex items-center space-x-4">
                  <label className="flex items-center space-x-2 cursor-pointer font-medium text-slate-600">
                    <input
                      type="radio"
                      checked={allPages}
                      onChange={() => setAllPages(true)}
                      className="accent-primaryPurple"
                    />
                    <span>All Pages (1 to {selectedDocument?.pageCount || 1})</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer font-medium text-slate-600">
                    <input
                      type="radio"
                      checked={!allPages}
                      onChange={() => setAllPages(false)}
                      className="accent-primaryPurple"
                    />
                    <span>Custom Page Range</span>
                  </label>
                </div>

                {!allPages && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-[10px] text-slate-500 font-semibold block mb-1">
                        Start Page:
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={selectedDocument?.pageCount || 1}
                        value={startPage}
                        onChange={(e) => setStartPage(parseInt(e.target.value) || 1)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-semibold block mb-1">
                        End Page:
                      </span>
                      <input
                        type="number"
                        min={startPage}
                        max={selectedDocument?.pageCount || 1}
                        value={endPage}
                        onChange={(e) => setEndPage(parseInt(e.target.value) || 1)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Custom Topic Focus */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  5. Optional Focus Topic / Keyword
                </label>
                <input
                  type="text"
                  placeholder="e.g. Fundamental Rights, Revolt of 1857, Newton's Third Law"
                  value={customFocus}
                  onChange={(e) => setCustomFocus(e.target.value)}
                  maxLength={150}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-darkText focus:outline-none focus:ring-2 focus:ring-primaryPurple/30 focus:border-primaryPurple"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Leave blank to generate questions evenly across the selected document pages.
                </span>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end space-x-2.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={documents.length === 0 || isGenerating}
                  className="px-5 py-2.5 rounded-xl bg-primaryPurple text-white font-bold hover:bg-deepPurple shadow-sm disabled:opacity-50 transition-all flex items-center space-x-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Quiz</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
