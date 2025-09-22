(function() {
  'use strict';
  
  // Prevent multiple initializations
  if (window.ChatbotWidget) {
    return;
  }
  
  // Get chatbot ID from script tag
  const script = document.currentScript || document.querySelector('script[data-chatbot-id]');
  const chatbotId = script ? script.getAttribute('data-chatbot-id') : null;
  
  if (!chatbotId) {
    console.error('Chatbot Widget: No chatbot ID found in script tag');
    return;
  }
  
  // Configuration
  const API_BASE = script.getAttribute('data-api-base') || 'https://your-domain.com';
  const CONFIG_ENDPOINT = `${API_BASE}/api/embed/config/${chatbotId}`;
  const CHAT_ENDPOINT = `${API_BASE}/api/chat`;
  
  // Widget state
  let isOpen = false;
  let config = null;
  let sessionId = null;
  let messages = [];
  let shadowRoot = null;
  let retryCount = 0;
  const MAX_RETRIES = 3;
  
  // Generate session ID
  function generateSessionId() {
    return 'sess_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  }
  
  // Validate current origin
  function validateOrigin() {
    const currentOrigin = window.location.origin;
    const currentHost = window.location.hostname;
    
    // Basic validation - in production this would be more sophisticated
    if (currentHost === 'localhost' || currentHost === '127.0.0.1') {
      return true; // Allow localhost for development
    }
    
    return true; // Server-side validation is the primary security measure
  }
  
  // Retry with exponential backoff
  function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  async function fetchWithRetry(url, options = {}, retries = MAX_RETRIES) {
    for (let i = 0; i <= retries; i++) {
      try {
        const response = await fetch(url, {
          ...options,
          headers: {
            'Content-Type': 'application/json',
            'Origin': window.location.origin,
            ...options.headers,
          },
        });
        
        if (response.ok) {
          return response;
        }
        
        // Don't retry on client errors (4xx)
        if (response.status >= 400 && response.status < 500) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        // Retry on server errors (5xx)
        if (i < retries) {
          await delay(Math.pow(2, i) * 1000); // Exponential backoff
          continue;
        }
        
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        
      } catch (error) {
        if (i === retries) {
          throw error;
        }
        
        // Don't retry on network errors that are likely permanent
        if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
          if (i < retries) {
            await delay(Math.pow(2, i) * 1000);
            continue;
          }
        }
        
        throw error;
      }
    }
  }
  
  // Create widget with Shadow DOM isolation
  function createWidget() {
    const widgetContainer = document.createElement('div');
    widgetContainer.id = 'chatbot-widget-container';
    
    // Create shadow root for CSS isolation
    shadowRoot = widgetContainer.attachShadow({ mode: 'closed' });
    
    // Create styles
    const styles = `
      <style>
        :host {
          position: fixed !important;
          bottom: 20px !important;
          right: 20px !important;
          z-index: 2147483647 !important; /* Maximum z-index */
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif !important;
          font-size: 14px !important;
          line-height: 1.4 !important;
          color: #333 !important;
          box-sizing: border-box !important;
        }
        
        * {
          box-sizing: border-box !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        
        .chatbot-button {
          width: 56px !important;
          height: 56px !important;
          border-radius: 50% !important;
          background: ${config.branding.color || '#3B82F6'} !important;
          border: none !important;
          cursor: pointer !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          transition: all 0.3s ease !important;
          outline: none !important;
        }
        
        .chatbot-button:hover {
          transform: scale(1.05) !important;
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2) !important;
        }
        
        .chatbot-button:focus {
          outline: 2px solid ${config.branding.color || '#3B82F6'} !important;
          outline-offset: 2px !important;
        }
        
        .chatbot-button svg {
          width: 24px !important;
          height: 24px !important;
          fill: white !important;
        }
        
        .chatbot-panel {
          position: absolute !important;
          bottom: 70px !important;
          right: 0 !important;
          width: 360px !important;
          height: 500px !important;
          background: white !important;
          border-radius: 12px !important;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12) !important;
          display: none !important;
          flex-direction: column !important;
          overflow: hidden !important;
          border: 1px solid #e5e7eb !important;
        }
        
        .chatbot-panel.open {
          display: flex !important;
        }
        
        @media (max-width: 480px) {
          .chatbot-panel {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            bottom: 0 !important;
            width: 100% !important;
            height: 100% !important;
            border-radius: 0 !important;
          }
        }
        
        .chatbot-header {
          background: ${config.branding.color || '#3B82F6'} !important;
          color: white !important;
          padding: 16px !important;
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
        }
        
        .chatbot-title {
          font-weight: 600 !important;
          font-size: 16px !important;
        }
        
        .chatbot-close {
          background: none !important;
          border: none !important;
          color: white !important;
          cursor: pointer !important;
          padding: 4px !important;
          border-radius: 4px !important;
          outline: none !important;
        }
        
        .chatbot-close:hover {
          background: rgba(255, 255, 255, 0.1) !important;
        }
        
        .chatbot-close:focus {
          outline: 2px solid white !important;
          outline-offset: 2px !important;
        }
        
        .chatbot-messages {
          flex: 1 !important;
          overflow-y: auto !important;
          padding: 16px !important;
          display: flex !important;
          flex-direction: column !important;
          gap: 12px !important;
        }
        
        .message {
          max-width: 80% !important;
          padding: 12px 16px !important;
          border-radius: 18px !important;
          font-size: 14px !important;
          line-height: 1.4 !important;
          word-wrap: break-word !important;
        }
        
        .message.user {
          background: #f3f4f6 !important;
          align-self: flex-end !important;
          margin-left: auto !important;
          color: #374151 !important;
        }
        
        .message.bot {
          background: ${config.branding.color || '#3B82F6'}20 !important;
          align-self: flex-start !important;
          color: #374151 !important;
        }
        
        .message.error {
          background: #fef2f2 !important;
          color: #dc2626 !important;
          border: 1px solid #fecaca !important;
        }
        
        .typing-indicator {
          display: flex !important;
          align-items: center !important;
          gap: 4px !important;
          padding: 12px 16px !important;
          background: ${config.branding.color || '#3B82F6'}20 !important;
          border-radius: 18px !important;
          max-width: 80px !important;
          align-self: flex-start !important;
        }
        
        .typing-dot {
          width: 6px !important;
          height: 6px !important;
          background: ${config.branding.color || '#3B82F6'} !important;
          border-radius: 50% !important;
          animation: typing 1.4s infinite ease-in-out !important;
        }
        
        .typing-dot:nth-child(2) { animation-delay: 0.2s !important; }
        .typing-dot:nth-child(3) { animation-delay: 0.4s !important; }
        
        @keyframes typing {
          0%, 60%, 100% { transform: translateY(0) !important; }
          30% { transform: translateY(-10px) !important; }
        }
        
        .chatbot-input-container {
          padding: 16px !important;
          border-top: 1px solid #e5e5e5 !important;
          display: flex !important;
          gap: 8px !important;
        }
        
        .chatbot-input {
          flex: 1 !important;
          border: 1px solid #d1d5db !important;
          border-radius: 20px !important;
          padding: 10px 16px !important;
          font-size: 14px !important;
          outline: none !important;
          resize: none !important;
          max-height: 100px !important;
          font-family: inherit !important;
        }
        
        .chatbot-input:focus {
          border-color: ${config.branding.color || '#3B82F6'} !important;
          box-shadow: 0 0 0 2px ${config.branding.color || '#3B82F6'}20 !important;
        }
        
        .chatbot-send {
          background: ${config.branding.color || '#3B82F6'} !important;
          border: none !important;
          border-radius: 50% !important;
          width: 40px !important;
          height: 40px !important;
          cursor: pointer !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          outline: none !important;
        }
        
        .chatbot-send:disabled {
          opacity: 0.5 !important;
          cursor: not-allowed !important;
        }
        
        .chatbot-send:hover:not(:disabled) {
          opacity: 0.9 !important;
        }
        
        .chatbot-send:focus {
          outline: 2px solid ${config.branding.color || '#3B82F6'} !important;
          outline-offset: 2px !important;
        }
        
        .chatbot-send svg {
          width: 16px !important;
          height: 16px !important;
          fill: white !important;
        }
        
        .error-message {
          text-align: center !important;
          padding: 20px !important;
          color: #dc2626 !important;
          font-size: 14px !important;
        }
        
        .retry-button {
          background: ${config.branding.color || '#3B82F6'} !important;
          color: white !important;
          border: none !important;
          padding: 8px 16px !important;
          border-radius: 6px !important;
          cursor: pointer !important;
          margin-top: 10px !important;
          font-size: 12px !important;
        }
        
        .retry-button:hover {
          opacity: 0.9 !important;
        }
      </style>
    `;
    
    const html = `
      <button class="chatbot-button" aria-label="Open chat" role="button">
        <svg viewBox="0 0 24 24">
          <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/>
        </svg>
      </button>
      
      <div class="chatbot-panel" role="dialog" aria-labelledby="chatbot-title" aria-hidden="true">
        <div class="chatbot-header">
          <div class="chatbot-title" id="chatbot-title">${config.botName || 'Chat Assistant'}</div>
          <button class="chatbot-close" aria-label="Close chat" role="button">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
            </svg>
          </button>
        </div>
        
        <div class="chatbot-messages" role="log" aria-live="polite" aria-label="Chat messages">
          <div class="message bot">
            Hi! I'm ${config.botName || 'your assistant'}. How can I help you today?
          </div>
        </div>
        
        <div class="chatbot-input-container">
          <textarea 
            class="chatbot-input" 
            placeholder="Type your message..." 
            rows="1"
            aria-label="Type your message"
            maxlength="1000"
          ></textarea>
          <button class="chatbot-send" aria-label="Send message" role="button">
            <svg viewBox="0 0 24 24">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
            </svg>
          </button>
        </div>
      </div>
    `;
    
    shadowRoot.innerHTML = styles + html;
    return widgetContainer;
  }
  
  // Show typing indicator
  function showTyping() {
    const messagesContainer = shadowRoot.querySelector('.chatbot-messages');
    if (!messagesContainer) return;
    
    const typingIndicator = document.createElement('div');
    typingIndicator.className = 'typing-indicator';
    typingIndicator.id = 'typing-indicator';
    typingIndicator.innerHTML = `
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    `;
    messagesContainer.appendChild(typingIndicator);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }
  
  // Hide typing indicator
  function hideTyping() {
    const typingIndicator = shadowRoot.querySelector('#typing-indicator');
    if (typingIndicator) {
      typingIndicator.remove();
    }
  }
  
  // Add message to chat
  function addMessage(text, isUser = false, isError = false) {
    const messagesContainer = shadowRoot.querySelector('.chatbot-messages');
    if (!messagesContainer) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isUser ? 'user' : 'bot'}${isError ? ' error' : ''}`;
    messageDiv.textContent = text;
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // Store message
    messages.push({ text, isUser, isError, timestamp: Date.now() });
  }
  
  // Show error message with retry option
  function showError(message, canRetry = false, retryCallback = null) {
    const messagesContainer = shadowRoot.querySelector('.chatbot-messages');
    if (!messagesContainer) return;
    
    const errorDiv = document.createElement('div');
    errorDiv.className = 'message bot error';
    errorDiv.innerHTML = `
      ${message}
      ${canRetry && retryCallback ? '<br><button class="retry-button">Try Again</button>' : ''}
    `;
    
    if (canRetry && retryCallback) {
      const retryButton = errorDiv.querySelector('.retry-button');
      retryButton.addEventListener('click', retryCallback);
    }
    
    messagesContainer.appendChild(errorDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }
  
  // Send message to API
  async function sendMessage(message, isRetry = false) {
    try {
      showTyping();
      
      const response = await fetchWithRetry(CHAT_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify({
          chatbotId: chatbotId,
          sessionId: sessionId,
          message: message,
        }),
      });
      
      hideTyping();
      
      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }
      
      addMessage(data.reply || 'I received your message but had trouble generating a response.');
      
    } catch (error) {
      hideTyping();
      console.error('Chat API error:', error);
      
      let errorMessage = "I'm having trouble responding right now.";
      let canRetry = false;
      
      if (error.message.includes('403') || error.message.includes('Origin not authorized')) {
        errorMessage = "❌ This chat widget is not authorized for this website. Please contact the website owner.";
      } else if (error.message.includes('429') || error.message.includes('Rate limit')) {
        errorMessage = "⏱️ Too many requests. Please wait a moment before trying again.";
        canRetry = true;
      } else if (error.message.includes('404') || error.message.includes('not found')) {
        errorMessage = "❌ Chat service is not available. Please contact support.";
      } else if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
        errorMessage = "🌐 Connection failed. Please check your internet connection.";
        canRetry = true;
      } else if (error.message.includes('500') || error.message.includes('Internal server error')) {
        errorMessage = "⚠️ Service temporarily unavailable. Please try again in a moment.";
        canRetry = true;
      } else {
        errorMessage = "⚠️ Something went wrong. Please try again.";
        canRetry = !isRetry; // Don't allow retry if this was already a retry
      }
      
      if (canRetry && !isRetry) {
        showError(errorMessage, true, () => sendMessage(message, true));
      } else {
        addMessage(errorMessage, false, true);
      }
    }
  }
  
  // Initialize widget
  async function initWidget() {
    try {
      // Validate origin before proceeding
      if (!validateOrigin()) {
        console.error('Chatbot Widget: Origin validation failed');
        return;
      }
      
      // Fetch configuration with retry logic
      const response = await fetchWithRetry(CONFIG_ENDPOINT);
      const data = await response.json();
      
      if (data.error) {
        throw new Error(data.error);
      }
      
      config = data.config || data; // Handle different response formats
      sessionId = generateSessionId();
      
      // Create and append widget
      const widget = createWidget();
      document.body.appendChild(widget);
      
      // Add event listeners using shadow DOM
      const button = shadowRoot.querySelector('.chatbot-button');
      const panel = shadowRoot.querySelector('.chatbot-panel');
      const closeBtn = shadowRoot.querySelector('.chatbot-close');
      const input = shadowRoot.querySelector('.chatbot-input');
      const sendBtn = shadowRoot.querySelector('.chatbot-send');
      
      if (!button || !panel || !closeBtn || !input || !sendBtn) {
        throw new Error('Failed to find widget elements');
      }
      
      button.addEventListener('click', () => {
        isOpen = !isOpen;
        panel.classList.toggle('open', isOpen);
        panel.setAttribute('aria-hidden', !isOpen);
        if (isOpen) {
          input.focus();
        }
      });
      
      closeBtn.addEventListener('click', () => {
        isOpen = false;
        panel.classList.remove('open');
        panel.setAttribute('aria-hidden', 'true');
      });
      
      // Handle input
      function handleSend() {
        const message = input.value.trim();
        if (message && message.length <= 1000) {
          addMessage(message, true);
          sendMessage(message);
          input.value = '';
          input.style.height = 'auto';
          sendBtn.disabled = true;
          setTimeout(() => { sendBtn.disabled = false; }, 1000); // Prevent spam
        }
      }
      
      sendBtn.addEventListener('click', handleSend);
      
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSend();
        }
      });
      
      // Auto-resize textarea
      input.addEventListener('input', () => {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 100) + 'px';
        
        // Update send button state
        sendBtn.disabled = !input.value.trim() || input.value.length > 1000;
      });
      
      // Close on escape
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isOpen) {
          isOpen = false;
          panel.classList.remove('open');
          panel.setAttribute('aria-hidden', 'true');
        }
      });
      
      console.log('Chatbot widget initialized successfully');
      
    } catch (error) {
      console.error('Failed to initialize chatbot widget:', error);
      
      // Show fallback error message
      showFallbackError(error);
    }
  }
  
  // Show fallback error when widget fails to initialize
  function showFallbackError(error) {
    const fallbackContainer = document.createElement('div');
    fallbackContainer.style.cssText = `
      position: fixed !important;
      bottom: 20px !important;
      right: 20px !important;
      z-index: 2147483647 !important;
      background: #fee2e2 !important;
      border: 1px solid #fecaca !important;
      border-radius: 8px !important;
      padding: 12px 16px !important;
      max-width: 300px !important;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      font-size: 14px !important;
      color: #dc2626 !important;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
    `;
    
    let errorMessage = '❌ Chat widget failed to load.';
    
    if (error.message.includes('403') || error.message.includes('Origin not authorized')) {
      errorMessage = '❌ Chat widget not authorized for this site.';
    } else if (error.message.includes('404') || error.message.includes('not found')) {
      errorMessage = '❌ Chat service not found.';
    } else if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
      errorMessage = '🌐 Chat widget failed to connect.';
    }
    
    fallbackContainer.innerHTML = `
      <div style="margin-bottom: 8px !important;">${errorMessage}</div>
      <button onclick="this.parentElement.remove()" style="
        background: #dc2626 !important;
        color: white !important;
        border: none !important;
        padding: 4px 8px !important;
        border-radius: 4px !important;
        font-size: 12px !important;
        cursor: pointer !important;
      ">Dismiss</button>
    `;
    
    document.body.appendChild(fallbackContainer);
    
    // Auto-remove after 10 seconds
    setTimeout(() => {
      if (fallbackContainer.parentElement) {
        fallbackContainer.remove();
      }
    }, 10000);
  }
  
  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWidget);
  } else {
    initWidget();
  }
  
  // Export widget API
  window.ChatbotWidget = {
    open: () => {
      if (shadowRoot) {
        const panel = shadowRoot.querySelector('.chatbot-panel');
        const input = shadowRoot.querySelector('.chatbot-input');
        if (panel && input) {
          isOpen = true;
          panel.classList.add('open');
          panel.setAttribute('aria-hidden', 'false');
          input.focus();
        }
      }
    },
    close: () => {
      if (shadowRoot) {
        const panel = shadowRoot.querySelector('.chatbot-panel');
        if (panel) {
          isOpen = false;
          panel.classList.remove('open');
          panel.setAttribute('aria-hidden', 'true');
        }
      }
    },
    toggle: () => {
      if (isOpen) {
        window.ChatbotWidget.close();
      } else {
        window.ChatbotWidget.open();
      }
    },
    sendMessage: (message) => {
      if (typeof message === 'string' && message.trim() && message.length <= 1000) {
        addMessage(message, true);
        sendMessage(message);
      }
    },
    isOpen: () => isOpen,
    getMessages: () => [...messages], // Return copy of messages
    clearMessages: () => {
      messages = [];
      if (shadowRoot) {
        const messagesContainer = shadowRoot.querySelector('.chatbot-messages');
        if (messagesContainer) {
          messagesContainer.innerHTML = `
            <div class="message bot">
              Hi! I'm ${config?.botName || 'your assistant'}. How can I help you today?
            </div>
          `;
        }
      }
    }
  };
  
})();