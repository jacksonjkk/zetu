import { useEffect, useState } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  ShoppingBag, 
  MapPin, 
  BarChart3, 
  Settings, 
  Bell,
  Search,
  Filter,
  MoreHorizontal,
  ChevronLeft,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Star
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiGet } from '@/lib/api';

interface AdminDashboardProps {
  onBack: () => void;
}

const getInitials = (name: string, fallback = 'AD') => {
  const trimmed = name.trim();
  if (!trimmed) return fallback;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  return trimmed.slice(0, 2).toUpperCase();
};

const AdminDashboard = ({ onBack }: AdminDashboardProps) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [notifications] = useState(5);
  const [adminName, setAdminName] = useState('Admin');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [stats, setStats] = useState<Array<{
    label: string;
    value: string;
    change: string;
    trend: 'up' | 'down';
    icon: typeof DollarSign;
  }>>([]);

  const [recentOrders, setRecentOrders] = useState<Array<{
    id: string;
    customer: string;
    vendor: string;
    amount: string;
    status: string;
    time: string;
  }>>([]);

  const [vendors, setVendors] = useState<Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    orders: number;
    revenue: string;
    status: string;
  }>>([]);

  const [riders, setRiders] = useState<Array<{
    id: string;
    name: string;
    phone: string;
    deliveries: number;
    rating: number;
    earnings: string;
    status: string;
  }>>([]);
  const adminInitials = getInitials(adminName);

  useEffect(() => {
    apiGet<{ user: { fullName?: string | null } }>('/api/auth/session')
      .then((res) => {
        const name = res.user.fullName?.trim();
        if (name) setAdminName(name);
      })
      .catch(() => {
        // Keep default admin name when session profile data is unavailable.
      });
  }, []);

  useEffect(() => {
    const run = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const payload = await apiGet<{
          stats: {
            totalRevenue: number;
            activeOrders: number;
            registeredUsers: number;
            activeRiders: number;
          };
          recentOrders: Array<{ id: string; customer: string; vendor: string; amount: string; status: string; time: string }>;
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
        }>('/api/admin/dashboard');

        setStats([
          { label: 'Total Revenue', value: `UGX ${Math.round(payload.stats.totalRevenue).toLocaleString()}`, change: 'Live', trend: 'up', icon: DollarSign },
          { label: 'Active Orders', value: String(payload.stats.activeOrders), change: 'Live', trend: 'up', icon: ShoppingBag },
          { label: 'Registered Users', value: payload.stats.registeredUsers.toLocaleString(), change: 'Live', trend: 'up', icon: Users },
          { label: 'Active Riders', value: String(payload.stats.activeRiders), change: 'Live', trend: 'up', icon: MapPin },
        ]);

        setRecentOrders(payload.recentOrders);
        setVendors(payload.vendors.map((v) => ({
          id: v.id,
          name: v.name,
          email: v.email ?? '-',
          phone: v.phone ?? '-',
          orders: v.orders,
          revenue: `UGX ${Math.round(v.revenue).toLocaleString()}`,
          status: v.status,
        })));
        setRiders(payload.riders.map((r) => ({
          id: r.id,
          name: r.name,
          phone: r.phone ?? '-',
          deliveries: r.deliveries,
          rating: r.rating,
          earnings: `UGX ${Math.round(r.earnings).toLocaleString()}`,
          status: r.status,
        })));
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : 'Failed to load admin dashboard. Please sign in as admin.');
      } finally {
        setIsLoading(false);
      }
    };

    run();
  }, []);

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      delivered: 'bg-green-100 text-green-700',
      'in-transit': 'bg-blue-100 text-blue-700',
      preparing: 'bg-yellow-100 text-yellow-700',
      pending: 'bg-orange-100 text-orange-700',
      active: 'bg-green-100 text-green-700',
      online: 'bg-green-100 text-green-700',
      offline: 'bg-gray-100 text-gray-700',
    };
    return styles[status] || 'bg-gray-100 text-gray-700';
  };

  const sidebarItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'vendors', label: 'Vendors', icon: Users },
    { id: 'riders', label: 'Riders', icon: MapPin },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="fixed left-0 top-16 lg:top-20 bottom-0 w-64 bg-zetu-black text-white hidden lg:block">
        <div className="p-6">
          <div className="flex items-center space-x-3 mb-10">
            <span className="font-display text-2xl font-bold text-zetu-orange">ZETU</span>
            <span className="text-xs bg-zetu-orange/20 text-zetu-orange px-2 py-1 rounded">Admin</span>
          </div>

          <nav className="space-y-2">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all ${
                    activeTab === item.id
                      ? 'bg-zetu-orange text-white'
                      : 'text-gray-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:ml-64">
        {/* Header */}
        <header className="sticky top-16 lg:top-20 z-30 bg-white border-b px-4 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={onBack} aria-label="Logout">
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <h1 className="font-display text-xl lg:text-2xl font-bold capitalize">
                {activeTab}
              </h1>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="relative hidden sm:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search..."
                  className="pl-10 w-64"
                />
              </div>
              <button aria-label="View notifications" className="relative p-2 hover:bg-gray-100 rounded-full">
                <Bell className="w-6 h-6 text-gray-600" />
                {notifications > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {notifications}
                  </span>
                )}
              </button>
              <div className="w-10 h-10 bg-zetu-orange rounded-full flex items-center justify-center">
                <span className="text-white font-medium">{adminInitials}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="p-4 lg:p-8">
          {isLoading && <p className="mb-4 text-sm text-gray-500">Loading dashboard...</p>}
          {loadError && <p className="mb-4 text-sm font-medium text-red-600">{loadError}</p>}

          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Stats Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((stat, index) => {
                  const Icon = stat.icon;
                  const TrendIcon = stat.trend === 'up' ? TrendingUp : TrendingDown;
                  return (
                    <Card key={index}>
                      <CardContent className="p-4 lg:p-6">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm text-gray-500">{stat.label}</p>
                            <p className="text-xl lg:text-2xl font-bold mt-1">{stat.value}</p>
                            <div className={`flex items-center mt-2 text-sm ${
                              stat.trend === 'up' ? 'text-green-600' : 'text-red-600'
                            }`}>
                              <TrendIcon className="w-4 h-4 mr-1" />
                              {stat.change}
                            </div>
                          </div>
                          <div className="w-10 h-10 bg-zetu-orange/10 rounded-lg flex items-center justify-center">
                            <Icon className="w-5 h-5 text-zetu-orange" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* Recent Orders */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Recent Orders</CardTitle>
                  <Button variant="outline" size="sm">View All</Button>
                </CardHeader>
                <CardContent>
                  <div className="md:hidden space-y-3">
                    {recentOrders.length === 0 && (
                      <p className="text-sm text-gray-500">No recent orders available.</p>
                    )}
                    {recentOrders.map((order) => (
                      <div key={order.id} className="rounded-xl border p-3 bg-white">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-sm">{order.id}</p>
                          <Badge className={getStatusBadge(order.status)}>{order.status}</Badge>
                        </div>
                        <p className="text-sm text-gray-700 mt-2">{order.customer}</p>
                        <p className="text-xs text-gray-500">{order.vendor}</p>
                        <div className="mt-2 flex items-center justify-between text-sm">
                          <span className="font-medium">{order.amount}</span>
                          <span className="text-gray-500">{order.time}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order ID</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead>Vendor</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Time</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {recentOrders.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center text-sm text-gray-500 py-6">
                              No recent orders available.
                            </TableCell>
                          </TableRow>
                        )}
                        {recentOrders.map((order) => (
                          <TableRow key={order.id}>
                            <TableCell className="font-medium">{order.id}</TableCell>
                            <TableCell>{order.customer}</TableCell>
                            <TableCell>{order.vendor}</TableCell>
                            <TableCell>{order.amount}</TableCell>
                            <TableCell>
                              <Badge className={getStatusBadge(order.status)}>
                                {order.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-gray-500">{order.time}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'vendors' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>All Vendors</CardTitle>
                <div className="flex space-x-2">
                  <Button variant="outline" size="sm">
                    <Filter className="w-4 h-4 mr-2" />
                    Filter
                  </Button>
                  <Button size="sm" className="bg-zetu-orange">Add Vendor</Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="md:hidden space-y-3">
                  {vendors.length === 0 && (
                    <p className="text-sm text-gray-500">No vendors found.</p>
                  )}
                  {vendors.map((vendor) => (
                    <div key={vendor.id} className="rounded-xl border p-3 bg-white">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-sm">{vendor.name}</p>
                          <p className="text-xs text-gray-500 mt-1">{vendor.email}</p>
                          <p className="text-xs text-gray-500">{vendor.phone}</p>
                        </div>
                        <Badge className={getStatusBadge(vendor.status)}>{vendor.status}</Badge>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-sm">
                        <span>Orders: <strong>{vendor.orders}</strong></span>
                        <span>{vendor.revenue}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Orders</TableHead>
                        <TableHead>Revenue</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {vendors.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-sm text-gray-500 py-6">
                            No vendors found.
                          </TableCell>
                        </TableRow>
                      )}
                      {vendors.map((vendor) => (
                        <TableRow key={vendor.id}>
                          <TableCell className="font-medium">{vendor.name}</TableCell>
                          <TableCell>
                            <div className="text-sm">{vendor.email}</div>
                            <div className="text-xs text-gray-500">{vendor.phone}</div>
                          </TableCell>
                          <TableCell>{vendor.orders}</TableCell>
                          <TableCell>{vendor.revenue}</TableCell>
                          <TableCell>
                            <Badge className={getStatusBadge(vendor.status)}>
                              {vendor.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="sm" aria-label={`Open actions for ${vendor.name}`}>
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === 'riders' && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>All Riders</CardTitle>
                <div className="flex space-x-2">
                  <Button variant="outline" size="sm">
                    <Filter className="w-4 h-4 mr-2" />
                    Filter
                  </Button>
                  <Button size="sm" className="bg-zetu-orange">Add Rider</Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="md:hidden space-y-3">
                  {riders.length === 0 && (
                    <p className="text-sm text-gray-500">No riders found.</p>
                  )}
                  {riders.map((rider) => (
                    <div key={rider.id} className="rounded-xl border p-3 bg-white">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-sm">{rider.name}</p>
                          <p className="text-xs text-gray-500 mt-1">{rider.phone}</p>
                        </div>
                        <Badge className={getStatusBadge(rider.status)}>{rider.status}</Badge>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-sm">
                        <span>{rider.deliveries} deliveries</span>
                        <span className="flex items-center"><Star className="w-4 h-4 text-yellow-400 fill-yellow-400 mr-1" />{rider.rating}</span>
                        <span>{rider.earnings}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Deliveries</TableHead>
                        <TableHead>Rating</TableHead>
                        <TableHead>Earnings</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {riders.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-sm text-gray-500 py-6">
                            No riders found.
                          </TableCell>
                        </TableRow>
                      )}
                      {riders.map((rider) => (
                        <TableRow key={rider.id}>
                          <TableCell className="font-medium">{rider.name}</TableCell>
                          <TableCell>{rider.phone}</TableCell>
                          <TableCell>{rider.deliveries}</TableCell>
                          <TableCell>
                            <div className="flex items-center">
                              <Star className="w-4 h-4 text-yellow-400 fill-yellow-400 mr-1" />
                              {rider.rating}
                            </div>
                          </TableCell>
                          <TableCell>{rider.earnings}</TableCell>
                          <TableCell>
                            <Badge className={getStatusBadge(rider.status)}>
                              {rider.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t lg:hidden z-40">
        <div className="flex items-center justify-around px-2 py-3">
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: 'Home' },
            { id: 'orders', icon: ShoppingBag, label: 'Orders' },
            { id: 'vendors', icon: Users, label: 'Vendors' },
            { id: 'riders', icon: MapPin, label: 'Riders' },
            { id: 'settings', icon: Settings, label: 'More' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                aria-label={item.label}
                className={`flex min-w-[56px] flex-col items-center p-2 rounded-lg ${
                  activeTab === item.id ? 'text-zetu-orange' : 'text-gray-400'
                }`}
              >
                <Icon className="w-6 h-6" />
                <span className="mt-1 text-[11px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default AdminDashboard;
