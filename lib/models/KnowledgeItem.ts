import mongoose, { Document, Schema } from 'mongoose';

export interface IKnowledgeItem extends Document {
  _id: mongoose.Types.ObjectId;
  chatbotId: mongoose.Types.ObjectId;
  question: string;
  answer: string;
  searchableText: string; // computed: question + answer
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const KnowledgeItemSchema = new Schema<IKnowledgeItem>({
  chatbotId: {
    type: Schema.Types.ObjectId,
    ref: 'Chatbot',
    required: true,
  },
  question: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000,
  },
  answer: {
    type: String,
    required: true,
    trim: true,
    maxlength: 5000,
  },
  searchableText: {
    type: String,
    required: true,
    index: 'text',
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 50,
  }],
}, {
  timestamps: true,
});

// Indexes
KnowledgeItemSchema.index({ chatbotId: 1, searchableText: 'text' });
KnowledgeItemSchema.index({ chatbotId: 1, updatedAt: -1 });
KnowledgeItemSchema.index({ chatbotId: 1, tags: 1 });
KnowledgeItemSchema.index({ createdAt: -1 });

// Instance methods
KnowledgeItemSchema.methods.toJSON = function() {
  const item = this.toObject();
  delete item.__v;
  delete item.searchableText; // Don't expose internal search field
  return item;
};

KnowledgeItemSchema.methods.updateSearchableText = function() {
  this.searchableText = `${this.question} ${this.answer}`.toLowerCase();
};

// Static methods
KnowledgeItemSchema.statics.findByChatbot = function(
  chatbotId: string, 
  options: { page?: number; limit?: number; search?: string; tags?: string[] } = {}
) {
  const { page = 1, limit = 20, search, tags } = options;
  const skip = (page - 1) * limit;
  
  let query: any = { chatbotId };
  
  // Add text search if provided
  if (search) {
    query.$text = { $search: search };
  }
  
  // Add tag filter if provided
  if (tags && tags.length > 0) {
    query.tags = { $in: tags };
  }
  
  const findQuery = this.find(query);
  
  // Add text score sorting if search is provided
  if (search) {
    findQuery.select({ score: { $meta: 'textScore' } });
    findQuery.sort({ score: { $meta: 'textScore' }, updatedAt: -1 });
  } else {
    findQuery.sort({ updatedAt: -1 });
  }
  
  return findQuery.skip(skip).limit(limit);
};

KnowledgeItemSchema.statics.searchByText = function(
  chatbotId: string, 
  searchText: string, 
  limit: number = 5
) {
  return this.find(
    { 
      chatbotId,
      $text: { $search: searchText }
    },
    { 
      score: { $meta: 'textScore' } 
    }
  )
  .sort({ score: { $meta: 'textScore' } })
  .limit(limit);
};

KnowledgeItemSchema.statics.countByChatbot = function(chatbotId: string) {
  return this.countDocuments({ chatbotId });
};

KnowledgeItemSchema.statics.getTagsByChatbot = function(chatbotId: string) {
  return this.distinct('tags', { chatbotId });
};

// Pre-save middleware to update searchable text
KnowledgeItemSchema.pre('save', function(next) {
  if (this.isModified('question') || this.isModified('answer')) {
    this.updateSearchableText();
  }
  next();
});

// Validation for plan limits
KnowledgeItemSchema.pre('save', async function(next) {
  if (this.isNew) {
    const Chatbot = mongoose.model('Chatbot');
    const User = mongoose.model('User');
    
    const chatbot = await Chatbot.findById(this.chatbotId).populate('ownerId');
    
    if (!chatbot) {
      return next(new Error('Chatbot not found'));
    }
    
    const user = chatbot.ownerId as any;
    
    if (user.plan === 'free') {
      const existingItems = await this.constructor.countDocuments({ chatbotId: this.chatbotId });
      if (existingItems >= 100) {
        return next(new Error('Free plan allows only 100 knowledge items'));
      }
    } else if (user.plan === 'pro') {
      const existingItems = await this.constructor.countDocuments({ chatbotId: this.chatbotId });
      if (existingItems >= 1000) {
        return next(new Error('Pro plan allows only 1000 knowledge items'));
      }
    }
  }
  next();
});

export const KnowledgeItem = mongoose.models.KnowledgeItem || mongoose.model<IKnowledgeItem>('KnowledgeItem', KnowledgeItemSchema);