import { NextRequest, NextResponse } from 'next/server';
import { getSecurityHeaders, getCORSHeaders } from './lib/security/security-config';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Handle CORS for embed endpoints
  if (pathname.startsWith('/api/embed') || pathname.startsWith('/api/chat')) {
    const response = NextResponse.next();
    
    // Get origin from request
    const origin = request.headers.get('origin');
    
    // Set CORS headers using security config
    const corsHeaders = getCORSHeaders(origin);
    Object.entries(corsHeaders).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    
    // Add security headers
    const securityHeaders = getSecurityHeaders(false); // Skip CSP for API endpoints
    Object.entries(securityHeaders).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    
    // Handle preflight requests
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 200, headers: response.headers });
    }
    
    return response;
  }

  // Protected dashboard routes - let client-side auth handle redirects
  // We don't validate tokens here since Firebase auth is handled client-side
  if (pathname.startsWith('/dashboard')) {
    return NextResponse.next();
  }

  // Public authentication routes
  if (pathname.startsWith('/api/auth/')) {
    return NextResponse.next();
  }

  // Protected API routes that require authentication
  if (pathname.startsWith('/api/') && 
      !pathname.startsWith('/api/embed') && 
      !pathname.startsWith('/api/chat') &&
      !pathname.startsWith('/api/auth') &&
      !pathname.startsWith('/api/chatbot-simple') &&
      !pathname.startsWith('/api/test-db')) {
    
    // Check for Authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }
    
    // Token validation will be handled in individual API routes using withAuth middleware
    return NextResponse.next();
  }

  // Add comprehensive security headers to all responses
  const response = NextResponse.next();
  
  // Apply security headers using centralized configuration
  const securityHeaders = getSecurityHeaders(true); // Include CSP for web pages
  Object.entries(securityHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  
  return response;
}

export const config = {
  matcher: [
    '/api/:path*',
    '/dashboard/:path*',
  ],
};