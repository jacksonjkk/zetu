import { useEffect, useState } from 'react';
import { 
  Search, 
  MapPin, 
  Star, 
  Clock, 
  ShoppingBag, 
  Heart, 
  Filter,
  LayoutDashboard,
  Bell,
  CreditCard,
  Package,
  ChevronRight,
  Home,
  User,
  History,
  UtensilsCrossed,
  Sunrise,
  Sun,
  Moon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api';
import { toast } from 'sonner';

interface StudentInterfaceProps {
  onBack: () => void;
  openCartOnLoad?: boolean;
  onCartOpened?: () => void;
}

interface RestaurantCard {
  id: string;
  name: string;
  image: string;
  rating: number | null;
  reviews: number | null;
  time: string | null;
  delivery: string | null;
  minOrder: string | null;
  tags: string[];
  cuisine: string;
}

interface RecentOrder {
  id: string;
  vendorId: string;
  vendorName: string;
  status: string;
  total: number;
  createdAt: string;
}

type OrderFilter = 'all' | 'active' | 'delivered' | 'cancelled';
type CheckoutMode = 'delivery' | 'pickup';
type CheckoutPaymentMethod = 'mobile_money' | 'card' | 'cash_on_delivery';

interface PaymentTransaction {
  id: string;
  vendorName: string;
  amount: number;
  paymentStatus: 'unpaid' | 'paid' | 'refunded';
  orderStatus: string;
  createdAt: string;
}

interface StudentNotification {
  id: string;
  orderId: string;
  type: 'rider_picked_up' | 'delivery_completed';
  message: string;
  createdAt: string;
  canRate: boolean;
}

interface VendorMenuItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  image: string;
  price: string;
  priceValue: number;
  foodOptions: string[];
}

interface CartItem {
  id: string;
  vendorId: string;
  vendorName: string;
  menuItemId: string;
  name: string;
  image: string;
  priceValue: number;
  quantity: number;
  selectedOptions: string[];
}

