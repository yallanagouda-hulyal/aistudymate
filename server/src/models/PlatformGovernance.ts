import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export type BookmarkItemType = 'document' | 'question' | 'note' | 'summary' | 'flashcard';

export interface IBookmark extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  itemType: BookmarkItemType;
  itemId: mongoose.Types.ObjectId;
  title: string;
  notes?: string;
  tags: string[];
  createdAt: Date;
}

const bookmarkSchema = new Schema<IBookmark>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    itemType: {
      type: String,
      enum: ['document', 'question', 'note', 'summary', 'flashcard'],
      required: true,
      index: true,
    },
    itemId: { type: Schema.Types.ObjectId, required: true, index: true },
    title: { type: String, required: true },
    notes: { type: String },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

bookmarkSchema.index({ userId: 1, itemType: 1, itemId: 1 }, { unique: true });

export const Bookmark = mongoose.model<IBookmark>('Bookmark', bookmarkSchema);

export interface ICreditTransaction extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  jobId?: mongoose.Types.ObjectId;
  action: 'quiz_generation' | 'notes_generation' | 'summary_generation' | 'mindmap_generation' | 'tutor_query' | 'beta_grant';
  creditsDelta: number;
  balanceAfter: number;
  description: string;
  createdAt: Date;
}

const creditTransactionSchema = new Schema<ICreditTransaction>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'GenerationJob' },
    action: {
      type: String,
      enum: ['quiz_generation', 'notes_generation', 'summary_generation', 'mindmap_generation', 'tutor_query', 'beta_grant'],
      required: true,
    },
    creditsDelta: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    description: { type: String, required: true },
  },
  { timestamps: true }
);

export const CreditTransaction = mongoose.model<ICreditTransaction>('CreditTransaction', creditTransactionSchema);

export interface IContentReport extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  targetType: 'question' | 'note' | 'summary' | 'material';
  targetId: mongoose.Types.ObjectId;
  reason: 'incorrect_fact' | 'translation_error' | 'wrong_answer_key' | 'poor_formatting' | 'other';
  userComments?: string;
  status: 'pending' | 'reviewed' | 'resolved';
  createdAt: Date;
}

const contentReportSchema = new Schema<IContentReport>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetType: {
      type: String,
      enum: ['question', 'note', 'summary', 'material'],
      required: true,
    },
    targetId: { type: Schema.Types.ObjectId, required: true, index: true },
    reason: {
      type: String,
      enum: ['incorrect_fact', 'translation_error', 'wrong_answer_key', 'poor_formatting', 'other'],
      required: true,
    },
    userComments: { type: String },
    status: {
      type: String,
      enum: ['pending', 'reviewed', 'resolved'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

export const ContentReport = mongoose.model<IContentReport>('ContentReport', contentReportSchema);

export interface ICurrentAffair extends MongooseDocument {
  headlineEn: string;
  headlineKn: string;
  date: Date;
  category: 'National' | 'International' | 'Karnataka' | 'Economy' | 'Science & Tech' | 'Sports';
  summaryEn: string;
  summaryKn: string;
  sourceAttribution: string; // Reliable news source
  practiceQuestionIds: mongoose.Types.ObjectId[];
  createdAt: Date;
}

const currentAffairSchema = new Schema<ICurrentAffair>(
  {
    headlineEn: { type: String, required: true },
    headlineKn: { type: String, required: true },
    date: { type: Date, required: true, index: true },
    category: {
      type: String,
      enum: ['National', 'International', 'Karnataka', 'Economy', 'Science & Tech', 'Sports'],
      required: true,
      index: true,
    },
    summaryEn: { type: String, required: true },
    summaryKn: { type: String, required: true },
    sourceAttribution: { type: String, required: true },
    practiceQuestionIds: [{ type: Schema.Types.ObjectId, ref: 'Question' }],
  },
  { timestamps: true }
);

export const CurrentAffair = mongoose.model<ICurrentAffair>('CurrentAffair', currentAffairSchema);

export interface IStudyPlan extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  targetExam: string;
  examDate?: Date;
  weeklyTargetHours: number;
  dailySchedules: Array<{
    dayOfWeek: string;
    targetSubject: string;
    targetTopics: string[];
    isCompleted: boolean;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const studyPlanSchema = new Schema<IStudyPlan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetExam: { type: String, required: true },
    examDate: { type: Date },
    weeklyTargetHours: { type: Number, default: 15 },
    dailySchedules: [
      {
        dayOfWeek: { type: String, required: true },
        targetSubject: { type: String, required: true },
        targetTopics: { type: [String], default: [] },
        isCompleted: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true }
);

export const StudyPlan = mongoose.model<IStudyPlan>('StudyPlan', studyPlanSchema);
