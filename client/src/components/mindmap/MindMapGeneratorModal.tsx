import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Layers,
  BookOpen,
  Compass,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { DocumentItem } from '../../types/document';
import { MindMapType, MindMapItem } from '../../types/ai';
import { aiApi } from '../../services/aiApi';

export interface MindMapGeneratorModalProps {
  documents: DocumentItem[];
  preselectedDocId?: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (mindMap: MindMapItem) => void;
}

export const MindMapGeneratorModal: React.FC<MindMapGeneratorModalProps> = ({
  documents,
  preselectedDocId,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [selectedDocId, setSelectedDocId] = useState<string>(preselectedDocId || '');
  const [mapType, setMapType] = useState<MindMapType>('chapter_wise');
  const [allPages, setAllPages] = useState<boolean>(true);
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(1);
  const [maxDepth, setMaxDepth] = useState<number>(3);
  const [customFocus, setCustomFocus] = useState<string>('');

  // Generation & Polling State (5-minute window for comprehensive multi-page maps)
  const MINDMAP_POLL_TIMEOUT_MS = 300000; // 5 minutes
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync selected document
  useEffect(() => {
    if (preselectedDocId) {
      setSelectedDocId(preselectedDocId);
    } else if (documents.length > 0 && !selectedDocId) {
      setSelectedDocId(documents[0]._id);
    }
  }, [preselectedDocId, documents, selectedDocId]);

  // Update page range bounds when document changes
  const activeDoc = documents.find((d) => d._id === selectedDocId);
  const totalPages = Math.max(1, activeDoc?.pageCount || 1);

  useEffect(() => {
    setEndPage(totalPages);
  }, [totalPages]);

  if (!isOpen) return null;

  // Reusable polling logic with 5-minute timeout and automatic job recovery
  const pollJob = async (jobId: string, timeoutMs: number = MINDMAP_POLL_TIMEOUT_MS) => {
    setActiveJobId(jobId);
    setIsGenerating(true);
    setErrorMessage(null);
    setProgressStatus('Analyzing syllabus themes and hierarchical structures...');

    try {
      const completedJob = await aiApi.pollJobUntilDone(
        jobId,
        (currentJob) => {
          if (currentJob.status === 'processing') {
            setProgressStatus(
              currentJob.progressPercentage && currentJob.progressPercentage > 0
                ? `Gemini is generating structured concept nodes (${currentJob.progressPercentage}%)...`
                : 'Gemini is generating structured concept nodes & citations...'
            );
          }
        },
        1500,
        timeoutMs
      );

      if (completedJob.status === 'completed' && completedJob.resultId) {
        setProgressStatus('Loading generated mind map...');
        const freshMap = await aiApi.getMindMap(completedJob.resultId);
        setActiveJobId(null);
        onSuccess(freshMap);
        onClose();
        return;
      } else if (completedJob.status === 'failed') {
        throw new Error(completedJob.errorMessage || 'Mind Map generation failed. Please try again.');
      }
    } catch (err: any) {
      console.error('Mind Map polling error:', err);

      const isTimeout =
        err?.name === 'AIJobTimeoutError' ||
        err?.message?.includes('timed out') ||
        err?.message?.includes('still processing');

      if (isTimeout) {
        // Auto-recovery attempt: check whether the job completed just as the timer lapsed
        try {
          const latestJob = await aiApi.getJobStatus(jobId);
          if (latestJob.status === 'completed' && latestJob.resultId) {
            const freshMap = await aiApi.getMindMap(latestJob.resultId);
            setActiveJobId(null);
            onSuccess(freshMap);
            onClose();
            return;
          } else if (latestJob.status === 'completed') {
            const list = await aiApi.listMindMaps(selectedDocId);
            if (list.length > 0) {
              setActiveJobId(null);
              onSuccess(list[0]);
              onClose();
              return;
            }
          } else if (latestJob.status === 'failed') {
            setErrorMessage(latestJob.errorMessage || 'Mind Map generation failed.');
            setActiveJobId(null);
            return;
          }
        } catch (recoveryErr) {
          console.warn('Timeout recovery check error:', recoveryErr);
        }

        // Keep active job ID preserved in state so the student can Continue Waiting or Check Status
        setActiveJobId(jobId);
        setErrorMessage(
          'AI generation is taking longer than 5 minutes for this multi-page document, but is still actively processing in the background.'
        );
      } else {
        setErrorMessage(
          err?.response?.data?.error?.message ||
          err?.message ||
          'Unable to generate mind map. Please ensure your PDF contains selectable text.'
        );
        setActiveJobId(null);
      }
    } finally {
      setIsGenerating(false);
      setProgressStatus('');
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId) {
      setErrorMessage('Please select a study document to analyze.');
      return;
    }

    try {
      setIsGenerating(true);
      setErrorMessage(null);
      setActiveJobId(null);
      setProgressStatus('Submitting Mind Map generation job...');

      const pageRangeConfig = allPages
        ? { allPages: true }
        : {
            startPage: Math.max(1, Math.min(startPage, totalPages)),
            endPage: Math.max(startPage, Math.min(endPage, totalPages)),
          };

      const job = await aiApi.generateMindMap({
        documentId: selectedDocId,
        mapType,
        pageRange: pageRangeConfig,
        customFocus: customFocus.trim() ? customFocus.trim() : undefined,
        maxDepth,
      });

      await pollJob(job._id, MINDMAP_POLL_TIMEOUT_MS);
    } catch (err: any) {
      console.error('Mind Map generation submit error:', err);
      setErrorMessage(
        err?.response?.data?.error?.message ||
        err?.message ||
        'Unable to generate mind map. Please ensure your PDF contains selectable text.'
      );
      setIsGenerating(false);
      setProgressStatus('');
    }
  };

  // Continue Waiting action resumes polling for another window
  const handleContinueWaiting = () => {
    if (!activeJobId) return;
    pollJob(activeJobId, MINDMAP_POLL_TIMEOUT_MS);
  };

  // Check Status action queries actual backend job status and recovers completed mind map
  const handleCheckStatus = async () => {
    if (!activeJobId) return;
    try {
      setIsCheckingStatus(true);
      setErrorMessage(null);
      const latestJob = await aiApi.getJobStatus(activeJobId);

      if (latestJob.status === 'completed' && latestJob.resultId) {
        const freshMap = await aiApi.getMindMap(latestJob.resultId);
        setActiveJobId(null);
        onSuccess(freshMap);
        onClose();
      } else if (latestJob.status === 'completed') {
        const list = await aiApi.listMindMaps(selectedDocId);
        if (list.length > 0) {
          setActiveJobId(null);
          onSuccess(list[0]);
          onClose();
        } else {
          setErrorMessage('Job completed, but mind map record was not found. Please refresh your library.');
        }
      } else if (latestJob.status === 'failed') {
        setErrorMessage(latestJob.errorMessage || 'Mind Map generation failed.');
        setActiveJobId(null);
      } else {
        // Still processing or pending
        setErrorMessage(
          `Job is currently ${latestJob.status} (${latestJob.progressPercentage || 0}%). It is still actively processing in the background.`
        );
      }
    } catch (err: any) {
      console.error('Failed to check job status:', err);
      setErrorMessage(err?.message || 'Unable to check job status. Please try again.');
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const mapTypes: Array<{
    id: MindMapType;
    title: string;
    description: string;
    icon: typeof BookOpen;
    tag: string;
  }> = [
    {
      id: 'chapter_wise',
      title: 'Chapter-Wise Mind Map',
      description: 'Follows document flow and syllabus chapter sections sequentially.',
      icon: BookOpen,
      tag: 'Standard',
    },
    {
      id: 'topic_wise',
      title: 'Topic-Wise Concept Tree',
      description: 'Breaks down core concepts and their supporting definitions.',
      icon: Layers,
      tag: 'Conceptual',
    },
    {
      id: 'comprehensive',
      title: 'Comprehensive Knowledge Graph',
      description: 'Synthesizes entire document scope with deep cross-chapter connections.',
      icon: Compass,
      tag: 'Exhaustive',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isGenerating) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="generator-modal-title"
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-purple-100 text-purple-700 rounded-lg">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 id="generator-modal-title" className="text-sm font-semibold text-slate-900">
                Generate AI Mind Map
              </h2>
              <p className="text-xs text-slate-500">
                Transform textbook chapters into interactive visual hierarchies
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleGenerate} className="p-6 space-y-4">
          {/* Document Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Source Study Document <span className="text-rose-500">*</span>
            </label>
            {documents.length === 0 ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                No documents found. Please upload a PDF in your Study Library first.
              </div>
            ) : (
              <select
                value={selectedDocId}
                disabled={isGenerating}
                onChange={(e) => setSelectedDocId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-600 focus:border-transparent transition-all"
              >
                {documents.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.originalFileName} ({doc.pageCount || 1} pages)
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Map Type Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mind Map Structure <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {mapTypes.map((type) => {
                const Icon = type.icon;
                const isSelected = mapType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setMapType(type.id)}
                    className={`flex flex-col p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-purple-600 bg-purple-50/40 ring-1 ring-purple-600 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div
                        className={`p-1.5 rounded-lg ${
                          isSelected ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                        {type.tag}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-900 leading-tight">
                      {type.title}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1 leading-snug">
                      {type.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Page Range & Depth */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* Page Range */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Page Range
              </label>
              <div className="flex items-center gap-2 mb-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="pageRangeOption"
                    checked={allPages}
                    disabled={isGenerating}
                    onChange={() => setAllPages(true)}
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <span>All Pages (1–{totalPages})</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer ml-2">
                  <input
                    type="radio"
                    name="pageRangeOption"
                    checked={!allPages}
                    disabled={isGenerating}
                    onChange={() => setAllPages(false)}
                    className="text-purple-600 focus:ring-purple-500"
                  />
                  <span>Custom Range</span>
                </label>
              </div>

              {!allPages && (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={startPage}
                    disabled={isGenerating}
                    onChange={(e) => setStartPage(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-20 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
                    placeholder="Start"
                  />
                  <span className="text-xs text-slate-400">to</span>
                  <input
                    type="number"
                    min={startPage}
                    max={totalPages}
                    value={endPage}
                    disabled={isGenerating}
                    onChange={(e) => setEndPage(Math.min(totalPages, parseInt(e.target.value) || startPage))}
                    className="w-20 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800"
                    placeholder="End"
                  />
                </div>
              )}
            </div>

            {/* Tree Depth */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Hierarchy Depth
              </label>
              <select
                value={maxDepth}
                disabled={isGenerating}
                onChange={(e) => setMaxDepth(parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
              >
                <option value={2}>2 Tiers (Root & Chapters)</option>
                <option value={3}>3 Tiers (Root, Topics & Subtopics — Recommended)</option>
                <option value={4}>4 Tiers (Deep Granular Breakdown)</option>
              </select>
            </div>
          </div>

          {/* Custom Focus Hint */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Custom Exam Focus / Topic Guidance <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <input
              type="text"
              value={customFocus}
              disabled={isGenerating}
              onChange={(e) => setCustomFocus(e.target.value)}
              placeholder="e.g. Focus on Constitutional Articles 14 to 32 and landmark Supreme Court verdicts"
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-purple-600"
            />
          </div>

          {/* Live Progress */}
          {isGenerating && (
            <div className="flex items-center gap-3 p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs text-purple-800 animate-pulse">
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-purple-600" />
              <span>{progressStatus || 'Processing AI Mind Map job...'}</span>
            </div>
          )}

          {/* Active Job Waiting Window Expired: Continue Waiting & Check Status Actions */}
          {activeJobId && !isGenerating && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 leading-relaxed flex-1">
                  <p className="font-semibold">Generation Still Processing in Background</p>
                  <p className="text-amber-700 text-[11px] mt-0.5">
                    Multi-page documents with deep concept hierarchies can take several minutes. Your job is active and running in the background.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={isCheckingStatus || isGenerating}
                  onClick={handleContinueWaiting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Continue Waiting</span>
                </button>
                <button
                  type="button"
                  disabled={isCheckingStatus || isGenerating}
                  onClick={handleCheckStatus}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-900 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isCheckingStatus ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Checking...</span>
                    </>
                  ) : (
                    <span>Check Status</span>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Error Message when no active job */}
          {errorMessage && !activeJobId && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={isGenerating}
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isGenerating || documents.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating Mind Map...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Mind Map</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
