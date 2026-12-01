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

export type MindMapType = 'chapter_wise' | 'topic_wise' | 'comprehensive';

export interface IMindMapNode {
  id: string;
  label: string;
  category?: string;
  details?: string;
  parentId?: string | null;
  level?: number;
  pageReferences?: number[];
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
  sourceJobId?: mongoose.Types.ObjectId;
  title: string;
  centralTheme: string;
  mapType: MindMapType;
  examCode: string;
  language: 'en';
  rootNodeId: string;
  nodes: IMindMapNode[];
  edges: IMindMapEdge[];
  sourcePageReferences: number[];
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
    sourceJobId: { type: Schema.Types.ObjectId, ref: 'AIJob', default: null },
    title: { type: String, required: true, trim: true },
    centralTheme: { type: String, default: '', trim: true },
    mapType: {
      type: String,
      enum: ['chapter_wise', 'topic_wise', 'comprehensive'],
      default: 'comprehensive',
      index: true,
    },
    examCode: { type: String, default: 'ssc', index: true },
    language: { type: String, enum: ['en'], default: 'en' },
    rootNodeId: { type: String, default: 'root' },
    nodes: [
      {
        id: { type: String, required: true },
        label: { type: String, required: true },
        category: { type: String },
        details: { type: String },
        parentId: { type: String, default: null },
        level: { type: Number, default: 0 },
        pageReferences: { type: [Number], default: [] },
      },
    ],
    edges: [
      {
        from: { type: String, required: true },
        to: { type: String, required: true },
        relationship: { type: String },
      },
    ],
    sourcePageReferences: { type: [Number], default: [] },
  },
  { timestamps: true }
);

mindMapSchema.index({ studentId: 1, createdAt: -1 });
mindMapSchema.index({ documentId: 1, studentId: 1 });
mindMapSchema.index(
  { sourceJobId: 1 },
  { unique: true, partialFilterExpression: { sourceJobId: { $type: 'objectId' } } }
);

export const MindMap = mongoose.model<IMindMap>('MindMap', mindMapSchema);

export type FlashcardDifficulty = 'easy' | 'medium' | 'hard';
export type FlashcardState = 'new' | 'learning' | 'review' | 'relearning';
export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';

export interface IFlashcard extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId | null;
  sourceJobId?: mongoose.Types.ObjectId | null;
  deckName: string;
  chapter?: string;
  topic?: string;
  frontQuestion: string;
  backAnswer: string;
  explanation?: string;
  language: 'en';
  difficulty: FlashcardDifficulty;
  pageReferences: number[];
  sourcePageReferences: number[];
  intervalDays: number;
  easeFactor: number;
  repetition: number;
  reviewCount: number;
  lapses: number;
  state: FlashcardState;
  nextReviewDate: Date;
  lastReviewedAt?: Date;
  lastRating?: FlashcardRating | null;
  isBookmarked: boolean;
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
    sourceJobId: { type: Schema.Types.ObjectId, ref: 'AIJob', default: null },
    deckName: { type: String, required: true, trim: true, index: true },
    chapter: { type: String, trim: true },
    topic: { type: String, trim: true },
    frontQuestion: { type: String, required: true },
    backAnswer: { type: String, required: true },
    explanation: { type: String },
    language: { type: String, enum: ['en'], default: 'en' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    pageReferences: { type: [Number], default: [] },
    sourcePageReferences: { type: [Number], default: [] },
    intervalDays: { type: Number, default: 1 },
    easeFactor: { type: Number, default: 2.5 },
    repetition: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    lapses: { type: Number, default: 0 },
    state: {
      type: String,
      enum: ['new', 'learning', 'review', 'relearning'],
      default: 'new',
    },
    nextReviewDate: { type: Date, default: Date.now, index: true },
    lastReviewedAt: { type: Date },
    lastRating: {
      type: String,
      enum: ['again', 'hard', 'good', 'easy'],
      default: null,
    },
    isBookmarked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

flashcardSchema.index({ studentId: 1, nextReviewDate: 1 });
flashcardSchema.index({ studentId: 1, createdAt: -1 });
flashcardSchema.index({ studentId: 1, deckName: 1 });
flashcardSchema.index({ studentId: 1, documentId: 1 });
flashcardSchema.index({ studentId: 1, isBookmarked: 1 });
flashcardSchema.index({ sourceJobId: 1 }, { sparse: true });

export const Flashcard = mongoose.model<IFlashcard>('Flashcard', flashcardSchema);
