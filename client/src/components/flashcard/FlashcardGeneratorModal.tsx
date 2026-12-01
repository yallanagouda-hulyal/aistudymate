import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Layers,
  BookOpen,
  Sliders,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { DocumentItem } from '../../types/document';
import { aiApi } from '../../services/aiApi';

export interface FlashcardGeneratorModalProps {
  documents: DocumentItem[];
  preselectedDocId?: string;
  preselectedDeckName?: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (deckName: string) => void;
}

export const FlashcardGeneratorModal: React.FC<FlashcardGeneratorModalProps> = ({
  documents,
  preselectedDocId,
  preselectedDeckName,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [selectedDocId, setSelectedDocId] = useState<string>(preselectedDocId || '');
  const [deckName, setDeckName] = useState<string>(preselectedDeckName || '');
  const [chapter, setChapter] = useState<string>('');
  const [topic, setTopic] = useState<string>('');
  const [cardCount, setCardCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<'mixed' | 'easy' | 'medium' | 'hard'>('mixed');
  const [allPages, setAllPages] = useState<boolean>(true);
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(1);
  const [customFocus, setCustomFocus] = useState<string>('');

  // Generation & Polling State
  const FLASHCARD_POLL_TIMEOUT_MS = 300000; // 5 minutes
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync selected document and default deck name
  useEffect(() => {
    if (preselectedDocId) {
      setSelectedDocId(preselectedDocId);
    } else if (documents.length > 0 && !selectedDocId) {
      setSelectedDocId(documents[0]._id);
    }
  }, [preselectedDocId, documents, selectedDocId]);

  const activeDoc = documents.find((d) => d._id === selectedDocId);
  const totalPages = Math.max(1, activeDoc?.pageCount || 1);

  useEffect(() => {
    setEndPage(totalPages);
  }, [totalPages]);

  useEffect(() => {
    if (!preselectedDeckName && activeDoc) {
      const baseName = activeDoc.originalFileName.replace(/\.pdf$/i, '');
      setDeckName(`${baseName} - Flashcards`);
    } else if (preselectedDeckName) {
      setDeckName(preselectedDeckName);
    }
  }, [activeDoc, preselectedDeckName]);

  if (!isOpen) return null;

  // Polling logic
  const pollJob = async (jobId: string, targetDeck: string, timeoutMs: number = FLASHCARD_POLL_TIMEOUT_MS) => {
    setActiveJobId(jobId);
    setIsGenerating(true);
    setErrorMessage(null);
    setProgressStatus('Analyzing document pages & extracting core concepts...');

    try {
      const completedJob = await aiApi.pollJobUntilDone(
        jobId,
        (currentJob) => {
          if (currentJob.status === 'processing') {
            setProgressStatus(
              currentJob.progressPercentage && currentJob.progressPercentage > 0
                ? `Gemini is generating flashcard question-answer pairs (${currentJob.progressPercentage}%)...`
                : 'Gemini is generating active recall questions and explanations...'
            );
          }
        },
        1500,
        timeoutMs
      );

      if (completedJob.status === 'completed') {
        setProgressStatus('Finalizing spaced repetition deck...');
        setActiveJobId(null);
        setIsGenerating(false);
        onSuccess(targetDeck);
        onClose();
        return;
      } else if (completedJob.status === 'failed') {
        throw new Error(completedJob.errorMessage || 'Flashcard generation failed. Please try again.');
      }
    } catch (err: any) {
      console.error('Flashcard polling error:', err);
      setIsGenerating(false);

      if (err.name === 'AIJobTimeoutError') {
        setErrorMessage(
          'AI generation is taking longer than expected. The job is still processing in the background.'
        );
      } else {
        setErrorMessage(
          err.response?.data?.error?.message ||
            err.message ||
            'Failed to generate flashcards. Please try again.'
        );
      }
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId) {
      setErrorMessage('Please select a source document.');
      return;
    }

    const finalDeckName = deckName.trim() || `${activeDoc?.originalFileName.replace(/\.pdf$/i, '') || 'Document'} - Flashcards`;

    setIsGenerating(true);
    setErrorMessage(null);
    setProgressStatus('Submitting AI flashcard generation job...');

    try {
      const job = await aiApi.generateFlashcards({
        documentId: selectedDocId,
        deckName: finalDeckName,
        cardCount,
        difficulty,
        chapter: chapter.trim() || undefined,
        topic: topic.trim() || undefined,
        pageRange: {
          allPages,
          startPage: allPages ? 1 : Math.max(1, startPage),
          endPage: allPages ? totalPages : Math.min(totalPages, Math.max(startPage, endPage)),
        },
        customFocus: customFocus.trim() || undefined,
      });

      await pollJob(job._id, finalDeckName);
    } catch (err: any) {
      console.error('Failed to submit flashcard generation job:', err);
      setIsGenerating(false);
      setErrorMessage(
        err.response?.data?.error?.message ||
          err.message ||
          'Failed to start flashcard generation.'
      );
    }
  };

  const handleCheckStatus = async () => {
    if (!activeJobId) return;
    setIsCheckingStatus(true);
    setErrorMessage(null);

    try {
      const freshJob = await aiApi.getJobStatus(activeJobId);
      if (freshJob.status === 'completed') {
        setActiveJobId(null);
        setIsGenerating(false);
        setIsCheckingStatus(false);
        onSuccess(deckName.trim());
        onClose();
        return;
      } else if (freshJob.status === 'failed') {
        setActiveJobId(null);
        setIsGenerating(false);
        setIsCheckingStatus(false);
        setErrorMessage(freshJob.errorMessage || 'AI generation failed.');
      } else {
        setIsCheckingStatus(false);
        setErrorMessage(
          `Job status: ${freshJob.status.toUpperCase()} (${freshJob.progressPercentage || 0}% complete). You can keep waiting.`
        );
      }
    } catch (checkErr: any) {
      console.error('Status check error:', checkErr);
      setIsCheckingStatus(false);
      setErrorMessage('Unable to check job status. Please try again.');
    }
  };

  const handleContinueWaiting = () => {
    if (!activeJobId) return;
    pollJob(activeJobId, deckName.trim(), 120000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flashcard-generator-title"
    >
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-brand-50/50 via-white to-purple-50/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-100/70 text-brand-700">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 id="flashcard-generator-title" className="text-base font-bold text-slate-900">
                Generate AI Flashcards
              </h3>
              <p className="text-xs text-slate-500">
                Create spaced repetition cards with active recall questions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs text-rose-800 flex-1 space-y-2">
                <p>{errorMessage}</p>
                {activeJobId && !isGenerating && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleContinueWaiting}
                      className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-md shadow-xs transition-colors"
                    >
                      Continue Waiting
                    </button>
                    <button
                      type="button"
                      onClick={handleCheckStatus}
                      disabled={isCheckingStatus}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-rose-100 text-rose-700 font-medium rounded-md border border-rose-300 transition-colors"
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
            </div>
          )}

          {/* Active Generation Progress Indicator */}
          {isGenerating ? (
            <div className="py-10 px-4 text-center space-y-4">
              <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-4 border-brand-100 border-t-brand-600 animate-spin" />
                <Sparkles className="w-6 h-6 text-brand-600 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-900">
                  Synthesizing Spaced Repetition Cards...
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {progressStatus}
                </p>
              </div>
            </div>
          ) : (
            <form id="flashcard-gen-form" onSubmit={handleGenerate} className="space-y-4">
              {/* Document Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Source Document <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500 bg-white"
                >
                  {documents.map((doc) => (
                    <option key={doc._id} value={doc._id}>
                      {doc.originalFileName} ({doc.pageCount} pages)
                    </option>
                  ))}
                </select>
              </div>

              {/* Deck Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Deck Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={deckName}
                  onChange={(e) => setDeckName(e.target.value)}
                  placeholder="e.g. Modern History - Freedom Struggle"
                  required
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              {/* Chapter & Topic (Optional) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Chapter (Optional)
                  </label>
                  <input
                    type="text"
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                    placeholder="e.g. Chapter 4"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Topic (Optional)
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Non-Cooperation Movement"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              {/* Card Count & Difficulty */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Number of Cards
                  </label>
                  <select
                    value={cardCount}
                    onChange={(e) => setCardCount(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500 bg-white"
                  >
                    <option value={5}>5 Cards (Quick Review)</option>
                    <option value={10}>10 Cards (Recommended)</option>
                    <option value={15}>15 Cards (Standard)</option>
                    <option value={20}>20 Cards (Deep Study)</option>
                    <option value={25}>25 Cards (Comprehensive)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Difficulty Level
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500 bg-white"
                  >
                    <option value="mixed">Mixed (Balanced)</option>
                    <option value="easy">Easy (Foundational)</option>
                    <option value="medium">Medium (Analytical)</option>
                    <option value="hard">Hard (Advanced / Exam-level)</option>
                  </select>
                </div>
              </div>

              {/* Page Range Selection */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-brand-600" />
                    <span>Page Selection</span>
                  </span>
                  <div className="flex items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="flashcardPageScope"
                        checked={allPages}
                        onChange={() => setAllPages(true)}
                        className="text-brand-600 focus:ring-brand-500"
                      />
                      <span>All Pages (1–{totalPages})</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="flashcardPageScope"
                        checked={!allPages}
                        onChange={() => setAllPages(false)}
                        className="text-brand-600 focus:ring-brand-500"
                      />
                      <span>Custom Range</span>
                    </label>
                  </div>
                </div>

                {!allPages && (
                  <div className="flex items-center gap-2 pt-1">
                    <div className="flex-1">
                      <label className="block text-[11px] text-slate-500 mb-1">From Page</label>
                      <input
                        type="number"
                        min={1}
                        max={totalPages}
                        value={startPage}
                        onChange={(e) => setStartPage(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                    <span className="text-slate-400 self-end pb-2">to</span>
                    <div className="flex-1">
                      <label className="block text-[11px] text-slate-500 mb-1">To Page</label>
                      <input
                        type="number"
                        min={startPage}
                        max={totalPages}
                        value={endPage}
                        onChange={(e) =>
                          setEndPage(Math.min(totalPages, parseInt(e.target.value, 10) || totalPages))
                        }
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Custom Focus Prompt */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-slate-400" />
                    <span>Custom Instructions (Optional)</span>
                  </span>
                </label>
                <textarea
                  rows={2}
                  value={customFocus}
                  onChange={(e) => setCustomFocus(e.target.value)}
                  placeholder="e.g. Focus on key dates, landmark Supreme Court cases, or formulas..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </form>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          {!isGenerating && (
            <button
              type="submit"
              form="flashcard-gen-form"
              disabled={isGenerating || !selectedDocId}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Flashcards</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
