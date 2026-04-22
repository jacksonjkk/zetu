import { Router } from 'express';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import { supabaseAdmin } from '../lib/supabase.js';
import { orderPublicId, statusToUi, timeAgo } from '../lib/presenters.js';

const MENU_IMAGES_BUCKET = 'foods';

const mimeTypeToExt = (mimeType: string) => {
  const normalized = mimeType.toLowerCase();
  if (normalized === 'image/jpeg') return 'jpg';
  if (normalized === 'image/png') return 'png';
  if (normalized === 'image/webp') return 'webp';
  if (normalized === 'image/gif') return 'gif';
  return 'bin';
};

const uploadDataImageToStorage = async (vendorId: string, dataImage: string) => {
  const match = dataImage.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    return { error: 'Invalid image format. Expected data:image/...;base64,...' } as const;
  }

  const mimeType = match[1];
  const base64Data = match[2];

  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64Data, 'base64');
  } catch {
    return { error: 'Failed to decode image payload' } as const;
  }

  const maxBytes = 2 * 1024 * 1024;
  if (buffer.byteLength > maxBytes) {
    return { error: 'Image is too large. Maximum size is 2MB.' } as const;
  }

  const ext = mimeTypeToExt(mimeType);
  const objectPath = `${vendorId}/${randomUUID()}.${ext}`;

  const { error: uploadError } = await supabaseAdmin.storage
    .from(MENU_IMAGES_BUCKET)
    .upload(objectPath, buffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    return { error: `Image upload failed: ${uploadError.message}` } as const;
  }

  const { data } = supabaseAdmin.storage.from(MENU_IMAGES_BUCKET).getPublicUrl(objectPath);

  return { publicUrl: data.publicUrl } as const;
};

const updateOrderStatusSchema = z.object({
  status: z.enum(['pending', 'preparing', 'ready', 'picked_up', 'in_transit', 'delivered', 'cancelled']),
});

const createMenuItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  category: z.enum(['breakfast', 'lunch', 'supper']).optional(),
  imageUrl: z
    .string()
    .trim()
    .max(2_000_000)
    .refine((value) => /^https?:\/\//i.test(value) || /^data:image\//i.test(value), {
      message: 'imageUrl must be an http(s) URL or data:image payload',
    })
    .optional(),
  foodOptions: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  price: z.number().positive(),
  available: z.boolean().optional().default(true),
});

export const vendorRouter = Router();

vendorRouter.get('/notifications', requireAuth, requireRole(['vendor', 'admin']), async (req: AuthedRequest, res) => {
  const vendorId = req.userId!;

  const { data: activeOrders, error: activeOrdersError } = await supabaseAdmin
    .from('orders')
    .select('id,student_id,status,total,created_at')
    .eq('vendor_id', vendorId)
    .in('status', ['pending', 'preparing', 'ready', 'picked_up', 'in_transit'])
    .order('created_at', { ascending: false })
    .limit(50);

  if (activeOrdersError) {
    return res.status(500).json({ error: activeOrdersError.message });
  }

  const { data: recentOrders, error: recentOrdersError } = await supabaseAdmin
    .from('orders')
    .select('id,student_id,total,created_at')
    .eq('vendor_id', vendorId)
    .order('created_at', { ascending: false })
    .limit(150);

  if (recentOrdersError) {
    return res.status(500).json({ error: recentOrdersError.message });
  }

  const recentOrderIds = (recentOrders ?? []).map((order) => order.id);
  const ratingEventsRes = recentOrderIds.length
    ? await supabaseAdmin
        .from('delivery_events')
        .select('id,order_id,created_at,metadata')
        .in('order_id', recentOrderIds)
        .eq('event', 'student_rating_submitted')
        .order('created_at', { ascending: false })
        .limit(50)
    : { data: [], error: null };

  if (ratingEventsRes.error) {
    return res.status(500).json({ error: ratingEventsRes.error.message });
  }

  const allOrders = [...(activeOrders ?? []), ...(recentOrders ?? [])];
  const orderById = new Map(allOrders.map((order) => [order.id, order]));

  const studentIds = [...new Set(allOrders.map((o) => o.student_id).filter(Boolean))];
  const studentsRes = studentIds.length
    ? await supabaseAdmin.from('profiles').select('id,full_name').in('id', studentIds)
    : { data: [], error: null };

  if (studentsRes.error) {
    return res.status(500).json({ error: studentsRes.error.message });
  }

  const studentNameById = new Map((studentsRes.data ?? []).map((row) => [row.id, row.full_name ?? 'Student']));

  const activeNotifications = (activeOrders ?? []).map((order) => ({
    id: order.id,
    orderId: orderPublicId(order.id),
    studentName: studentNameById.get(order.student_id) ?? 'Student',
    status: order.status,
    amount: Number(order.total),
    createdAt: order.created_at,
    message: `Active order from ${studentNameById.get(order.student_id) ?? 'Student'}`,
  }));

  const ratingNotifications = (ratingEventsRes.data ?? []).flatMap((event) => {
    const order = orderById.get(event.order_id);
    if (!order) return [];

    const metadata = (event.metadata ?? {}) as { riderRating?: number; deliveryRating?: number };
    const riderRating = Number(metadata.riderRating ?? 0);
    const deliveryRating = Number(metadata.deliveryRating ?? 0);
    const averageRating = riderRating > 0 && deliveryRating > 0
      ? ((riderRating + deliveryRating) / 2).toFixed(1)
      : null;

    return [{
      id: `rating-${event.id}`,
      orderId: orderPublicId(order.id),
      studentName: studentNameById.get(order.student_id) ?? 'Student',
      status: 'rated',
      amount: Number(order.total),
      createdAt: event.created_at,
      message: averageRating
        ? `Delivery rated ${averageRating}/5 by ${studentNameById.get(order.student_id) ?? 'Student'}`
        : `Delivery was rated by ${studentNameById.get(order.student_id) ?? 'Student'}`,
    }];
  });

  const notifications = [...activeNotifications, ...ratingNotifications]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 100);

  return res.json({ notifications });
});

