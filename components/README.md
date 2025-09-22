# ChatWidget Component

A fully-featured, accessible chat widget component for the SaaS Chatbot Platform.

## Features

### ✅ Core Functionality
- **Floating Button UI**: 56px diameter circular button positioned in bottom-right corner
- **Expandable Chat Panel**: 360px on desktop, full-screen on mobile devices
- **Message History**: Scrollable message display with user/bot message differentiation
- **Typing Indicators**: Animated dots showing when bot is processing
- **Multi-line Input**: Textarea with auto-resize, Enter to send, Shift+Enter for new lines
- **Send Functionality**: Form submission with loading states and error handling

### ✅ Responsive Design
- **Mobile-First**: Full-screen chat panel on mobile devices
- **Desktop Optimized**: Fixed-size floating panel on larger screens
- **Smooth Transitions**: Hover effects and animations for better UX

### ✅ Accessibility Features
- **ARIA Live Regions**: Screen reader announcements for new messages
- **Keyboard Navigation**: Escape to close, Enter to send, Tab navigation
- **Semantic HTML**: Proper roles, labels, and descriptions
- **Focus Management**: Auto-focus on input when chat opens

### ✅ Error Handling & UX
- **Rate Limiting**: User-friendly messages for API limits
- **Network Errors**: Graceful handling of connection issues
- **Origin Validation**: Security error messages for unauthorized domains
- **Loading States**: Visual feedback during message processing

### ✅ Customization
- **Branding**: Configurable colors and bot avatar
- **Bot Name**: Customizable assistant name
- **Theming**: Tailwind CSS classes for easy styling

## Usage

### Basic Implementation

```tsx
import { ChatWidget } from '../components';
import { EmbedConfigResponse } from '../types';

const config: EmbedConfigResponse = {
  botName: 'Support Assistant',
  branding: {
    color: '#3B82F6',
    avatarUrl: '/avatar.png',
  },
  chatbotPublicId: 'cb_abc123',
};

export default function MyPage() {
  return (
    <div>
      {/* Your page content */}
      <ChatWidget 
        chatbotId="cb_abc123"
        config={config}
      />
    </div>
  );
}
```

### Embed Script (for external sites)

```tsx
import { EmbedScript } from '../components';

export default function EmbedPage() {
  return <EmbedScript chatbotId="cb_abc123" />;
}
```

## Component Architecture

### ChatWidget.tsx
Main component handling UI rendering and user interactions.

**Props:**
- `chatbotId: string` - Unique identifier for the chatbot
- `config: EmbedConfigResponse` - Configuration object with branding and settings
- `className?: string` - Optional CSS classes

### useChatWidget.ts
Custom hook managing chat state and API communication.

**Features:**
- Message state management
- API request handling with abort controllers
- Error state management
- Loading and typing indicators

### EmbedScript.tsx
Wrapper component for external embedding with configuration fetching.

**Features:**
- Automatic configuration loading
- Origin validation
- Error handling for unauthorized domains

## API Integration

The widget integrates with the following API endpoints:

- `POST /api/chat` - Send messages and receive responses
- `GET /api/embed/config/[chatbotId]` - Fetch widget configuration

### Message Flow

1. User types message and presses Enter
2. Message added to local state immediately
3. API request sent to `/api/chat`
4. Typing indicator shown while waiting
5. Response added to message history
6. Error handling for failed requests

## Styling

The component uses Tailwind CSS with the following design system:

### Colors
- Primary: Blue (`bg-blue-500`, `text-blue-600`)
- Success: Green (for sent messages)
- Error: Red (`bg-red-500`)
- Neutral: Gray shades for UI elements

### Spacing
- Chat panel: `w-80 h-96` on desktop
- Button: `w-14 h-14` (56px diameter)
- Padding: Consistent `p-4` for sections
- Margins: `mb-4` for spacing

### Typography
- Text sizes: `text-sm` for messages, `text-xs` for metadata
- Font weights: `font-medium` for headers, `font-normal` for content

## Testing

Run the validation script to verify implementation:

```bash
npx tsx scripts/validate-chat-widget.ts
```

Visit the test page to interact with the widget:

```bash
npm run dev
# Navigate to http://localhost:3000/test-widget
```

## Requirements Compliance

This implementation satisfies the following requirements:

- **5.1**: Floating button UI (56px diameter) in bottom-right corner ✅
- **5.2**: Expandable panel (360px desktop, full-screen mobile) ✅  
- **5.3**: Message processing with typing indicators ✅

## Browser Support

- Modern browsers with ES2017+ support
- Mobile Safari and Chrome
- Desktop Chrome, Firefox, Safari, Edge

## Performance Considerations

- **Lazy Loading**: Component only renders when needed
- **Request Cancellation**: Abort controllers prevent race conditions
- **Memory Management**: Proper cleanup of event listeners
- **Optimized Rendering**: Minimal re-renders with proper React patterns

## Security Features

- **Origin Validation**: Checks allowed domains before loading
- **Input Sanitization**: Prevents XSS through proper escaping
- **Rate Limiting**: Respects API limits with user feedback
- **Error Boundaries**: Graceful handling of component crashes