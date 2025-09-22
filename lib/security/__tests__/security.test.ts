import { InputSanitizer } from '../input-sanitizer';
import { PIIDetector } from '../pii-detector';

describe('Security Utilities', () => {
  describe('InputSanitizer', () => {
    test('should sanitize HTML content', () => {
      const maliciousHtml = '<script>alert("xss")</script><p>Safe content</p>';
      const sanitized = InputSanitizer.sanitizeHtml(maliciousHtml, { allowHtml: true });
      
      expect(sanitized).not.toContain('<script>');
      expect(sanitized).toContain('<p>Safe content</p>');
    });

    test('should sanitize text content', () => {
      const maliciousText = '<script>alert("xss")</script>Normal text';
      const sanitized = InputSanitizer.sanitizeText(maliciousText);
      
      expect(sanitized).not.toContain('<script>');
      expect(sanitized).toBe('Normal text');
    });

    test('should validate file content', () => {
      const safeContent = 'Question: What is this?\nAnswer: This is safe content.';
      const sanitized = InputSanitizer.sanitizeFileContent(safeContent, 'text');
      
      expect(sanitized).toBe(safeContent);
    });

    test('should reject malicious file content', () => {
      const maliciousContent = '<script>alert("xss")</script>Question: What is this?';
      
      expect(() => {
        InputSanitizer.sanitizeFileContent(maliciousContent, 'text');
      }).toThrow('File contains potentially malicious content');
    });
  });

  describe('PIIDetector', () => {
    test('should detect email addresses', () => {
      const text = 'Contact me at john.doe@example.com for more info';
      const result = PIIDetector.detectAndRedact(text);
      
      expect(result.hasPII).toBe(true);
      expect(result.detectedTypes).toContain('email');
      expect(result.redactedText).toContain('[EMAIL_REDACTED]');
    });

    test('should detect phone numbers', () => {
      const text = 'Call me at (555) 123-4567 or 555-987-6543';
      const result = PIIDetector.detectAndRedact(text);
      
      expect(result.hasPII).toBe(true);
      expect(result.detectedTypes).toContain('phone');
      expect(result.redactedText).toContain('[PHONE_REDACTED]');
    });

    test('should detect SSN', () => {
      const text = 'My SSN is 123-45-6789';
      const result = PIIDetector.detectAndRedact(text);
      
      expect(result.hasPII).toBe(true);
      expect(result.detectedTypes).toContain('ssn');
      expect(result.redactedText).toContain('[SSN_REDACTED]');
    });

    test('should not detect PII in safe text', () => {
      const text = 'This is just normal conversation text without any sensitive information';
      const result = PIIDetector.detectAndRedact(text);
      
      expect(result.hasPII).toBe(false);
      expect(result.detectedTypes).toHaveLength(0);
      expect(result.redactedText).toBe(text);
    });

    test('should check if PII redaction is required for free plan', () => {
      expect(PIIDetector.isPIIRedactionRequired('free')).toBe(true);
      expect(PIIDetector.isPIIRedactionRequired('pro')).toBe(false);
    });
  });
});