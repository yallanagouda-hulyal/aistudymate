import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export type ProcessingStatus = 'pending' | 'processing' | 'ready' | 'failed';

export interface IPageMetadata {
  pageNumber: number;
  wordCount: number;
  charCount: number;
  previewText: string;
}

export interface IDocument extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId; // alias for backward compatibility
  originalFileName: string;
  storedFileName: string;
  storagePath: string; // server-side private path
  fileSize: number; // in bytes
  pageCount: number;
  extractedText: string; // full selectable extracted text
  pageMetadata: IPageMetadata[];
  mimeType: string;
  processingStatus: ProcessingStatus;
  isDeleting?: boolean;
  contentHash: string; // SHA-256 for integrity and deduplication
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const pageMetadataSchema = new Schema<IPageMetadata>(
  {
    pageNumber: { type: Number, required: true },
    wordCount: { type: Number, default: 0 },
    charCount: { type: Number, default: 0 },
    previewText: { type: String, default: '' },
  },
  { _id: false }
);

const documentSchema = new Schema<IDocument>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
      alias: 'userId',
    },
    originalFileName: {
      type: String,
      required: true,
      trim: true,
    },
    storedFileName: {
      type: String,
      required: true,
      unique: true,
    },
    storagePath: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    pageCount: {
      type: Number,
      default: 0,
    },
    extractedText: {
      type: String,
      default: '',
    },
    pageMetadata: {
      type: [pageMetadataSchema],
      default: [],
    },
    mimeType: {
      type: String,
      default: 'application/pdf',
    },
    processingStatus: {
      type: String,
      enum: ['pending', 'processing', 'ready', 'failed'],
      default: 'ready',
      index: true,
    },
    isDeleting: {
      type: Boolean,
      default: false,
      index: true,
    },
    contentHash: {
      type: String,
      required: true,
      index: true,
    },
    errorMessage: {
      type: String,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.storagePath;
        delete ret.storedFileName;
        delete ret.extractedText;
        delete ret.isDeleting;
        delete ret.__v;
        return ret;
      },
    },
  }
);

documentSchema.index({ studentId: 1, createdAt: -1 });
documentSchema.index({ studentId: 1, contentHash: 1 });

export const DocumentModel = mongoose.model<IDocument>('Document', documentSchema);

// Retain DocumentPage model for page-level AI chunk queries (canonical cleanedText storage)
export interface IDocumentPage extends MongooseDocument {
  documentId: mongoose.Types.ObjectId;
  pageNumber: number;
  rawText?: string;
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
      default: '',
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
