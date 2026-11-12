import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export type DocumentSource = 'student_upload' | 'platform_library';
export type DocumentStatus = 'pending' | 'processing' | 'ready' | 'failed';

export interface IDocument extends MongooseDocument {
  userId?: mongoose.Types.ObjectId; // null if platform_library
  sourceType: DocumentSource;
  title: string;
  originalFileName: string;
  storagePath: string;
  fileSizeBytes: number;
  mimeType: string;
  pageCount: number;
  extractedTextLength: number;
  contentHash: string; // SHA-256 to detect duplicate uploads
  status: DocumentStatus;
  errorMessage?: string;
  examCode?: string;
  subjectCode?: string;
  topicCode?: string;
  language: 'en' | 'kn' | 'bilingual';
  isApprovedPlatformMaterial: boolean; // only true if reviewed and published by admins
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    sourceType: {
      type: String,
      enum: ['student_upload', 'platform_library'],
      default: 'student_upload',
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    originalFileName: {
      type: String,
      required: true,
    },
    storagePath: {
      type: String,
      required: true,
    },
    fileSizeBytes: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      default: 'application/pdf',
    },
    pageCount: {
      type: Number,
      default: 0,
    },
    extractedTextLength: {
      type: Number,
      default: 0,
    },
    contentHash: {
      type: String,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'ready', 'failed'],
      default: 'pending',
      index: true,
    },
    errorMessage: {
      type: String,
    },
    examCode: {
      type: String,
      index: true,
    },
    subjectCode: {
      type: String,
      index: true,
    },
    topicCode: {
      type: String,
      index: true,
    },
    language: {
      type: String,
      enum: ['en', 'kn', 'bilingual'],
      default: 'en',
    },
    isApprovedPlatformMaterial: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

documentSchema.index({ userId: 1, createdAt: -1 });

export const DocumentModel = mongoose.model<IDocument>('Document', documentSchema);

export interface IDocumentPage extends MongooseDocument {
  documentId: mongoose.Types.ObjectId;
  pageNumber: number;
  rawText: string;
  cleanedText: string;
  wordCount: number;
  tokenEstimate: number;
}

const documentPageSchema = new Schema<IDocumentPage>(
  {
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    pageNumber: {
      type: Number,
      required: true,
    },
    rawText: {
      type: String,
      required: true,
    },
    cleanedText: {
      type: String,
      required: true,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    tokenEstimate: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

documentPageSchema.index({ documentId: 1, pageNumber: 1 }, { unique: true });

export const DocumentPage = mongoose.model<IDocumentPage>('DocumentPage', documentPageSchema);
