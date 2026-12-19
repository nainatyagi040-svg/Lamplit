import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { getSupabaseAdmin } from '../lib/supabaseAdmin.js';
import { ApiError } from './errorHandler.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: 'reader' | 'admin';
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

const MOCK_TOKENS: Record<string, AuthenticatedUser> = {
  'mock-token-admin': {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'admin@lamplit.edu',
    role: 'admin',
  },
  'mock-token-alice': {
    id: '00000000-0000-0000-0000-000000000002',
    email: 'alice@lamplit.edu',
    role: 'reader',
  },
  'mock-token-bob': {
    id: '00000000-0000-0000-0000-000000000003',
    email: 'bob@lamplit.edu',
    role: 'reader',
  },
};

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token is empty.');
    }

    const isProduction =
      env.NODE_ENV === 'production' || process.env.NODE_ENV === 'production';
    const supabaseAdmin = getSupabaseAdmin();

    if (isProduction) {
      if (!supabaseAdmin) {
        throw new ApiError(500, 'SERVER_MISCONFIGURED', 'Server misconfigured');
      }
    } else if (!supabaseAdmin) {
      // Mock mode verification ONLY outside production
      const mockUser = MOCK_TOKENS[token];
      if (!mockUser) {
        if (token.startsWith('mock-user:')) {
          const [, id, email] = token.split(':');
          if (id && email) {
            req.user = { id, email, role: 'reader' };
            next();
            return;
          }
        }
        throw new ApiError(401, 'UNAUTHORIZED', 'Invalid mock authentication token.');
      }
      req.user = mockUser;
      next();
      return;
    }

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired session token.');
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('role, is_suspended')
      .eq('id', data.user.id)
      .single();

    if (profileError || !profile) {
      throw new ApiError(403, 'FORBIDDEN', 'User profile not found.');
    }

    if (profile.is_suspended) {
      throw new ApiError(403, 'USER_SUSPENDED', 'This account has been suspended.');
    }

    req.user = {
      id: data.user.id,
      email: data.user.email ?? '',
      role: profile.role === 'admin' ? 'admin' : 'reader',
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required.'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new ApiError(403, 'FORBIDDEN', 'Administrator privileges required.'));
    return;
  }
  next();
}
