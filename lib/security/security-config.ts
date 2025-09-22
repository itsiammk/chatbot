/**
 * Security Configuration and Constants
 */

export const SECURITY_CONFIG = {
  // Content Security Policy
  CSP: {
    DEFAULT_SRC: ["'self'"],
    SCRIPT_SRC: [
      "'self'",
      "'unsafe-inline'", // Required for Next.js
      "'unsafe-eval'", // Required for Next.js dev mode
      "https://apis.google.com",
      "https://www.gstatic.com",
    ],
    STYLE_SRC: [
      "'self'",
      "'unsafe-inline'", // Required for Tailwind CSS
      "https://fonts.googleapis.com",
    ],
    FONT_SRC: [
      "'self'",
      "https://fonts.gstatic.com",
    ],
    IMG_SRC: [
      "'self'",
      "data:",
      "https:",
    ],
    CONNECT_SRC: [
      "'self'",
      "https://api.gemini.com",
      "https://identitytoolkit.googleapis.com",
      "https://securetoken.googleapis.com",
      "https://firestore.googleapis.com",
    ],
    FRAME_SRC: [
      "'self'",
      "https://accounts.google.com",
    ],
    OBJECT_SRC: ["'none'"],
    BASE_URI: ["'self'"],
    FORM_ACTION: ["'self'"],
  },

  // Rate Limiting
  RATE_LIMITS: {
    CHAT_PER_IP: 60, // requests per minute
    CHAT_PER_CHATBOT: 100, // requests per minute
    CHAT_PER_SESSION: 20, // requests per minute
    API_PER_USER: 1000, // requests per hour
    KNOWLEDGE_IMPORT_PER_USER: 10, // requests per hour
  },

  // Input Validation
  INPUT_LIMITS: {
    CHAT_MESSAGE_MAX_LENGTH: 1000,
    KNOWLEDGE_QUESTION_MAX_LENGTH: 1000,
    KNOWLEDGE_ANSWER_MAX_LENGTH: 5000,
    KNOWLEDGE_TAG_MAX_LENGTH: 50,
    CHATBOT_NAME_MAX_LENGTH: 100,
    CHATBOT_DESCRIPTION_MAX_LENGTH: 500,
    FILE_UPLOAD_MAX_SIZE: 10 * 1024 * 1024, // 10MB
  },

  // PII Detection
  PII_SETTINGS: {
    FREE_PLAN_REDACTION_REQUIRED: true,
    REDACTION_PATTERNS: {
      EMAIL: true,
      PHONE: true,
      SSN: true,
      CREDIT_CARD: true,
      NAMES: false, // Too aggressive for chat
      ADDRESSES: false, // Too aggressive for chat
    },
  },

  // Security Headers
  SECURITY_HEADERS: {
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-XSS-Protection': '1; mode=block',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'X-Permitted-Cross-Domain-Policies': 'none',
  },

  // CORS Settings
  CORS: {
    ALLOWED_METHODS: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    ALLOWED_HEADERS: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Origin',
      'Referer',
    ],
    MAX_AGE: 86400, // 24 hours
    CREDENTIALS: false,
  },
};/**

 * Generate Content Security Policy header value
 */
export function generateCSPHeader(): string {
  const csp = [
    `default-src ${SECURITY_CONFIG.CSP.DEFAULT_SRC.join(' ')}`,
    `script-src ${SECURITY_CONFIG.CSP.SCRIPT_SRC.join(' ')}`,
    `style-src ${SECURITY_CONFIG.CSP.STYLE_SRC.join(' ')}`,
    `font-src ${SECURITY_CONFIG.CSP.FONT_SRC.join(' ')}`,
    `img-src ${SECURITY_CONFIG.CSP.IMG_SRC.join(' ')}`,
    `connect-src ${SECURITY_CONFIG.CSP.CONNECT_SRC.join(' ')}`,
    `frame-src ${SECURITY_CONFIG.CSP.FRAME_SRC.join(' ')}`,
    `object-src ${SECURITY_CONFIG.CSP.OBJECT_SRC.join(' ')}`,
    `base-uri ${SECURITY_CONFIG.CSP.BASE_URI.join(' ')}`,
    `form-action ${SECURITY_CONFIG.CSP.FORM_ACTION.join(' ')}`,
  ];

  return csp.join('; ');
}

/**
 * Get security headers for responses
 */
export function getSecurityHeaders(includeCSP: boolean = true): Record<string, string> {
  const headers = { ...SECURITY_CONFIG.SECURITY_HEADERS };

  if (includeCSP) {
    headers['Content-Security-Policy'] = generateCSPHeader();
  }

  // Add HSTS in production
  if (process.env.NODE_ENV === 'production') {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }

  return headers;
}

/**
 * Get CORS headers for API responses
 */
export function getCORSHeaders(origin?: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': SECURITY_CONFIG.CORS.ALLOWED_METHODS.join(', '),
    'Access-Control-Allow-Headers': SECURITY_CONFIG.CORS.ALLOWED_HEADERS.join(', '),
    'Access-Control-Max-Age': SECURITY_CONFIG.CORS.MAX_AGE.toString(),
    'Access-Control-Allow-Credentials': SECURITY_CONFIG.CORS.CREDENTIALS.toString(),
  };
}

/**
 * Validate input length against security limits
 */
export function validateInputLength(input: string, type: keyof typeof SECURITY_CONFIG.INPUT_LIMITS): boolean {
  const limit = SECURITY_CONFIG.INPUT_LIMITS[type];
  return input.length <= limit;
}

/**
 * Get rate limit for specific endpoint type
 */
export function getRateLimit(type: keyof typeof SECURITY_CONFIG.RATE_LIMITS): number {
  return SECURITY_CONFIG.RATE_LIMITS[type];
}