import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';

const querySchema = z.object({
  category: z.string().optional(),
  q: z.string().optional(),
});

export const studentRouter = Router();

studentRouter.get('/restaurants', async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid query', details: parsed.error.flatten() });
  }

  const { category, q } = parsed.data;

  let vendorsQuery = supabaseAdmin
    .from('vendor_profiles')
    .select('id,business_name,status')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(30);

  if (q) {
    vendorsQuery = vendorsQuery.ilike('business_name', `%${q}%`);
  }

  const { data: vendors, error: vendorsError } = await vendorsQuery;

  if (vendorsError) {
    return res.status(500).json({ error: vendorsError.message });
  }

  const vendorIds = (vendors ?? []).map((v) => v.id);
  let menu: Array<{
    vendor_id: string;
    category: string | null;
    image_url: string | null;
    price: number;
    name: string;
  }> = [];

  if (vendorIds.length > 0) {
    let menuQuery = supabaseAdmin
      .from('menu_items')
      .select('vendor_id,category,image_url,price,name')
      .in('vendor_id', vendorIds)
      .eq('available', true)
      .limit(500);

    if (category && category !== 'all') {
      menuQuery = menuQuery.eq('category', category.toLowerCase());
    }

    const { data: menuData, error: menuError } = await menuQuery;
    if (menuError) {
      return res.status(500).json({ error: menuError.message });
    }
    menu = menuData ?? [];
  }

  const menuByVendor = new Map<string, Array<{
    category: string | null;
    image_url: string | null;
    price: number;
    name: string;
  }>>();
  for (const row of menu) {
    const arr = menuByVendor.get(row.vendor_id) ?? [];
    arr.push({
      category: row.category,
      image_url: row.image_url,
      price: Number(row.price),
      name: row.name,
    });
    menuByVendor.set(row.vendor_id, arr);
  }

  const restaurants = (vendors ?? [])
    .filter((vendor) => {
      if (!category || category === 'all') return true;
      return (menuByVendor.get(vendor.id) ?? []).some((m) => (m.category ?? '').toLowerCase().includes(category.toLowerCase()));
    })
    .map((vendor) => {
      const vendorMenu = menuByVendor.get(vendor.id) ?? [];
      const firstImage = vendorMenu.find((m) => m.image_url)?.image_url ?? '/vendor-1.jpg';
      const tags = [...new Set(vendorMenu.map((m) => m.name).filter(Boolean))].slice(0, 2);
      const minMenuPrice = vendorMenu.reduce<number | null>((min, item) => {
        if (min === null) return item.price;
        return item.price < min ? item.price : min;
      }, null);

      return {
        id: vendor.id,
        name: vendor.business_name,
        image: firstImage,
        rating: null,
        reviews: null,
        time: null,
        delivery: null,
        minOrder: minMenuPrice === null ? null : `UGX ${Math.round(minMenuPrice).toLocaleString()}`,
        tags: tags.length ? tags : ['Popular', 'Top Rated'],
        cuisine: (vendorMenu[0]?.category ?? 'general').toLowerCase(),
      };
    });

  return res.json({ restaurants });
});
