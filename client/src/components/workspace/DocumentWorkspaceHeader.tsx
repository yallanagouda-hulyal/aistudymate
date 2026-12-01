import React from 'react';
import { FileText, Download, Trash2, X } from 'lucide-react';
import { DocumentItem } from '../../types/document';

export interface DocumentWorkspaceHeaderProps {
  document: DocumentItem;
  formatFileSize: (bytes?: number) => string;
  formatDate: (dateString?: string) => string;
  onDownload: () => void;
  onDeleteRequest: () => void;
  onClose: () => void;
}

export const DocumentWorkspaceHeader: React.FC<DocumentWorkspaceHeaderProps> = ({
  document: doc,
  formatFileSize,
  formatDate,
  onDownload,
  onDeleteRequest,
  onClose,
}) => {
  const statusConfig =
    doc.processingStatus === 'ready'
      ? {
          label: 'Ready',
          dotClass: 'bg-emerald-500',
          badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        }
      : doc.processingStatus === 'processing'
      ? {
          label: 'Processing',
          dotClass: 'bg-amber-500 animate-pulse',
          badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
        }
      : {
          label: doc.processingStatus || 'Failed',
          dotClass: 'bg-rose-500',
          badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
        };

  return (
    <header className="bg-white border-b border-slate-200/90 px-4 sm:px-6 py-3 shrink-0">
      <div className="flex items-center justify-between gap-3">
        {/* Left: PDF Icon + Filename + Metadata */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-brand-50 border border-brand-200/80 text-brand-700 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2
                className="text-sm sm:text-[15px] font-semibold text-slate-900 truncate"
                title={doc.originalFileName}
              >
                {doc.originalFileName}
              </h2>

              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 capitalize ${statusConfig.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotClass}`} />
                <span>{statusConfig.label}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[11px] text-slate-500">
              <span>
                {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}
              </span>
              <span className="text-slate-300">•</span>
              <span>{formatFileSize(doc.fileSize)}</span>
              <span className="text-slate-300">•</span>
              <span>Uploaded {formatDate(doc.createdAt)}</span>
            </div>
          </div>
        </div>

        {/* Right: Actions (Download, Delete, Close) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onDownload}
            title="Download Original PDF"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Download</span>
          </button>

          <button
            type="button"
            onClick={onDeleteRequest}
            title="Delete Document"
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200/70 transition-colors cursor-pointer"
            aria-label="Delete Document"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-slate-200 mx-0.5" />

          <button
            type="button"
            onClick={onClose}
            title="Close Workspace (Esc)"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close Workspace"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
