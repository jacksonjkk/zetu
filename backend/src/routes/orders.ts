import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { supabaseAdmin } from '../lib/supabase.js';

const orderItemSchema = z.object({
  menuItemId: z.string().uuid(),
  quantity: z.number().int().positive(),
  selectedOptions: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
});

const createOrderSchema = z.object({
  vendorId: z.string().uuid(),
  deliveryAddress: z.string().min(3),
  note: z.string().optional(),
  items: z.array(orderItemSchema).min(1),
});

const confirmPaymentSchema = z.object({
  paymentMethod: z.enum(['mobile_money', 'card', 'cash_on_delivery']),
});

const rateDeliverySchema = z.object({
  riderRating: z.number().min(1).max(5),
  deliveryRating: z.number().min(1).max(5),
  comment: z.string().trim().max(300).optional(),
});

export const ordersRouter = Router();

ordersRouter.get('/payments', requireAuth, async (req: AuthedRequest, res) => {
  const { data: orders, error: ordersError } = await supabaseAdmin
    .from('orders')
    .select('id,vendor_id,total,payment_status,status,created_at')
    .eq('student_id', req.userId!)
    .order('created_at', { ascending: false })
    .limit(50);

  if (ordersError) {
    return res.status(500).json({ error: ordersError.message });
  }

  const vendorIds = [...new Set((orders ?? []).map((order) => order.vendor_id).filter(Boolean))];
  let vendorNameById = new Map<string, string>();

  if (vendorIds.length > 0) {
    const { data: vendors, error: vendorsError } = await supabaseAdmin
      .from('vendor_profiles')
      .select('id,business_name')
      .in('id', vendorIds);

    if (vendorsError) {
      return res.status(500).json({ error: vendorsError.message });
    }

    vendorNameById = new Map((vendors ?? []).map((vendor) => [vendor.id, vendor.business_name]));
  }

  const orderRows = orders ?? [];

  const normalizedPaymentStatus = (row: { payment_status: 'unpaid' | 'paid' | 'refunded'; status: string }) => {
    // Backfill behavior for legacy records: cancelled orders that stayed as paid
    // should be treated as refunded in the student payment dashboard.
    if (row.status === 'cancelled' && row.payment_status === 'paid') {
      return 'refunded' as const;
    }
    return row.payment_status;
  };

  const totalPaid = orderRows
    .filter((row) => normalizedPaymentStatus(row) === 'paid')
    .reduce((sum, row) => sum + Number(row.total), 0);
  const pendingAmount = orderRows
    .filter((row) => normalizedPaymentStatus(row) === 'unpaid' && row.status !== 'cancelled')
    .reduce((sum, row) => sum + Number(row.total), 0);
  const refundedAmount = orderRows
    .filter((row) => normalizedPaymentStatus(row) === 'refunded')
    .reduce((sum, row) => sum + Number(row.total), 0);

  const transactions = orderRows.map((row) => ({
    id: row.id,
    vendorName: vendorNameById.get(row.vendor_id) ?? 'Vendor',
    amount: Number(row.total),
    paymentStatus: normalizedPaymentStatus(row),
    orderStatus: row.status,
    createdAt: row.created_at,
  }));

  return res.json({
    summary: {
      totalPaid,
      pendingAmount,
      refundedAmount,
      unpaidOrders: orderRows.filter((row) => normalizedPaymentStatus(row) === 'unpaid' && row.status !== 'cancelled').length,
    },
    transactions,
  });
});

ordersRouter.get('/mine', requireAuth, async (req: AuthedRequest, res) => {
  const { data: orders, error: ordersError } = await supabaseAdmin
    .from('orders')
    .select('id,vendor_id,status,total,created_at')
    .eq('student_id', req.userId!)
    .order('created_at', { ascending: false })
    .limit(50);

  if (ordersError) {
    return res.status(500).json({ error: ordersError.message });
  }

  const vendorIds = [...new Set((orders ?? []).map((order) => order.vendor_id).filter(Boolean))];
  let vendorNameById = new Map<string, string>();

  if (vendorIds.length > 0) {
    const { data: vendors, error: vendorsError } = await supabaseAdmin
      .from('vendor_profiles')
      .select('id,business_name')
      .in('id', vendorIds);

    if (vendorsError) {
      return res.status(500).json({ error: vendorsError.message });
    }

    vendorNameById = new Map((vendors ?? []).map((vendor) => [vendor.id, vendor.business_name]));
  }

  const recentOrders = (orders ?? []).map((order) => ({
    id: order.id,
    vendorId: order.vendor_id,
    vendorName: vendorNameById.get(order.vendor_id) ?? 'Vendor',
    status: order.status,
    total: Number(order.total),
    createdAt: order.created_at,
  }));

  return res.json({ recentOrders });
});

