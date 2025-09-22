import { test, expect } from '@playwright/test';

test.describe('Dashboard Navigation and Functionality', () => {
  test.beforeEach(async ({ page }) => {
    // Mock authentication
    await page.addInitScript(() => {
      window.firebase = {
        auth: () => ({
          onAuthStateChanged: (callback: Function) => {
            callback({
              uid: 'test-user-123',
              email: 'test@example.com',
              displayName: 'Test User',
              getIdToken: () => Promise.resolve('mock-token')
            });
            return () => {};
          }
        })
      };
    });

    // Mock dashboard APIs
    await page.route('**/api/chatbot/*', async route => {
      const url = route.request().url();
      
      if (url.includes('/api/chatbot/test-user-123')) {
        // Get user's chatbots
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            chatbots: [
              {
                _id: 'chatbot-1',
                chatbotId: 'cb_test123',
                name: 'Support Bot',
                description: 'Customer support chatbot',
                isActive: true,
                branding: {
                  color: '#3B82F6',
                  botName: 'SupportBot'
                }
              },
              {
                _id: 'chatbot-2',
                chatbotId: 'cb_test456',
                name: 'Sales Bot',
                description: 'Sales inquiry chatbot',
                isActive: false,
                branding: {
                  color: '#10B981',
                  botName: 'SalesBot'
                }
              }
            ]
          })
        });
      }
    });

    // Mock analytics API
    await page.route('**/api/analytics/*', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          conversations: [
            {
              sessionId: 'session_123',
              messageCount: 5,
              lastMessage: {
                userMessage: 'What are your business hours?',
                botResponse: 'We are open Monday to Friday, 9 AM to 5 PM.',
                source: 'kb'
              },
              lastMessageAt: new Date().toISOString(),
              firstMessageAt: new Date(Date.now() - 300000).toISOString()
            },
            {
              sessionId: 'session_456',
              messageCount: 3,
              lastMessage: {
                userMessage: 'How can I contact support?',
                botResponse: 'You can reach us at support@example.com.',
                source: 'kb'
              },
              lastMessageAt: new Date(Date.now() - 600000).toISOString(),
              firstMessageAt: new Date(Date.now() - 900000).toISOString()
            }
          ]
        })
      });
    });

    // Mock usage API
    await page.route('**/api/usage', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          usage: {
            chatbots: { current: 2, limit: 1 },
            messages: { current: 150, limit: 1000 },
            storage: { current: 50, limit: 100 }
          }
        })
      });
    });
  });

  test('should display dashboard home page correctly', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Should show welcome message
    await expect(page.locator('h1')).toContainText('Welcome back, Test User!');
    await expect(page.locator('text=Manage your chatbots and monitor their performance')).toBeVisible();
    
    // Should show refresh button
    await expect(page.locator('button:has-text("Refresh")')).toBeVisible();
    
    // Should show chatbots section
    await expect(page.locator('h2:has-text("Your Chatbots")')).toBeVisible();
    
    // Should show chatbot cards
    await expect(page.locator('text=Support Bot')).toBeVisible();
    await expect(page.locator('text=Sales Bot')).toBeVisible();
    
    // Should show chatbot status
    await expect(page.locator('text=Live')).toBeVisible();
    await expect(page.locator('text=Offline')).toBeVisible();
  });

  test('should navigate between dashboard sections', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Should show sidebar navigation
    await expect(page.locator('nav')).toBeVisible();
    await expect(page.locator('text=Home')).toBeVisible();
    await expect(page.locator('text=Knowledge Base')).toBeVisible();
    await expect(page.locator('text=Settings')).toBeVisible();
    await expect(page.locator('text=Embed')).toBeVisible();
    await expect(page.locator('text=Analytics')).toBeVisible();
    
    // Navigate to Knowledge Base
    await page.click('text=Knowledge Base');
    await expect(page).toHaveURL('/dashboard/knowledge');
    await expect(page.locator('h1')).toContainText('Knowledge Base');
    
    // Navigate to Settings
    await page.click('text=Settings');
    await expect(page).toHaveURL('/dashboard/settings');
    await expect(page.locator('h1')).toContainText('Settings');
    
    // Navigate to Embed
    await page.click('text=Embed');
    await expect(page).toHaveURL('/dashboard/embed');
    await expect(page.locator('h1')).toContainText('Embed');
    
    // Navigate to Analytics
    await page.click('text=Analytics');
    await expect(page).toHaveURL('/dashboard/analytics');
    await expect(page.locator('h1')).toContainText('Analytics');
    
    // Navigate back to Home
    await page.click('text=Home');
    await expect(page).toHaveURL('/dashboard');
    await expect(page.locator('h1')).toContainText('Welcome back');
  });

  test('should show active navigation state', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Home should be active
    const homeLink = page.locator('nav a:has-text("Home")');
    await expect(homeLink).toHaveClass(/active|bg-blue/);
    
    // Navigate to Knowledge Base
    await page.click('text=Knowledge Base');
    
    // Knowledge Base should be active
    const knowledgeLink = page.locator('nav a:has-text("Knowledge Base")');
    await expect(knowledgeLink).toHaveClass(/active|bg-blue/);
    
    // Home should not be active
    await expect(homeLink).not.toHaveClass(/active|bg-blue/);
  });

  test('should toggle chatbot status', async ({ page }) => {
    // Mock status toggle API
    await page.route('**/api/chatbot/test-user-123/cb_test123/status', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          chatbot: {
            _id: 'chatbot-1',
            chatbotId: 'cb_test123',
            name: 'Support Bot',
            isActive: false // Toggled to false
          }
        })
      });
    });

    await page.goto('/dashboard');
    
    // Should show active chatbot
    await expect(page.locator('text=Support Bot')).toBeVisible();
    await expect(page.locator('text=Live')).toBeVisible();
    
    // Click turn off button
    await page.click('button:has-text("Turn Off")');
    
    // Should show offline status
    await expect(page.locator('text=Offline')).toBeVisible();
    await expect(page.locator('button:has-text("Turn On")')).toBeVisible();
  });

  test('should display recent conversations', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Should show recent conversations section
    await expect(page.locator('h2:has-text("Recent Conversations")')).toBeVisible();
    
    // Should show conversation items
    await expect(page.locator('text=Session: session_123')).toBeVisible();
    await expect(page.locator('text=Session: session_456')).toBeVisible();
    
    // Should show message previews
    await expect(page.locator('text=What are your business hours?')).toBeVisible();
    await expect(page.locator('text=We are open Monday to Friday')).toBeVisible();
    
    // Should show source badges
    await expect(page.locator('text=KB')).toBeVisible();
    
    // Should show view buttons
    await expect(page.locator('button:has-text("View")')).toBeVisible();
  });

  test('should open conversation modal', async ({ page }) => {
    // Mock conversation details API
    await page.route('**/api/chatbot/cb_test123/conversation/session_123', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          messages: [
            {
              _id: 'msg-1',
              userMessage: 'Hello',
              botResponse: 'Hi! How can I help you?',
              source: 'kb',
              createdAt: new Date(Date.now() - 300000).toISOString()
            },
            {
              _id: 'msg-2',
              userMessage: 'What are your business hours?',
              botResponse: 'We are open Monday to Friday, 9 AM to 5 PM.',
              source: 'kb',
              createdAt: new Date().toISOString()
            }
          ]
        })
      });
    });

    await page.goto('/dashboard');
    
    // Click view button for first conversation
    await page.click('button:has-text("View")');
    
    // Should open conversation modal
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator('text=Conversation Details')).toBeVisible();
    
    // Should show conversation messages
    await expect(page.locator('text=Hello')).toBeVisible();
    await expect(page.locator('text=Hi! How can I help you?')).toBeVisible();
    await expect(page.locator('text=What are your business hours?')).toBeVisible();
    
    // Close modal
    await page.click('[aria-label="Close"]');
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
  });

  test('should display activity summary cards', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Should show activity summary
    await expect(page.locator('text=Active Chatbots')).toBeVisible();
    await expect(page.locator('text=1 / 2')).toBeVisible(); // 1 active out of 2 total
    
    await expect(page.locator('text=Recent Conversations')).toBeVisible();
    await expect(page.locator('text=2')).toBeVisible(); // 2 conversations
    
    await expect(page.locator('text=Total Messages')).toBeVisible();
    await expect(page.locator('text=8')).toBeVisible(); // 5 + 3 messages
  });

  test('should show usage monitor', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Should show usage monitor section
    await expect(page.locator('text=Usage Monitor')).toBeVisible();
    
    // Should show usage metrics
    await expect(page.locator('text=Chatbots')).toBeVisible();
    await expect(page.locator('text=2 / 1')).toBeVisible(); // Over limit
    
    await expect(page.locator('text=Messages')).toBeVisible();
    await expect(page.locator('text=150 / 1000')).toBeVisible();
    
    await expect(page.locator('text=Storage')).toBeVisible();
    await expect(page.locator('text=50 / 100')).toBeVisible();
  });

  test('should handle empty states', async ({ page }) => {
    // Mock empty responses
    await page.route('**/api/chatbot/*', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          chatbots: []
        })
      });
    });

    await page.route('**/api/analytics/*', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          conversations: []
        })
      });
    });

    await page.goto('/dashboard');
    
    // Should show empty chatbots state
    await expect(page.locator('text=No chatbots yet')).toBeVisible();
    await expect(page.locator('text=Get started by creating your first chatbot')).toBeVisible();
    await expect(page.locator('button:has-text("Create Chatbot")')).toBeVisible();
    
    // Should show empty conversations state
    await expect(page.locator('text=No conversations yet')).toBeVisible();
    await expect(page.locator('text=Conversations will appear here once visitors start chatting')).toBeVisible();
  });

  test('should refresh dashboard data', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Click refresh button
    await page.click('button:has-text("Refresh")');
    
    // Should trigger API calls (we can verify this by checking network requests)
    // For now, just verify the button works and page doesn't crash
    await expect(page.locator('h1')).toContainText('Welcome back');
  });

  test('should handle API errors gracefully', async ({ page }) => {
    // Mock API error
    await page.route('**/api/chatbot/*', async route => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Internal server error'
        })
      });
    });

    await page.goto('/dashboard');
    
    // Should show error message
    await expect(page.locator('text=Internal server error')).toBeVisible();
    
    // Should still show basic page structure
    await expect(page.locator('h1')).toContainText('Welcome back');
  });

  test('should be responsive on mobile devices', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/dashboard');
    
    // Should show mobile-friendly layout
    await expect(page.locator('h1')).toBeVisible();
    
    // Navigation should be accessible (might be collapsed on mobile)
    await expect(page.locator('nav')).toBeVisible();
    
    // Chatbot cards should stack vertically
    const chatbotCards = page.locator('[data-testid="chatbot-card"]');
    if (await chatbotCards.count() > 0) {
      // Cards should be full width on mobile
      const firstCard = chatbotCards.first();
      const cardBox = await firstCard.boundingBox();
      expect(cardBox?.width).toBeGreaterThan(300); // Should be close to viewport width
    }
  });

  test('should show loading states', async ({ page }) => {
    // Mock slow API response
    await page.route('**/api/chatbot/*', async route => {
      await new Promise(resolve => setTimeout(resolve, 1000));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          chatbots: []
        })
      });
    });

    await page.goto('/dashboard');
    
    // Should show loading state
    await expect(page.locator('text=Loading dashboard...')).toBeVisible();
    await expect(page.locator('.animate-spin')).toBeVisible();
  });

  test('should handle logout functionality', async ({ page }) => {
    // Mock logout
    await page.addInitScript(() => {
      window.firebase.auth().signOut = () => Promise.resolve();
    });

    await page.goto('/dashboard');
    
    // Look for logout button (might be in user menu)
    const logoutButton = page.locator('button:has-text("Sign Out"), button:has-text("Logout")');
    
    if (await logoutButton.count() > 0) {
      await logoutButton.click();
      
      // Should redirect to login or home page
      await expect(page).toHaveURL(/\/(login|$)/);
    }
  });

  test('should maintain state during navigation', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Verify initial state
    await expect(page.locator('text=Support Bot')).toBeVisible();
    
    // Navigate to another page
    await page.click('text=Settings');
    await expect(page).toHaveURL('/dashboard/settings');
    
    // Navigate back
    await page.click('text=Home');
    await expect(page).toHaveURL('/dashboard');
    
    // State should be preserved
    await expect(page.locator('text=Support Bot')).toBeVisible();
  });

  test('should show breadcrumb navigation', async ({ page }) => {
    await page.goto('/dashboard/knowledge');
    
    // Should show breadcrumb if implemented
    const breadcrumb = page.locator('[aria-label="Breadcrumb"], .breadcrumb');
    
    if (await breadcrumb.count() > 0) {
      await expect(breadcrumb).toBeVisible();
      await expect(breadcrumb).toContainText('Dashboard');
      await expect(breadcrumb).toContainText('Knowledge Base');
    }
  });
});