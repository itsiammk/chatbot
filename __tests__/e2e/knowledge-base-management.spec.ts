import { test, expect } from '@playwright/test';

test.describe('Knowledge Base Management Workflows', () => {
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

    // Mock chatbot data
    await page.route('**/api/chatbot/*', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          chatbots: [{
            _id: 'chatbot-123',
            chatbotId: 'cb_test123',
            name: 'Test Chatbot',
            description: 'A test chatbot',
            isActive: true
          }]
        })
      });
    });

    // Mock initial empty knowledge base
    await page.route('**/api/knowledge/cb_test123', async route => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            items: [],
            pagination: {
              page: 1,
              limit: 20,
              total: 0
            }
          })
        });
      }
    });
  });

  test('should navigate to knowledge base page', async ({ page }) => {
    await page.goto('/dashboard');
    
    // Click on Knowledge Base navigation
    await page.click('text=Knowledge Base');
    
    // Should navigate to knowledge base page
    await expect(page).toHaveURL('/dashboard/knowledge');
    await expect(page.locator('h1')).toContainText('Knowledge Base');
  });

  test('should show empty state when no knowledge items exist', async ({ page }) => {
    await page.goto('/dashboard/knowledge');
    
    // Should show empty state
    await expect(page.locator('text=No knowledge items yet')).toBeVisible();
    await expect(page.locator('text=Add your first Q&A pair to get started')).toBeVisible();
    await expect(page.locator('text=Add Knowledge Item')).toBeVisible();
  });

  test('should open and close add knowledge item modal', async ({ page }) => {
    await page.goto('/dashboard/knowledge');
    
    // Click add knowledge item button
    await page.click('text=Add Knowledge Item');
    
    // Should open modal
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator('text=Add Knowledge Item')).toBeVisible();
    await expect(page.locator('input[name="question"]')).toBeVisible();
    await expect(page.locator('textarea[name="answer"]')).toBeVisible();
    
    // Close modal with X button
    await page.click('[aria-label="Close"]');
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
  });

  test('should add a new knowledge item', async ({ page }) => {
    // Mock successful knowledge item creation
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
              tags: ['hours', 'schedule'],
              createdAt: new Date().toISOString()
            }
          })
        });
      } else {
        // Return updated list with new item
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            items: [{
              _id: 'item-123',
              question: 'What are your business hours?',
              answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
              tags: ['hours', 'schedule'],
              createdAt: new Date().toISOString()
            }],
            pagination: {
              page: 1,
              limit: 20,
              total: 1
            }
          })
        });
      }
    });

    await page.goto('/dashboard/knowledge');
    
    // Open add modal
    await page.click('text=Add Knowledge Item');
    
    // Fill form
    await page.fill('input[name="question"]', 'What are your business hours?');
    await page.fill('textarea[name="answer"]', 'We are open Monday to Friday, 9 AM to 5 PM.');
    await page.fill('input[name="tags"]', 'hours, schedule');
    
    // Submit form
    await page.click('text=Add Item');
    
    // Should close modal and show new item
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
    await expect(page.locator('text=What are your business hours?')).toBeVisible();
    await expect(page.locator('text=We are open Monday to Friday, 9 AM to 5 PM.')).toBeVisible();
  });

  test('should validate knowledge item form', async ({ page }) => {
    await page.goto('/dashboard/knowledge');
    
    // Open add modal
    await page.click('text=Add Knowledge Item');
    
    // Try to submit empty form
    await page.click('text=Add Item');
    
    // Should show validation errors
    await expect(page.locator('text=Question is required')).toBeVisible();
    await expect(page.locator('text=Answer is required')).toBeVisible();
    
    // Fill question but leave answer empty
    await page.fill('input[name="question"]', 'Test question?');
    await page.click('text=Add Item');
    await expect(page.locator('text=Answer is required')).toBeVisible();
  });

  test('should edit an existing knowledge item', async ({ page }) => {
    // Mock knowledge base with existing item
    await page.route('**/api/knowledge/cb_test123', async route => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            items: [{
              _id: 'item-123',
              question: 'What are your business hours?',
              answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
              tags: ['hours', 'schedule'],
              createdAt: new Date().toISOString()
            }],
            pagination: {
              page: 1,
              limit: 20,
              total: 1
            }
          })
        });
      }
    });

    // Mock update API
    await page.route('**/api/knowledge/item/item-123', async route => {
      if (route.request().method() === 'PUT') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            item: {
              _id: 'item-123',
              question: 'What are your updated business hours?',
              answer: 'We are open Monday to Friday, 8 AM to 6 PM.',
              tags: ['hours', 'schedule', 'updated'],
              updatedAt: new Date().toISOString()
            }
          })
        });
      }
    });

    await page.goto('/dashboard/knowledge');
    
    // Should show existing item
    await expect(page.locator('text=What are your business hours?')).toBeVisible();
    
    // Click edit button
    await page.click('[aria-label="Edit item"]');
    
    // Should open edit modal with pre-filled data
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator('text=Edit Knowledge Item')).toBeVisible();
    await expect(page.locator('input[name="question"]')).toHaveValue('What are your business hours?');
    await expect(page.locator('textarea[name="answer"]')).toHaveValue('We are open Monday to Friday, 9 AM to 5 PM.');
    
    // Update the item
    await page.fill('input[name="question"]', 'What are your updated business hours?');
    await page.fill('textarea[name="answer"]', 'We are open Monday to Friday, 8 AM to 6 PM.');
    await page.fill('input[name="tags"]', 'hours, schedule, updated');
    
    // Submit update
    await page.click('text=Update Item');
    
    // Should close modal and show updated item
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
    await expect(page.locator('text=What are your updated business hours?')).toBeVisible();
  });

  test('should delete a knowledge item', async ({ page }) => {
    // Mock knowledge base with existing item
    await page.route('**/api/knowledge/cb_test123', async route => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            items: [{
              _id: 'item-123',
              question: 'What are your business hours?',
              answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
              tags: ['hours', 'schedule'],
              createdAt: new Date().toISOString()
            }],
            pagination: {
              page: 1,
              limit: 20,
              total: 1
            }
          })
        });
      }
    });

    // Mock delete API
    await page.route('**/api/knowledge/item/item-123', async route => {
      if (route.request().method() === 'DELETE') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            message: 'Knowledge item deleted successfully'
          })
        });
      }
    });

    await page.goto('/dashboard/knowledge');
    
    // Should show existing item
    await expect(page.locator('text=What are your business hours?')).toBeVisible();
    
    // Click delete button
    await page.click('[aria-label="Delete item"]');
    
    // Should show confirmation dialog
    await expect(page.locator('text=Delete Knowledge Item')).toBeVisible();
    await expect(page.locator('text=Are you sure you want to delete this item?')).toBeVisible();
    
    // Confirm deletion
    await page.click('text=Delete');
    
    // Should remove item and show empty state
    await expect(page.locator('text=What are your business hours?')).not.toBeVisible();
    await expect(page.locator('text=No knowledge items yet')).toBeVisible();
  });

  test('should search knowledge items', async ({ page }) => {
    // Mock knowledge base with multiple items
    await page.route('**/api/knowledge/cb_test123*', async route => {
      const url = new URL(route.request().url());
      const search = url.searchParams.get('search');
      
      let items = [
        {
          _id: 'item-1',
          question: 'What are your business hours?',
          answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
          tags: ['hours', 'schedule']
        },
        {
          _id: 'item-2',
          question: 'How can I contact support?',
          answer: 'You can reach our support team at support@example.com.',
          tags: ['support', 'contact']
        },
        {
          _id: 'item-3',
          question: 'What services do you offer?',
          answer: 'We offer web development, consulting, and support services.',
          tags: ['services', 'offerings']
        }
      ];

      if (search) {
        items = items.filter(item => 
          item.question.toLowerCase().includes(search.toLowerCase()) ||
          item.answer.toLowerCase().includes(search.toLowerCase()) ||
          item.tags.some(tag => tag.toLowerCase().includes(search.toLowerCase()))
        );
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          items,
          pagination: {
            page: 1,
            limit: 20,
            total: items.length
          }
        })
      });
    });

    await page.goto('/dashboard/knowledge');
    
    // Should show all items initially
    await expect(page.locator('text=What are your business hours?')).toBeVisible();
    await expect(page.locator('text=How can I contact support?')).toBeVisible();
    await expect(page.locator('text=What services do you offer?')).toBeVisible();
    
    // Search for "support"
    await page.fill('input[placeholder*="Search"]', 'support');
    await page.press('input[placeholder*="Search"]', 'Enter');
    
    // Should show only support-related items
    await expect(page.locator('text=How can I contact support?')).toBeVisible();
    await expect(page.locator('text=What are your business hours?')).not.toBeVisible();
    await expect(page.locator('text=What services do you offer?')).not.toBeVisible();
    
    // Clear search
    await page.fill('input[placeholder*="Search"]', '');
    await page.press('input[placeholder*="Search"]', 'Enter');
    
    // Should show all items again
    await expect(page.locator('text=What are your business hours?')).toBeVisible();
    await expect(page.locator('text=How can I contact support?')).toBeVisible();
    await expect(page.locator('text=What services do you offer?')).toBeVisible();
  });

  test('should handle bulk import of knowledge items', async ({ page }) => {
    // Mock bulk import API
    await page.route('**/api/knowledge/bulk', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          imported: 3,
          items: [
            {
              _id: 'item-1',
              question: 'What are your business hours?',
              answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
              tags: ['hours']
            },
            {
              _id: 'item-2',
              question: 'How can I contact support?',
              answer: 'You can reach our support team at support@example.com.',
              tags: ['support']
            },
            {
              _id: 'item-3',
              question: 'What services do you offer?',
              answer: 'We offer web development, consulting, and support services.',
              tags: ['services']
            }
          ]
        })
      });
    });

    await page.goto('/dashboard/knowledge');
    
    // Click bulk import button
    await page.click('text=Bulk Import');
    
    // Should open bulk import modal
    await expect(page.locator('[role="dialog"]')).toBeVisible();
    await expect(page.locator('text=Bulk Import Knowledge Items')).toBeVisible();
    
    // Upload CSV file (simulate file upload)
    const csvContent = `question,answer,tags
"What are your business hours?","We are open Monday to Friday, 9 AM to 5 PM.","hours"
"How can I contact support?","You can reach our support team at support@example.com.","support"
"What services do you offer?","We offer web development, consulting, and support services.","services"`;
    
    // Create a file input and upload
    await page.setInputFiles('input[type="file"]', {
      name: 'knowledge.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csvContent)
    });
    
    // Submit import
    await page.click('text=Import Items');
    
    // Should show success message
    await expect(page.locator('text=Successfully imported 3 items')).toBeVisible();
    
    // Should close modal and show imported items
    await expect(page.locator('[role="dialog"]')).not.toBeVisible();
    await expect(page.locator('text=What are your business hours?')).toBeVisible();
    await expect(page.locator('text=How can I contact support?')).toBeVisible();
    await expect(page.locator('text=What services do you offer?')).toBeVisible();
  });

  test('should handle knowledge base API errors', async ({ page }) => {
    // Mock API error
    await page.route('**/api/knowledge/cb_test123', async route => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({
            error: 'Failed to create knowledge item'
          })
        });
      }
    });

    await page.goto('/dashboard/knowledge');
    
    // Try to add knowledge item
    await page.click('text=Add Knowledge Item');
    await page.fill('input[name="question"]', 'Test question?');
    await page.fill('textarea[name="answer"]', 'Test answer.');
    await page.click('text=Add Item');
    
    // Should show error message
    await expect(page.locator('text=Failed to create knowledge item')).toBeVisible();
    await expect(page.locator('[role="dialog"]')).toBeVisible(); // Modal should stay open
  });

  test('should show loading states during operations', async ({ page }) => {
    // Mock slow API response
    await page.route('**/api/knowledge/cb_test123', async route => {
      if (route.request().method() === 'POST') {
        await new Promise(resolve => setTimeout(resolve, 1000));
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            item: {
              _id: 'item-123',
              question: 'Test question?',
              answer: 'Test answer.',
              tags: []
            }
          })
        });
      }
    });

    await page.goto('/dashboard/knowledge');
    
    // Open add modal and fill form
    await page.click('text=Add Knowledge Item');
    await page.fill('input[name="question"]', 'Test question?');
    await page.fill('textarea[name="answer"]', 'Test answer.');
    
    // Submit form
    await page.click('text=Add Item');
    
    // Should show loading state
    await expect(page.locator('text=Adding...')).toBeVisible();
    await expect(page.locator('button:has-text("Add Item")')).toBeDisabled();
  });
});