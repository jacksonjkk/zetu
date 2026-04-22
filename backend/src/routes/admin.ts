import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';
import { supabaseAdmin } from '../lib/supabase.js';
import { orderPublicId, statusToUi, timeAgo } from '../lib/presenters.js';

export const adminRouter = Router();

type AdminDashboardPayload = {
  stats: {
    totalRevenue: number;
    activeOrders: number;
    registeredUsers: number;
    activeRiders: number;
  };
  recentOrders: Array<{
    id: string;
    customer: string;
    vendor: string;
    amount: string;
    status: string;
    time: string;
  }>;
  vendors: Array<{
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    status: string;
    orders: number;
    revenue: number;
  }>;
  riders: Array<{
    id: string;
    name: string;
    phone: string | null;
    status: string;
    rating: number;
    deliveries: number;
    earnings: number;
  }>;
};

const buildAdminDashboardPayload = async (): Promise<AdminDashboardPayload | { error: string }> => {
  const [ordersRes, vendorsRes, ridersRes, usersCountRes] = await Promise.all([
    supabaseAdmin
      .from('orders')
      .select('id,total,status,payment_status,created_at,student_id,vendor_id,rider_id')
      .order('created_at', { ascending: false })
      .limit(300),
    supabaseAdmin.from('vendor_profiles').select('id,business_name,email,phone,status'),
    supabaseAdmin.from('rider_profiles').select('id,display_name,status,rating').order('created_at', { ascending: false }),
    supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }),
  ]);

  if (ordersRes.error || vendorsRes.error || ridersRes.error || usersCountRes.error) {
    return {
      error:
        ordersRes.error?.message ||
        vendorsRes.error?.message ||
        ridersRes.error?.message ||
        usersCountRes.error?.message ||
        'Failed to load admin dashboard',
    };
  }

  const allOrders = ordersRes.data ?? [];
  const recentOrderRows = allOrders.slice(0, 8);

  const vendorById = new Map((vendorsRes.data ?? []).map((v) => [v.id, v]));
  const studentIds = [...new Set(recentOrderRows.map((order) => order.student_id).filter(Boolean))];
  const riderIds = [...new Set(allOrders.map((order) => order.rider_id).filter(Boolean))];

  const [studentsRes, riderPhonesRes] = await Promise.all([
    studentIds.length
      ? supabaseAdmin.from('profiles').select('id,full_name').in('id', studentIds)
      : Promise.resolve({ data: [], error: null }),
    riderIds.length
      ? supabaseAdmin.from('profiles').select('id,phone').in('id', riderIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (studentsRes.error || riderPhonesRes.error) {
    return { error: studentsRes.error?.message || riderPhonesRes.error?.message || 'Failed to load related profiles' };
  }

  const studentNameById = new Map((studentsRes.data ?? []).map((p) => [p.id, p.full_name ?? 'Student']));
  const riderPhoneById = new Map((riderPhonesRes.data ?? []).map((p) => [p.id, p.phone ?? null]));

  const recentOrders = recentOrderRows.map((order) => ({
    id: orderPublicId(order.id),
    customer: studentNameById.get(order.student_id) ?? 'Student',
    vendor: vendorById.get(order.vendor_id)?.business_name ?? 'Unknown vendor',
    amount: `UGX ${Number(order.total).toLocaleString()}`,
    status: statusToUi(order.status),
    time: timeAgo(order.created_at),
  }));

  const vendorStatsById = new Map<string, { orders: number; revenue: number }>();
  for (const order of allOrders) {
    const current = vendorStatsById.get(order.vendor_id) ?? { orders: 0, revenue: 0 };
    current.orders += 1;
    if (order.status !== 'cancelled' && order.payment_status !== 'refunded') {
      current.revenue += Number(order.total);
    }
    vendorStatsById.set(order.vendor_id, current);
  }

  const vendors = (vendorsRes.data ?? []).map((v) => ({
    id: v.id,
    name: v.business_name,
    email: v.email,
    phone: v.phone,
    status: v.status,
    orders: vendorStatsById.get(v.id)?.orders ?? 0,
    revenue: vendorStatsById.get(v.id)?.revenue ?? 0,
  }));

  const riderStatsById = new Map<string, { deliveries: number; earnings: number }>();
  for (const order of allOrders) {
    if (!order.rider_id || order.status !== 'delivered') continue;
    const current = riderStatsById.get(order.rider_id) ?? { deliveries: 0, earnings: 0 };
    current.deliveries += 1;
    current.earnings += Math.max(80, Math.round(Number(order.total) * 0.15));
    riderStatsById.set(order.rider_id, current);
  }

  const riders = (ridersRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.display_name,
    phone: riderPhoneById.get(r.id) ?? null,
    status: r.status,
    rating: Number(r.rating),
    deliveries: riderStatsById.get(r.id)?.deliveries ?? 0,
    earnings: riderStatsById.get(r.id)?.earnings ?? 0,
  }));

  const totalRevenue = allOrders
    .filter((row) => row.status !== 'cancelled' && row.payment_status !== 'refunded')
    .reduce((sum, row) => sum + Number(row.total), 0);

  return {
    stats: {
      totalRevenue,
      activeOrders: allOrders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length,
      registeredUsers: usersCountRes.count ?? 0,
      activeRiders: riders.filter((r) => r.status === 'online').length,
    },
    recentOrders,
    vendors,
    riders,
  };
};

adminRouter.get('/dashboard', requireAuth, requireRole(['admin']), async (_req, res) => {
  const payload = await buildAdminDashboardPayload();
  if ('error' in payload) {
    return res.status(500).json({ error: payload.error });
  }
  return res.json(payload);
});

adminRouter.get('/public/dashboard', async (_req, res) => {
  const payload = await buildAdminDashboardPayload();
  if ('error' in payload) {
    return res.status(500).json({ error: payload.error });
  }
  return res.json(payload);
});
