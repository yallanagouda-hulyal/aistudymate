import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export interface IExam extends MongooseDocument {
  code: string; // 'ssc', 'railway', 'police', 'state-gov', 'defence', 'more'
  nameEn: string;
  nameKn: string;
  descriptionEn: string;
  descriptionKn: string;
  category: string;
  isActive: boolean;
  order: number;
}

const examSchema = new Schema<IExam>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    nameEn: { type: String, required: true },
    nameKn: { type: String, required: true },
    descriptionEn: { type: String, default: '' },
    descriptionKn: { type: String, default: '' },
    category: { type: String, default: 'General' },
    isActive: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Exam = mongoose.model<IExam>('Exam', examSchema);

export interface ISubject extends MongooseDocument {
  examCode: string;
  code: string;
  nameEn: string;
  nameKn: string;
  icon?: string;
  isActive: boolean;
}

const subjectSchema = new Schema<ISubject>(
  {
    examCode: { type: String, required: true, index: true },
    code: { type: String, required: true, trim: true },
    nameEn: { type: String, required: true },
    nameKn: { type: String, required: true },
    icon: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

subjectSchema.index({ examCode: 1, code: 1 }, { unique: true });

export const Subject = mongoose.model<ISubject>('Subject', subjectSchema);

export interface ITopic extends MongooseDocument {
  subjectId: mongoose.Types.ObjectId;
  examCode: string;
  code: string;
  nameEn: string;
  nameKn: string;
  isHighYield: boolean;
}

const topicSchema = new Schema<ITopic>(
  {
    subjectId: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    examCode: { type: String, required: true, index: true },
    code: { type: String, required: true, trim: true },
    nameEn: { type: String, required: true },
    nameKn: { type: String, required: true },
    isHighYield: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Topic = mongoose.model<ITopic>('Topic', topicSchema);
