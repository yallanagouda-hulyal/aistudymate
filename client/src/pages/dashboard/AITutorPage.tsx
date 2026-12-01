import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Bot,
  Loader2,
  AlertCircle,
  FolderKanban,
} from 'lucide-react';
import { documentApi } from '../../services/documentApi';
import { DocumentItem } from '../../types/document';
import { TutorWorkspaceView } from '../../components/tutor/TutorWorkspaceView';

export const AITutorPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const documentIdParam = searchParams.get('documentId');

  // Documents state
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [loadingDocs, setLoadingDocs] = useState<boolean>(true);
  const [docsError, setDocsError] = useState<string | null>(null);

  // PDF Preview State
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const blobUrlRef = useRef<string | null>(null);

  // Load candidate's documents
  useEffect(() => {
    let isMounted = true;

    const fetchDocuments = async () => {
      try {
        setLoadingDocs(true);
        setDocsError(null);
        const docs = await documentApi.listDocuments();
        if (!isMounted) return;

        // Only include documents ready for interaction
        const readyDocs = docs.filter((d) => d.processingStatus === 'ready');
        setDocuments(readyDocs);

        // Select document from URL param or default to first
        if (readyDocs.length > 0) {
          const match = documentIdParam
            ? readyDocs.find((d) => d._id === documentIdParam)
            : null;
          setSelectedDoc(match || readyDocs[0]);
        } else {
          setSelectedDoc(null);
        }
      } catch (err: any) {
        console.error('Failed to load documents for tutor:', err);
        if (isMounted) {
          setDocsError(err.message || 'Failed to load study documents.');
        }
      } finally {
        if (isMounted) setLoadingDocs(false);
      }
    };

    fetchDocuments();

    return () => {
      isMounted = false;
    };
  }, []);

  // Update URL param when document selection changes
  const handleSelectDoc = (doc: DocumentItem) => {
    setSelectedDoc(doc);
    setSearchParams({ documentId: doc._id });
    setCurrentPage(1);
  };

  // Load PDF preview for selected document
  useEffect(() => {
    if (!selectedDoc) {
      if (blobUrlRef.current) {
        window.URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
      setPdfBlobUrl(null);
      return;
    }

    let isMounted = true;

    const loadPdfBlob = async () => {
      try {
        setLoadingPdf(true);
        setPdfError(null);
        const url = await documentApi.getPreviewBlobUrl(selectedDoc._id);
        if (!isMounted) return;

        if (blobUrlRef.current) {
          window.URL.revokeObjectURL(blobUrlRef.current);
        }
        blobUrlRef.current = url;
        setPdfBlobUrl(url);
      } catch (err: any) {
        console.error('Failed to load PDF preview in tutor page:', err);
        if (isMounted) {
          setPdfError(
            err?.response?.data?.error?.message ||
              'Unable to stream PDF preview. Citations will still function.'
          );
        }
      } finally {
        if (isMounted) setLoadingPdf(false);
      }
    };

    loadPdfBlob();

    return () => {
      isMounted = false;
    };
  }, [selectedDoc?._id]);

  // Clean up blob URL on unmount
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        window.URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  const handleDownloadOriginal = async () => {
    if (!selectedDoc) return;
    try {
      await documentApi.downloadDocumentFile(
        selectedDoc._id,
        selectedDoc.originalFileName
      );
    } catch (err) {
      console.error('Download failed:', err);
      alert('Failed to download document file.');
    }
  };

  if (loadingDocs) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] text-slate-400 space-y-3">
        <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
        <p className="text-sm font-medium text-slate-600">Loading AI Study Tutor workspace...</p>
      </div>
    );
  }

  if (docsError) {
    return (
      <div className="p-6 max-w-xl mx-auto my-12 bg-white rounded-2xl border border-rose-200 text-center space-y-4 shadow-sm">
        <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">Unable to Load Tutor</h3>
        <p className="text-xs text-slate-500">{docsError}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 transition-colors cursor-pointer"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="p-6 max-w-lg mx-auto my-16 bg-white rounded-2xl border border-slate-200 text-center space-y-5 shadow-xs">
        <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 border border-brand-200 flex items-center justify-center mx-auto shadow-inner">
          <Bot className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">No Study Documents Found</h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
            The AI Study Tutor grounds its answers in your uploaded study PDFs. Upload a syllabus, textbook, or notes in your library to start chatting.
          </p>
        </div>
        <Link
          to="/dashboard/library"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          <FolderKanban className="w-4 h-4" />
          <span>Upload PDF in My Library</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-64px)] overflow-hidden bg-slate-50">
      {/* Top Controls Bar: Document Selector & Overview */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-linear-to-tr from-brand-600 to-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold text-slate-900">
              AI Study Tutor
            </h1>
            <p className="text-[11px] text-slate-500">
              Grounded, citation-backed answers for competitive exam preparation
            </p>
          </div>
        </div>

        {/* Document Selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500 shrink-0 hidden sm:inline">
            Active PDF:
          </span>
          <div className="relative min-w-[200px] max-w-[320px]">
            <select
              value={selectedDoc?._id || ''}
              onChange={(e) => {
                const found = documents.find((d) => d._id === e.target.value);
                if (found) handleSelectDoc(found);
              }}
              className="w-full text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 pr-8 truncate focus:outline-hidden focus:ring-2 focus:ring-brand-500 cursor-pointer shadow-2xs"
            >
              {documents.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.originalFileName} ({d.pageCount}p)
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Tutor Workspace */}
      {selectedDoc && (
        <TutorWorkspaceView
          key={selectedDoc._id}
          document={selectedDoc}
          pdfBlobUrl={pdfBlobUrl}
          loadingPdfPreview={loadingPdf}
          pdfPreviewError={pdfError}
          readerCurrentPage={currentPage}
          onPageChange={setCurrentPage}
          onDownloadOriginal={handleDownloadOriginal}
          pageMetadata={selectedDoc.pageMetadata}
          onOpenPdfPage={(p) => setCurrentPage(p)}
        />
      )}
    </div>
  );
};
