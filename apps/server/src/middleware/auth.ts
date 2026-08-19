import type { NextFunction, Request, Response } from 'express';
import { AppError } from '@estore/utils';
import type { AdminRole } from '@estore/types';
import { anonClient, serviceClient, userClient } from '../config/supabase';
import type { TypedSupabaseClient } from '@estore/database';
import { asyncHandler } from '../utils/asyncHandler';

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  accessToken: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      /** Supabase client scoped to the caller — queries run under their RLS. */
      db?: TypedSupabaseClient;
      adminRole?: AdminRole;
    }
  }
}

function readBearerToken(req: Request): string | null {
  const header = req.header('authorization') ?? req.header('Authorization');
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim() || null;
}

/**
 * Verifies the Supabase access token with Supabase itself — the server never
 * trusts a user id sent by the client.
 */
async function resolveUser(token: string): Promise<AuthenticatedUser> {
  const { data, error } = await anonClient.auth.getUser(token);
  if (error || !data.user) {
    throw AppError.unauthorized('Your session has expired. Please sign in again.');
  }
  return { id: data.user.id, email: data.user.email ?? null, accessToken: token };
}

/** Requires a valid session; attaches `req.user` and an RLS-scoped `req.db`. */
export const requireAuth = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const token = readBearerToken(req);
  if (!token) throw AppError.unauthorized();
  req.user = await resolveUser(token);
  req.db = userClient(token);
  next();
});

/** Attaches the user when a token is present, but allows anonymous callers. */
export const optionalAuth = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const token = readBearerToken(req);
  if (token) {
    try {
      req.user = await resolveUser(token);
      req.db = userClient(token);
    } catch {
      // An invalid token on an optional route simply means "anonymous".
    }
  }
  next();
});

export function getUser(req: Request): AuthenticatedUser {
  if (!req.user) throw AppError.unauthorized();
  return req.user;
}

export function getUserDb(req: Request): TypedSupabaseClient {
  if (!req.db) throw AppError.unauthorized();
  return req.db;
}

/**
 * Admin authorisation is decided by the database (`admin_users`), never by a
 * hardcoded email or by anything the browser sends.
 */
export const requireAdmin = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const user = getUser(req);
  const { data, error } = await serviceClient()
    .from('admin_users')
    .select('user_id, role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) throw AppError.internal('Could not verify administrator access.');
  if (!data) throw AppError.forbidden('This area is restricted to store administrators.');

  req.adminRole = data.role;
  next();
});

/** Guards super-admin-only operations. */
export function requireSuperAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.adminRole !== 'super_admin') {
    next(AppError.forbidden('This action requires a super administrator.'));
    return;
  }
  next();
}

export function getAdminRole(req: Request): AdminRole {
  if (!req.adminRole) throw AppError.forbidden();
  return req.adminRole;
}
