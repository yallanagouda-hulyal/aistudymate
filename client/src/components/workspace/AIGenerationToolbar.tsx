import React from 'react';
import {
  Sparkles,
  FileText,
  BookOpen,
  GraduationCap,
  SlidersHorizontal,
  ChevronDown,
  RefreshCw,
  AlertCircle,
  X,
} from 'lucide-react';
import { NoteType, SummaryType, AIJob } from '../../types/ai';
import { WorkspaceTab } from './WorkspaceNavigation';

export interface AIGenerationToolbarProps {
  activeTab: WorkspaceTab;
  pageCount: number;
  isGenerating: boolean;
  activeJob: AIJob | null;
  generationMessage: string | null;
  generationError: string | null;
  onDismissError: () => void;

  // Quick generation handlers
  onQuickNotesGenerate: (type: NoteType) => void;
  onQuickSummaryGenerate: (type?: SummaryType) => void;
  onOpenQuizModal: () => void;

  // Custom Options state & handlers
  showAdvancedConfig: boolean;
  onToggleAdvancedConfig: () => void;
  noteType: NoteType;
  onNoteTypeChange: (type: NoteType) => void;
  notesAllPages: boolean;
  onNotesAllPagesChange: (all: boolean) => void;
  notesStartPage: number;
  onNotesStartPageChange: (page: number) => void;
  notesEndPage: number;
  onNotesEndPageChange: (page: number) => void;
  customFocus: string;
  onCustomFocusChange: (focus: string) => void;
  onRunCustomNotes: () => void;

  summaryType: SummaryType;
  onSummaryTypeChange: (type: SummaryType) => void;
  summaryAllPages: boolean;
  onSummaryAllPagesChange: (all: boolean) => void;
  summaryStartPage: number;
  onSummaryStartPageChange: (page: number) => void;
  summaryEndPage: number;
  onSummaryEndPageChange: (page: number) => void;
  onRunCustomSummary: () => void;
}

