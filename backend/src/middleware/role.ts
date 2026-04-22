import type { NextFunction, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import type { AuthedRequest } from './auth.js';

export const requireRole = (allowedRoles: Array<'student' | 'vendor' | 'rider' | 'admin'>) => {
  return async (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', req.userId)
      .single();

    if (error || !data) {
      return res.status(403).json({ error: 'Profile role not found' });
    }

    if (!allowedRoles.includes(data.role)) {
      return res.status(403).json({ error: 'Forbidden for this role' });
    }

    return next();
  };
};
