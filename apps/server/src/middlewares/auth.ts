import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { runWithTenant } from '../db/tenantContext';

export interface AuthenticatedUser {
  id: string;
  username: string;
  fullName: string;
  role: 'ADMIN' | 'READ_ONLY_ADMIN' | 'EMPLOYEE';
  companyId: string;
  companyName?: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AuthenticatedUser;
    if (!decoded.companyId) {
      return res.status(401).json({ error: 'Session expired. Please sign in again with your company name.' });
    }
    req.user = decoded;

    // Strictly block mutating operations for Read-Only Admin
    if (decoded.role === 'READ_ONLY_ADMIN' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return res.status(403).json({
        error: 'Read-only administrator: Action not permitted. This account has viewing privileges only.',
      });
    }

    runWithTenant(decoded.companyId, () => next());
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  if (req.user.role !== 'ADMIN' && req.user.role !== 'READ_ONLY_ADMIN') {
    return res.status(403).json({ error: 'Access forbidden: Admin privilege required' });
  }

  next();
}

export function requireSuperAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Access forbidden: Full administrator privilege required' });
  }

  next();
}
