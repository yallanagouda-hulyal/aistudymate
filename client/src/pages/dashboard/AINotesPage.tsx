import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Edit3,
  Copy,
  ChevronRight,
  RefreshCw,
  X,
  Flag,
  Save,
  HelpCircle,
  FileUp,
} from 'lucide-react';
import { documentApi } from '../../services/documentApi';
import { aiApi } from '../../services/aiApi';
import { DocumentItem } from '../../types/document';
import { NoteItem, NoteType, AIJob } from '../../types/ai';
import { MarkdownContentRenderer } from '../../components/workspace/MarkdownContentRenderer';

export const AINotesPage: React.FC = () => {

  // Documents and notes state
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loadingInitial, setLoadingInitial] = useState<boolean>(true);

  // Form generation configuration state
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [noteType, setNoteType] = useState<NoteType>('detailed');
  const [allPages, setAllPages] = useState<boolean>(true);
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(1);
  const [customFocus, setCustomFocus] = useState<string>('');

  // Generation Job State
  const [activeJob, setActiveJob] = useState<AIJob | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // Active Viewing Note State
  const [activeNote, setActiveNote] = useState<NoteItem | null>(null);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editContent, setEditContent] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  // Delete & Report Modal State
  const [noteToDelete, setNoteToDelete] = useState<NoteItem | null>(null);
  const [reportingNote, setReportingNote] = useState<NoteItem | null>(null);
  const [reportReason, setReportReason] = useState<string>('');
  const [reportSubmitted, setReportSubmitted] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Load documents and saved notes on mount
  useEffect(() => {
    async function loadInitialData() {
      try {
        setLoadingInitial(true);
        const [docsRes, notesRes] = await Promise.all([
          documentApi.listDocuments(),
          aiApi.listNotes(),
        ]);
        setDocuments(docsRes);
        setNotes(notesRes);

        if (docsRes.length > 0) {
          setSelectedDocId(docsRes[0]._id);
          setEndPage(docsRes[0].pageCount || 1);
        }

        if (notesRes.length > 0) {
          setActiveNote(notesRes[0]);
        }
      } catch (err) {
        console.error('Failed to load initial notes data:', err);
      } finally {
        setLoadingInitial(false);
      }
    }

    loadInitialData();
  }, []);

  // Update endPage when selected document changes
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

      const job = await aiApi.generateNotes({
        documentId: selectedDocId,
        noteType,
        pageRange,
        customFocus: customFocus.trim() || undefined,
      });

      setActiveJob(job);

      // Poll job until done
      const completedJob = await aiApi.pollJobUntilDone(job._id, (progressJob) => {
        setActiveJob(progressJob);
      });

      if (completedJob.status === 'completed' && completedJob.resultId) {
        const freshNote = await aiApi.getNote(completedJob.resultId);
        setNotes((prev) => [freshNote, ...prev.filter((n) => n._id !== freshNote._id)]);
        setActiveNote(freshNote);
        setIsEditing(false);
      } else if (completedJob.status === 'failed') {
        setGenerationError(completedJob.errorMessage || 'AI generation failed.');
      }
    } catch (err: any) {
      console.error('Notes generation error:', err);
      if (err?.name === 'AIJobTimeoutError' || err?.message?.includes('timed out')) {
        try {
          const freshNotes = await aiApi.listNotes(selectedDocId);
          if (freshNotes.length > 0) {
            setNotes(freshNotes);
            setActiveNote(freshNotes[0]);
            setGenerationError(null);
            return;
          }
        } catch {}
      }
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Failed to start notes generation. Please check your connection.';
      setGenerationError(msg);
    } finally {
      setIsGenerating(false);
      setActiveJob(null);
    }
  };

  // Start inline editing
  const startEditing = (note: NoteItem) => {
    setIsEditing(true);
    setEditTitle(note.title);
    setEditContent(note.content || note.contentMarkdown || '');
  };

  // Save inline edit
  const saveEdit = async () => {
    if (!activeNote) return;
    try {
      setIsSavingEdit(true);
      const updated = await aiApi.updateNote(activeNote._id, {
        title: editTitle,
        content: editContent,
      });
      setActiveNote(updated);
      setNotes((prev) => prev.map((n) => (n._id === updated._id ? updated : n)));
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to update note:', err);
      alert('Failed to save changes.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Delete note
  const confirmDelete = async () => {
    if (!noteToDelete) return;
    try {
      await aiApi.deleteNote(noteToDelete._id);
      const remaining = notes.filter((n) => n._id !== noteToDelete._id);
      setNotes(remaining);
      if (activeNote?._id === noteToDelete._id) {
        setActiveNote(remaining.length > 0 ? remaining[0] : null);
      }
    } catch (err) {
      console.error('Delete note error:', err);
      alert('Failed to delete note.');
    } finally {
      setNoteToDelete(null);
    }
  };

  // Copy markdown to clipboard
  const copyToClipboard = () => {
    if (!activeNote) return;
    const textToCopy = `# ${activeNote.title}\n\n${activeNote.content || activeNote.contentMarkdown || ''}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Submit report
  const submitReport = () => {
    setReportSubmitted(true);
    setTimeout(() => {
      setReportSubmitted(false);
      setReportingNote(null);
      setReportReason('');
    }, 1800);
  };

  const noteTypeLabels: Record<NoteType, { label: string; desc: string }> = {
    detailed: {
      label: 'Detailed Notes',
      desc: 'In-depth breakdown with sections, comprehensive concepts & context',
    },
    short: {
      label: 'Short Notes',
      desc: 'High-impact bullet points for quick daily retention',
    },
    chapter_wise: {
      label: 'Chapter-Wise Notes',
      desc: 'Sequentially organized according to document structure',
    },
    key_points: {
      label: 'Important Key Points',
      desc: 'High-yield exam pointers & frequently tested concepts',
    },
    definitions: {
      label: 'Definitions & Formulas',
      desc: 'Glossary of essential terms, statutory rules & formulas',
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
            AI Notes Maker
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Generate syllabus-aligned, structured revision notes strictly grounded in your uploaded PDF materials.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <Link
            to="/dashboard/summaries"
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-surface-border hover:bg-slate-50 transition-all shadow-xs"
          >
            Switch to AI Summarizer →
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
              Before generating AI Notes, please upload your textbook or syllabus PDF into My Library.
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
              <h2 className="text-sm font-bold text-slate-900">Configure AI Notes</h2>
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

              {/* Note Format Selector */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Note Format Type
                </label>
                <div className="space-y-2">
                  {(Object.keys(noteTypeLabels) as NoteType[]).map((type) => (
                    <label
                      key={type}
                      className={`flex items-start space-x-3 p-3 rounded-xl border cursor-pointer transition-all ${
                        noteType === type
                          ? 'border-primaryPurple bg-purple-50/70'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="noteType"
                        value={type}
                        checked={noteType === type}
                        onChange={() => setNoteType(type)}
                        disabled={isGenerating}
                        className="mt-0.5 text-primaryPurple focus:ring-primaryPurple"
                      />
                      <div className="text-xs">
                        <span className="font-bold text-slate-900 block">
                          {noteTypeLabels[type].label}
                        </span>
                        <span className="text-[11px] text-slate-500 leading-tight block mt-0.5">
                          {noteTypeLabels[type].desc}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Page Range Selection */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Source Page Scope</span>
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
                        From Page:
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
                        To Page:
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

              {/* Optional Custom Focus */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Optional Topic Focus / Keywords
                </label>
                <input
                  type="text"
                  placeholder="e.g. Fundamental Rights, Articles 14-19"
                  value={customFocus}
                  onChange={(e) => setCustomFocus(e.target.value)}
                  disabled={isGenerating}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-white border border-surface-border focus:outline-none focus:border-primaryPurple"
                />
              </div>

              {/* Generation Error Alert */}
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
                    <span>Generating Notes with Citations...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Structured Notes</span>
                  </>
                )}
              </button>
            </form>

            {/* Saved Notes Quick Drawer */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700">Your Generated Notes</span>
                <span className="font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                  {notes.length}
                </span>
              </div>

              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {notes.map((note) => (
                  <button
                    key={note._id}
                    onClick={() => {
                      setActiveNote(note);
                      setIsEditing(false);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer flex items-center justify-between group ${
                      activeNote?._id === note._id
                        ? 'border-primaryPurple bg-lavender/50 text-deepPurple font-bold'
                        : 'border-slate-100 bg-slate-50/50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <div className="truncate mr-2">
                      <span className="truncate block font-semibold">{note.title}</span>
                      <span className="text-[10px] text-slate-400 block capitalize">
                        {note.noteType.replace('_', ' ')}
                      </span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Active Note Viewer (8 cols) */}
          <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-8 border border-surface-border shadow-xs space-y-6">
            {/* Live Generation Progress Card */}
            {isGenerating && activeJob && (
              <div className="p-6 rounded-2xl bg-lavender/50 border border-brand-200 space-y-3 animate-pulse">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <RefreshCw className="w-5 h-5 text-primaryPurple animate-spin" />
                    <span className="text-sm font-bold text-deepPurple">
                      Processing AI Job ({activeJob.status})...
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
                  Reading extracted text chunks, maintaining strict factual grounding, and formatting page citations...
                </p>
              </div>
            )}

            {/* Note View */}
            {activeNote ? (
              <div className="space-y-6">
                {/* Note Header & Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-surface-border">
                  <div className="space-y-1">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="text-lg font-bold text-deepPurple border border-primaryPurple/40 rounded-lg px-2.5 py-1 w-full"
                      />
                    ) : (
                      <h2 className="text-xl font-extrabold text-slate-900 leading-snug">
                        {activeNote.title}
                      </h2>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
                      <span className="px-2 py-0.5 rounded-full bg-purple-50 text-deepPurple border border-purple-200 capitalize font-bold text-[11px]">
                        {activeNote.noteType.replace('_', ' ')}
                      </span>
                      <span>•</span>
                      <span>
                        Created: {new Date(activeNote.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center space-x-1.5 shrink-0">
                    {isEditing ? (
                      <>
                        <button
                          onClick={saveEdit}
                          disabled={isSavingEdit}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-xs"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSavingEdit ? 'Saving...' : 'Save'}</span>
                        </button>
                        <button
                          onClick={() => setIsEditing(false)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => startEditing(activeNote)}
                          title="Edit Note"
                          className="p-2 rounded-xl text-slate-500 hover:text-deepPurple hover:bg-lavender transition-all"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={copyToClipboard}
                          title="Copy Markdown"
                          className="p-2 rounded-xl text-slate-500 hover:text-deepPurple hover:bg-lavender transition-all"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setReportingNote(activeNote)}
                          title="Report Inaccurate Content"
                          className="p-2 rounded-xl text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-all"
                        >
                          <Flag className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setNoteToDelete(activeNote)}
                          title="Delete Note"
                          className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {copied && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center space-x-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Markdown copied to clipboard!</span>
                  </div>
                )}

                {/* Grounding Citations Banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-lavender/60 border border-brand-200 text-xs">
                  <div className="flex items-center space-x-2">
                    <BookOpen className="w-4 h-4 text-primaryPurple shrink-0" />
                    <span className="font-bold text-deepPurple">Source Page Citations:</span>
                    <div className="flex flex-wrap gap-1">
                      {activeNote.pageReferences && activeNote.pageReferences.length > 0 ? (
                        activeNote.pageReferences.map((pg) => (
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
                    Grounded strictly in uploaded PDF text
                  </span>
                </div>

                {/* Main Content Body */}
                {isEditing ? (
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      Edit Note Markdown:
                    </label>
                    <textarea
                      rows={14}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full p-4 rounded-2xl border border-primaryPurple/40 focus:outline-none focus:ring-2 focus:ring-primaryPurple/10 font-mono text-xs leading-relaxed"
                    />
                  </div>
                ) : (
                  <div className="prose prose-purple max-w-none text-xs sm:text-sm text-slate-700 leading-relaxed">
                    <MarkdownContentRenderer
                      content={activeNote.content || activeNote.contentMarkdown || ''}
                    />
                  </div>
                )}

                {/* Key Points Callout */}
                {activeNote.keyPoints && activeNote.keyPoints.length > 0 && (
                  <div className="p-5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2.5">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-deepPurple flex items-center space-x-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-primaryPurple" />
                      <span>High-Yield Revision Points</span>
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {activeNote.keyPoints.map((pt, idx) => (
                        <li key={idx} className="flex items-start space-x-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-primaryPurple mt-1.5 shrink-0" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Definitions Glossary */}
                {activeNote.definitions && activeNote.definitions.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                      Extracted Definitions & Terminologies
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeNote.definitions.map((def, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                        >
                          <span className="text-xs font-bold text-deepPurple block">
                            {def.term}
                          </span>
                          <p className="text-[11px] text-slate-600 leading-normal">
                            {def.explanation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Safety & Compliance Disclaimer */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start space-x-2.5 text-[11px] text-slate-500">
                  <HelpCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <p>
                    <strong>Study Notice:</strong> AI StudyMate synthesizes study notes based solely on the text extracted from your uploaded documents. This material is designed for revision practice and does not replace official state or national commission syllabus guidelines.
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mx-auto">
                  <FileText className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-slate-900">No Note Selected</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Select a study document on the left and click &ldquo;Generate Structured Notes&rdquo; to create your first AI study note.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. DELETE CONFIRMATION MODAL */}
      {/* ========================================================= */}
      {noteToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-darkText/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div
            className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-surface-border p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-lg font-bold text-slate-900">Delete This Study Note?</h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to delete &ldquo;{noteToDelete.title}&rdquo;? This cannot be undone.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setNoteToDelete(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-sm"
              >
                Delete Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 5. REPORT CONTENT MODAL */}
      {/* ========================================================= */}
      {reportingNote && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-darkText/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div
            className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-surface-border p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Flag className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">Report Inaccurate AI Output</h3>
              </div>
              <button
                onClick={() => setReportingNote(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reportSubmitted ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-2 animate-in fade-in">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                <p className="text-xs font-bold text-emerald-900">
                  Thank you! Your feedback has been recorded for review.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Help us maintain accuracy. What looks incorrect or unsupported in this note?
                </p>
                <textarea
                  rows={3}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="e.g. Concept on Page 2 was summarized with an incorrect year/figure..."
                  className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-primaryPurple"
                />
                <div className="flex justify-end space-x-2">
                  <button
                    onClick={() => setReportingNote(null)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={submitReport}
                    disabled={!reportReason.trim()}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-primaryPurple hover:bg-deepPurple disabled:opacity-50"
                  >
                    Submit Report
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
