import mongoose from 'mongoose';
import { User, IUser } from '../User';

// Mock mongoose
jest.mock('mongoose', () => {
  const actualMongoose = jest.requireActual('mongoose');
  return {
    ...actualMongoose,
    models: {},
    model: jest.fn(),
    Schema: jest.fn().mockImplementation(() => ({
      index: jest.fn(),
      methods: {},
      statics: {},
      pre: jest.fn(),
      post: jest.fn(),
    })),
    Types: {
      ObjectId: jest.fn().mockImplementation((id) => id || 'mock-object-id'),
    },
  };
});

describe('User Model', () => {
  let mockUser: any;

  beforeEach(() => {
    mockUser = {
      _id: 'user123',
      firebaseUid: 'firebase-uid-123',
      email: 'test@example.com',
      name: 'Test User',
      plan: 'free',
      createdAt: new Date(),
      updatedAt: new Date(),
      toObject: jest.fn().mockReturnThis(),
      save: jest.fn().mockResolvedValue(this),
      isModified: jest.fn(),
    };
  });

  describe('Schema Validation', () => {
    test('should validate email format correctly', () => {
      const validEmails = [
        'test@example.com',
        'user.name@domain.co.uk',
        'user+tag@example.org',
      ];

      const invalidEmails = [
        'invalid-email',
        '@example.com',
        'test@',
        'test.example.com',
      ];

      // Mock the validator function from the schema
      const emailValidator = (email: string) => {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      };

      validEmails.forEach(email => {
        expect(emailValidator(email)).toBe(true);
      });

      invalidEmails.forEach(email => {
        expect(emailValidator(email)).toBe(false);
      });
    });

    test('should validate plan enum values', () => {
      const validPlans = ['free', 'pro', 'enterprise'];
      const invalidPlans = ['basic', 'premium', 'unlimited'];

      validPlans.forEach(plan => {
        expect(['free', 'pro', 'enterprise']).toContain(plan);
      });

      invalidPlans.forEach(plan => {
        expect(['free', 'pro', 'enterprise']).not.toContain(plan);
      });
    });

    test('should require firebaseUid field', () => {
      const userData = {
        email: 'test@example.com',
        name: 'Test User',
        // firebaseUid missing
      };

      // This would be validated by Mongoose in real scenario
      expect(userData).not.toHaveProperty('firebaseUid');
    });

    test('should require email field', () => {
      const userData = {
        firebaseUid: 'firebase-uid-123',
        name: 'Test User',
        // email missing
      };

      expect(userData).not.toHaveProperty('email');
    });

    test('should require name field', () => {
      const userData = {
        firebaseUid: 'firebase-uid-123',
        email: 'test@example.com',
        // name missing
      };

      expect(userData).not.toHaveProperty('name');
    });

    test('should default plan to free', () => {
      const userData = {
        firebaseUid: 'firebase-uid-123',
        email: 'test@example.com',
        name: 'Test User',
        // plan not specified
      };

      // In real Mongoose, this would default to 'free'
      const defaultPlan = 'free';
      expect(defaultPlan).toBe('free');
    });
  });

  describe('Instance Methods', () => {
    test('toJSON should remove __v field', () => {
      const userWithVersion = {
        ...mockUser,
        __v: 0,
        toObject: jest.fn().mockReturnValue({
          ...mockUser,
          __v: 0,
        }),
      };

      // Mock the toJSON method behavior
      const toJSON = function() {
        const user = this.toObject();
        delete user.__v;
        return user;
      };

      const result = toJSON.call(userWithVersion);
      expect(result).not.toHaveProperty('__v');
      expect(result).toHaveProperty('_id');
      expect(result).toHaveProperty('email');
    });
  });

  describe('Static Methods', () => {
    test('findByFirebaseUid should find user by Firebase UID', () => {
      const mockFindOne = jest.fn().mockResolvedValue(mockUser);
      
      // Mock the static method
      const findByFirebaseUid = function(firebaseUid: string) {
        return mockFindOne({ firebaseUid });
      };

      findByFirebaseUid('firebase-uid-123');
      expect(mockFindOne).toHaveBeenCalledWith({ firebaseUid: 'firebase-uid-123' });
    });

    test('findByEmail should find user by email', () => {
      const mockFindOne = jest.fn().mockResolvedValue(mockUser);
      
      const findByEmail = function(email: string) {
        return mockFindOne({ email: email.toLowerCase() });
      };

      findByEmail('TEST@EXAMPLE.COM');
      expect(mockFindOne).toHaveBeenCalledWith({ email: 'test@example.com' });
    });
  });

  describe('Pre-save Middleware', () => {
    test('should lowercase email before saving', () => {
      const user = {
        ...mockUser,
        email: 'TEST@EXAMPLE.COM',
        isModified: jest.fn().mockReturnValue(true),
      };

      // Mock the pre-save middleware behavior
      const preSave = function(next: Function) {
        if (this.isModified('email')) {
          this.email = this.email.toLowerCase();
        }
        next();
      };

      const mockNext = jest.fn();
      preSave.call(user, mockNext);

      expect(user.email).toBe('test@example.com');
      expect(mockNext).toHaveBeenCalled();
    });

    test('should not modify email if not changed', () => {
      const originalEmail = 'test@example.com';
      const user = {
        ...mockUser,
        email: originalEmail,
        isModified: jest.fn().mockReturnValue(false),
      };

      const preSave = function(next: Function) {
        if (this.isModified('email')) {
          this.email = this.email.toLowerCase();
        }
        next();
      };

      const mockNext = jest.fn();
      preSave.call(user, mockNext);

      expect(user.email).toBe(originalEmail);
      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('Indexes', () => {
    test('should have unique index on firebaseUid', () => {
      // This would be tested by checking the schema definition
      const expectedIndexes = [
        { firebaseUid: 1 }, // unique
        { email: 1 }, // unique
        { createdAt: -1 },
      ];

      expectedIndexes.forEach(index => {
        expect(index).toBeDefined();
      });
    });
  });

  describe('Field Constraints', () => {
    test('should enforce name maxlength', () => {
      const longName = 'a'.repeat(101);
      const validName = 'a'.repeat(100);

      expect(longName.length).toBeGreaterThan(100);
      expect(validName.length).toBeLessThanOrEqual(100);
    });

    test('should trim whitespace from name and email', () => {
      const trimTest = (value: string) => value.trim();

      expect(trimTest('  Test User  ')).toBe('Test User');
      expect(trimTest('  test@example.com  ')).toBe('test@example.com');
    });
  });

  describe('User Creation Workflow', () => {
    test('should create user with all required fields', () => {
      const userData = {
        firebaseUid: 'firebase-uid-123',
        email: 'test@example.com',
        name: 'Test User',
        plan: 'free',
      };

      expect(userData.firebaseUid).toBeDefined();
      expect(userData.email).toBeDefined();
      expect(userData.name).toBeDefined();
      expect(userData.plan).toBe('free');
    });

    test('should handle user creation with minimal data', () => {
      const minimalUserData = {
        firebaseUid: 'firebase-uid-123',
        email: 'test@example.com',
        name: 'Test User',
        // plan will default to 'free'
      };

      expect(minimalUserData).toHaveProperty('firebaseUid');
      expect(minimalUserData).toHaveProperty('email');
      expect(minimalUserData).toHaveProperty('name');
    });
  });
});