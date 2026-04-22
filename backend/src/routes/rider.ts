import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import { supabaseAdmin } from '../lib/supabase.js';
import { orderPublicId } from '../lib/presenters.js';

export const riderRouter = Router();

const computeTodayOnlineHours = (profileStatus: string, profileUpdatedAt: string | null) => {
  if (profileStatus !== 'online') {
    return 0;
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const now = new Date();

  const updatedAt = profileUpdatedAt ? new Date(profileUpdatedAt) : startOfToday;
  const from = updatedAt > startOfToday ? updatedAt : startOfToday;
  const totalMs = Math.max(0, now.getTime() - from.getTime());

  const hours = totalMs / (1000 * 60 * 60);
  return Number(hours.toFixed(2));
};

riderRouter.get('/notifications', requireAuth, requireRole(['rider', 'admin']), async (req: AuthedRequest, res) => {
  const riderId = req.userId!;

  const [currentRes, availableRes, ratingEventsRes] = await Promise.all([
    supabaseAdmin
      .from('orders')
      .select('id,status,created_at')
      .eq('rider_id', riderId)
      .in('status', ['picked_up', 'in_transit'])
      .order('created_at', { ascending: false })
      .limit(10),
    supabaseAdmin
      .from('orders')
      .select('id,status,created_at')
      .is('rider_id', null)
      .eq('status', 'ready')
      .order('created_at', { ascending: false })
      .limit(20),
    supabaseAdmin
      .from('delivery_events')
      .select('id,order_id,created_at,metadata')
      .eq('rider_id', riderId)
      .eq('event', 'student_rating_submitted')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  if (currentRes.error || availableRes.error || ratingEventsRes.error) {
    return res.status(500).json({ error: currentRes.error?.message || availableRes.error?.message || ratingEventsRes.error?.message || 'Failed to load rider notifications' });
  }

  const currentNotifications = (currentRes.data ?? []).map((order) => ({
    id: `current-${order.id}`,
    type: 'current_delivery',
    orderId: orderPublicId(order.id),
    createdAt: order.created_at,
    message: `You have an active delivery (${order.status.replace('_', ' ')}).`,
  }));

  const readyNotifications = (availableRes.data ?? []).map((order) => ({
    id: `ready-${order.id}`,
    type: 'ready_order',
    orderId: orderPublicId(order.id),
    createdAt: order.created_at,
    message: 'A ready order is available for pickup.',
  }));

  const ratingNotifications = (ratingEventsRes.data ?? []).map((event) => {
    const metadata = (event.metadata ?? {}) as { riderRating?: number; deliveryRating?: number };
    const riderRating = Number(metadata.riderRating ?? 0);
    const deliveryRating = Number(metadata.deliveryRating ?? 0);
    const averageRating = riderRating > 0 && deliveryRating > 0
      ? ((riderRating + deliveryRating) / 2).toFixed(1)
      : null;

    return {
      id: `rating-${event.id}`,
      type: 'rating_received',
      orderId: orderPublicId(event.order_id),
      createdAt: event.created_at,
      message: averageRating
        ? `You received a new delivery rating (${averageRating}/5).`
        : 'You received a new delivery rating.',
    };
  });

  const notifications = [...currentNotifications, ...readyNotifications, ...ratingNotifications]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return res.json({ notifications });
});

const buildRiderDashboardPayload = async (riderId: string) => {
  const [profileRes, assignedRes, poolRes, deliveredRes] = await Promise.all([
    supabaseAdmin.from('rider_profiles').select('status,rating,display_name,vehicle_type,updated_at').eq('id', riderId).single(),
    supabaseAdmin
      .from('orders')
      .select('id,vendor_id,delivery_address,total,status,created_at')
      .eq('rider_id', riderId)
      .in('status', ['picked_up', 'in_transit'])
      .order('created_at', { ascending: false })
      .limit(1),
    supabaseAdmin
      .from('orders')
      .select('id,vendor_id,delivery_address,total,status,created_at')
      .is('rider_id', null)
      .in('status', ['ready'])
      .order('created_at', { ascending: false })
      .limit(10),
    supabaseAdmin
      .from('orders')
      .select('id,total,created_at,updated_at,status')
      .eq('rider_id', riderId)
      .eq('status', 'delivered')
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  if (profileRes.error || assignedRes.error || poolRes.error || deliveredRes.error) {
    return {
      error:
        profileRes.error?.message ||
        assignedRes.error?.message ||
        poolRes.error?.message ||
        deliveredRes.error?.message ||
        'Failed to load rider dashboard',
    };
  }

  const vendorIds = Array.from(
    new Set([...(assignedRes.data ?? []).map((o) => o.vendor_id), ...(poolRes.data ?? []).map((o) => o.vendor_id)])
  );

  const orderIds = Array.from(new Set([...(assignedRes.data ?? []).map((o) => o.id), ...(poolRes.data ?? []).map((o) => o.id)]));

  const vendorsRes = vendorIds.length
    ? await supabaseAdmin.from('vendor_profiles').select('id,business_name,address').in('id', vendorIds)
    : { data: [], error: null };

  const itemCountsRes = orderIds.length
    ? await supabaseAdmin.from('order_items').select('order_id,quantity').in('order_id', orderIds)
    : { data: [], error: null };

  if (vendorsRes.error || itemCountsRes.error) {
    return { error: vendorsRes.error?.message || itemCountsRes.error?.message || 'Failed to load rider orders' };
  }

  const vendorById = new Map((vendorsRes.data ?? []).map((v) => [v.id, v]));
  const itemCountByOrderId = new Map<string, number>();
  for (const row of itemCountsRes.data ?? []) {
    const current = itemCountByOrderId.get(row.order_id) ?? 0;
    itemCountByOrderId.set(row.order_id, current + Number(row.quantity ?? 0));
  }

  const deliveredOrders = deliveredRes.data ?? [];
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfWeekWindow = new Date(startOfToday);
  startOfWeekWindow.setDate(startOfWeekWindow.getDate() - 6);

  const todayEarningsAmount = deliveredOrders
    .filter((order) => new Date(order.updated_at ?? order.created_at) >= startOfToday)
    .reduce((sum, order) => sum + Math.max(80, Math.round(Number(order.total) * 0.15)), 0);

  const weeklyTotals = new Map<string, number>();
  for (let i = 0; i < 7; i += 1) {
    const day = new Date(startOfWeekWindow);
    day.setDate(startOfWeekWindow.getDate() + i);
    const key = day.toISOString().slice(0, 10);
    weeklyTotals.set(key, 0);
  }

  for (const order of deliveredOrders) {
    const deliveredAt = new Date(order.updated_at ?? order.created_at);
    if (deliveredAt < startOfWeekWindow) continue;
    const key = deliveredAt.toISOString().slice(0, 10);
    if (!weeklyTotals.has(key)) continue;
    const current = weeklyTotals.get(key) ?? 0;
    weeklyTotals.set(key, current + Math.max(80, Math.round(Number(order.total) * 0.15)));
  }

  const weeklyEarnings = Array.from(weeklyTotals.entries()).map(([dateKey, amount]) => {
    const date = new Date(`${dateKey}T00:00:00.000Z`);
    return {
      day: date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      amount,
    };
  });

  const weeklyMax = Math.max(1, ...weeklyEarnings.map((entry) => entry.amount));
  const weeklyEarningsWithPercent = weeklyEarnings.map((entry) => ({
    ...entry,
    percent: Math.max(12, Math.round((entry.amount / weeklyMax) * 100)),
  }));

  const weeklyTotal = weeklyEarnings.reduce((sum, entry) => sum + entry.amount, 0);
  const onlineHours = computeTodayOnlineHours(profileRes.data?.status ?? 'offline', profileRes.data?.updated_at ?? null);

  const currentOrderRaw = assignedRes.data?.[0];
  const currentOrder = currentOrderRaw
    ? {
        id: orderPublicId(currentOrderRaw.id),
        rawId: currentOrderRaw.id,
        restaurant: vendorById.get(currentOrderRaw.vendor_id)?.business_name ?? 'Vendor',
        pickup: vendorById.get(currentOrderRaw.vendor_id)?.address ?? 'Pickup point',
        dropoff: currentOrderRaw.delivery_address ?? 'Delivery point',
        earnings: `UGX ${Math.max(80, Math.round(Number(currentOrderRaw.total) * 0.15))}`,
        items: itemCountByOrderId.get(currentOrderRaw.id) ?? 0,
      }
    : null;

  const availableOrders = (poolRes.data ?? []).map((order) => ({
    id: orderPublicId(order.id),
    rawId: order.id,
    restaurant: vendorById.get(order.vendor_id)?.business_name ?? 'Vendor',
    pickup: vendorById.get(order.vendor_id)?.address ?? 'Pickup point',
    dropoff: order.delivery_address ?? 'Delivery point',
    distance: null,
    earnings: `UGX ${Math.max(80, Math.round(Number(order.total) * 0.15))}`,
    items: itemCountByOrderId.get(order.id) ?? 0,
  }));

  return {
    rider: {
      name: profileRes.data?.display_name ?? 'Rider',
      vehicleType: profileRes.data?.vehicle_type ?? null,
    },
    stats: {
      rating: Number(profileRes.data?.rating ?? 5),
      online: profileRes.data?.status === 'online',
      todayEarnings: todayEarningsAmount,
      completedTrips: deliveredOrders.length,
      weeklyTotal,
      onlineHours,
      currentBalance: weeklyTotal,
    },
    weeklyEarnings: weeklyEarningsWithPercent,
    currentOrder,
    availableOrders,
  };
};

riderRouter.get('/dashboard', requireAuth, requireRole(['rider', 'admin']), async (req: AuthedRequest, res) => {
  const riderId = req.userId!;

  const payload = await buildRiderDashboardPayload(riderId);
  if ('error' in payload) {
    return res.status(500).json({ error: payload.error });
  }

  return res.json(payload);
});

riderRouter.get('/public/dashboard', async (req, res) => {
  const queryRiderId = typeof req.query.riderId === 'string' ? req.query.riderId : null;

  let riderId = queryRiderId;
  if (!riderId) {
    const firstRiderRes = await supabaseAdmin.from('rider_profiles').select('id').limit(1).single();
    if (firstRiderRes.error || !firstRiderRes.data) {
      return res.status(404).json({ error: 'No rider profile found for public dashboard' });
    }
    riderId = firstRiderRes.data.id;
  }

  const payload = await buildRiderDashboardPayload(riderId as string);
  if ('error' in payload) {
    return res.status(500).json({ error: payload.error });
  }

  return res.json(payload);
});

riderRouter.post('/orders/:orderId/accept', requireAuth, requireRole(['rider', 'admin']), async (req: AuthedRequest, res) => {
  const riderId = req.userId!;
  const { orderId } = req.params;

  const { error } = await supabaseAdmin
    .from('orders')
    .update({ rider_id: riderId, status: 'picked_up' })
    .eq('id', orderId)
    .eq('status', 'ready')
    .is('rider_id', null);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  const { error: eventError } = await supabaseAdmin
    .from('delivery_events')
    .insert({
      order_id: orderId,
      rider_id: riderId,
      event: 'rider_picked_up',
      metadata: {},
    });

  if (eventError) {
    console.error('Failed to emit rider_picked_up event:', eventError.message);
  }

  return res.json({ ok: true });
});

riderRouter.post('/orders/:orderId/complete', requireAuth, requireRole(['rider', 'admin']), async (req: AuthedRequest, res) => {
  const riderId = req.userId!;
  const { orderId } = req.params;

  const { error } = await supabaseAdmin
    .from('orders')
    .update({ status: 'delivered' })
    .eq('id', orderId)
    .eq('rider_id', riderId);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  const { error: eventError } = await supabaseAdmin
    .from('delivery_events')
    .insert({
      order_id: orderId,
      rider_id: riderId,
      event: 'delivery_completed',
      metadata: {},
    });

  if (eventError) {
    console.error('Failed to emit delivery_completed event:', eventError.message);
  }

  return res.json({ ok: true });
});

riderRouter.patch('/status', requireAuth, requireRole(['rider', 'admin']), async (req: AuthedRequest, res) => {
  const body = req.body as { online?: boolean };
  if (typeof body.online !== 'boolean') {
    return res.status(400).json({ error: 'online must be a boolean' });
  }

  const { error } = await supabaseAdmin
    .from('rider_profiles')
    .update({ status: body.online ? 'online' : 'offline' })
    .eq('id', req.userId!);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ ok: true });
});

riderRouter.post('/public/orders/:orderId/accept', async (req, res) => {
  const { orderId } = req.params;

  const firstRiderRes = await supabaseAdmin.from('rider_profiles').select('id').limit(1).single();
  if (firstRiderRes.error || !firstRiderRes.data) {
    return res.status(404).json({ error: 'No rider profile available' });
  }

  const { error } = await supabaseAdmin
    .from('orders')
    .update({ rider_id: firstRiderRes.data.id, status: 'picked_up' })
    .eq('id', orderId)
    .eq('status', 'ready')
    .is('rider_id', null);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ ok: true });
});

riderRouter.post('/public/orders/:orderId/complete', async (req, res) => {
  const { orderId } = req.params;
  const { error } = await supabaseAdmin.from('orders').update({ status: 'delivered' }).eq('id', orderId);
  if (error) {
    return res.status(500).json({ error: error.message });
  }
  return res.json({ ok: true });
});

riderRouter.patch('/public/status', async (req, res) => {
  const body = req.body as { online?: boolean };
  if (typeof body.online !== 'boolean') {
    return res.status(400).json({ error: 'online must be a boolean' });
  }

  const firstRiderRes = await supabaseAdmin.from('rider_profiles').select('id').limit(1).single();
  if (firstRiderRes.error || !firstRiderRes.data) {
    return res.status(404).json({ error: 'No rider profile available' });
  }

  const { error } = await supabaseAdmin
    .from('rider_profiles')
    .update({ status: body.online ? 'online' : 'offline' })
    .eq('id', firstRiderRes.data.id);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  return res.json({ ok: true });
});
