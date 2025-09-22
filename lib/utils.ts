import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import crypto from 'crypto'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Generate a unique chatbot ID with prefix
 * Format: cb_[random string]
 */
export function generateChatbotId(): string {
  const randomString = crypto.randomBytes(8).toString('hex')
  return `cb_${randomString}`
}

/**
 * Generate a secure embed key for chatbot validation
 */
export function generateEmbedKey(): string {
  return crypto.randomBytes(32).toString('hex')
}

/**
 * Generate a unique session ID for chat sessions
 */
export function generateSessionId(): string {
  const timestamp = Date.now().toString(36)
  const randomString = crypto.randomBytes(6).toString('hex')
  return `session_${timestamp}_${randomString}`
}

/**
 * Validate if a string is a valid chatbot ID format
 */
export function isValidChatbotId(id: string): boolean {
  return /^cb_[a-f0-9]{16}$/.test(id)
}

/**
 * Validate if a string is a valid session ID format
 */
export function isValidSessionId(id: string): boolean {
  return /^session_[a-z0-9]+_[a-f0-9]{12}$/.test(id)
}

/**
 * Sanitize user input to prevent XSS
 */
export function sanitizeInput(input: string): string {
  return input
    .replace(/[<>]/g, '') // Remove angle brackets
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+=/gi, '') // Remove event handlers
    .trim()
}

/**
 * Validate URL format
 */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

/**
 * Normalize origin URL for comparison
 */
export function normalizeOrigin(origin: string): string {
  return origin.toLowerCase().replace(/\/$/, '')
}

/**
 * Generate a random color in hex format
 */
export function generateRandomColor(): string {
  const colors = [
    '#3B82F6', // Blue
    '#10B981', // Green
    '#F59E0B', // Yellow
    '#EF4444', // Red
    '#8B5CF6', // Purple
    '#06B6D4', // Cyan
    '#F97316', // Orange
    '#84CC16', // Lime
  ]
  return colors[Math.floor(Math.random() * colors.length)]
}

/**
 * Truncate text to specified length
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength - 3) + '...'
}

/**
 * Format date for display
 */
export function formatDate(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

/**
 * Format relative time (e.g., "2 hours ago")
 */
export function formatRelativeTime(date: Date | string): string {
  const now = new Date()
  const past = new Date(date)
  const diffInSeconds = Math.floor((now.getTime() - past.getTime()) / 1000)

  if (diffInSeconds < 60) return 'just now'
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} min ago`
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`
  if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)} days ago`
  
  return formatDate(past)
}

/**
 * Validate hex color format
 */
export function isValidHexColor(color: string): boolean {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color)
}

/**
 * Generate initials from name
 */
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(word => word.charAt(0).toUpperCase())
    .join('')
    .substring(0, 2)
}

/**
 * Format API error response
 */
export function formatApiError(error: unknown, defaultMessage = 'An error occurred'): {
  error: string;
  details?: string;
} {
  if (error instanceof Error) {
    return {
      error: error.message || defaultMessage,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }
  }
  
  if (typeof error === 'string') {
    return { error }
  }
  
  return { error: defaultMessage }
}