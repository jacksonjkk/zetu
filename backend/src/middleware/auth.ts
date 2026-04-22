import type { NextFunction, Request, Response } from 'express';
import { supabaseAuth } from '../lib/supabase.js';

export interface AuthedRequest extends Request {
  userId?: string;
}

export const requireAuth = async (req: AuthedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.header('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Missing bearer token' });
  }

  const { data, error } = await supabaseAuth.auth.getUser(token);

  if (error || !data.user) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  req.userId = data.user.id;
  return next();
};
