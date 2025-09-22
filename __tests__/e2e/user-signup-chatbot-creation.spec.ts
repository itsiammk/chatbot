import { test, expect } from '@playwright/test';

test.describe('User Signup and Chatbot Creation Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Mock Firebase Auth for testing
    await page.addInitScript(() => {
      // Mock Firebase Auth
      window.firebase = {
        auth: () => ({
          signInWithEmailAndPassword: () => Promise.resolve({
            user: {
              uid: 'test-user-123',
              email: 'test@example.com',
              displayName: 'Test User',
              getIdToken: () => Promise.resolve('mock-token')
            }
          }),
          createUserWithEmailAndPassword: () => Promise.resolve({
            user: {
              uid: 'test-user-123',
              email: 'test@example.com',
              displayName: 'Test User',
              getIdToken: () => Promise.resolve('mock-token')
            }
          }),
          signInWithPopup: () => Promise.resolve({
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
          },
          signOut: () => Promise.resolve()
        })
      };
    });

    // Mock API responses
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
      }
    });
  });

  test('should complete user signup flow with email and password', async ({ page }) => {
    // Navigate to signup page
    await page.goto('/signup');
    
    // Verify signup page elements
    await expect(page.locator('h2')).toContainText('Create your account');
    await expect(page.locator('input[name="name"]')).toBeVisible();
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('input[name="confirmPassword"]')).toBeVisible();
    await expect(page.locator('input[name="accept-terms"]')).toBeVisible();

    // Fill out signup form
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'password123');
    await page.fill('input[name="confirmPassword"]', 'password123');
    await page.check('input[name="accept-terms"]');

    // Submit form
    await page.click('button[type="submit"]');

    // Should redirect to dashboard with onboarding
    await expect(page).toHaveURL(/\/dashboard\?onboarding=true/);
  });

  test('should validate form fields and show errors', async ({ page }) => {
    await page.goto('/signup');

    // Try to submit empty form
    await page.click('button[type="submit"]');
    
    // Should show validation error
    await expect(page.locator('text=Please enter your name')).toBeVisible();

    // Fill name but leave email empty
    await page.fill('input[name="name"]', 'Test User');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Please enter your email address')).toBeVisible();

    // Fill email but use short password
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', '123');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Password must be at least 6 characters long')).toBeVisible();

    // Use mismatched passwords
    await page.fill('input[name="password"]', 'password123');
    await page.fill('input[name="confirmPassword"]', 'different123');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Passwords do not match')).toBeVisible();

    // Don't accept terms
    await page.fill('input[name="confirmPassword"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Please accept the terms of service')).toBeVisible();
  });

  test('should complete Google OAuth signup', async ({ page }) => {
    await page.goto('/signup');

    // Accept terms first
    await page.check('input[name="accept-terms"]');

    // Click Google signup button
    await page.click('text=Sign up with Google');

    // Should redirect to dashboard with onboarding
    await expect(page).toHaveURL(/\/dashboard\?onboarding=true/);
  });

  test('should show onboarding modal after signup', async ({ page }) => {
    // Mock dashboard API calls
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

    // Navigate directly to dashboard with onboarding flag
    await page.goto('/dashboard?onboarding=true');

    // Should show onboarding modal
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator('text=Create Your First Chatbot')).toBeVisible();
    
    // Fill out chatbot creation form
    await page.fill('input[name="name"]', 'My First Chatbot');
    await page.fill('textarea[name="description"]', 'A test chatbot for my website');
    await page.fill('input[name="website"]', 'https://example.com');

    // Submit chatbot creation
    await page.click('text=Create Chatbot');

    // Should close modal and show success
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
    await expect(page.locator('text=My First Chatbot')).toBeVisible();
  });

  test('should handle onboarding modal cancellation', async ({ page }) => {
    // Mock empty dashboard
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

    await page.goto('/dashboard?onboarding=true');

    // Should show onboarding modal
    await expect(page.locator('[role="dialog"]')).toBeVisible();

    // Click close button
    await page.click('[aria-label="Close"]');

    // Should close modal and show empty state
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
    await expect(page.locator('text=No chatbots yet')).toBeVisible();
    await expect(page.locator('text=Get started by creating your first chatbot')).toBeVisible();
  });

  test('should navigate to login page from signup', async ({ page }) => {
    await page.goto('/signup');

    // Click login link
    await page.click('text=sign in to your existing account');

    // Should navigate to login page
    await expect(page).toHaveURL('/login');
    await expect(page.locator('h2')).toContainText('Sign in to your account');
  });

  test('should show loading states during signup', async ({ page }) => {
    await page.goto('/signup');

    // Fill form
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'test@example.com');
    await page.fill('input[name="password"]', 'password123');
    await page.fill('input[name="confirmPassword"]', 'password123');
    await page.check('input[name="accept-terms"]');

    // Mock slow API response
    await page.route('**/api/auth/register', async route => {
      await new Promise(resolve => setTimeout(resolve, 1000));
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: { firebaseUid: 'test-user-123', email: 'test@example.com' }
        })
      });
    });

    // Submit form
    await page.click('button[type="submit"]');

    // Should show loading state
    await expect(page.locator('button[type="submit"]')).toBeDisabled();
    await expect(page.locator('.animate-spin')).toBeVisible();
  });

  test('should handle signup API errors', async ({ page }) => {
    await page.goto('/signup');

    // Mock API error
    await page.route('**/api/auth/register', async route => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Email already exists'
        })
      });
    });

    // Fill and submit form
    await page.fill('input[name="name"]', 'Test User');
    await page.fill('input[name="email"]', 'existing@example.com');
    await page.fill('input[name="password"]', 'password123');
    await page.fill('input[name="confirmPassword"]', 'password123');
    await page.check('input[name="accept-terms"]');
    await page.click('button[type="submit"]');

    // Should show error message
    await expect(page.locator('text=Email already exists')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).not.toBeDisabled();
  });
});