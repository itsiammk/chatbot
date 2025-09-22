'use client';

import { useCallback, useState } from 'react';
import { logger } from '../logger';

export interface ErrorState {
  error: Error | null;
  isError: boolean;
  errorMessage: string;
  canRetry: boolean;
  retryCount: number;
}

export interface ErrorHandlerOptions {
  maxRetries?: number;
  logErrors?: boolean;
  fallbackMessage?: string;
  onError?: (error: Error) => void;
  onRetry?: () => void;
  onMaxRetriesReached?: () => void;
}

/**
 * Hook for handling errors in React components with retry logic
 */
export function useErrorHandler(options: ErrorHandlerOptions = {}) {
  const {
    maxRetries = 3,
    logErrors = true,
    fallbackMessage = 'An unexpected error occurred',
    onError,
    onRetry,
    onMaxRetriesReached,
  } = options;

  const [errorState, setErrorState] = useState<ErrorState>({
    error: null,
    isError: false,
    errorMessage: '',
    canRetry: true,
    retryCount: 0,
  });

  const handleError = useCallback((error: Error | string, context?: Record<string, any>) => {
    const errorObj = typeof error === 'string' ? new Error(error) : error;
    
    // Log error if enabled
    if (logErrors) {
      logger.error('Component error handled', {
        error: errorObj.message,
        stack: errorObj.stack,
        context,
        component: 'useErrorHandler',
      });
    }

    // Update error state
    setErrorState(prev => ({
      error: errorObj,
      isError: true,
      errorMessage: getUserFriendlyMessage(errorObj, fallbackMessage),
      canRetry: prev.retryCount < maxRetries,
      retryCount: prev.retryCount,
    }));

    // Call custom error handler
    onError?.(errorObj);
  }, [logErrors, fallbackMessage, maxRetries, onError]);

  const retry = useCallback(() => {
    setErrorState(prev => {
      const newRetryCount = prev.retryCount + 1;
      const canStillRetry = newRetryCount < maxRetries;

      if (!canStillRetry) {
        onMaxRetriesReached?.();
      }

      logger.info('Error handler retry attempted', {
        retryCount: newRetryCount,
        maxRetries,
        canStillRetry,
      });

      onRetry?.();

      return {
        error: null,
        isError: false,
        errorMessage: '',
        canRetry: canStillRetry,
        retryCount: newRetryCount,
      };
    });
  }, [maxRetries, onMaxRetriesReached, onRetry]);

  const clearError = useCallback(() => {
    setErrorState({
      error: null,
      isError: false,
      errorMessage: '',
      canRetry: true,
      retryCount: 0,
    });
  }, []);

  const resetRetryCount = useCallback(() => {
    setErrorState(prev => ({
      ...prev,
      retryCount: 0,
      canRetry: true,
    }));
  }, []);

  return {
    ...errorState,
    handleError,
    retry,
    clearError,
    resetRetryCount,
  };
}

/**
 * Hook for handling async operations with error handling
 */
export function useAsyncError(options: ErrorHandlerOptions = {}) {
  const errorHandler = useErrorHandler(options);
  const [isLoading, setIsLoading] = useState(false);

  const executeAsync = useCallback(async <T>(
    asyncFn: () => Promise<T>,
    context?: Record<string, any>
  ): Promise<T | null> => {
    setIsLoading(true);
    errorHandler.clearError();

    try {
      const result = await asyncFn();
      errorHandler.resetRetryCount();
      return result;
    } catch (error) {
      errorHandler.handleError(error as Error, context);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [errorHandler]);

  const retryAsync = useCallback(async <T>(
    asyncFn: () => Promise<T>,
    context?: Record<string, any>
  ): Promise<T | null> => {
    if (!errorHandler.canRetry) {
      return null;
    }

    errorHandler.retry();
    return executeAsync(asyncFn, context);
  }, [errorHandler, executeAsync]);

  return {
    ...errorHandler,
    isLoading,
    executeAsync,
    retryAsync,
  };
}

/**
 * Hook for handling form errors
 */
export function useFormError() {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string>('');

  const setFieldError = useCallback((field: string, error: string) => {
    setFieldErrors(prev => ({
      ...prev,
      [field]: error,
    }));
  }, []);

  const clearFieldError = useCallback((field: string) => {
    setFieldErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[field];
      return newErrors;
    });
  }, []);

  const clearAllErrors = useCallback(() => {
    setFieldErrors({});
    setGeneralError('');
  }, []);

  const hasErrors = Object.keys(fieldErrors).length > 0 || generalError !== '';

  const handleApiError = useCallback((error: any) => {
    if (error?.details && typeof error.details === 'object') {
      // Handle validation errors with field-specific messages
      Object.entries(error.details).forEach(([field, message]) => {
        setFieldError(field, String(message));
      });
    } else {
      // Handle general errors
      setGeneralError(error?.message || 'An error occurred');
    }

    logger.warn('Form error handled', {
      fieldErrors: Object.keys(fieldErrors),
      generalError,
      error: error?.message,
    });
  }, [fieldErrors, setFieldError]);

  return {
    fieldErrors,
    generalError,
    hasErrors,
    setFieldError,
    clearFieldError,
    setGeneralError,
    clearAllErrors,
    handleApiError,
  };
}

/**
 * Get user-friendly error message from error object
 */
function getUserFriendlyMessage(error: Error, fallback: string): string {
  // Check for specific error types and return appropriate messages
  if (error.message.includes('network') || error.message.includes('fetch')) {
    return 'Network error. Please check your connection and try again.';
  }

  if (error.message.includes('timeout')) {
    return 'Request timed out. Please try again.';
  }

  if (error.message.includes('unauthorized') || error.message.includes('401')) {
    return 'Please sign in to continue.';
  }

  if (error.message.includes('forbidden') || error.message.includes('403')) {
    return 'You don\'t have permission to perform this action.';
  }

  if (error.message.includes('not found') || error.message.includes('404')) {
    return 'The requested resource was not found.';
  }

  if (error.message.includes('rate limit') || error.message.includes('429')) {
    return 'Too many requests. Please wait a moment and try again.';
  }

  if (error.message.includes('server error') || error.message.includes('500')) {
    return 'Server error. Please try again later.';
  }

  // Return the original message if it's user-friendly, otherwise use fallback
  if (error.message && error.message.length < 100 && !error.message.includes('Error:')) {
    return error.message;
  }

  return fallback;
}

export default useErrorHandler;