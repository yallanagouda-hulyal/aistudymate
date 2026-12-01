import React, { useState } from 'react';
import {
  FileText,
  BookOpen,
  Sparkles,
  Edit3,
  Copy,
  Trash2,
  Save,
  CheckCircle2,
  Eye,
  Code2,
} from 'lucide-react';
import { NoteItem, SummaryItem } from '../../types/ai';
import { PageMetadata } from '../../types/document';
import { MarkdownContentRenderer } from './MarkdownContentRenderer';
import { SourceCitationPanel } from './SourceCitationPanel';

export interface GeneratedContentViewerProps {
  mode: 'notes' | 'summaries';
  documentName: string;
  totalDocumentPages: number;
  pageMetadata?: PageMetadata[];
  selectedNote: NoteItem | null;
  selectedSummary: SummaryItem | null;

  // Editing state for Notes
  isEditingNote: boolean;
  editTitle: string;
  editContent: string;
  isSavingEdit: boolean;
  onStartEditNote: (note: NoteItem) => void;
  onCancelEditNote: () => void;
  onSaveEditNote: () => void;
  onEditTitleChange: (title: string) => void;
  onEditContentChange: (content: string) => void;

  // Copy & Delete actions
  copiedText: boolean;
  onCopyContent: (text: string) => void;
  onRequestDelete: (item: { type: 'note' | 'summary'; id: string; title: string }) => void;

  // Citation navigation
  onOpenPdfPage: (pageNumber: number) => void;
  onInspectPageBreakdown: (pageNumber: number) => void;

  // Empty state quick triggers
  isGenerating: boolean;
  onQuickCreate: () => void;
  formatDate: (dateString?: string) => string;
}

