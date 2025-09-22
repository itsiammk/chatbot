/**
 * PII Detection and Redaction Utility
 * Detects and redacts personally identifiable information from chat logs
 */

export interface PIIDetectionResult {
  hasPII: boolean;
  detectedTypes: string[];
  redactedText: string;
  originalLength: number;
  redactedLength: number;
}

export interface PIIDetectionOptions {
  redactEmails?: boolean;
  redactPhones?: boolean;
  redactSSNs?: boolean;
  redactCreditCards?: boolean;
  redactNames?: boolean;
  redactAddresses?: boolean;
  customPatterns?: Array<{ name: string; pattern: RegExp; replacement: string }>;
}

export class PIIDetector {
  // Common PII patterns
  private static readonly patterns = {
    email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
    phone: /(\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})/g,
    ssn: /\b\d{3}-?\d{2}-?\d{4}\b/g,
    creditCard: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
    // Simple name detection (capitalized words, common patterns)
    name: /\b[A-Z][a-z]+ [A-Z][a-z]+\b/g,
    // Simple address patterns
    address: /\b\d+\s+[A-Za-z\s]+(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Boulevard|Blvd)\b/gi,
  };

  /**
   * Detect and optionally redact PII from text
   */
  static detectAndRedact(
    text: string, 
    options: PIIDetectionOptions = {}
  ): PIIDetectionResult {
    const {
      redactEmails = true,
      redactPhones = true,
      redactSSNs = true,
      redactCreditCards = true,
      redactNames = false, // Names are tricky, disabled by default
      redactAddresses = false, // Addresses are tricky, disabled by default
      customPatterns = [],
    } = options;

    if (!text || typeof text !== 'string') {
      return {
        hasPII: false,
        detectedTypes: [],
        redactedText: text || '',
        originalLength: 0,
        redactedLength: 0,
      };
    }

    let redactedText = text;
    const detectedTypes: string[] = [];
    const originalLength = text.length;

    // Check and redact emails
    if (redactEmails && this.patterns.email.test(text)) {
      detectedTypes.push('email');
      redactedText = redactedText.replace(this.patterns.email, '[EMAIL_REDACTED]');
    }

    // Check and redact phone numbers
    if (redactPhones && this.patterns.phone.test(text)) {
      detectedTypes.push('phone');
      redactedText = redactedText.replace(this.patterns.phone, '[PHONE_REDACTED]');
    } 
   // Check and redact SSNs
    if (redactSSNs && this.patterns.ssn.test(text)) {
      detectedTypes.push('ssn');
      redactedText = redactedText.replace(this.patterns.ssn, '[SSN_REDACTED]');
    }

    // Check and redact credit cards
    if (redactCreditCards && this.patterns.creditCard.test(text)) {
      detectedTypes.push('creditCard');
      redactedText = redactedText.replace(this.patterns.creditCard, '[CARD_REDACTED]');
    }

    // Check and redact names (if enabled)
    if (redactNames && this.patterns.name.test(text)) {
      detectedTypes.push('name');
      redactedText = redactedText.replace(this.patterns.name, '[NAME_REDACTED]');
    }

    // Check and redact addresses (if enabled)
    if (redactAddresses && this.patterns.address.test(text)) {
      detectedTypes.push('address');
      redactedText = redactedText.replace(this.patterns.address, '[ADDRESS_REDACTED]');
    }

    // Apply custom patterns
    for (const customPattern of customPatterns) {
      if (customPattern.pattern.test(text)) {
        detectedTypes.push(customPattern.name);
        redactedText = redactedText.replace(customPattern.pattern, customPattern.replacement);
      }
    }

    return {
      hasPII: detectedTypes.length > 0,
      detectedTypes,
      redactedText,
      originalLength,
      redactedLength: redactedText.length,
    };
  }

  /**
   * Check if text contains PII without redacting
   */
  static containsPII(text: string, options: PIIDetectionOptions = {}): boolean {
    const result = this.detectAndRedact(text, { ...options });
    return result.hasPII;
  }

  /**
   * Get PII detection summary for analytics
   */
  static getPIISummary(text: string): { [key: string]: number } {
    const summary: { [key: string]: number } = {};

    for (const [type, pattern] of Object.entries(this.patterns)) {
      const matches = text.match(pattern);
      summary[type] = matches ? matches.length : 0;
    }

    return summary;
  }

  /**
   * Validate if PII redaction is required based on user plan
   */
  static isPIIRedactionRequired(userPlan: string): boolean {
    // Free plans require PII redaction for compliance
    // Pro and enterprise plans can optionally disable it
    return userPlan === 'free';
  }

  /**
   * Get default PII options based on user plan
   */
  static getDefaultOptionsForPlan(userPlan: string): PIIDetectionOptions {
    if (userPlan === 'free') {
      return {
        redactEmails: true,
        redactPhones: true,
        redactSSNs: true,
        redactCreditCards: true,
        redactNames: false, // Too aggressive for chat
        redactAddresses: false, // Too aggressive for chat
      };
    }

    // Pro and enterprise plans have more flexibility
    return {
      redactEmails: false,
      redactPhones: false,
      redactSSNs: true, // Always redact SSNs
      redactCreditCards: true, // Always redact credit cards
      redactNames: false,
      redactAddresses: false,
    };
  }
}