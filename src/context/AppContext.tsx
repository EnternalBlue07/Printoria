import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type {
  User,
  Address,
  NotificationItem,
  Category,
  MaterialSpec,
  Product,
  CartItem,
  BusinessSettings,
} from '../types';
import { apiRequest, getStoredToken, setStoredToken, computeConfiguredUnitPrice } from '../lib/api';

export type ActivePage =
  | 'home'
  | 'explore'
  | 'shop'
  | 'custom-printing'
  | 'track'
  | 'account'
  | 'admin'
  | 'about'
  | 'contact';

interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  page: ActivePage;
  navigate: (next: ActivePage, sectionId?: string) => void;
  user: User | null;
  addresses: Address[];
  notifications: NotificationItem[];
  wishlistIds: string[];
  settings: BusinessSettings | null;
  categories: Category[];
  materials: MaterialSpec[];
  products: Product[];
  loadingCatalog: boolean;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  selectedProduct: Product | null;
  setSelectedProduct: (p: Product | null) => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  checkoutOpen: boolean;
  setCheckoutOpen: (open: boolean) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: { email: string; password: string; full_name: string; phone?: string }) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  addToCart: (
    product: Product,
    options: { material: string; color: string; size: string; custom_dimensions?: string; quantity?: number }
  ) => void;
  removeFromCart: (key: string) => void;
  updateCartQty: (key: string, qty: number) => void;
  updateCartOptions: (
    key: string,
    updates: Partial<{ selected_material: string; selected_color: string; selected_size: string; custom_dimensions: string }>
  ) => void;
  clearCart: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const CART_STORAGE_KEY = 'printora_cart_v1';
const WISHLIST_STORAGE_KEY = 'printora_wishlist_guest';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [page, setPage] = useState<ActivePage>(() => {
    const hash = window.location.hash.replace('#', '') as ActivePage;
    const valid: ActivePage[] = ['home', 'explore', 'shop', 'custom-printing', 'track', 'account', 'admin', 'about', 'contact'];
    return valid.includes(hash) ? hash : 'home';
  });

  const [user, setUser] = useState<User | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(WISHLIST_STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [materials, setMaterials] = useState<MaterialSpec[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    }
  }, [wishlistIds, user]);

  const navigate = useCallback((next: ActivePage, sectionId?: string) => {
    setPage(next);
    window.location.hash = next;
    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const s = await apiRequest<BusinessSettings>('/api/settings');
      setSettings(s);
    } catch {
      // ignore initial transient errors
    }
  }, []);

  const refreshCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [cats, mats, prods] = await Promise.all([
        apiRequest<Category[]>('/api/categories'),
        apiRequest<MaterialSpec[]>('/api/materials'),
        apiRequest<Product[]>('/api/products'),
      ]);
      setCategories(cats);
      setMaterials(mats);
      setProducts(prods);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load catalog', 'error');
    } finally {
      setLoadingCatalog(false);
    }
  }, [showToast]);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setAddresses([]);
      setNotifications([]);
      return;
    }
    try {
      const me = await apiRequest<{
        user: User;
        addresses: Address[];
        wishlist: string[];
        notifications: NotificationItem[];
      }>('/api/auth/me');
      setUser(me.user);
      setAddresses(me.addresses);
      setWishlistIds(me.wishlist);
      setNotifications(me.notifications);
    } catch {
      setStoredToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
    refreshCatalog();
    refreshUser();
  }, [refreshSettings, refreshCatalog, refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    await refreshUser();
    showToast(`Welcome back, ${res.user.full_name}`, 'success');
    return res.user;
  };

  const register = async (payload: { email: string; password: string; full_name: string; phone?: string }) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(res.token);
    await refreshUser();
    showToast('PRINTORA account created!', 'success');
    return res.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setAddresses([]);
    setNotifications([]);
    if (page === 'admin' || page === 'account') {
      navigate('home');
    }
    showToast('Signed out of PRINTORA.', 'info');
  };

  const toggleWishlist = async (productId: string) => {
    if (user) {
      try {
        const res = await apiRequest<{ saved: boolean }>('/api/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ product_id: productId }),
        });
        setWishlistIds((prev) =>
          res.saved ? (prev.includes(productId) ? prev : [...prev, productId]) : prev.filter((id) => id !== productId)
        );
        showToast(res.saved ? 'Saved to your wishlist' : 'Removed from wishlist', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Wishlist error', 'error');
      }
    } else {
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist', 'info');
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
    }
  };

  const addToCart = (
    product: Product,
    options: { material: string; color: string; size: string; custom_dimensions?: string; quantity?: number }
  ) => {
    const qty = Math.max(1, options.quantity || 1);
    const unitPrice = computeConfiguredUnitPrice(product.base_price_inr, options.material, options.size);
    const key = `${product.id}::${options.material}::${options.color}::${options.size}::${options.custom_dimensions || ''}`;

    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + qty } : i));
      }
      return [
        ...prev,
        {
          key,
          product,
          selected_material: options.material,
          selected_color: options.color,
          selected_size: options.size,
          custom_dimensions: options.custom_dimensions || '',
          quantity: qty,
          unit_price_inr: unitPrice,
        },
      ];
    });
    showToast(`Added ${product.name} to cart`, 'success');
  };

  const removeFromCart = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const updateCartQty = (key: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(key);
      return;
    }
    setCart((prev) => prev.map((i) => (i.key === key ? { ...i, quantity: qty } : i)));
  };

  const updateCartOptions = (
    key: string,
    updates: Partial<{ selected_material: string; selected_color: string; selected_size: string; custom_dimensions: string }>
  ) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const nextMat = updates.selected_material ?? item.selected_material;
        const nextSize = updates.selected_size ?? item.selected_size;
        const nextColor = updates.selected_color ?? item.selected_color;
        const nextCustom = updates.custom_dimensions ?? item.custom_dimensions;
        const nextPrice = computeConfiguredUnitPrice(item.product.base_price_inr, nextMat, nextSize);
        return {
          ...item,
          selected_material: nextMat,
          selected_color: nextColor,
          selected_size: nextSize,
          custom_dimensions: nextCustom,
          unit_price_inr: nextPrice,
        };
      })
    );
  };

  const clearCart = () => setCart([]);

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + i.unit_price_inr * i.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        page,
        navigate,
        user,
        addresses,
        notifications,
        wishlistIds,
        settings,
        categories,
        materials,
        products,
        loadingCatalog,
        cart,
        cartCount,
        cartSubtotal,
        selectedProduct,
        setSelectedProduct,
        cartOpen,
        setCartOpen,
        checkoutOpen,
        setCheckoutOpen,
        authModalOpen,
        setAuthModalOpen,
        searchOpen,
        setSearchOpen,
        toasts,
        showToast,
        login,
        register,
        logout,
        refreshUser,
        refreshCatalog,
        refreshSettings,
        toggleWishlist,
        addToCart,
        removeFromCart,
        updateCartQty,
        updateCartOptions,
        clearCart,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
