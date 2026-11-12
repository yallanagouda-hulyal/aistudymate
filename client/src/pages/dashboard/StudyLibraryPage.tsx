import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  UploadCloud,
  Search,
  Trash2,
  Download,
  AlertCircle,
  CheckCircle2,
  Clock,
  BookOpen,
  Layers,
  X,
  ChevronRight,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { documentApi } from '../../services/documentApi';
import { DocumentItem, PageMetadata } from '../../types/document';

export const StudyLibraryPage: React.FC = () => {
  const { language } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Document state
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Upload state
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [currentUploadingName, setCurrentUploadingName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Detail Modal state
  const [selectedDoc, setSelectedDoc] = useState<(DocumentItem & { pageMetadata?: PageMetadata[] }) | null>(null);
  const [loadingDetails, setLoadingDetails] = useState<boolean>(false);

  // Delete confirmation modal state
  const [documentToDelete, setDocumentToDelete] = useState<DocumentItem | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const docs = await documentApi.listDocuments();
      setDocuments(docs);
    } catch (err: unknown) {
      console.error('Failed to fetch documents:', err);
      setErrorMessage(
        language === 'kn'
          ? 'ದಾಖಲೆಗಳನ್ನು ಪಡೆಯಲು ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಪುಟವನ್ನು ರಿಫ್ರೆಶ್ ಮಾಡಿ.'
          : 'Failed to load study documents. Please refresh the page.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  // Format bytes to readable string
  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes === 0) return '0 KB';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  // Format date
  const formatDate = (dateString: string): string => {
    const d = new Date(dateString);
    return d.toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Handle file selection and upload
  const handleFile = async (file: File) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    // Frontend validation 1: Extension / type check
    const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
    if (!isPdf) {
      setErrorMessage(
        language === 'kn'
          ? 'ದಯವಿಟ್ಟು PDF ಫೈಲ್ ಅನ್ನು ಮಾತ್ರ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (.pdf)'
          : 'Invalid file format. Please upload a valid PDF document (.pdf).'
      );
      return;
    }

    // Frontend validation 2: Size limit (5 MB)
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage(
        language === 'kn'
          ? 'PDF ಫೈಲ್ ಗರಿಷ್ಠ 5 MB ಮಿತಿಗಿಂತ ಹೆಚ್ಚಾಗಿದೆ. ದಯವಿಟ್ಟು ಚಿಕ್ಕ ಫೈಲ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.'
          : 'File exceeds maximum allowed size of 5 MB. Please upload a smaller PDF.'
      );
      return;
    }

    try {
      setUploading(true);
      setUploadProgress(0);
      setCurrentUploadingName(file.name);

      const newDoc = await documentApi.uploadDocument(file, (progress) => {
        setUploadProgress(progress);
      });

      setSuccessMessage(
        language === 'kn'
          ? `"${file.name}" ಅನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿದೆ ಮತ್ತು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲಾಗಿದೆ!`
          : `"${file.name}" successfully uploaded and processed!`
      );

      // Add to list and clear progress
      setDocuments((prev) => [newDoc, ...prev.filter((d) => d._id !== newDoc._id)]);
    } catch (err: any) {
      console.error('Upload error:', err);
      const serverMsg =
        err?.response?.data?.error?.message ||
        (language === 'kn'
          ? 'ಫೈಲ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'Failed to process document upload. Please try again.');
      setErrorMessage(serverMsg);
    } finally {
      setUploading(false);
      setUploadProgress(0);
      setCurrentUploadingName('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  };

  // View document details
  const handleOpenDetails = async (doc: DocumentItem) => {
    try {
      setLoadingDetails(true);
      setSelectedDoc(doc);
      const detailed = await documentApi.getDocument(doc._id);
      setSelectedDoc(detailed);
    } catch (err) {
      console.error('Error fetching document details:', err);
    } finally {
      setLoadingDetails(false);
    }
  };

  // Download PDF file
  const handleDownloadFile = async (doc: DocumentItem) => {
    try {
      await documentApi.downloadDocumentFile(doc._id, doc.originalFileName);
    } catch (err) {
      console.error('Download error:', err);
      alert('Failed to download document file.');
    }
  };

  // Delete document
  const confirmDelete = async () => {
    if (!documentToDelete) return;
    try {
      setDeleting(true);
      await documentApi.deleteDocument(documentToDelete._id);
      setDocuments((prev) => prev.filter((d) => d._id !== documentToDelete._id));
      if (selectedDoc?._id === documentToDelete._id) {
        setSelectedDoc(null);
      }
      setSuccessMessage(
        language === 'kn'
          ? `"${documentToDelete.originalFileName}" ಅನ್ನು ತೆಗೆದುಹಾಕಲಾಗಿದೆ.`
          : `"${documentToDelete.originalFileName}" deleted successfully.`
      );
    } catch (err) {
      console.error('Delete error:', err);
      setErrorMessage(
        language === 'kn'
          ? 'ದಾಖಲೆಯನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Failed to delete document. Please try again.'
      );
    } finally {
      setDeleting(false);
      setDocumentToDelete(null);
    }
  };

  // Filtered documents by search
  const filteredDocuments = documents.filter((doc) =>
    doc.originalFileName.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  // Total pages across all documents
  const totalPagesCount = documents.reduce((acc, curr) => acc + (curr.pageCount || 0), 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* ========================================================= */}
      {/* 1. HEADER SECTION */}
      {/* ========================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-surface-border">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primaryPurple px-2.5 py-0.5 rounded-full bg-lavender border border-brand-200">
              {language === 'kn' ? 'ಹಂತ ೫: ಖಾಸಗಿ ಗ್ರಂಥಾಲಯ' : 'Phase 5: Secure Library'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-deepPurple tracking-tight mt-1">
            {language === 'kn' ? 'ನನ್ನ ಅಧ್ಯಯನ ಗ್ರಂಥಾಲಯ' : 'Study Material Library'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {language === 'kn'
              ? 'ನಿಮ್ಮ ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷಾ PDF ಪುಸ್ತಕಗಳು ಮತ್ತು ನೋಟ್ಸ್‌ಗಳನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಮತ್ತು ನಿರ್ವಹಿಸಿ.'
              : 'Upload and manage textbook PDFs, chapter notes, and syllabus materials for competitive exams.'}
          </p>
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-deepPurple to-primaryPurple hover:opacity-95 shadow-md shadow-primaryPurple/20 transition-all cursor-pointer disabled:opacity-50"
        >
          <UploadCloud className="w-4 h-4" />
          <span>{language === 'kn' ? 'ಹೊಸ PDF ಅಪ್‌ಲೋಡ್' : 'Upload New PDF'}</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileInputChange}
          className="hidden"
        />
      </div>

      {/* ========================================================= */}
      {/* 2. STATS OVERVIEW CARDS */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-surface-border shadow-xs flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 text-deepPurple flex items-center justify-center border border-purple-100">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{documents.length}</div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              {language === 'kn' ? 'ಒಟ್ಟು ದಾಖಲೆಗಳು' : 'Total Documents'}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-surface-border shadow-xs flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{totalPagesCount}</div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              {language === 'kn' ? 'ಹೊರತೆಗೆದ ಒಟ್ಟು ಪುಟಗಳು' : 'Total Pages Ingested'}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-surface-border shadow-xs flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-emerald-700">
              {documents.filter((d) => d.processingStatus === 'ready').length}
            </div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              {language === 'kn' ? 'AI ತಯಾರಿ ಸಿದ್ಧ' : 'Ready for AI Learning'}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 3. ALERTS & MESSAGES */}
      {/* ========================================================= */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start justify-between space-x-3 animate-in fade-in">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs sm:text-sm font-semibold">{errorMessage}</p>
              <p className="text-[11px] text-rose-700 mt-0.5">
                {language === 'kn'
                  ? 'ಸೂಚನೆ: ಕೇವಲ ಪಠ್ಯ ಆಯ್ಕೆ ಮಾಡಬಹುದಾದ PDF ಗಳನ್ನು (ಗರಿಷ್ಠ 5 MB / 25 ಪುಟಗಳು) ಬೆಂಬಲಿಸಲಾಗುತ್ತದೆ.'
                  : 'Requirement: Text-selectable PDFs up to 5 MB and 25 pages only. Scanned images are not supported.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 hover:text-rose-700 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start justify-between space-x-3 animate-in fade-in">
          <div className="flex items-center space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <p className="text-xs sm:text-sm font-semibold">{successMessage}</p>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-500 hover:text-emerald-700 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. DRAG & DROP UPLOAD ZONE */}
      {/* ========================================================= */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`relative rounded-3xl border-2 border-dashed transition-all p-8 text-center ${
          isDragging
            ? 'border-primaryPurple bg-purple-50/70 scale-[1.01]'
            : 'border-brand-200 bg-white hover:border-primaryPurple/50 hover:bg-lavender/20'
        }`}
      >
        {uploading ? (
          <div className="max-w-md mx-auto space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-lavender flex items-center justify-center mx-auto text-primaryPurple animate-pulse">
              <RefreshCw className="w-7 h-7 animate-spin" />
            </div>
            <div>
              <h3 className="text-base font-bold text-deepPurple">
                {language === 'kn' ? 'ದಾಖಲೆಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲಾಗುತ್ತಿದೆ...' : 'Processing Study Material...'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 truncate font-medium">
                {currentUploadingName}
              </p>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden border border-slate-200">
              <div
                className="bg-gradient-to-r from-deepPurple to-primaryPurple h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress || 65}%` }}
              />
            </div>
            <div className="text-[11px] font-semibold text-slate-500 flex justify-between">
              <span>{language === 'kn' ? 'ಪಠ್ಯ ಮತ್ತು ಪುಟ ಪರಿಶೀಲನೆ' : 'Extracting selectable text & metadata...'}</span>
              <span>{uploadProgress}%</span>
            </div>
          </div>
        ) : (
          <div className="max-w-xl mx-auto space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-lavender flex items-center justify-center mx-auto text-primaryPurple shadow-inner border border-brand-200">
              <UploadCloud className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-deepPurple">
                {language === 'kn' ? 'ನಿಮ್ಮ ಅಧ್ಯಯನ PDF ಅನ್ನು ಇಲ್ಲಿ ಎಳೆಯಿರಿ ಮತ್ತು ಬಿಡಿ' : 'Drag & drop your study PDF here'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                {language === 'kn'
                  ? 'ಅಥವಾ ನಿಮ್ಮ ಕಂಪ್ಯೂಟರ್‌ನಿಂದ ಫೈಲ್ ಆರಿಸಲು ಬಟನ್ ಒತ್ತಿ'
                  : 'Or click below to browse study materials from your computer'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-deepPurple bg-lavender border border-brand-200 hover:bg-brand-200 transition-all cursor-pointer shadow-xs"
            >
              <FileText className="w-4 h-4 text-primaryPurple" />
              <span>{language === 'kn' ? 'ಕಂಪ್ಯೂಟರ್‌ನಿಂದ ಬ್ರೌಸ್ ಮಾಡಿ' : 'Browse PDF File'}</span>
            </button>

            {/* Constraints Badges */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-[11px] font-semibold text-slate-500">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200">
                📄 PDF Only
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200">
                ⚡ Max 5 MB
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200">
                📖 Max 25 Pages
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200">
                🔒 Private & Encrypted
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* 5. SEARCH & DOCUMENTS LIST */}
      {/* ========================================================= */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <h2 className="text-lg font-bold text-slate-900">
              {language === 'kn' ? 'ಅಧ್ಯಯನ ಸಾಮಗ್ರಿಗಳು' : 'Your Uploaded Documents'}
            </h2>
            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
              {filteredDocuments.length}
            </span>
          </div>

          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={language === 'kn' ? 'ದಾಖಲೆಯ ಹೆಸರಿನಿಂದ ಹುಡುಕಿ...' : 'Search documents by name...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs sm:text-sm bg-white border border-surface-border focus:outline-none focus:border-primaryPurple focus:ring-2 focus:ring-primaryPurple/10 transition-all"
            />
          </div>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="bg-white rounded-3xl p-12 border border-surface-border text-center space-y-3">
            <RefreshCw className="w-6 h-6 text-primaryPurple animate-spin mx-auto" />
            <p className="text-xs font-semibold text-slate-500">
              {language === 'kn' ? 'ದಾಖಲೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...' : 'Loading your library documents...'}
            </p>
          </div>
        )}

        {/* Empty state */}
        {!loading && documents.length === 0 && (
          <div className="bg-white rounded-3xl p-12 border border-surface-border text-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-lavender flex items-center justify-center mx-auto text-primaryPurple shadow-inner border border-brand-200">
              <BookOpen className="w-8 h-8" />
            </div>
            <div className="max-w-md mx-auto">
              <h3 className="text-base font-bold text-deepPurple">
                {language === 'kn' ? 'ಯಾವುದೇ ಅಧ್ಯಯನ ಸಾಮಗ್ರಿಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಲಾಗಿಲ್ಲ' : 'No Study Materials Uploaded Yet'}
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                {language === 'kn'
                  ? 'ನಿಮ್ಮ ಮೊದಲ PDF ಪಠ್ಯಪುಸ್ತಕ ಅಥವಾ ಪರೀಕ್ಷಾ ಸಿಲಬಸ್ ಅನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡುವ ಮೂಲಕ ಪ್ರಾರಂಭಿಸಿ. ಮುಂದಿನ ಹಂತದಲ್ಲಿ AI ನೋಟ್ಸ್ ಮತ್ತು ರಸಪ್ರಶ್ನೆಗಳನ್ನು ಉತ್ಪಾದಿಸಲು ಇದು ನೆರವಾಗುತ್ತದೆ.'
                  : 'Start by uploading your first syllabus chapter or textbook PDF. You will be able to generate AI summaries, smart notes, and practice quizzes directly from these materials.'}
              </p>
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-deepPurple hover:bg-primaryPurple transition-all cursor-pointer shadow-sm"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{language === 'kn' ? 'ಮೊದಲ PDF ಅಪ್‌ಲೋಡ್ ಮಾಡಿ' : 'Upload First PDF Material'}</span>
            </button>
          </div>
        )}

        {/* No search matches */}
        {!loading && documents.length > 0 && filteredDocuments.length === 0 && (
          <div className="bg-white rounded-2xl p-8 border border-surface-border text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700">
              {language === 'kn' ? 'ಯಾವುದೇ ಫಲಿತಾಂಶಗಳು ಕಂಡುಬಂದಿಲ್ಲ' : 'No matching documents found'}
            </p>
            <p className="text-xs text-slate-400">
              {language === 'kn' ? 'ಬೇರೆ ಹುಡುಕಾಟ ಪದವನ್ನು ಪ್ರಯತ್ನಿಸಿ.' : 'Try searching with a different file name.'}
            </p>
          </div>
        )}

        {/* Documents Grid */}
        {!loading && filteredDocuments.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocuments.map((doc) => (
              <div
                key={doc._id}
                className="bg-white rounded-2xl p-5 border border-surface-border hover:border-brand-200 hover:shadow-md transition-all flex flex-col justify-between group space-y-4"
              >
                {/* Header */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-deepPurple flex items-center justify-center shrink-0 border border-purple-100 group-hover:bg-deepPurple group-hover:text-white transition-colors">
                      <FileText className="w-5 h-5" />
                    </div>

                    {/* Status Badge */}
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        doc.processingStatus === 'ready'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : doc.processingStatus === 'processing'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {doc.processingStatus === 'ready' && <CheckCircle2 className="w-3 h-3" />}
                      {doc.processingStatus === 'processing' && <Clock className="w-3 h-3" />}
                      {doc.processingStatus === 'failed' && <AlertCircle className="w-3 h-3" />}
                      <span className="capitalize">{doc.processingStatus}</span>
                    </span>
                  </div>

                  <div>
                    <h3
                      className="text-sm font-bold text-slate-900 group-hover:text-deepPurple transition-colors line-clamp-2"
                      title={doc.originalFileName}
                    >
                      {doc.originalFileName}
                    </h3>
                    <div className="flex items-center gap-2 mt-2 text-[11px] font-semibold text-slate-500">
                      <span>{doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}</span>
                      <span>•</span>
                      <span>{formatFileSize(doc.fileSize)}</span>
                      <span>•</span>
                      <span>{formatDate(doc.createdAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={() => handleOpenDetails(doc)}
                    className="inline-flex items-center space-x-1.5 text-xs font-bold text-deepPurple hover:text-primaryPurple transition-colors cursor-pointer"
                  >
                    <span>{language === 'kn' ? 'ಪುಟಗಳ ವಿವರ' : 'View Pages'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => handleDownloadFile(doc)}
                      title={language === 'kn' ? 'PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' : 'Download original PDF'}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-deepPurple hover:bg-lavender transition-all cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDocumentToDelete(doc)}
                      title={language === 'kn' ? 'ದಾಖಲೆ ಅಳಿಸಿ' : 'Delete document'}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* 6. DOCUMENT DETAILS MODAL */}
      {/* ========================================================= */}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-darkText/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
          <div
            className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-surface-border overflow-hidden relative flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-deepPurple to-primaryPurple p-6 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-3 truncate mr-4">
                <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 shrink-0">
                  <FileText className="w-5 h-5 text-brand-200" />
                </div>
                <div className="truncate">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-brand-200 block">
                    {language === 'kn' ? 'ದಾಖಲೆ ಮಾಹಿತಿ' : 'Document Ingestion Details'}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold truncate">
                    {selectedDoc.originalFileName}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setSelectedDoc(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Quick Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    {language === 'kn' ? 'ಪುಟಗಳು' : 'Total Pages'}
                  </span>
                  <span className="text-sm font-extrabold text-slate-800">
                    {selectedDoc.pageCount}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    {language === 'kn' ? 'ಫೈಲ್ ಗಾತ್ರ' : 'File Size'}
                  </span>
                  <span className="text-sm font-extrabold text-slate-800">
                    {formatFileSize(selectedDoc.fileSize)}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    {language === 'kn' ? 'ಸ್ಥಿತಿ' : 'Status'}
                  </span>
                  <span className="text-sm font-extrabold text-emerald-700 capitalize">
                    {selectedDoc.processingStatus}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    {language === 'kn' ? 'ಅಪ್‌ಲೋಡ್ ದಿನಾಂಕ' : 'Uploaded On'}
                  </span>
                  <span className="text-sm font-extrabold text-slate-800">
                    {formatDate(selectedDoc.createdAt)}
                  </span>
                </div>
              </div>

              {/* Page-by-Page Metadata Breakdown */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {language === 'kn' ? 'ಪುಟವಾರು ಪಠ್ಯ ವಿಶ್ಲೇಷಣೆ' : 'Page-by-Page Text Extraction'}
                  </h4>
                  <span className="text-[11px] font-semibold text-primaryPurple">
                    {selectedDoc.pageMetadata?.length || 0} {language === 'kn' ? 'ಪುಟಗಳು ಪತ್ತೆಯಾಗಿವೆ' : 'pages extracted'}
                  </span>
                </div>

                {loadingDetails ? (
                  <div className="p-8 text-center space-y-2">
                    <RefreshCw className="w-5 h-5 text-primaryPurple animate-spin mx-auto" />
                    <span className="text-xs text-slate-500">Loading page details...</span>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {selectedDoc.pageMetadata && selectedDoc.pageMetadata.length > 0 ? (
                      selectedDoc.pageMetadata.map((page) => (
                        <div
                          key={page.pageNumber}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-deepPurple">
                              {language === 'kn' ? `ಪುಟ ${page.pageNumber}` : `Page ${page.pageNumber}`}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              {page.wordCount} words • {page.charCount} chars
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-2 italic bg-white p-2 rounded-lg border border-slate-100">
                            &ldquo;{page.previewText || 'No text snippet available'}&rdquo;
                          </p>
                        </div>
                      ))
                    ) : (
                      <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
                        No individual page breakdown available.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Phase 6 AI Readiness Notice */}
              <div className="p-4 rounded-2xl bg-lavender/60 border border-brand-200 flex items-start space-x-3">
                <Sparkles className="w-5 h-5 text-primaryPurple shrink-0 mt-0.5" />
                <div className="text-xs">
                  <span className="font-bold text-deepPurple block">
                    {language === 'kn' ? 'ಮುಂದಿನ ಹಂತ: AI ಉತ್ಪಾದನೆ' : 'Next Phase: AI Generation'}
                  </span>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {language === 'kn'
                      ? 'ಈ ದಾಖಲೆಯು AI ನೋಟ್ಸ್, ರಸಪ್ರಶ್ನೆಗಳು ಮತ್ತು ಸಾರಾಂಶಗಳನ್ನು ರಚಿಸಲು ಸಿದ್ಧವಾಗಿದೆ. ಮುಂದಿನ ಹಂತದಲ್ಲಿ ಈ ಮಾಡ್ಯೂಲ್‌ಗಳು ಸಕ್ರಿಯಗೊಳ್ಳಲಿವೆ.'
                      : 'This document is segmented and indexed for Phase 6. AI Notes, Summaries, and Quiz Practice generators will run directly against this content.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 border-t border-surface-border flex items-center justify-between shrink-0">
              <button
                onClick={() => handleDownloadFile(selectedDoc)}
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold text-deepPurple bg-white border border-brand-200 hover:bg-lavender transition-all cursor-pointer shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>{language === 'kn' ? 'ಮೂಲ PDF ಡೌನ್‌ಲೋಡ್' : 'Download Original PDF'}</span>
              </button>

              <button
                onClick={() => setSelectedDoc(null)}
                className="px-5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                {language === 'kn' ? 'ಮುಚ್ಚಿ' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 7. DELETE CONFIRMATION MODAL */}
      {/* ========================================================= */}
      {documentToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-darkText/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div
            className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-surface-border overflow-hidden p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-lg font-bold text-slate-900">
                {language === 'kn' ? 'ದಾಖಲೆ ಅಳಿಸಲು ಖಚಿತಪಡಿಸಿ' : 'Delete Study Material?'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500">
                {language === 'kn'
                  ? `ನೀವು ನಿಜವಾಗಿಯೂ "${documentToDelete.originalFileName}" ಅನ್ನು ಅಳಿಸಲು ಬಯಸುವಿರಾ? ಇದು ಡಿಸ್ಕ್ ಮತ್ತು ಗ್ರಂಥಾಲಯದಿಂದ ಶಾಶ್ವತವಾಗಿ ತೆಗೆದುಹಾಕಲ್ಪಡುತ್ತದೆ.`
                  : `Are you sure you want to delete "${documentToDelete.originalFileName}"? This will permanently remove the file from your study vault and server storage.`}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDocumentToDelete(null)}
                disabled={deleting}
                className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                {language === 'kn' ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
              </button>

              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors cursor-pointer shadow-sm disabled:opacity-50 flex items-center justify-center space-x-1.5"
              >
                {deleting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{language === 'kn' ? 'ಅಳಿಸಿ' : 'Delete Material'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
