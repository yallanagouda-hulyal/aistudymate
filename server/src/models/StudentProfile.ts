import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export interface IStudentProfile extends MongooseDocument {
  userId: mongoose.Types.ObjectId;
  targetExams: string[]; // e.g. ['ssc', 'railway', 'police']
  primaryExam: string;
  educationLevel?: string;
  dailyGoalMinutes: number;
  studyStreakDays: number;
  totalQuizzesCompleted: number;
  totalQuestionsAnswered: number;
  averageScorePercentage: number;
  weakTopics: Array<{
    subject: string;
    topic: string;
    accuracyPercentage: number;
    questionCount: number;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const studentProfileSchema = new Schema<IStudentProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    targetExams: {
      type: [String],
      default: ['ssc'],
    },
    primaryExam: {
      type: String,
      default: 'ssc',
      index: true,
    },
    educationLevel: {
      type: String,
      trim: true,
    },
    dailyGoalMinutes: {
      type: Number,
      default: 45,
    },
    studyStreakDays: {
      type: Number,
      default: 0,
    },
    totalQuizzesCompleted: {
      type: Number,
      default: 0,
    },
    totalQuestionsAnswered: {
      type: Number,
      default: 0,
    },
    averageScorePercentage: {
      type: Number,
      default: 0,
    },
    weakTopics: [
      {
        subject: { type: String, required: true },
        topic: { type: String, required: true },
        accuracyPercentage: { type: Number, default: 0 },
        questionCount: { type: Number, default: 0 },
      },
    ],
  },
  {
    timestamps: true,
  }
);

export const StudentProfile = mongoose.model<IStudentProfile>('StudentProfile', studentProfileSchema);
