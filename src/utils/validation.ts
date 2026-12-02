import { z } from 'zod';

// Phone number validation for Kenyan numbers
export const phoneSchema = z.string()
  .trim()
  .min(10, 'Phone number must be at least 10 digits')
  .max(13, 'Phone number must be at most 13 digits')
  .regex(/^(?:254|\+254|0)?[17]\d{8}$/, 'Invalid Kenyan phone number format');

// Email validation
export const emailSchema = z.string()
  .trim()
  .email('Invalid email address')
  .max(255, 'Email must be less than 255 characters');

// Name validation
export const nameSchema = z.string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name must be less than 100 characters')
  .regex(/^[a-zA-Z\s'-]+$/, 'Name can only contain letters, spaces, hyphens, and apostrophes');

// Address validation
export const addressSchema = z.string()
  .trim()
  .min(5, 'Address must be at least 5 characters')
  .max(200, 'Address must be less than 200 characters');

// Price validation
export const priceSchema = z.number()
  .positive('Price must be positive')
  .max(10000000, 'Price is too high');

// Quantity validation
export const quantitySchema = z.number()
  .int('Quantity must be a whole number')
  .positive('Quantity must be positive')
  .max(1000, 'Quantity cannot exceed 1000');

// Sanitize HTML content to prevent XSS
export const sanitizeHtml = (html: string): string => {
  const div = document.createElement('div');
  div.textContent = html;
  return div.innerHTML;
};

// Sanitize URL parameters
export const sanitizeUrlParam = (param: string): string => {
  return encodeURIComponent(param.trim());
};

// Check if input contains potential SQL injection patterns
export const containsSqlInjection = (input: string): boolean => {
  const sqlPatterns = [
    /(\bSELECT\b|\bUNION\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|\bDROP\b|\bCREATE\b)/i,
    /(-{2}|\/\*|\*\/)/,
    /(\bOR\b|\bAND\b).*[=<>]/i,
  ];
  return sqlPatterns.some(pattern => pattern.test(input));
};

// Rate limiting helper
export class RateLimiter {
  private attempts: Map<string, number[]> = new Map();
  
  constructor(
    private maxAttempts: number = 5,
    private windowMs: number = 60000 // 1 minute
  ) {}
  
  isAllowed(identifier: string): boolean {
    const now = Date.now();
    const userAttempts = this.attempts.get(identifier) || [];
    
    // Filter out attempts outside the time window
    const recentAttempts = userAttempts.filter(
      timestamp => now - timestamp < this.windowMs
    );
    
    if (recentAttempts.length >= this.maxAttempts) {
      return false;
    }
    
    recentAttempts.push(now);
    this.attempts.set(identifier, recentAttempts);
    
    return true;
  }
  
  reset(identifier: string): void {
    this.attempts.delete(identifier);
  }
}
