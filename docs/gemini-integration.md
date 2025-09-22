# Gemini API Integration

This document describes the Gemini API integration for AI-powered responses in the SaaS Chatbot Platform.

## Overview

The Gemini integration provides intelligent fallback responses when the knowledge base search doesn't yield confident results. It uses Google's Gemini API with context injection to provide relevant, brand-aware responses.

## Architecture

### GeminiService Class

The `GeminiService` is a singleton service that handles all interactions with the Gemini API.

**Location:** `lib/services/gemini-service.ts`

#### Key Features

1. **Context Injection**: Includes relevant knowledge base items in prompts
2. **Retry Logic**: Automatic retry with exponential backoff for transient failures
3. **Error Handling**: Graceful fallback when API calls fail
4. **Response Processing**: Cleans up markdown and ensures proper formatting
5. **Confidence Scoring**: Calculates confidence based on context and response quality

#### Configuration

The service uses configuration from `lib/config.ts`:

```typescript
gemini: {
  apiKey: process.env.GEMINI_API_KEY!,
  model: 'gemini-1.5-flash',
  temperature: 0.1,
  maxOutputTokens: 512,
}
```

## Integration with Chat Processor

The Gemini service is integrated into the chat processing pipeline through the `ChatProcessor` class:

1. **Knowledge Base Search**: First attempts to find answers in the knowledge base
2. **Confidence Analysis**: Evaluates search results using confidence scoring
3. **Gemini Fallback**: If no confident KB match, calls Gemini with context
4. **Response Processing**: Formats and returns the final response

### Flow Diagram

```
User Query → KB Search → Confidence Analysis → Decision
                                                   ↓
                                            High Confidence?
                                               ↙        ↘
                                          Yes: KB Answer   No: Gemini API
                                                              ↓
                                                        Context Injection
                                                              ↓
                                                        AI Response
```

## API Methods

### generateResponse(request: GeminiRequest): Promise<GeminiResponse>

Generates an AI response using the Gemini API with context injection.

**Parameters:**
- `request.query`: User's question
- `request.chatbot`: Chatbot configuration (name, branding, tone)
- `request.context.knowledgeItems`: Relevant KB items for context (optional)

**Returns:**
- `reply`: The AI-generated response
- `source`: Always 'llm'
- `confidence`: Calculated confidence score (0-1)
- `fallback`: Boolean indicating if this was a fallback response
- `metadata`: Additional information about the response

### validateConnection(): Promise<boolean>

Tests the connection to the Gemini API.

### getUsageStats(): { callsToday: number; tokensUsed: number }

Returns usage statistics (placeholder for future implementation).

## Prompt Template System

The service uses a structured prompt template with three components:

### 1. System Prompt
- Defines the AI's role and personality
- Includes chatbot branding (name, tone)
- Sets guidelines and constraints

### 2. Context Section
- Includes relevant knowledge base items
- Formatted as Q&A pairs
- Limited to top 5 most relevant items

### 3. User Query
- The actual user question
- Formatted for clear identification

### Example Prompt

```
You are TestBot, a helpful AI assistant for Test Company.

Your role:
- Provide accurate, helpful responses based on the company's knowledge base
- Maintain a professional tone in all interactions
- Stay focused on topics related to the company's products and services

Relevant company information:
1. Q: What are your business hours?
   A: We are open Monday to Friday from 9 AM to 5 PM EST.

2. Q: How do I contact support?
   A: You can reach our support team at support@example.com

Use this information to answer the user's question when relevant.

User question: What time do you close?

Response:
```

## Error Handling

### Retry Logic

The service implements intelligent retry logic:

- **Retryable Errors**: Network timeouts, 5xx server errors
- **Non-Retryable Errors**: Authentication, quota, content policy violations
- **Exponential Backoff**: 1s, 2s, 4s delays between retries
- **Max Retries**: 2 attempts after initial failure

### Fallback Responses

When the Gemini API fails completely, the service provides branded fallback responses:

```typescript
`I'm ${chatbot.branding.botName}, and I'm here to help! However, I'm experiencing some technical difficulties right now. Please contact our support team for immediate assistance.`
```

## Response Processing

The service cleans up AI responses to ensure consistency:

1. **Markdown Removal**: Strips bold markers and headers
2. **Length Limiting**: Truncates responses over 1000 characters
3. **Punctuation**: Adds proper ending punctuation if missing
4. **Formatting**: Removes empty lines and extra whitespace

## Confidence Scoring

The service calculates confidence scores based on multiple factors:

- **Base Confidence**: 0.5 for AI responses
- **Context Bonus**: +0.2 if relevant KB items provided
- **Quality Indicators**: +0.1 for appropriate length and relevance
- **Uncertainty Penalty**: -0.2 for uncertain language

## Security Considerations

1. **API Key Protection**: Stored in environment variables
2. **Input Sanitization**: User queries are processed safely
3. **Rate Limiting**: Controlled through chat processor rate limits
4. **Content Filtering**: Relies on Gemini's built-in safety features

## Testing

### Unit Tests
- Prompt generation
- Response processing
- Confidence calculation
- Error handling

### Integration Tests
- End-to-end chat flow
- Context injection
- Fallback scenarios

### Manual Testing
Run the validation script:
```bash
npx tsx scripts/manual-test-gemini.ts
```

## Configuration

### Environment Variables

Required environment variables in `.env.local`:

```bash
GEMINI_API_KEY=your-gemini-api-key-here
```

### Getting a Gemini API Key

1. Visit [Google AI Studio](https://aistudio.google.com/)
2. Create a new project or select existing
3. Generate an API key
4. Add to your environment configuration

## Usage Examples

### Basic Usage

```typescript
import { geminiService } from '../lib/services/gemini-service';

const response = await geminiService.generateResponse({
  query: 'What are your business hours?',
  chatbot: chatbotConfig,
  context: {
    knowledgeItems: relevantKBItems,
  },
});

console.log(response.reply);
```

### Integration with Chat Processor

The Gemini service is automatically used by the chat processor when knowledge base confidence is low:

```typescript
import { chatProcessor } from '../lib/services/chat-processor';

const response = await chatProcessor.processChat({
  message: 'Tell me about your company',
  chatbotId: 'cb_example',
  sessionId: 'session123',
});

// If KB confidence is low, response.source will be 'llm'
```

## Performance Considerations

1. **Caching**: Consider implementing response caching for identical queries
2. **Rate Limiting**: Monitor API usage to avoid quota limits
3. **Context Optimization**: Limit knowledge base context to most relevant items
4. **Async Processing**: All API calls are asynchronous and non-blocking

## Monitoring and Analytics

Track the following metrics:

- **API Call Frequency**: Monitor usage patterns
- **Response Times**: Track API latency
- **Fallback Rate**: Percentage of queries using Gemini vs KB
- **Error Rates**: Monitor API failures and retry success

## Future Enhancements

1. **Vector Embeddings**: Improve context selection with semantic search
2. **Response Caching**: Cache responses for identical queries
3. **Usage Analytics**: Detailed tracking of API usage and costs
4. **A/B Testing**: Test different prompt templates and parameters
5. **Multi-language Support**: Extend prompts for international users

## Troubleshooting

### Common Issues

1. **API Key Invalid**: Check environment variable configuration
2. **Quota Exceeded**: Monitor usage in Google Cloud Console
3. **High Latency**: Consider caching or reducing context size
4. **Poor Responses**: Adjust prompt templates or confidence thresholds

### Debug Mode

Enable debug logging by setting:
```bash
DEBUG=gemini-service
```

This will log all API requests and responses for troubleshooting.