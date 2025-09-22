# Design Document

## Overview

The SaaS Chatbot Platform is a full-stack web application built with Next.js that enables businesses to create AI-powered chatbots for their websites. The system uses a microservices-oriented architecture with clear separation between the public-facing dashboard, the embeddable widget, and the backend API services.

The platform leverages Firebase for authentication, MongoDB for data persistence, and Google's Gemini API for AI-powered responses when knowledge base retrieval is insufficient. The architecture is designed to be modular, secure, and easily extensible for future enhancements like vector embeddings and enterprise features.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        LP[Landing Page]
        DB[Dashboard SPA]
        CW[Chat Widget]
    end
    
    subgraph "CDN Layer"
        CDN[CDN - embed.js]
    end
    
    subgraph "Next.js Application"
        API[API Routes]
        SSR[Server-Side Rendering]
        MW[Middleware]
    end
    
    subgraph "External Services"
        FB[Firebase Auth]
        GM[Gemini API]
        MDB[(MongoDB)]
    end
    
    subgraph "Third-party Sites"
        TS[Customer Websites]
    end
    
    LP --> SSR
    DB --> API
    CW --> CDN
    CDN --> API
    TS --> CDN
    API --> FB
    API --> GM
    API --> MDB
    MW --> FB
```

### Technology Stack

**Frontend:**
- Next.js 15.5.3 with App Router
- React 19.1.0 with TypeScript
- Tailwind CSS 4.0 for styling
- Firebase Auth SDK for authentication

**Backend:**
- Next.js API Routes for REST endpoints
- Firebase Admin SDK for token verification
- Mongoose for MongoDB ODM
- Google Gemini API for AI responses

**Infrastructure:**
- MongoDB Atlas for database
- CDN for embed script distribution
- Firebase for authentication services

### Data Flow

1. **Authentication Flow:** User authenticates via Firebase → Frontend receives ID token → Backend verifies token with Firebase Admin SDK
2. **Chat Flow:** Widget sends message → API validates origin → Searches knowledge base → Calls Gemini if needed → Returns response
3. **Embed Flow:** Customer site loads embed script → Script requests config → API validates origin → Widget renders if authorized

## Components and Interfaces

### Frontend Components

#### Landing Page (`app/page.tsx`)
- Hero section with value proposition
- Feature showcase cards
- How-it-works section with 3-step process
- Pricing tiers (Basic/Pro placeholders)
- SEO-optimized with proper meta tags

#### Authentication Pages
- Firebase Auth UI integration
- Sign up with email/password and Google OAuth
- Onboarding modal for first chatbot creation
- Protected route middleware

#### Dashboard Layout (`app/dashboard/layout.tsx`)
```typescript
interface DashboardLayoutProps {
  children: React.ReactNode;
}

// Sidebar navigation with:
// - Home (chatbot status, recent chats)
// - Knowledge Base (Q&A management)
// - Settings (chatbot configuration)
// - Embed (script generation)
// - Analytics (placeholder metrics)
```

#### Chat Widget (`components/ChatWidget.tsx`)
```typescript
interface ChatWidgetProps {
  chatbotId: string;
  config: {
    botName: string;
    branding: {
      color: string;
      avatarUrl: string;
    };
  };
}

// Features:
// - Floating button (56px diameter)
// - Expandable panel (360px desktop, full-screen mobile)
// - Message history with typing indicators
// - Rate limiting UI feedback
// - Accessibility support (aria-live)
```

### Backend API Endpoints

#### Public Endpoints
```typescript
// GET /api/embed/config/[chatbotId]
interface EmbedConfigResponse {
  botName: string;
  branding: {
    color: string;
    avatarUrl: string;
  };
  chatbotPublicId: string;
}

// POST /api/chat
interface ChatRequest {
  chatbotId: string;
  sessionId: string;
  message: string;
}

interface ChatResponse {
  reply: string;
  source: 'kb' | 'llm' | 'mixed';
  meta?: {
    confidence?: number;
    fallback?: boolean;
  };
}
```

#### Authenticated Endpoints
```typescript
// POST /api/chatbot
interface CreateChatbotRequest {
  name: string;
  description: string;
  originWhitelist: string[];
  branding: {
    color: string;
    avatarUrl: string;
  };
}

// POST /api/knowledge/import
interface ImportKnowledgeRequest {
  chatbotId: string;
  content: string | File;
  format: 'text' | 'csv' | 'json';
}

// GET /api/knowledge/[chatbotId]
interface KnowledgeListResponse {
  items: KnowledgeItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}
```

## Data Models

### MongoDB Schemas (Mongoose)

```typescript
// User Schema
interface IUser {
  _id: ObjectId;
  firebaseUid: string;
  email: string;
  name: string;
  plan: 'free' | 'pro' | 'enterprise';
  createdAt: Date;
  updatedAt: Date;
}

