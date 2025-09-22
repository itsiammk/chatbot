import DOMPurify from 'isomorphic-dompurify';

export interface SanitizationOptions {
  allowHtml?: boolean;
  maxLength?: number;
  stripScripts?: boolean;
  stripIframes?: boolean;
  stripForms?: boolean;
}

/**
 * Enhanced input sanitization for knowledge base uploads and user content
 */
export class InputSanitizer {
  /**
   * Sanitize HTML content with configurable options
   */
  static sanitizeHtml(input: string, options: SanitizationOptions = {}): string {
    const {
      allowHtml = false,
      maxLength = 10000,
      stripScripts = true,
      stripIframes = true,
      stripForms = true,
    } = options;

    if (!input || typeof input !== 'string') {
      return '';
    }

    // Truncate if too long
    let sanitized = input.length > maxLength ? input.substring(0, maxLength) : input;

    if (!allowHtml) {
      // Strip all HTML tags
      sanitized = sanitized.replace(/<[^>]*>/g, '');
    } else {
      // Use DOMPurify for safe HTML sanitization
      const config = {
        ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 'ol', 'ul', 'li', 'a', 'code', 'pre'],
        ALLOWED_ATTR: ['href', 'target'],
        FORBID_TAGS: [],
        FORBID_ATTR: ['style', 'class', 'id'],
      };

      if (stripScripts) {
        config.FORBID_TAGS.push('script');
      }

      if (stripIframes) {
        config.FORBID_TAGS.push('iframe', 'embed', 'object');
      }

      if (stripForms) {
        config.FORBID_TAGS.push('form', 'input', 'textarea', 'select', 'button');
      }

      sanitized = DOMPurify.sanitize(sanitized, config);
    }

    return sanitized.trim();
  }  /**
   *
 Sanitize plain text input
   */
  static sanitizeText(input: string, maxLength: number = 5000): string {
    if (!input || typeof input !== 'string') {
      return '';
    }

    // Remove any HTML tags
    let sanitized = input.replace(/<[^>]*>/g, '');
    
    // Remove potentially dangerous characters
    sanitized = sanitized.replace(/[<>'"&]/g, (match) => {
      const entities: { [key: string]: string } = {
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#x27;',
        '&': '&amp;',
      };
      return entities[match] || match;
    });

    // Truncate if too long
    if (sanitized.length > maxLength) {
      sanitized = sanitized.substring(0, maxLength);
    }

    return sanitized.trim();
  }

  /**
   * Validate and sanitize file upload content
   */
  static sanitizeFileContent(content: string, fileType: string): string {
    if (!content || typeof content !== 'string') {
      throw new Error('Invalid file content');
    }

    // Check for suspicious patterns
    const suspiciousPatterns = [
      /<script[^>]*>.*?<\/script>/gi,
      /javascript:/gi,
      /vbscript:/gi,
      /on\w+\s*=/gi,
      /<iframe[^>]*>.*?<\/iframe>/gi,
      /<object[^>]*>.*?<\/object>/gi,
      /<embed[^>]*>/gi,
      /<form[^>]*>.*?<\/form>/gi,
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(content)) {
        throw new Error('File contains potentially malicious content');
      }
    }

    // Sanitize based on file type
    switch (fileType.toLowerCase()) {
      case 'csv':
        return this.sanitizeCsvContent(content);
      case 'json':
        return this.sanitizeJsonContent(content);
      case 'text':
      case 'txt':
        return this.sanitizeText(content, 50000); // Larger limit for file uploads
      default:
        throw new Error(`Unsupported file type: ${fileType}`);
    }
  }  /**

   * Sanitize CSV content
   */
  private static sanitizeCsvContent(content: string): string {
    // Remove any potential CSV injection patterns
    const lines = content.split('\n').map(line => {
      // Remove leading dangerous characters that could cause CSV injection
      return line.replace(/^[=+\-@]/, '');
    });

    return lines.join('\n');
  }

  /**
   * Sanitize JSON content
   */
  private static sanitizeJsonContent(content: string): string {
    try {
      // Parse and re-stringify to ensure valid JSON
      const parsed = JSON.parse(content);
      
      // Recursively sanitize string values
      const sanitized = this.sanitizeJsonObject(parsed);
      
      return JSON.stringify(sanitized);
    } catch (error) {
      throw new Error('Invalid JSON format');
    }
  }

  /**
   * Recursively sanitize JSON object values
   */
  private static sanitizeJsonObject(obj: unknown): unknown {
    if (typeof obj === 'string') {
      return this.sanitizeText(obj);
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this.sanitizeJsonObject(item));
    }
    
    if (obj && typeof obj === 'object') {
      const sanitized: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(obj)) {
        // Sanitize both key and value
        const sanitizedKey = this.sanitizeText(key, 100);
        sanitized[sanitizedKey] = this.sanitizeJsonObject(value);
      }
      return sanitized;
    }
    
    return obj;
  }

  /**
   * Validate URL for safety
   */
  static validateUrl(url: string): boolean {
    try {
      const urlObj = new URL(url);
      
      // Only allow http and https protocols
      if (!['http:', 'https:'].includes(urlObj.protocol)) {
        return false;
      }
      
      // Block localhost and private IP ranges in production
      if (process.env.NODE_ENV === 'production') {
        const hostname = urlObj.hostname.toLowerCase();
        
        // Block localhost
        if (hostname === 'localhost' || hostname === '127.0.0.1') {
          return false;
        }
        
        // Block private IP ranges
        const privateRanges = [
          /^10\./,
          /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
          /^192\.168\./,
        ];
        
        if (privateRanges.some(range => range.test(hostname))) {
          return false;
        }
      }
      
      return true;
    } catch {
      return false;
    }
  }
}