vendorRouter.get('/public/list', async (_req, res) => {
  const { data: vendorProfiles, error: vendorsError } = await supabaseAdmin
    .from('vendor_profiles')
    .select('id,business_name,address,status')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(12);

  if (vendorsError) {
    return res.status(500).json({ error: vendorsError.message });
  }

  const vendors = vendorProfiles ?? [];
  if (vendors.length === 0) {
    return res.json({ vendors: [] });
  }

  const vendorIds = vendors.map((vendor) => vendor.id);

  const [menuItemsRes, ordersRes] = await Promise.all([
    supabaseAdmin
      .from('menu_items')
      .select('vendor_id,category,image_url,description')
      .in('vendor_id', vendorIds),
    supabaseAdmin
      .from('orders')
      .select('vendor_id')
      .in('vendor_id', vendorIds),
  ]);

  if (menuItemsRes.error || ordersRes.error) {
    return res.status(500).json({
      error: menuItemsRes.error?.message || ordersRes.error?.message || 'Failed to load vendor catalogue',
    });
  }

  const menuItemsByVendor = new Map<string, Array<{ category: string | null; image_url: string | null; description: string | null }>>();
  for (const item of menuItemsRes.data ?? []) {
    const existing = menuItemsByVendor.get(item.vendor_id) ?? [];
    existing.push(item);
    menuItemsByVendor.set(item.vendor_id, existing);
  }

  const orderCountByVendor = new Map<string, number>();
  for (const order of ordersRes.data ?? []) {
    orderCountByVendor.set(order.vendor_id, (orderCountByVendor.get(order.vendor_id) ?? 0) + 1);
  }

  const responseVendors = vendors.map((vendor, index) => {
    const items = menuItemsByVendor.get(vendor.id) ?? [];
    const firstItemWithImage = items.find((item) => item.image_url);
    const firstItemWithDescription = items.find((item) => item.description?.trim());

    const categoryCount = new Map<string, number>();
    for (const item of items) {
      const category = item.category?.trim();
      if (!category) continue;
      categoryCount.set(category, (categoryCount.get(category) ?? 0) + 1);
    }

    let primaryCategory = 'General';
    let maxCategoryCount = 0;
    for (const [category, count] of categoryCount.entries()) {
      if (count > maxCategoryCount) {
        maxCategoryCount = count;
        primaryCategory = category;
      }
    }

    const description = firstItemWithDescription?.description?.trim() || `Fresh menu options from ${vendor.business_name}.`;

    return {
      id: vendor.id,
      name: vendor.business_name,
      image: firstItemWithImage?.image_url || `/vendor-${(index % 6) + 1}.jpg`,
      cuisine: primaryCategory,
      description,
      address: vendor.address || 'Near campus',
      menuCount: items.length,
      totalOrders: orderCountByVendor.get(vendor.id) ?? 0,
    };
  });

  return res.json({ vendors: responseVendors });
});

