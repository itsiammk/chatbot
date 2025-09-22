// Global type definitions for the SaaS Chatbot Platform

export interface User {
  _id: string;
  firebaseUid: string;
  email: string;
  name: string;
  plan: 'free' | 'pro' | 'enterprise';
  createdAt: Date;
  updatedAt: Date;
  getIdToken: () => Promise<string>;
}

export interface Chatbot {
  _id: string;
  ownerId: string;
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
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface KnowledgeItem {
  _id: string;
  chatbotId: string;
  question: string;
  answer: string;
  searchableText: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ChatMessage {
  _id: string;
  chatbotId: string;
  sessionId: string;
  userMessage: string;
  botResponse: string;
  source: 'kb' | 'llm' | 'mixed';
  confidence?: number;
  fallback: boolean;
  responseTime: number;
  createdAt: Date;
}

// API Request/Response types
export interface ChatRequest {
  chatbotId: string;
  sessionId: string;
  message: string;
}

export interface ChatResponse {
  reply: string;
  source: 'kb' | 'llm' | 'mixed';
  meta?: {
    confidence?: number;
    fallback?: boolean;
  };
}

export interface EmbedConfigResponse {
  botName: string;
  branding: {
    color: string;
    avatarUrl: string;
  };
  chatbotPublicId: string;
}

export interface CreateChatbotRequest {
  name: string;
  description: string;
  originWhitelist: string[];
  branding: {
    color: string;
    avatarUrl: string;
  };
}

export interface ImportKnowledgeRequest {
  chatbotId: string;
  content: string | File;
  format: 'text' | 'csv' | 'json';
}

export interface KnowledgeListResponse {
  items: KnowledgeItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

// Error types
export interface ApiError {
  message: string;
  code?: string;
  status?: number;
}

// Plan limits
export interface PlanLimits {
  maxChatbots: number;
  maxKnowledgeItems: number;
  maxChatsPerMonth: number;
  geminiCallsPerMonth: number;
}