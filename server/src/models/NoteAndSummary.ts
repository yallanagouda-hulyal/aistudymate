import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export type NoteType =
  | 'detailed'
  | 'short'
  | 'chapter_wise'
  | 'key_points'
  | 'definitions'
  | 'formulas_and_definitions';

export interface INote extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId | null;
  sourceJobId?: mongoose.Types.ObjectId;
  title: string;
  noteType: NoteType;
  examCode: string;
  subjectCode?: string;
  topicCode?: string;
  language: 'en';
  content: string;
  contentMarkdown: string; // alias
  keyPoints: string[];
  definitions: Array<{ term: string; explanation: string }>;
  formulas: Array<{ name: string; formula: string; context?: string }>;
  pageReferences: number[];
  sourcePageReferences: number[]; // alias
  createdAt: Date;
  updatedAt: Date;
}

const noteSchema = new Schema<INote>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
      alias: 'userId',
    },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', default: null, index: true },
    sourceJobId: { type: Schema.Types.ObjectId, ref: 'AIJob', default: null },
    title: { type: String, required: true, trim: true },
    noteType: {
      type: String,
      enum: ['detailed', 'short', 'chapter_wise', 'key_points', 'definitions', 'formulas_and_definitions'],
      default: 'detailed',
    },
    examCode: { type: String, default: 'ssc', index: true },
    subjectCode: { type: String },
    topicCode: { type: String },
    language: { type: String, enum: ['en'], default: 'en' },
    content: { type: String, required: true, alias: 'contentMarkdown' },
    keyPoints: { type: [String], default: [] },
    definitions: [
      {
        term: { type: String, required: true },
        explanation: { type: String, required: true },
      },
    ],
    formulas: [
      {
        name: { type: String, required: true },
        formula: { type: String, required: true },
        context: { type: String },
      },
    ],
    pageReferences: { type: [Number], default: [], alias: 'sourcePageReferences' },
  },
  { timestamps: true }
);

noteSchema.index({ studentId: 1, createdAt: -1 });
noteSchema.index(
  { sourceJobId: 1 },
  { unique: true, partialFilterExpression: { sourceJobId: { $type: 'objectId' } } }
);

export const Note = mongoose.model<INote>('Note', noteSchema);

export type SummaryType =
  | 'short'
  | 'detailed'
  | 'key_takeaways'
  | 'revision'
  | 'chapter'
  | 'topic'
  | 'quick_revision';

export interface ISummary extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId | null;
  sourceJobId?: mongoose.Types.ObjectId;
  title: string;
  summaryType: SummaryType;
  examCode: string;
  language: 'en';
  content: string;
  summaryText: string; // alias
  keyTakeaways: string[];
  pageReferences: number[];
  sourcePageReferences: number[]; // alias
  createdAt: Date;
  updatedAt: Date;
}

const summarySchema = new Schema<ISummary>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
      alias: 'userId',
    },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', default: null, index: true },
    sourceJobId: { type: Schema.Types.ObjectId, ref: 'AIJob', default: null },
    title: { type: String, required: true, trim: true },
    summaryType: {
      type: String,
      enum: ['short', 'detailed', 'key_takeaways', 'revision', 'chapter', 'topic', 'quick_revision'],
      default: 'short',
    },
    examCode: { type: String, default: 'ssc', index: true },
    language: { type: String, enum: ['en'], default: 'en' },
    content: { type: String, required: true, alias: 'summaryText' },
    keyTakeaways: { type: [String], default: [] },
    pageReferences: { type: [Number], default: [], alias: 'sourcePageReferences' },
  },
  { timestamps: true }
);

summarySchema.index({ studentId: 1, createdAt: -1 });
summarySchema.index(
  { sourceJobId: 1 },
  { unique: true, partialFilterExpression: { sourceJobId: { $type: 'objectId' } } }
);

export const Summary = mongoose.model<ISummary>('Summary', summarySchema);

export interface IMindMapNode {
  id: string;
  label: string;
  category?: string;
  details?: string;
}

export interface IMindMapEdge {
  from: string;
  to: string;
  relationship?: string;
}

export interface IMindMap extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId | null;
  title: string;
  examCode: string;
  language: 'en';
  nodes: IMindMapNode[];
  edges: IMindMapEdge[];
  createdAt: Date;
  updatedAt: Date;
}

const mindMapSchema = new Schema<IMindMap>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
      alias: 'userId',
    },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', default: null, index: true },
    title: { type: String, required: true, trim: true },
    examCode: { type: String, default: 'ssc', index: true },
    language: { type: String, enum: ['en'], default: 'en' },
    nodes: [
      {
        id: { type: String, required: true },
        label: { type: String, required: true },
        category: { type: String },
        details: { type: String },
      },
    ],
    edges: [
      {
        from: { type: String, required: true },
        to: { type: String, required: true },
        relationship: { type: String },
      },
    ],
  },
  { timestamps: true }
);

mindMapSchema.index({ studentId: 1, createdAt: -1 });

export const MindMap = mongoose.model<IMindMap>('MindMap', mindMapSchema);

export interface IFlashcard extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId | null;
  deckName: string;
  frontQuestion: string;
  backAnswer: string;
  explanation?: string;
  language: 'en';
  difficulty: 'easy' | 'medium' | 'hard';
  intervalDays: number;
  easeFactor: number;
  reviewCount: number;
  nextReviewDate: Date;
  lastReviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const flashcardSchema = new Schema<IFlashcard>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
      alias: 'userId',
    },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', default: null, index: true },
    deckName: { type: String, required: true, trim: true, index: true },
    frontQuestion: { type: String, required: true },
    backAnswer: { type: String, required: true },
    explanation: { type: String },
    language: { type: String, enum: ['en'], default: 'en' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    intervalDays: { type: Number, default: 1 },
    easeFactor: { type: Number, default: 2.5 },
    reviewCount: { type: Number, default: 0 },
    nextReviewDate: { type: Date, default: Date.now, index: true },
    lastReviewedAt: { type: Date },
  },
  { timestamps: true }
);

flashcardSchema.index({ studentId: 1, nextReviewDate: 1 });
flashcardSchema.index({ studentId: 1, createdAt: -1 });

export const Flashcard = mongoose.model<IFlashcard>('Flashcard', flashcardSchema);
