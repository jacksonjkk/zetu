import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { supabaseAdmin } from '../lib/supabase.js';

export const cartRouter = Router();

const addCartItemSchema = z.object({
  menuItemId: z.string().uuid(),
  quantity: z.number().int().positive().default(1),
  selectedOptions: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
});

const updateCartItemSchema = z.object({
  quantity: z.number().int().positive(),
});

type CartPayloadItem = {
  id: string;
  vendorId: string;
  vendorName: string;
  menuItemId: string;
  name: string;
  image: string;
  priceValue: number;
  quantity: number;
  selectedOptions: string[];
};

const normalizeOptions = (options: string[]) => options.map((o) => o.trim()).filter(Boolean).sort();

const sameOptions = (a: string[], b: string[]) => {
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
};

const buildCartResponse = async (studentId: string): Promise<{ items: CartPayloadItem[] } | { error: string }> => {
  const { data: cartRows, error: cartError } = await supabaseAdmin
    .from('cart_items')
    .select('id,vendor_id,menu_item_id,quantity,selected_food_options')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (cartError) {
    return { error: cartError.message };
  }

  if (!cartRows || cartRows.length === 0) {
    return { items: [] };
  }

  const menuIds = Array.from(new Set(cartRows.map((r) => r.menu_item_id)));
  const vendorIds = Array.from(new Set(cartRows.map((r) => r.vendor_id)));

  const [menuRes, vendorRes] = await Promise.all([
    supabaseAdmin.from('menu_items').select('id,name,image_url,price').in('id', menuIds),
    supabaseAdmin.from('vendor_profiles').select('id,business_name').in('id', vendorIds),
  ]);

  if (menuRes.error || vendorRes.error) {
    return { error: menuRes.error?.message ?? vendorRes.error?.message ?? 'Failed to load cart details' };
  }

  const menuById = new Map((menuRes.data ?? []).map((m) => [m.id, m]));
  const vendorById = new Map((vendorRes.data ?? []).map((v) => [v.id, v]));

  const items: CartPayloadItem[] = cartRows
    .map((row) => {
      const menu = menuById.get(row.menu_item_id);
      const vendor = vendorById.get(row.vendor_id);
      if (!menu || !vendor) return null;

      return {
        id: row.id,
        vendorId: row.vendor_id,
        vendorName: vendor.business_name,
        menuItemId: row.menu_item_id,
        name: menu.name,
        image: menu.image_url || '/vendor-1.jpg',
        priceValue: Number(menu.price),
        quantity: row.quantity,
        selectedOptions: row.selected_food_options ?? [],
      };
    })
    .filter((item): item is CartPayloadItem => Boolean(item));

  return { items };
};

cartRouter.get('/', requireAuth, async (req: AuthedRequest, res) => {
  const response = await buildCartResponse(req.userId!);
  if ('error' in response) {
    return res.status(500).json({ error: response.error });
  }
  return res.json(response);
});

cartRouter.post('/items', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = addCartItemSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const studentId = req.userId!;
  const payload = parsed.data;
  const selectedOptions = normalizeOptions(payload.selectedOptions);

  const { data: menuItem, error: menuError } = await supabaseAdmin
    .from('menu_items')
    .select('id,vendor_id,available,food_options')
    .eq('id', payload.menuItemId)
    .single();

  if (menuError || !menuItem) {
    return res.status(400).json({ error: 'Menu item not found' });
  }

  if (!menuItem.available) {
    return res.status(400).json({ error: 'Menu item is unavailable' });
  }

  const allowedOptions = normalizeOptions(menuItem.food_options ?? []);
  if (allowedOptions.length > 0 && selectedOptions.length === 0) {
    return res.status(400).json({ error: 'At least one food option is required for this item' });
  }

  if (selectedOptions.some((opt) => !allowedOptions.includes(opt))) {
    return res.status(400).json({ error: 'One or more selected options are invalid for this menu item' });
  }

  const { data: existingRows, error: existingError } = await supabaseAdmin
    .from('cart_items')
    .select('id,quantity,selected_food_options')
    .eq('student_id', studentId)
    .eq('menu_item_id', payload.menuItemId)
    .eq('vendor_id', menuItem.vendor_id);

  if (existingError) {
    return res.status(500).json({ error: existingError.message });
  }

  const matchingRow = (existingRows ?? []).find((row) => sameOptions(normalizeOptions(row.selected_food_options ?? []), selectedOptions));

  if (matchingRow) {
    const { error: updateError } = await supabaseAdmin
      .from('cart_items')
      .update({ quantity: matchingRow.quantity + payload.quantity })
      .eq('id', matchingRow.id)
      .eq('student_id', studentId);

    if (updateError) {
      return res.status(500).json({ error: updateError.message });
    }
  } else {
    const { error: insertError } = await supabaseAdmin.from('cart_items').insert({
      student_id: studentId,
      vendor_id: menuItem.vendor_id,
      menu_item_id: payload.menuItemId,
      quantity: payload.quantity,
      selected_food_options: selectedOptions,
    });

    if (insertError) {
      return res.status(500).json({ error: insertError.message });
    }
  }

  const response = await buildCartResponse(studentId);
  if ('error' in response) {
    return res.status(500).json({ error: response.error });
  }

  return res.status(201).json(response);
});

cartRouter.patch('/items/:cartItemId', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = updateCartItemSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const { cartItemId } = req.params;
  const studentId = req.userId!;

  const { error } = await supabaseAdmin
    .from('cart_items')
    .update({ quantity: parsed.data.quantity })
    .eq('id', cartItemId)
    .eq('student_id', studentId);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  const response = await buildCartResponse(studentId);
  if ('error' in response) {
    return res.status(500).json({ error: response.error });
  }

  return res.json(response);
});

cartRouter.delete('/items/:cartItemId', requireAuth, async (req: AuthedRequest, res) => {
  const { cartItemId } = req.params;
  const studentId = req.userId!;

  const { error } = await supabaseAdmin
    .from('cart_items')
    .delete()
    .eq('id', cartItemId)
    .eq('student_id', studentId);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  const response = await buildCartResponse(studentId);
  if ('error' in response) {
    return res.status(500).json({ error: response.error });
  }

  return res.json(response);
});

cartRouter.delete('/', requireAuth, async (req: AuthedRequest, res) => {
  const studentId = req.userId!;

  const { error } = await supabaseAdmin.from('cart_items').delete().eq('student_id', studentId);
  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ items: [] });
});
