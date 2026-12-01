import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Copy,
  ChevronRight,
  RefreshCw,
  HelpCircle,
  FileUp,
  FileText,
} from 'lucide-react';
import { documentApi } from '../../services/documentApi';
import { aiApi } from '../../services/aiApi';
import { DocumentItem } from '../../types/document';
import { SummaryItem, SummaryType, AIJob } from '../../types/ai';
import { MarkdownContentRenderer } from '../../components/workspace/MarkdownContentRenderer';

export const AISummariesPage: React.FC = () => {

  // Documents and summaries state
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [summaries, setSummaries] = useState<SummaryItem[]>([]);
  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);

  // Form configuration state
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [summaryType, setSummaryType] = useState<SummaryType>('short');
  const [allPages, setAllPages] = useState<boolean>(true);
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(1);

  // Generation Job State
  const [activeJob, setActiveJob] = useState<AIJob | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // Active Viewing Summary State
  const [activeSummary, setActiveSummary] = useState<SummaryItem | null>(null);
  const [summaryToDelete, setSummaryToDelete] = useState<SummaryItem | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Load documents and saved summaries on mount
  useEffect(() => {
    async function loadData() {
      try {
        setLoadingInitial(true);
        const [docsRes, sumsRes] = await Promise.all([
          documentApi.listDocuments(),
          aiApi.listSummaries(),
        ]);
        setDocuments(docsRes);
        setSummaries(sumsRes);

        if (docsRes.length > 0) {
          setSelectedDocId(docsRes[0]._id);
          setEndPage(docsRes[0].pageCount || 1);
        }

        if (sumsRes.length > 0) {
          setActiveSummary(sumsRes[0]);
        }
      } catch (err) {
        console.error('Failed to load initial summaries data:', err);
      } finally {
        setLoadingInitial(false);
      }
    }

    loadData();
  }, []);

  const handleDocChange = (docId: string) => {
    setSelectedDocId(docId);
    const doc = documents.find((d) => d._id === docId);
    if (doc) {
      setStartPage(1);
      setEndPage(doc.pageCount || 1);
    }
  };

  const selectedDocument = documents.find((d) => d._id === selectedDocId);

  // Submit Generation Request
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId) return;

    setGenerationError(null);
    setIsGenerating(true);

    try {
      const pageRange = allPages
        ? { allPages: true }
        : { startPage: Number(startPage), endPage: Number(endPage) };

      const job = await aiApi.generateSummary({
        documentId: selectedDocId,
        summaryType,
        pageRange,
      });

      setActiveJob(job);

      // Poll job until done
      const completedJob = await aiApi.pollJobUntilDone(job._id, (progressJob) => {
        setActiveJob(progressJob);
      });

      if (completedJob.status === 'completed' && completedJob.resultId) {
        const freshSummary = await aiApi.getSummary(completedJob.resultId);
        setSummaries((prev) => [freshSummary, ...prev.filter((s) => s._id !== freshSummary._id)]);
        setActiveSummary(freshSummary);
      } else if (completedJob.status === 'failed') {
        setGenerationError(completedJob.errorMessage || 'AI summary generation failed.');
      }
    } catch (err: any) {
      console.error('Summary generation error:', err);
      if (err?.name === 'AIJobTimeoutError' || err?.message?.includes('timed out')) {
        try {
          const freshSummaries = await aiApi.listSummaries(selectedDocId);
          if (freshSummaries.length > 0) {
            setSummaries(freshSummaries);
            setActiveSummary(freshSummaries[0]);
            setGenerationError(null);
            return;
          }
        } catch {}
      }
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Failed to start summary generation. Please check your connection.';
      setGenerationError(msg);
    } finally {
      setIsGenerating(false);
      setActiveJob(null);
    }
  };

  // Delete summary
  const confirmDelete = async () => {
    if (!summaryToDelete) return;
    try {
      await aiApi.deleteSummary(summaryToDelete._id);
      const remaining = summaries.filter((s) => s._id !== summaryToDelete._id);
      setSummaries(remaining);
      if (activeSummary?._id === summaryToDelete._id) {
        setActiveSummary(remaining.length > 0 ? remaining[0] : null);
      }
    } catch (err) {
      console.error('Delete summary error:', err);
      alert('Failed to delete summary.');
    } finally {
      setSummaryToDelete(null);
    }
  };

  // Copy content to clipboard
  const copyToClipboard = () => {
    if (!activeSummary) return;
    const textToCopy = `# ${activeSummary.title}\n\n${activeSummary.content || activeSummary.summaryText || ''}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const summaryTypeLabels: Record<SummaryType, { label: string; desc: string }> = {
    short: {
      label: 'Short Overview',
      desc: 'Concise 1-2 paragraph executive overview for fast reading',
    },
    detailed: {
      label: 'Comprehensive Summary',
      desc: 'In-depth multi-section breakdown covering all major concepts',
    },
    key_takeaways: {
      label: 'Key Takeaways',
      desc: 'High-yield points list focusing on exam-tested principles',
    },
    revision: {
      label: 'Rapid Exam Revision',
      desc: 'Quick bullet-point summary optimized for last-minute review',
    },
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* ========================================================= */}
      {/* 1. HEADER */}
      {/* ========================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-border">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primaryPurple px-2.5 py-0.5 rounded-full bg-lavender border border-brand-200">
              Phase 6: Grounded AI Learning
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-deepPurple tracking-tight mt-1">
            AI Summarizer
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Create rapid, factually grounded summaries of entire textbook chapters or custom page ranges.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <Link
            to="/dashboard/notes"
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-surface-border hover:bg-slate-50 transition-all shadow-xs"
          >
            ← Switch to AI Notes Maker
          </Link>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. NO DOCUMENTS WARNING */}
      {/* ========================================================= */}
      {!loadingInitial && documents.length === 0 && (
        <div className="bg-white rounded-3xl p-8 border border-surface-border text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mx-auto shadow-inner">
            <FileUp className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-bold text-deepPurple">No Study Materials Found</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Upload your textbook or exam notes in My Library before running AI summaries.
            </p>
          </div>
          <Link
            to="/dashboard/library"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-deepPurple hover:bg-primaryPurple transition-all cursor-pointer shadow-sm"
          >
            <BookOpen className="w-4 h-4" />
            <span>Upload PDF in Library</span>
          </Link>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. GENERATION PANEL + VIEWER */}
      {/* ========================================================= */}
      {documents.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN: Generation Form (4 cols) */}
          <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-surface-border shadow-xs space-y-5">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-deepPurple flex items-center justify-center font-bold">
                <Sparkles className="w-4 h-4 text-primaryPurple" />
              </div>
              <h2 className="text-sm font-bold text-slate-900">Configure Summary</h2>
            </div>

            <form onSubmit={handleGenerate} className="space-y-4">
              {/* Document Selector */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Select Study Document
                </label>
                <select
                  value={selectedDocId}
                  onChange={(e) => handleDocChange(e.target.value)}
                  disabled={isGenerating}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-white border border-surface-border focus:outline-none focus:border-primaryPurple font-medium"
                >
                  {documents.map((doc) => (
                    <option key={doc._id} value={doc._id}>
                      {doc.originalFileName} ({doc.pageCount} pages)
                    </option>
                  ))}
                </select>
              </div>

              {/* Summary Format Selector */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Summary Type
                </label>
                <div className="space-y-2">
                  {(Object.keys(summaryTypeLabels) as SummaryType[]).map((type) => (
                    <label
                      key={type}
                      className={`flex items-start space-x-3 p-3 rounded-xl border cursor-pointer transition-all ${
                        summaryType === type
                          ? 'border-primaryPurple bg-purple-50/70'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="summaryType"
                        value={type}
                        checked={summaryType === type}
                        onChange={() => setSummaryType(type)}
                        disabled={isGenerating}
                        className="mt-0.5 text-primaryPurple focus:ring-primaryPurple"
                      />
                      <div className="text-xs">
                        <span className="font-bold text-slate-900 block">
                          {summaryTypeLabels[type].label}
                        </span>
                        <span className="text-[11px] text-slate-500 leading-tight block mt-0.5">
                          {summaryTypeLabels[type].desc}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Page Range Selection */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Source Scope</span>
                  <div className="flex items-center space-x-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setAllPages(true)}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        allPages
                          ? 'bg-deepPurple text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      All Pages
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllPages(false)}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                        !allPages
                          ? 'bg-deepPurple text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Range
                    </button>
                  </div>
                </div>

                {!allPages && selectedDocument && (
                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 block mb-1">
                        Start Page:
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={selectedDocument.pageCount || 1}
                        value={startPage}
                        onChange={(e) => setStartPage(Math.max(1, Number(e.target.value)))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 block mb-1">
                        End Page:
                      </span>
                      <input
                        type="number"
                        min={startPage}
                        max={selectedDocument.pageCount || 1}
                        value={endPage}
                        onChange={(e) => setEndPage(Math.max(startPage, Number(e.target.value)))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Error Alert */}
              {generationError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-semibold leading-relaxed">{generationError}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isGenerating || !selectedDocId}
                className="w-full py-3 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-deepPurple to-primaryPurple hover:opacity-95 shadow-md shadow-primaryPurple/20 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Generating Grounded Summary...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate AI Summary</span>
                  </>
                )}
              </button>
            </form>

            {/* Saved Summaries Drawer */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700">Your Summaries</span>
                <span className="font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                  {summaries.length}
                </span>
              </div>

              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {summaries.map((sum) => (
                  <button
                    key={sum._id}
                    onClick={() => setActiveSummary(sum)}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer flex items-center justify-between group ${
                      activeSummary?._id === sum._id
                        ? 'border-primaryPurple bg-lavender/50 text-deepPurple font-bold'
                        : 'border-slate-100 bg-slate-50/50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <div className="truncate mr-2">
                      <span className="truncate block font-semibold">{sum.title}</span>
                      <span className="text-[10px] text-slate-400 block capitalize">
                        {sum.summaryType.replace('_', ' ')}
                      </span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Active Summary Viewer (8 cols) */}
          <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-8 border border-surface-border shadow-xs space-y-6">
            {/* Live Progress Card */}
            {isGenerating && activeJob && (
              <div className="p-6 rounded-2xl bg-lavender/50 border border-brand-200 space-y-3 animate-pulse">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <RefreshCw className="w-5 h-5 text-primaryPurple animate-spin" />
                    <span className="text-sm font-bold text-deepPurple">
                      Synthesizing Summary ({activeJob.status})...
                    </span>
                  </div>
                  <span className="text-xs font-bold text-primaryPurple">
                    {activeJob.progressPercentage}%
                  </span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-primaryPurple h-2 rounded-full transition-all duration-300"
                    style={{ width: `${activeJob.progressPercentage}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Condensing core facts and preserving source page citations without unsupported conjecture...
                </p>
              </div>
            )}

            {/* Summary View */}
            {activeSummary ? (
              <div className="space-y-6">
                {/* Header & Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-surface-border">
                  <div className="space-y-1">
                    <h2 className="text-xl font-extrabold text-slate-900 leading-snug">
                      {activeSummary.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
                      <span className="px-2 py-0.5 rounded-full bg-purple-50 text-deepPurple border border-purple-200 capitalize font-bold text-[11px]">
                        {activeSummary.summaryType.replace('_', ' ')}
                      </span>
                      <span>•</span>
                      <span>
                        Created: {new Date(activeSummary.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1.5 shrink-0">
                    <button
                      onClick={copyToClipboard}
                      title="Copy Summary"
                      className="p-2 rounded-xl text-slate-500 hover:text-deepPurple hover:bg-lavender transition-all cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setSummaryToDelete(activeSummary)}
                      title="Delete Summary"
                      className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {copied && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center space-x-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Summary copied to clipboard!</span>
                  </div>
                )}

                {/* Source Page Scope */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-lavender/60 border border-brand-200 text-xs">
                  <div className="flex items-center space-x-2">
                    <BookOpen className="w-4 h-4 text-primaryPurple shrink-0" />
                    <span className="font-bold text-deepPurple">Grounded Page Citations:</span>
                    <div className="flex flex-wrap gap-1">
                      {activeSummary.pageReferences && activeSummary.pageReferences.length > 0 ? (
                        activeSummary.pageReferences.map((pg) => (
                          <span
                            key={pg}
                            className="px-2 py-0.5 rounded-md bg-white border border-brand-200 font-extrabold text-primaryPurple text-[11px]"
                          >
                            Page {pg}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500">Document Source</span>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 italic">
                    Grounded without hallucination
                  </span>
                </div>

                {/* Content */}
                <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <MarkdownContentRenderer
                    content={activeSummary.content || activeSummary.summaryText || ''}
                  />
                </div>

                {/* Key Takeaways */}
                {activeSummary.keyTakeaways && activeSummary.keyTakeaways.length > 0 && (
                  <div className="p-5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2.5">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-deepPurple flex items-center space-x-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-primaryPurple" />
                      <span>Key Takeaways</span>
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {activeSummary.keyTakeaways.map((point, idx) => (
                        <li key={idx} className="flex items-start space-x-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-primaryPurple mt-1.5 shrink-0" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Safety & Compliance Disclaimer */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start space-x-2.5 text-[11px] text-slate-500">
                  <HelpCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <p>
                    <strong>Study Notice:</strong> AI StudyMate synthesizes summaries based solely on text extracted from your uploaded study document. Use alongside official exam notification guidelines.
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mx-auto">
                  <FileText className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-slate-900">No Summary Selected</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Select a document on the left and click &ldquo;Generate AI Summary&rdquo; to create your first grounded summary.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. DELETE MODAL */}
      {/* ========================================================= */}
      {summaryToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-darkText/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div
            className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-surface-border p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-lg font-bold text-slate-900">Delete This Summary?</h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to delete &ldquo;{summaryToDelete.title}&rdquo;?
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSummaryToDelete(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-sm"
              >
                Delete Summary
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
