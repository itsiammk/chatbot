import { test, expect } from '@playwright/test';

/**
 * End-to-End Test Runner for SaaS Chatbot Platform
 * 
 * This file serves as a comprehensive test suite that validates all major user workflows:
 * 1. User signup and chatbot creation flow
 * 2. Knowledge base management workflows  
 * 3. Embed widget functionality on test pages
 * 4. Dashboard navigation and functionality
 * 
 * Requirements covered:
 * - 1.3: User authentication and account management
 * - 2.1: Chatbot creation and configuration
 * - 3.1: Knowledge base management
 * - 5.1: Chat widget functionality
 * - 5.2: Widget UI and interaction
 */

test.describe('Complete User Workflow Integration', () => {
  test('should complete full user journey from signup to chatbot usage', async ({ page }) => {
    // Mock all necessary APIs for the complete flow
    await page.addInitScript(() => {
      // Mock Firebase Auth
      window.firebase = {
        auth: () => ({
          createUserWithEmailAndPassword: () => Promise.resolve({
            user: {
              uid: 'test-user-123',
              email: 'test@example.com',
              displayName: 'Test User',
              getIdToken: () => Promise.resolve('mock-token')
            }
          }),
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

    // Mock registration API
    await page.route('**/api/auth/register', async route => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: {
            firebaseUid: 'test-user-123',
            email: 'test@example.com',
            name: 'Test User',
            plan: 'free'
          }
        })
      });
    });

    // Mock chatbot creation API
    await page.route('**/api/chatbot', async route => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            chatbot: {
              _id: 'chatbot-123',
              chatbotId: 'cb_test123',
              name: 'My First Chatbot',
              description: 'A test chatbot',
              originWhitelist: ['https://example.com'],
              branding: {
                color: '#3B82F6',
                avatarUrl: '/default-avatar.png',
                botName: 'TestBot'
              },
              isActive: true
            }
          })
        });
      } else {
        // GET request for user's chatbots
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            chatbots: [{
              _id: 'chatbot-123',
              chatbotId: 'cb_test123',
              name: 'My First Chatbot',
              description: 'A test chatbot',
              isActive: true,
              branding: {
                color: '#3B82F6',
                botName: 'TestBot'
              }
            }]
          })
        });
      }
    });

    // Mock knowledge base APIs
    await page.route('**/api/knowledge/cb_test123', async route => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            item: {
              _id: 'item-123',
              question: 'What are your business hours?',
              answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
              tags: ['hours'],
              createdAt: new Date().toISOString()
            }
          })
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            items: [{
              _id: 'item-123',
              question: 'What are your business hours?',
              answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
              tags: ['hours'],
              createdAt: new Date().toISOString()
            }],
            pagination: { page: 1, limit: 20, total: 1 }
          })
        });
      }
    });

    // Mock embed config API
    await page.route('**/api/embed/config/cb_test123', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          botName: 'TestBot',
          branding: {
            color: '#3B82F6',
            avatarUrl: '/default-avatar.png'
          },
          chatbotPublicId: 'cb_test123'
        })
      });
    });

    // Mock chat API
    await page.route('**/api/chat', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reply: 'We are open Monday to Friday, 9 AM to 5 PM.',
          source: 'kb',
          meta: { confidence: 0.95 }
        })
      });
    });

    // Mock analytics API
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

    // STEP 1: User Signup
    await page.goto('/signup');
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'password123');
    await page.fill('input[name="confirmPassword"]', 'password123');
    await page.check('input[name="accept-terms"]');
    await page.click('button[type="submit"]');

    // Should redirect to dashboard with onboarding
    await expect(page).toHaveURL(/\/dashboard\?onboarding=true/);

    // STEP 2: Chatbot Creation via Onboarding
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator('text=Create Your First Chatbot')).toBeVisible();
    
    await page.fill('input[name="name"]', 'My First Chatbot');
    await page.fill('textarea[name="description"]', 'A test chatbot for my website');
    await page.fill('input[name="website"]', 'https://example.com');
    await page.click('text=Create Chatbot');

    // Should close modal and show chatbot
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
    await expect(page.locator('text=My First Chatbot')).toBeVisible();

    // STEP 3: Knowledge Base Management
    await page.click('text=Knowledge Base');
    await expect(page).toHaveURL('/dashboard/knowledge');

    // Add knowledge item
    await page.click('text=Add Knowledge Item');
    await page.fill('input[name="question"]', 'What are your business hours?');
    await page.fill('textarea[name="answer"]', 'We are open Monday to Friday, 9 AM to 5 PM.');
    await page.fill('input[name="tags"]', 'hours');
    await page.click('text=Add Item');

    // Should show knowledge item
    await expect(page.locator('text=What are your business hours?')).toBeVisible();

    // STEP 4: Test Widget Functionality
    await page.goto('/test-widget');
    
    // Should show chat widget
    await expect(page.locator('button[aria-label="Open chat"]')).toBeVisible();
    
    // Open chat and test interaction
    await page.click('button[aria-label="Open chat"]');
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    
    await page.fill('textarea[placeholder*="Type your message"]', 'What are your business hours?');
    await page.press('textarea[placeholder*="Type your message"]', 'Enter');
    
    // Should show response from knowledge base
    await expect(page.locator('text=We are open Monday to Friday, 9 AM to 5 PM.')).toBeVisible();
    await expect(page.locator('text=📚 Knowledge Base')).toBeVisible();

    // STEP 5: Dashboard Navigation
    await page.goto('/dashboard');
    
    // Test navigation between sections
    await page.click('text=Settings');
    await expect(page).toHaveURL('/dashboard/settings');
    
    await page.click('text=Embed');
    await expect(page).toHaveURL('/dashboard/embed');
    
    await page.click('text=Analytics');
    await expect(page).toHaveURL('/dashboard/analytics');
    
    await page.click('text=Home');
    await expect(page).toHaveURL('/dashboard');

    // Verify complete workflow success
    await expect(page.locator('text=My First Chatbot')).toBeVisible();
    await expect(page.locator('text=Live')).toBeVisible();
  });

  test('should handle error scenarios gracefully throughout the workflow', async ({ page }) => {
    // Test error handling in signup
    await page.goto('/signup');
    
    // Try to submit without accepting terms
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'password123');
    await page.fill('input[name="confirmPassword"]', 'password123');
    await page.click('button[type="submit"]');
    
    await expect(page.locator('text=Please accept the terms of service')).toBeVisible();

    // Test password mismatch
    await page.fill('input[name="confirmPassword"]', 'different123');
    await page.check('input[name="accept-terms"]');
    await page.click('button[type="submit"]');
    
    await expect(page.locator('text=Passwords do not match')).toBeVisible();

    // Test API error handling
    await page.route('**/api/auth/register', async route => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Email already exists'
        })
      });
    });

    await page.fill('input[name="confirmPassword"]', 'password123');
    await page.click('button[type="submit"]');
    
    await expect(page.locator('text=Email already exists')).toBeVisible();
  });

  test('should work correctly on mobile devices', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    // Mock APIs for mobile test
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

    await page.route('**/api/chatbot/*', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          chatbots: [{
            _id: 'chatbot-123',
            chatbotId: 'cb_test123',
            name: 'Mobile Test Bot',
            isActive: true,
            branding: { color: '#3B82F6', botName: 'MobileBot' }
          }]
        })
      });
    });

    await page.route('**/api/embed/config/cb_test123', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          botName: 'MobileBot',
          branding: { color: '#3B82F6', avatarUrl: '/default-avatar.png' },
          chatbotPublicId: 'cb_test123'
        })
      });
    });

    await page.route('**/api/chat', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reply: 'Mobile response works!',
          source: 'kb'
        })
      });
    });

    // Test mobile dashboard
    await page.goto('/dashboard');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('text=Mobile Test Bot')).toBeVisible();

    // Test mobile widget
    await page.goto('/test-widget');
    await page.click('button[aria-label="Open chat"]');
    
    // On mobile, chat should be full screen
    const chatPanel = page.locator('[role="dialog"]');
    await expect(chatPanel).toBeVisible();
    
    const panelBox = await chatPanel.boundingBox();
    expect(panelBox?.width).toBeGreaterThan(300);
    expect(panelBox?.height).toBeGreaterThan(600);

    // Test mobile interaction
    await page.fill('textarea[placeholder*="Type your message"]', 'Mobile test message');
    await page.press('textarea[placeholder*="Type your message"]', 'Enter');
    
    await expect(page.locator('text=Mobile response works!')).toBeVisible();
  });

  test('should maintain accessibility standards throughout workflows', async ({ page }) => {
    // Mock basic APIs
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

    await page.route('**/api/embed/config/cb_test123', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          botName: 'Accessible Bot',
          branding: { color: '#3B82F6', avatarUrl: '/default-avatar.png' },
          chatbotPublicId: 'cb_test123'
        })
      });
    });

    // Test signup page accessibility
    await page.goto('/signup');
    
    // Check form labels
    await expect(page.locator('label[for="name"]')).toBeVisible();
    await expect(page.locator('label[for="email"]')).toBeVisible();
    await expect(page.locator('label[for="password"]')).toBeVisible();
    
    // Test keyboard navigation
    await page.keyboard.press('Tab');
    await expect(page.locator('input[name="name"]')).toBeFocused();

    // Test widget accessibility
    await page.goto('/test-widget');
    await page.click('button[aria-label="Open chat"]');
    
    // Check ARIA attributes
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toHaveAttribute('aria-labelledby');
    await expect(dialog).toHaveAttribute('aria-describedby');
    
    // Check live region for screen readers
    await expect(page.locator('[aria-live="polite"]')).toBeVisible();
    
    // Test keyboard navigation in chat
    await page.keyboard.press('Tab');
    await expect(page.locator('textarea[aria-label="Type your message"]')).toBeFocused();
  });
});