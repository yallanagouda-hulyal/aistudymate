import React, { useState } from 'react';
import {
  X,
  Download,
  FileText,
  Code,
  Image as ImageIcon,
  Check,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { MindMapItem } from '../../types/ai';
import {
  exportMindMapAsMarkdown,
  exportMindMapAsJSON,
  exportMindMapAsSVG,
  exportMindMapAsPNG,
} from '../../utils/mindMapExport';

export interface MindMapExportModalProps {
  mindMap: MindMapItem | null;
  isOpen: boolean;
  onClose: () => void;
}

type ExportFormat = 'markdown' | 'json' | 'svg' | 'png';

export const MindMapExportModal: React.FC<MindMapExportModalProps> = ({
  mindMap,
  isOpen,
  onClose,
}) => {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('markdown');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportSuccess, setExportSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !mindMap) return null;

  const handleExport = async () => {
    try {
      setIsExporting(true);
      setErrorMessage(null);
      setExportSuccess(false);

      switch (selectedFormat) {
        case 'markdown':
          exportMindMapAsMarkdown(mindMap);
          break;
        case 'json':
          exportMindMapAsJSON(mindMap);
          break;
        case 'svg':
          exportMindMapAsSVG(mindMap);
          break;
        case 'png':
          await exportMindMapAsPNG(mindMap, 2);
          break;
      }

      setExportSuccess(true);
      setTimeout(() => {
        setExportSuccess(false);
        onClose();
      }, 1200);
    } catch (err: any) {
      console.error('Export error:', err);
      setErrorMessage(err?.message || 'Failed to export mind map. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const formats: Array<{
    id: ExportFormat;
    title: string;
    extension: string;
    description: string;
    icon: typeof FileText;
    badge?: string;
  }> = [
    {
      id: 'markdown',
      title: 'Markdown Outline',
      extension: '.md',
      description: 'Hierarchical study outline with source citations and concept details. Perfect for Notion, Obsidian, and markdown editors.',
      icon: FileText,
      badge: 'Recommended',
    },
    {
      id: 'png',
      title: 'High-Resolution Image',
      extension: '.png',
      description: 'Crisp 2x retina raster image with elegant typography, color-coded concept tiers, and relationship paths.',
      icon: ImageIcon,
      badge: 'Visual',
    },
    {
      id: 'svg',
      title: 'Vector Graphic',
      extension: '.svg',
      description: 'Scalable vector graphic with lossless sharpness at any dimension. Great for printing and poster revision.',
      icon: Sparkles,
    },
    {
      id: 'json',
      title: 'Structured Graph Data',
      extension: '.json',
      description: 'Raw JSON nodes and edges structure for programmatic analysis and backup.',
      icon: Code,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExporting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-purple-100 text-purple-700 rounded-lg">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 id="export-modal-title" className="text-sm font-semibold text-slate-900">
                Export AI Mind Map
              </h2>
              <p className="text-xs text-slate-500 truncate max-w-xs">
                {mindMap.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="Close export dialog"
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-600 font-medium">
            Choose an export format for your study notes and visual concept tree:
          </p>

          {/* Formats Grid */}
          <div className="grid grid-cols-1 gap-2.5">
            {formats.map((fmt) => {
              const Icon = fmt.icon;
              const isSelected = selectedFormat === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setSelectedFormat(fmt.id)}
                  className={`flex items-start gap-3.5 p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-purple-600 bg-purple-50/40 ring-1 ring-purple-600 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                      isSelected ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {fmt.title}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 bg-slate-100 text-slate-600 rounded">
                        {fmt.extension}
                      </span>
                      {fmt.badge && (
                        <span className="text-[10px] font-medium px-1.5 py-0.2 bg-purple-100 text-purple-700 rounded-full">
                          {fmt.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                      {fmt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Grounding note */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-700">Grounding Guarantee: </span>
            Exports strictly preserve verified PDF page references and never fabricate citations for ungrounded subtopics.
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-3.5 border-t border-slate-100 bg-slate-50/60">
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExport}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white rounded-lg transition-colors cursor-pointer shadow-xs ${
              exportSuccess
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-purple-600 hover:bg-purple-700'
            }`}
          >
            {isExporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Preparing Export...</span>
              </>
            ) : exportSuccess ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Downloaded!</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Download {selectedFormat.toUpperCase()}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
