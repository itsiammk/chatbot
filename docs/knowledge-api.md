# Knowledge Base Management API

This document describes the Knowledge Base Management API endpoints implemented for the SaaS Chatbot Platform.

## Overview

The Knowledge Base Management API allows authenticated users to:
- Import knowledge items from various formats (text, CSV, JSON)
- List and search knowledge items with pagination
- Create, read, update, and delete individual knowledge items
- Perform bulk operations on multiple items
- Search across knowledge bases

## Authentication

All endpoints require Firebase authentication via Bearer token in the Authorization header:
```
Authorization: Bearer <firebase-id-token>
```

## Endpoints

### 1. Import Knowledge Items

**POST** `/api/knowledge/import`

Import knowledge items from text, CSV, or JSON content.

#### Request Body
```json
{
  "chatbotId": "cb_abc123",
  "content": "Q: What are your hours?\nA: We are open 9-5 Monday-Friday.",
  "format": "text"
}
```

#### Supported Formats

**Text Format:**
```
Q: What are your hours?
A: We are open Monday-Friday 9AM-5PM.

Q: Do you offer support?
A: Yes, we offer 24/7 customer support.
```

**CSV Format:**
```csv
question,answer,tags
"What is shipping cost?","Free on orders over $50","shipping,cost"
"How long is delivery?","3-5 business days","delivery,shipping"
```

**JSON Format:**
```json
[
  {
    "question": "What payment methods do you accept?",
    "answer": "We accept all major credit cards and PayPal.",
    "tags": ["payment", "methods"]
  }
]
```

#### Response
```json
{
  "success": true,
  "imported": 5,
  "total": 5,
  "items": [...],
  "errors": []
}
```

### 2. List Knowledge Items

**GET** `/api/knowledge/[chatbotId]`

List knowledge items for a chatbot with pagination and filtering.

#### Query Parameters
- `page` (number): Page number (default: 1)
- `limit` (number): Items per page (default: 20, max: 100)
- `search` (string): Text search query
- `tags` (string): Comma-separated list of tags to filter by

#### Example
```
GET /api/knowledge/cb_abc123?page=1&limit=10&search=shipping&tags=policy,returns
```

#### Response
```json
{
  "success": true,
  "items": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPrevPage": false
  },
  "filters": {
    "search": "shipping",
    "tags": ["policy", "returns"],
    "availableTags": ["policy", "returns", "shipping", "support"]
  }
}
```

### 3. Get Single Knowledge Item

**GET** `/api/knowledge/item/[id]`

Get a single knowledge item by ID.

#### Response
```json
{
  "success": true,
  "item": {
    "_id": "64f...",
    "question": "What is your return policy?",
    "answer": "We offer 30-day returns...",
    "tags": ["returns", "policy"],
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### 4. Update Knowledge Item

**PUT** `/api/knowledge/item/[id]`

Update a knowledge item.

#### Request Body
```json
{
  "question": "Updated question?",
  "answer": "Updated answer.",
  "tags": ["updated", "tag"]
}
```

#### Response
```json
{
  "success": true,
  "item": {...}
}
```

### 5. Delete Knowledge Item

**DELETE** `/api/knowledge/item/[id]`

Delete a knowledge item.

#### Response
```json
{
  "success": true,
  "message": "Knowledge item deleted successfully"
}
```

### 6. Search Knowledge Items

**POST** `/api/knowledge/search`

Search knowledge items across chatbots or within a specific chatbot.

#### Request Body
```json
{
  "query": "shipping policy",
  "chatbotId": "cb_abc123",  // Optional: search within specific chatbot
  "limit": 10
}
```

#### Response
```json
{
  "success": true,
  "results": [...],
  "query": "shipping policy",
  "total": 3,
  "chatbotId": "cb_abc123"
}
```

### 7. Bulk Operations

**POST** `/api/knowledge/bulk`

Perform bulk operations on multiple knowledge items.

#### Request Body

**Bulk Delete:**
```json
{
  "operation": "delete",
  "chatbotId": "cb_abc123",
  "itemIds": ["64f...", "64f..."]
}
```

**Bulk Tag Operations:**
```json
{
  "operation": "tag",
  "chatbotId": "cb_abc123",
  "itemIds": ["64f...", "64f..."],
  "data": {
    "action": "add",  // "add", "remove", or "replace"
    "tags": ["new-tag", "another-tag"]
  }
}
```

#### Response
```json
{
  "success": true,
  "operation": "tag",
  "processed": 5,
  "errors": []
}
```

## Plan Limits

Knowledge item limits by plan:
- **Free**: 100 items per chatbot
- **Pro**: 1,000 items per chatbot  
- **Enterprise**: 10,000 items per chatbot

## Error Responses

All endpoints return consistent error responses:

```json
{
  "error": "Error message",
  "details": "Additional error details"
}
```

Common HTTP status codes:
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (invalid/missing token)
- `403` - Forbidden (plan limits, access denied)
- `404` - Not Found (chatbot/item not found)
- `500` - Internal Server Error

## Database Indexes

The following indexes are created for optimal performance:
- Text search index on `searchableText` field
- Compound index on `chatbotId` and `updatedAt`
- Index on `chatbotId` and `tags`
- Index on `createdAt` for sorting

## Security Features

- Firebase authentication required for all endpoints
- Chatbot ownership verification
- Input validation and sanitization
- Plan limit enforcement
- Rate limiting (when configured)
- PII detection and redaction (plan-dependent)

## Implementation Notes

- All knowledge items automatically generate searchable text from question + answer
- Tags are normalized to lowercase
- Bulk operations are atomic where possible
- Search uses MongoDB text search with scoring
- Pagination is cursor-based for performance
- File uploads support multiple content formats with validation