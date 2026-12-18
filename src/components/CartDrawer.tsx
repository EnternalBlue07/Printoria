import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Trash2, Minus, Plus, ShoppingBag, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR } from '../lib/api';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    settings,
    removeFromCart,
    updateCartQty,
    updateCartOptions,
    setCheckoutOpen,
    setAuthModalOpen,
    user,
    showToast,
  } = useApp();

  const freeThreshold = settings?.free_shipping_threshold_inr ?? 2499;
  const baseShipping = settings?.delivery_charge_inr ?? 149;
  const shipping = cart.length === 0 ? 0 : cartSubtotal >= freeThreshold ? 0 : baseShipping;
  const total = cartSubtotal + shipping;

  const handleCheckout = () => {
    setCartOpen(false);
    if (!user) {
      setAuthModalOpen(true);
      showToast('Please sign in or create an account to complete checkout.', 'info');
    } else {
      setCheckoutOpen(true);
    }
  };

  return (
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
          <div className="flex-1" onClick={() => setCartOpen(false)} />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#191B20] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-[#FF7138]" />
                <h2 className="font-display text-lg font-bold text-[#F6F5F2]">Studio Cart</h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-full border border-white/10 p-2 text-[#A4A5AD] hover:text-[#F6F5F2]"
                aria-label="Close Cart"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-[#202229] text-[#FF7138]">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-[#F6F5F2]">Your Cart is Empty</h3>
                  <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#A4A5AD]">
                    Explore our curated 3D printed sculptures, lamps, and functional parts to start building your order.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    className="mt-5 rounded-full bg-[#FF7138] px-6 py-2.5 text-xs font-bold text-[#101114]"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.key} className="rounded-2xl border border-white/10 bg-[#202229] p-4">
                    <div className="flex gap-3.5">
                      <img
                        src={item.product.images[0] || '/images/prod-sculpture.jpg'}
                        alt={item.product.name}
                        className="h-20 w-20 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="truncate font-display text-sm font-bold text-[#F6F5F2]">
                            {item.product.name}
                          </h4>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            className="text-[#A4A5AD] hover:text-red-400"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Inline Option Editors */}
                        <div className="mt-2 grid grid-cols-3 gap-1.5">
                          <select
                            value={item.selected_material}
                            onChange={(e) => updateCartOptions(item.key, { selected_material: e.target.value })}
                            className="rounded-lg border border-white/10 bg-[#101114] px-2 py-1 text-[11px] text-[#F6F5F2]"
                          >
                            {['PLA', 'PETG', 'ABS', 'TPU', 'Resin'].map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                          <select
                            value={item.selected_color}
                            onChange={(e) => updateCartOptions(item.key, { selected_color: e.target.value })}
                            className="rounded-lg border border-white/10 bg-[#101114] px-2 py-1 text-[11px] text-[#F6F5F2]"
                          >
                            {[...item.product.available_colors, 'Custom Color Request'].map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <select
                            value={item.selected_size}
                            onChange={(e) => updateCartOptions(item.key, { selected_size: e.target.value })}
                            className="rounded-lg border border-white/10 bg-[#101114] px-2 py-1 text-[11px] text-[#F6F5F2]"
                          >
                            {['Small', 'Medium', 'Large', 'Custom Dimensions'].map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#101114]">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, item.quantity - 1)}
                              className="p-1.5 text-[#A4A5AD] hover:text-[#F6F5F2]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-2.5 font-mono text-xs text-[#F6F5F2]">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, item.quantity + 1)}
                              className="p-1.5 text-[#A4A5AD] hover:text-[#F6F5F2]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="font-display text-sm font-bold tabular-nums text-[#F6F5F2]">
                            {formatINR(item.unit_price_inr * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-white/10 bg-[#14161B] p-6">
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-[#A4A5AD]">
                    <span>Subtotal</span>
                    <span className="font-mono text-[#F6F5F2]">{formatINR(cartSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#A4A5AD]">
                    <span>Studio Packaging & Shipping</span>
                    <span className="font-mono text-[#F6F5F2]">
                      {shipping === 0 ? 'FREE' : formatINR(shipping)}
                    </span>
                  </div>
                  {cartSubtotal < freeThreshold && (
                    <p className="font-mono text-[10px] text-[#FF7138]">
                      Add {formatINR(freeThreshold - cartSubtotal)} more for free studio shipping.
                    </p>
                  )}
                  <div className="flex justify-between border-t border-white/10 pt-3 text-base font-bold text-[#F6F5F2]">
                    <span>Total</span>
                    <span className="font-display tabular-nums">{formatINR(total)}</span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    className="rounded-xl border border-white/15 bg-[#202229] px-4 py-3 text-xs font-semibold text-[#F6F5F2] hover:border-white/30"
                  >
                    Continue Shopping
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckout}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FF7138] px-4 py-3 text-xs font-bold text-[#101114] hover:brightness-110"
                  >
                    Checkout
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
