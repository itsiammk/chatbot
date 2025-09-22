// Application constants

export const APP_NAME = 'SaaS Chatbot Platform';
export const APP_DESCRIPTION = 'Add an AI assistant to your site in minutes';

// API Routes
export const API_ROUTES = {
  CHAT: '/api/chat',
  EMBED_CONFIG: '/api/embed/config',
  CHATBOT: '/api/chatbot',
  KNOWLEDGE: '/api/knowledge',
  AUTH: '/api/auth',
} as const;

// Dashboard Routes
export const DASHBOARD_ROUTES = {
  HOME: '/dashboard',
  KNOWLEDGE: '/dashboard/knowledge',
  SETTINGS: '/dashboard/settings',
  EMBED: '/dashboard/embed',
  ANALYTICS: '/dashboard/analytics',
} as const;

// Chat Widget Configuration
export const WIDGET_CONFIG = {
  BUTTON_SIZE: 56, // pixels
  PANEL_WIDTH: 360, // pixels on desktop
  MAX_MESSAGE_LENGTH: 1000,
  TYPING_DELAY: 1000, // milliseconds
  RETRY_ATTEMPTS: 3,
} as const;

// Rate Limiting
export const RATE_LIMITS = {
  CHAT_PER_MINUTE: 60,
  API_PER_15_MINUTES: 100,
  KNOWLEDGE_UPLOAD_SIZE: 10 * 1024 * 1024, // 10MB
} as const;

// Knowledge Base
export const KNOWLEDGE_CONFIG = {
  MIN_CONFIDENCE_THRESHOLD: 0.7,
  MAX_SEARCH_RESULTS: 5,
  MAX_CONTEXT_LENGTH: 2000, // characters
} as const;

// Gemini Configuration
export const GEMINI_CONFIG = {
  MODEL: 'gemini-1.5-flash',
  TEMPERATURE: 0.1,
  MAX_OUTPUT_TOKENS: 512,
  SAFETY_SETTINGS: [
    {
      category: 'HARM_CATEGORY_HARASSMENT',
      threshold: 'BLOCK_MEDIUM_AND_ABOVE',
    },
    {
      category: 'HARM_CATEGORY_HATE_SPEECH',
      threshold: 'BLOCK_MEDIUM_AND_ABOVE',
    },
  ],
} as const;

// File Upload
export const UPLOAD_CONFIG = {
  ALLOWED_TYPES: ['text/plain', 'text/csv', 'application/json'],
  MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
  SUPPORTED_FORMATS: ['txt', 'csv', 'json'],
} as const;

// Error Messages
export const ERROR_MESSAGES = {
  UNAUTHORIZED: 'Authentication required',
  FORBIDDEN: 'Access denied',
  NOT_FOUND: 'Resource not found',
  RATE_LIMITED: 'Rate limit exceeded. Please try again later.',
  INVALID_ORIGIN: 'Origin not authorized for this chatbot',
  PLAN_LIMIT_EXCEEDED: 'Plan limit exceeded. Please upgrade your plan.',
  INVALID_FILE_TYPE: 'Invalid file type. Please upload a supported format.',
  FILE_TOO_LARGE: 'File too large. Maximum size is 5MB.',
  GEMINI_ERROR: 'AI service temporarily unavailable. Please try again.',
  DATABASE_ERROR: 'Database connection error. Please try again.',
} as const;

// Success Messages
export const SUCCESS_MESSAGES = {
  CHATBOT_CREATED: 'Chatbot created successfully',
  KNOWLEDGE_IMPORTED: 'Knowledge base updated successfully',
  SETTINGS_UPDATED: 'Settings updated successfully',
  EMBED_GENERATED: 'Embed code generated successfully',
} as const;

// Default Values
export const DEFAULTS = {
  CHATBOT_NAME: 'AI Assistant',
  BOT_NAME: 'Assistant',
  BRAND_COLOR: '#3B82F6',
  AVATAR_URL: '/default-avatar.png',
  FALLBACK_THRESHOLD: 0.7,
  REPLY_TONE: 'casual' as const,
  PAGINATION_LIMIT: 20,
} as const;