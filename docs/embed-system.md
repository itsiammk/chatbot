# Embed Configuration and Security System

This document describes the embed configuration and security system that allows websites to integrate chatbots through a secure embed script.

## Overview

The embed system provides:
- Secure origin validation
- Embed key rotation for security
- Rate limiting for abuse prevention
- CORS-compliant API endpoints
- Responsive chat widget UI
- Real-time chat functionality

## API Endpoints

### Public Endpoints (for embed widgets)

#### GET /api/embed/config/[chatbotId]
Retrieves public configuration for a chatbot widget.

**Headers Required:**
- `Origin` or `Referer`: Must be in the chatbot's origin whitelist

**Response:**
```json
{
  "success": true,
  "config": {
    "chatbotId": "cb_abc123",
    "botName": "Assistant",
    "branding": {
      "color": "#3B82F6",
      "avatarUrl": "/default-avatar.png"
    }
  }
}
```

**Security Features:**
- Origin validation against whitelist
- Rate limiting (60 requests/minute)
- CORS headers for cross-origin requests
- Security headers (XSS protection, content type options)

### Authenticated Endpoints (for dashboard)

#### GET /api/embed/script/[chatbotId]
Generates embed script for a chatbot (requires authentication).

**Headers Required:**
- `Authorization: Bearer <firebase-id-token>`

**Response:**
```json
{
  "success": true,
  "embedScript": "<script>...</script>",
  "chatbotId": "cb_abc123",
  "lastKeyRotation": "2024-01-15T10:30:00Z"
}
```

#### POST /api/embed/rotate-key/[chatbotId]
Rotates the embed security key for a chatbot.

**Headers Required:**
- `Authorization: Bearer <firebase-id-token>`

**Response:**
```json
{
  "success": true,
  "message": "Embed key rotated successfully",
  "rotatedAt": "2024-01-15T10:30:00Z",
  "chatbotId": "cb_abc123"
}
```

#### GET /api/embed/settings/[chatbotId]
Retrieves embed settings for a chatbot.

**Response:**
```json
{
  "success": true,
  "embedSettings": {
    "chatbotId": "cb_abc123",
    "originWhitelist": ["https://example.com", "https://app.example.com"],
    "embedScript": "<script>...</script>",
    "embedKeyRotatedAt": "2024-01-15T10:30:00Z",
    "isActive": true
  }
}
```

#### PUT /api/embed/settings/[chatbotId]
Updates embed settings for a chatbot.

**Request Body:**
```json
{
  "originWhitelist": ["https://example.com", "https://new-domain.com"],
  "isActive": true
}
```

## Embed Script Usage

### Basic Integration

1. Get your embed script from the dashboard
2. Add it to your website's HTML:

```html
<script>
(function() {
  var script = document.createElement('script');
  script.src = 'https://your-domain.com/embed.js';
  script.setAttribute('data-chatbot-id', 'cb_abc123');
  script.async = true;
  document.head.appendChild(script);
})();
</script>
```

### Widget Features

The embed widget provides:
- **Floating Button**: 56px diameter button in bottom-right corner
- **Expandable Panel**: 360px on desktop, full-screen on mobile
- **Real-time Chat**: Connects to your knowledge base and AI
- **Responsive Design**: Works on all screen sizes
- **Accessibility**: ARIA labels and keyboard navigation

### JavaScript API

The widget exposes a global API:

```javascript
// Open the chat widget
window.ChatbotWidget.open();

// Close the chat widget
window.ChatbotWidget.close();

// Toggle the chat widget
window.ChatbotWidget.toggle();

// Send a message programmatically
window.ChatbotWidget.sendMessage("Hello, I need help!");
```

## Security Features

### Origin Validation
- All embed requests validate the `Origin` header
- Origins must be in the chatbot's whitelist
- Supports wildcard (`*`) for development
- Case-insensitive matching with trailing slash normalization

### Embed Key Security
- Each chatbot has a unique embed key
- Keys are 64-character hex strings with `ek_` prefix
- Keys can be rotated for security
- Rotation updates the `embedKeyRotatedAt` timestamp

### Rate Limiting
- 60 requests per minute per origin
- 1000 requests per hour per chatbot
- Configurable limits in middleware
- Graceful error handling with retry information

### CORS Configuration
- Proper CORS headers for cross-origin requests
- Supports preflight OPTIONS requests
- Allows necessary headers (Content-Type, Authorization, Origin, Referer)
- Restricts methods to GET, POST, OPTIONS

## Error Handling

### Common Error Responses

**403 Forbidden - Origin Not Authorized**
```json
{
  "error": "Origin not authorized for this chatbot"
}
```

**404 Not Found - Chatbot Not Found**
```json
{
  "error": "Chatbot not found or inactive"
}
```

**429 Too Many Requests - Rate Limited**
```json
{
  "error": "Rate limit exceeded. Please try again later.",
  "retryAfter": 60
}
```

### Widget Error Handling
- Network errors show user-friendly messages
- Rate limit errors suggest waiting
- Authorization errors indicate configuration issues
- Fallback messages for unknown errors

## Configuration

### Environment Variables
- `NEXT_PUBLIC_APP_URL`: Base URL for embed script loading
- Rate limiting configuration in `lib/embed-middleware.ts`

### Chatbot Model Fields
- `embedKey`: Security key for validation
- `embedKeyRotatedAt`: Timestamp of last key rotation
- `originWhitelist`: Array of allowed origins
- `isActive`: Boolean to enable/disable embed

## Testing

Run the validation script to verify implementation:

```bash
node scripts/validate-embed-implementation.js
```

This checks:
- File structure completeness
- Model updates and methods
- Endpoint security features
- Middleware functionality
- Widget JavaScript features

## Best Practices

### For Website Owners
1. **Whitelist Specific Origins**: Avoid using `*` in production
2. **Regular Key Rotation**: Rotate embed keys periodically
3. **Monitor Usage**: Check analytics for unusual activity
4. **Test Integration**: Verify widget works on all target domains

### For Platform Operators
1. **Rate Limiting**: Monitor and adjust limits based on usage
2. **Security Headers**: Ensure all responses include security headers
3. **Error Logging**: Log failed requests for security monitoring
4. **Performance**: Cache configuration responses when possible

## Troubleshooting

### Widget Not Loading
1. Check origin is in whitelist
2. Verify chatbot is active
3. Check browser console for errors
4. Ensure embed script URL is correct

### Chat Not Working
1. Verify chat API endpoint is accessible
2. Check rate limiting status
3. Ensure knowledge base has content
4. Test with simple queries first

### CORS Errors
1. Confirm origin header is sent
2. Check whitelist configuration
3. Verify CORS headers in response
4. Test with browser developer tools