const buildVendorDashboardPayload = async (vendorId: string) => {
  const [profileRes, ordersRes, menuRes] = await Promise.all([
    supabaseAdmin.from('vendor_profiles').select('business_name').eq('id', vendorId).single(),
    supabaseAdmin
      .from('orders')
      .select('id,total,status,payment_status,created_at,student_id,delivery_address,note')
      .eq('vendor_id', vendorId)
      .order('created_at', { ascending: false })
      .limit(50),
    supabaseAdmin.from('menu_items').select('id,name,category,price,available,image_url').eq('vendor_id', vendorId),
  ]);

  if (profileRes.error || ordersRes.error || menuRes.error) {
    return {
      error: profileRes.error?.message || ordersRes.error?.message || menuRes.error?.message || 'Failed to load vendor dashboard',
    };
  }

  const studentIds = [...new Set((ordersRes.data ?? []).map((o) => o.student_id).filter(Boolean))];
  const orderIds = (ordersRes.data ?? []).map((o) => o.id);

  const [studentsRes, orderItemsRes] = await Promise.all([
    studentIds.length
      ? supabaseAdmin.from('profiles').select('id,full_name').in('id', studentIds)
      : Promise.resolve({ data: [], error: null }),
    orderIds.length
      ? supabaseAdmin
        .from('order_items')
        .select('order_id,quantity,unit_price,selected_food_options,menu_items(name)')
        .in('order_id', orderIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (studentsRes.error || orderItemsRes.error) {
    return { error: studentsRes.error?.message || orderItemsRes.error?.message || 'Failed to load vendor orders' };
  }

  const studentNameById = new Map((studentsRes.data ?? []).map((profile) => [profile.id, profile.full_name ?? 'Student']));
  const orderItemSummaryByOrderId = new Map<string, string[]>();
  const orderItemDetailsByOrderId = new Map<
    string,
    Array<{ name: string; quantity: number; unitPrice: number; selectedOptions: string[] }>
  >();
  for (const row of orderItemsRes.data ?? []) {
    const itemName = ((row.menu_items as { name?: string } | null)?.name ?? 'Item').trim();
    const summary = `${row.quantity}x ${itemName}`;
    const existing = orderItemSummaryByOrderId.get(row.order_id) ?? [];
    existing.push(summary);
    orderItemSummaryByOrderId.set(row.order_id, existing);

    const selectedOptions = Array.isArray(row.selected_food_options)
      ? row.selected_food_options.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      : [];
    const detailed = orderItemDetailsByOrderId.get(row.order_id) ?? [];
    detailed.push({
      name: itemName,
      quantity: Number(row.quantity ?? 0),
      unitPrice: Number(row.unit_price ?? 0),
      selectedOptions,
    });
    orderItemDetailsByOrderId.set(row.order_id, detailed);
  }

  const orders = (ordersRes.data ?? []).map((o) => ({
    id: orderPublicId(o.id),
    rawId: o.id,
    customer: studentNameById.get(o.student_id) ?? 'Student',
    items: orderItemSummaryByOrderId.get(o.id) ?? [],
    itemDetails: orderItemDetailsByOrderId.get(o.id) ?? [],
    total: `UGX ${Number(o.total).toLocaleString()}`,
    status: statusToUi(o.status),
    time: timeAgo(o.created_at),
    deliveryAddress: o.delivery_address ?? 'Not provided',
    note: o.note ?? null,
    paymentStatus: o.payment_status,
    createdAt: o.created_at,
  }));

  const menu = (menuRes.data ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    category: m.category,
    price: `UGX ${Number(m.price).toLocaleString()}`,
    available: m.available,
    image: m.image_url || '/vendor-1.jpg',
  }));

  const revenueOrders = (ordersRes.data ?? []).filter((o) => o.status !== 'cancelled' && o.payment_status !== 'refunded');

  const todayRevenue = revenueOrders
    .filter((o) => new Date(o.created_at).toDateString() === new Date().toDateString())
    .reduce((sum, o) => sum + Number(o.total), 0);

  return {
    vendor: {
      businessName: profileRes.data?.business_name ?? 'Vendor',
    },
    stats: {
      todaysRevenue: todayRevenue,
      totalOrders: orders.length,
      activeCustomers: new Set((ordersRes.data ?? []).map((o) => o.student_id)).size,
      avgOrderValue: revenueOrders.length
        ? Math.round(revenueOrders.reduce((sum, o) => sum + Number(o.total), 0) / revenueOrders.length)
        : 0,
    },
    orders,
    menu,
  };
};

vendorRouter.get('/dashboard', requireAuth, requireRole(['vendor', 'admin']), async (req: AuthedRequest, res) => {
  const vendorId = req.userId!;

  const payload = await buildVendorDashboardPayload(vendorId);
  if ('error' in payload) {
    return res.status(500).json({ error: payload.error });
  }

  return res.json(payload);
});

vendorRouter.get('/public/dashboard', async (req, res) => {
  const queryVendorId = typeof req.query.vendorId === 'string' ? req.query.vendorId : null;

  let vendorId = queryVendorId;
  if (!vendorId) {
    const firstVendorRes = await supabaseAdmin.from('vendor_profiles').select('id').limit(1).single();
    if (firstVendorRes.error || !firstVendorRes.data) {
      return res.status(404).json({ error: 'No vendor profile found for public dashboard' });
    }
    vendorId = firstVendorRes.data.id;
  }

  const payload = await buildVendorDashboardPayload(vendorId as string);
  if ('error' in payload) {
    return res.status(500).json({ error: payload.error });
  }

  return res.json(payload);
});

vendorRouter.patch('/orders/:orderId/status', requireAuth, requireRole(['vendor', 'admin']), async (req: AuthedRequest, res) => {
  const parsed = updateOrderStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid status', details: parsed.error.flatten() });
  }

  const { orderId } = req.params;
  const vendorId = req.userId!;

  const existingOrderRes = await supabaseAdmin
    .from('orders')
    .select('payment_status')
    .eq('id', orderId)
    .eq('vendor_id', vendorId)
    .single();

  if (existingOrderRes.error || !existingOrderRes.data) {
    return res.status(404).json({ error: existingOrderRes.error?.message || 'Order not found' });
  }

  const nextUpdatePayload: { status: z.infer<typeof updateOrderStatusSchema>['status']; payment_status?: 'unpaid' | 'paid' | 'refunded' } = {
    status: parsed.data.status,
  };

  if (parsed.data.status === 'cancelled' && existingOrderRes.data.payment_status === 'paid') {
    nextUpdatePayload.payment_status = 'refunded';
  }

  const { error } = await supabaseAdmin
    .from('orders')
    .update(nextUpdatePayload)
    .eq('id', orderId)
    .eq('vendor_id', vendorId);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  if (parsed.data.status === 'ready') {
    const { error: eventError } = await supabaseAdmin
      .from('delivery_events')
      .insert({
        order_id: orderId,
        rider_id: null,
        event: 'order_ready',
        metadata: { vendorId },
      });

    if (eventError) {
      console.error('Failed to emit order_ready delivery event:', eventError.message);
    }
  }

  if (parsed.data.status === 'cancelled') {
    const { error: eventError } = await supabaseAdmin
      .from('delivery_events')
      .insert({
        order_id: orderId,
        rider_id: null,
        event: 'order_cancelled',
        metadata: { vendorId, refundApplied: existingOrderRes.data.payment_status === 'paid' },
      });

    if (eventError) {
      console.error('Failed to emit order_cancelled delivery event:', eventError.message);
    }
  }

  return res.json({ ok: true });
});