export const GeneratedContentViewer: React.FC<GeneratedContentViewerProps> = ({
  mode,
  documentName,
  totalDocumentPages,
  pageMetadata,
  selectedNote,
  selectedSummary,
  isEditingNote,
  editTitle,
  editContent,
  isSavingEdit,
  onStartEditNote,
  onCancelEditNote,
  onSaveEditNote,
  onEditTitleChange,
  onEditContentChange,
  copiedText,
  onCopyContent,
  onRequestDelete,
  onOpenPdfPage,
  onInspectPageBreakdown,
  isGenerating,
  onQuickCreate,
  formatDate,
}) => {
  const [previewWhileEditing, setPreviewWhileEditing] = useState(false);

  const isNotesMode = mode === 'notes';
  const activeItem = isNotesMode ? selectedNote : selectedSummary;

  if (!activeItem) {
    return (
      <div className="flex-1 bg-white flex items-center justify-center p-8 sm:p-12">
        <div className="max-w-md text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-brand-50 border border-brand-200/80 text-brand-600 flex items-center justify-center mx-auto">
            {isNotesMode ? (
              <FileText className="w-5 h-5" />
            ) : (
              <BookOpen className="w-5 h-5" />
            )}
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            {isNotesMode ? 'Select or generate study notes' : 'Select or generate a summary'}
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            {isNotesMode
              ? 'Choose a saved note from the left sidebar or use the generation toolbar above to create structured, page-cited study notes.'
              : 'Choose a saved summary from the left sidebar or click below to synthesize an executive overview and key takeaways.'}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onQuickCreate}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isNotesMode ? 'Generate Detailed Notes' : 'Generate Summary'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const rawBodyText = isNotesMode
    ? selectedNote?.content || selectedNote?.contentMarkdown || ''
    : selectedSummary?.content || selectedSummary?.summaryText || '';

  const typeBadge = isNotesMode
    ? selectedNote?.noteType.replace(/_/g, ' ') || 'Note'
    : selectedSummary?.summaryType.replace(/_/g, ' ') || 'Summary';

  const pageReferences = isNotesMode
    ? selectedNote?.pageReferences || []
    : selectedSummary?.pageReferences || [];

  return (
    <div className="flex-1 bg-white flex flex-col min-w-0 h-full overflow-hidden">
      {/* Top Sticky Resource Header */}
      <div className="px-5 sm:px-7 py-3.5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 bg-white">
        <div className="min-w-0 flex-1 space-y-1">
          {isNotesMode && isEditingNote ? (
            <input
              type="text"
              value={editTitle}
              onChange={(e) => onEditTitleChange(e.target.value)}
              placeholder="Note title..."
              className="w-full text-sm sm:text-base font-semibold text-slate-900 border border-brand-400 rounded-lg px-2.5 py-1 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          ) : (
            <h3
              className="text-base sm:text-[17px] font-bold text-slate-900 truncate"
              title={activeItem.title}
            >
              {activeItem.title}
            </h3>
          )}

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <span className="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200/70 font-semibold capitalize">
              {typeBadge}
            </span>
            <span className="text-slate-300">•</span>
            <span>Created {formatDate(activeItem.createdAt)}</span>
            {pageReferences.length > 0 && (
              <>
                <span className="text-slate-300">•</span>
                <span>
                  {pageReferences.length} {pageReferences.length === 1 ? 'page' : 'pages'} referenced
                </span>
              </>
            )}
          </div>
        </div>

        {/* Action Toolbar: Edit, Copy, Delete */}
        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
          {isNotesMode && isEditingNote ? (
            <>
              <button
                type="button"
                onClick={() => setPreviewWhileEditing((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                {previewWhileEditing ? (
                  <>
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Edit Markdown</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onSaveEditNote}
                disabled={isSavingEdit}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingEdit ? 'Saving...' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreviewWhileEditing(false);
                  onCancelEditNote();
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              {isNotesMode && selectedNote && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewWhileEditing(false);
                    onStartEditNote(selectedNote);
                  }}
                  title="Edit Note"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200/90 transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Edit</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onCopyContent(rawBodyText)}
                title="Copy Content"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200/90 transition-colors cursor-pointer"
              >
                {copiedText ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 font-semibold">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  onRequestDelete({
                    type: isNotesMode ? 'note' : 'summary',
                    id: activeItem._id,
                    title: activeItem.title,
                  })
                }
                title={`Delete ${isNotesMode ? 'Note' : 'Summary'}`}
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200/70 transition-colors cursor-pointer"
                aria-label={`Delete ${isNotesMode ? 'Note' : 'Summary'}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Scrollable Document Canvas */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Compact Source Citation Bar */}
          <SourceCitationPanel
            documentName={documentName}
            totalDocumentPages={totalDocumentPages}
            pageReferences={pageReferences}
            pageMetadata={pageMetadata}
            onOpenPdfPage={onOpenPdfPage}
            onInspectPageBreakdown={onInspectPageBreakdown}
          />

          {/* Main Content Body (Editor or Rendered Markdown) */}
          {isNotesMode && isEditingNote ? (
            previewWhileEditing ? (
              <div className="p-5 rounded-xl border border-brand-200 bg-slate-50/40">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 mb-3">
                  Live Markdown Preview
                </div>
                <MarkdownContentRenderer
                  content={editContent}
                  onPageClick={onOpenPdfPage}
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">
                  Markdown Content
                </label>
                <textarea
                  rows={16}
                  value={editContent}
                  onChange={(e) => onEditContentChange(e.target.value)}
                  className="w-full p-4 rounded-xl border border-slate-300 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15 font-mono text-xs text-slate-800 leading-relaxed"
                />
              </div>
            )
          ) : (
            <article className="text-slate-800">
              <MarkdownContentRenderer
                content={rawBodyText}
                onPageClick={onOpenPdfPage}
              />
            </article>
          )}

          {/* Note-specific Structured Sections: Key Points, Definitions, Formulas */}
          {isNotesMode && selectedNote && !isEditingNote && (
            <>
              {selectedNote.keyPoints && selectedNote.keyPoints.length > 0 && (
                <section className="p-4 sm:p-5 rounded-xl bg-brand-50/40 border border-brand-200/80 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-brand-800 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-brand-600" />
                    <span>High-Yield Revision Points</span>
                  </h4>
                  <ul className="space-y-2 text-xs sm:text-[13.5px] text-slate-700">
                    {selectedNote.keyPoints.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-600 mt-2 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <MarkdownContentRenderer
                            content={pt}
                            onPageClick={onOpenPdfPage}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {selectedNote.definitions && selectedNote.definitions.length > 0 && (
                <section className="space-y-2.5 pt-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Key Definitions & Terminology
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedNote.definitions.map((def, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/90 space-y-1"
                      >
                        <span className="text-xs font-semibold text-slate-900 block">
                          {def.term}
                        </span>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {def.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {selectedNote.formulas && selectedNote.formulas.length > 0 && (
                <section className="space-y-2.5 pt-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Formulas & Core Principles
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedNote.formulas.map((f, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/90 space-y-1.5"
                      >
                        <span className="text-xs font-semibold text-slate-900 block">
                          {f.name}
                        </span>
                        <code className="text-xs font-mono font-semibold text-brand-700 bg-white px-2.5 py-1 rounded-md border border-slate-200 block overflow-x-auto">
                          {f.formula}
                        </code>
                        {f.context && (
                          <p className="text-[11px] text-slate-500 leading-normal">
                            {f.context}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* Summary-specific Structured Section: Key Takeaways */}
          {!isNotesMode &&
            selectedSummary &&
            selectedSummary.keyTakeaways &&
            selectedSummary.keyTakeaways.length > 0 && (
              <section className="p-4 sm:p-5 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Key Takeaways for Quick Revision</span>
                </h4>
                <ul className="space-y-2 text-xs sm:text-[13.5px] text-slate-700">
                  {selectedSummary.keyTakeaways.map((takeaway, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-2 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <MarkdownContentRenderer
                          content={takeaway}
                          onPageClick={onOpenPdfPage}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
        </div>
      </div>
    </div>
  );
};