ordersRouter.get('/notifications', requireAuth, async (req: AuthedRequest, res) => {
  const { data: orders, error: ordersError } = await supabaseAdmin
    .from('orders')
    .select('id,rider_id,status,payment_status,created_at,updated_at')
    .eq('student_id', req.userId!)
    .order('created_at', { ascending: false })
    .limit(50);

  if (ordersError) {
    return res.status(500).json({ error: ordersError.message });
  }

  const orderRows = orders ?? [];
  const orderIds = orderRows.map((order) => order.id);
  if (orderIds.length === 0) {
    return res.json({ notifications: [] });
  }

  const [eventsRes, riderRes] = await Promise.all([
    supabaseAdmin
      .from('delivery_events')
      .select('id,order_id,event,created_at,metadata')
      .in('order_id', orderIds)
      .in('event', ['order_received', 'order_ready', 'order_cancelled', 'rider_picked_up', 'delivery_completed', 'student_rating_submitted'])
      .order('created_at', { ascending: false })
      .limit(200),
    supabaseAdmin
      .from('rider_profiles')
      .select('id,display_name')
      .in('id', [...new Set(orderRows.map((o) => o.rider_id).filter(Boolean))]),
  ]);

  if (eventsRes.error || riderRes.error) {
    return res.status(500).json({ error: eventsRes.error?.message || riderRes.error?.message || 'Failed to load notifications' });
  }

  const riderNameById = new Map((riderRes.data ?? []).map((rider) => [rider.id, rider.display_name]));
  const orderById = new Map(orderRows.map((order) => [order.id, order]));

  const hasRatingByOrderId = new Map<string, boolean>();
  const hasCancelEventByOrderId = new Map<string, boolean>();
  for (const event of eventsRes.data ?? []) {
    if (event.event === 'student_rating_submitted') {
      hasRatingByOrderId.set(event.order_id, true);
    }
    if (event.event === 'order_cancelled') {
      hasCancelEventByOrderId.set(event.order_id, true);
    }
  }

  const notifications = (eventsRes.data ?? [])
    .filter((event) => {
      if (event.event === 'student_rating_submitted') {
        return false;
      }

      const order = orderById.get(event.order_id);
      if (!order) {
        return false;
      }

      if (order.status === 'cancelled' && event.event !== 'order_cancelled') {
        return false;
      }

      return true;
    })
    .map((event) => {
      const order = orderById.get(event.order_id);
      const riderName = order?.rider_id ? riderNameById.get(order.rider_id) ?? 'Rider' : 'Rider';
      const cancellationMessage =
        order?.payment_status === 'refunded'
          ? 'Your order was cancelled by the vendor. Your payment has been marked as refunded and will be returned to your original payment method.'
          : 'Your order was cancelled by the vendor. No payment was charged for this order.';

      const message =
        event.event === 'order_received'
          ? 'Your order was received by the vendor.'
          : event.event === 'order_ready'
            ? 'Your order is ready and waiting for rider pickup.'
            : event.event === 'order_cancelled'
              ? cancellationMessage
            : event.event === 'rider_picked_up'
          ? `${riderName} accepted your order and picked up your package.`
          : `${riderName} has completed your delivery.`;

      return {
        id: event.id,
        orderId: event.order_id,
        type: event.event,
        message,
        createdAt: event.created_at,
        canRate: event.event === 'delivery_completed' && !hasRatingByOrderId.get(event.order_id),
      };
    });

  const synthesizedCancellationNotifications = orderRows
    .filter((order) => order.status === 'cancelled' && !hasCancelEventByOrderId.get(order.id))
    .map((order) => ({
      id: `synth-cancelled-${order.id}`,
      orderId: order.id,
      type: 'order_cancelled',
      message:
        order.payment_status === 'refunded'
          ? 'Your order was cancelled by the vendor. Your payment has been marked as refunded and will be returned to your original payment method.'
          : 'Your order was cancelled by the vendor. No payment was charged for this order.',
      createdAt: order.updated_at ?? order.created_at,
      canRate: false,
    }));

  const mergedNotifications = [...notifications, ...synthesizedCancellationNotifications]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return res.json({ notifications: mergedNotifications });
});

