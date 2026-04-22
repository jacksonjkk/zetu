import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';

const createContactSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  subject: z.string().min(2),
  message: z.string().min(5),
});

export const contactRouter = Router();

contactRouter.post('/', async (req, res) => {
  const parsed = createContactSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const { error } = await supabaseAdmin.from('contact_messages').insert(parsed.data);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.status(201).json({ ok: true });
});
