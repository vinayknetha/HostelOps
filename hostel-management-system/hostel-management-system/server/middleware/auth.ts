import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt.js';

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
        roles: string[];
        tenantId: string;
        hostelId?: string;
      };
    }
  }
}

const PUBLIC_ROUTES: Array<string | RegExp> = [
  '/health',
  '/api/auth/login',
  '/api/v1/auth/login',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/bookings/public',
  '/api/test-email',
  '/api/excel-template',
  '/api/parse-excel',
];

const PUBLIC_PREFIXES = [
  '/api/public/',
];

const PUBLIC_PATTERNS = [
  /^\/api\/payment\/[^/]+$/,              // GET /api/payment/:token
  /^\/api\/payment\/[^/]+\/process$/,     // POST /api/payment/:token/process
  /^\/api\/payment\/[^/]+\/create-order$/,// POST /api/payment/:token/create-order
  /^\/api\/payment\/webhook$/,            // POST /api/payment/webhook
  /^\/api\/upload\/id-proof$/,            // POST /api/upload/id-proof (guest booking form)
];

// GET-only public routes (read endpoints that don't require auth)
// Note: v1 prefix is stripped by URL rewrite middleware before auth runs
const PUBLIC_GET_PATTERNS = [
  /^\/api\/hostels\/?$/,                              // GET /api/hostels
  /^\/api\/hostels\/[^/]+$/,                          // GET /api/hostels/:id
  /^\/api\/hostels\/[^/]+\/statistics$/,              // GET /api/hostels/:id/statistics
  /^\/api\/hostels\/[^/]+\/floors$/,                  // GET /api/hostels/:id/floors
  /^\/api\/hostels\/[^/]+\/buildings-with-floors$/,   // GET /api/hostels/:id/buildings-with-floors
  /^\/api\/hostels\/[^/]+\/gallery$/,                 // GET /api/hostels/:id/gallery
  /^\/api\/hostels\/[^/]+\/notices$/,                 // GET /api/hostels/:id/notices
  /^\/api\/hostels\/[^/]+\/policies$/,                // GET /api/hostels/:id/policies
  /^\/api\/hostels\/[^/]+\/approvers$/,               // GET /api/hostels/:id/approvers
  /^\/api\/rooms\/?(\?.*)?$/,                         // GET /api/rooms
  /^\/api\/rooms\/available/,                         // GET /api/rooms/available
  /^\/api\/rooms\/types$/,                            // GET /api/rooms/types
  /^\/api\/rooms\/[0-9a-f-]+$/,                       // GET /api/rooms/:id
  /^\/api\/room-types$/,                              // GET /api/room-types
  /^\/api\/amenities/,                                // GET /api/amenities/*
  /^\/api\/config\/roles$/,                           // GET /api/config/roles
  /^\/api\/config\/landing-page$/,                    // GET /api/config/landing-page
];

function isPublicRoute(path: string, method?: string): boolean {
  for (const route of PUBLIC_ROUTES) {
    if (typeof route === 'string' && path === route) return true;
    if (route instanceof RegExp && route.test(path)) return true;
  }

  for (const prefix of PUBLIC_PREFIXES) {
    if (path.startsWith(prefix)) return true;
  }

  for (const pattern of PUBLIC_PATTERNS) {
    if (pattern.test(path)) return true;
  }

  if (method === 'GET') {
    for (const pattern of PUBLIC_GET_PATTERNS) {
      if (pattern.test(path)) return true;
    }
  }

  return false;
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Skip auth for non-API routes (static files, frontend)
  if (!req.path.startsWith('/api') && req.path !== '/health' && !req.path.startsWith('/debug')) {
    next();
    return;
  }

  if (isPublicRoute(req.path, req.method)) {
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const token = authHeader.slice(7);

  try {
    const payload = verifyToken(token);
    req.user = {
      userId: payload.sub,
      email: payload.email,
      roles: payload.roles,
      tenantId: payload.tenant_id,
      hostelId: payload.hostel_id,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const hasRole = req.user.roles.some(r => roles.includes(r));
    if (!hasRole) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    next();
  };
}
