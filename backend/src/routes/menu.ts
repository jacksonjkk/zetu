import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';

const menuQuerySchema = z.object({
  vendorId: z.string().uuid().optional(),
  category: z.string().optional(),
  onlyAvailable: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? true : v === 'true')),
});

export const menuRouter = Router();

menuRouter.get('/', async (req, res) => {
  const parsed = menuQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid query params', details: parsed.error.flatten() });
  }

  const { vendorId, category, onlyAvailable } = parsed.data;

  let query = supabaseAdmin
    .from('menu_items')
    .select('id,vendor_id,name,description,category,image_url,food_options,price,available,created_at')
    .order('created_at', { ascending: false });

  if (vendorId) query = query.eq('vendor_id', vendorId);
  if (category) query = query.eq('category', category);
  if (onlyAvailable) query = query.eq('available', true);

  const { data, error } = await query;

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ items: data });
});