// Chatbot Schema
interface IChatbot {
  _id: ObjectId;
  ownerId: ObjectId;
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

// KnowledgeItem Schema
interface IKnowledgeItem {
  _id: ObjectId;
  chatbotId: ObjectId;
  question: string;
  answer: string;
  searchableText: string; // computed: question + answer
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

// ChatMessage Schema
interface IChatMessage {
  _id: ObjectId;
  chatbotId: ObjectId;
  sessionId: string;
  userMessage: string;
  botResponse: string;
  source: 'kb' | 'llm' | 'mixed';
  confidence?: number;
  fallback: boolean;
  responseTime: number; // milliseconds
  createdAt: Date;
}
```

### Database Indexes
```javascript
// KnowledgeItem indexes
db.knowledgeitems.createIndex({ chatbotId: 1, searchableText: "text" });
db.knowledgeitems.createIndex({ chatbotId: 1, updatedAt: -1 });

// ChatMessage indexes
db.chatmessages.createIndex({ chatbotId: 1, createdAt: -1 });
db.chatmessages.createIndex({ sessionId: 1, createdAt: -1 });

// Chatbot indexes
db.chatbots.createIndex({ ownerId: 1 });
db.chatbots.createIndex({ chatbotId: 1 }, { unique: true });
```

## Error Handling

### Client-Side Error Handling
```typescript
// Error boundary for React components
class ChatWidgetErrorBoundary extends React.Component {
  // Handle widget crashes gracefully
  // Show fallback UI with contact information
}

// API error handling
const handleApiError = (error: ApiError) => {
  switch (error.status) {
    case 403: return "Origin not authorized";
    case 429: return "Rate limit exceeded - please upgrade";
    case 500: return "Service temporarily unavailable";
    default: return "An error occurred - please try again";
  }
};
```

### Server-Side Error Handling
```typescript
// Global error handler middleware
const errorHandler = (error: Error, req: Request, res: Response) => {
  logger.error('API Error', { error, path: req.path, method: req.method });
  
  if (error instanceof ValidationError) {
    return res.status(400).json({ error: 'Invalid input' });
  }
  
  if (error instanceof AuthError) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  // Default to 500 for unknown errors
  res.status(500).json({ error: 'Internal server error' });
};
```

### Gemini API Error Handling
```typescript
const callGeminiWithFallback = async (prompt: string, retries = 2) => {
  try {
    const response = await gemini.generateContent({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 512,
      },
    });
    return response.response.text();
  } catch (error) {
    if (retries > 0 && error.status >= 500) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      return callGeminiWithFallback(prompt, retries - 1);
    }
    
    logger.error('Gemini API Error', { error, prompt: prompt.substring(0, 100) });
    return "I'm having trouble processing your request right now. Please contact support for assistance.";
  }
};
```

## Testing Strategy

### Unit Testing
- **Components:** Test React components with Jest and React Testing Library
- **API Routes:** Test endpoints with supertest and mock dependencies
- **Utilities:** Test helper functions and data processing logic
- **Models:** Test Mongoose schemas and validation

### Integration Testing
```typescript
// Example integration test
describe('Chat API Integration', () => {
  it('should return KB answer for exact match', async () => {
    // Setup test chatbot and knowledge base
    // Send chat request
    // Verify KB answer returned with source: 'kb'
  });
  
  it('should call Gemini for unknown queries', async () => {
    // Setup test chatbot with limited KB
    // Send query not in KB
    // Verify Gemini called and response marked as 'llm'
  });
});
```

### End-to-End Testing
- **Embed Widget:** Test widget loading and functionality on test sites
- **Authentication Flow:** Test signup, login, and protected routes
- **Origin Validation:** Test embed security with various origins
- **Rate Limiting:** Test quota enforcement and upgrade prompts

### Security Testing
- **Origin Validation:** Attempt unauthorized embed usage
- **Authentication:** Test token validation and expiration
- **Input Sanitization:** Test XSS prevention in knowledge base uploads
- **Rate Limiting:** Test abuse prevention mechanisms

### Performance Testing
- **Load Testing:** Simulate concurrent chat requests
- **Gemini Usage:** Monitor API call frequency and costs
- **Database Performance:** Test query performance with large datasets
- **CDN Performance:** Test embed script loading times

## Security Considerations

### Authentication & Authorization
- Firebase ID token verification for all authenticated endpoints
- Origin header validation for embed requests
- Rate limiting per IP and chatbot to prevent abuse
- Secure session management for chat widgets

### Data Protection
- PII redaction in chat logs (configurable by plan)
- GDPR-compliant data deletion endpoints
- Secure storage of API keys and secrets
- Input sanitization for knowledge base content

### Embed Security
- Origin whitelist enforcement
- CSP headers for embed script
- Secure token rotation for embed validation
- Shadow DOM isolation for widget styling

This design provides a solid foundation for implementing the SaaS chatbot platform with proper separation of concerns, security measures, and scalability considerations.