import mongoose, { Document, Schema } from 'mongoose';

export interface IChatMessage extends Document {
  _id: mongoose.Types.ObjectId;
  chatbotId: mongoose.Types.ObjectId;
  sessionId: string;
  userMessage: string;
  botResponse: string;
  source: 'kb' | 'llm' | 'mixed';
  confidence?: number;
  fallback: boolean;
  responseTime: number; // milliseconds
  metadata?: {
    knowledgeItemIds?: mongoose.Types.ObjectId[];
    geminiTokensUsed?: number;
    userAgent?: string;
    ipAddress?: string;
  };
  createdAt: Date;
}

const ChatMessageSchema = new Schema<IChatMessage>({
  chatbotId: {
    type: Schema.Types.ObjectId,
    ref: 'Chatbot',
    required: true,
  },
  sessionId: {
    type: String,
    required: true,
  },
  userMessage: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000,
  },
  botResponse: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2000,
  },
  source: {
    type: String,
    enum: ['kb', 'llm', 'mixed'],
    required: true,
  },
  confidence: {
    type: Number,
    min: 0,
    max: 1,
  },
  fallback: {
    type: Boolean,
    default: false,
    required: true,
  },
  responseTime: {
    type: Number,
    required: true,
    min: 0,
  },
  metadata: {
    knowledgeItemIds: [{
      type: Schema.Types.ObjectId,
      ref: 'KnowledgeItem',
    }],
    geminiTokensUsed: {
      type: Number,
      min: 0,
    },
    userAgent: {
      type: String,
      maxlength: 500,
    },
    ipAddress: {
      type: String,
      maxlength: 45, // IPv6 max length
    },
  },
}, {
  timestamps: { createdAt: true, updatedAt: false }, // Only track creation time
});

// Indexes
ChatMessageSchema.index({ chatbotId: 1, createdAt: -1 });
ChatMessageSchema.index({ sessionId: 1, createdAt: -1 });
ChatMessageSchema.index({ chatbotId: 1, source: 1, createdAt: -1 });
ChatMessageSchema.index({ createdAt: -1 });

// Instance methods
ChatMessageSchema.methods.toJSON = function() {
  const message = this.toObject();
  delete message.__v;
  // Remove sensitive metadata for public responses
  if (message.metadata) {
    delete message.metadata.ipAddress;
    delete message.metadata.userAgent;
  }
  return message;
};

ChatMessageSchema.methods.toPublicJSON = function() {
  return {
    _id: this._id,
    userMessage: this.userMessage,
    botResponse: this.botResponse,
    source: this.source,
    createdAt: this.createdAt,
  };
};

// Static methods
ChatMessageSchema.statics.findByChatbot = function(
  chatbotId: string,
  options: { page?: number; limit?: number; sessionId?: string } = {}
) {
  const { page = 1, limit = 20, sessionId } = options;
  const skip = (page - 1) * limit;
  
  let query: any = { chatbotId };
  
  if (sessionId) {
    query.sessionId = sessionId;
  }
  
  return this.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('metadata.knowledgeItemIds', 'question');
};

ChatMessageSchema.statics.findBySession = function(sessionId: string) {
  return this.find({ sessionId })
    .sort({ createdAt: 1 })
    .populate('metadata.knowledgeItemIds', 'question');
};

ChatMessageSchema.statics.getRecentConversations = function(
  chatbotId: string,
  limit: number = 20
) {
  return this.aggregate([
    { $match: { chatbotId: new mongoose.Types.ObjectId(chatbotId) } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: '$sessionId',
        lastMessage: { $first: '$$ROOT' },
        messageCount: { $sum: 1 },
        firstMessageAt: { $min: '$createdAt' },
        lastMessageAt: { $max: '$createdAt' },
      }
    },
    { $sort: { lastMessageAt: -1 } },
    { $limit: limit },
  ]);
};

ChatMessageSchema.statics.getAnalytics = function(
  chatbotId: string,
  startDate: Date,
  endDate: Date
) {
  return this.aggregate([
    {
      $match: {
        chatbotId: new mongoose.Types.ObjectId(chatbotId),
        createdAt: { $gte: startDate, $lte: endDate },
      }
    },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          source: '$source',
        },
        count: { $sum: 1 },
        avgResponseTime: { $avg: '$responseTime' },
        fallbackCount: { $sum: { $cond: ['$fallback', 1, 0] } },
      }
    },
    { $sort: { '_id.date': 1 } },
  ]);
};

ChatMessageSchema.statics.countByChatbot = function(
  chatbotId: string,
  startDate?: Date,
  endDate?: Date
) {
  let query: any = { chatbotId };
  
  if (startDate && endDate) {
    query.createdAt = { $gte: startDate, $lte: endDate };
  }
  
  return this.countDocuments(query);
};

// Pre-save middleware for validation
ChatMessageSchema.pre('save', function(next) {
  // Ensure confidence is set for KB responses
  if (this.source === 'kb' && this.confidence === undefined) {
    this.confidence = 1.0; // Default high confidence for exact KB matches
  }
  
  // Ensure fallback is true for LLM responses
  if (this.source === 'llm' && !this.fallback) {
    this.fallback = true;
  }
  
  next();
});

export const ChatMessage = mongoose.models.ChatMessage || mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);