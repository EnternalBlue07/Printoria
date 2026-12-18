import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, AlertTriangle, CheckCircle2, CreditCard, Smartphone, Landmark, Banknote } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest, formatINR } from '../lib/api';

export const CheckoutModal: React.FC = () => {
  const {
    checkoutOpen,
    setCheckoutOpen,
    cart,
    cartSubtotal,
    settings,
    user,
    addresses,
    clearCart,
    showToast,
    navigate,
  } = useApp();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryPreference, setDeliveryPreference] = useState('Express Studio Courier');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking' | 'cod'>('cod');

  const [submitting, setSubmitting] = useState(false);
  const [resultInfo, setResultInfo] = useState<{
    order_number: string;
    status: string;
    total_inr: number;
    gatewayNotice?: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName(user.full_name || '');
      setCustomerEmail(user.email || '');
      setCustomerPhone(user.phone || '');
    }
    const def = addresses[0];
    if (def) {
      setLine1(def.line1);
      setCity(def.city);
      setStateName(def.state);
      setPostalCode(def.postal_code);
      if (!customerPhone) setCustomerPhone(def.phone);
    }
    const enabled = settings?.enabled_payment_methods;
    if (enabled) {
      if (enabled.cod) setPaymentMethod('cod');
      else if (enabled.upi) setPaymentMethod('upi');
      else if (enabled.card) setPaymentMethod('card');
      else if (enabled.netbanking) setPaymentMethod('netbanking');
    }
  }, [user, addresses, settings, checkoutOpen]);

  if (!checkoutOpen) return null;

  const freeThreshold = settings?.free_shipping_threshold_inr ?? 2499;
  const baseShipping = settings?.delivery_charge_inr ?? 149;
  const shipping = cartSubtotal >= freeThreshold ? 0 : baseShipping;
  const total = cartSubtotal + shipping;
  const enabledMethods = settings?.enabled_payment_methods || { upi: true, card: true, netbanking: true, cod: true };

  const paymentOptions: Array<{
    id: 'upi' | 'card' | 'netbanking' | 'cod';
    label: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'upi', label: 'UPI (Razorpay)', sub: 'GPay / PhonePe / BHIM', icon: Smartphone },
    { id: 'card', label: 'Credit / Debit Card', sub: 'Visa / Mastercard / RuPay', icon: CreditCard },
    { id: 'netbanking', label: 'Net Banking', sub: 'All major Indian banks', icon: Landmark },
    { id: 'cod', label: 'Cash on Delivery', sub: 'Pay upon physical delivery', icon: Banknote },
  ];

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const orderRes = await apiRequest<{
        id: string;
        order_number: string;
        status: string;
        total_inr: number;
        requires_gateway_verification: boolean;
        razorpay_configured: boolean;
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          shipping_address: {
            recipient_name: customerName,
            phone: customerPhone,
            line1,
            city,
            state: stateName,
            postal_code: postalCode,
          },
          delivery_preference: deliveryPreference,
          order_notes: orderNotes,
          payment_method: paymentMethod,
          items: cart.map((c) => ({
            product_id: c.product.id,
            product_name: c.product.name,
            selected_material: c.selected_material,
            selected_color: c.selected_color,
            selected_size: c.selected_size,
            custom_dimensions: c.custom_dimensions,
            quantity: c.quantity,
          })),
        }),
      });

      let gatewayNotice: string | undefined;
      if (orderRes.requires_gateway_verification) {
        try {
          await apiRequest('/api/payments/razorpay/create-order', {
            method: 'POST',
            body: JSON.stringify({ order_id: orderRes.id }),
          });
        } catch (gwErr) {
          gatewayNotice = gwErr instanceof Error ? gwErr.message : 'Razorpay verification required.';
        }
      }

      clearCart();
      setResultInfo({
        order_number: orderRes.order_number,
        status: orderRes.status,
        total_inr: orderRes.total_inr,
        gatewayNotice,
      });
      showToast(`Order ${orderRes.order_number} created`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Checkout failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md">
      <div className="my-auto w-full max-w-3xl rounded-3xl border border-white/15 bg-[#191B20] p-6 sm:p-8">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#FF7138]">
              PRINTORA SECURE CHECKOUT
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#F6F5F2]">Complete Your Order</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setResultInfo(null);
              setCheckoutOpen(false);
            }}
            className="rounded-full border border-white/10 p-2 text-[#A4A5AD] hover:text-[#F6F5F2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {resultInfo ? (
          <div className="py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF7138]/15 text-[#FF7138]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold text-[#F6F5F2]">
              Order {resultInfo.order_number}
            </h3>
            <p className="mt-2 font-mono text-xs text-[#E9E3D9]">
              Status: <span className="text-[#FF7138]">{resultInfo.status}</span> · Total: {formatINR(resultInfo.total_inr)}
            </p>
            {resultInfo.gatewayNotice && (
              <div className="mx-auto mt-5 max-w-lg rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-left text-xs leading-relaxed text-amber-200">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Razorpay Gateway Verification Pending
                </div>
                <p className="mt-1.5">{resultInfo.gatewayNotice}</p>
              </div>
            )}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setResultInfo(null);
                  setCheckoutOpen(false);
                  navigate('track');
                }}
                className="rounded-full bg-[#FF7138] px-6 py-3 text-xs font-bold text-[#101114]"
              >
                Track Order Status
              </button>
              <button
                type="button"
                onClick={() => {
                  setResultInfo(null);
                  setCheckoutOpen(false);
                  navigate('account');
                }}
                className="rounded-full border border-white/15 bg-[#202229] px-6 py-3 text-xs font-semibold text-[#F6F5F2]"
              >
                View in My Account
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="mt-6 space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">Full Name *</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">Email *</label>
                <input
                  required
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">Phone *</label>
                <input
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">Street Address *</label>
                <input
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House / Flat / Studio, Street"
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">City *</label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">PIN Code *</label>
                <input
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">State *</label>
                <input
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Karnataka"
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">Delivery Preference</label>
                <select
                  value={deliveryPreference}
                  onChange={(e) => setDeliveryPreference(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                >
                  <option>Express Studio Courier</option>
                  <option>Standard Courier</option>
                  <option>Studio Pickup (Bengaluru)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block font-mono text-[10px] uppercase text-[#A4A5AD]">Payment Method</label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {paymentOptions.map((opt) => {
                  const isEnabled = Boolean(enabledMethods[opt.id]);
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isEnabled}
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                        !isEnabled
                          ? 'cursor-not-allowed border-white/5 bg-[#14161B] opacity-40'
                          : paymentMethod === opt.id
                          ? 'border-[#FF7138] bg-[#FF7138]/15'
                          : 'border-white/10 bg-[#202229] hover:border-white/25'
                      }`}
                    >
                      <Icon className="h-5 w-5 text-[#FF7138]" />
                      <div>
                        <p className="text-xs font-bold text-[#F6F5F2]">{opt.label}</p>
                        <p className="text-[11px] text-[#A4A5AD]">
                          {isEnabled ? opt.sub : 'Disabled by Studio Owner'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
              {paymentMethod !== 'cod' && !settings?.razorpay_configured && (
                <p className="mt-2 font-mono text-[11px] text-amber-300">
                  Note: Razorpay server keys are not yet configured—online orders will enter Payment Pending until verified via gateway webhook or signature.
                </p>
              )}
            </div>

            <textarea
              rows={2}
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Optional order notes or delivery instructions..."
              className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-xs text-[#F6F5F2]"
            />

            <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#202229] p-4 sm:flex-row">
              <div>
                <p className="font-mono text-[11px] text-[#A4A5AD]">
                  Subtotal {formatINR(cartSubtotal)} + Shipping {shipping === 0 ? 'FREE' : formatINR(shipping)}
                </p>
                <p className="font-display text-2xl font-bold text-[#F6F5F2]">{formatINR(total)}</p>
              </div>
              <button
                type="submit"
                disabled={submitting || cart.length === 0}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#FF7138] px-7 py-3.5 text-sm font-bold text-[#101114] hover:brightness-110 disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting ? 'Processing...' : paymentMethod === 'cod' ? 'Confirm COD Order' : 'Create Order & Verify Payment'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
