import { test, expect } from '@playwright/test';

test.describe('Embed Widget Functionality', () => {
  test.beforeEach(async ({ page }) => {
    // Mock embed configuration API
    await page.route('**/api/embed/config/cb_test123', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          botName: 'Support Assistant',
          branding: {
            color: '#3B82F6',
            avatarUrl: '/next.svg'
          },
          chatbotPublicId: 'cb_test123'
        })
      });
    });

    // Mock chat API
    await page.route('**/api/chat', async route => {
      const requestBody = await route.request().postDataJSON();
      
      // Simulate different responses based on message content
      let response = {
        reply: 'I can help you with that! Is there anything specific you\'d like to know?',
        source: 'kb' as const,
        meta: {
          confidence: 0.85
        }
      };

      if (requestBody.message.toLowerCase().includes('hours')) {
        response = {
          reply: 'We are open Monday to Friday, 9 AM to 5 PM.',
          source: 'kb' as const,
          meta: {
            confidence: 0.95
          }
        };
      } else if (requestBody.message.toLowerCase().includes('support')) {
        response = {
          reply: 'You can reach our support team at support@example.com or use this chat.',
          source: 'kb' as const,
          meta: {
            confidence: 0.90
          }
        };
      } else if (requestBody.message.toLowerCase().includes('unknown')) {
        response = {
          reply: 'I\'m not sure about that specific question. Let me connect you with a human agent who can help.',
          source: 'llm' as const,
          meta: {
            fallback: true
          }
        };
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(response)
      });
    });
  });

  test('should display chat widget on test page', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Should show test page content
    await expect(page.locator('h1')).toContainText('Chat Widget Test Page');
    
    // Should show floating chat button
    await expect(page.locator('button[aria-label="Open chat"]')).toBeVisible();
    
    // Button should be positioned in bottom-right corner
    const chatButton = page.locator('button[aria-label="Open chat"]');
    const buttonBox = await chatButton.boundingBox();
    const pageBox = await page.locator('body').boundingBox();
    
    expect(buttonBox).toBeTruthy();
    expect(pageBox).toBeTruthy();
    
    if (buttonBox && pageBox) {
      // Button should be near bottom-right corner
      expect(buttonBox.x + buttonBox.width).toBeGreaterThan(pageBox.width - 100);
      expect(buttonBox.y + buttonBox.height).toBeGreaterThan(pageBox.height - 100);
    }
  });

  test('should open and close chat panel', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Initially chat panel should not be visible
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
    
    // Click chat button to open
    await page.click('button[aria-label="Open chat"]');
    
    // Chat panel should be visible
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator('text=Support Assistant')).toBeVisible();
    await expect(page.locator('text=Online now')).toBeVisible();
    
    // Button should change to close state
    await expect(page.locator('button[aria-label="Close chat"]')).toBeVisible();
    
    // Click close button in header
    await page.click('[aria-label="Close chat"]:not(button[aria-label="Close chat"]:first-child)');
    
    // Chat panel should be hidden
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
    await expect(page.locator('button[aria-label="Open chat"]')).toBeVisible();
  });

  test('should close chat panel with Escape key', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    
    // Press Escape key
    await page.keyboard.press('Escape');
    
    // Chat panel should be hidden
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
  });

  test('should send and receive messages', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    
    // Should show welcome message
    await expect(page.locator('text=Hi! How can I help you today?')).toBeVisible();
    
    // Type and send a message
    await page.fill('textarea[placeholder*="Type your message"]', 'What are your business hours?');
    await page.click('button[aria-label="Send message"]');
    
    // Should show user message
    await expect(page.locator('text=What are your business hours?')).toBeVisible();
    
    // Should show typing indicator
    await expect(page.locator('.animate-bounce')).toBeVisible();
    
    // Should show bot response
    await expect(page.locator('text=We are open Monday to Friday, 9 AM to 5 PM.')).toBeVisible();
    
    // Should show knowledge base source indicator
    await expect(page.locator('text=📚 Knowledge Base')).toBeVisible();
  });

  test('should send message with Enter key', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    
    // Type message and press Enter
    await page.fill('textarea[placeholder*="Type your message"]', 'How can I contact support?');
    await page.press('textarea[placeholder*="Type your message"]', 'Enter');
    
    // Should send message
    await expect(page.locator('text=How can I contact support?')).toBeVisible();
    await expect(page.locator('text=You can reach our support team at support@example.com')).toBeVisible();
  });

  test('should support multi-line messages with Shift+Enter', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    
    // Type multi-line message
    const textarea = page.locator('textarea[placeholder*="Type your message"]');
    await textarea.fill('Line 1');
    await textarea.press('Shift+Enter');
    await textarea.type('Line 2');
    await textarea.press('Shift+Enter');
    await textarea.type('Line 3');
    
    // Should show multi-line content in textarea
    await expect(textarea).toHaveValue('Line 1\nLine 2\nLine 3');
    
    // Send message
    await page.press('textarea[placeholder*="Type your message"]', 'Enter');
    
    // Should show multi-line message
    await expect(page.locator('text=Line 1\nLine 2\nLine 3')).toBeVisible();
  });

  test('should auto-resize textarea based on content', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    
    const textarea = page.locator('textarea[placeholder*="Type your message"]');
    
    // Get initial height
    const initialHeight = await textarea.evaluate(el => el.offsetHeight);
    
    // Type long message
    await textarea.fill('This is a very long message that should cause the textarea to expand in height to accommodate the additional content that spans multiple lines.');
    
    // Height should increase
    const expandedHeight = await textarea.evaluate(el => el.offsetHeight);
    expect(expandedHeight).toBeGreaterThan(initialHeight);
  });

  test('should show different source indicators', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    
    // Send knowledge base query
    await page.fill('textarea[placeholder*="Type your message"]', 'What are your hours?');
    await page.press('textarea[placeholder*="Type your message"]', 'Enter');
    
    // Should show KB source
    await expect(page.locator('text=📚 Knowledge Base')).toBeVisible();
    
    // Send unknown query that triggers AI fallback
    await page.fill('textarea[placeholder*="Type your message"]', 'Tell me about unknown topic');
    await page.press('textarea[placeholder*="Type your message"]', 'Enter');
    
    // Should show AI source
    await expect(page.locator('text=🤖 AI Assistant')).toBeVisible();
  });

  test('should handle loading states', async ({ page }) => {
    // Mock slow API response
    await page.route('**/api/chat', async route => {
      await new Promise(resolve => setTimeout(resolve, 1000));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reply: 'This is a delayed response.',
          source: 'kb'
        })
      });
    });

    await page.goto('/test-widget');
    
    // Open chat and send message
    await page.click('button[aria-label="Open chat"]');
    await page.fill('textarea[placeholder*="Type your message"]', 'Test message');
    await page.click('button[aria-label="Send message"]');
    
    // Should show loading state
    await expect(page.locator('button[aria-label="Send message"]')).toBeDisabled();
    await expect(page.locator('.animate-spin')).toBeVisible();
    await expect(page.locator('textarea[placeholder*="Type your message"]')).toBeDisabled();
    
    // Should show typing indicator
    await expect(page.locator('.animate-bounce')).toBeVisible();
  });

  test('should handle API errors gracefully', async ({ page }) => {
    // Mock API error
    await page.route('**/api/chat', async route => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Internal server error'
        })
      });
    });

    await page.goto('/test-widget');
    
    // Open chat and send message
    await page.click('button[aria-label="Open chat"]');
    await page.fill('textarea[placeholder*="Type your message"]', 'Test message');
    await page.press('textarea[placeholder*="Type your message"]', 'Enter');
    
    // Should show error message
    await expect(page.locator('text=Internal server error')).toBeVisible();
    await expect(page.locator('text=Try refreshing the page')).toBeVisible();
  });

  test('should be responsive on mobile devices', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    
    // On mobile, chat should be full screen
    const chatPanel = page.locator('[role="dialog"]');
    await expect(chatPanel).toBeVisible();
    
    // Check if chat panel covers most of the screen
    const panelBox = await chatPanel.boundingBox();
    expect(panelBox).toBeTruthy();
    
    if (panelBox) {
      expect(panelBox.width).toBeGreaterThan(300); // Should be close to viewport width
      expect(panelBox.height).toBeGreaterThan(600); // Should be close to viewport height
    }
  });

  test('should maintain chat history during session', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat and send multiple messages
    await page.click('button[aria-label="Open chat"]');
    
    await page.fill('textarea[placeholder*="Type your message"]', 'First message');
    await page.press('textarea[placeholder*="Type your message"]', 'Enter');
    await expect(page.locator('text=First message')).toBeVisible();
    
    await page.fill('textarea[placeholder*="Type your message"]', 'Second message');
    await page.press('textarea[placeholder*="Type your message"]', 'Enter');
    await expect(page.locator('text=Second message')).toBeVisible();
    
    // Close and reopen chat
    await page.click('[aria-label="Close chat"]:not(button[aria-label="Close chat"]:first-child)');
    await page.click('button[aria-label="Open chat"]');
    
    // Messages should still be visible
    await expect(page.locator('text=First message')).toBeVisible();
    await expect(page.locator('text=Second message')).toBeVisible();
  });

  test('should scroll to bottom when new messages arrive', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    
    // Send multiple messages to create scrollable content
    for (let i = 1; i <= 10; i++) {
      await page.fill('textarea[placeholder*="Type your message"]', `Message ${i}`);
      await page.press('textarea[placeholder*="Type your message"]', 'Enter');
      await expect(page.locator(`text=Message ${i}`)).toBeVisible();
    }
    
    // The last message should be visible (scrolled to bottom)
    await expect(page.locator('text=Message 10')).toBeVisible();
    
    // The messages container should be scrolled to bottom
    const messagesContainer = page.locator('[role="dialog"] > div:nth-child(2)');
    const isScrolledToBottom = await messagesContainer.evaluate(el => {
      return el.scrollTop + el.clientHeight >= el.scrollHeight - 10; // Allow 10px tolerance
    });
    expect(isScrolledToBottom).toBe(true);
  });

  test('should focus input when chat opens', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    
    // Input should be focused
    const textarea = page.locator('textarea[placeholder*="Type your message"]');
    await expect(textarea).toBeFocused();
  });

  test('should work with embed script on external page', async ({ page }) => {
    await page.goto('/test-embed?chatbot=cb_test123');
    
    // Should show embed test page
    await expect(page.locator('h1')).toContainText('Chatbot Preview');
    
    // Should show widget status
    await expect(page.locator('text=Widget Loaded')).toBeVisible();
    
    // Should show floating chat button
    await expect(page.locator('button[aria-label="Open chat"]')).toBeVisible();
    
    // Test widget controls
    await page.click('text=Open Chat');
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    
    await page.click('text=Close Chat');
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
    
    await page.click('text=Toggle Chat');
    await expect(page.locator('[role="dialog"]')).toBeVisible();
  });

  test('should handle missing chatbot ID in embed', async ({ page }) => {
    await page.goto('/test-embed');
    
    // Should show error state
    await expect(page.locator('text=Missing Chatbot ID')).toBeVisible();
    await expect(page.locator('text=Please provide a chatbot ID in the URL parameters')).toBeVisible();
  });

  test('should have proper accessibility features', async ({ page }) => {
    await page.goto('/test-widget');
    
    // Open chat
    await page.click('button[aria-label="Open chat"]');
    
    // Check ARIA attributes
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toHaveAttribute('aria-labelledby', 'chat-title');
    await expect(dialog).toHaveAttribute('aria-describedby', 'chat-description');
    
    // Check button labels
    await expect(page.locator('button[aria-label="Send message"]')).toBeVisible();
    await expect(page.locator('textarea[aria-label="Type your message"]')).toBeVisible();
    
    // Check live region for screen readers
    await expect(page.locator('[aria-live="polite"]')).toBeVisible();
    
    // Test keyboard navigation
    await page.keyboard.press('Tab');
    await expect(page.locator('textarea[placeholder*="Type your message"]')).toBeFocused();
    
    await page.keyboard.press('Tab');
    await expect(page.locator('button[aria-label="Send message"]')).toBeFocused();
  });
});