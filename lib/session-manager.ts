import { NextRequest } from 'next/server';
import { generateSessionId } from './utils';

export interface ChatSession {
  sessionId: string;
  chatbotId: string;
  createdAt: Date;
  lastActivity: Date;
  messageCount: number;
  metadata: {
    userAgent?: string;
    ipAddress?: string;
    origin?: string;
  };
}

// In-memory session store (in production, use Redis or database)
const sessionStore = new Map<string, ChatSession>();

// Session cleanup interval (30 minutes)
const SESSION_TIMEOUT = 30 * 60 * 1000;
const CLEANUP_INTERVAL = 5 * 60 * 1000; // 5 minutes

/**
 * Session cleanup worker
 */
setInterval(() => {
  const now = Date.now();
  sessionStore.forEach((session, sessionId) => {
    if (now - session.lastActivity.getTime() > SESSION_TIMEOUT) {
      sessionStore.delete(sessionId);
    }
  });
}, CLEANUP_INTERVAL);

/**
 * Get or create a chat session
 */
export function getOrCreateSession(
  req: NextRequest,
  chatbotId: string,
  providedSessionId?: string
): ChatSession {
  const sessionId = providedSessionId || generateSessionId();
  
  // Check if session exists and is valid
  let session = sessionStore.get(sessionId);
  
  if (session) {
    // Validate session belongs to the same chatbot
    if (session.chatbotId !== chatbotId) {
      // Create new session if chatbot mismatch
      session = createNewSession(req, chatbotId);
    } else {
      // Update last activity
      session.lastActivity = new Date();
      session.messageCount += 1;
    }
  } else {
    // Create new session
    session = createNewSession(req, chatbotId, sessionId);
  }
  
  sessionStore.set(session.sessionId, session);
  return session;
}

/**
 * Create a new chat session
 */
function createNewSession(
  req: NextRequest,
  chatbotId: string,
  sessionId?: string
): ChatSession {
  const now = new Date();
  
  return {
    sessionId: sessionId || generateSessionId(),
    chatbotId,
    createdAt: now,
    lastActivity: now,
    messageCount: 1,
    metadata: {
      userAgent: req.headers.get('user-agent') || undefined,
      ipAddress: getClientIP(req),
      origin: req.headers.get('origin') || req.headers.get('referer') || undefined,
    },
  };
}

/**
 * Get session information
 */
export function getSession(sessionId: string): ChatSession | null {
  const session = sessionStore.get(sessionId);
  
  if (!session) {
    return null;
  }
  
  // Check if session is expired
  const now = Date.now();
  if (now - session.lastActivity.getTime() > SESSION_TIMEOUT) {
    sessionStore.delete(sessionId);
    return null;
  }
  
  return session;
}

/**
 * Update session activity
 */
export function updateSessionActivity(sessionId: string): void {
  const session = sessionStore.get(sessionId);
  if (session) {
    session.lastActivity = new Date();
    session.messageCount += 1;
  }
}

/**
 * Get session statistics
 */
export function getSessionStats(): {
  totalSessions: number;
  activeSessions: number;
  averageMessageCount: number;
} {
  const now = Date.now();
  let activeSessions = 0;
  let totalMessages = 0;
  
  sessionStore.forEach((session) => {
    if (now - session.lastActivity.getTime() <= SESSION_TIMEOUT) {
      activeSessions++;
    }
    totalMessages += session.messageCount;
  });
  
  return {
    totalSessions: sessionStore.size,
    activeSessions,
    averageMessageCount: sessionStore.size > 0 ? totalMessages / sessionStore.size : 0,
  };
}

/**
 * Clean up expired sessions manually
 */
export function cleanupExpiredSessions(): number {
  const now = Date.now();
  let cleaned = 0;
  
  sessionStore.forEach((session, sessionId) => {
    if (now - session.lastActivity.getTime() > SESSION_TIMEOUT) {
      sessionStore.delete(sessionId);
      cleaned++;
    }
  });
  
  return cleaned;
}

/**
 * Extract client IP from request
 */
function getClientIP(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const realIP = req.headers.get('x-real-ip');
  const cfConnectingIP = req.headers.get('cf-connecting-ip');
  
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  
  if (realIP) {
    return realIP;
  }
  
  if (cfConnectingIP) {
    return cfConnectingIP;
  }
  
  return '127.0.0.1';
}

/**
 * Validate session for security
 */
export function validateSession(
  session: ChatSession,
  req: NextRequest
): { valid: boolean; reason?: string } {
  const currentIP = getClientIP(req);
  const currentUserAgent = req.headers.get('user-agent');
  
  // Check IP consistency (allow some flexibility for mobile networks)
  if (session.metadata.ipAddress && session.metadata.ipAddress !== currentIP) {
    // Log potential session hijacking attempt
    console.warn('Session IP mismatch', {
      sessionId: session.sessionId,
      originalIP: session.metadata.ipAddress,
      currentIP,
    });
  }
  
  // Check user agent consistency
  if (session.metadata.userAgent && currentUserAgent && 
      session.metadata.userAgent !== currentUserAgent) {
    console.warn('Session User-Agent mismatch', {
      sessionId: session.sessionId,
      originalUA: session.metadata.userAgent,
      currentUA: currentUserAgent,
    });
  }
  
  // For now, we'll be permissive but log suspicious activity
  return { valid: true };
}