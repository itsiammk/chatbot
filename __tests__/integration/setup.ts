// Mock MongoDB for integration tests since we don't have a real database
// In a real implementation, you would use MongoMemoryServer or a test database

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
process.env.FIREBASE_PROJECT_ID = 'test-project';
process.env.GEMINI_API_KEY = 'test-api-key';

// Mock mongoose Schema and Types
jest.mock('mongoose', () => ({
  connect: jest.fn().mockResolvedValue({}),
  connection: {
    readyState: 1,
    dropDatabase: jest.fn(),
    close: jest.fn(),
  },
  Schema: jest.fn().mockImplementation(() => ({
    pre: jest.fn(),
    post: jest.fn(),
    index: jest.fn(),
  })),
  model: jest.fn(),
  Types: {
    ObjectId: jest.fn().mockImplementation((id) => id || 'mock-object-id'),
  },
}));

// Global setup for all integration tests
beforeAll(async () => {
  // Setup test environment
  console.log('Setting up integration test environment...');
});

afterAll(async () => {
  // Cleanup test environment
  console.log('Cleaning up integration test environment...');
});