const StudentInterface = ({ onBack, openCartOnLoad = false, onCartOpened }: StudentInterfaceProps) => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoadingRestaurants, setIsLoadingRestaurants] = useState(false);
  const [restaurantError, setRestaurantError] = useState<string | null>(null);
  const [selectedRestaurant, setSelectedRestaurant] = useState<RestaurantCard | null>(null);
  const [isLoadingVendorMenu, setIsLoadingVendorMenu] = useState(false);
  const [vendorMenuError, setVendorMenuError] = useState<string | null>(null);
  const [vendorMenuItems, setVendorMenuItems] = useState<VendorMenuItem[]>([]);
  const [selectedFoodOptionByItem, setSelectedFoodOptionByItem] = useState<Record<string, string[]>>({});
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isPaymentsOpen, setIsPaymentsOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isRatingOpen, setIsRatingOpen] = useState(false);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [checkoutMode, setCheckoutMode] = useState<CheckoutMode>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('University Hostel Block A');
  const [pickupStation, setPickupStation] = useState('Main Gate Pickup Station');
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>('mobile_money');
  const [studentName, setStudentName] = useState('Student');
  const [studentUserId, setStudentUserId] = useState<string | null>(null);
  const [studentEmail, setStudentEmail] = useState<string | null>(null);
  const [studentPhone, setStudentPhone] = useState<string | null>(null);
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [isLoadingRecentOrders, setIsLoadingRecentOrders] = useState(false);
  const [recentOrdersError, setRecentOrdersError] = useState<string | null>(null);
  const [isLoadingPayments, setIsLoadingPayments] = useState(false);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [paymentsSummary, setPaymentsSummary] = useState({
    totalPaid: 0,
    pendingAmount: 0,
    refundedAmount: 0,
    unpaidOrders: 0,
  });
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransaction[]>([]);
  const [notifications, setNotifications] = useState<StudentNotification[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [seenNotificationIds, setSeenNotificationIds] = useState<string[]>([]);
  const [ratingOrderId, setRatingOrderId] = useState<string | null>(null);
  const [riderRating, setRiderRating] = useState(5);
  const [deliveryRating, setDeliveryRating] = useState(5);
  const [ratingComment, setRatingComment] = useState('');

  const categories = [
    { id: 'all', name: 'All', icon: UtensilsCrossed },
    { id: 'breakfast', name: 'Breakfast', icon: Sunrise },
    { id: 'lunch', name: 'Lunch', icon: Sun },
    { id: 'supper', name: 'Supper', icon: Moon },
  ];

  const [restaurants, setRestaurants] = useState<RestaurantCard[]>([]);
  const studentSeenStorageKey = studentUserId ? `zetu.student.seenNotifications.${studentUserId}` : null;

  const loadServerCart = async () => {
    try {
      const res = await apiGet<{ items: CartItem[] }>('/api/cart');
      setCartItems(res.items ?? []);
    } catch {
      // Keep UI usable even if cart sync temporarily fails.
    }
  };

  useEffect(() => {
    loadServerCart();
  }, []);

  useEffect(() => {
    try {
      if (!studentSeenStorageKey) {
        setSeenNotificationIds([]);
        return;
      }

      const raw = localStorage.getItem(studentSeenStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setSeenNotificationIds(parsed.filter((value) => typeof value === 'string'));
      }
    } catch {
      // Ignore invalid persisted notification state.
    }
  }, [studentSeenStorageKey]);

  useEffect(() => {
    if (!studentSeenStorageKey) return;
    localStorage.setItem(studentSeenStorageKey, JSON.stringify(seenNotificationIds));
  }, [seenNotificationIds, studentSeenStorageKey]);

  useEffect(() => {
    if (!openCartOnLoad) return;

    setIsCartOpen(true);
    onCartOpened?.();
  }, [openCartOnLoad, onCartOpened]);

  useEffect(() => {
    apiGet<{ user: { id: string; role: string; fullName?: string | null; email?: string | null; phone?: string | null } }>('/api/auth/session')
      .then((res) => {
        setStudentUserId(res.user.id ?? null);
        const resolvedName = res.user.fullName?.trim();
        if (resolvedName) {
          setStudentName(resolvedName);
        }
        setStudentEmail(res.user.email?.trim() || null);
        setStudentPhone(res.user.phone?.trim() || null);
      })
      .catch(() => {
        // Name is optional UI context; keep a generic fallback label.
      });
  }, []);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      setIsLoadingRecentOrders(true);
      setRecentOrdersError(null);

      try {
        const res = await apiGet<{ recentOrders: RecentOrder[] }>('/api/orders/mine');
        if (!cancelled) {
          setRecentOrders(Array.isArray(res.recentOrders) ? res.recentOrders : []);
        }
      } catch (error) {
        if (!cancelled) {
          setRecentOrdersError(error instanceof Error ? error.message : 'Failed to load recent orders');
          setRecentOrders([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingRecentOrders(false);
        }
      }
    };

    run();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const run = async () => {
      setIsLoadingRestaurants(true);
      setRestaurantError(null);

      try {
        const query = new URLSearchParams();
        if (selectedCategory && selectedCategory !== 'all') {
          query.set('category', selectedCategory);
        }
        if (searchTerm.trim()) {
          query.set('q', searchTerm.trim());
        }

        const suffix = query.toString() ? `?${query.toString()}` : '';
        const res = await apiGet<{ restaurants: RestaurantCard[] }>(`/api/student/restaurants${suffix}`);
        if (!controller.signal.aborted) {
          setRestaurants(Array.isArray(res.restaurants) ? res.restaurants : []);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setRestaurantError(error instanceof Error ? error.message : 'Failed to load restaurants');
          setRestaurants([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingRestaurants(false);
        }
      }
    };

    run();

    return () => controller.abort();
  }, [selectedCategory, searchTerm]);

  const filteredRestaurants = selectedCategory === 'all'
    ? restaurants
    : restaurants.filter((r) => r.cuisine === selectedCategory);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cartItems.reduce((sum, item) => sum + item.priceValue * item.quantity, 0);
  const totalSelectedFoodChoices = Object.values(selectedFoodOptionByItem).reduce(
    (sum, selected) => sum + selected.length,
    0,
  );

  const isActiveOrderStatus = (status: string) =>
    ['pending', 'preparing', 'ready', 'picked_up', 'in_transit'].includes(status);

  const filteredRecentOrders = recentOrders.filter((order) => {
    if (orderFilter === 'all') return true;
    if (orderFilter === 'active') return isActiveOrderStatus(order.status);
    if (orderFilter === 'delivered') return order.status === 'delivered';
    if (orderFilter === 'cancelled') return order.status === 'cancelled';
    return true;
  });
  const activeOrdersCount = recentOrders.filter((order) => isActiveOrderStatus(order.status)).length;
  const unreadNotificationsCount = notifications.filter((item) => !seenNotificationIds.includes(item.id)).length;
  const markStudentNotificationRead = (notificationId: string) => {
    setSeenNotificationIds((current) => (current.includes(notificationId) ? current : [...current, notificationId]));
  };

  const markAllStudentNotificationsRead = () => {
    setSeenNotificationIds((current) => Array.from(new Set([...current, ...notifications.map((item) => item.id)])));
  };

  const formatOrderDate = (value: string) =>
    new Date(value).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

  const loadPayments = async () => {
    setIsLoadingPayments(true);
    setPaymentsError(null);

    try {
      const res = await apiGet<{
        summary: {
          totalPaid: number;
          pendingAmount: number;
          refundedAmount: number;
          unpaidOrders: number;
        };
        transactions: PaymentTransaction[];
      }>('/api/orders/payments');

      setPaymentsSummary({
        totalPaid: Number(res.summary?.totalPaid ?? 0),
        pendingAmount: Number(res.summary?.pendingAmount ?? 0),
        refundedAmount: Number(res.summary?.refundedAmount ?? 0),
        unpaidOrders: Number(res.summary?.unpaidOrders ?? 0),
      });
      setPaymentTransactions(Array.isArray(res.transactions) ? res.transactions : []);
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : 'Failed to load payments');
      setPaymentTransactions([]);
    } finally {
      setIsLoadingPayments(false);
    }
  };

  const loadRecentOrders = async () => {
    setIsLoadingRecentOrders(true);
    setRecentOrdersError(null);

    try {
      const res = await apiGet<{ recentOrders: RecentOrder[] }>('/api/orders/mine');
      setRecentOrders(Array.isArray(res.recentOrders) ? res.recentOrders : []);
    } catch (error) {
      setRecentOrdersError(error instanceof Error ? error.message : 'Failed to load recent orders');
      setRecentOrders([]);
    } finally {
      setIsLoadingRecentOrders(false);
    }
  };

  const loadNotifications = async (silent = false) => {
    if (!silent) {
      setIsLoadingNotifications(true);
      setNotificationsError(null);
    }

    try {
      const res = await apiGet<{ notifications: StudentNotification[] }>('/api/orders/notifications');
      setNotifications(Array.isArray(res.notifications) ? res.notifications : []);
    } catch (error) {
      if (!silent) {
        setNotificationsError(error instanceof Error ? error.message : 'Failed to load notifications');
      }
      if (!silent) {
        setNotifications([]);
      }
    } finally {
      if (!silent) {
        setIsLoadingNotifications(false);
      }
    }
  };

  const submitDeliveryRating = async () => {
    if (!ratingOrderId) {
      toast.error('No delivery selected for rating.');
      return;
    }

    try {
      await apiPost(`/api/orders/${ratingOrderId}/rate`, {
        riderRating,
        deliveryRating,
        comment: ratingComment.trim() || null,
      });

      toast.success('Thanks! Your delivery rating was submitted.');
      setIsRatingOpen(false);
      setRatingOrderId(null);
      setRatingComment('');
      setRiderRating(5);
      setDeliveryRating(5);
      await loadNotifications();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to submit rating');
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      loadNotifications(true);
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, []);

  const addToCart = (item: VendorMenuItem) => {
    if (!selectedRestaurant) return;

    const selectedOptions = (selectedFoodOptionByItem[item.id] ?? []).slice().sort();

    if (item.foodOptions.length > 0 && selectedOptions.length === 0) {
      toast.error('Select at least one food option for this sauce.');
      return;
    }

    if (cartItems.length > 0 && cartItems[0].vendorId !== selectedRestaurant.id) {
      toast.error('Your cart has items from another vendor. Checkout first.');
      return;
    }

    apiPost<{ items: CartItem[] }>('/api/cart/items', {
      menuItemId: item.id,
      quantity: 1,
      selectedOptions,
    })
      .then((res) => {
        setCartItems(res.items ?? []);
        toast.success('Added to cart.');
      })
      .catch((error) => {
        toast.error(error instanceof Error ? error.message : 'Failed to add to cart');
      });
  };

  const beginCheckout = () => {
    if (cartItems.length === 0) {
      toast.error('Your cart is empty.');
      return;
    }

    setIsCheckoutOpen(true);
  };

  const checkoutCart = async () => {
    if (cartItems.length === 0) {
      toast.error('Your cart is empty.');
      return;
    }

    const resolvedDeliveryAddress =
      checkoutMode === 'delivery'
        ? deliveryAddress.trim()
        : `Pickup Station: ${pickupStation.trim()}`;

    if (!resolvedDeliveryAddress) {
      toast.error(checkoutMode === 'delivery' ? 'Enter delivery address.' : 'Select a pickup station.');
      return;
    }

    setIsSubmittingOrder(true);
    try {
      const created = await apiPost<{ order: { id: string } }>('/api/orders', {
        vendorId: cartItems[0].vendorId,
        deliveryAddress: resolvedDeliveryAddress,
        note: `Checkout mode: ${checkoutMode}; payment: ${paymentMethod}`,
        items: cartItems.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          selectedOptions: item.selectedOptions,
        })),
      });

      await apiPost(`/api/orders/${created.order.id}/pay`, {
        paymentMethod,
      });

      toast.success('Payment confirmed and order placed successfully.');
      await apiDelete('/api/cart');
      setCartItems([]);
      await loadRecentOrders();
      await loadPayments();
      await loadNotifications();
      closeVendorMenu();
      setIsCartOpen(false);
      setIsCheckoutOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to place order');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const updateCartItemQuantity = (key: string, nextQuantity: number) => {
    const cartItemId = key;

    if (nextQuantity <= 0) {
      apiDelete<{ items: CartItem[] }>(`/api/cart/items/${cartItemId}`)
        .then((res) => setCartItems(res.items ?? []))
        .catch((error) => toast.error(error instanceof Error ? error.message : 'Failed to update cart'));
      return;
    }

    apiPatch<{ items: CartItem[] }>(`/api/cart/items/${cartItemId}`, { quantity: nextQuantity })
      .then((res) => setCartItems(res.items ?? []))
      .catch((error) => toast.error(error instanceof Error ? error.message : 'Failed to update cart'));
  };

  const removeCartItem = (key: string) => {
    apiDelete<{ items: CartItem[] }>(`/api/cart/items/${key}`)
      .then((res) => setCartItems(res.items ?? []))
      .catch((error) => toast.error(error instanceof Error ? error.message : 'Failed to remove item'));
  };

  const openVendorMenu = async (restaurant: RestaurantCard) => {
    setSelectedRestaurant(restaurant);
    setIsLoadingVendorMenu(true);
    setVendorMenuError(null);
    setSelectedFoodOptionByItem({});

    try {
      const query = new URLSearchParams({ vendorId: restaurant.id, onlyAvailable: 'true' });
      if (selectedCategory !== 'all') {
        query.set('category', selectedCategory);
      }

      const res = await apiGet<{
        items: Array<{
          id: string;
          name: string;
          description: string | null;
          category: string | null;
          image_url: string | null;
          price: number;
          food_options?: string[] | null;
        }>;
      }>(`/api/menu?${query.toString()}`);

      const items: VendorMenuItem[] = (res.items ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        category: item.category,
        image: item.image_url || '/vendor-1.jpg',
        price: `UGX ${Number(item.price).toLocaleString()}`,
        priceValue: Number(item.price),
        foodOptions: item.food_options ?? [],
      }));

      setVendorMenuItems(items);
    } catch (error) {
      setVendorMenuError(error instanceof Error ? error.message : 'Failed to load vendor menu');
      setVendorMenuItems([]);
    } finally {
      setIsLoadingVendorMenu(false);
    }
  };

  const closeVendorMenu = () => {
    setSelectedRestaurant(null);
    setVendorMenuItems([]);
    setVendorMenuError(null);
    setSelectedFoodOptionByItem({});
  };

  const toggleFoodOption = (menuItemId: string, option: string) => {
    setSelectedFoodOptionByItem((current) => {
      const existing = current[menuItemId] ?? [];
      const hasOption = existing.includes(option);

      if (hasOption) {
        const next = existing.filter((value) => value !== option);
        if (next.length === 0) {
          const { [menuItemId]: _removed, ...rest } = current;
          return rest;
        }
        return { ...current, [menuItemId]: next };
      }

      return { ...current, [menuItemId]: [...existing, option] };
    });
  };

  const renderVendorMenuOverlay = () => {
    if (!selectedRestaurant) return null;

    return (
      <div className="fixed inset-0 z-[70] bg-black/50 md:backdrop-blur-sm flex items-end md:items-center justify-center md:p-8 overflow-hidden">
        <div className="h-[calc(100vh-4rem)] md:h-[85vh] md:max-h-[85vh] w-full md:max-w-4xl rounded-t-3xl md:rounded-2xl bg-white shadow-xl flex flex-col overflow-hidden">
          <div className="md:hidden flex justify-center pt-2 pb-1 bg-white">
            <span className="h-1.5 w-14 rounded-full bg-gray-300" />
          </div>

          <div className="sticky top-0 z-10 border-b bg-white/95 px-4 py-4 md:px-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">Vendor Menu</p>
                <h3 className="font-display text-xl font-bold text-gray-900">{selectedRestaurant.name}</h3>
              </div>
              <Button variant="outline" onClick={closeVendorMenu}>Close</Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-28 md:pb-6">
            {isLoadingVendorMenu && <p className="text-sm text-gray-500">Loading meals...</p>}
            {vendorMenuError && <p className="text-sm text-red-600">{vendorMenuError}</p>}
            {!isLoadingVendorMenu && !vendorMenuError && vendorMenuItems.length === 0 && (
              <p className="text-sm text-gray-500">No meals posted yet for this vendor.</p>
            )}

            <div className="space-y-4">
              {vendorMenuItems.map((item) => (
                <article key={item.id} className="rounded-xl border border-gray-200 p-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <img src={item.image} alt={item.name} className="h-40 w-full sm:h-24 sm:w-24 rounded-lg object-cover" />
                    <div className="flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-semibold text-gray-900">{item.name}</h4>
                          <p className="text-xs text-gray-500 capitalize">{item.category ?? 'General'}</p>
                        </div>
                        <p className="font-semibold text-zetu-orange">{item.price}</p>
                      </div>

                      {item.description && <p className="mt-2 text-sm text-gray-600">{item.description}</p>}

                      {item.foodOptions.length > 0 && (
                        <div className="mt-3">
                          <p className="text-xs font-medium text-gray-700">Choose foods with this sauce (multiple allowed):</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {item.foodOptions.map((option) => {
                              const selected = (selectedFoodOptionByItem[item.id] ?? []).includes(option);
                              return (
                                <button
                                  key={option}
                                  type="button"
                                  onClick={() => toggleFoodOption(item.id, option)}
                                  className={`rounded-full border px-3 py-2 text-xs ${
                                    selected
                                      ? 'border-zetu-orange bg-zetu-orange text-white'
                                      : 'border-gray-300 bg-white text-gray-700 hover:border-zetu-orange'
                                  }`}
                                >
                                  {option}
                                </button>
                              );
                            })}
                          </div>
                          {(selectedFoodOptionByItem[item.id] ?? []).length > 0 && (
                            <p className="mt-2 text-xs text-zetu-orange">
                              Selected: {(selectedFoodOptionByItem[item.id] ?? []).join(', ')}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="mt-3">
                        <Button
                          size="sm"
                          className="w-full sm:w-auto bg-zetu-orange hover:bg-zetu-orange/90"
                          onClick={() => addToCart(item)}
                        >
                          Add to Cart
                        </Button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="md:hidden border-t bg-white px-4 py-3">
            <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
              <span>Selected food choices</span>
              <span className="font-semibold text-gray-900">{totalSelectedFoodChoices}</span>
            </div>
            <Button
              className="w-full bg-zetu-orange hover:bg-zetu-orange/90"
              disabled={cartItems.length === 0}
              onClick={() => {
                setIsCartOpen(true);
                closeVendorMenu();
              }}
            >
              {`View Cart & Checkout${cartItems.length > 0 ? ` (${cartItems.length})` : ''}`}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const renderCartOverlay = () => {
    if (!isCartOpen) return null;

    return (
      <div className="fixed inset-0 z-[80] bg-black/50 flex items-end md:items-center justify-center md:p-8 overflow-hidden">
        <div className="h-[100dvh] md:h-[85vh] md:max-h-[85vh] w-full md:max-w-3xl rounded-none md:rounded-2xl bg-white shadow-xl flex flex-col overflow-hidden">
          <div className="md:hidden flex justify-center pt-2 pb-1 bg-white">
            <span className="h-1.5 w-14 rounded-full bg-gray-300" />
          </div>

          <div className="sticky top-0 z-10 border-b bg-white/95 px-4 py-3 md:px-6 md:py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">Your Cart</p>
                <h3 className="font-display text-xl font-bold text-gray-900">{cartCount} item(s)</h3>
              </div>
              <Button variant="outline" onClick={() => setIsCartOpen(false)}>Close</Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-36 md:pb-6">
            {cartItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
                Your cart is empty. Add meals from a vendor menu.
              </div>
            ) : (
              <div className="space-y-4">
                {cartItems.map((item) => (
                  <article key={item.id} className="rounded-xl border border-gray-200 p-3 md:p-4 overflow-hidden">
                    <div className="flex gap-3 md:gap-4 min-w-0">
                      <img src={item.image} alt={item.name} className="h-16 w-16 md:h-20 md:w-20 rounded-lg object-cover" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="font-semibold text-sm md:text-base text-gray-900 leading-tight break-words line-clamp-2">{item.name}</h4>
                            <p className="text-xs text-gray-500 truncate">{item.vendorName}</p>
                          </div>
                          <p className="font-semibold text-sm md:text-base text-zetu-orange whitespace-nowrap shrink-0 text-right">UGX {(item.priceValue * item.quantity).toLocaleString()}</p>
                        </div>

                        {item.selectedOptions.length > 0 && (
                          <p className="mt-1 text-xs text-gray-600 break-words">With: {item.selectedOptions.join(', ')}</p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="h-8 w-8 rounded-lg border border-gray-300 text-gray-700"
                              onClick={() => updateCartItemQuantity(item.id, item.quantity - 1)}
                            >
                              -
                            </button>
                            <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                            <button
                              type="button"
                              className="h-8 w-8 rounded-lg border border-gray-300 text-gray-700"
                              onClick={() => updateCartItemQuantity(item.id, item.quantity + 1)}
                            >
                              +
                            </button>
                          </div>
                          <Button size="sm" variant="ghost" className="px-2" onClick={() => removeCartItem(item.id)}>Remove</Button>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="border-t bg-white px-4 py-3 pb-[max(env(safe-area-inset-bottom),12px)] md:px-6">
            <div className="mb-2 flex items-center justify-between text-sm text-gray-600">
              <span>Total ({cartCount} items)</span>
              <span className="font-semibold text-gray-900">UGX {cartSubtotal.toLocaleString()}</span>
            </div>
            <Button
              className="w-full bg-zetu-orange hover:bg-zetu-orange/90"
              disabled={isSubmittingOrder || cartItems.length === 0}
              onClick={beginCheckout}
            >
              Checkout
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const renderCheckoutOverlay = () => {
    if (!isCheckoutOpen) return null;

    return (
      <div className="fixed inset-0 z-[86] bg-black/50 flex items-end md:items-center justify-center md:p-8 overflow-hidden">
        <div className="h-[100dvh] md:h-[85vh] md:max-h-[85vh] w-full md:max-w-2xl rounded-none md:rounded-2xl bg-white shadow-xl flex flex-col overflow-hidden">
          <div className="sticky top-0 z-10 border-b bg-white/95 px-4 py-3 md:px-6 md:py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">Checkout</p>
                <h3 className="font-display text-xl font-bold text-gray-900">Confirm your order</h3>
              </div>
              <Button variant="outline" onClick={() => setIsCheckoutOpen(false)} disabled={isSubmittingOrder}>Close</Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
            <section className="rounded-xl border border-gray-200 p-4 space-y-3">
              <h4 className="font-semibold text-gray-900">1. Fulfillment</h4>
              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCheckoutMode('delivery')}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                    checkoutMode === 'delivery'
                      ? 'bg-zetu-orange text-white border-zetu-orange'
                      : 'bg-white text-gray-700 border-gray-300'
                  }`}
                >
                  Delivery Address
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutMode('pickup')}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                    checkoutMode === 'pickup'
                      ? 'bg-zetu-orange text-white border-zetu-orange'
                      : 'bg-white text-gray-700 border-gray-300'
                  }`}
                >
                  Pickup Station
                </button>
              </div>

              {checkoutMode === 'delivery' ? (
                <Input
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Enter delivery address"
                />
              ) : (
                <Input
                  value={pickupStation}
                  onChange={(e) => setPickupStation(e.target.value)}
                  placeholder="Enter pickup station"
                />
              )}
            </section>

            <section className="rounded-xl border border-gray-200 p-4 space-y-3">
              <h4 className="font-semibold text-gray-900">2. Payment Method</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {([
                  { id: 'mobile_money', label: 'Mobile Money' },
                  { id: 'card', label: 'Card' },
                  { id: 'cash_on_delivery', label: 'Cash on Delivery' },
                ] as const).map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setPaymentMethod(method.id)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                      paymentMethod === method.id
                        ? 'bg-zetu-orange text-white border-zetu-orange'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    {method.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-gray-200 p-4 space-y-2">
              <h4 className="font-semibold text-gray-900">3. Confirm Payment</h4>
              <div className="flex justify-between text-sm text-gray-600">
                <span>Items ({cartCount})</span>
                <span>UGX {cartSubtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm text-gray-600">
                <span>Delivery Fee</span>
                <span>UGX 0</span>
              </div>
              <div className="pt-2 border-t flex justify-between font-semibold text-gray-900">
                <span>Total</span>
                <span>UGX {cartSubtotal.toLocaleString()}</span>
              </div>
            </section>
          </div>

          <div className="border-t bg-white px-4 py-3 md:px-6 pb-[max(env(safe-area-inset-bottom),12px)]">
            <Button
              className="w-full bg-zetu-orange hover:bg-zetu-orange/90"
              disabled={isSubmittingOrder || cartItems.length === 0}
              onClick={checkoutCart}
            >
              {isSubmittingOrder ? 'Confirming payment...' : 'Confirm Payment & Place Order'}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const renderProfileOverlay = () => {
    if (!isProfileOpen) return null;

    return (
      <div className="fixed inset-0 z-[85] bg-black/50 flex items-end md:items-center justify-center md:p-8">
        <div className="w-full md:max-w-md md:max-h-[85vh] rounded-t-3xl md:rounded-2xl bg-white shadow-xl overflow-y-auto">
          <div className="px-4 py-4 border-b flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-500">Profile</p>
              <h3 className="font-display text-xl font-bold text-gray-900">{studentName}</h3>
            </div>
            <Button variant="outline" size="sm" onClick={() => setIsProfileOpen(false)}>
              Close
            </Button>
          </div>

          <div className="p-4 space-y-3">
            <div className="rounded-xl border border-gray-200 p-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-gray-500">Email</span>
                <span className="font-medium text-gray-900 truncate">{studentEmail ?? 'Not available'}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-gray-500">Phone</span>
                <span className="font-medium text-gray-900">{studentPhone ?? 'Not available'}</span>
              </div>
            </div>

            <Button
              variant="outline"
              className="w-full"
              onClick={() => toast.info('Edit profile is coming soon.')}
            >
              Edit Profile
            </Button>

            <Button variant="outline" className="w-full justify-start" onClick={onBack}>
              <ChevronRight className="w-4 h-4 rotate-180 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const renderOrdersOverlay = () => {
    if (!isOrdersOpen) return null;

    return (
      <div className="fixed inset-0 z-[84] bg-black/50 flex items-end md:items-center justify-center md:p-8 overflow-hidden">
        <div className="h-[100dvh] md:h-[85vh] md:max-h-[85vh] w-full md:max-w-3xl rounded-none md:rounded-2xl bg-white shadow-xl flex flex-col overflow-hidden">
          <div className="sticky top-0 z-10 border-b bg-white/95 px-4 py-3 md:px-6 md:py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">Order History</p>
                <h3 className="font-display text-xl font-bold text-gray-900">Your Orders</h3>
              </div>
              <Button variant="outline" onClick={() => setIsOrdersOpen(false)}>Close</Button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {([
                { id: 'all', label: 'All' },
                { id: 'active', label: 'Active' },
                { id: 'delivered', label: 'Delivered' },
                { id: 'cancelled', label: 'Cancelled' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setOrderFilter(item.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    orderFilter === item.id
                      ? 'bg-zetu-orange border-zetu-orange text-white'
                      : 'bg-white border-gray-300 text-gray-700 hover:border-zetu-orange'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-24 md:pb-6">
            {isLoadingRecentOrders && <p className="text-sm text-gray-500">Loading your orders...</p>}
            {recentOrdersError && <p className="text-sm text-red-600">{recentOrdersError}</p>}

            {!isLoadingRecentOrders && !recentOrdersError && filteredRecentOrders.length === 0 && (
              <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
                No orders found for this filter.
              </div>
            )}

            <div className="space-y-4">
              {filteredRecentOrders.map((order) => {
                const activeOrder = isActiveOrderStatus(order.status);
                return (
                  <article key={order.id} className="rounded-xl border border-gray-200 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-gray-900">{order.vendorName}</p>
                        <p className="text-xs text-gray-500">Order #{order.id.slice(0, 8)} • {formatOrderDate(order.createdAt)}</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                          order.status === 'delivered'
                            ? 'bg-green-100 text-green-700'
                            : order.status === 'cancelled'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {order.status.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-sm">
                      <span className="text-gray-600">Total</span>
                      <span className="font-semibold text-gray-900">UGX {order.total.toLocaleString()}</span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toast.info(`Order ${order.id.slice(0, 8)} details coming soon.`)}
                      >
                        View Details
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toast.info('Reorder flow coming soon.')}
                      >
                        Reorder
                      </Button>
                      {activeOrder && (
                        <Button
                          size="sm"
                          className="bg-zetu-orange hover:bg-zetu-orange/90 text-white"
                          onClick={() => toast.info('Live tracking is coming soon.')}
                        >
                          Track Order
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderPaymentsOverlay = () => {
    if (!isPaymentsOpen) return null;

    return (
      <div className="fixed inset-0 z-[84] bg-black/50 flex items-end md:items-center justify-center md:p-8 overflow-hidden">
        <div className="h-[100dvh] md:h-[85vh] md:max-h-[85vh] w-full md:max-w-3xl rounded-none md:rounded-2xl bg-white shadow-xl flex flex-col overflow-hidden">
          <div className="sticky top-0 z-10 border-b bg-white/95 px-4 py-3 md:px-6 md:py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">Payments</p>
                <h3 className="font-display text-xl font-bold text-gray-900">Payment Center</h3>
              </div>
              <Button variant="outline" onClick={() => setIsPaymentsOpen(false)}>Close</Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-24 md:pb-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-gray-200 p-3">
                <p className="text-xs text-gray-500">Total Paid</p>
                <p className="text-lg font-semibold text-gray-900">UGX {paymentsSummary.totalPaid.toLocaleString()}</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs text-amber-700">Pending Amount</p>
                <p className="text-lg font-semibold text-amber-800">UGX {paymentsSummary.pendingAmount.toLocaleString()}</p>
              </div>
              <div className="rounded-xl border border-green-200 bg-green-50 p-3">
                <p className="text-xs text-green-700">Refunded</p>
                <p className="text-lg font-semibold text-green-800">UGX {paymentsSummary.refundedAmount.toLocaleString()}</p>
              </div>
              <div className="rounded-xl border border-gray-200 p-3">
                <p className="text-xs text-gray-500">Unpaid Orders</p>
                <p className="text-lg font-semibold text-gray-900">{paymentsSummary.unpaidOrders}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                className="bg-zetu-orange hover:bg-zetu-orange/90"
                onClick={() => toast.info('Top up wallet is coming soon.')}
              >
                Top Up Wallet
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (paymentsSummary.unpaidOrders > 0) {
                    setIsPaymentsOpen(false);
                    setIsOrdersOpen(true);
                    setOrderFilter('active');
                    return;
                  }
                  toast.info('No pending payments right now.');
                }}
              >
                Pay Pending Orders
              </Button>
            </div>

            <div className="rounded-xl border border-gray-200 p-4">
              <h4 className="font-semibold text-gray-900">Recent Transactions</h4>
              <p className="text-xs text-gray-500 mt-1">Based on order payment status from your account.</p>

              <div className="mt-4 space-y-3 text-sm">
                {isLoadingPayments && <p className="text-gray-500">Loading payments...</p>}
                {paymentsError && <p className="text-red-600">{paymentsError}</p>}
                {!isLoadingPayments && !paymentsError && paymentTransactions.length === 0 && (
                  <p className="text-gray-500">No transactions yet.</p>
                )}

                {paymentTransactions.map((tx) => (
                  <div key={tx.id} className="rounded-lg bg-gray-50 p-3 border border-gray-100">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-gray-900">{tx.vendorName}</p>
                        <p className="text-xs text-gray-500">{formatOrderDate(tx.createdAt)}</p>
                      </div>
                      <p className="font-semibold text-gray-900">UGX {tx.amount.toLocaleString()}</p>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                          tx.paymentStatus === 'paid'
                            ? 'bg-green-100 text-green-700'
                            : tx.paymentStatus === 'refunded'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {tx.paymentStatus}
                      </span>
                      <span className="text-xs text-gray-500 capitalize">Order {tx.orderStatus.replace('_', ' ')}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderNotificationsOverlay = () => {
    if (!isNotificationsOpen) return null;

    return (
      <div className="fixed inset-0 z-[87] bg-black/50 flex items-end md:items-center justify-center md:p-8 overflow-hidden">
        <div className="h-[100dvh] md:h-[85vh] md:max-h-[85vh] w-full md:max-w-2xl rounded-none md:rounded-2xl bg-white shadow-xl flex flex-col overflow-hidden">
          <div className="sticky top-0 z-10 border-b bg-white/95 px-4 py-3 md:px-6 md:py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-500">Notifications</p>
                <h3 className="font-display text-xl font-bold text-gray-900">Delivery Updates</h3>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={markAllStudentNotificationsRead} disabled={notifications.length === 0 || unreadNotificationsCount === 0}>
                  Mark all as read
                </Button>
                <Button variant="outline" onClick={() => setIsNotificationsOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-3">
            {isLoadingNotifications && <p className="text-sm text-gray-500">Loading notifications...</p>}
            {notificationsError && <p className="text-sm text-red-600">{notificationsError}</p>}
            {!isLoadingNotifications && !notificationsError && notifications.length === 0 && (
              <p className="text-sm text-gray-500">No notifications yet.</p>
            )}

            {notifications.map((item) => {
              const unread = !seenNotificationIds.includes(item.id);
              return (
                <article
                  key={item.id}
                  className={`rounded-xl border p-4 ${unread ? 'border-zetu-orange bg-orange-50/40' : 'border-gray-200 bg-white'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{item.message}</p>
                      <p className="text-xs text-gray-500 mt-1">{formatOrderDate(item.createdAt)}</p>
                    </div>
                    {unread && <span className="mt-1 h-2.5 w-2.5 rounded-full bg-zetu-orange" />}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {unread && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markStudentNotificationRead(item.id)}
                      >
                        Mark as read
                      </Button>
                    )}

                    {item.canRate && (
                      <Button
                        size="sm"
                        className="bg-zetu-orange hover:bg-zetu-orange/90"
                        onClick={() => {
                          setRatingOrderId(item.orderId);
                          setIsRatingOpen(true);
                          setSeenNotificationIds((current) => Array.from(new Set([...current, item.id])));
                        }}
                      >
                        Rate Delivery
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const renderRatingOverlay = () => {
    if (!isRatingOpen) return null;

    return (
      <div className="fixed inset-0 z-[88] bg-black/50 flex items-end md:items-center justify-center md:p-8 overflow-hidden">
        <div className="w-full md:max-w-lg md:max-h-[85vh] rounded-t-3xl md:rounded-2xl bg-white shadow-xl overflow-y-auto">
          <div className="px-4 py-4 border-b flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wide text-gray-500">Rate Delivery</p>
              <h3 className="font-display text-xl font-bold text-gray-900">How was your delivery?</h3>
            </div>
            <Button variant="outline" size="sm" onClick={() => setIsRatingOpen(false)}>
              Close
            </Button>
          </div>

          <div className="p-4 space-y-4">
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">Rider rating</p>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => {
                  const active = value <= riderRating;
                  return (
                    <button
                      key={`rider-${value}`}
                      type="button"
                      aria-label={`Rate rider ${value} star${value > 1 ? 's' : ''}`}
                      onClick={() => setRiderRating(value)}
                      className="p-1"
                    >
                      <Star
                        className={`w-6 h-6 ${active ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">Delivery rating</p>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => {
                  const active = value <= deliveryRating;
                  return (
                    <button
                      key={`delivery-${value}`}
                      type="button"
                      aria-label={`Rate delivery ${value} star${value > 1 ? 's' : ''}`}
                      onClick={() => setDeliveryRating(value)}
                      className="p-1"
                    >
                      <Star
                        className={`w-6 h-6 ${active ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">Comment (optional)</p>
              <Input
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                placeholder="Tell us about your delivery experience"
              />
            </div>

            <Button className="w-full bg-zetu-orange hover:bg-zetu-orange/90" onClick={submitDeliveryRating}>
              Submit Rating
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile Interface */}
      <div className="md:hidden pt-32">
        <header className="fixed top-16 left-0 right-0 z-40 bg-white shadow-sm">
          <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back">
                <ChevronRight className="w-5 h-5 rotate-180" />
              </Button>
              <div>
                <p className="text-xs text-gray-500">Deliver to</p>
                <div className="flex items-center text-sm font-medium">
                  <MapPin className="w-4 h-4 mr-1 text-zetu-orange" />
                  University Hostel Block A
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              <button
                aria-label="View notifications"
                className="relative p-2"
                onClick={() => {
                  setIsNotificationsOpen(true);
                  loadNotifications();
                }}
              >
                <Bell className="w-6 h-6 text-gray-600" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[1.1rem] h-[1.1rem] px-1 bg-zetu-orange text-white text-[10px] rounded-full flex items-center justify-center">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
              <button aria-label="View favorites" className="relative p-2">
                <Heart className="w-6 h-6 text-gray-600" />
              </button>
              <button className="relative p-2" onClick={() => setIsCartOpen(true)}>
                <ShoppingBag className="w-6 h-6 text-gray-600" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-zetu-orange text-white text-xs rounded-full flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="pb-24 max-w-5xl mx-auto w-full">
          <div className="px-4 py-4 bg-white">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                placeholder="Search restaurants, dishes..."
                className="pl-12 pr-4 py-6 rounded-full border-gray-200 bg-gray-50"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <button aria-label="Open filters" className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-zetu-orange rounded-full">
                <Filter className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>

          <div className="px-4 py-4 bg-white border-b">
            <div className="flex space-x-3 overflow-x-auto pb-2 scrollbar-hide">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-full whitespace-nowrap transition-all ${
                    selectedCategory === cat.id
                      ? 'bg-zetu-orange text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <cat.icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          <Tabs defaultValue="delivery" className="w-full">
            <TabsList className="w-full grid grid-cols-2 bg-white p-0 rounded-none">
              <TabsTrigger 
                value="delivery" 
                className="py-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-zetu-orange data-[state=active]:shadow-none"
              >
                Delivery
              </TabsTrigger>
              <TabsTrigger 
                value="pickup"
                className="py-4 rounded-none data-[state=active]:border-b-2 data-[state=active]:border-zetu-orange data-[state=active]:shadow-none"
              >
                Pickup
              </TabsTrigger>
            </TabsList>

            <TabsContent value="delivery" className="mt-0">
              <div className="px-4 py-4">
                <div className="bg-gradient-to-r from-zetu-orange to-orange-500 rounded-2xl p-5 text-white">
                  <p className="text-sm opacity-90">Welcome back</p>
                  <h3 className="font-display text-xl font-bold mt-1">
                    Free Delivery on First Order
                  </h3>
                  <p className="text-sm mt-2 opacity-90">Use code: ZETU2025</p>
                </div>
              </div>

              <div className="px-4 py-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display text-lg font-semibold">Popular Near You</h3>
                  <button className="text-zetu-orange text-sm font-medium">See All</button>
                </div>

                {isLoadingRestaurants && (
                  <p className="text-sm text-gray-500 mb-3">Loading restaurants...</p>
                )}
                {restaurantError && (
                  <p className="text-sm text-red-600 mb-3">{restaurantError}</p>
                )}

                <div className="space-y-4">
                  {!isLoadingRestaurants && filteredRestaurants.length === 0 && (
                    <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
                      No restaurants found for this filter yet.
                    </div>
                  )}

                  {filteredRestaurants.map((restaurant) => (
                    <div 
                      key={restaurant.id}
                      className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                    >
                      <div className="relative h-40">
                        <img
                          src={restaurant.image}
                          alt={restaurant.name}
                          className="w-full h-full object-cover"
                        />
                        <button aria-label={`Save ${restaurant.name}`} className="absolute top-3 right-3 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center">
                          <Heart className="w-4 h-4 text-gray-600" />
                        </button>
                        <div className="absolute bottom-3 left-3 flex space-x-2">
                          {restaurant.tags.map((tag, idx) => (
                            <Badge key={idx} variant="secondary" className="bg-white/90">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      
                      <div className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-semibold text-lg">{restaurant.name}</h4>
                            {(restaurant.rating !== null || restaurant.reviews !== null || restaurant.time) && (
                              <div className="flex items-center space-x-3 mt-1 text-sm text-gray-500">
                                {restaurant.rating !== null && (
                                  <span className="flex items-center">
                                    <Star className="w-4 h-4 text-yellow-400 fill-yellow-400 mr-1" />
                                    {restaurant.rating}
                                  </span>
                                )}
                                {restaurant.reviews !== null && <span>({restaurant.reviews}+)</span>}
                                {restaurant.time && (
                                  <span className="flex items-center">
                                    <Clock className="w-4 h-4 mr-1" />
                                    {restaurant.time}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex items-center justify-between mt-3 pt-3 border-t">
                          <div className="text-sm text-gray-500">
                            <span>Delivery: {restaurant.delivery ?? 'N/A'}</span>
                            {restaurant.minOrder && (
                              <>
                                <span className="mx-2">•</span>
                                <span>Min: {restaurant.minOrder}</span>
                              </>
                            )}
                          </div>
                          <Button
                            size="sm"
                            className="bg-zetu-orange hover:bg-zetu-orange/90"
                            onClick={() => openVendorMenu(restaurant)}
                          >
                            Order
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="pickup" className="mt-0">
              <div className="px-4 py-8 text-center">
                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <MapPin className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="font-semibold text-lg">Pickup Coming Soon</h3>
                <p className="text-gray-500 mt-2">We're working on adding pickup options!</p>
              </div>
            </TabsContent>
          </Tabs>
        </main>

        <nav className="fixed bottom-0 left-0 right-0 bg-white border-t px-6 py-3">
          <div className="flex items-center justify-around max-w-5xl mx-auto">
            <button className="flex flex-col items-center text-zetu-orange">
              <Home className="w-6 h-6" />
              <span className="text-xs mt-1">Home</span>
            </button>
            <button className="flex flex-col items-center text-gray-400">
              <Heart className="w-6 h-6" />
              <span className="text-xs mt-1">Favorites</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsOrdersOpen(true);
                loadRecentOrders();
              }}
              className="relative flex flex-col items-center text-gray-400"
            >
              <History className="w-6 h-6" />
              <span className="text-xs mt-1">Orders</span>
              {activeOrdersCount > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-zetu-orange text-white text-[10px] flex items-center justify-center">
                  {activeOrdersCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPaymentsOpen(true);
                loadPayments();
              }}
              className="flex flex-col items-center text-gray-400"
            >
              <CreditCard className="w-6 h-6" />
              <span className="text-xs mt-1">Payments</span>
            </button>
            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              className="flex flex-col items-center text-gray-400"
            >
              <User className="w-6 h-6" />
              <span className="text-xs mt-1">Profile</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Desktop Interface */}
      <div className="hidden md:flex pt-20 min-h-screen">
        <aside className="w-72 bg-white border-r border-gray-200 p-6 space-y-8">
          <div className="space-y-4">
            <Button variant="outline" onClick={onBack} className="w-full justify-start">
              <ChevronRight className="w-4 h-4 rotate-180 mr-2" />
              Logout
            </Button>
            <div className="rounded-2xl bg-gradient-to-br from-zetu-black to-gray-900 p-5 text-white">
              <p className="text-xs uppercase tracking-wide text-gray-300">Student Portal</p>
              <p className="font-display text-2xl font-semibold mt-2">Welcome, {studentName}</p>
              <p className="text-sm text-gray-300 mt-2">You have {cartCount} items waiting in your cart.</p>
            </div>
          </div>

          <nav className="space-y-2">
            <button className="w-full flex items-center gap-3 rounded-xl bg-zetu-orange text-white px-4 py-3 font-medium">
              <LayoutDashboard className="w-5 h-5" />
              Dashboard
            </button>
            <button className="w-full flex items-center gap-3 rounded-xl px-4 py-3 text-gray-700 hover:bg-gray-100 font-medium">
              <Heart className="w-5 h-5" />
              Favourites
            </button>
            <button
              type="button"
              onClick={() => {
                setIsOrdersOpen(true);
                loadRecentOrders();
              }}
              className="w-full flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-gray-700 hover:bg-gray-100 font-medium"
            >
              <span className="flex items-center gap-3">
                <Package className="w-5 h-5" />
                Orders
              </span>
              {activeOrdersCount > 0 && (
                <span className="min-w-[1.2rem] h-[1.2rem] px-1 rounded-full bg-zetu-orange text-white text-[11px] flex items-center justify-center">
                  {activeOrdersCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPaymentsOpen(true);
                loadPayments();
              }}
              className="w-full flex items-center gap-3 rounded-xl px-4 py-3 text-gray-700 hover:bg-gray-100 font-medium"
            >
              <CreditCard className="w-5 h-5" />
              Payments
            </button>
            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              className="w-full flex items-center gap-3 rounded-xl px-4 py-3 text-gray-700 hover:bg-gray-100 font-medium"
            >
              <User className="w-5 h-5" />
              Profile
            </button>
          </nav>

          <div className="rounded-2xl bg-orange-50 border border-orange-100 p-4 text-sm text-gray-700">
            <p className="font-semibold text-gray-900">Offer for students</p>
            <p className="mt-1">Get 10% off dinner orders above UGX 800 after 7PM.</p>
          </div>
        </aside>

        <main className="flex-1 p-8 lg:p-10">
          <header className="flex items-center justify-between mb-8">
            <div>
              <p className="text-sm text-gray-500">Delivering to</p>
              <h1 className="text-2xl lg:text-3xl font-display font-bold text-gray-900 flex items-center gap-2 mt-1">
                <MapPin className="w-5 h-5 text-zetu-orange" />
                University Hostel Block A
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative w-80">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search restaurants or meals"
                  className="pl-9 pr-10 bg-white"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              </div>
              <button
                aria-label="View notifications"
                className="relative p-2 rounded-xl border bg-white hover:bg-gray-50"
                onClick={() => {
                  setIsNotificationsOpen(true);
                  loadNotifications();
                }}
              >
                <Bell className="w-5 h-5 text-gray-700" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[1.1rem] h-[1.1rem] px-1 bg-zetu-orange text-white text-[10px] rounded-full flex items-center justify-center">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
              <button className="relative p-2 rounded-xl border bg-white hover:bg-gray-50" onClick={() => setIsCartOpen(true)}>
                <ShoppingBag className="w-5 h-5 text-gray-700" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 w-5 h-5 bg-zetu-orange text-white text-xs rounded-full flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </header>

          <div className="mb-6 rounded-3xl bg-gradient-to-r from-zetu-orange to-orange-500 text-white p-6 lg:p-8">
            <p className="text-sm opacity-90">Weekly Student Deal</p>
            <h2 className="font-display text-3xl font-bold mt-1">Free Delivery + Drink Combo</h2>
            <p className="mt-2 opacity-90">Apply code ZETU2025 on your next checkout.</p>
          </div>

          <div className="flex flex-wrap gap-3 mb-8">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-zetu-orange border-zetu-orange text-white'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
              >
                <cat.icon className="w-4 h-4" />
                <span className="text-sm font-medium">{cat.name}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <section className="xl:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-2xl font-semibold text-gray-900">Popular Near You</h3>
                <button className="text-sm text-zetu-orange font-medium">View all restaurants</button>
              </div>

              {isLoadingRestaurants && (
                <p className="text-sm text-gray-500 mb-3">Loading restaurants...</p>
              )}
              {restaurantError && (
                <p className="text-sm text-red-600 mb-3">{restaurantError}</p>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {!isLoadingRestaurants && filteredRestaurants.length === 0 && (
                  <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500 lg:col-span-2">
                    No restaurants found for this filter yet.
                  </div>
                )}

                {filteredRestaurants.map((restaurant) => (
                  <article
                    key={restaurant.id}
                    className="bg-white rounded-2xl overflow-hidden border border-gray-100 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="relative h-44">
                      <img
                        src={restaurant.image}
                        alt={restaurant.name}
                        className="w-full h-full object-cover"
                      />
                      <button aria-label={`Save ${restaurant.name}`} className="absolute top-3 right-3 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center">
                        <Heart className="w-4 h-4 text-gray-600" />
                      </button>
                    </div>
                    <div className="p-4">
                      <h4 className="text-lg font-semibold text-gray-900">{restaurant.name}</h4>
                      {(restaurant.rating !== null || restaurant.reviews !== null || restaurant.time) && (
                        <div className="mt-2 flex items-center gap-4 text-sm text-gray-500">
                          {restaurant.rating !== null && (
                            <span className="flex items-center">
                              <Star className="w-4 h-4 text-yellow-400 fill-yellow-400 mr-1" />
                              {restaurant.rating}
                            </span>
                          )}
                          {restaurant.reviews !== null && <span>({restaurant.reviews}+ reviews)</span>}
                          {restaurant.time && (
                            <span className="flex items-center">
                              <Clock className="w-4 h-4 mr-1" />
                              {restaurant.time}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap gap-2">
                        {restaurant.tags.map((tag, idx) => (
                          <Badge key={idx} variant="secondary">
                            {tag}
                          </Badge>
                        ))}
                      </div>

                      <div className="mt-4 pt-4 border-t flex items-center justify-between">
                        <div className="text-sm text-gray-500">
                          <span>Delivery: {restaurant.delivery ?? 'N/A'}</span>
                          {restaurant.minOrder && (
                            <>
                              <span className="mx-2">•</span>
                              <span>Min: {restaurant.minOrder}</span>
                            </>
                          )}
                        </div>
                        <Button
                          size="sm"
                          className="bg-zetu-orange hover:bg-zetu-orange/90"
                          onClick={() => openVendorMenu(restaurant)}
                        >
                          Order
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <aside className="space-y-4">
              <div className="bg-white rounded-2xl border border-gray-100 p-5">
                <h4 className="font-semibold text-gray-900">Cart Summary</h4>
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Items ({cartCount})</span>
                    <span>UGX {cartSubtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Delivery fee</span>
                    <span>UGX 0</span>
                  </div>
                  <div className="pt-3 border-t flex justify-between font-semibold text-gray-900">
                    <span>Total</span>
                    <span>UGX {cartSubtotal.toLocaleString()}</span>
                  </div>
                </div>
                <Button
                  className="w-full mt-5 bg-zetu-orange hover:bg-zetu-orange/90"
                  disabled={isSubmittingOrder || cartItems.length === 0}
                  onClick={beginCheckout}
                >
                  Checkout
                </Button>
                <Button
                  variant="outline"
                  className="w-full mt-2"
                  onClick={() => setIsCartOpen(true)}
                >
                  View Cart
                </Button>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 p-5">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-gray-900">Recent Orders</h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOrdersOpen(true);
                      loadRecentOrders();
                    }}
                    className="text-xs font-medium text-zetu-orange hover:underline"
                  >
                    View all
                  </button>
                </div>
                <div className="mt-4 space-y-3 text-sm">
                  {isLoadingRecentOrders && <p className="text-gray-500">Loading recent orders...</p>}
                  {recentOrdersError && <p className="text-red-600">{recentOrdersError}</p>}
                  {!isLoadingRecentOrders && !recentOrdersError && recentOrders.length === 0 && (
                    <p className="text-gray-500">No recent orders yet.</p>
                  )}
                  {recentOrders.map((order) => (
                    <div key={order.id} className="p-3 rounded-xl bg-gray-50">
                      <p className="font-medium text-gray-900">{order.vendorName}</p>
                      <p className="text-gray-500 capitalize">
                        {order.status.replace('_', ' ')} • UGX {order.total.toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </main>
      </div>

      {renderVendorMenuOverlay()}
      {renderCheckoutOverlay()}
      {renderOrdersOverlay()}
      {renderPaymentsOverlay()}
      {renderNotificationsOverlay()}
      {renderRatingOverlay()}
      {renderCartOverlay()}
      {renderProfileOverlay()}
    </div>
  );
};

export default StudentInterface;
