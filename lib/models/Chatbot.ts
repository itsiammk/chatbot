import mongoose, { Document, Schema } from 'mongoose';
import { generateChatbotId, generateEmbedKey } from '../utils';

export interface IChatbot extends Document {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  chatbotId: string; // public ID like "cb_abc123"
  name: string;
  description: string;
  originWhitelist: string[];
  branding: {
    color: string;
    avatarUrl: string;
    botName: string;
  };
  settings: {
    fallbackThreshold: number;
    tone: 'formal' | 'casual' | 'playful';
  };
  embedKey: string; // Security key for embed validation
  embedKeyRotatedAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ChatbotSchema = new Schema<IChatbot>({
  ownerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  chatbotId: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500,
    default: '',
  },
  originWhitelist: {
    type: [{
      type: String,
      required: true,
      validate: {
        validator: function(origin: string) {
          // Allow wildcard or valid URL format
          if (origin === '*') return true;
          try {
            new URL(origin);
            return true;
          } catch {
            return false;
          }
        },
        message: 'Invalid origin format',
      },
    }],
    validate: {
      validator: function(arr: string[]) {
        return arr && arr.length > 0;
      },
      message: 'At least one origin must be specified in the whitelist',
    },
  },
  branding: {
    color: {
      type: String,
      required: true,
      default: '#3B82F6',
      validate: {
        validator: function(color: string) {
          return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color);
        },
        message: 'Invalid hex color format',
      },
    },
    avatarUrl: {
      type: String,
      default: '/default-avatar.png',
    },
    botName: {
      type: String,
      required: true,
      default: 'Assistant',
      trim: true,
      maxlength: 50,
    },
  },
  settings: {
    fallbackThreshold: {
      type: Number,
      required: true,
      default: 0.7,
      min: 0,
      max: 1,
    },
    tone: {
      type: String,
      enum: ['formal', 'casual', 'playful'],
      default: 'casual',
      required: true,
    },
  },
  embedKey: {
    type: String,
    required: true,
  },
  embedKeyRotatedAt: {
    type: Date,
    required: true,
    default: Date.now,
  },
  isActive: {
    type: Boolean,
    default: true,
    required: true,
  },
}, {
  timestamps: true,
});

// Indexes
ChatbotSchema.index({ ownerId: 1 });
ChatbotSchema.index({ chatbotId: 1 }, { unique: true });
ChatbotSchema.index({ ownerId: 1, isActive: 1 });
ChatbotSchema.index({ createdAt: -1 });

// Instance methods
ChatbotSchema.methods.toJSON = function() {
  const chatbot = this.toObject();
  delete chatbot.__v;
  return chatbot;
};

ChatbotSchema.methods.isOriginAllowed = function(origin: string): boolean {
  if (!origin) return false;
  
  const normalizedOrigin = origin.toLowerCase().replace(/\/$/, '');
  const normalizedWhitelist = this.originWhitelist.map((o: string) => 
    o.toLowerCase().replace(/\/$/, '')
  );
  
  return normalizedWhitelist.includes(normalizedOrigin) || 
         normalizedWhitelist.includes('*');
};

ChatbotSchema.methods.getPublicConfig = function() {
  return {
    chatbotId: this.chatbotId,
    botName: this.branding.botName,
    branding: {
      color: this.branding.color,
      avatarUrl: this.branding.avatarUrl,
    },
  };
};

ChatbotSchema.methods.rotateEmbedKey = function() {
  this.embedKey = generateEmbedKey();
  this.embedKeyRotatedAt = new Date();
  return this.save();
};

ChatbotSchema.methods.generateEmbedScript = function(baseUrl?: string) {
  const domain = baseUrl || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return `<script>
(function() {
  var script = document.createElement('script');
  script.src = '${domain}/embed.js';
  script.setAttribute('data-chatbot-id', '${this.chatbotId}');
  script.async = true;
  document.head.appendChild(script);
})();
</script>`;
};

ChatbotSchema.methods.isEmbedKeyValid = function(providedKey: string): boolean {
  return this.embedKey === providedKey;
};

// Static methods
ChatbotSchema.statics.findByOwner = function(ownerId: string) {
  return this.find({ ownerId }).sort({ createdAt: -1 });
};

ChatbotSchema.statics.findByChatbotId = function(chatbotId: string) {
  return this.findOne({ chatbotId });
};

ChatbotSchema.statics.findActiveByChatbotId = function(chatbotId: string) {
  return this.findOne({ chatbotId, isActive: true });
};

// Pre-save middleware
ChatbotSchema.pre('save', function(next) {
  if (this.isNew) {
    if (!this.chatbotId) {
      this.chatbotId = generateChatbotId();
    }
    if (!this.embedKey) {
      this.embedKey = generateEmbedKey();
      this.embedKeyRotatedAt = new Date();
    }
  }
  next();
});

// Validation for plan limits
ChatbotSchema.pre('save', async function(next) {
  if (this.isNew) {
    const User = mongoose.model('User');
    const user = await User.findById(this.ownerId);
    
    if (!user) {
      return next(new Error('User not found'));
    }
    
    if (user.plan === 'free') {
      const existingChatbots = await this.constructor.countDocuments({ ownerId: this.ownerId });
      if (existingChatbots >= 1) {
        return next(new Error('Free plan allows only 1 chatbot'));
      }
    }
  }
  next();
});

export const Chatbot = mongoose.models.Chatbot || mongoose.model<IChatbot>('Chatbot', ChatbotSchema);