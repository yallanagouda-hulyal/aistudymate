import React, { useState, useEffect, useRef } from 'react';
import {
  RefreshCw,
  Trash2,
  GraduationCap,
  Sparkles,
  Award,
  Play,
  Network,
  ArrowLeft,
  Download,
  Eye,
  Layers,
  Bookmark,
  Edit3,
  History,
  Loader2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { documentApi } from '../../services/documentApi';
import { aiApi } from '../../services/aiApi';
import { DocumentItem } from '../../types/document';
import {
  NoteItem,
  NoteType,
  SummaryItem,
  SummaryType,
  AIJob,
  QuizItem,
  QuizAttemptItem,
  QuizQuestionItem,
  MindMapItem,
  FlashcardItem,
} from '../../types/ai';
import { useLanguage } from '../../context/LanguageContext';
import { QuizGeneratorModal } from '../quiz/QuizGeneratorModal';
import { QuizPlayer } from '../quiz/QuizPlayer';
import { QuizResults } from '../quiz/QuizResults';
import { MindMapGeneratorModal } from '../mindmap/MindMapGeneratorModal';
import { MindMapExportModal } from '../mindmap/MindMapExportModal';
import { InteractiveMindMapViewer } from '../mindmap/InteractiveMindMapViewer';
import { FlashcardGeneratorModal } from '../flashcard/FlashcardGeneratorModal';
import { FlashcardEditModal } from '../flashcard/FlashcardEditModal';
import { FlashcardReviewHistoryModal } from '../flashcard/FlashcardReviewHistoryModal';
import { FlashcardViewer } from '../flashcard/FlashcardViewer';
import { FlashcardStudySession } from '../flashcard/FlashcardStudySession';
import { DocumentWorkspaceHeader } from '../workspace/DocumentWorkspaceHeader';
import {
  WorkspaceNavigation,
  WorkspaceTab,
} from '../workspace/WorkspaceNavigation';
import { AIGenerationToolbar } from '../workspace/AIGenerationToolbar';
import {
  GeneratedResourceSidebar,
  ResourceListItem,
} from '../workspace/GeneratedResourceSidebar';
import { GeneratedContentViewer } from '../workspace/GeneratedContentViewer';
import { PDFReader } from '../workspace/PDFReader';
import { PageBreakdown } from '../workspace/PageBreakdown';
import { TutorWorkspaceView } from '../tutor/TutorWorkspaceView';

export interface StudyWorkspaceModalProps {
  document: DocumentItem | null;
  isOpen: boolean;
  onClose: () => void;
  onDocumentDeleted?: (documentId: string) => void;
}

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
  const [activeWorkspaceQuiz, setActiveWorkspaceQuiz] = useState<QuizItem | null>(null);
  const [isWorkspaceQuizRetake, setIsWorkspaceQuizRetake] = useState<boolean>(false);
  const [activeWorkspaceQuizResult, setActiveWorkspaceQuizResult] = useState<{
    attempt: QuizAttemptItem;
    questions: QuizQuestionItem[];
  } | null>(null);
  const [loadingQuizzes, setLoadingQuizzes] = useState<boolean>(false);
  const [showQuizModal, setShowQuizModal] = useState<boolean>(false);

  // Mind Maps state
  const [mindMaps, setMindMaps] = useState<MindMapItem[]>([]);
  const [selectedMindMap, setSelectedMindMap] = useState<MindMapItem | null>(null);
  const [loadingMindMaps, setLoadingMindMaps] = useState<boolean>(false);
  const [showMindMapModal, setShowMindMapModal] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);

  // Flashcards state
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [loadingFlashcards, setLoadingFlashcards] = useState<boolean>(false);
  const [showFlashcardModal, setShowFlashcardModal] = useState<boolean>(false);
  const [editingCard, setEditingCard] = useState<FlashcardItem | null>(null);
  const [historyCard, setHistoryCard] = useState<FlashcardItem | null>(null);
  const [previewCard, setPreviewCard] = useState<FlashcardItem | null>(null);
  const [studySessionCards, setStudySessionCards] = useState<FlashcardItem[] | null>(null);

  // Document details (enriched with page breakdown)
  const [detailedDoc, setDetailedDoc] = useState<DocumentItem | null>(null);
  const [loadingDocDetails, setLoadingDocDetails] = useState<boolean>(false);

  // PDF Preview State
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdfPreview, setLoadingPdfPreview] = useState<boolean>(false);
  const [pdfPreviewError, setPdfPreviewError] = useState<string | null>(null);
  const [readerCurrentPage, setReaderCurrentPage] = useState<number>(1);
  const [selectedBreakdownPage, setSelectedBreakdownPage] = useState<number>(1);

  // Notes state
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [selectedNote, setSelectedNote] = useState<NoteItem | null>(null);
  const [loadingNotes, setLoadingNotes] = useState<boolean>(false);
  const [noteType, setNoteType] = useState<NoteType>('detailed');
  const [notesAllPages, setNotesAllPages] = useState<boolean>(true);
  const [notesStartPage, setNotesStartPage] = useState<number>(1);
  const [notesEndPage, setNotesEndPage] = useState<number>(1);
  const [customFocus, setCustomFocus] = useState<string>('');
  const [showAdvancedConfig, setShowAdvancedConfig] = useState<boolean>(false);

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
    type: 'note' | 'summary' | 'document' | 'mindmap';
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
    setReaderCurrentPage(1);
    setSelectedBreakdownPage(1);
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
        setSelectedNote(fetchedNotes.length > 0 ? fetchedNotes[0] : null);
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
        setSelectedSummary(fetchedSummaries.length > 0 ? fetchedSummaries[0] : null);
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

    // Fetch existing mind maps for this document
    const fetchMindMaps = async () => {
      try {
        setLoadingMindMaps(true);
        const fetchedMindMaps = await aiApi.listMindMaps(doc._id);
        setMindMaps(fetchedMindMaps);
      } catch (err) {
        console.error('Failed to load document mind maps:', err);
      } finally {
        setLoadingMindMaps(false);
      }
    };

    // Fetch existing flashcards for this document
    const fetchFlashcards = async () => {
      try {
        setLoadingFlashcards(true);
        const fetchedFlashcards = await aiApi.listFlashcards({ documentId: doc._id });
        setFlashcards(fetchedFlashcards);
      } catch (err) {
        console.error('Failed to load document flashcards:', err);
      } finally {
        setLoadingFlashcards(false);
      }
    };

    fetchDocDetails();
    fetchNotes();
    fetchSummaries();
    fetchQuizzes();
    fetchMindMaps();
    fetchFlashcards();
  }, [isOpen, doc?._id]);

  // Load PDF Preview blob URL when preview or tutor tab is opened or when jumping to PDF Reader
  useEffect(() => {
    if (!isOpen || !doc) return;
    if (activeTab !== 'pdf-preview' && activeTab !== 'tutor') return;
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

  // Jump to specific PDF page in PDF Reader
  const handleOpenPdfPage = (pageNumber: number) => {
    setReaderCurrentPage(pageNumber);
    setActiveTab('pdf-preview');
  };

  // Jump to specific page in Page Breakdown view
  const handleInspectPageBreakdown = (pageNumber: number) => {
    setSelectedBreakdownPage(pageNumber);
    setActiveTab('extraction-details');
  };

  // =========================================================================
  // AI GENERATION HANDLERS
  // =========================================================================

  const handleQuickNotesGenerate = async (type: NoteType) => {
    if (!doc) return;
    setNoteType(type);
    await triggerNotesGeneration(type, true, 1, doc.pageCount || 1, customFocus);
  };

  const handleQuickSummaryGenerate = async (type: SummaryType = 'short') => {
    if (!doc) return;
    setSummaryType(type);
    await triggerSummaryGeneration(type, true, 1, doc.pageCount || 1);
  };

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

  const handleCopyContent = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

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
      } else if (itemToDelete.type === 'mindmap') {
        await aiApi.deleteMindMap(itemToDelete.id);
        const filtered = mindMaps.filter((m) => m._id !== itemToDelete.id);
        setMindMaps(filtered);
        if (selectedMindMap?._id === itemToDelete.id) {
          setSelectedMindMap(filtered.length > 0 ? filtered[0] : null);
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

  // Convert notes/summaries into normalized sidebar items
  const notesSidebarItems: ResourceListItem[] = notes.map((n) => ({
    id: n._id,
    title: n.title,
    typeLabel: n.noteType,
    createdAt: n.createdAt,
    citedPageCount: n.pageReferences ? n.pageReferences.length : 0,
  }));

  const summariesSidebarItems: ResourceListItem[] = summaries.map((s) => ({
    id: s._id,
    title: s.title,
    typeLabel: s.summaryType,
    createdAt: s.createdAt,
    citedPageCount: s.pageReferences ? s.pageReferences.length : 0,
  }));

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6 animate-in fade-in duration-150"
    >
      <div
        className="bg-white rounded-2xl w-full max-w-7xl shadow-2xl border border-slate-200/90 overflow-hidden relative flex flex-col h-[94vh] max-h-[960px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. COMPACT DOCUMENT HEADER */}
        <DocumentWorkspaceHeader
          document={doc}
          formatFileSize={formatFileSize}
          formatDate={formatDate}
          onDownload={handleDownloadOriginal}
          onDeleteRequest={() =>
            setItemToDelete({
              type: 'document',
              id: doc._id,
              title: doc.originalFileName,
            })
          }
          onClose={onClose}
        />

        {/* 2. WORKSPACE NAVIGATION */}
        <WorkspaceNavigation
          activeTab={activeTab}
          onTabChange={setActiveTab}
          notesCount={notes.length}
          summariesCount={summaries.length}
          quizzesCount={quizzes.length}
          mindMapsCount={mindMaps.length}
          flashcardsCount={flashcards.length}
          pageCount={doc.pageCount}
        />

        {/* 3. AI ACTION TOOLBAR */}
        <AIGenerationToolbar
          activeTab={activeTab}
          pageCount={doc.pageCount || 1}
          isGenerating={isGenerating}
          activeJob={activeJob}
          generationMessage={generationMessage}
          generationError={generationError}
          onDismissError={() => setGenerationError(null)}
          onQuickNotesGenerate={handleQuickNotesGenerate}
          onQuickSummaryGenerate={handleQuickSummaryGenerate}
          onOpenQuizModal={() => setShowQuizModal(true)}
          showAdvancedConfig={showAdvancedConfig}
          onToggleAdvancedConfig={() => setShowAdvancedConfig((prev) => !prev)}
          noteType={noteType}
          onNoteTypeChange={setNoteType}
          notesAllPages={notesAllPages}
          onNotesAllPagesChange={setNotesAllPages}
          notesStartPage={notesStartPage}
          onNotesStartPageChange={setNotesStartPage}
          notesEndPage={notesEndPage}
          onNotesEndPageChange={setNotesEndPage}
          customFocus={customFocus}
          onCustomFocusChange={setCustomFocus}
          onRunCustomNotes={() =>
            triggerNotesGeneration(
              noteType,
              notesAllPages,
              notesStartPage,
              notesEndPage,
              customFocus
            )
          }
          summaryType={summaryType}
          onSummaryTypeChange={setSummaryType}
          summaryAllPages={summaryAllPages}
          onSummaryAllPagesChange={setSummaryAllPages}
          summaryStartPage={summaryStartPage}
          onSummaryStartPageChange={setSummaryStartPage}
          summaryEndPage={summaryEndPage}
          onSummaryEndPageChange={setSummaryEndPage}
          onRunCustomSummary={() =>
            triggerSummaryGeneration(
              summaryType,
              summaryAllPages,
              summaryStartPage,
              summaryEndPage
            )
          }
        />

        {/* 4. MAIN WORKSPACE VIEWPORTS */}
        <div className="flex-1 min-h-0 bg-slate-50/50 flex flex-col overflow-hidden">
          {/* VIEWPORT 1: AI NOTES (Split View: Sidebar + Viewer) */}
          {activeTab === 'notes' && (
            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
              <GeneratedResourceSidebar
                resourceKind="notes"
                items={notesSidebarItems}
                selectedId={selectedNote?._id || null}
                loading={loadingNotes}
                isGenerating={isGenerating}
                onSelect={(id) => {
                  const found = notes.find((n) => n._id === id);
                  if (found) {
                    setSelectedNote(found);
                    setIsEditingNote(false);
                  }
                }}
                onQuickCreate={() => handleQuickNotesGenerate('detailed')}
                formatDate={formatDate}
              />

              <GeneratedContentViewer
                mode="notes"
                documentName={doc.originalFileName}
                totalDocumentPages={doc.pageCount || 1}
                pageMetadata={detailedDoc?.pageMetadata}
                selectedNote={selectedNote}
                selectedSummary={null}
                isEditingNote={isEditingNote}
                editTitle={editTitle}
                editContent={editContent}
                isSavingEdit={isSavingEdit}
                onStartEditNote={handleStartEditNote}
                onCancelEditNote={() => setIsEditingNote(false)}
                onSaveEditNote={handleSaveEditNote}
                onEditTitleChange={setEditTitle}
                onEditContentChange={setEditContent}
                copiedText={copiedText}
                onCopyContent={handleCopyContent}
                onRequestDelete={(item) =>
                  setItemToDelete({
                    type: item.type,
                    id: item.id,
                    title: item.title,
                  })
                }
                onOpenPdfPage={handleOpenPdfPage}
                onInspectPageBreakdown={handleInspectPageBreakdown}
                isGenerating={isGenerating}
                onQuickCreate={() => handleQuickNotesGenerate('detailed')}
                formatDate={formatDate}
              />
            </div>
          )}

          {/* VIEWPORT 2: AI SUMMARIES (Split View: Sidebar + Viewer) */}
          {activeTab === 'summaries' && (
            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
              <GeneratedResourceSidebar
                resourceKind="summaries"
                items={summariesSidebarItems}
                selectedId={selectedSummary?._id || null}
                loading={loadingSummaries}
                isGenerating={isGenerating}
                onSelect={(id) => {
                  const found = summaries.find((s) => s._id === id);
                  if (found) {
                    setSelectedSummary(found);
                  }
                }}
                onQuickCreate={() => handleQuickSummaryGenerate('short')}
                formatDate={formatDate}
              />

              <GeneratedContentViewer
                mode="summaries"
                documentName={doc.originalFileName}
                totalDocumentPages={doc.pageCount || 1}
                pageMetadata={detailedDoc?.pageMetadata}
                selectedNote={null}
                selectedSummary={selectedSummary}
                isEditingNote={false}
                editTitle=""
                editContent=""
                isSavingEdit={false}
                onStartEditNote={() => {}}
                onCancelEditNote={() => {}}
                onSaveEditNote={() => {}}
                onEditTitleChange={() => {}}
                onEditContentChange={() => {}}
                copiedText={copiedText}
                onCopyContent={handleCopyContent}
                onRequestDelete={(item) =>
                  setItemToDelete({
                    type: item.type,
                    id: item.id,
                    title: item.title,
                  })
                }
                onOpenPdfPage={handleOpenPdfPage}
                onInspectPageBreakdown={handleInspectPageBreakdown}
                isGenerating={isGenerating}
                onQuickCreate={() => handleQuickSummaryGenerate('short')}
                formatDate={formatDate}
              />
            </div>
          )}

          {/* VIEWPORT 3: PRACTICE QUIZZES */}
          {activeTab === 'quizzes' && (
            <div className="flex-1 bg-[#F8F7FC] overflow-hidden flex flex-col">
              {activeWorkspaceQuiz ? (
                <div className="flex-1 flex flex-col h-full overflow-hidden p-4 sm:p-6">
                  <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveWorkspaceQuiz(null);
                        setActiveWorkspaceQuizResult(null);
                        setIsWorkspaceQuizRetake(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors cursor-pointer shadow-2xs"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Exit Quiz to Document</span>
                    </button>
                    <span className="text-xs font-bold text-slate-600 truncate max-w-sm">
                      {activeWorkspaceQuiz.title}
                    </span>
                  </div>
                  <div className="flex-1 overflow-y-auto">
                    {activeWorkspaceQuizResult ? (
                      <QuizResults
                        quiz={activeWorkspaceQuiz}
                        attempt={activeWorkspaceQuizResult.attempt}
                        questions={activeWorkspaceQuizResult.questions}
                        onRetake={() => {
                          setIsWorkspaceQuizRetake(true);
                          setActiveWorkspaceQuizResult(null);
                        }}
                        onGenerateAnother={() => {
                          setActiveWorkspaceQuiz(null);
                          setActiveWorkspaceQuizResult(null);
                          setIsWorkspaceQuizRetake(false);
                          setShowQuizModal(true);
                        }}
                        onBackToList={() => {
                          setActiveWorkspaceQuiz(null);
                          setActiveWorkspaceQuizResult(null);
                          setIsWorkspaceQuizRetake(false);
                        }}
                        onNavigateToPage={handleOpenPdfPage}
                      />
                    ) : (
                      <QuizPlayer
                        quiz={activeWorkspaceQuiz}
                        isRetake={isWorkspaceQuizRetake}
                        onExit={() => {
                          setActiveWorkspaceQuiz(null);
                          setIsWorkspaceQuizRetake(false);
                        }}
                        onComplete={(res) => {
                          setActiveWorkspaceQuizResult(res);
                          setIsWorkspaceQuizRetake(false);
                          // Refresh quizzes list in workspace
                          aiApi.listQuizzes(doc._id).then(setQuizzes).catch(console.error);
                        }}
                        onNavigateToPage={handleOpenPdfPage}
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex-1 bg-white overflow-y-auto p-5 sm:p-7">
                  <div className="max-w-5xl mx-auto space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                      <div className="space-y-0.5">
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                          <GraduationCap className="w-4 h-4 text-brand-600" />
                          <span>Document Practice Quizzes</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Grounded 4-option multiple choice questions with server-side validation and timer tracking.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowQuizModal(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer shadow-2xs self-start sm:self-center"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Generate New Quiz</span>
                      </button>
                    </div>

                    {loadingQuizzes ? (
                      <div className="py-16 text-center space-y-2">
                        <RefreshCw className="w-6 h-6 text-brand-600 animate-spin mx-auto" />
                        <p className="text-xs font-medium text-slate-500">Loading document quizzes...</p>
                      </div>
                    ) : quizzes.length === 0 ? (
                      <div className="py-16 text-center space-y-3 max-w-md mx-auto">
                        <div className="w-11 h-11 rounded-xl bg-brand-50 border border-brand-200/80 text-brand-600 flex items-center justify-center mx-auto">
                          <GraduationCap className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-sm font-semibold text-slate-900">No practice quizzes yet</h4>
                          <p className="text-xs text-slate-500 leading-relaxed">
                            Generate an instant quiz directly from this PDF. Practice questions are strictly grounded in your document with detailed explanations.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowQuizModal(true)}
                          className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer shadow-2xs"
                        >
                          Generate First Quiz
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {quizzes.map((q) => {
                          const hasAttempts = q.totalAttemptsCount > 0;
                          return (
                            <div
                              key={q._id}
                              className="p-4 sm:p-5 rounded-xl border border-slate-200/90 bg-white hover:border-brand-300 hover:shadow-2xs transition-all flex flex-col justify-between space-y-4"
                            >
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="capitalize font-semibold text-brand-700 px-2 py-0.5 rounded-md bg-brand-50 border border-brand-200/60">
                                    {q.difficulty} • {q.numQuestions} MCQs
                                  </span>
                                  <span className="text-slate-400 font-medium">
                                    {formatDate(q.createdAt)}
                                  </span>
                                </div>

                                <h4 className="text-sm font-semibold text-slate-900 leading-snug">
                                  {q.title}
                                </h4>

                                {q.customFocus && (
                                  <div className="text-[11px] text-slate-600 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/70 truncate">
                                    🎯 Focus: <span className="font-semibold">{q.customFocus}</span>
                                  </div>
                                )}
                              </div>

                              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                                <div className="text-xs">
                                  {hasAttempts ? (
                                    <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                                      <Award className="w-3.5 h-3.5" />
                                      <span>Best: {q.highestScore}%</span>
                                      <span className="text-[10px] text-slate-400 font-normal">
                                        ({q.totalAttemptsCount} {q.totalAttemptsCount > 1 ? 'attempts' : 'attempt'})
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-slate-400">Not attempted yet</span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const { quiz: fresh } = await aiApi.getQuiz(q._id);
                                      setActiveWorkspaceQuiz(fresh);
                                      setIsWorkspaceQuizRetake(hasAttempts);
                                      setActiveWorkspaceQuizResult(null);
                                    } catch (err) {
                                      console.error('Failed to load quiz:', err);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 transition-colors cursor-pointer"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>{hasAttempts ? 'Retake' : 'Start Quiz'}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEWPORT: AI MIND MAPS */}
          {activeTab === 'mind-maps' && (
            <div className="flex-1 bg-[#F8F7FC] overflow-hidden flex flex-col">
              {selectedMindMap ? (
                <div className="flex-1 flex flex-col h-full overflow-hidden">
                  <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedMindMap(null)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>All Mind Maps</span>
                      </button>
                      <div className="h-4 w-px bg-slate-200" />
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate block">
                          {selectedMindMap.title}
                        </span>
                        <span className="text-[10px] text-slate-500 truncate block">
                          {selectedMindMap.centralTheme} • <span className="capitalize">{selectedMindMap.mapType.replace('_', ' ')}</span>
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowExportModal(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 relative overflow-hidden">
                    <InteractiveMindMapViewer
                      mindMap={selectedMindMap}
                      onNavigateToPage={handleOpenPdfPage}
                      onExportClick={() => setShowExportModal(true)}
                      className="w-full h-full"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex-1 bg-white overflow-y-auto p-5 sm:p-7">
                  <div className="max-w-5xl mx-auto space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                      <div className="space-y-0.5">
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                          <Network className="w-4 h-4 text-purple-600" />
                          <span>Document Mind Maps</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Interactive concept trees and chapter hierarchies grounded in {doc.originalFileName}.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowMindMapModal(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 transition-colors cursor-pointer shadow-2xs self-start sm:self-center"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Generate Mind Map</span>
                      </button>
                    </div>

                    {loadingMindMaps ? (
                      <div className="py-16 text-center space-y-2">
                        <RefreshCw className="w-6 h-6 text-purple-600 animate-spin mx-auto" />
                        <p className="text-xs font-medium text-slate-500">Loading document mind maps...</p>
                      </div>
                    ) : mindMaps.length === 0 ? (
                      <div className="py-16 text-center space-y-3 max-w-md mx-auto">
                        <div className="w-11 h-11 rounded-xl bg-purple-50 border border-purple-200/80 text-purple-600 flex items-center justify-center mx-auto">
                          <Network className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-sm font-semibold text-slate-900">No mind maps yet</h4>
                          <p className="text-xs text-slate-500 leading-relaxed">
                            Generate interactive visual concept hierarchies directly from this PDF. Perfect for quick chapter review and revision.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowMindMapModal(true)}
                          className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 transition-colors cursor-pointer shadow-2xs"
                        >
                          Generate First Mind Map
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {mindMaps.map((m) => (
                          <div
                            key={m._id}
                            className="p-4 sm:p-5 rounded-xl border border-slate-200/90 bg-white hover:border-purple-300 hover:shadow-2xs transition-all flex flex-col justify-between space-y-4"
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="capitalize font-semibold text-purple-700 px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200/60">
                                  {m.mapType.replace('_', ' ')} • {m.nodes?.length || 0} nodes
                                </span>
                                <span className="text-slate-400 font-medium">
                                  {formatDate(m.createdAt)}
                                </span>
                              </div>

                              <h4 className="text-sm font-semibold text-slate-900 leading-snug">
                                {m.title}
                              </h4>

                              <p className="text-xs text-slate-500 line-clamp-2">
                                {m.centralTheme}
                              </p>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedMindMap(m)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200/80 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Open Viewer</span>
                              </button>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedMindMap(m);
                                    setShowExportModal(true);
                                  }}
                                  title="Export Mind Map"
                                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setItemToDelete({
                                      type: 'mindmap',
                                      id: m._id,
                                      title: m.title,
                                    })
                                  }
                                  title="Delete Mind Map"
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEWPORT: AI FLASHCARDS */}
          {activeTab === 'flashcards' && (
            <div className="flex-1 bg-[#F8F7FC] overflow-hidden flex flex-col">
              {studySessionCards !== null ? (
                <div className="flex-1 flex flex-col h-full overflow-hidden p-4 sm:p-6">
                  <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-200">
                    <button
                      type="button"
                      onClick={() => setStudySessionCards(null)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors cursor-pointer shadow-2xs"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Exit Study Session</span>
                    </button>
                    <span className="text-xs font-bold text-slate-500">
                      Document Practice Session ({studySessionCards.length} Cards)
                    </span>
                  </div>
                  <div className="flex-1 overflow-y-auto">
                    <FlashcardStudySession
                      initialCards={studySessionCards}
                      deckName={`${doc.originalFileName.replace(/\.pdf$/i, '')} - Flashcards`}
                      onExit={() => setStudySessionCards(null)}
                      onNavigateToPage={handleOpenPdfPage}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex-1 bg-white overflow-y-auto p-5 sm:p-7">
                  <div className="max-w-5xl mx-auto space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
                      <div className="space-y-0.5">
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                          <Layers className="w-4 h-4 text-brand-600" />
                          <span>Document Flashcards</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Spaced repetition active recall cards grounded in {doc.originalFileName}.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {flashcards.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setStudySessionCards(flashcards)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/70 transition-colors cursor-pointer shadow-2xs"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Study All ({flashcards.length})</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowFlashcardModal(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer shadow-2xs"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Generate Flashcards</span>
                        </button>
                      </div>
                    </div>

                    {loadingFlashcards ? (
                      <div className="py-20 text-center space-y-3">
                        <Loader2 className="w-8 h-8 animate-spin text-brand-600 mx-auto" />
                        <p className="text-xs text-slate-500">Loading document flashcards...</p>
                      </div>
                    ) : flashcards.length === 0 ? (
                      <div className="py-16 text-center space-y-3 max-w-md mx-auto">
                        <div className="w-12 h-12 rounded-2xl bg-brand-50 border border-brand-200/80 text-brand-600 flex items-center justify-center mx-auto">
                          <Layers className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-sm font-semibold text-slate-900">No flashcards yet</h4>
                          <p className="text-xs text-slate-500 leading-relaxed">
                            Generate active recall flashcards directly from this document. Each card includes verified citations to the original PDF pages.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowFlashcardModal(true)}
                          className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer shadow-2xs"
                        >
                          Generate Flashcards
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {flashcards.map((card, idx) => (
                          <div
                            key={card._id}
                            className="p-4 sm:p-5 rounded-xl border border-slate-200/90 bg-white hover:border-brand-300 hover:shadow-2xs transition-all flex flex-col justify-between space-y-4"
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-bold text-slate-400">#{idx + 1}</span>
                                  <span className="capitalize font-semibold text-brand-700 px-2 py-0.5 rounded-md bg-brand-50 border border-brand-200/60 text-[10px]">
                                    {card.difficulty}
                                  </span>
                                  <span className="capitalize text-slate-600 text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100">
                                    {card.state}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const updated = await aiApi.updateFlashcard(card._id, {
                                        isBookmarked: !card.isBookmarked,
                                      });
                                      setFlashcards((prev) =>
                                        prev.map((c) => (c._id === card._id ? { ...c, isBookmarked: updated.isBookmarked } : c))
                                      );
                                    } catch (err) {
                                      console.error('Failed to toggle bookmark:', err);
                                    }
                                  }}
                                  className={`p-1 rounded-md border transition-colors cursor-pointer ${
                                    card.isBookmarked
                                      ? 'bg-amber-50 border-amber-200 text-amber-600'
                                      : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
                                  }`}
                                >
                                  <Bookmark className={`w-3.5 h-3.5 ${card.isBookmarked ? 'fill-amber-500' : ''}`} />
                                </button>
                              </div>

                              <div className="space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Question
                                </span>
                                <h4 className="text-xs font-semibold text-slate-900 leading-snug">
                                  {card.frontQuestion || card.question}
                                </h4>
                              </div>

                              <div className="space-y-1 pt-2 border-t border-slate-100">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                  Answer
                                </span>
                                <p className="text-xs text-slate-700 leading-relaxed line-clamp-2">
                                  {card.backAnswer || card.answer}
                                </p>
                              </div>

                              {card.pageReferences && card.pageReferences.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 pt-1">
                                  {card.pageReferences.map((pg) => (
                                    <button
                                      key={pg}
                                      type="button"
                                      onClick={() => handleOpenPdfPage(pg)}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded-md bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 transition-colors cursor-pointer"
                                    >
                                      <span>Page {pg}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                              <span>Interval: {card.intervalDays}d</span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setPreviewCard(card)}
                                  title="Interactive 3D Flip"
                                  className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setHistoryCard(card)}
                                  title="Review History"
                                  className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                                >
                                  <History className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCard(card)}
                                  title="Edit Card"
                                  className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!window.confirm('Delete this card?')) return;
                                    try {
                                      await aiApi.deleteFlashcard(card._id);
                                      setFlashcards((prev) => prev.filter((c) => c._id !== card._id));
                                    } catch (delErr) {
                                      console.error('Failed to delete card:', delErr);
                                    }
                                  }}
                                  title="Delete Card"
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEWPORT: AI TUTOR */}
          {activeTab === 'tutor' && (
            <TutorWorkspaceView
              document={doc}
              pdfBlobUrl={pdfBlobUrl}
              loadingPdfPreview={loadingPdfPreview}
              pdfPreviewError={pdfPreviewError}
              readerCurrentPage={readerCurrentPage}
              onPageChange={setReaderCurrentPage}
              onDownloadOriginal={handleDownloadOriginal}
              pageMetadata={detailedDoc?.pageMetadata}
              onOpenPdfPage={handleOpenPdfPage}
            />
          )}

          {/* VIEWPORT 4: PDF READER */}
          {activeTab === 'pdf-preview' && (
            <PDFReader
              document={doc}
              pdfBlobUrl={pdfBlobUrl}
              loading={loadingPdfPreview}
              error={pdfPreviewError}
              currentPage={readerCurrentPage}
              onPageChange={setReaderCurrentPage}
              onDownload={handleDownloadOriginal}
              pageMetadata={detailedDoc?.pageMetadata}
            />
          )}

          {/* VIEWPORT 5: PAGE BREAKDOWN */}
          {activeTab === 'extraction-details' && (
            <PageBreakdown
              document={doc}
              pageMetadata={detailedDoc?.pageMetadata || []}
              loading={loadingDocDetails}
              selectedPageNumber={selectedBreakdownPage}
              onSelectPage={setSelectedBreakdownPage}
              onOpenPdfPage={handleOpenPdfPage}
            />
          )}
        </div>

        {/* 5. ITEM DELETION CONFIRMATION DIALOG */}
        {itemToDelete && (
          <div
            role="alertdialog"
            aria-modal="true"
            className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-100"
          >
            <div
              className="bg-white rounded-2xl max-w-sm w-full shadow-2xl border border-slate-200 p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 mx-auto">
                <Trash2 className="w-5 h-5" />
              </div>

              <div className="text-center space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Delete {itemToDelete.type}?
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Are you sure you want to permanently delete &ldquo;{itemToDelete.title}&rdquo;?
                  This action cannot be undone.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setItemToDelete(null)}
                  disabled={isDeleting}
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                >
                  {isDeleting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Delete</span>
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

        {/* Mind Map Generator Modal preselected for this document */}
        <MindMapGeneratorModal
          documents={[doc]}
          preselectedDocId={doc._id}
          isOpen={showMindMapModal}
          onClose={() => setShowMindMapModal(false)}
          onSuccess={(created) => {
            setMindMaps((prev) => [created, ...prev]);
            setSelectedMindMap(created);
            setActiveTab('mind-maps');
          }}
        />

        {/* Mind Map Export Modal */}
        <MindMapExportModal
          mindMap={selectedMindMap}
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
        />

        {/* Flashcard Generator Modal */}
        {showFlashcardModal && (
          <FlashcardGeneratorModal
            documents={[doc]}
            preselectedDocId={doc._id}
            preselectedDeckName={`${doc.originalFileName.replace(/\.pdf$/i, '')} - Flashcards`}
            isOpen={showFlashcardModal}
            onClose={() => setShowFlashcardModal(false)}
            onSuccess={async () => {
              try {
                const refreshed = await aiApi.listFlashcards({ documentId: doc._id });
                setFlashcards(refreshed);
                setActiveTab('flashcards');
              } catch (err) {
                console.error('Failed to reload flashcards:', err);
              }
            }}
          />
        )}

        {/* Flashcard Edit Modal */}
        {editingCard && (
          <FlashcardEditModal
            card={editingCard}
            isOpen={Boolean(editingCard)}
            onClose={() => setEditingCard(null)}
            onSave={(updated) => {
              setFlashcards((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
              setEditingCard(null);
            }}
          />
        )}

        {/* Flashcard Review History Modal */}
        {historyCard && (
          <FlashcardReviewHistoryModal
            card={historyCard}
            isOpen={Boolean(historyCard)}
            onClose={() => setHistoryCard(null)}
          />
        )}

        {/* 3D Preview Modal */}
        {previewCard && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
          >
            <div className="relative w-full max-w-2xl bg-transparent">
              <div className="flex justify-end mb-2">
                <button
                  type="button"
                  onClick={() => setPreviewCard(null)}
                  className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-semibold hover:bg-slate-700 transition-colors"
                >
                  Close Preview
                </button>
              </div>
              <FlashcardViewer
                flashcard={previewCard}
                onNavigateToPage={(pg) => {
                  setPreviewCard(null);
                  handleOpenPdfPage(pg);
                }}
                onToggleBookmark={async (cardId, currentBookmarked) => {
                  try {
                    const updated = await aiApi.updateFlashcard(cardId, {
                      isBookmarked: !currentBookmarked,
                    });
                    setFlashcards((prev) =>
                      prev.map((c) => (c._id === cardId ? { ...c, isBookmarked: updated.isBookmarked } : c))
                    );
                    setPreviewCard((prev) =>
                      prev ? { ...prev, isBookmarked: updated.isBookmarked } : null
                    );
                  } catch (err) {
                    console.error('Failed to toggle bookmark:', err);
                  }
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
