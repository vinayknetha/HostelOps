import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'hostelops-jwt-secret-change-in-production';
const REFRESH_SECRET = process.env.REFRESH_SECRET || 'hostelops-refresh-secret-change-in-production';

export interface JwtPayload {
  sub: string;       // userId
  email: string;
  roles: string[];
  tenant_id: string;
  hostel_id?: string;
  org_code: string;  // lowercase tenant code (R1 compat)
}

export function signAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
}

export function signRefreshToken(payload: JwtPayload): string {
  return jwt.sign(payload, REFRESH_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as JwtPayload;
}

export function verifyRefreshToken(token: string): JwtPayload {
  return jwt.verify(token, REFRESH_SECRET, { algorithms: ['HS256'] }) as JwtPayload;
}
