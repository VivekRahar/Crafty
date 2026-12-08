import { NextResponse } from 'next/server';

const PROTECTED_API_PREFIXES = ['/api/admin', '/api/favorites', '/api/scans', '/api/auth/me', '/api/auth/role'];

export function middleware(request) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api/') && request.method === 'OPTIONS') {
    const preflight = new NextResponse(null, { status: 204 });
    preflight.headers.set('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    preflight.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    preflight.headers.set('Access-Control-Max-Age', '86400');
    return preflight;
  }

  // Enforce credential presence at middleware boundary for private API routes
  // (Full HMAC verification runs inside the Node.js route handlers; POST /api/scans/:id/escalate supports optional guest escalation)
  const isPublicEscalate = /^\/api\/scans\/[^/]+\/escalate$/.test(pathname) && request.method === 'POST';
  const requiresAuthToken =
    !isPublicEscalate && PROTECTED_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (requiresAuthToken) {
    const authHeader = request.headers.get('authorization') || '';
    const hasBearer = authHeader.startsWith('Bearer ') && authHeader.slice(7).trim().length > 0;
    const hasCookie = Boolean(request.cookies.get('crafty_token')?.value);
    if (!hasBearer && !hasCookie) {
      return NextResponse.json(
        { error: 'Authentication required. Please sign in to Crafty.' },
        { status: 401 }
      );
    }
  }

  const response = NextResponse.next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return response;
}

export const config = {
  matcher: ['/api/:path*', '/((?!_next/static|_next/image|favicon.ico).*)'],
};
