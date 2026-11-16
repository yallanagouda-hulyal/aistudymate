import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export interface IStudent extends MongooseDocument {
  name: string;
  email: string;
  password: string;
  preferredLanguage: 'English';
  targetExams: string[];
  subjects: string[];
  dailyStudyGoal: number; // in minutes
  onboardingCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const studentSchema = new Schema<IStudent>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    preferredLanguage: {
      type: String,
      enum: ['English'],
      default: 'English',
    },
    targetExams: {
      type: [String],
      default: [],
    },
    subjects: {
      type: [String],
      default: [],
    },
    dailyStudyGoal: {
      type: Number,
      default: 45, // default 45 minutes
      min: 10,
      max: 480,
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.password;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.password;
        return ret;
      },
    },
  }
);

// Method to return safe JSON without password
studentSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

export const Student = mongoose.model<IStudent>('Student', studentSchema);
