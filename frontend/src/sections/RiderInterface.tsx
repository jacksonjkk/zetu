import { useEffect, useRef, useState } from 'react';
import { 
  MapPin, 
  Navigation, 
  Phone, 
  MessageSquare, 
  DollarSign, 
  Clock, 
  Star,
  Power,
  Menu,
  ChevronRight,
  Wallet,
  TrendingUp,
  Calendar,
  LayoutDashboard,
  ListChecks,
  LineChart,
  Bike,
  Bell
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { apiGet, apiPatch, apiPost } from '@/lib/api';
import { toast } from 'sonner';

interface RiderInterfaceProps {
  onBack: () => void;
}

interface RiderOrder {
  id: string;
  rawId: string;
  restaurant: string;
  pickup: string;
  dropoff: string;
  distance: string | null;
  earnings: string;
  items: number;
}

const getInitials = (name: string, fallback = 'RD') => {
  const trimmed = name.trim();
  if (!trimmed) return fallback;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  return trimmed.slice(0, 2).toUpperCase();
};

const RiderInterface = ({ onBack }: RiderInterfaceProps) => {
  const [isOnline, setIsOnline] = useState(true);
  const [activeTab, setActiveTab] = useState('orders');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [riderUserId, setRiderUserId] = useState<string | null>(null);
  const [riderName, setRiderName] = useState('Rider');
  const [vehicleType, setVehicleType] = useState<string | null>(null);
  const [currentOrder, setCurrentOrder] = useState<RiderOrder | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [stats, setStats] = useState({
    todayEarnings: 0,
    completedTrips: 0,
    rating: 5,
    onlineHours: null as number | null,
    weeklyTotal: 0,
    currentBalance: 0,
  });

  const [availableOrders, setAvailableOrders] = useState<RiderOrder[]>([]);
  const [weeklyEarnings, setWeeklyEarnings] = useState<Array<{ day: string; amount: number; percent: number }>>([]);
  const lastAvailableOrdersCountRef = useRef<number | null>(null);
  const [deliveryNotifications, setDeliveryNotifications] = useState<Array<{
    id: string;
    type: string;
    orderId: string;
    createdAt: string;
    message: string;
  }>>([]);
  const [seenNotificationIds, setSeenNotificationIds] = useState<string[]>([]);
  const riderSeenStorageKey = riderUserId ? `zetu.rider.seenNotifications.${riderUserId}` : null;
  const riderInitials = getInitials(riderName);

  useEffect(() => {
    apiGet<{ user: { id: string } }>('/api/auth/session')
      .then((res) => setRiderUserId(res.user.id ?? null))
      .catch(() => setRiderUserId(null));
  }, []);

  const fetchRiderData = async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
      setLoadError(null);
    }

    try {
      const payload = await apiGet<{
        rider: { name: string; vehicleType: string | null };
        stats: {
          rating: number;
          online: boolean;
          todayEarnings: number;
          completedTrips: number;
          weeklyTotal: number;
          onlineHours: number | null;
          currentBalance: number;
        };
        currentOrder: RiderOrder | null;
        availableOrders: RiderOrder[];
        weeklyEarnings: Array<{ day: string; amount: number; percent: number }>;
      }>('/api/rider/dashboard');

      setRiderName(payload.rider.name || 'Rider');
      setVehicleType(payload.rider.vehicleType);
      setIsOnline(payload.stats.online);
      setStats({
        todayEarnings: payload.stats.todayEarnings,
        completedTrips: payload.stats.completedTrips,
        rating: payload.stats.rating,
        onlineHours: payload.stats.onlineHours,
        weeklyTotal: payload.stats.weeklyTotal,
        currentBalance: payload.stats.currentBalance,
      });
      setCurrentOrder(payload.currentOrder);
      setAvailableOrders(payload.availableOrders);
      setWeeklyEarnings(payload.weeklyEarnings ?? []);

      const previousAvailableCount = lastAvailableOrdersCountRef.current;
      if (
        previousAvailableCount !== null &&
        payload.stats.online &&
        payload.availableOrders.length > previousAvailableCount
      ) {
        const diff = payload.availableOrders.length - previousAvailableCount;
        toast.info(`${diff} new ready order${diff > 1 ? 's' : ''} available.`);
      }
      lastAvailableOrdersCountRef.current = payload.availableOrders.length;
    } catch (error) {
      if (!silent) {
        setLoadError(error instanceof Error ? error.message : 'Failed to load rider dashboard. Please sign in as rider.');
      }
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  };

  const loadRiderNotifications = async (silent = false) => {
    try {
      const payload = await apiGet<{
        notifications: Array<{
          id: string;
          type: string;
          orderId: string;
          createdAt: string;
          message: string;
        }>;
      }>('/api/rider/notifications');

      setDeliveryNotifications(payload.notifications ?? []);
    } catch {
      if (!silent) {
        setDeliveryNotifications([]);
      }
    }
  };

  useEffect(() => {
    fetchRiderData();
    loadRiderNotifications();
  }, []);

  useEffect(() => {
    try {
      if (!riderSeenStorageKey) {
        setSeenNotificationIds([]);
        return;
      }

      const raw = localStorage.getItem(riderSeenStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setSeenNotificationIds(parsed.filter((value) => typeof value === 'string'));
      }
    } catch {
      // Ignore invalid persisted notifications.
    }
  }, [riderSeenStorageKey]);

  useEffect(() => {
    if (!riderSeenStorageKey) return;
    localStorage.setItem(riderSeenStorageKey, JSON.stringify(seenNotificationIds));
  }, [seenNotificationIds, riderSeenStorageKey]);

  useEffect(() => {
    if (!isOnline || activeTab !== 'orders') return;

    const intervalId = window.setInterval(() => {
      fetchRiderData(true);
      loadRiderNotifications(true);
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, [isOnline, activeTab]);

  const unreadNotificationCount = deliveryNotifications.filter((item) => !seenNotificationIds.includes(item.id)).length;
  const markRiderNotificationRead = (notificationId: string) => {
    setSeenNotificationIds((current) => (current.includes(notificationId) ? current : [...current, notificationId]));
  };

  const markAllRiderNotificationsRead = () => {
    setSeenNotificationIds((current) => Array.from(new Set([...current, ...deliveryNotifications.map((item) => item.id)])));
  };
  const chartLeft = 22;
  const chartRight = 98;
  const chartTop = 8;
  const chartBottom = 56;
  const chartHeight = chartBottom - chartTop;
  const weeklyMaxAmount = Math.max(1, ...weeklyEarnings.map((entry) => entry.amount));
  const weeklyTickRatios = [1, 0.75, 0.5, 0.25, 0];
  const weeklyYAxisTicks = weeklyTickRatios.map((ratio) => ({
    ratio,
    y: chartBottom - ratio * chartHeight,
    label: `UGX ${Math.round(weeklyMaxAmount * ratio).toLocaleString()}`,
  }));
  const weeklyChartPoints = weeklyEarnings.map((entry, index) => {
    const x =
      weeklyEarnings.length <= 1
        ? (chartLeft + chartRight) / 2
        : chartLeft + (index / (weeklyEarnings.length - 1)) * (chartRight - chartLeft);
    const y = chartBottom - (entry.amount / weeklyMaxAmount) * chartHeight;

    return {
      x,
      y: Math.max(chartTop, Math.min(chartBottom, y)),
      day: entry.day,
    };
  });
  const weeklyLinePoints = weeklyEarnings
    .map((_, index) => `${weeklyChartPoints[index].x},${weeklyChartPoints[index].y}`)
    .join(' ');

  const openNotifications = () => {
    setIsNotificationsOpen(true);
  };

  const acceptOrder = async (order: RiderOrder) => {
    if (!order.rawId) {
      setCurrentOrder(order);
      return;
    }

    const previousCurrent = currentOrder;
    const previousAvailable = availableOrders;
    setCurrentOrder(order);
    setAvailableOrders((current) => current.filter((o) => o.rawId !== order.rawId));

    try {
      await apiPost(`/api/rider/orders/${order.rawId}/accept`, {});
      await fetchRiderData(true);
      toast.success('Order accepted.');
    } catch (error) {
      setCurrentOrder(previousCurrent);
      setAvailableOrders(previousAvailable);
      setLoadError(error instanceof Error ? error.message : 'Failed to accept order');
      toast.error(error instanceof Error ? error.message : 'Failed to accept order');
    }
  };

  const completeOrder = async (orderRawId: string | undefined) => {
    if (!orderRawId) {
      setCurrentOrder(null);
      return;
    }

    const previousCurrent = currentOrder;
    setCurrentOrder(null);

    try {
      await apiPost(`/api/rider/orders/${orderRawId}/complete`, {});
      setStats((prev) => ({
        ...prev,
        completedTrips: prev.completedTrips + 1,
      }));
      await fetchRiderData(true);
      toast.success('Order completed.');
    } catch (error) {
      setCurrentOrder(previousCurrent);
      setLoadError(error instanceof Error ? error.message : 'Failed to complete order');
      toast.error(error instanceof Error ? error.message : 'Failed to complete order');
    }
  };

  const toggleOnline = async () => {
    const nextOnline = !isOnline;
    setIsOnline(nextOnline);
    try {
      await apiPatch('/api/rider/status', { online: nextOnline });
      await fetchRiderData(true);
      toast.success(nextOnline ? 'You are now online.' : 'You are now offline.');
    } catch (error) {
      setIsOnline(!nextOnline);
      setLoadError(error instanceof Error ? error.message : 'Failed to update rider status');
      toast.error(error instanceof Error ? error.message : 'Failed to update rider status');
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Mobile Interface */}
      <div className="md:hidden">
        <header className="fixed top-16 left-0 right-0 z-40 bg-zetu-black text-white">
          <div className="flex items-center justify-between px-4 py-4">
            <div className="flex items-center space-x-3">
              <Button variant="ghost" size="icon" onClick={onBack} className="text-white hover:bg-white/10" aria-label="Logout">
                <ChevronRight className="w-5 h-5 rotate-180" />
              </Button>
              <div className="w-10 h-10 bg-zetu-orange rounded-full flex items-center justify-center">
                <span className="font-bold">{riderInitials}</span>
              </div>
              <div>
                <p className="font-semibold">{riderName}</p>
                <div className="flex items-center text-xs text-gray-400">
                  <Star className="w-3 h-3 text-yellow-400 fill-yellow-400 mr-1" />
                  {stats.rating.toFixed(1)}
                </div>
              </div>
            </div>

            <button
              onClick={toggleOnline}
              className={`flex items-center space-x-2 px-4 py-2 rounded-full transition-all ${
                isOnline
                  ? 'bg-green-500 text-white'
                  : 'bg-gray-600 text-gray-300'
              }`}
            >
              <Power className="w-4 h-4" />
              <span className="text-sm font-medium">{isOnline ? 'Online' : 'Offline'}</span>
            </button>

            <button
              onClick={openNotifications}
              className="relative p-2"
              aria-label="View rider notifications"
            >
              <Bell className="w-5 h-5 text-white" />
              {unreadNotificationCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[1.1rem] h-[1.1rem] px-1 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">
                  {unreadNotificationCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="pt-32 pb-24">
          {isLoading && <p className="px-4 py-2 text-sm text-gray-500">Loading rider data...</p>}
          {loadError && <p className="px-4 py-2 text-sm font-medium text-red-600">{loadError}</p>}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 px-4 py-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                        <DollarSign className="w-5 h-5 text-green-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Today's Earnings</p>
                        <p className="font-bold text-lg">UGX {stats.todayEarnings.toLocaleString()}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <TrendingUp className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Trips Completed</p>
                        <p className="font-bold text-lg">{stats.completedTrips}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {currentOrder ? (
                <div className="px-4">
                  <Card className="border-2 border-zetu-orange">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-4">
                        <Badge className="bg-zetu-orange">Active Delivery</Badge>
                        <span className="text-sm text-gray-500">{currentOrder.id}</span>
                      </div>

                      <div className="flex items-start space-x-3 mb-4">
                        <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <MapPin className="w-4 h-4 text-green-600" />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs text-gray-500">Pickup from</p>
                          <p className="font-semibold">{currentOrder.restaurant}</p>
                          <p className="text-sm text-gray-500">{currentOrder.pickup}</p>
                        </div>
                      </div>

                      <div className="flex items-start space-x-3 mb-4">
                        <div className="w-8 h-8 bg-zetu-orange/10 rounded-full flex items-center justify-center flex-shrink-0">
                          <Navigation className="w-4 h-4 text-zetu-orange" />
                        </div>
                        <div className="flex-1">
                          <p className="text-xs text-gray-500">Deliver to</p>
                          <p className="font-semibold">{currentOrder.dropoff}</p>
                        </div>
                      </div>

                      <div className="flex space-x-3">
                        <Button variant="outline" className="flex-1">
                          <Phone className="w-4 h-4 mr-2" />
                          Call
                        </Button>
                        <Button variant="outline" className="flex-1">
                          <MessageSquare className="w-4 h-4 mr-2" />
                          Chat
                        </Button>
                        <Button
                          className="flex-1 bg-zetu-orange"
                          onClick={() => completeOrder(currentOrder?.rawId)}
                        >
                          Complete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="px-4 space-y-4">
                  <h3 className="font-semibold text-lg">Available Orders</h3>
                  {availableOrders.length === 0 && (
                    <Card>
                      <CardContent className="p-5">
                        <p className="text-sm text-gray-500">No available orders right now. Keep your status online and check back shortly.</p>
                      </CardContent>
                    </Card>
                  )}
                  {availableOrders.map((order) => (
                    <Card key={order.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <p className="font-semibold">{order.restaurant}</p>
                            <p className="text-xs text-gray-500">{order.id}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-zetu-orange">{order.earnings}</p>
                            <p className="text-xs text-gray-500">{order.distance ?? `${order.items} item(s)`}</p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-4 text-sm text-gray-500 mb-4">
                          <span className="flex items-center">
                            <MapPin className="w-4 h-4 mr-1" />
                            Pickup
                          </span>
                          <ChevronRight className="w-4 h-4" />
                          <span className="flex items-center">
                            <Navigation className="w-4 h-4 mr-1" />
                            {order.dropoff}
                          </span>
                        </div>

                        <Button
                          className="w-full bg-zetu-orange"
                          onClick={() => acceptOrder(order)}
                        >
                          Accept Order
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'earnings' && (
            <div className="px-4 space-y-4">
              <Card>
                <CardContent className="p-6">
                  <p className="text-sm text-gray-500">Total Earnings (This Week)</p>
                  <p className="text-3xl font-bold mt-1">UGX {stats.weeklyTotal.toLocaleString()}</p>
                  <div className="flex items-center mt-2">
                    <span className="text-gray-500 text-sm">Based on delivered trips in the past 7 days</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <h3 className="font-semibold mb-4">Weekly Overview</h3>
                  {weeklyEarnings.length === 0 ? (
                    <p className="text-sm text-gray-500">No weekly earnings data yet.</p>
                  ) : (
                    <div className="rounded-xl border border-gray-200 bg-white p-3">
                      <div className="h-36">
                        <svg viewBox="0 0 100 64" className="w-full h-full" aria-label="Weekly earnings line chart">
                          {weeklyYAxisTicks.map((tick) => (
                            <g key={`mobile-grid-${tick.ratio}`}>
                              <line x1={chartLeft} y1={tick.y} x2={chartRight} y2={tick.y} stroke="#E5E7EB" strokeWidth="0.8" />
                              <text x={chartLeft - 1} y={tick.y + 1} textAnchor="end" fontSize="2.6" fill="#6B7280">
                                {tick.label}
                              </text>
                            </g>
                          ))}
                          <line x1={chartLeft} y1={chartTop} x2={chartLeft} y2={chartBottom} stroke="#9CA3AF" strokeWidth="1" />
                          <line x1={chartLeft} y1={chartBottom} x2={chartRight} y2={chartBottom} stroke="#9CA3AF" strokeWidth="1" />
                          {weeklyLinePoints && (
                            <polyline
                              fill="none"
                              stroke="#F97316"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={weeklyLinePoints}
                            />
                          )}
                          {weeklyChartPoints.map((point, index) => {
                            const day = weeklyEarnings[index];
                            return <circle key={`${day.day}-${index}`} cx={point.x} cy={point.y} r="1.7" fill="#EA580C" />;
                          })}
                          {weeklyChartPoints.map((point, index) => {
                            const day = weeklyEarnings[index];
                            return (
                              <text
                                key={`${day.day}-x-mobile-${index}`}
                                x={point.x}
                                y={chartBottom + 6}
                                textAnchor="middle"
                                fontSize="2.6"
                                fill="#6B7280"
                              >
                                {day.day}
                              </text>
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="grid grid-cols-2 gap-3">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <Clock className="w-5 h-5 text-gray-400" />
                      <div>
                        <p className="text-xs text-gray-500">Online Hours</p>
                        <p className="font-semibold">{stats.onlineHours === null ? '--' : `${stats.onlineHours}h`}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <Wallet className="w-5 h-5 text-gray-400" />
                      <div>
                        <p className="text-xs text-gray-500">Balance</p>
                        <p className="font-semibold">UGX {stats.currentBalance.toLocaleString()}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </main>

        <nav className="fixed bottom-0 left-0 right-0 bg-white border-t">
          <div className="flex items-center justify-around px-2 py-3">
            <button
              onClick={() => setActiveTab('orders')}
              className={`relative flex flex-col items-center p-2 rounded-lg ${
                activeTab === 'orders' ? 'text-zetu-orange' : 'text-gray-400'
              }`}
            >
              <MapPin className="w-6 h-6" />
              <span className="text-xs mt-1">Orders</span>
              {unreadNotificationCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[1.1rem] h-[1.1rem] px-1 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">
                  {unreadNotificationCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('earnings')}
              className={`flex flex-col items-center p-2 rounded-lg ${
                activeTab === 'earnings' ? 'text-zetu-orange' : 'text-gray-400'
              }`}
            >
              <DollarSign className="w-6 h-6" />
              <span className="text-xs mt-1">Earnings</span>
            </button>
            <button className="flex flex-col items-center p-2 rounded-lg text-gray-400">
              <Calendar className="w-6 h-6" />
              <span className="text-xs mt-1">Schedule</span>
            </button>
            <button className="flex flex-col items-center p-2 rounded-lg text-gray-400">
              <Menu className="w-6 h-6" />
              <span className="text-xs mt-1">More</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Desktop Interface */}
      <div className="hidden md:flex min-h-screen pt-20">
        <aside className="w-72 bg-white border-r border-gray-200 p-6">
          <Button variant="outline" className="w-full justify-start" onClick={onBack}>
            <ChevronRight className="w-4 h-4 rotate-180 mr-2" />
            Logout
          </Button>

          <div className="mt-6 rounded-2xl bg-gradient-to-br from-zetu-black to-gray-900 text-white p-5">
            <p className="text-xs uppercase tracking-wide text-gray-300">Rider Portal</p>
            <h2 className="font-display text-2xl font-bold mt-2">{riderName}</h2>
            <p className="text-sm text-gray-300 mt-1">
              {vehicleType ?? 'Vehicle not set'} • Rating {stats.rating.toFixed(1)}
            </p>
            <button
              onClick={toggleOnline}
              className={`mt-4 inline-flex items-center space-x-2 px-4 py-2 rounded-full text-sm font-medium ${
                isOnline ? 'bg-green-500 text-white' : 'bg-gray-600 text-gray-200'
              }`}
            >
              <Power className="w-4 h-4" />
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </button>
          </div>

          <nav className="mt-6 space-y-2">
            <button
              onClick={() => setActiveTab('orders')}
              className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 font-medium ${
                activeTab === 'orders'
                  ? 'bg-zetu-orange text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <LayoutDashboard className="w-5 h-5" />
              Orders Board
              {unreadNotificationCount > 0 && (
                <span className="ml-auto min-w-[1.2rem] h-[1.2rem] px-1 bg-red-500 text-white text-[11px] rounded-full flex items-center justify-center">
                  {unreadNotificationCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('earnings')}
              className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 font-medium ${
                activeTab === 'earnings'
                  ? 'bg-zetu-orange text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              <LineChart className="w-5 h-5" />
              Earnings
            </button>
            <button className="w-full flex items-center gap-3 rounded-xl px-4 py-3 font-medium text-gray-700 hover:bg-gray-100">
              <ListChecks className="w-5 h-5" />
              Schedule
            </button>
          </nav>
        </aside>

        <main className="flex-1 p-8 lg:p-10 space-y-6">
          <header className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Rider Dashboard</p>
              <h1 className="font-display text-3xl font-bold text-gray-900">
                {activeTab === 'orders' ? 'Live Orders' : 'Earnings Overview'}
              </h1>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={openNotifications}
                className="relative p-2 rounded-full border border-gray-200 bg-white hover:bg-gray-50"
                aria-label="View rider notifications"
              >
                <Bell className="w-5 h-5 text-gray-700" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[1.1rem] h-[1.1rem] px-1 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>
              <div className="text-right">
                <p className="text-sm text-gray-500">Today's Earnings</p>
                <p className="text-2xl font-bold text-zetu-orange">UGX {stats.todayEarnings.toLocaleString()}</p>
              </div>
            </div>
          </header>

          {activeTab === 'orders' && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-5 flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">Trips Completed</p>
                      <p className="text-2xl font-bold text-gray-900 mt-1">{stats.completedTrips}</p>
                    </div>
                    <TrendingUp className="w-6 h-6 text-green-600" />
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-5 flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">Online Hours</p>
                      <p className="text-2xl font-bold text-gray-900 mt-1">{stats.onlineHours === null ? '--' : `${stats.onlineHours}h`}</p>
                    </div>
                    <Clock className="w-6 h-6 text-blue-600" />
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-5 flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">Wallet Balance</p>
                      <p className="text-2xl font-bold text-gray-900 mt-1">UGX {stats.currentBalance.toLocaleString()}</p>
                    </div>
                    <Wallet className="w-6 h-6 text-zetu-orange" />
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <section className="xl:col-span-2 space-y-4">
                  {currentOrder ? (
                    <Card className="border-2 border-zetu-orange">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between mb-4">
                          <Badge className="bg-zetu-orange">Active Delivery</Badge>
                          <span className="text-sm text-gray-500">{currentOrder.id}</span>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl bg-gray-50">
                            <p className="text-xs text-gray-500">Pickup from</p>
                            <p className="font-semibold mt-1">{currentOrder.restaurant}</p>
                            <p className="text-sm text-gray-500">{currentOrder.pickup}</p>
                          </div>
                          <div className="p-4 rounded-xl bg-gray-50">
                            <p className="text-xs text-gray-500">Deliver to</p>
                            <p className="font-semibold mt-1">{currentOrder.dropoff}</p>
                          </div>
                        </div>
                        <div className="flex space-x-3 mt-5">
                          <Button variant="outline" className="flex-1">
                            <Phone className="w-4 h-4 mr-2" />
                            Call
                          </Button>
                          <Button variant="outline" className="flex-1">
                            <MessageSquare className="w-4 h-4 mr-2" />
                            Chat
                          </Button>
                          <Button className="flex-1 bg-zetu-orange" onClick={() => completeOrder(currentOrder?.rawId)}>
                            Complete
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ) : (
                    <>
                      {availableOrders.length === 0 && (
                        <Card>
                          <CardContent className="p-5">
                            <p className="text-sm text-gray-500">No available orders right now. Keep your status online and check back shortly.</p>
                          </CardContent>
                        </Card>
                      )}
                      {availableOrders.map((order) => (
                        <Card key={order.id} className="hover:shadow-md transition-shadow">
                          <CardContent className="p-5">
                            <div className="flex items-start justify-between mb-4">
                              <div>
                                <p className="font-semibold text-lg">{order.restaurant}</p>
                                <p className="text-sm text-gray-500">{order.id}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-zetu-orange">{order.earnings}</p>
                                <p className="text-xs text-gray-500">{order.distance ?? `${order.items} item(s)`}</p>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm mb-4">
                              <div className="rounded-xl bg-gray-50 p-3">
                                <p className="text-gray-500">Pickup</p>
                                <p className="font-medium text-gray-900 mt-1">{order.pickup}</p>
                              </div>
                              <div className="rounded-xl bg-gray-50 p-3">
                                <p className="text-gray-500">Dropoff</p>
                                <p className="font-medium text-gray-900 mt-1">{order.dropoff}</p>
                              </div>
                            </div>
                            <Button className="bg-zetu-orange" onClick={() => acceptOrder(order)}>
                              Accept Order
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </>
                  )}
                </section>

                <aside>
                  <Card>
                    <CardContent className="p-5">
                      <h3 className="font-semibold text-gray-900">Today at a Glance</h3>
                      <div className="mt-4 space-y-3 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500">Status</span>
                          <span className={`font-medium ${isOnline ? 'text-green-600' : 'text-gray-500'}`}>
                            {isOnline ? 'Online' : 'Offline'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500">Available Orders</span>
                          <span className="font-medium text-gray-900">{availableOrders.length}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500">Bike Type</span>
                          <span className="font-medium text-gray-900 inline-flex items-center gap-1">
                            <Bike className="w-4 h-4" />
                            {vehicleType ?? 'Not set'}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </aside>
              </div>
            </>
          )}

          {activeTab === 'earnings' && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              <section className="xl:col-span-2 space-y-4">
                <Card>
                  <CardContent className="p-6">
                    <p className="text-sm text-gray-500">Total Earnings (This Week)</p>
                    <p className="text-4xl font-bold mt-1">UGX {stats.weeklyTotal.toLocaleString()}</p>
                    <div className="flex items-center mt-2">
                      <span className="text-gray-500 text-sm">Based on delivered trips in the past 7 days</span>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <h3 className="font-semibold mb-5">Weekly Overview</h3>
                    {weeklyEarnings.length === 0 ? (
                      <p className="text-sm text-gray-500">No weekly earnings data yet.</p>
                    ) : (
                      <div className="rounded-2xl border border-gray-200 bg-white p-4">
                        <div className="h-44">
                          <svg viewBox="0 0 100 64" className="w-full h-full" aria-label="Weekly earnings line chart">
                            {weeklyYAxisTicks.map((tick) => (
                              <g key={`desktop-grid-${tick.ratio}`}>
                                <line x1={chartLeft} y1={tick.y} x2={chartRight} y2={tick.y} stroke="#E5E7EB" strokeWidth="0.8" />
                                <text x={chartLeft - 1} y={tick.y + 1} textAnchor="end" fontSize="2.6" fill="#6B7280">
                                  {tick.label}
                                </text>
                              </g>
                            ))}
                            <line x1={chartLeft} y1={chartTop} x2={chartLeft} y2={chartBottom} stroke="#9CA3AF" strokeWidth="1" />
                            <line x1={chartLeft} y1={chartBottom} x2={chartRight} y2={chartBottom} stroke="#9CA3AF" strokeWidth="1" />
                            {weeklyLinePoints && (
                              <polyline
                                fill="none"
                                stroke="#F97316"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                points={weeklyLinePoints}
                              />
                            )}
                            {weeklyChartPoints.map((point, index) => {
                              const day = weeklyEarnings[index];
                              return <circle key={`${day.day}-desktop-${index}`} cx={point.x} cy={point.y} r="1.8" fill="#EA580C" />;
                            })}
                            {weeklyChartPoints.map((point, index) => {
                              const day = weeklyEarnings[index];
                              return (
                                <text
                                  key={`${day.day}-x-desktop-${index}`}
                                  x={point.x}
                                  y={chartBottom + 6}
                                  textAnchor="middle"
                                  fontSize="2.6"
                                  fill="#6B7280"
                                >
                                  {day.day}
                                </text>
                              );
                            })}
                          </svg>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </section>

              <aside className="space-y-4">
                <Card>
                  <CardContent className="p-5">
                    <p className="text-sm text-gray-500">Online Hours</p>
                    <p className="text-2xl font-bold mt-1">{stats.onlineHours === null ? '--' : `${stats.onlineHours}h`}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-5">
                    <p className="text-sm text-gray-500">Current Balance</p>
                    <p className="text-2xl font-bold mt-1">UGX {stats.currentBalance.toLocaleString()}</p>
                  </CardContent>
                </Card>
              </aside>
            </div>
          )}
        </main>

        {isNotificationsOpen && (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setIsNotificationsOpen(false)}>
            <div className="w-full max-w-lg bg-white rounded-2xl border border-gray-200 shadow-xl max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="px-4 py-3 border-b flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Delivery Notifications</h3>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={markAllRiderNotificationsRead} disabled={deliveryNotifications.length === 0 || unreadNotificationCount === 0}>
                    Mark all as read
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setIsNotificationsOpen(false)}>Close</Button>
                </div>
              </div>
              <div className="p-4 space-y-3">
                {deliveryNotifications.length === 0 && <p className="text-sm text-gray-500">No active delivery notifications.</p>}
                {deliveryNotifications.map((item) => (
                  <div key={item.id} className={`rounded-xl border p-3 ${seenNotificationIds.includes(item.id) ? 'border-gray-200 bg-gray-50' : 'border-zetu-orange bg-orange-50/40'}`}>
                    <p className="text-sm font-medium text-gray-900">{item.message}</p>
                    <p className="text-xs text-gray-500 mt-1">{item.orderId}</p>
                    {!seenNotificationIds.includes(item.id) && (
                      <Button size="sm" variant="outline" className="mt-2" onClick={() => markRiderNotificationRead(item.id)}>
                        Mark as read
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RiderInterface;
