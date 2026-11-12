import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export type NoteType = 'detailed' | 'short' | 'chapter_wise' | 'formulas_and_definitions';

export interface INote extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId;
  title: string;
  noteType: NoteType;
  examCode: string;
  subjectCode?: string;
  topicCode?: string;
  language: 'en' | 'kn';
  contentMarkdown: string;
  keyPoints: string[];
  definitions: Array<{ term: string; explanation: string }>;
  formulas: Array<{ name: string; formula: string; context?: string }>;
  sourcePageReferences: number[];
  createdAt: Date;
  updatedAt: Date;
}

const noteSchema = new Schema<INote>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', index: true },
    title: { type: String, required: true, trim: true },
    noteType: {
      type: String,
      enum: ['detailed', 'short', 'chapter_wise', 'formulas_and_definitions'],
      default: 'detailed',
    },
    examCode: { type: String, default: 'ssc', index: true },
    subjectCode: { type: String },
    topicCode: { type: String },
    language: { type: String, enum: ['en', 'kn'], default: 'en' },
    contentMarkdown: { type: String, required: true },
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
    sourcePageReferences: { type: [Number], default: [] },
  },
  { timestamps: true }
);

export const Note = mongoose.model<INote>('Note', noteSchema);

export type SummaryType = 'chapter' | 'topic' | 'quick_revision';

export interface ISummary extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId;
  title: string;
  summaryType: SummaryType;
  examCode: string;
  language: 'en' | 'kn';
  summaryText: string;
  keyTakeaways: string[];
  sourcePageReferences: number[];
  createdAt: Date;
  updatedAt: Date;
}

const summarySchema = new Schema<ISummary>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', index: true },
    title: { type: String, required: true, trim: true },
    summaryType: {
      type: String,
      enum: ['chapter', 'topic', 'quick_revision'],
      default: 'topic',
    },
    examCode: { type: String, default: 'ssc', index: true },
    language: { type: String, enum: ['en', 'kn'], default: 'en' },
    summaryText: { type: String, required: true },
    keyTakeaways: { type: [String], default: [] },
    sourcePageReferences: { type: [Number], default: [] },
  },
  { timestamps: true }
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
  userId: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId;
  title: string;
  examCode: string;
  language: 'en' | 'kn';
  nodes: IMindMapNode[];
  edges: IMindMapEdge[];
  createdAt: Date;
  updatedAt: Date;
}

const mindMapSchema = new Schema<IMindMap>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', index: true },
    title: { type: String, required: true, trim: true },
    examCode: { type: String, default: 'ssc', index: true },
    language: { type: String, enum: ['en', 'kn'], default: 'en' },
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

export const MindMap = mongoose.model<IMindMap>('MindMap', mindMapSchema);

export interface IFlashcard extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId;
  deckName: string;
  frontQuestion: string;
  backAnswer: string;
  explanation?: string;
  language: 'en' | 'kn';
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
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', index: true },
    deckName: { type: String, required: true, trim: true, index: true },
    frontQuestion: { type: String, required: true },
    backAnswer: { type: String, required: true },
    explanation: { type: String },
    language: { type: String, enum: ['en', 'kn'], default: 'en' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    intervalDays: { type: Number, default: 1 },
    easeFactor: { type: Number, default: 2.5 },
    reviewCount: { type: Number, default: 0 },
    nextReviewDate: { type: Date, default: Date.now, index: true },
    lastReviewedAt: { type: Date },
  },
  { timestamps: true }
);

export const Flashcard = mongoose.model<IFlashcard>('Flashcard', flashcardSchema);
