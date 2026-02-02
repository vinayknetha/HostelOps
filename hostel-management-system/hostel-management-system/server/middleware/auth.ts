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
  '/api/excel-template',
  '/api/parse-excel',
];

const PUBLIC_PREFIXES = [
  '/api/public/',
];

const PUBLIC_PATTERNS = [
  /^\/api\/payment\/[^/]+$/,           // GET /api/payment/:token
  /^\/api\/payment\/[^/]+\/process$/,  // POST /api/payment/:token/process
];

function isPublicRoute(path: string): boolean {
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

  return false;
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Skip auth for non-API routes (static files, frontend)
  if (!req.path.startsWith('/api') && req.path !== '/health' && !req.path.startsWith('/debug')) {
    next();
    return;
  }

  if (isPublicRoute(req.path)) {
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
