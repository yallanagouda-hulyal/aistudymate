import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export interface IQuestionOption {
  optionId: string;
  textEn: string;
  textKn?: string;
}

export interface IQuestion extends MongooseDocument {
  documentId?: mongoose.Types.ObjectId;
  studyPackId?: mongoose.Types.ObjectId;
  examCode: string;
  subjectCode?: string;
  topicCode?: string;
  language: 'en' | 'kn';
  questionText: string;
  options: IQuestionOption[];
  correctOptionIndex: number; // 0, 1, 2, 3 (NEVER sent to client during active quiz)
  explanation: string;
  sourcePageNumber?: number;
  sourceExcerpt?: string;
  difficulty: 'easy' | 'medium' | 'hard';
  isPreviousYearQuestion: boolean; // distinguish verified PYQ from AI-generated
  pyqExamYear?: number;
  pyqExamShift?: string;
  isAiGenerated: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const questionSchema = new Schema<IQuestion>(
  {
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', index: true },
    studyPackId: { type: Schema.Types.ObjectId, ref: 'StudyPack', index: true },
    examCode: { type: String, required: true, index: true },
    subjectCode: { type: String, index: true },
    topicCode: { type: String, index: true },
    language: { type: String, enum: ['en', 'kn'], default: 'en' },
    questionText: { type: String, required: true },
    options: [
      {
        optionId: { type: String, required: true },
        textEn: { type: String, required: true },
        textKn: { type: String },
      },
    ],
    correctOptionIndex: { type: Number, required: true },
    explanation: { type: String, required: true },
    sourcePageNumber: { type: Number },
    sourceExcerpt: { type: String },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    isPreviousYearQuestion: { type: Boolean, default: false, index: true },
    pyqExamYear: { type: Number },
    pyqExamShift: { type: String },
    isAiGenerated: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Question = mongoose.model<IQuestion>('Question', questionSchema);

export interface IStudyPack extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  documentId?: mongoose.Types.ObjectId;
  title: string;
  examCode: string;
  subjectCode?: string;
  language: 'en' | 'kn';
  questionCount: number;
  questionIds: mongoose.Types.ObjectId[];
  noteId?: mongoose.Types.ObjectId;
  summaryId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const studyPackSchema = new Schema<IStudyPack>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', index: true },
    title: { type: String, required: true, trim: true },
    examCode: { type: String, default: 'ssc', index: true },
    subjectCode: { type: String },
    language: { type: String, enum: ['en', 'kn'], default: 'en' },
    questionCount: { type: Number, default: 0 },
    questionIds: [{ type: Schema.Types.ObjectId, ref: 'Question' }],
    noteId: { type: Schema.Types.ObjectId, ref: 'Note' },
    summaryId: { type: Schema.Types.ObjectId, ref: 'Summary' },
  },
  { timestamps: true }
);

export const StudyPack = mongoose.model<IStudyPack>('StudyPack', studyPackSchema);

export { QuizAttempt, IQuizAttempt } from './Quiz.js';

export interface IQuizResponse extends MongooseDocument {
  attemptId: mongoose.Types.ObjectId;
  questionId: mongoose.Types.ObjectId;
  selectedOptionIndex?: number;
  isCorrect?: boolean;
  isMarkedForReview: boolean;
  timeSpentSeconds: number;
}

const quizResponseSchema = new Schema<IQuizResponse>(
  {
    attemptId: { type: Schema.Types.ObjectId, ref: 'QuizAttempt', required: true, index: true },
    questionId: { type: Schema.Types.ObjectId, ref: 'Question', required: true },
    selectedOptionIndex: { type: Number },
    isCorrect: { type: Boolean },
    isMarkedForReview: { type: Boolean, default: false },
    timeSpentSeconds: { type: Number, default: 0 },
  },
  { timestamps: true }
);

quizResponseSchema.index({ attemptId: 1, questionId: 1 }, { unique: true });

export const QuizResponse = mongoose.model<IQuizResponse>('QuizResponse', quizResponseSchema);