export const AIGenerationToolbar: React.FC<AIGenerationToolbarProps> = ({
  activeTab,
  pageCount,
  isGenerating,
  activeJob,
  generationMessage,
  generationError,
  onDismissError,
  onQuickNotesGenerate,
  onQuickSummaryGenerate,
  onOpenQuizModal,
  showAdvancedConfig,
  onToggleAdvancedConfig,
  noteType,
  onNoteTypeChange,
  notesAllPages,
  onNotesAllPagesChange,
  notesStartPage,
  onNotesStartPageChange,
  notesEndPage,
  onNotesEndPageChange,
  customFocus,
  onCustomFocusChange,
  onRunCustomNotes,
  summaryType,
  onSummaryTypeChange,
  summaryAllPages,
  onSummaryAllPagesChange,
  summaryStartPage,
  onSummaryStartPageChange,
  summaryEndPage,
  onSummaryEndPageChange,
  onRunCustomSummary,
}) => {
  return (
    <div className="bg-slate-50/80 border-b border-slate-200/90 px-4 sm:px-6 py-2.5 shrink-0">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        {/* Left: Primary & Secondary AI Generation Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 mr-1.5 shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-brand-600" />
            <span>Generate:</span>
          </span>

          {/* Primary Action: Detailed Notes */}
          <button
            type="button"
            onClick={() => onQuickNotesGenerate('detailed')}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer shadow-2xs shrink-0 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Detailed Notes</span>
          </button>

          {/* Secondary Note Presets */}
          <div className="inline-flex items-center rounded-lg border border-slate-200/90 bg-white p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onQuickNotesGenerate('short')}
              disabled={isGenerating}
              className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 hover:text-brand-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Short Notes
            </button>
            <div className="h-3.5 w-px bg-slate-200" />
            <button
              type="button"
              onClick={() => onQuickNotesGenerate('chapter_wise')}
              disabled={isGenerating}
              className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-700 hover:text-brand-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Chapter-wise Notes
            </button>
          </div>

          <div className="h-4 w-px bg-slate-200 mx-0.5 shrink-0 hidden sm:block" />

          {/* Secondary Resource Generators: Summary & Quiz */}
          <button
            type="button"
            onClick={() => onQuickSummaryGenerate('short')}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 hover:text-brand-700 border border-slate-200/90 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <BookOpen className="w-3.5 h-3.5 text-slate-400" />
            <span>Generate Summary</span>
          </button>

          <button
            type="button"
            onClick={onOpenQuizModal}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 hover:text-brand-700 border border-slate-200/90 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
            <span>Generate Quiz</span>
          </button>
        </div>

        {/* Right: Custom Options Toggle */}
        <div className="flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onToggleAdvancedConfig}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              showAdvancedConfig
                ? 'bg-brand-50 text-brand-700 border-brand-200'
                : 'bg-white text-slate-600 hover:text-slate-900 border-slate-200/90 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Custom Options</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                showAdvancedConfig ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Collapsible Custom Options Drawer */}
      {showAdvancedConfig && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end animate-in fade-in duration-150">
          {activeTab === 'summaries' ? (
            <>
              <div className="sm:col-span-4">
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Summary Format
                </label>
                <select
                  value={summaryType}
                  onChange={(e) => onSummaryTypeChange(e.target.value as SummaryType)}
                  className="w-full text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-brand-500"
                >
                  <option value="short">Short Summary (Fast Reading)</option>
                  <option value="detailed">Detailed Comprehensive Summary</option>
                  <option value="key_takeaways">Key Takeaways Only</option>
                  <option value="revision">High-Speed Exam Revision</option>
                </select>
              </div>

              <div className="sm:col-span-5">
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Page Scope
                </label>
                <div className="flex items-center gap-2.5 h-[30px]">
                  <label className="inline-flex items-center text-xs text-slate-700 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={summaryAllPages}
                      onChange={(e) => onSummaryAllPagesChange(e.target.checked)}
                      className="rounded text-brand-600 focus:ring-brand-500 mr-1.5"
                    />
                    <span>All pages (1–{pageCount})</span>
                  </label>
                  {!summaryAllPages && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <input
                        type="number"
                        min={1}
                        max={summaryEndPage}
                        value={summaryStartPage}
                        onChange={(e) => onSummaryStartPageChange(Number(e.target.value))}
                        className="w-14 px-2 py-1 border border-slate-200 rounded-lg bg-white text-center text-xs"
                      />
                      <span className="text-slate-400">to</span>
                      <input
                        type="number"
                        min={summaryStartPage}
                        max={pageCount}
                        value={summaryEndPage}
                        onChange={(e) => onSummaryEndPageChange(Number(e.target.value))}
                        className="w-14 px-2 py-1 border border-slate-200 rounded-lg bg-white text-center text-xs"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="sm:col-span-3">
                <button
                  type="button"
                  onClick={onRunCustomSummary}
                  disabled={isGenerating}
                  className="w-full py-1.5 px-3 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Run Summary</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="sm:col-span-3">
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Notes Format
                </label>
                <select
                  value={noteType}
                  onChange={(e) => onNoteTypeChange(e.target.value as NoteType)}
                  className="w-full text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-brand-500"
                >
                  <option value="detailed">Detailed Notes (Full Coverage)</option>
                  <option value="short">Short Notes (Quick Review)</option>
                  <option value="chapter_wise">Chapter-wise Structured</option>
                  <option value="key_points">High-Yield Key Points Only</option>
                  <option value="definitions">Glossary & Definitions Only</option>
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Page Scope
                </label>
                <div className="flex items-center gap-2.5 h-[30px]">
                  <label className="inline-flex items-center text-xs text-slate-700 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={notesAllPages}
                      onChange={(e) => onNotesAllPagesChange(e.target.checked)}
                      className="rounded text-brand-600 focus:ring-brand-500 mr-1.5"
                    />
                    <span>All pages (1–{pageCount})</span>
                  </label>
                  {!notesAllPages && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <input
                        type="number"
                        min={1}
                        max={notesEndPage}
                        value={notesStartPage}
                        onChange={(e) => onNotesStartPageChange(Number(e.target.value))}
                        className="w-14 px-2 py-1 border border-slate-200 rounded-lg bg-white text-center text-xs"
                      />
                      <span className="text-slate-400">to</span>
                      <input
                        type="number"
                        min={notesStartPage}
                        max={pageCount}
                        value={notesEndPage}
                        onChange={(e) => onNotesEndPageChange(Number(e.target.value))}
                        className="w-14 px-2 py-1 border border-slate-200 rounded-lg bg-white text-center text-xs"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="sm:col-span-5">
                <label className="text-[11px] font-medium text-slate-600 block mb-1">
                  Custom Topic Focus (Optional)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customFocus}
                    onChange={(e) => onCustomFocusChange(e.target.value)}
                    placeholder="e.g. Fundamental Rights, Key Formulas..."
                    className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:border-brand-500"
                  />
                  <button
                    type="button"
                    onClick={onRunCustomNotes}
                    disabled={isGenerating}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer shrink-0 disabled:opacity-50 inline-flex items-center gap-1"
                  >
                    <FileText className="w-3 h-3" />
                    <span>Run</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Live AI Job Progress Indicator */}
      {isGenerating && activeJob && (
        <div className="mt-2.5 px-3.5 py-2.5 rounded-lg bg-white border border-brand-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-in fade-in">
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <RefreshCw className="w-3.5 h-3.5 text-brand-600 animate-spin shrink-0" />
            <span className="font-medium text-slate-900">
              {generationMessage || `Synthesizing from document (${activeJob.status})...`}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-32 sm:w-40 bg-slate-100 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-brand-600 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(8, activeJob.progressPercentage)}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-brand-700 w-8 text-right">
              {activeJob.progressPercentage}%
            </span>
          </div>
        </div>
      )}

      {/* Generation Error Alert */}
      {generationError && (
        <div className="mt-2.5 px-3.5 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2 animate-in fade-in">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
            <span className="truncate">{generationError}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="p-0.5 text-rose-500 hover:text-rose-800 shrink-0 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
