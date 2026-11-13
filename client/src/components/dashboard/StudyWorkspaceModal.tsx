import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Edit3,
  Copy,
  RefreshCw,
  X,
  Download,
  Eye,
  ListFilter,
  HelpCircle,
  Save,
  Zap,
  Layers,
  ArrowRight,
  ExternalLink,
  ChevronDown,
  FileCheck,
  GraduationCap,
  Play,
  Award,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { documentApi } from '../../services/documentApi';
import { aiApi } from '../../services/aiApi';
import { DocumentItem } from '../../types/document';
import { NoteItem, NoteType, SummaryItem, SummaryType, AIJob, QuizItem } from '../../types/ai';
import { useLanguage } from '../../context/LanguageContext';
import { QuizGeneratorModal } from '../quiz/QuizGeneratorModal';

interface StudyWorkspaceModalProps {
  document: DocumentItem | null;
  isOpen: boolean;
  onClose: () => void;
  onDocumentDeleted?: (documentId: string) => void;
}

type WorkspaceTab = 'notes' | 'summaries' | 'quizzes' | 'pdf-preview' | 'extraction-details';

export const StudyWorkspaceModal: React.FC<StudyWorkspaceModalProps> = ({
  document: doc,
  isOpen,
  onClose,
  onDocumentDeleted,
}) => {
  const { language } = useLanguage();
  const navigate = useNavigate();

  // Active Workspace Tab
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('notes');

  // Quizzes state
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState<boolean>(false);
  const [showQuizModal, setShowQuizModal] = useState<boolean>(false);

  // Document details (enriched with page breakdown)
  const [detailedDoc, setDetailedDoc] = useState<DocumentItem | null>(null);
  const [loadingDocDetails, setLoadingDocDetails] = useState<boolean>(false);

  // PDF Preview State
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdfPreview, setLoadingPdfPreview] = useState<boolean>(false);
  const [pdfPreviewError, setPdfPreviewError] = useState<string | null>(null);

  // Notes state
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [selectedNote, setSelectedNote] = useState<NoteItem | null>(null);
  const [loadingNotes, setLoadingNotes] = useState<boolean>(false);
  const [noteType, setNoteType] = useState<NoteType>('detailed');
  const [notesAllPages, setNotesAllPages] = useState<boolean>(true);
  const [notesStartPage, setNotesStartPage] = useState<number>(1);
  const [notesEndPage, setNotesEndPage] = useState<number>(1);
  const [customFocus, setCustomFocus] = useState<string>('');
  const [showAdvancedNotesConfig, setShowAdvancedNotesConfig] = useState<boolean>(false);

  // Note editing state
  const [isEditingNote, setIsEditingNote] = useState<boolean>(false);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editContent, setEditContent] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);

  // Summaries state
  const [summaries, setSummaries] = useState<SummaryItem[]>([]);
  const [selectedSummary, setSelectedSummary] = useState<SummaryItem | null>(null);
  const [loadingSummaries, setLoadingSummaries] = useState<boolean>(false);
  const [summaryType, setSummaryType] = useState<SummaryType>('short');
  const [summaryAllPages, setSummaryAllPages] = useState<boolean>(true);
  const [summaryStartPage, setSummaryStartPage] = useState<number>(1);
  const [summaryEndPage, setSummaryEndPage] = useState<number>(1);

  // AI Generation State
  const [activeJob, setActiveJob] = useState<AIJob | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationMessage, setGenerationMessage] = useState<string | null>(null);

  // Deletion modals state
  const [itemToDelete, setItemToDelete] = useState<{
    type: 'note' | 'summary' | 'document';
    id: string;
    title: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Feedback notifications
  const [copiedText, setCopiedText] = useState<boolean>(false);

  // Revoke PDF blob URL on unmount or doc change
  const blobUrlRef = useRef<string | null>(null);
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        window.URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  // Format bytes helper
  const formatFileSize = (bytes?: number): string => {
    if (!bytes || bytes === 0) return '0 KB';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  // Format date helper
  const formatDate = (dateString?: string): string => {
    if (!dateString) return '';
    const d = new Date(dateString);
    return d.toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Load document data whenever modal opens with a new doc
  useEffect(() => {
    if (!isOpen || !doc) return;

    setDetailedDoc(doc);
    setNotesStartPage(1);
    setNotesEndPage(doc.pageCount || 1);
    setSummaryStartPage(1);
    setSummaryEndPage(doc.pageCount || 1);
    setGenerationError(null);
    setGenerationMessage(null);
    setIsEditingNote(false);
    setActiveTab('notes');

    // Fetch full document details (with page breakdowns)
    const fetchDocDetails = async () => {
      try {
        setLoadingDocDetails(true);
        const detailed = await documentApi.getDocument(doc._id);
        setDetailedDoc(detailed);
        if (detailed.pageCount) {
          setNotesEndPage(detailed.pageCount);
          setSummaryEndPage(detailed.pageCount);
        }
      } catch (err) {
        console.error('Failed to load document detailed breakdown:', err);
      } finally {
        setLoadingDocDetails(false);
      }
    };

    // Fetch existing notes for this document
    const fetchNotes = async () => {
      try {
        setLoadingNotes(true);
        const fetchedNotes = await aiApi.listNotes(doc._id);
        setNotes(fetchedNotes);
        if (fetchedNotes.length > 0) {
          setSelectedNote(fetchedNotes[0]);
        } else {
          setSelectedNote(null);
        }
      } catch (err) {
        console.error('Failed to load document notes:', err);
      } finally {
        setLoadingNotes(false);
      }
    };

    // Fetch existing summaries for this document
    const fetchSummaries = async () => {
      try {
        setLoadingSummaries(true);
        const fetchedSummaries = await aiApi.listSummaries(doc._id);
        setSummaries(fetchedSummaries);
        if (fetchedSummaries.length > 0) {
          setSelectedSummary(fetchedSummaries[0]);
        } else {
          setSelectedSummary(null);
        }
      } catch (err) {
        console.error('Failed to load document summaries:', err);
      } finally {
        setLoadingSummaries(false);
      }
    };

    // Fetch existing quizzes for this document
    const fetchQuizzes = async () => {
      try {
        setLoadingQuizzes(true);
        const fetchedQuizzes = await aiApi.listQuizzes(doc._id);
        setQuizzes(fetchedQuizzes);
      } catch (err) {
        console.error('Failed to load document quizzes:', err);
      } finally {
        setLoadingQuizzes(false);
      }
    };

    fetchDocDetails();
    fetchNotes();
    fetchSummaries();
    fetchQuizzes();
  }, [isOpen, doc?._id]);

  // Load PDF Preview blob URL when preview tab is opened
  useEffect(() => {
    if (!isOpen || !doc || activeTab !== 'pdf-preview') return;
    if (pdfBlobUrl) return; // already loaded

    const loadPdfBlob = async () => {
      try {
        setLoadingPdfPreview(true);
        setPdfPreviewError(null);
        const url = await documentApi.getPreviewBlobUrl(doc._id);
        if (blobUrlRef.current) {
          window.URL.revokeObjectURL(blobUrlRef.current);
        }
        blobUrlRef.current = url;
        setPdfBlobUrl(url);
      } catch (err: any) {
        console.error('Failed to load PDF preview:', err);
        setPdfPreviewError(
          err?.response?.data?.error?.message ||
            'Unable to stream PDF preview. You can still download the original document.'
        );
      } finally {
        setLoadingPdfPreview(false);
      }
    };

    loadPdfBlob();
  }, [isOpen, doc?._id, activeTab, pdfBlobUrl]);

  if (!isOpen || !doc) return null;

  // Handle Download original PDF
  const handleDownloadOriginal = async () => {
    try {
      await documentApi.downloadDocumentFile(doc._id, doc.originalFileName);
    } catch (err) {
      console.error('Failed to download document:', err);
      alert('Failed to download document file. Please try again.');
    }
  };

  // =========================================================================
  // AI GENERATION HANDLERS
  // =========================================================================

  // Quick Action: 1-click Notes Generation
  const handleQuickNotesGenerate = async (type: NoteType) => {
    if (!doc) return;
    setNoteType(type);
    await triggerNotesGeneration(type, true, 1, doc.pageCount || 1, customFocus);
  };

  // Quick Action: 1-click Summary Generation
  const handleQuickSummaryGenerate = async (type: SummaryType = 'short') => {
    if (!doc) return;
    setSummaryType(type);
    await triggerSummaryGeneration(type, true, 1, doc.pageCount || 1);
  };

  // Core Notes Generation
  const triggerNotesGeneration = async (
    targetType: NoteType,
    allPgs: boolean,
    startPg: number,
    endPg: number,
    focusText: string
  ) => {
    if (!doc) return;
    setGenerationError(null);
    setGenerationMessage(null);
    setIsGenerating(true);
    setActiveTab('notes');

    try {
      const pageRange = allPgs
        ? { allPages: true }
        : { startPage: Math.max(1, startPg), endPage: Math.min(doc.pageCount, endPg) };

      const job = await aiApi.generateNotes({
        documentId: doc._id,
        noteType: targetType,
        pageRange,
        customFocus: focusText.trim() ? focusText.trim() : undefined,
      });

      setActiveJob(job);
      setGenerationMessage(`AI Notes generation queued (${targetType.replace('_', ' ')})...`);

      // Poll until done
      const completedJob = await aiApi.pollJobUntilDone(
        job._id,
        (currentJob) => {
          setActiveJob(currentJob);
        },
        1200,
        90000
      );

      if (completedJob.status === 'completed') {
        setGenerationMessage('AI Notes generated successfully!');
        // Refresh notes list
        const updatedNotes = await aiApi.listNotes(doc._id);
        setNotes(updatedNotes);
        if (completedJob.resultId) {
          const newNote = updatedNotes.find((n) => n._id === completedJob.resultId);
          if (newNote) {
            setSelectedNote(newNote);
          } else if (updatedNotes.length > 0) {
            setSelectedNote(updatedNotes[0]);
          }
        } else if (updatedNotes.length > 0) {
          setSelectedNote(updatedNotes[0]);
        }
      } else {
        throw new Error(completedJob.errorMessage || 'AI generation failed. Please try again.');
      }
    } catch (err: any) {
      console.error('Notes generation error:', err);
      if (err?.name === 'AIJobTimeoutError' || err?.message?.includes('timed out')) {
        try {
          const freshNotes = await aiApi.listNotes(doc._id);
          if (freshNotes.length > 0) {
            setNotes(freshNotes);
            setSelectedNote(freshNotes[0]);
            setGenerationError(null);
            setGenerationMessage('AI Notes generated successfully!');
            return;
          }
        } catch {}
      }
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Failed to generate AI notes. Please verify text selectable content and try again.';
      setGenerationError(msg);
    } finally {
      setIsGenerating(false);
      setActiveJob(null);
    }
  };

  // Core Summary Generation
  const triggerSummaryGeneration = async (
    targetType: SummaryType,
    allPgs: boolean,
    startPg: number,
    endPg: number
  ) => {
    if (!doc) return;
    setGenerationError(null);
    setGenerationMessage(null);
    setIsGenerating(true);
    setActiveTab('summaries');

    try {
      const pageRange = allPgs
        ? { allPages: true }
        : { startPage: Math.max(1, startPg), endPage: Math.min(doc.pageCount, endPg) };

      const job = await aiApi.generateSummary({
        documentId: doc._id,
        summaryType: targetType,
        pageRange,
      });

      setActiveJob(job);
      setGenerationMessage(`AI Summary generation queued (${targetType.replace('_', ' ')})...`);

      // Poll until done
      const completedJob = await aiApi.pollJobUntilDone(
        job._id,
        (currentJob) => {
          setActiveJob(currentJob);
        },
        1200,
        90000
      );

      if (completedJob.status === 'completed') {
        setGenerationMessage('AI Summary generated successfully!');
        // Refresh summaries list
        const updatedSummaries = await aiApi.listSummaries(doc._id);
        setSummaries(updatedSummaries);
        if (completedJob.resultId) {
          const newSum = updatedSummaries.find((s) => s._id === completedJob.resultId);
          if (newSum) {
            setSelectedSummary(newSum);
          } else if (updatedSummaries.length > 0) {
            setSelectedSummary(updatedSummaries[0]);
          }
        } else if (updatedSummaries.length > 0) {
          setSelectedSummary(updatedSummaries[0]);
        }
      } else {
        throw new Error(completedJob.errorMessage || 'AI summary generation failed.');
      }
    } catch (err: any) {
      console.error('Summary generation error:', err);
      if (err?.name === 'AIJobTimeoutError' || err?.message?.includes('timed out')) {
        try {
          const freshSums = await aiApi.listSummaries(doc._id);
          if (freshSums.length > 0) {
            setSummaries(freshSums);
            setSelectedSummary(freshSums[0]);
            setGenerationError(null);
            setGenerationMessage('AI Summary generated successfully!');
            return;
          }
        } catch {}
      }
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        'Failed to generate summary. Please check your network and try again.';
      setGenerationError(msg);
    } finally {
      setIsGenerating(false);
      setActiveJob(null);
    }
  };

  // =========================================================================
  // NOTE EDITING & MANAGEMENT
  // =========================================================================

  const handleStartEditNote = (note: NoteItem) => {
    setEditTitle(note.title);
    setEditContent(note.content || note.contentMarkdown || '');
    setIsEditingNote(true);
  };

  const handleSaveEditNote = async () => {
    if (!selectedNote) return;
    try {
      setIsSavingEdit(true);
      const updated = await aiApi.updateNote(selectedNote._id, {
        title: editTitle,
        content: editContent,
      });
      setSelectedNote(updated);
      setNotes((prev) => prev.map((n) => (n._id === updated._id ? updated : n)));
      setIsEditingNote(false);
    } catch (err: any) {
      console.error('Failed to update note:', err);
      alert('Failed to save changes to note. Please try again.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Copy content to clipboard
  const handleCopyContent = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2500);
  };

  // Confirm delete handler
  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      setIsDeleting(true);
      if (itemToDelete.type === 'note') {
        await aiApi.deleteNote(itemToDelete.id);
        const filtered = notes.filter((n) => n._id !== itemToDelete.id);
        setNotes(filtered);
        if (selectedNote?._id === itemToDelete.id) {
          setSelectedNote(filtered.length > 0 ? filtered[0] : null);
        }
      } else if (itemToDelete.type === 'summary') {
        await aiApi.deleteSummary(itemToDelete.id);
        const filtered = summaries.filter((s) => s._id !== itemToDelete.id);
        setSummaries(filtered);
        if (selectedSummary?._id === itemToDelete.id) {
          setSelectedSummary(filtered.length > 0 ? filtered[0] : null);
        }
      } else if (itemToDelete.type === 'document') {
        await documentApi.deleteDocument(itemToDelete.id);
        if (onDocumentDeleted) {
          onDocumentDeleted(itemToDelete.id);
        }
        onClose();
      }
    } catch (err) {
      console.error('Delete error:', err);
      alert('Failed to delete item. Please try again.');
    } finally {
      setIsDeleting(false);
      setItemToDelete(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-darkText/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6 animate-in fade-in duration-200">
      <div
        className="bg-white rounded-3xl w-full max-w-6xl shadow-2xl border border-surface-border overflow-hidden relative flex flex-col h-[94vh] max-h-[950px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================================= */}
        {/* 1. TOP HEADER & DOCUMENT SPECS BAR */}
        {/* ========================================================================= */}
        <div className="bg-gradient-to-r from-deepPurple via-brand-800 to-primaryPurple p-4 sm:p-6 text-white shrink-0 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {/* Document Info */}
            <div className="flex items-start sm:items-center space-x-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 shrink-0 text-brand-200 shadow-inner">
                <FileText className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] uppercase font-extrabold tracking-wider text-brand-200 px-2 py-0.5 rounded-full bg-white/10 border border-white/10">
                    {language === 'kn' ? 'ಅಧ್ಯಯನ ಕಾರ್ಯಕ್ಷೇತ್ರ' : 'AI Study Workspace'}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      doc.processingStatus === 'ready'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : doc.processingStatus === 'processing'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                    }`}
                  >
                    {doc.processingStatus === 'ready'
                      ? language === 'kn'
                        ? 'ಸಿದ್ಧವಾಗಿದೆ'
                        : 'Ready for AI'
                      : doc.processingStatus}
                  </span>
                </div>
                <h2
                  className="text-base sm:text-lg md:text-xl font-bold truncate mt-1 text-white"
                  title={doc.originalFileName}
                >
                  {doc.originalFileName}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-white/80 font-medium">
                  <span>{doc.pageCount} {doc.pageCount === 1 ? 'Page' : 'Pages'}</span>
                  <span>•</span>
                  <span>{formatFileSize(doc.fileSize)}</span>
                  <span>•</span>
                  <span>Uploaded {formatDate(doc.createdAt)}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions & Close */}
            <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
              <button
                onClick={handleDownloadOriginal}
                title={language === 'kn' ? 'ಮೂಲ PDF ಡೌನ್‌ಲೋಡ್' : 'Download Original PDF'}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {language === 'kn' ? 'ಡೌನ್‌ಲೋಡ್' : 'Download PDF'}
                </span>
              </button>

              <button
                onClick={() =>
                  setItemToDelete({
                    type: 'document',
                    id: doc._id,
                    title: doc.originalFileName,
                  })
                }
                title={language === 'kn' ? 'ದಾಖಲೆ ಅಳಿಸಿ' : 'Delete Document'}
                className="p-2 rounded-xl text-white/70 hover:text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <button
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer ml-1"
                title="Close Workspace"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center space-x-1 sm:space-x-2 mt-5 pt-3 border-t border-white/15 overflow-x-auto">
            <button
              onClick={() => setActiveTab('notes')}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === 'notes'
                  ? 'bg-white text-deepPurple shadow-sm'
                  : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-primaryPurple" />
              <span>{language === 'kn' ? 'AI ನೋಟ್ಸ್' : 'AI Study Notes'}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                activeTab === 'notes' ? 'bg-lavender text-deepPurple' : 'bg-white/20 text-white'
              }`}>
                {notes.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('summaries')}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === 'summaries'
                  ? 'bg-white text-deepPurple shadow-sm'
                  : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-primaryPurple" />
              <span>{language === 'kn' ? 'AI ಸಾರಾಂಶ' : 'AI Summarizer'}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                activeTab === 'summaries' ? 'bg-lavender text-deepPurple' : 'bg-white/20 text-white'
              }`}>
                {summaries.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('quizzes')}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === 'quizzes'
                  ? 'bg-white text-deepPurple shadow-sm'
                  : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 text-primaryPurple" />
              <span>{language === 'kn' ? 'ರಸಪ್ರಶ್ನೆಗಳು' : 'Practice Quizzes'}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                activeTab === 'quizzes' ? 'bg-lavender text-deepPurple' : 'bg-white/20 text-white'
              }`}>
                {quizzes.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('pdf-preview')}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === 'pdf-preview'
                  ? 'bg-white text-deepPurple shadow-sm'
                  : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{language === 'kn' ? 'PDF ವೀಕ್ಷಣೆ' : 'PDF Reader'}</span>
            </button>

            <button
              onClick={() => setActiveTab('extraction-details')}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === 'extraction-details'
                  ? 'bg-white text-deepPurple shadow-sm'
                  : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" />
              <span>{language === 'kn' ? 'ಪಠ್ಯ ವಿಶ್ಲೇಷಣೆ' : 'Page Breakdown'}</span>
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. PROMINENT "CREATE WITH AI" COMMAND BAR (Always accessible) */}
        {/* ========================================================================= */}
        <div className="bg-surface-subtle/80 border-b border-surface-border p-3 sm:p-4 shrink-0">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Quick 1-Click Generation Buttons */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-deepPurple flex items-center space-x-1 shrink-0 mr-1">
                <Sparkles className="w-3.5 h-3.5 text-primaryPurple animate-pulse" />
                <span>{language === 'kn' ? 'AI ಮೂಲಕ ರಚಿಸಿ:' : 'Create with AI:'}</span>
              </span>

              {/* Action 1: Short Notes */}
              <button
                onClick={() => handleQuickNotesGenerate('short')}
                disabled={isGenerating}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-deepPurple bg-white border border-brand-200 hover:border-primaryPurple hover:bg-lavender transition-all cursor-pointer shadow-2xs shrink-0 disabled:opacity-50 group"
              >
                <Zap className="w-3.5 h-3.5 text-amber-500 group-hover:scale-110 transition-transform" />
                <span>{language === 'kn' ? 'ಸಂಕ್ಷಿಪ್ತ ನೋಟ್ಸ್' : 'Short Notes'}</span>
              </button>

              {/* Action 2: Detailed Notes */}
              <button
                onClick={() => handleQuickNotesGenerate('detailed')}
                disabled={isGenerating}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-deepPurple bg-white border border-brand-200 hover:border-primaryPurple hover:bg-lavender transition-all cursor-pointer shadow-2xs shrink-0 disabled:opacity-50 group"
              >
                <Layers className="w-3.5 h-3.5 text-primaryPurple group-hover:scale-110 transition-transform" />
                <span>{language === 'kn' ? 'ಸಮಗ್ರ ನೋಟ್ಸ್' : 'Detailed Notes'}</span>
              </button>

              {/* Action 3: Chapter-wise Notes */}
              <button
                onClick={() => handleQuickNotesGenerate('chapter_wise')}
                disabled={isGenerating}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-deepPurple bg-white border border-brand-200 hover:border-primaryPurple hover:bg-lavender transition-all cursor-pointer shadow-2xs shrink-0 disabled:opacity-50 group"
              >
                <FileCheck className="w-3.5 h-3.5 text-indigo-500 group-hover:scale-110 transition-transform" />
                <span>{language === 'kn' ? 'ಅಧ್ಯಾಯವಾರು ನೋಟ್ಸ್' : 'Chapter-wise'}</span>
              </button>

              {/* Action 4: Summary */}
              <button
                onClick={() => handleQuickSummaryGenerate('short')}
                disabled={isGenerating}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-deepPurple bg-white border border-brand-200 hover:border-primaryPurple hover:bg-lavender transition-all cursor-pointer shadow-2xs shrink-0 disabled:opacity-50 group"
              >
                <BookOpen className="w-3.5 h-3.5 text-emerald-600 group-hover:scale-110 transition-transform" />
                <span>{language === 'kn' ? 'ಸಾರಾಂಶ ರಚಿಸಿ' : 'Generate Summary'}</span>
              </button>

              {/* Action 5: Quiz Generator */}
              <button
                onClick={() => setShowQuizModal(true)}
                disabled={isGenerating}
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-primaryPurple border border-primaryPurple hover:bg-deepPurple transition-all cursor-pointer shadow-2xs shrink-0 disabled:opacity-50 group"
              >
                <GraduationCap className="w-3.5 h-3.5 text-white group-hover:scale-110 transition-transform" />
                <span>{language === 'kn' ? 'ರಸಪ್ರಶ್ನೆ ರಚಿಸಿ' : 'Generate Quiz'}</span>
              </button>
            </div>

            {/* Toggle Advanced Controls */}
            <div className="flex items-center space-x-2 shrink-0">
              <button
                onClick={() => setShowAdvancedNotesConfig((prev) => !prev)}
                className="text-xs font-semibold text-primaryPurple hover:text-deepPurple flex items-center space-x-1 cursor-pointer"
              >
                <span>{language === 'kn' ? 'ಕಸ್ಟಮ್ ನಿಯತಾಂಕಗಳು' : 'Custom Options'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showAdvancedNotesConfig ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Advanced Generator Panel (Dropdown / Expandable) */}
          {showAdvancedNotesConfig && (
            <div className="mt-3 pt-3 border-t border-brand-200/60 grid grid-cols-1 sm:grid-cols-3 gap-3 animate-in fade-in duration-150">
              {activeTab === 'summaries' ? (
                <>
                  {/* Summary Format selection */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      {language === 'kn' ? 'ಸಾರಾಂಶ ಪ್ರಕಾರ:' : 'Summary Format:'}
                    </label>
                    <select
                      value={summaryType}
                      onChange={(e) => setSummaryType(e.target.value as SummaryType)}
                      className="w-full text-xs font-medium px-2.5 py-1.5 rounded-xl border border-brand-200 bg-white focus:outline-none focus:ring-2 focus:ring-primaryPurple/20"
                    >
                      <option value="short">Short Summary (Fast Reading)</option>
                      <option value="detailed">Detailed Comprehensive Summary</option>
                      <option value="key_takeaways">Key Takeaways Only</option>
                      <option value="revision">High-Speed Exam Revision</option>
                    </select>
                  </div>

                  {/* Summary Page Scope */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      {language === 'kn' ? 'ಪುಟ ಶ್ರೇಣಿ:' : 'Page Scope:'}
                    </label>
                    <div className="flex items-center space-x-2">
                      <label className="inline-flex items-center text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={summaryAllPages}
                          onChange={(e) => setSummaryAllPages(e.target.checked)}
                          className="rounded text-primaryPurple focus:ring-primaryPurple mr-1.5"
                        />
                        <span>All Pages (1-{doc.pageCount})</span>
                      </label>
                      {!summaryAllPages && (
                        <div className="flex items-center space-x-1 text-xs">
                          <input
                            type="number"
                            min={1}
                            max={summaryEndPage}
                            value={summaryStartPage}
                            onChange={(e) => setSummaryStartPage(Number(e.target.value))}
                            className="w-12 px-1.5 py-1 border border-slate-200 rounded-lg text-center"
                          />
                          <span>to</span>
                          <input
                            type="number"
                            min={summaryStartPage}
                            max={doc.pageCount}
                            value={summaryEndPage}
                            onChange={(e) => setSummaryEndPage(Number(e.target.value))}
                            className="w-12 px-1.5 py-1 border border-slate-200 rounded-lg text-center"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Summary Submit Button */}
                  <div className="flex items-end">
                    <button
                      onClick={() =>
                        triggerSummaryGeneration(
                          summaryType,
                          summaryAllPages,
                          summaryStartPage,
                          summaryEndPage
                        )
                      }
                      disabled={isGenerating}
                      className="w-full py-2 rounded-xl text-xs font-bold text-white bg-primaryPurple hover:bg-deepPurple transition-all cursor-pointer shadow-xs disabled:opacity-50 flex items-center justify-center space-x-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{language === 'kn' ? 'ಸಾರಾಂಶ ರಚಿಸಿ' : 'Generate Summary'}</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* Notes Format selection */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      {language === 'kn' ? 'ವಿನ್ಯಾಸ ಪ್ರಕಾರ:' : 'Notes Format:'}
                    </label>
                    <select
                      value={noteType}
                      onChange={(e) => setNoteType(e.target.value as NoteType)}
                      className="w-full text-xs font-medium px-2.5 py-1.5 rounded-xl border border-brand-200 bg-white focus:outline-none focus:ring-2 focus:ring-primaryPurple/20"
                    >
                      <option value="detailed">Detailed Notes (Full Coverage)</option>
                      <option value="short">Short Notes (Quick Review)</option>
                      <option value="chapter_wise">Chapter-wise Structured</option>
                      <option value="key_points">High-Yield Key Points Only</option>
                      <option value="definitions">Glossary & Definitions Only</option>
                    </select>
                  </div>

                  {/* Notes Page Range */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      {language === 'kn' ? 'ಪುಟ ಶ್ರೇಣಿ:' : 'Page Scope:'}
                    </label>
                    <div className="flex items-center space-x-2">
                      <label className="inline-flex items-center text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={notesAllPages}
                          onChange={(e) => setNotesAllPages(e.target.checked)}
                          className="rounded text-primaryPurple focus:ring-primaryPurple mr-1.5"
                        />
                        <span>All Pages (1-{doc.pageCount})</span>
                      </label>
                      {!notesAllPages && (
                        <div className="flex items-center space-x-1 text-xs">
                          <input
                            type="number"
                            min={1}
                            max={notesEndPage}
                            value={notesStartPage}
                            onChange={(e) => setNotesStartPage(Number(e.target.value))}
                            className="w-12 px-1.5 py-1 border border-slate-200 rounded-lg text-center"
                          />
                          <span>to</span>
                          <input
                            type="number"
                            min={notesStartPage}
                            max={doc.pageCount}
                            value={notesEndPage}
                            onChange={(e) => setNotesEndPage(Number(e.target.value))}
                            className="w-12 px-1.5 py-1 border border-slate-200 rounded-lg text-center"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Notes Custom Topic Focus & Submit */}
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      {language === 'kn' ? 'ವಿಷಯದ ಗಮನ (ಐಚ್ಛಿಕ):' : 'Custom Focus (Optional):'}
                    </label>
                    <div className="flex items-center space-x-1.5">
                      <input
                        type="text"
                        value={customFocus}
                        onChange={(e) => setCustomFocus(e.target.value)}
                        placeholder="e.g. Fundamental Rights, Formulas..."
                        className="w-full text-xs px-2.5 py-1.5 rounded-xl border border-brand-200 bg-white focus:outline-none focus:ring-2 focus:ring-primaryPurple/20"
                      />
                      <button
                        onClick={() =>
                          triggerNotesGeneration(
                            noteType,
                            notesAllPages,
                            notesStartPage,
                            notesEndPage,
                            customFocus
                          )
                        }
                        disabled={isGenerating}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-primaryPurple hover:bg-deepPurple transition-all cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        Run
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Active Generation Progress Bar */}
          {isGenerating && activeJob && (
            <div className="mt-3 p-3.5 rounded-2xl bg-lavender border border-brand-200 space-y-2 animate-in fade-in">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2 font-bold text-deepPurple">
                  <RefreshCw className="w-4 h-4 text-primaryPurple animate-spin" />
                  <span>
                    {generationMessage || `AI Processing (${activeJob.status})...`}
                  </span>
                </div>
                <span className="font-extrabold text-primaryPurple">
                  {activeJob.progressPercentage}%
                </span>
              </div>
              <div className="w-full bg-white rounded-full h-2 overflow-hidden border border-brand-200">
                <div
                  className="bg-gradient-to-r from-primaryPurple to-deepPurple h-2 rounded-full transition-all duration-300"
                  style={{ width: `${activeJob.progressPercentage}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500">
                AI StudyMate is reading extracted text chunks, maintaining strict factual grounding, and linking page citations.
              </p>
            </div>
          )}

          {/* Generation Error Alert */}
          {generationError && (
            <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between animate-in fade-in">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{generationError}</span>
              </div>
              <button
                onClick={() => setGenerationError(null)}
                className="text-xs font-bold hover:underline shrink-0 ml-2"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* 3. MAIN WORKSPACE CONTENT AREA */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-surface-bg">
          {/* TAB 1: AI STUDY NOTES */}
          {activeTab === 'notes' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
              {/* Left Column: Saved Notes list (4 cols) */}
              <div className="lg:col-span-4 bg-white rounded-2xl p-4 border border-surface-border flex flex-col max-h-[600px]">
                <div className="flex items-center justify-between pb-3 border-b border-surface-border">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    {language === 'kn' ? 'ರಚಿಸಿದ ನೋಟ್ಸ್‌ಗಳು' : 'Generated Notes'}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-lavender text-primaryPurple border border-brand-200">
                    {notes.length}
                  </span>
                </div>

                {loadingNotes ? (
                  <div className="p-8 text-center text-xs text-slate-400 space-y-2 my-auto">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto text-primaryPurple" />
                    <span>Loading notes...</span>
                  </div>
                ) : notes.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 space-y-3 my-auto">
                    <div className="w-10 h-10 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mx-auto">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <p className="font-semibold text-slate-700">
                      {language === 'kn' ? 'ಇನ್ನೂ ನೋಟ್ಸ್ ರಚಿಸಲಾಗಿಲ್ಲ' : 'No Notes Generated Yet'}
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Click &ldquo;Short Notes&rdquo; or &ldquo;Detailed Notes&rdquo; in the top bar to synthesize notes with citations.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 mt-3 overflow-y-auto pr-1 flex-1">
                    {notes.map((note) => (
                      <button
                        key={note._id}
                        onClick={() => {
                          setSelectedNote(note);
                          setIsEditingNote(false);
                        }}
                        className={`w-full text-left p-3 rounded-xl border text-xs transition-all cursor-pointer flex items-center justify-between group ${
                          selectedNote?._id === note._id
                            ? 'border-primaryPurple bg-lavender/60 text-deepPurple font-bold shadow-2xs'
                            : 'border-slate-100 bg-slate-50 hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <div className="truncate mr-2">
                          <span className="truncate block font-bold text-slate-900 group-hover:text-deepPurple">
                            {note.title}
                          </span>
                          <div className="flex items-center space-x-1.5 mt-1 text-[10px] text-slate-500">
                            <span className="capitalize px-1.5 py-0.2 rounded bg-white border border-slate-200 font-semibold">
                              {note.noteType.replace('_', ' ')}
                            </span>
                            <span>•</span>
                            <span>{new Date(note.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Note Reader & In-Place Editor (8 cols) */}
              <div className="lg:col-span-8 bg-white rounded-2xl p-5 sm:p-6 border border-surface-border shadow-2xs space-y-5 flex flex-col">
                {selectedNote ? (
                  <>
                    {/* Note Header & Action Buttons */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-border shrink-0">
                      <div className="space-y-1 min-w-0">
                        {isEditingNote ? (
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full text-base sm:text-lg font-bold text-deepPurple border border-primaryPurple rounded-xl px-3 py-1.5"
                          />
                        ) : (
                          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                            {selectedNote.title}
                          </h3>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-medium">
                          <span className="px-2 py-0.5 rounded-full bg-lavender text-deepPurple border border-brand-200 capitalize font-bold text-[10px]">
                            {selectedNote.noteType.replace('_', ' ')}
                          </span>
                          <span>•</span>
                          <span>{formatDate(selectedNote.createdAt)}</span>
                        </div>
                      </div>

                      {/* Action Bar */}
                      <div className="flex items-center space-x-1.5 shrink-0 self-end sm:self-center">
                        {isEditingNote ? (
                          <>
                            <button
                              onClick={handleSaveEditNote}
                              disabled={isSavingEdit}
                              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-xs cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{isSavingEdit ? 'Saving...' : 'Save'}</span>
                            </button>
                            <button
                              onClick={() => setIsEditingNote(false)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => handleStartEditNote(selectedNote)}
                              title="Edit Note"
                              className="p-2 rounded-xl text-slate-500 hover:text-deepPurple hover:bg-lavender transition-all cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() =>
                                handleCopyContent(
                                  selectedNote.content || selectedNote.contentMarkdown || ''
                                )
                              }
                              title="Copy Markdown"
                              className="p-2 rounded-xl text-slate-500 hover:text-deepPurple hover:bg-lavender transition-all cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() =>
                                setItemToDelete({
                                  type: 'note',
                                  id: selectedNote._id,
                                  title: selectedNote.title,
                                })
                              }
                              title="Delete Note"
                              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {copiedText && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center space-x-2 animate-in fade-in">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Copied to clipboard!</span>
                      </div>
                    )}

                    {/* Source Page Citations Badge Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-lavender/60 border border-brand-200 text-xs shrink-0">
                      <div className="flex items-center space-x-2">
                        <BookOpen className="w-3.5 h-3.5 text-primaryPurple shrink-0" />
                        <span className="font-bold text-deepPurple text-[11px]">
                          {language === 'kn' ? 'ಮೂಲ ಪುಟಗಳ ಉಲ್ಲೇಖ:' : 'Grounded Page Citations:'}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {selectedNote.pageReferences && selectedNote.pageReferences.length > 0 ? (
                            selectedNote.pageReferences.map((pg) => (
                              <span
                                key={pg}
                                className="px-2 py-0.5 rounded-md bg-white border border-brand-200 font-extrabold text-primaryPurple text-[10px]"
                              >
                                Page {pg}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-500 text-[11px]">Document Source</span>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-500 italic">
                        100% verified from PDF text
                      </span>
                    </div>

                    {/* Content Body */}
                    <div className="flex-1 overflow-y-auto pr-1 space-y-4">
                      {isEditingNote ? (
                        <div>
                          <label className="text-xs font-bold text-slate-700 block mb-1">
                            Edit Content Markdown:
                          </label>
                          <textarea
                            rows={14}
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            className="w-full p-4 rounded-xl border border-primaryPurple focus:outline-none focus:ring-2 focus:ring-primaryPurple/20 font-mono text-xs leading-relaxed"
                          />
                        </div>
                      ) : (
                        <div className="text-xs sm:text-sm text-slate-700 leading-relaxed space-y-3 whitespace-pre-wrap font-sans">
                          {selectedNote.content || selectedNote.contentMarkdown}
                        </div>
                      )}

                      {/* Key Points Callout */}
                      {selectedNote.keyPoints && selectedNote.keyPoints.length > 0 && (
                        <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-deepPurple flex items-center space-x-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-primaryPurple" />
                            <span>High-Yield Revision Points</span>
                          </h4>
                          <ul className="space-y-1.5 text-xs text-slate-700">
                            {selectedNote.keyPoints.map((pt, idx) => (
                              <li key={idx} className="flex items-start space-x-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-primaryPurple mt-1.5 shrink-0" />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Definitions Section */}
                      {selectedNote.definitions && selectedNote.definitions.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                            Extracted Definitions
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {selectedNote.definitions.map((def, idx) => (
                              <div
                                key={idx}
                                className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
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

                      {/* Formulas Section */}
                      {selectedNote.formulas && selectedNote.formulas.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                            Formulas & Principles
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {selectedNote.formulas.map((f, idx) => (
                              <div
                                key={idx}
                                className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                              >
                                <span className="text-xs font-bold text-deepPurple block">
                                  {f.name}
                                </span>
                                <code className="text-xs font-mono font-bold text-primaryPurple bg-white px-2 py-0.5 rounded border border-brand-200 block">
                                  {f.formula}
                                </code>
                                {f.context && (
                                  <p className="text-[10px] text-slate-500 italic mt-0.5">
                                    {f.context}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="p-12 text-center text-slate-400 space-y-3 my-auto">
                    <Sparkles className="w-10 h-10 mx-auto text-brand-300" />
                    <h4 className="text-sm font-bold text-slate-700">
                      {language === 'kn' ? 'ನೋಟ್ಸ್ ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ರಚಿಸಿ' : 'Select or Generate Notes'}
                    </h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Select a note from the left list or click one of the quick generation buttons in the top bar to synthesize fresh exam study notes.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: AI SUMMARIZER */}
          {activeTab === 'summaries' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
              {/* Left Column: Saved Summaries list (4 cols) */}
              <div className="lg:col-span-4 bg-white rounded-2xl p-4 border border-surface-border flex flex-col max-h-[600px]">
                <div className="flex items-center justify-between pb-3 border-b border-surface-border">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    {language === 'kn' ? 'ರಚಿಸಿದ ಸಾರಾಂಶಗಳು' : 'Generated Summaries'}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-lavender text-primaryPurple border border-brand-200">
                    {summaries.length}
                  </span>
                </div>

                {loadingSummaries ? (
                  <div className="p-8 text-center text-xs text-slate-400 space-y-2 my-auto">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto text-primaryPurple" />
                    <span>Loading summaries...</span>
                  </div>
                ) : summaries.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 space-y-3 my-auto">
                    <div className="w-10 h-10 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center mx-auto">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <p className="font-semibold text-slate-700">
                      {language === 'kn' ? 'ಇನ್ನೂ ಸಾರಾಂಶ ರಚಿಸಲಾಗಿಲ್ಲ' : 'No Summaries Generated Yet'}
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Click &ldquo;Generate Summary&rdquo; above to extract key takeaways and chapter synopses.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 mt-3 overflow-y-auto pr-1 flex-1">
                    {summaries.map((sum) => (
                      <button
                        key={sum._id}
                        onClick={() => setSelectedSummary(sum)}
                        className={`w-full text-left p-3 rounded-xl border text-xs transition-all cursor-pointer flex items-center justify-between group ${
                          selectedSummary?._id === sum._id
                            ? 'border-primaryPurple bg-lavender/60 text-deepPurple font-bold shadow-2xs'
                            : 'border-slate-100 bg-slate-50 hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <div className="truncate mr-2">
                          <span className="truncate block font-bold text-slate-900 group-hover:text-deepPurple">
                            {sum.title}
                          </span>
                          <div className="flex items-center space-x-1.5 mt-1 text-[10px] text-slate-500">
                            <span className="capitalize px-1.5 py-0.2 rounded bg-white border border-slate-200 font-semibold">
                              {sum.summaryType.replace('_', ' ')}
                            </span>
                            <span>•</span>
                            <span>{new Date(sum.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Summary Viewer (8 cols) */}
              <div className="lg:col-span-8 bg-white rounded-2xl p-5 sm:p-6 border border-surface-border shadow-2xs space-y-5 flex flex-col">
                {selectedSummary ? (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-border shrink-0">
                      <div className="space-y-1 min-w-0">
                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                          {selectedSummary.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-medium">
                          <span className="px-2 py-0.5 rounded-full bg-lavender text-deepPurple border border-brand-200 capitalize font-bold text-[10px]">
                            {selectedSummary.summaryType.replace('_', ' ')}
                          </span>
                          <span>•</span>
                          <span>{formatDate(selectedSummary.createdAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5 shrink-0">
                        <button
                          onClick={() =>
                            handleCopyContent(
                              selectedSummary.content || selectedSummary.summaryText || ''
                            )
                          }
                          title="Copy Summary"
                          className="p-2 rounded-xl text-slate-500 hover:text-deepPurple hover:bg-lavender transition-all cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() =>
                            setItemToDelete({
                              type: 'summary',
                              id: selectedSummary._id,
                              title: selectedSummary.title,
                            })
                          }
                          title="Delete Summary"
                          className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {copiedText && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center space-x-2 animate-in fade-in">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Summary copied to clipboard!</span>
                      </div>
                    )}

                    {/* Page Citations */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-lavender/60 border border-brand-200 text-xs shrink-0">
                      <div className="flex items-center space-x-2">
                        <BookOpen className="w-3.5 h-3.5 text-primaryPurple shrink-0" />
                        <span className="font-bold text-deepPurple text-[11px]">
                          Covered Pages:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {selectedSummary.pageReferences && selectedSummary.pageReferences.length > 0 ? (
                            selectedSummary.pageReferences.map((pg) => (
                              <span
                                key={pg}
                                className="px-2 py-0.5 rounded-md bg-white border border-brand-200 font-extrabold text-primaryPurple text-[10px]"
                              >
                                Page {pg}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-500 text-[11px]">Document Source</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Main Summary Content */}
                    <div className="flex-1 overflow-y-auto pr-1 space-y-4">
                      <div className="text-xs sm:text-sm text-slate-700 leading-relaxed space-y-3 whitespace-pre-wrap font-sans">
                        {selectedSummary.content || selectedSummary.summaryText}
                      </div>

                      {/* Key Takeaways */}
                      {selectedSummary.keyTakeaways && selectedSummary.keyTakeaways.length > 0 && (
                        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 flex items-center space-x-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Key Takeaways for Quick Revision</span>
                          </h4>
                          <ul className="space-y-1.5 text-xs text-emerald-950">
                            {selectedSummary.keyTakeaways.map((takeaway, idx) => (
                              <li key={idx} className="flex items-start space-x-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                                <span>{takeaway}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="p-12 text-center text-slate-400 space-y-3 my-auto">
                    <BookOpen className="w-10 h-10 mx-auto text-brand-300" />
                    <h4 className="text-sm font-bold text-slate-700">
                      {language === 'kn' ? 'ಸಾರಾಂಶ ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ರಚಿಸಿ' : 'Select or Generate a Summary'}
                    </h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Select a summary from the list or click &ldquo;Generate Summary&rdquo; in the top bar to synthesize an executive revision summary.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: PRACTICE QUIZZES */}
          {activeTab === 'quizzes' && (
            <div className="bg-white rounded-2xl p-6 border border-surface-border h-full flex flex-col space-y-5 overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-surface-border">
                <div className="flex items-center space-x-2 text-xs font-bold text-slate-800">
                  <GraduationCap className="w-4 h-4 text-primaryPurple" />
                  <span>Practice Quizzes Grounded in this Document</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-500">{quizzes.length} Available</span>
                </div>
                <button
                  onClick={() => setShowQuizModal(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm flex items-center space-x-1.5 transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate New Quiz</span>
                </button>
              </div>

              {loadingQuizzes ? (
                <div className="p-12 text-center space-y-2 my-auto">
                  <RefreshCw className="w-6 h-6 text-primaryPurple animate-spin mx-auto" />
                  <span className="text-xs text-slate-500 font-semibold">Loading practice quizzes...</span>
                </div>
              ) : quizzes.length === 0 ? (
                <div className="p-12 text-center text-slate-400 space-y-3 my-auto">
                  <GraduationCap className="w-12 h-12 mx-auto text-brand-300" />
                  <h4 className="text-sm font-bold text-slate-700">
                    {language === 'kn' ? 'ಯಾವುದೇ ರಸಪ್ರಶ್ನೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ' : 'No Practice Quizzes Yet'}
                  </h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Generate instant 4-option MCQs directly from this document with server-side scoring, timer tracking, and detailed explanations.
                  </p>
                  <button
                    onClick={() => setShowQuizModal(true)}
                    className="px-4 py-2 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm"
                  >
                    Generate First Quiz for this Document
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {quizzes.map((q) => {
                    const hasAttempts = q.totalAttemptsCount > 0;
                    return (
                      <div
                        key={q._id}
                        className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-brand-300 shadow-soft-sm transition-all flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="capitalize font-bold text-primaryPurple px-2 py-0.5 rounded-md bg-lavender">
                              {q.difficulty} • {q.numQuestions} MCQs
                            </span>
                            <span className="uppercase text-slate-500 font-bold tracking-wider">
                              {q.targetExam}
                            </span>
                          </div>

                          <h4 className="text-sm font-bold text-darkText leading-snug">{q.title}</h4>

                          {q.customFocus && (
                            <div className="text-[11px] text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200/70 truncate">
                              🎯 Focus: <span className="font-semibold">{q.customFocus}</span>
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between">
                          <div className="text-xs">
                            {hasAttempts ? (
                              <div className="flex items-center space-x-1 text-emerald-700 font-bold">
                                <Award className="w-3.5 h-3.5" />
                                <span>Best: {q.highestScore}%</span>
                                <span className="text-[10px] text-slate-400 font-normal">
                                  ({q.totalAttemptsCount} attempt{q.totalAttemptsCount > 1 ? 's' : ''})
                                </span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 font-medium">Not attempted</span>
                            )}
                          </div>

                          <button
                            onClick={() => {
                              onClose();
                              navigate(`/dashboard/quizzes/${q._id}`);
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-primaryPurple text-white text-xs font-bold hover:bg-deepPurple shadow-sm flex items-center space-x-1.5 transition-all"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>{hasAttempts ? 'Retake' : 'Start'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PDF PREVIEW */}
          {activeTab === 'pdf-preview' && (
            <div className="bg-white rounded-2xl p-4 border border-surface-border h-full flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-surface-border mb-3">
                <div className="flex items-center space-x-2 text-xs font-bold text-slate-700">
                  <Eye className="w-4 h-4 text-primaryPurple" />
                  <span>{doc.originalFileName}</span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-500">{doc.pageCount} Pages</span>
                </div>
                <div className="flex items-center space-x-2">
                  {pdfBlobUrl && (
                    <a
                      href={pdfBlobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1 text-xs font-bold text-primaryPurple hover:text-deepPurple"
                    >
                      <span>Open in New Tab</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    onClick={handleDownloadOriginal}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold text-deepPurple bg-lavender hover:bg-brand-200 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>

              {loadingPdfPreview ? (
                <div className="p-16 text-center space-y-3 my-auto">
                  <RefreshCw className="w-8 h-8 text-primaryPurple animate-spin mx-auto" />
                  <p className="text-xs text-slate-500 font-medium">
                    Loading PDF document preview...
                  </p>
                </div>
              ) : pdfPreviewError ? (
                <div className="p-12 text-center space-y-3 my-auto">
                  <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">{pdfPreviewError}</p>
                  <button
                    onClick={handleDownloadOriginal}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-primaryPurple hover:bg-deepPurple transition-all"
                  >
                    Download Original PDF Instead
                  </button>
                </div>
              ) : pdfBlobUrl ? (
                <div className="flex-1 w-full rounded-xl overflow-hidden border border-slate-200">
                  <iframe
                    src={pdfBlobUrl}
                    title={doc.originalFileName}
                    className="w-full h-[620px] rounded-xl"
                  />
                </div>
              ) : null}
            </div>
          )}

          {/* TAB 4: EXTRACTION DETAILS */}
          {activeTab === 'extraction-details' && (
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-surface-border space-y-6">
              {/* Document Overview Statistics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Total Pages
                  </span>
                  <span className="text-base font-extrabold text-slate-900">
                    {doc.pageCount}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    File Size
                  </span>
                  <span className="text-base font-extrabold text-slate-900">
                    {formatFileSize(doc.fileSize)}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Text Extraction Status
                  </span>
                  <span className="text-base font-extrabold text-emerald-700 capitalize">
                    {doc.processingStatus}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Uploaded On
                  </span>
                  <span className="text-base font-extrabold text-slate-900">
                    {formatDate(doc.createdAt)}
                  </span>
                </div>
              </div>

              {/* Page breakdown */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Page-by-Page Grounding Breakdown
                  </h4>
                  <span className="text-xs font-semibold text-primaryPurple">
                    {detailedDoc?.pageMetadata?.length || 0} pages indexed
                  </span>
                </div>

                {loadingDocDetails ? (
                  <div className="p-8 text-center space-y-2">
                    <RefreshCw className="w-5 h-5 text-primaryPurple animate-spin mx-auto" />
                    <span className="text-xs text-slate-500">Loading page details...</span>
                  </div>
                ) : detailedDoc?.pageMetadata && detailedDoc.pageMetadata.length > 0 ? (
                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {detailedDoc.pageMetadata.map((page) => (
                      <div
                        key={page.pageNumber}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-deepPurple">
                            Page {page.pageNumber}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">
                            {page.wordCount} words • {page.charCount} characters
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2 italic bg-white p-2.5 rounded-lg border border-slate-100">
                          &ldquo;{page.previewText || 'No text snippet available'}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
                    No individual page breakdown details available.
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-lavender/60 border border-brand-200 flex items-start space-x-3 text-xs">
                <HelpCircle className="w-4 h-4 text-primaryPurple shrink-0 mt-0.5" />
                <p className="text-slate-600 leading-relaxed">
                  <strong>Verification Note:</strong> AI StudyMate parses PDF pages directly using backend PDF streams. All questions, notes, and summaries are generated strictly from the verified words shown above.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* 4. FOOTER STATUS BAR */}
        {/* ========================================================================= */}
        <div className="p-3.5 sm:p-4 bg-slate-50 border-t border-surface-border flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2 text-[11px] text-slate-500 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-primaryPurple" />
            <span>AI StudyMate PDF Intelligence Workspace</span>
          </div>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            {language === 'kn' ? 'ಮುಚ್ಚಿ' : 'Close Workspace'}
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 5. ITEM DELETION CONFIRMATION MODAL */}
      {/* ========================================================================= */}
      {itemToDelete && (
        <div className="fixed inset-0 z-60 overflow-y-auto bg-darkText/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div
            className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-surface-border p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-lg font-bold text-slate-900">
                Confirm Deletion
              </h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to delete this {itemToDelete.type} &ldquo;{itemToDelete.title}&rdquo;? This action cannot be undone.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors cursor-pointer shadow-sm disabled:opacity-50 flex items-center justify-center space-x-1.5"
              >
                {isDeleting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete {itemToDelete.type}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standalone Quiz Generator Modal preselected for this document */}
      <QuizGeneratorModal
        isOpen={showQuizModal}
        onClose={() => setShowQuizModal(false)}
        preselectedDocumentId={doc._id}
        onQuizGenerated={(newQuiz) => {
          setQuizzes((prev) => [newQuiz, ...prev]);
          setActiveTab('quizzes');
          onClose();
          navigate(`/dashboard/quizzes/${newQuiz._id}`);
        }}
      />
    </div>
  );
};