vendorRouter.patch('/menu/:menuItemId/availability', requireAuth, requireRole(['vendor', 'admin']), async (req: AuthedRequest, res) => {
  const body = z.object({ available: z.boolean() }).safeParse(req.body);
  if (!body.success) {
    return res.status(400).json({ error: 'Invalid payload', details: body.error.flatten() });
  }

  const { menuItemId } = req.params;
  const vendorId = req.userId!;

  const { error } = await supabaseAdmin
    .from('menu_items')
    .update({ available: body.data.available })
    .eq('id', menuItemId)
    .eq('vendor_id', vendorId);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ ok: true });
});

vendorRouter.post('/menu', requireAuth, requireRole(['vendor', 'admin']), async (req: AuthedRequest, res) => {
  const parsed = createMenuItemSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const vendorId = req.userId!;
  const payload = parsed.data;
  const normalizedFoodOptions = (payload.foodOptions ?? []).map((option) => option.trim()).filter(Boolean);
  const persistedDescription = payload.description?.trim() || null;

  let persistedImageUrl: string | null = payload.imageUrl ?? null;
  if (payload.imageUrl && /^data:image\//i.test(payload.imageUrl)) {
    const uploadResult = await uploadDataImageToStorage(vendorId, payload.imageUrl);
    if ('error' in uploadResult) {
      return res.status(400).json({ error: uploadResult.error });
    }
    persistedImageUrl = uploadResult.publicUrl;
  }

  const { data, error } = await supabaseAdmin
    .from('menu_items')
    .insert({
      vendor_id: vendorId,
      name: payload.name,
      description: persistedDescription,
      category: payload.category ?? null,
      image_url: persistedImageUrl,
      food_options: normalizedFoodOptions,
      price: payload.price,
      available: payload.available,
    })
    .select('id,name,category,price,available,image_url,food_options')
    .single();

  if (error || !data) {
    return res.status(500).json({ error: error?.message ?? 'Failed to create menu item' });
  }

  return res.status(201).json({
    item: {
      id: data.id,
      name: data.name,
      category: data.category,
      price: `UGX ${Number(data.price).toLocaleString()}`,
      available: data.available,
      image: data.image_url || '/vendor-1.jpg',
      foodOptions: data.food_options ?? [],
    },
  });
});
