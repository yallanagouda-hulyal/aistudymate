import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Search,
  Filter,
  Plus,
  Trash2,
  Download,
  Eye,
  RefreshCw,
  AlertCircle,
  FileText,
  ArrowLeft,
  X,
  Loader2,
} from 'lucide-react';
import { aiApi } from '../../services/aiApi';
import { documentApi } from '../../services/documentApi';
import { MindMapItem } from '../../types/ai';
import { DocumentItem } from '../../types/document';
import { InteractiveMindMapViewer } from '../../components/mindmap/InteractiveMindMapViewer';
import { MindMapGeneratorModal } from '../../components/mindmap/MindMapGeneratorModal';
import { MindMapExportModal } from '../../components/mindmap/MindMapExportModal';
import { PDFReader } from '../../components/workspace/PDFReader';

export const AIMindMapsPage: React.FC = () => {
  const { mindMapId } = useParams<{ mindMapId?: string }>();
  const navigate = useNavigate();

  // Primary data state
  const [mindMaps, setMindMaps] = useState<MindMapItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters & Search
  const [selectedDocFilter, setSelectedDocFilter] = useState<string>('all');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Active Mind Map Viewer Mode
  const [activeMindMap, setActiveMindMap] = useState<MindMapItem | null>(null);

  // Modals state
  const [showGeneratorModal, setShowGeneratorModal] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [mindMapToDelete, setMindMapToDelete] = useState<MindMapItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Split-Screen PDF Citation Reader Drawer
  const [showPdfDrawer, setShowPdfDrawer] = useState<boolean>(false);
  const [pdfDrawerDoc, setPdfDrawerDoc] = useState<DocumentItem | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [targetPdfPage, setTargetPdfPage] = useState<number>(1);
  const blobUrlRef = useRef<string | null>(null);

  // Load initial data
  useEffect(() => {
    loadInitialData();
  }, []);

  // Sync URL :mindMapId param
  useEffect(() => {
    if (mindMapId && mindMaps.length > 0) {
      const target = mindMaps.find((m) => m._id === mindMapId);
      if (target) {
        setActiveMindMap(target);
      }
    } else if (!mindMapId) {
      setActiveMindMap(null);
    }
  }, [mindMapId, mindMaps]);

  // Clean up PDF blob url
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        window.URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const [mapsRes, docsRes] = await Promise.all([
        aiApi.listMindMaps(),
        documentApi.listDocuments(),
      ]);
      setMindMaps(mapsRes);
      setDocuments(docsRes);

      if (mindMapId) {
        const found = mapsRes.find((m) => m._id === mindMapId);
        if (found) setActiveMindMap(found);
      }
    } catch (err: any) {
      console.error('Failed to load mind maps data:', err);
      setLoadError(
        err?.response?.data?.error?.message ||
        'Unable to load mind maps. Please check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Open PDF Reader to a specific cited page
  const handleNavigateToPage = async (pageNumber: number) => {
    if (!activeMindMap) return;

    let docId: string | null = null;
    if (typeof activeMindMap.documentId === 'string') {
      docId = activeMindMap.documentId;
    } else if (activeMindMap.documentId && typeof activeMindMap.documentId === 'object') {
      docId = (activeMindMap.documentId as any)._id;
    }

    if (!docId) return;

    const docObj = documents.find((d) => d._id === docId);
    if (!docObj) return;

    setPdfDrawerDoc(docObj);
    setTargetPdfPage(pageNumber);
    setShowPdfDrawer(true);

    if (!pdfBlobUrl || pdfDrawerDoc?._id !== docId) {
      try {
        setLoadingPdf(true);
        setPdfError(null);
        const url = await documentApi.getPreviewBlobUrl(docId);
        if (blobUrlRef.current) {
          window.URL.revokeObjectURL(blobUrlRef.current);
        }
        blobUrlRef.current = url;
        setPdfBlobUrl(url);
      } catch (err: any) {
        console.error('Failed to stream PDF preview:', err);
        setPdfError('Unable to load PDF preview in drawer.');
      } finally {
        setLoadingPdf(false);
      }
    }
  };

  // Delete Mind Map handler
  const confirmDeleteMindMap = async () => {
    if (!mindMapToDelete) return;
    try {
      setIsDeleting(true);
      await aiApi.deleteMindMap(mindMapToDelete._id);
      setMindMaps((prev) => prev.filter((m) => m._id !== mindMapToDelete._id));
      if (activeMindMap?._id === mindMapToDelete._id) {
        setActiveMindMap(null);
        navigate('/dashboard/mind-maps', { replace: true });
      }
      setMindMapToDelete(null);
    } catch (err: any) {
      console.error('Failed to delete mind map:', err);
      alert(err?.response?.data?.error?.message || 'Failed to delete mind map.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtered mind maps
  const filteredMindMaps = mindMaps.filter((map) => {
    // Document filter
    if (selectedDocFilter !== 'all') {
      const docId = typeof map.documentId === 'string' ? map.documentId : (map.documentId as any)?._id;
      if (docId !== selectedDocFilter) return false;
    }

    // Type filter
    if (selectedTypeFilter !== 'all' && map.mapType !== selectedTypeFilter) {
      return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = map.title.toLowerCase().includes(q);
      const matchTheme = map.centralTheme.toLowerCase().includes(q);
      const matchNode = (map.nodes || []).some(
        (n) => n.label.toLowerCase().includes(q) || (n.category && n.category.toLowerCase().includes(q))
      );
      if (!matchTitle && !matchTheme && !matchNode) return false;
    }

    return true;
  });

  // =========================================================================
  // VIEW MODE: ACTIVE INTERACTIVE MIND MAP VIEWER
  // =========================================================================
  if (activeMindMap) {
    const docName =
      typeof activeMindMap.documentId === 'object' && activeMindMap.documentId
        ? (activeMindMap.documentId as any).originalFileName
        : 'Document';

    return (
      <div className="flex flex-col h-[calc(100vh-4rem)] bg-[#F8F7FC] overflow-hidden">
        {/* Top Header */}
        <div className="bg-white border-b border-slate-200/90 px-4 sm:px-6 py-2.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setActiveMindMap(null);
                setShowPdfDrawer(false);
                navigate('/dashboard/mind-maps');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">All Mind Maps</span>
            </button>
            <div className="h-4 w-px bg-slate-200" />
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-slate-900 truncate">
                {activeMindMap.title}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {docName} • {activeMindMap.centralTheme} • <span className="capitalize">{activeMindMap.mapType.replace('_', ' ')}</span>
              </p>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2">
            {showPdfDrawer ? (
              <button
                type="button"
                onClick={() => setShowPdfDrawer(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Close PDF Reader</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigateToPage(1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-purple-600" />
                <span className="hidden sm:inline">Open PDF Reader</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium rounded-lg cursor-pointer shadow-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* Workspace Canvas & Optional PDF Split Drawer */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Main Interactive SVG Viewer */}
          <div className="flex-1 h-full min-w-0">
            <InteractiveMindMapViewer
              mindMap={activeMindMap}
              onNavigateToPage={handleNavigateToPage}
              onExportClick={() => setShowExportModal(true)}
              className="w-full h-full"
            />
          </div>

          {/* Right-Side PDF Split Drawer */}
          {showPdfDrawer && pdfDrawerDoc && (
            <div className="w-full md:w-[480px] lg:w-[540px] border-l border-slate-200 bg-white flex flex-col h-full shadow-xl shrink-0 z-20 animate-in slide-in-from-right duration-200">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-slate-50">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-purple-600 shrink-0" />
                  <span className="text-xs font-semibold text-slate-800 truncate">
                    {pdfDrawerDoc.originalFileName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPdfDrawer(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden">
                <PDFReader
                  document={pdfDrawerDoc}
                  pdfBlobUrl={pdfBlobUrl}
                  loading={loadingPdf}
                  error={pdfError}
                  currentPage={targetPdfPage}
                  onPageChange={(pg) => setTargetPdfPage(pg)}
                  onDownload={() => documentApi.downloadDocumentFile(pdfDrawerDoc._id, pdfDrawerDoc.originalFileName)}
                  pageMetadata={pdfDrawerDoc.pageMetadata}
                />
              </div>
            </div>
          )}
        </div>

        {/* Export Modal */}
        <MindMapExportModal
          mindMap={activeMindMap}
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW MODE: MIND MAPS LIBRARY / OVERVIEW
  // =========================================================================
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              AI Mind Maps
            </h1>
            <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-[11px] font-semibold rounded-full">
              Feature 3
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Interactive hierarchical concept trees, chapter structures, and visual knowledge graphs for competitive exams.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowGeneratorModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Generate Mind Map</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3 sm:space-y-0 sm:flex sm:items-center sm:gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search mind maps by title, central theme, or concept..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-purple-600 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Document Filter */}
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            value={selectedDocFilter}
            onChange={(e) => setSelectedDocFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-purple-600"
          >
            <option value="all">All Documents ({documents.length})</option>
            {documents.map((d) => (
              <option key={d._id} value={d._id}>
                {d.originalFileName.length > 25 ? `${d.originalFileName.slice(0, 24)}…` : d.originalFileName}
              </option>
            ))}
          </select>
        </div>

        {/* Map Type Filter */}
        <div>
          <select
            value={selectedTypeFilter}
            onChange={(e) => setSelectedTypeFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-purple-600"
          >
            <option value="all">All Map Types</option>
            <option value="chapter_wise">Chapter-Wise</option>
            <option value="topic_wise">Topic-Wise</option>
            <option value="comprehensive">Comprehensive</option>
          </select>
        </div>

        {/* Refresh */}
        <button
          type="button"
          onClick={loadInitialData}
          title="Refresh mind maps"
          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Main Content Area: Loading, Error, Empty, or Cards Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
          <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
          <p className="text-xs text-slate-500 font-medium">Loading your AI Mind Maps...</p>
        </div>
      ) : loadError ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white rounded-2xl border border-rose-200 shadow-xs space-y-3 text-center">
          <AlertCircle className="w-8 h-8 text-rose-500" />
          <p className="text-sm font-semibold text-slate-800">Failed to Load Mind Maps</p>
          <p className="text-xs text-slate-500 max-w-md">{loadError}</p>
          <button
            type="button"
            onClick={loadInitialData}
            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium rounded-xl transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </button>
        </div>
      ) : filteredMindMaps.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-slate-200/90 shadow-xs text-center space-y-4">
          <div className="p-3 bg-purple-50 text-purple-600 rounded-2xl">
            <Sparkles className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              {mindMaps.length === 0 ? 'No Mind Maps Generated Yet' : 'No Matching Mind Maps Found'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              {mindMaps.length === 0
                ? 'Generate interactive mind maps from your uploaded PDFs to visualize complex competitive exam topics.'
                : 'Try adjusting your search query or document filter to find what you are looking for.'}
            </p>
          </div>
          {mindMaps.length === 0 && (
            <button
              type="button"
              onClick={() => setShowGeneratorModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Generate Your First Mind Map</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMindMaps.map((map) => {
            const docName =
              typeof map.documentId === 'object' && map.documentId
                ? (map.documentId as any).originalFileName
                : 'Study Document';
            const nodeCount = map.nodes?.length || 0;
            const citationCount = (map.sourcePageReferences || []).length;

            return (
              <div
                key={map._id}
                className="group bg-white rounded-2xl border border-slate-200/90 hover:border-purple-300 hover:shadow-md transition-all p-5 flex flex-col justify-between space-y-4"
              >
                {/* Top Info */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 bg-purple-50 border border-purple-200 text-purple-700 text-[10px] font-semibold rounded-full capitalize">
                      {map.mapType.replace('_', ' ')}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {nodeCount} concepts
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-purple-700 transition-colors line-clamp-1">
                    {map.title}
                  </h3>

                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {map.centralTheme}
                  </p>
                </div>

                {/* Metadata & Actions */}
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1.5 truncate max-w-[170px]" title={docName}>
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{docName}</span>
                    </span>
                    {citationCount > 0 && (
                      <span className="font-mono text-[10px] text-slate-500">
                        {citationCount} pages cited
                      </span>
                    )}
                  </div>

                  {/* Card Button Actions */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMindMap(map);
                        navigate(`/dashboard/mind-maps/${map._id}`);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Open Map</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveMindMap(map);
                        setShowExportModal(true);
                      }}
                      title="Export mind map"
                      className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setMindMapToDelete(map)}
                      title="Delete mind map"
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Generator Modal */}
      <MindMapGeneratorModal
        documents={documents}
        isOpen={showGeneratorModal}
        onClose={() => setShowGeneratorModal(false)}
        onSuccess={(created) => {
          setMindMaps((prev) => [created, ...prev]);
          setActiveMindMap(created);
          navigate(`/dashboard/mind-maps/${created._id}`);
        }}
      />

      {/* Delete Confirmation Modal */}
      {mindMapToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeleting) setMindMapToDelete(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6 space-y-4 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-rose-100 text-rose-600 rounded-xl">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 id="delete-dialog-title" className="text-sm font-bold text-slate-900">
                  Delete Mind Map?
                </h3>
                <p className="text-xs text-slate-500">
                  This action is permanent and cannot be undone.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
              Are you sure you want to delete <span className="font-semibold text-slate-800">"{mindMapToDelete.title}"</span>?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setMindMapToDelete(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteMindMap}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Mind Map</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
