// Configuration file for environment variables and app settings

export const config = {
  // Database configuration
  mongodb: {
    uri: process.env.MONGODB_URI || '',
    dbName: process.env.MONGODB_DB_NAME || 'saas-chatbot-platform',
  },

  // Firebase configuration
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    // Client-side Firebase config
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
  },

  // Gemini API configuration
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: 'gemini-1.5-flash',
    temperature: 0.1,
    maxOutputTokens: 512,
  },

  // Application configuration
  app: {
    url: process.env.NEXTAUTH_URL || 'http://localhost:3000',
    secret: process.env.NEXTAUTH_SECRET || 'development-secret-key',
    allowedOrigins: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  },

  // Rate limiting configuration
  rateLimit: {
    redis: {
      url: process.env.REDIS_URL || 'redis://localhost:6379',
    },
    chat: {
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 60, // 60 requests per minute
    },
    api: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 100, // 100 requests per 15 minutes
    },
  },

  // Plan limits
  plans: {
    free: {
      maxChatbots: 1,
      maxKnowledgeItems: 100,
      maxChatsPerMonth: 1000,
      geminiCallsPerMonth: 100,
    },
    pro: {
      maxChatbots: 5,
      maxKnowledgeItems: 1000,
      maxChatsPerMonth: 10000,
      geminiCallsPerMonth: 1000,
    },
    enterprise: {
      maxChatbots: -1, // unlimited
      maxKnowledgeItems: -1, // unlimited
      maxChatsPerMonth: -1, // unlimited
      geminiCallsPerMonth: -1, // unlimited
    },
  },
} as const;

// Validate required environment variables
export function validateConfig() {
  const required = [
    'MONGODB_URI',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_PRIVATE_KEY',
    'FIREBASE_CLIENT_EMAIL',
    'GEMINI_API_KEY',
    'NEXTAUTH_SECRET',
  ];

  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

// Helper function to get config with validation
export function getValidatedConfig() {
  validateConfig();
  return config;
}

// Only validate in production or when explicitly requested
if (process.env.NODE_ENV === 'production' || process.env.VALIDATE_CONFIG === 'true') {
  validateConfig();
}

// Export individual configs for convenience
export const { mongodb, firebase, gemini, app, rateLimit, plans } = config;