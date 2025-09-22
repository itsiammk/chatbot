# Embed Script Implementation

## Overview

The embed script system allows websites to integrate the chatbot widget with a simple one-line JavaScript snippet. The implementation uses Shadow DOM for CSS isolation, comprehensive error handling, and client-side origin validation.

## Features

### 1. Shadow DOM Isolation
- **CSS Isolation**: Widget styles are completely isolated from the host page using Shadow DOM
- **No Style Conflicts**: Host page styles cannot affect the widget, and widget styles cannot affect the host page
- **Maximum Z-Index**: Widget uses the maximum z-index value (2147483647) to ensure it appears above all other content

### 2. Origin Validation
- **Server-Side Validation**: Primary security through origin whitelist validation on the server
- **Client-Side Validation**: Additional validation on the client side for development environments
- **Flexible Origin Detection**: Supports various origin header formats (Origin, Referer, Host)

### 3. Error Handling and Fallbacks
- **Retry Logic**: Automatic retry with exponential backoff for transient failures
- **Comprehensive Error Messages**: User-friendly error messages for different failure scenarios
- **Fallback UI**: Shows error message when widget fails to initialize completely
- **Graceful Degradation**: Widget fails gracefully without breaking the host page

### 4. Configuration Fetching
- **Retry Mechanism**: Automatic retry for configuration fetching with exponential backoff
- **Error Recovery**: Handles various API error scenarios with appropriate user feedback
- **Caching**: Configuration is cached for the session to reduce API calls

## Implementation Details

### Embed Script Structure

```javascript
// Basic embed script that websites add to their HTML
<script>
  (function() {
    var script = document.createElement('script');
    script.src = 'https://your-domain.com/embed.js';
    script.setAttribute('data-chatbot-id', 'cb_abc123');
    script.setAttribute('data-api-base', 'https://your-domain.com');
    script.async = true;
    document.head.appendChild(script);
  })();
</script>
```

### Shadow DOM Implementation

The widget creates a closed Shadow DOM to ensure complete style isolation:

```javascript
// Create shadow root for CSS isolation
shadowRoot = widgetContainer.attachShadow({ mode: 'closed' });

// All styles use !important to ensure they take precedence
const styles = `
  <style>
    :host {
      position: fixed !important;
      bottom: 20px !important;
      right: 20px !important;
      z-index: 2147483647 !important;
      /* ... more styles */
    }
  </style>
`;
```

### Error Handling Scenarios

1. **Origin Not Authorized (403)**
   - Message: "❌ This chat widget is not authorized for this website. Please contact the website owner."
   - No retry option

2. **Rate Limit Exceeded (429)**
   - Message: "⏱️ Too many requests. Please wait a moment before trying again."
   - Retry option available

3. **Service Not Found (404)**
   - Message: "❌ Chat service is not available. Please contact support."
   - No retry option

4. **Network Connection Failed**
   - Message: "🌐 Connection failed. Please check your internet connection."
   - Retry option available

5. **Server Error (500)**
   - Message: "⚠️ Service temporarily unavailable. Please try again in a moment."
   - Retry option available

### API Endpoints

#### GET /api/embed/config/[chatbotId]
Returns the widget configuration including branding and bot name.

**Response:**
```json
{
  "success": true,
  "config": {
    "chatbotId": "cb_abc123",
    "botName": "Support Assistant",
    "branding": {
      "color": "#3B82F6",
      "avatarUrl": "https://example.com/avatar.png"
    }
  }
}
```

#### GET /api/embed/script/[chatbotId]
Returns the embed script for a specific chatbot.

**Response:**
```json
{
  "success": true,
  "script": "<script>...</script>",
  "chatbotId": "cb_abc123",
  "instructions": {
    "html": "Copy and paste this script...",
    "testing": "You can test the widget by visiting..."
  }
}
```

## Widget API

The embed script exposes a global `ChatbotWidget` API for programmatic control:

```javascript
// Open the chat widget
window.ChatbotWidget.open();

// Close the chat widget
window.ChatbotWidget.close();

// Toggle the chat widget
window.ChatbotWidget.toggle();

// Send a message programmatically
window.ChatbotWidget.sendMessage('Hello from the website!');

// Check if widget is open
const isOpen = window.ChatbotWidget.isOpen();

// Get message history
const messages = window.ChatbotWidget.getMessages();

// Clear message history
window.ChatbotWidget.clearMessages();
```

## Security Features

### 1. Origin Validation
- Server validates the requesting origin against the chatbot's whitelist
- Client-side validation provides additional security layer
- Supports development environments (localhost)

### 2. Rate Limiting
- Per-origin rate limiting to prevent abuse
- Per-chatbot rate limiting to protect resources
- Per-IP rate limiting for additional protection

### 3. Input Sanitization
- Message length limits (1000 characters)
- Input validation and sanitization
- XSS prevention through proper escaping

### 4. Security Headers
- Content Security Policy headers
- X-Frame-Options to prevent clickjacking
- X-Content-Type-Options to prevent MIME sniffing
- Referrer Policy for privacy protection

## Testing

### Test Page
A comprehensive test page is available at `/test-embed` that includes:
- Widget functionality testing
- API testing buttons
- Style isolation verification
- Mobile responsiveness testing
- Keyboard navigation testing

### Manual Testing Checklist
- [ ] Widget loads correctly on different websites
- [ ] Origin validation works (authorized and unauthorized origins)
- [ ] Error handling displays appropriate messages
- [ ] Retry functionality works for transient errors
- [ ] Shadow DOM prevents style conflicts
- [ ] Widget is responsive on mobile devices
- [ ] Keyboard navigation works (Tab, Enter, Escape)
- [ ] Widget API functions work correctly
- [ ] Rate limiting prevents abuse
- [ ] Widget fails gracefully when API is unavailable

## Deployment Considerations

### CDN Distribution
- The embed.js script should be served from a CDN for optimal performance
- Enable gzip compression for the script
- Set appropriate cache headers (e.g., 1 hour cache with revalidation)

### Performance Optimization
- Script is loaded asynchronously to not block page rendering
- Configuration is cached for the session
- Minimal initial payload with lazy loading of additional features

### Monitoring
- Log widget initialization failures
- Monitor API error rates
- Track widget usage metrics
- Alert on high error rates or security violations

## Browser Compatibility

The embed script supports:
- Chrome 60+
- Firefox 55+
- Safari 10+
- Edge 79+
- Mobile browsers (iOS Safari, Chrome Mobile)

Key features used:
- Shadow DOM (widely supported)
- Fetch API (with polyfill fallback if needed)
- ES6 features (arrow functions, const/let, template literals)
- CSS Grid and Flexbox for layout

## Troubleshooting

### Common Issues

1. **Widget doesn't appear**
   - Check browser console for errors
   - Verify chatbot ID is correct
   - Check if origin is whitelisted

2. **Style conflicts**
   - Should not occur due to Shadow DOM
   - Check if Shadow DOM is supported in browser

3. **API errors**
   - Check network tab for failed requests
   - Verify API endpoints are accessible
   - Check CORS configuration

4. **Mobile issues**
   - Test responsive design
   - Check touch event handling
   - Verify viewport meta tag on host page

### Debug Mode
Enable debug mode by adding `data-debug="true"` to the script tag:

```html
<script>
  (function() {
    var script = document.createElement('script');
    script.src = 'https://your-domain.com/embed.js';
    script.setAttribute('data-chatbot-id', 'cb_abc123');
    script.setAttribute('data-debug', 'true');
    script.async = true;
    document.head.appendChild(script);
  })();
</script>
```

This enables additional console logging for troubleshooting.