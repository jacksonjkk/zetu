import { useEffect, useState, type ChangeEvent } from 'react';
import { 
  Home, 
  ShoppingBag, 
  BarChart3, 
  Settings, 
  Bell, 
  Plus, 
  Edit2, 
  TrendingUp, 
  Users, 
  DollarSign,
  ChevronRight,
  XCircle,
  CheckCircle,
  Eye
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { apiGet, apiPatch, apiPost } from '@/lib/api';
import { toast } from 'sonner';

interface VendorInterfaceProps {
  onBack: () => void;
}

interface VendorOrder {
  id: string;
  rawId: string;
  customer: string;
  items: string[];
  itemDetails: Array<{ name: string; quantity: number; unitPrice: number; selectedOptions: string[] }>;
  total: string;
  status: string;
  time: string;
  deliveryAddress: string;
  note: string | null;
  paymentStatus: string;
  createdAt: string;
}

const getInitials = (name: string, fallback = 'VP') => {
  const trimmed = name.trim();
  if (!trimmed) return fallback;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  return trimmed.slice(0, 2).toUpperCase();
};

const VendorInterface = ({ onBack }: VendorInterfaceProps) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isOrderDetailsOpen, setIsOrderDetailsOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<VendorOrder | null>(null);
  const [vendorUserId, setVendorUserId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Array<{
    id: string;
    orderId: string;
    studentName: string;
    status: string;
    amount: number;
    createdAt: string;
    message: string;
  }>>([]);
  const [seenNotificationIds, setSeenNotificationIds] = useState<string[]>([]);
  const [vendorName, setVendorName] = useState('Vendor Portal');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [isCreatingMenuItem, setIsCreatingMenuItem] = useState(false);
  const [menuName, setMenuName] = useState('');
  const [menuCategory, setMenuCategory] = useState<'breakfast' | 'lunch' | 'supper' | ''>('');
  const [menuPrice, setMenuPrice] = useState('');
  const [menuDescription, setMenuDescription] = useState('');
  const [menuImageDataUrl, setMenuImageDataUrl] = useState('');
  const [menuFoodOptions, setMenuFoodOptions] = useState('');

  const [stats, setStats] = useState<Array<{ label: string; value: string; change: string; icon: typeof DollarSign }>>([]);

  const [orders, setOrders] = useState<VendorOrder[]>([]);

  const [menuItems, setMenuItems] = useState<Array<{
    id: string;
    name: string;
    price: string;
    category: string;
    available: boolean;
    image: string;
  }>>([]);
  const vendorSeenStorageKey = vendorUserId ? `zetu.vendor.seenNotifications.${vendorUserId}` : null;

  useEffect(() => {
    apiGet<{ user: { id: string } }>('/api/auth/session')
      .then((res) => setVendorUserId(res.user.id ?? null))
      .catch(() => setVendorUserId(null));
  }, []);

  useEffect(() => {
    try {
      if (!vendorSeenStorageKey) {
        setSeenNotificationIds([]);
        return;
      }

      const raw = localStorage.getItem(vendorSeenStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setSeenNotificationIds(parsed.filter((value) => typeof value === 'string'));
      }
    } catch {
      // Ignore invalid persisted notifications.
    }
  }, [vendorSeenStorageKey]);

  useEffect(() => {
    if (!vendorSeenStorageKey) return;
    localStorage.setItem(vendorSeenStorageKey, JSON.stringify(seenNotificationIds));
  }, [seenNotificationIds, vendorSeenStorageKey]);

  useEffect(() => {
    const run = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        const [payload, notificationPayload] = await Promise.all([
          apiGet<{
          vendor: { businessName: string };
          stats: {
            todaysRevenue: number;
            totalOrders: number;
            activeCustomers: number;
            avgOrderValue: number;
          };
          orders: VendorOrder[];
          menu: Array<{ id: string; name: string; category: string | null; price: string; available: boolean; image: string }>;
          }>('/api/vendor/dashboard'),
          apiGet<{ notifications: Array<{ id: string; orderId: string; studentName: string; status: string; amount: number; createdAt: string; message: string }> }>('/api/vendor/notifications'),
        ]);

        setVendorName(payload.vendor.businessName || 'Vendor Portal');

        setStats([
          { label: "Today's Revenue", value: `UGX ${Math.round(payload.stats.todaysRevenue).toLocaleString()}`, change: 'Live', icon: DollarSign },
          { label: 'Total Orders', value: String(payload.stats.totalOrders), change: 'Live', icon: ShoppingBag },
          { label: 'Active Customers', value: String(payload.stats.activeCustomers), change: 'Live', icon: Users },
          { label: 'Avg. Order Value', value: `UGX ${Math.round(payload.stats.avgOrderValue).toLocaleString()}`, change: 'Live', icon: TrendingUp },
        ]);

        setOrders(payload.orders);

        setMenuItems(payload.menu.map((m) => ({
          id: m.id,
          name: m.name,
          price: m.price,
          category: m.category ? `${m.category.charAt(0).toUpperCase()}${m.category.slice(1)}` : 'General',
          available: m.available,
          image: m.image,
        })));

        setNotifications(notificationPayload.notifications ?? []);
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : 'Failed to load vendor dashboard. Please sign in as vendor.');
      } finally {
        setIsLoading(false);
      }
    };

    run();
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(async () => {
      try {
        const notificationPayload = await apiGet<{
          notifications: Array<{ id: string; orderId: string; studentName: string; status: string; amount: number; createdAt: string; message: string }>;
        }>('/api/vendor/notifications');
        setNotifications(notificationPayload.notifications ?? []);
      } catch {
        // Keep UI stable if polling fails.
      }
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, []);

  const unreadNotifications = notifications.filter((item) => !seenNotificationIds.includes(item.id));
  const markVendorNotificationRead = (notificationId: string) => {
    setSeenNotificationIds((current) => (current.includes(notificationId) ? current : [...current, notificationId]));
  };

  const markAllVendorNotificationsRead = () => {
    setSeenNotificationIds((current) => Array.from(new Set([...current, ...notifications.map((item) => item.id)])));
  };

  const updateOrderStatus = async (rawId: string | undefined, nextStatus: 'preparing' | 'ready' | 'cancelled') => {
    if (!rawId) return;

    const previous = orders;
    setOrders((current) => current.map((o) => (o.rawId === rawId ? { ...o, status: nextStatus } : o)));

    try {
      await apiPatch(`/api/vendor/orders/${rawId}/status`, { status: nextStatus });
      toast.success(`Order moved to ${nextStatus}.`);
    } catch (error) {
      setOrders(previous);
      toast.error(error instanceof Error ? error.message : 'Failed to update order');
    }
  };

  const toggleMenuAvailability = async (menuItemId: string | number, nextValue: boolean) => {
    const id = String(menuItemId);
    const previous = menuItems;
    setMenuItems((current) => current.map((m) => (String(m.id) === id ? { ...m, available: nextValue } : m)));

    try {
      await apiPatch(`/api/vendor/menu/${id}/availability`, { available: nextValue });
      toast.success(nextValue ? 'Item marked available.' : 'Item marked out of stock.');
    } catch (error) {
      setMenuItems(previous);
      toast.error(error instanceof Error ? error.message : 'Failed to update menu item');
    }
  };

  const resetAddMenuForm = () => {
    setMenuName('');
    setMenuCategory('');
    setMenuPrice('');
    setMenuDescription('');
    setMenuImageDataUrl('');
    setMenuFoodOptions('');
  };

  const handleImageFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      setMenuImageDataUrl('');
      return;
    }

    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file.');
      event.currentTarget.value = '';
      return;
    }

    const maxBytes = 2 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error('Image is too large. Maximum size is 2MB.');
      event.currentTarget.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMenuImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const createMenuItem = async () => {
    const name = menuName.trim();
    const description = menuDescription.trim();
    const imageUrl = menuImageDataUrl.trim();
    const foodOptions = menuFoodOptions
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const price = Number(menuPrice);

    if (!name) {
      toast.error('Menu item name is required.');
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      toast.error('Price must be a positive number.');
      return;
    }

    setIsCreatingMenuItem(true);
    try {
      const result = await apiPost<{
        item: { id: string; name: string; category: string | null; price: string; available: boolean; image: string };
      }>('/api/vendor/menu', {
        name,
        category: menuCategory || undefined,
        description: description || undefined,
        imageUrl: imageUrl || undefined,
        foodOptions: foodOptions.length > 0 ? foodOptions : undefined,
        price,
      });

      setMenuItems((current) => [
        {
          id: result.item.id,
          name: result.item.name,
          category: result.item.category
            ? `${result.item.category.charAt(0).toUpperCase()}${result.item.category.slice(1)}`
            : 'General',
          price: result.item.price,
          available: result.item.available,
          image: result.item.image,
        },
        ...current,
      ]);

      resetAddMenuForm();
      toast.success('Menu item created.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create menu item');
    } finally {
      setIsCreatingMenuItem(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-700',
      preparing: 'bg-blue-100 text-blue-700',
      ready: 'bg-green-100 text-green-700',
      delivered: 'bg-gray-100 text-gray-700',
    };
    return styles[status as keyof typeof styles] || styles.pending;
  };

  const pendingOrders = orders.filter((order) => order.status === 'pending');
  const preparingOrders = orders.filter((order) => order.status === 'preparing');
  const readyOrders = orders.filter((order) => order.status === 'ready');
  const vendorInitials = getInitials(vendorName);

  const getSelectedOptionsSummary = (order: VendorOrder) => {
    const options = Array.from(
      new Set(order.itemDetails.flatMap((item) => item.selectedOptions).filter((value) => value.trim().length > 0))
    );

    if (options.length === 0) return null;

    const preview = options.slice(0, 3).join(', ');
    return options.length > 3 ? `${preview} +${options.length - 3} more` : preview;
  };

  const openOrderDetails = (order: VendorOrder) => {
    setSelectedOrder(order);
    setIsOrderDetailsOpen(true);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="fixed left-0 top-16 lg:top-20 bottom-0 w-64 bg-white border-r hidden lg:block pt-6">
        <div className="p-6">
          <div className="flex items-center space-x-3 mb-8">
            <div className="w-12 h-12 bg-zetu-orange rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-lg">{vendorInitials}</span>
            </div>
            <div>
              <h3 className="font-semibold">{vendorName}</h3>
              <p className="text-xs text-gray-500">Vendor Portal</p>
            </div>
          </div>

          <nav className="space-y-2">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: Home },
              { id: 'orders', label: 'Orders', icon: ShoppingBag },
              { id: 'menu', label: 'Menu', icon: Edit2 },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'settings', label: 'Settings', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all ${
                    activeTab === item.id
                      ? 'bg-zetu-orange text-white'
                      : 'text-gray-600 hover:bg-gray-100'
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
      <main className="lg:ml-64 pt-32 lg:pt-40 pb-24 lg:pb-8">
        {/* Header */}
        <header className="fixed top-16 lg:top-20 right-0 left-0 lg:left-64 bg-white border-b z-30">
          <div className="flex items-center justify-between px-4 lg:px-8 py-4">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={onBack} aria-label="Logout">
                <ChevronRight className="w-5 h-5 rotate-180" />
              </Button>
              <div>
              <h1 className="font-display text-xl lg:text-2xl font-bold capitalize">
                {activeTab}
              </h1>
              <p className="text-sm text-gray-500">
                {new Date().toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <button
                aria-label="View notifications"
                className="relative p-2 hover:bg-gray-100 rounded-full"
                onClick={() => {
                  setIsNotificationsOpen(true);
                }}
              >
                <Bell className="w-6 h-6 text-gray-600" />
                {unreadNotifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {unreadNotifications.length}
                  </span>
                )}
              </button>
              <div className="w-10 h-10 bg-zetu-orange rounded-full flex items-center justify-center">
                <span className="text-white font-medium">{vendorInitials}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="px-4 lg:px-8 py-6">
          {isLoading && <p className="mb-4 text-sm text-gray-500">Loading dashboard...</p>}
          {loadError && <p className="mb-4 text-sm font-medium text-red-600">{loadError}</p>}

          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Stats Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((stat, index) => {
                  const Icon = stat.icon;
                  return (
                    <Card key={index}>
                      <CardContent className="p-4 lg:p-6">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm text-gray-500">{stat.label}</p>
                            <p className="text-xl lg:text-2xl font-bold mt-1">{stat.value}</p>
                            <span className="text-xs text-green-600 font-medium">
                              {stat.change}
                            </span>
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
                  <Button variant="ghost" size="sm" className="text-zetu-orange" onClick={() => setActiveTab('orders')}>
                    View All
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {orders.length === 0 && (
                      <p className="text-sm text-gray-500">No recent orders yet.</p>
                    )}
                    {orders.slice(0, 3).map((order) => (
                      (() => {
                        const selectedOptionsPreview = getSelectedOptionsSummary(order);

                        return (
                      <div 
                        key={order.id}
                        className="flex items-center justify-between p-4 bg-gray-50 rounded-xl"
                      >
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-semibold">{order.id}</span>
                            <Badge className={getStatusBadge(order.status)}>
                              {order.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-500 mt-1">{order.customer}</p>
                          <p className="text-xs text-gray-400">{order.items.join(', ')}</p>
                          {selectedOptionsPreview && (
                            <p className="mt-2 inline-flex items-center rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-semibold text-orange-800">
                              Selected: {selectedOptionsPreview}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{order.total}</p>
                          <p className="text-xs text-gray-400">{order.time}</p>
                          <Button variant="outline" size="sm" className="mt-2" onClick={() => openOrderDetails(order)}>
                            <Eye className="w-4 h-4 mr-1" />
                            Details
                          </Button>
                        </div>
                      </div>
                        );
                      })()
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              <Tabs defaultValue="all">
                <TabsList className="w-full lg:w-auto">
                  <TabsTrigger value="all">All Orders</TabsTrigger>
                  <TabsTrigger value="pending">Pending</TabsTrigger>
                  <TabsTrigger value="preparing">Preparing</TabsTrigger>
                  <TabsTrigger value="ready">Ready</TabsTrigger>
                </TabsList>

                <TabsContent value="all" className="mt-4 space-y-4">
                  {orders.length === 0 && (
                    <p className="text-sm text-gray-500">No orders available at the moment.</p>
                  )}
                  {orders.map((order) => (
                    (() => {
                      const selectedOptionsPreview = getSelectedOptionsSummary(order);

                      return (
                    <Card key={order.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center space-x-2 mb-2">
                              <span className="font-semibold">{order.id}</span>
                              <Badge className={getStatusBadge(order.status)}>
                                {order.status}
                              </Badge>
                            </div>
                            <p className="font-medium">{order.customer}</p>
                            <p className="text-sm text-gray-500">{order.items.join(', ')}</p>
                            {selectedOptionsPreview && (
                              <p className="mt-2 inline-flex items-center rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-semibold text-orange-800">
                                Selected: {selectedOptionsPreview}
                              </p>
                            )}
                            <p className="text-xs text-gray-400 mt-1">{order.time}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-lg">{order.total}</p>
                            <div className="flex space-x-2 mt-3">
                              <Button size="sm" variant="outline" onClick={() => openOrderDetails(order)}>
                                <Eye className="w-4 h-4 mr-1" />
                                Details
                              </Button>
                              {order.status === 'pending' && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-red-500"
                                    onClick={() => updateOrderStatus(order.rawId, 'cancelled')}
                                  >
                                    <XCircle className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="bg-zetu-orange"
                                    onClick={() => updateOrderStatus(order.rawId, 'preparing')}
                                  >
                                    <CheckCircle className="w-4 h-4" />
                                  </Button>
                                </>
                              )}
                              {order.status === 'preparing' && (
                                <Button size="sm" className="bg-green-500" onClick={() => updateOrderStatus(order.rawId, 'ready')}>
                                  Mark Ready
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                      );
                    })()
                  ))}
                </TabsContent>

                <TabsContent value="pending" className="mt-4 space-y-4">
                  {pendingOrders.length === 0 && (
                    <p className="text-sm text-gray-500">No pending orders right now.</p>
                  )}
                  {pendingOrders.map((order) => (
                    (() => {
                      const selectedOptionsPreview = getSelectedOptionsSummary(order);

                      return (
                    <Card key={order.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center space-x-2 mb-2">
                              <span className="font-semibold">{order.id}</span>
                              <Badge className={getStatusBadge(order.status)}>{order.status}</Badge>
                            </div>
                            <p className="font-medium">{order.customer}</p>
                            <p className="text-sm text-gray-500">{order.items.join(', ')}</p>
                            {selectedOptionsPreview && (
                              <p className="mt-2 inline-flex items-center rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-semibold text-orange-800">
                                Selected: {selectedOptionsPreview}
                              </p>
                            )}
                            <p className="text-xs text-gray-400 mt-1">{order.time}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-lg">{order.total}</p>
                            <div className="flex space-x-2 mt-3">
                              <Button size="sm" variant="outline" onClick={() => openOrderDetails(order)}>
                                <Eye className="w-4 h-4 mr-1" />
                                Details
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-red-500"
                                onClick={() => updateOrderStatus(order.rawId, 'cancelled')}
                              >
                                <XCircle className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                className="bg-zetu-orange"
                                onClick={() => updateOrderStatus(order.rawId, 'preparing')}
                              >
                                <CheckCircle className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                      );
                    })()
                  ))}
                </TabsContent>

                <TabsContent value="preparing" className="mt-4 space-y-4">
                  {preparingOrders.length === 0 && (
                    <p className="text-sm text-gray-500">No preparing orders right now.</p>
                  )}
                  {preparingOrders.map((order) => (
                    (() => {
                      const selectedOptionsPreview = getSelectedOptionsSummary(order);

                      return (
                    <Card key={order.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center space-x-2 mb-2">
                              <span className="font-semibold">{order.id}</span>
                              <Badge className={getStatusBadge(order.status)}>{order.status}</Badge>
                            </div>
                            <p className="font-medium">{order.customer}</p>
                            <p className="text-sm text-gray-500">{order.items.join(', ')}</p>
                            {selectedOptionsPreview && (
                              <p className="mt-2 inline-flex items-center rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-semibold text-orange-800">
                                Selected: {selectedOptionsPreview}
                              </p>
                            )}
                            <p className="text-xs text-gray-400 mt-1">{order.time}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-lg">{order.total}</p>
                            <div className="flex space-x-2 mt-3">
                              <Button size="sm" variant="outline" onClick={() => openOrderDetails(order)}>
                                <Eye className="w-4 h-4 mr-1" />
                                Details
                              </Button>
                              <Button size="sm" className="bg-green-500" onClick={() => updateOrderStatus(order.rawId, 'ready')}>
                                Mark Ready
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                      );
                    })()
                  ))}
                </TabsContent>

                <TabsContent value="ready" className="mt-4 space-y-4">
                  {readyOrders.length === 0 && (
                    <p className="text-sm text-gray-500">No ready orders right now.</p>
                  )}
                  {readyOrders.map((order) => (
                    (() => {
                      const selectedOptionsPreview = getSelectedOptionsSummary(order);

                      return (
                    <Card key={order.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center space-x-2 mb-2">
                              <span className="font-semibold">{order.id}</span>
                              <Badge className={getStatusBadge(order.status)}>{order.status}</Badge>
                            </div>
                            <p className="font-medium">{order.customer}</p>
                            <p className="text-sm text-gray-500">{order.items.join(', ')}</p>
                            {selectedOptionsPreview && (
                              <p className="mt-2 inline-flex items-center rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-semibold text-orange-800">
                                Selected: {selectedOptionsPreview}
                              </p>
                            )}
                            <p className="text-xs text-gray-400 mt-1">{order.time}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-lg">{order.total}</p>
                            <Button size="sm" variant="outline" className="mt-3" onClick={() => openOrderDetails(order)}>
                              <Eye className="w-4 h-4 mr-1" />
                              Details
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                      );
                    })()
                  ))}
                </TabsContent>
              </Tabs>
            </div>
          )}

          {activeTab === 'menu' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold">Menu Items</h2>
                <Button className="bg-zetu-orange" onClick={() => setIsAddingItem((current) => !current)}>
                  <Plus className="w-4 h-4 mr-2" />
                  {isAddingItem ? 'Hide Form' : 'Add Item'}
                </Button>
              </div>

              {isAddingItem && (
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <Input
                        placeholder="Sauce / Main Item (e.g., Fish)"
                        value={menuName}
                        onChange={(e) => setMenuName(e.target.value)}
                      />
                      <Select value={menuCategory} onValueChange={(value) => setMenuCategory(value as 'breakfast' | 'lunch' | 'supper')}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="breakfast">Breakfast</SelectItem>
                          <SelectItem value="lunch">Lunch</SelectItem>
                          <SelectItem value="supper">Supper</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <Input
                        type="number"
                        min="1"
                        step="0.01"
                        placeholder="Price"
                        value={menuPrice}
                        onChange={(e) => setMenuPrice(e.target.value)}
                      />
                      <Input type="file" accept="image/*" onChange={handleImageFileChange} />
                    </div>
                    {menuImageDataUrl && (
                      <img
                        src={menuImageDataUrl}
                        alt="Menu upload preview"
                        className="h-28 w-28 rounded-lg object-cover border"
                      />
                    )}
                    <Input
                      placeholder="Description (optional)"
                      value={menuDescription}
                      onChange={(e) => setMenuDescription(e.target.value)}
                    />
                    <Input
                      placeholder="Foods with this sauce (comma separated, e.g., ugali, rice, chapati)"
                      value={menuFoodOptions}
                      onChange={(e) => setMenuFoodOptions(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          resetAddMenuForm();
                          setIsAddingItem(false);
                        }}
                      >
                        Cancel
                      </Button>
                      <Button className="bg-zetu-orange" onClick={createMenuItem} disabled={isCreatingMenuItem}>
                        {isCreatingMenuItem ? 'Creating...' : 'Create Item'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {menuItems.length === 0 && (
                  <Card>
                    <CardContent className="p-6 text-sm text-gray-500">
                      No menu items yet. Add your first item to populate this dashboard.
                    </CardContent>
                  </Card>
                )}
                {menuItems.map((item) => (
                  <Card key={item.id}>
                    <CardContent className="p-4">
                      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full sm:w-20 h-40 sm:h-20 rounded-xl object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                            <div>
                              <h3 className="font-semibold break-words">{item.name}</h3>
                              <p className="text-sm text-gray-500">{item.category}</p>
                            </div>
                            <p className="font-semibold text-zetu-orange sm:text-right">{item.price}</p>
                          </div>
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-3">
                            <Badge variant={item.available ? 'default' : 'secondary'}>
                              {item.available ? 'Available' : 'Out of Stock'}
                            </Badge>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="w-full sm:w-auto"
                                onClick={() => toggleMenuAvailability(item.id, !item.available)}
                              >
                                {item.available ? 'Disable' : 'Enable'}
                              </Button>
                              <Button variant="ghost" size="sm" className="w-full sm:w-auto" aria-label={`Edit ${item.name}`}>
                                <Edit2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>

        {isNotificationsOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setIsNotificationsOpen(false)}>
            <div className="w-full max-w-lg bg-white rounded-2xl border border-gray-200 shadow-xl max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="px-4 py-3 border-b flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Active Order Notifications</h3>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={markAllVendorNotificationsRead} disabled={notifications.length === 0 || unreadNotifications.length === 0}>
                    Mark all as read
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setIsNotificationsOpen(false)}>Close</Button>
                </div>
              </div>
              <div className="p-4 space-y-3">
                {notifications.length === 0 && <p className="text-sm text-gray-500">No active order notifications.</p>}
                {notifications.map((item) => (
                  <div key={item.id} className={`rounded-xl border p-3 ${seenNotificationIds.includes(item.id) ? 'border-gray-200 bg-gray-50' : 'border-zetu-orange bg-orange-50/40'}`}>
                    <p className="text-sm font-medium text-gray-900">{item.message}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {item.orderId} • {item.studentName} • {item.status.replace('_', ' ')} • UGX {item.amount.toLocaleString()}
                    </p>
                    {!seenNotificationIds.includes(item.id) && (
                      <Button size="sm" variant="outline" className="mt-2" onClick={() => markVendorNotificationRead(item.id)}>
                        Mark as read
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {isOrderDetailsOpen && selectedOrder && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setIsOrderDetailsOpen(false)}>
            <div className="w-full max-w-2xl bg-white rounded-2xl border border-gray-200 shadow-xl max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="px-5 py-4 border-b flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">Order {selectedOrder.id}</h3>
                  <p className="text-xs text-gray-500">Placed {new Date(selectedOrder.createdAt).toLocaleString()}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setIsOrderDetailsOpen(false)}>Close</Button>
              </div>

              <div className="p-5 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl border p-3">
                    <p className="text-xs text-gray-500">Customer</p>
                    <p className="font-medium text-gray-900">{selectedOrder.customer}</p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-xs text-gray-500">Status</p>
                    <Badge className={getStatusBadge(selectedOrder.status)}>{selectedOrder.status}</Badge>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-xs text-gray-500">Payment</p>
                    <p className="font-medium text-gray-900 capitalize">{selectedOrder.paymentStatus.replace('_', ' ')}</p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-xs text-gray-500">Order Total</p>
                    <p className="font-semibold text-gray-900">{selectedOrder.total}</p>
                  </div>
                </div>

                <div className="rounded-xl border p-4">
                  <p className="text-sm font-semibold text-gray-900 mb-3">Items Ordered</p>
                  {selectedOrder.itemDetails.length === 0 && (
                    <p className="text-sm text-gray-500">No item details available for this order.</p>
                  )}
                  <div className="space-y-3">
                    {selectedOrder.itemDetails.map((item, index) => (
                      <div key={`${item.name}-${index}`} className="rounded-lg border border-orange-200 bg-orange-50/40 p-3">
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-gray-900">{item.quantity}x {item.name}</p>
                          <p className="text-sm text-gray-700">UGX {Math.round(item.unitPrice * item.quantity).toLocaleString()}</p>
                        </div>
                        {item.selectedOptions.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-orange-700 mb-1">Selected Foods</p>
                            <div className="flex flex-wrap gap-1.5">
                              {item.selectedOptions.map((option) => (
                                <span
                                  key={`${item.name}-${option}`}
                                  className="rounded-full border border-orange-300 bg-white px-2.5 py-1 text-xs font-medium text-orange-800"
                                >
                                  {option}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border p-4 text-sm">
                  <p className="text-xs text-gray-500">Delivery / Pickup Details</p>
                  <p className="font-medium text-gray-900 mt-1">{selectedOrder.deliveryAddress}</p>
                  {selectedOrder.note && (
                    <p className="text-gray-600 mt-2">Note: {selectedOrder.note}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t lg:hidden z-40">
        <div className="flex items-center justify-around px-2 py-3">
          {[
            { id: 'dashboard', icon: Home, label: 'Home' },
            { id: 'orders', icon: ShoppingBag, label: 'Orders' },
            { id: 'menu', icon: Edit2, label: 'Menu' },
            { id: 'analytics', icon: BarChart3, label: 'Stats' },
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

export default VendorInterface;
