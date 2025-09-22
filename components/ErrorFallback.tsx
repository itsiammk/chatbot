'use client';

import React from 'react';
import { logger } from '@/lib/logger';

interface ErrorFallbackProps {
  error?: Error;
  resetError?: () => void;
  title?: string;
  message?: string;
  showDetails?: boolean;
  showRetry?: boolean;
  showReload?: boolean;
  showSupport?: boolean;
  className?: string;
}

/**
 * Reusable error fallback component for different error scenarios
 */
export function ErrorFallback({
  error,
  resetError,
  title = 'Something went wrong',
  message = 'We encountered an unexpected error. Please try again.',
  showDetails = process.env.NODE_ENV === 'development',
  showRetry = true,
  showReload = true,
  showSupport = true,
  className = '',
}: ErrorFallbackProps) {
  const handleRetry = () => {
    logger.info('User retrying from error fallback', {
      error: error?.message,
    });
    resetError?.();
  };

  const handleReload = () => {
    logger.info('User reloading from error fallback', {
      error: error?.message,
    });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  return (
    <div className={`text-center p-6 ${className}`}>
      {/* Error Icon */}
      <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
        <svg
          className="h-6 w-6 text-red-600"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
          />
        </svg>
      </div>

      {/* Error Title */}
      <h3 className="text-lg font-medium text-gray-900 mb-2">
        {title}
      </h3>

      {/* Error Message */}
      <p className="text-sm text-gray-600 mb-4">
        {message}
      </p>

      {/* Error Details (Development Only) */}
      {showDetails && error && (
        <details className="mb-4 text-left">
          <summary className="cursor-pointer text-sm font-medium text-gray-700 hover:text-gray-900 mb-2">
            Error Details (Development)
          </summary>
          <div className="p-3 bg-gray-100 rounded-md">
            <p className="text-xs font-mono text-red-600 break-all mb-2">
              {error.message}
            </p>
            {error.stack && (
              <pre className="text-xs font-mono text-gray-600 whitespace-pre-wrap overflow-auto max-h-32">
                {error.stack}
              </pre>
            )}
          </div>
        </details>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-2 justify-center">
        {showRetry && resetError && (
          <button
            onClick={handleRetry}
            className="inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Try Again
          </button>
        )}
        {showReload && (
          <button
            onClick={handleReload}
            className="inline-flex justify-center items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Reload Page
          </button>
        )}
      </div>

      {/* Support Link */}
      {showSupport && (
        <div className="mt-4">
          <a
            href="/support"
            className="text-sm text-blue-600 hover:text-blue-500"
          >
            Contact Support
          </a>
        </div>
      )}
    </div>
  );
}

/**
 * Specific error fallback components for different scenarios
 */

export function ChatWidgetErrorFallback({ resetError }: { resetError?: () => void }) {
  return (
    <ErrorFallback
      title="Chat Unavailable"
      message="The chat widget is temporarily unavailable. Please try again or contact support."
      resetError={resetError}
      showReload={false}
      className="bg-white rounded-lg shadow-sm border border-gray-200 max-w-sm"
    />
  );
}

export function DashboardErrorFallback({ resetError }: { resetError?: () => void }) {
  return (
    <ErrorFallback
      title="Dashboard Error"
      message="Unable to load the dashboard. Please refresh the page or try again later."
      resetError={resetError}
      className="min-h-96 flex flex-col justify-center"
    />
  );
}

export function KnowledgeBaseErrorFallback({ resetError }: { resetError?: () => void }) {
  return (
    <ErrorFallback
      title="Knowledge Base Error"
      message="Unable to load the knowledge base. Please try again."
      resetError={resetError}
      showReload={false}
      className="bg-gray-50 rounded-lg p-8"
    />
  );
}

export function ApiErrorFallback({ 
  error, 
  resetError,
  upgradeRequired = false 
}: { 
  error?: Error; 
  resetError?: () => void;
  upgradeRequired?: boolean;
}) {
  const message = upgradeRequired
    ? 'You\'ve reached your plan limits. Please upgrade to continue.'
    : 'Unable to connect to our services. Please check your connection and try again.';

  const title = upgradeRequired ? 'Upgrade Required' : 'Connection Error';

  return (
    <ErrorFallback
      error={error}
      title={title}
      message={message}
      resetError={resetError}
      showReload={!upgradeRequired}
      className="bg-white rounded-lg shadow-sm border border-gray-200 p-6"
    />
  );
}

export function NetworkErrorFallback({ resetError }: { resetError?: () => void }) {
  return (
    <div className="text-center p-6 bg-yellow-50 rounded-lg border border-yellow-200">
      {/* Network Icon */}
      <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-yellow-100 mb-4">
        <svg
          className="h-6 w-6 text-yellow-600"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </div>

      <h3 className="text-lg font-medium text-yellow-800 mb-2">
        Connection Problem
      </h3>
      <p className="text-sm text-yellow-700 mb-4">
        Unable to connect to our servers. Please check your internet connection.
      </p>

      {resetError && (
        <button
          onClick={resetError}
          className="inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-yellow-600 hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500"
        >
          Try Again
        </button>
      )}
    </div>
  );
}

export default ErrorFallback;