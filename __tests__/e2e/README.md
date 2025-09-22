# End-to-End Tests for SaaS Chatbot Platform

This directory contains comprehensive end-to-end tests that validate the complete user workflows for the SaaS Chatbot Platform.

## Test Coverage

### 1. User Signup and Chatbot Creation (`user-signup-chatbot-creation.spec.ts`)
- **Requirements Covered**: 1.3, 2.1
- **Test Scenarios**:
  - Complete email/password signup flow
  - Google OAuth signup
  - Form validation and error handling
  - Onboarding modal for first chatbot creation
  - API error handling and loading states

### 2. Knowledge Base Management (`knowledge-base-management.spec.ts`)
- **Requirements Covered**: 3.1
- **Test Scenarios**:
  - Navigation to knowledge base page
  - Adding new knowledge items
  - Editing existing knowledge items
  - Deleting knowledge items
  - Searching and filtering knowledge items
  - Bulk import functionality
  - Form validation and error handling

### 3. Embed Widget Functionality (`embed-widget-functionality.spec.ts`)
- **Requirements Covered**: 5.1, 5.2
- **Test Scenarios**:
  - Widget display and positioning
  - Opening and closing chat panel
  - Sending and receiving messages
  - Keyboard interactions (Enter, Shift+Enter, Escape)
  - Multi-line message support
  - Auto-resize textarea
  - Source indicators (KB vs AI)
  - Loading states and error handling
  - Mobile responsiveness
  - Accessibility features
  - Chat history persistence
  - Auto-scroll to bottom

### 4. Dashboard Navigation and Functionality (`dashboard-navigation.spec.ts`)
- **Requirements Covered**: 7.1, 7.2, 7.3
- **Test Scenarios**:
  - Dashboard home page display
  - Navigation between sections
  - Active navigation state indicators
  - Chatbot status toggling
  - Recent conversations display
  - Conversation modal functionality
  - Activity summary cards
  - Usage monitoring
  - Empty states
  - Data refresh functionality
  - Error handling
  - Mobile responsiveness

### 5. Complete Workflow Integration (`test-runner.spec.ts`)
- **Requirements Covered**: All major requirements
- **Test Scenarios**:
  - End-to-end user journey from signup to chatbot usage
  - Error handling throughout the complete workflow
  - Mobile device compatibility
  - Accessibility standards compliance

## Running the Tests

### Prerequisites
1. Install dependencies: `npm install`
2. Install Playwright browsers: `npx playwright install`

### Test Commands

```bash
# Run all end-to-end tests
npm run test:e2e

# Run tests with UI mode (interactive)
npm run test:e2e:ui

# Run tests in headed mode (see browser)
npm run test:e2e:headed

# Debug tests step by step
npm run test:e2e:debug

# Run specific test file
npx playwright test user-signup-chatbot-creation.spec.ts

# Run tests on specific browser
npx playwright test --project=chromium

# Run tests on mobile
npx playwright test --project="Mobile Chrome"
```

### Test Configuration

The tests are configured in `playwright.config.ts` with the following settings:
- **Base URL**: `http://localhost:3000`
- **Browsers**: Chromium, Firefox, WebKit
- **Mobile**: Pixel 5, iPhone 12
- **Retries**: 2 on CI, 0 locally
- **Timeout**: Default Playwright timeout
- **Screenshots**: On failure only
- **Videos**: On failure only
- **Traces**: On first retry

## Test Architecture

### Mocking Strategy
All tests use comprehensive API mocking to ensure:
- **Isolation**: Tests don't depend on external services
- **Reliability**: Consistent test results
- **Speed**: Fast test execution
- **Control**: Ability to test error scenarios

### Mock Coverage
- Firebase Authentication
- All API endpoints (`/api/auth/*`, `/api/chatbot/*`, `/api/knowledge/*`, `/api/chat`, etc.)
- External service responses
- Error scenarios

### Page Object Pattern
Tests use direct Playwright selectors for simplicity, but could be refactored to use Page Object Model for better maintainability in larger test suites.

## Test Data

### Mock User Data
```typescript
{
  uid: 'test-user-123',
  email: 'test@example.com',
  displayName: 'Test User',
  plan: 'free'
}
```

### Mock Chatbot Data
```typescript
{
  _id: 'chatbot-123',
  chatbotId: 'cb_test123',
  name: 'Test Chatbot',
  description: 'A test chatbot',
  isActive: true,
  branding: {
    color: '#3B82F6',
    botName: 'TestBot'
  }
}
```

### Mock Knowledge Item Data
```typescript
{
  _id: 'item-123',
  question: 'What are your business hours?',
  answer: 'We are open Monday to Friday, 9 AM to 5 PM.',
  tags: ['hours'],
  createdAt: '2024-01-01T00:00:00.000Z'
}
```

## Debugging Tests

### Visual Debugging
1. Use `npm run test:e2e:headed` to see tests run in browser
2. Use `npm run test:e2e:ui` for interactive test runner
3. Use `npm run test:e2e:debug` to step through tests

### Screenshots and Videos
- Screenshots are automatically taken on test failures
- Videos are recorded for failed tests
- Traces are captured on first retry for detailed debugging

### Common Issues
1. **Timing Issues**: Use `await expect().toBeVisible()` instead of `await page.waitForTimeout()`
2. **Element Not Found**: Ensure elements are visible before interacting
3. **API Mocking**: Verify mock routes match actual API endpoints
4. **Mobile Tests**: Check viewport size and responsive behavior

## Continuous Integration

### GitHub Actions Example
```yaml
- name: Install Playwright
  run: npx playwright install --with-deps

- name: Run E2E tests
  run: npm run test:e2e

- name: Upload test results
  uses: actions/upload-artifact@v3
  if: always()
  with:
    name: playwright-report
    path: playwright-report/
```

## Best Practices

1. **Test Independence**: Each test should be able to run independently
2. **Clean State**: Use `beforeEach` to set up clean test state
3. **Meaningful Assertions**: Use descriptive expect messages
4. **Error Scenarios**: Test both happy path and error conditions
5. **Accessibility**: Include accessibility checks in tests
6. **Mobile Testing**: Test responsive behavior on mobile devices
7. **Performance**: Keep tests fast by mocking external dependencies

## Maintenance

### Adding New Tests
1. Create new `.spec.ts` file in `__tests__/e2e/`
2. Follow existing naming convention
3. Include comprehensive mocking
4. Test both success and error scenarios
5. Update this README with new test coverage

### Updating Existing Tests
1. Keep tests in sync with UI changes
2. Update mocks when API contracts change
3. Maintain test data consistency
4. Verify cross-browser compatibility

## Reporting

Test results are available in:
- Console output during test run
- HTML report: `npx playwright show-report`
- CI artifacts (screenshots, videos, traces)
- Test coverage reports (if configured)