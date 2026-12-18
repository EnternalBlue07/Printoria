import React, { useEffect, useState } from 'react';
import { LogOut, Package, FileText, Heart, MapPin, User as UserIcon, Bell, Trash2, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest, formatINR } from '../lib/api';
import type { CustomPrintRequest, Order } from '../types';

export const AccountPage: React.FC = () => {
  const {
    user,
    addresses,
    notifications,
    wishlistIds,
    products,
    logout,
    refreshUser,
    setAuthModalOpen,
    setSelectedProduct,
    toggleWishlist,
    navigate,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'orders' | 'requests' | 'wishlist' | 'addresses' | 'settings'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [requests, setRequests] = useState<CustomPrintRequest[]>([]);

  // Profile form
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');

  // New Address form
  const [addrLabel, setAddrLabel] = useState('Studio');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');
  const [addrPhone, setAddrPhone] = useState('');

  const loadAccountData = async () => {
    if (!user) return;
    try {
      const [ords, reqs] = await Promise.all([
        apiRequest<Order[]>('/api/orders/mine'),
        apiRequest<CustomPrintRequest[]>('/api/custom-requests/mine'),
      ]);
      setOrders(ords);
      setRequests(reqs);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setPhone(user.phone || '');
      loadAccountData();
    }
  }, [user]);

  if (!user) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-white/10 bg-[#191B20] p-10">
          <UserIcon className="mx-auto h-10 w-10 text-[#FF7138]" />
          <h1 className="mt-4 font-display text-3xl font-bold text-[#F6F5F2]">Customer Studio Account</h1>
          <p className="mt-2 text-sm text-[#A4A5AD]">
            Sign in to view your orders, review custom printing quotations, manage saved addresses, and access your wishlist.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="mt-6 rounded-full bg-[#FF7138] px-7 py-3.5 text-sm font-bold text-[#101114]"
          >
            Sign In / Create Account
          </button>
        </div>
      </section>
    );
  }

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/account/profile', {
        method: 'PUT',
        body: JSON.stringify({ full_name: fullName, phone }),
      });
      await refreshUser();
      showToast('Profile updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile', 'error');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/account/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          recipient_name: user.full_name,
          phone: addrPhone || user.phone || '0000000000',
          line1: addrLine1,
          city: addrCity,
          state: addrState,
          postal_code: addrPin,
          is_default: addresses.length === 0,
        }),
      });
      setAddrLine1('');
      setAddrCity('');
      setAddrState('');
      setAddrPin('');
      await refreshUser();
      showToast('Address saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error saving address', 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await apiRequest(`/api/account/addresses/${id}`, { method: 'DELETE' });
    await refreshUser();
  };

  const handleQuotationRespond = async (qtId: string, decision: 'accepted' | 'rejected') => {
    try {
      await apiRequest(`/api/quotations/${qtId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      showToast(`Quotation ${decision}`, 'success');
      loadAccountData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.25em] text-[#FF7138]">
            CUSTOMER WORKSPACE
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#F6F5F2]">{user.full_name}</h1>
          <p className="text-xs text-[#A4A5AD]">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="rounded-full bg-[#FF7138] px-5 py-2.5 text-xs font-bold text-[#101114]"
            >
              Open Owner Studio
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#191B20] px-4 py-2.5 text-xs font-semibold text-[#F6F5F2] hover:border-red-400/50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
          { id: 'requests', label: `Custom Prints & Quotes (${requests.length})`, icon: FileText },
          { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})`, icon: Heart },
          { id: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
          { id: 'settings', label: 'Profile & Alerts', icon: Bell },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? 'border-[#FF7138] bg-[#FF7138] text-[#101114]'
                  : 'border-white/10 bg-[#191B20] text-[#A4A5AD] hover:text-[#F6F5F2]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-8">
        {tab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="rounded-3xl border border-white/10 bg-[#191B20] p-10 text-center text-sm text-[#A4A5AD]">
                You haven&apos;t placed any marketplace orders yet.
              </div>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="rounded-2xl border border-white/10 bg-[#191B20] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs text-[#FF7138]">{o.order_number}</span>
                      <h3 className="font-display text-lg font-bold text-[#F6F5F2]">{o.status}</h3>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-xl font-bold text-[#F6F5F2]">{formatINR(o.total_inr)}</p>
                      <button
                        type="button"
                        onClick={() => navigate('track')}
                        className="font-mono text-[11px] text-[#FF7138] hover:underline"
                      >
                        Track Progress →
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
                    {o.items.map((it) => (
                      <div key={it.id} className="flex items-center justify-between text-xs text-[#A4A5AD]">
                        <span>
                          {it.product_name} × {it.quantity} ({it.selected_material}, {it.selected_color}, {it.selected_size})
                        </span>
                        <span className="font-mono text-[#E9E3D9]">{formatINR(it.line_total_inr)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'requests' && (
          <div className="space-y-4">
            {requests.length === 0 ? (
              <div className="rounded-3xl border border-white/10 bg-[#191B20] p-10 text-center text-sm text-[#A4A5AD]">
                No custom print requests yet.{' '}
                <button
                  type="button"
                  onClick={() => navigate('custom-printing')}
                  className="font-semibold text-[#FF7138] hover:underline"
                >
                  Upload your 3D design →
                </button>
              </div>
            ) : (
              requests.map((r) => (
                <div key={r.id} className="rounded-2xl border border-white/10 bg-[#191B20] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs text-[#FF7138]">{r.request_code}</span>
                      <h3 className="font-display text-lg font-bold text-[#F6F5F2]">
                        {r.material} · {r.preferred_color} · Qty {r.quantity}
                      </h3>
                      <p className="mt-1 text-xs text-[#A4A5AD]">{r.description}</p>
                    </div>
                    <span className="rounded-full border border-white/15 bg-[#202229] px-3 py-1 font-mono text-xs text-[#E9E3D9]">
                      {r.status}
                    </span>
                  </div>

                  {r.quotation && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FF7138]/30 bg-[#202229] p-4">
                      <div className="text-xs">
                        <p className="font-mono text-[10px] text-[#FF7138]">
                          QUOTATION {r.quotation.quotation_number} ({r.quotation.status.toUpperCase()})
                        </p>
                        <p className="mt-0.5 font-display text-lg font-bold text-[#F6F5F2]">
                          {formatINR(r.quotation.final_quoted_inr)}
                        </p>
                        <p className="text-[#A4A5AD]">{r.quotation.terms_and_conditions}</p>
                      </div>
                      {r.quotation.status === 'sent' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleQuotationRespond(r.quotation!.id, 'accepted')}
                            className="rounded-full bg-[#FF7138] px-4 py-2 text-xs font-bold text-[#101114]"
                          >
                            Accept Quote
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuotationRespond(r.quotation!.id, 'rejected')}
                            className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-[#F6F5F2]"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'wishlist' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {wishlistProducts.length === 0 ? (
              <div className="col-span-full rounded-3xl border border-white/10 bg-[#191B20] p-10 text-center text-sm text-[#A4A5AD]">
                Your wishlist is empty. Save designs while browsing the catalog.
              </div>
            ) : (
              wishlistProducts.map((p) => (
                <div key={p.id} className="rounded-2xl border border-white/10 bg-[#191B20] p-4">
                  <img src={p.images[0]} alt={p.name} className="aspect-[4/3] w-full rounded-xl object-cover" />
                  <h3 className="mt-3 font-display text-base font-bold text-[#F6F5F2]">{p.name}</h3>
                  <p className="font-mono text-xs text-[#FF7138]">{formatINR(p.base_price_inr)}</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(p)}
                      className="flex-1 rounded-xl bg-[#E9E3D9] py-2 text-xs font-bold text-[#101114]"
                    >
                      Configure & Buy
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(p.id)}
                      className="rounded-xl border border-white/15 px-3 py-2 text-xs text-[#A4A5AD]"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'addresses' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              {addresses.map((a) => (
                <div key={a.id} className="flex items-start justify-between rounded-2xl border border-white/10 bg-[#191B20] p-4 text-xs">
                  <div>
                    <span className="rounded-full bg-[#FF7138]/15 px-2.5 py-0.5 font-mono text-[10px] text-[#FF7138]">
                      {a.label}
                    </span>
                    <p className="mt-2 font-semibold text-[#F6F5F2]">{a.recipient_name}</p>
                    <p className="text-[#A4A5AD]">{a.line1}, {a.city}, {a.state} {a.postal_code}</p>
                    <p className="text-[#A4A5AD]">{a.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(a.id)}
                    className="text-[#A4A5AD] hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAddress} className="rounded-2xl border border-white/10 bg-[#191B20] p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-[#F6F5F2]">Add New Address</h3>
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Label (Home / Studio)"
                  className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2]"
                />
                <input
                  required
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="Phone Number"
                  className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2]"
                />
              </div>
              <input
                required
                value={addrLine1}
                onChange={(e) => setAddrLine1(e.target.value)}
                placeholder="Street Address"
                className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2]"
              />
              <div className="grid grid-cols-3 gap-3">
                <input
                  required
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="City"
                  className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2]"
                />
                <input
                  required
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  placeholder="State"
                  className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2]"
                />
                <input
                  required
                  value={addrPin}
                  onChange={(e) => setAddrPin(e.target.value)}
                  placeholder="PIN"
                  className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FF7138] px-5 py-2.5 text-xs font-bold text-[#101114]"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === 'settings' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form onSubmit={handleSaveProfile} className="rounded-2xl border border-white/10 bg-[#191B20] p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#F6F5F2]">Account Settings</h3>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">Full Name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#A4A5AD]">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#FF7138] px-6 py-2.5 text-xs font-bold text-[#101114]"
              >
                Save Changes
              </button>
            </form>

            <div className="rounded-2xl border border-white/10 bg-[#191B20] p-6">
              <h3 className="font-display text-lg font-bold text-[#F6F5F2]">Studio Notifications</h3>
              <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto">
                {notifications.map((n) => (
                  <div key={n.id} className="rounded-xl border border-white/10 bg-[#202229] p-3 text-xs">
                    <p className="font-semibold text-[#F6F5F2]">{n.title}</p>
                    <p className="mt-0.5 text-[#A4A5AD]">{n.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