ordersRouter.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
  }

  const payload = parsed.data;

  const menuItemIds = payload.items.map((item) => item.menuItemId);

  const { data: menuItems, error: menuError } = await supabaseAdmin
    .from('menu_items')
    .select('id,vendor_id,price,available')
    .in('id', menuItemIds);

  if (menuError) {
    return res.status(500).json({ error: menuError.message });
  }

  if (!menuItems || menuItems.length !== menuItemIds.length) {
    return res.status(400).json({ error: 'Some menu items do not exist' });
  }

  const byId = new Map(menuItems.map((item) => [item.id, item]));

  for (const item of payload.items) {
    const menuItem = byId.get(item.menuItemId);
    if (!menuItem) {
      return res.status(400).json({ error: 'Invalid menu item reference' });
    }
    if (menuItem.vendor_id !== payload.vendorId) {
      return res.status(400).json({ error: 'All items must belong to the selected vendor' });
    }
    if (!menuItem.available) {
      return res.status(400).json({ error: 'One or more selected items are unavailable' });
    }
  }

  const subtotal = payload.items.reduce((sum, item) => {
    const menuItem = byId.get(item.menuItemId)!;
    return sum + Number(menuItem.price) * item.quantity;
  }, 0);

  const deliveryFee = 0;
  const total = subtotal + deliveryFee;

  const { data: createdOrder, error: orderError } = await supabaseAdmin
    .from('orders')
    .insert({
      student_id: req.userId,
      vendor_id: payload.vendorId,
      delivery_address: payload.deliveryAddress,
      note: payload.note ?? null,
      subtotal,
      delivery_fee: deliveryFee,
      total,
      status: 'pending',
      payment_status: 'unpaid',
    })
    .select('id,student_id,vendor_id,status,total,created_at')
    .single();

  if (orderError || !createdOrder) {
    return res.status(500).json({ error: orderError?.message ?? 'Failed to create order' });
  }

  const orderItems = payload.items.map((item) => ({
    order_id: createdOrder.id,
    menu_item_id: item.menuItemId,
    quantity: item.quantity,
    unit_price: Number(byId.get(item.menuItemId)!.price),
    selected_food_options: item.selectedOptions,
  }));

  const { error: itemError } = await supabaseAdmin.from('order_items').insert(orderItems);

  if (itemError) {
    await supabaseAdmin.from('orders').delete().eq('id', createdOrder.id);
    return res.status(500).json({ error: itemError.message });
  }

  const { error: eventError } = await supabaseAdmin
    .from('delivery_events')
    .insert({
      order_id: createdOrder.id,
      rider_id: null,
      event: 'order_received',
      metadata: { studentId: req.userId },
    });

  if (eventError) {
    console.error('Failed to emit order_received event:', eventError.message);
  }

  return res.status(201).json({ order: createdOrder });
});

ordersRouter.post('/:orderId/pay', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = confirmPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payment payload', details: parsed.error.flatten() });
  }

  const { orderId } = req.params;

  const { data: orderRow, error: orderError } = await supabaseAdmin
    .from('orders')
    .select('id,student_id,payment_status')
    .eq('id', orderId)
    .single();

  if (orderError || !orderRow) {
    return res.status(404).json({ error: 'Order not found' });
  }

  if (orderRow.student_id !== req.userId) {
    return res.status(403).json({ error: 'Not allowed to pay for this order' });
  }

  if (orderRow.payment_status === 'paid') {
    return res.json({ ok: true, paymentStatus: 'paid' });
  }

  const { error: updateError } = await supabaseAdmin
    .from('orders')
    .update({ payment_status: 'paid' })
    .eq('id', orderId)
    .eq('student_id', req.userId!);

  if (updateError) {
    return res.status(500).json({ error: updateError.message });
  }

  return res.json({ ok: true, paymentStatus: 'paid', method: parsed.data.paymentMethod });
});

ordersRouter.post('/:orderId/rate', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = rateDeliverySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid rating payload', details: parsed.error.flatten() });
  }

  const { orderId } = req.params;

  const { data: orderRow, error: orderError } = await supabaseAdmin
    .from('orders')
    .select('id,student_id,rider_id,status')
    .eq('id', orderId)
    .single();

  if (orderError || !orderRow) {
    return res.status(404).json({ error: 'Order not found' });
  }

  if (orderRow.student_id !== req.userId) {
    return res.status(403).json({ error: 'Not allowed to rate this delivery' });
  }

  if (orderRow.status !== 'delivered') {
    return res.status(400).json({ error: 'Order must be delivered before rating' });
  }

  if (!orderRow.rider_id) {
    return res.status(400).json({ error: 'No rider assigned for this order' });
  }

  const existingRatingEvent = await supabaseAdmin
    .from('delivery_events')
    .select('id')
    .eq('order_id', orderId)
    .eq('event', 'student_rating_submitted')
    .maybeSingle();

  if (existingRatingEvent.error) {
    return res.status(500).json({ error: existingRatingEvent.error.message });
  }

  if (existingRatingEvent.data) {
    return res.status(400).json({ error: 'Rating already submitted for this order' });
  }

  const { data: riderProfile, error: riderError } = await supabaseAdmin
    .from('rider_profiles')
    .select('rating')
    .eq('id', orderRow.rider_id)
    .single();

  if (riderError || !riderProfile) {
    return res.status(500).json({ error: riderError?.message ?? 'Failed to load rider profile' });
  }

  const combinedRating = (parsed.data.riderRating + parsed.data.deliveryRating) / 2;
  const updatedRating = Number((((Number(riderProfile.rating) * 4) + combinedRating) / 5).toFixed(2));

  const [updateRiderRes, eventRes] = await Promise.all([
    supabaseAdmin.from('rider_profiles').update({ rating: updatedRating }).eq('id', orderRow.rider_id),
    supabaseAdmin.from('delivery_events').insert({
      order_id: orderId,
      rider_id: orderRow.rider_id,
      event: 'student_rating_submitted',
      metadata: {
        riderRating: parsed.data.riderRating,
        deliveryRating: parsed.data.deliveryRating,
        comment: parsed.data.comment?.trim() || null,
      },
    }),
  ]);

  if (updateRiderRes.error || eventRes.error) {
    return res.status(500).json({ error: updateRiderRes.error?.message || eventRes.error?.message || 'Failed to submit rating' });
  }

  return res.json({ ok: true });
});
