import mongoose, { Document as MongooseDocument, Schema } from 'mongoose';

export interface ITutorConversation extends MongooseDocument {
  studentId: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  title: string;
  messageCount: number;
  lastInteractionAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITutorMessageTokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ITutorMessage extends MongooseDocument {
  conversationId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  citedPages: number[];
  retrievedPageReferences: number[];
  confidence: 'high' | 'medium' | 'low';
  grounded: boolean;
  tokenUsage?: ITutorMessageTokenUsage;
  createdAt: Date;
  updatedAt: Date;
}

const tutorConversationSchema = new Schema<ITutorConversation>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
      default: 'New Study Conversation',
    },
    messageCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastInteractionAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

// Compound indexes for performant, student-isolated lookups
tutorConversationSchema.index({ studentId: 1, documentId: 1, lastInteractionAt: -1 });
tutorConversationSchema.index({ studentId: 1, _id: 1 });

const tutorMessageSchema = new Schema<ITutorMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'TutorConversation',
      required: true,
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    citedPages: {
      type: [Number],
      default: [],
    },
    retrievedPageReferences: {
      type: [Number],
      default: [],
    },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'high',
    },
    grounded: {
      type: Boolean,
      default: true,
    },
    tokenUsage: {
      promptTokens: { type: Number },
      completionTokens: { type: Number },
      totalTokens: { type: Number },
    },
  },
  { timestamps: true }
);

// Compound indexes for message pagination and student security isolation
tutorMessageSchema.index({ conversationId: 1, createdAt: 1 });
tutorMessageSchema.index({ studentId: 1, conversationId: 1 });

export const TutorConversation =
  (mongoose.models.TutorConversation as mongoose.Model<ITutorConversation>) ||
  mongoose.model<ITutorConversation>('TutorConversation', tutorConversationSchema);

export const TutorMessage =
  (mongoose.models.TutorMessage as mongoose.Model<ITutorMessage>) ||
  mongoose.model<ITutorMessage>('TutorMessage', tutorMessageSchema);
