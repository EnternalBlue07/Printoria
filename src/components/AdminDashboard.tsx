import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  Layers,
  ShoppingCart,
  MessageSquare,
  Settings as SettingsIcon,
  Plus,
  Edit3,
  Trash2,
  Download,
  Send,
  Check,
  EyeOff,
  Upload,
  ShieldAlert,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { apiRequest, formatINR, getStoredToken } from '../lib/api';
import type { BusinessSettings, CustomPrintRequest, Order, Product, Review } from '../types';

interface OverviewPayload {
  kpis: {
    total_orders: number;
    total_revenue_inr: number;
    pending_custom_requests: number;
    products_listed: number;
    orders_in_production: number;
    completed_orders: number;
  };
  categoryBreakdown: Array<{ name: string; products: number; revenue: number }>;
  monthlySeries: Array<{ month: string; orders: number; custom: number; revenue: number }>;
}

const ORDER_STATUSES = [
  'Request Received',
  'Design Under Review',
  'Quotation Sent',
  'Awaiting Customer Approval',
  'Payment Pending',
  'Order Confirmed',
  'Printing in Progress',
  'Quality Check',
  'Ready for Dispatch',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export const AdminDashboard: React.FC = () => {
  const { user, categories, refreshCatalog, refreshSettings, showToast, setAuthModalOpen } = useApp();
  const [tab, setTab] = useState<'overview' | 'products' | 'requests' | 'orders' | 'reviews' | 'settings'>('overview');

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [requests, setRequests] = useState<CustomPrintRequest[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [enquiries, setEnquiries] = useState<Array<{ id: string; name: string; email: string; subject: string; message: string; created_at: string }>>([]);
  const [settingsForm, setSettingsForm] = useState<BusinessSettings | null>(null);

  // Product Editor Modal
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);

  // Quotation Builder State
  const [quoteReq, setQuoteReq] = useState<CustomPrintRequest | null>(null);
  const [qBase, setQBase] = useState(1200);
  const [qMat, setQMat] = useState(500);
  const [qTime, setQTime] = useState(700);
  const [qMod, setQMod] = useState(0);
  const [qFin, setQFin] = useState(250);
  const [qShip, setQShip] = useState(149);
  const [qDisc, setQDisc] = useState(0);
  const [qEta, setQEta] = useState('');
  const [qTerms, setQTerms] = useState('Quotation valid for 14 days. Includes studio QA inspection and protective packaging.');

  const loadAll = async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [ov, prods, reqs, ords, revs, enqs, sett] = await Promise.all([
        apiRequest<OverviewPayload>('/api/admin/overview'),
        apiRequest<Product[]>('/api/products?includeInactive=true'),
        apiRequest<CustomPrintRequest[]>('/api/admin/custom-requests'),
        apiRequest<Order[]>('/api/admin/orders'),
        apiRequest<Review[]>('/api/admin/reviews'),
        apiRequest<typeof enquiries>('/api/admin/enquiries'),
        apiRequest<BusinessSettings>('/api/settings'),
      ]);
      setOverview(ov);
      setAdminProducts(prods);
      setRequests(reqs);
      setOrders(ords);
      setReviews(revs);
      setEnquiries(enqs);
      setSettingsForm(sett);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin data', 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <section className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-white/10 bg-[#191B20] p-10">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#FF7138]" />
          <h1 className="mt-4 font-display text-3xl font-bold text-[#F6F5F2]">Owner Studio Access Required</h1>
          <p className="mt-2 text-sm text-[#A4A5AD]">
            This workspace is restricted to PRINTORA studio administrators. Sign in with the studio owner account to manage inventory, quotations, and orders.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="mt-6 rounded-full bg-[#FF7138] px-7 py-3 text-sm font-bold text-[#101114]"
          >
            Sign In as Studio Owner
          </button>
        </div>
      </section>
    );
  }

  const handleUploadAsset = async (file: File, target: 'image' | 'model') => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiRequest<{ url: string; format: string }>('/api/admin/upload', {
        method: 'POST',
        body: fd,
      });
      if (target === 'image') {
        setEditingProduct((prev) => ({ ...prev, images: [res.url] }));
      } else {
        setEditingProduct((prev) => ({ ...prev, model_url: res.url, model_format: res.format }));
      }
      showToast(`Uploaded ${target} asset`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    try {
      if (editingProduct.id) {
        await apiRequest(`/api/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(editingProduct),
        });
        showToast('Product updated', 'success');
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(editingProduct),
        });
        showToast('New product published', 'success');
      }
      setEditingProduct(null);
      await loadAll();
      await refreshCatalog();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product', 'error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm('Delete this product permanently?')) return;
    await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE' });
    showToast('Product deleted', 'info');
    await loadAll();
    await refreshCatalog();
  };

  const handleOrderUpdate = async (orderId: string, patch: Partial<Order>) => {
    try {
      await apiRequest(`/api/admin/orders/${orderId}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      showToast('Order updated', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update order', 'error');
    }
  };

  const handleRequestUpdate = async (reqId: string, patch: Partial<CustomPrintRequest>) => {
    try {
      await apiRequest(`/api/admin/custom-requests/${reqId}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      showToast('Custom request updated', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update request', 'error');
    }
  };

  const handleSendQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteReq) return;
    const finalQuoted = Math.max(0, qBase + qMat + qTime + qMod + qFin + qShip - qDisc);
    try {
      await apiRequest(`/api/admin/custom-requests/${quoteReq.id}/quotation`, {
        method: 'POST',
        body: JSON.stringify({
          base_printing_inr: qBase,
          material_cost_inr: qMat,
          printing_time_cost_inr: qTime,
          design_modification_inr: qMod,
          finishing_cost_inr: qFin,
          shipping_inr: qShip,
          discount_inr: qDisc,
          final_quoted_inr: finalQuoted,
          estimated_delivery_date: qEta,
          terms_and_conditions: qTerms,
        }),
      });
      showToast('Quotation sent to customer!', 'success');
      setQuoteReq(null);
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error sending quotation', 'error');
    }
  };

  const handleReviewStatus = async (id: string, status: 'approved' | 'hidden') => {
    await apiRequest(`/api/admin/reviews/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    showToast(`Review ${status}`, 'info');
    loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      await refreshSettings();
      showToast('Studio settings saved!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    }
  };

  const downloadPrivateFile = (fileId: string, originalName: string) => {
    const token = getStoredToken();
    const url = `/api/admin/custom-requests/files/${fileId}/download?token=${encodeURIComponent(token || '')}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = originalName;
    a.click();
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.28em] text-[#FF7138]">
            OWNER CONTROL ROOM · PRINTORA STUDIO
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#F6F5F2]">Studio Operations & Management</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'products', label: 'Products', icon: Package },
            { id: 'requests', label: 'Custom Requests', icon: Layers },
            { id: 'orders', label: 'Orders', icon: ShoppingCart },
            { id: 'reviews', label: 'Reviews & Inbox', icon: MessageSquare },
            { id: 'settings', label: 'Settings', icon: SettingsIcon },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'border-[#FF7138] bg-[#FF7138] text-[#101114]'
                    : 'border-white/10 bg-[#191B20] text-[#A4A5AD] hover:text-[#F6F5F2]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="mt-8 space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Total Orders', val: overview.kpis.total_orders },
              { label: 'Total Revenue', val: formatINR(overview.kpis.total_revenue_inr), accent: true },
              { label: 'Pending Requests', val: overview.kpis.pending_custom_requests },
              { label: 'Products Listed', val: overview.kpis.products_listed },
              { label: 'In Production', val: overview.kpis.orders_in_production },
              { label: 'Completed', val: overview.kpis.completed_orders },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl border border-white/10 bg-[#191B20] p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#A4A5AD]">{kpi.label}</p>
                <p className={`mt-2 font-display text-2xl font-bold tabular-nums ${kpi.accent ? 'text-[#FF7138]' : 'text-[#F6F5F2]'}`}>
                  {kpi.val}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-white/10 bg-[#191B20] p-6 lg:col-span-7">
              <h3 className="font-display text-base font-bold text-[#F6F5F2]">Studio Revenue Trajectory (INR)</h3>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.monthlySeries}>
                    <defs>
                      <linearGradient id="orangeGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#FF7138" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#FF7138" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="month" stroke="#A4A5AD" fontSize={11} />
                    <YAxis stroke="#A4A5AD" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#101114', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="#FF7138" strokeWidth={2.5} fill="url(#orangeGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#191B20] p-6 lg:col-span-5">
              <h3 className="font-display text-base font-bold text-[#F6F5F2]">Category Performance</h3>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.categoryBreakdown}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      stroke="#A4A5AD"
                      fontSize={10}
                      tickFormatter={(v) => String(v).split(' ')[0]}
                    />
                    <YAxis stroke="#A4A5AD" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#101114', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 12 }}
                    />
                    <Bar dataKey="products" fill="#E9E3D9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTS */}
      {tab === 'products' && (
        <div className="mt-8 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#F6F5F2]">
              Catalog Inventory ({adminProducts.length})
            </h2>
            <button
              type="button"
              onClick={() =>
                setEditingProduct({
                  name: '',
                  category_slug: categories[0]?.slug || 'home-decor',
                  short_tagline: '',
                  description: '',
                  base_price_inr: 1500,
                  estimated_print_hours: 6,
                  stock_quantity: 10,
                  availability: 'in_stock',
                  available_materials: ['PLA', 'PETG'],
                  available_colors: ['Black', 'White', 'Grey'],
                  available_sizes: ['Small', 'Medium', 'Large'],
                  images: ['/images/prod-sculpture.jpg'],
                  model_format: 'procedural',
                  procedural_preset: 'torus',
                  is_featured: false,
                  is_active: true,
                })
              }
              className="inline-flex items-center gap-2 rounded-full bg-[#FF7138] px-5 py-2.5 text-xs font-bold text-[#101114]"
            >
              <Plus className="h-4 w-4" />
              Add New Product
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {adminProducts.map((p) => (
              <div key={p.id} className="rounded-2xl border border-white/10 bg-[#191B20] p-4">
                <div className="flex gap-3">
                  <img src={p.images[0] || '/images/prod-sculpture.jpg'} alt={p.name} className="h-16 w-16 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate font-display text-sm font-bold text-[#F6F5F2]">{p.name}</h3>
                      {!p.is_active && (
                        <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] text-red-300">Hidden</span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#A4A5AD]">{p.category_name}</p>
                    <p className="mt-1 font-mono text-xs font-bold text-[#FF7138]">
                      {formatINR(p.base_price_inr)} · Stock {p.stock_quantity}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex justify-end gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(p)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#F6F5F2] hover:border-[#FF7138]"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-red-300 hover:border-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CUSTOM REQUESTS & QUOTATION BUILDER */}
      {tab === 'requests' && (
        <div className="mt-8 space-y-5">
          {requests.map((r) => (
            <div key={r.id} className="rounded-3xl border border-white/10 bg-[#191B20] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-xs text-[#FF7138]">{r.request_code}</span>
                  <h3 className="font-display text-xl font-bold text-[#F6F5F2]">
                    {r.customer_name} — {r.material} ({r.preferred_color}, Qty {r.quantity})
                  </h3>
                  <p className="text-xs text-[#A4A5AD]">
                    {r.customer_email} · {r.customer_phone} · {r.delivery_address}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={r.status}
                    onChange={(e) => handleRequestUpdate(r.id, { status: e.target.value })}
                    className="rounded-xl border border-white/15 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2]"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                    <option value="Rejected">Rejected</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setQuoteReq(r)}
                    className="rounded-xl bg-[#FF7138] px-4 py-2 text-xs font-bold text-[#101114]"
                  >
                    {r.quotation ? 'Issue Updated Quote' : 'Create Quotation'}
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
                <div className="rounded-2xl border border-white/10 bg-[#101114] p-4">
                  <p className="font-mono text-[10px] uppercase text-[#FF7138]">Specs & Conditions</p>
                  <p className="mt-1 text-[#F6F5F2]">
                    {r.height_mm}×{r.width_mm}×{r.length_mm} mm · Wall {r.wall_thickness_mm} mm · Layer {r.layer_height_mm} mm · {r.infill_percent}% infill
                  </p>
                  <p className="mt-1 text-[#A4A5AD]">{r.selected_conditions.join(', ')}</p>
                  <p className="mt-2 text-[#E9E3D9]">{r.description}</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#101114] p-4">
                  <p className="font-mono text-[10px] uppercase text-[#FF7138]">Uploaded Files</p>
                  <div className="mt-2 space-y-2">
                    {r.files.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => downloadPrivateFile(f.id, f.original_name)}
                        className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-[#191B20] px-3 py-2 text-left hover:border-[#FF7138]"
                      >
                        <span className="truncate text-[#F6F5F2]">{f.original_name}</span>
                        <Download className="h-3.5 w-3.5 shrink-0 text-[#FF7138]" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#101114] p-4 space-y-2">
                  <p className="font-mono text-[10px] uppercase text-[#FF7138]">Owner Notes & Quote</p>
                  {r.quotation ? (
                    <p className="font-bold text-[#E9E3D9]">
                      {r.quotation.quotation_number}: {formatINR(r.quotation.final_quoted_inr)} ({r.quotation.status})
                    </p>
                  ) : (
                    <p className="text-[#A4A5AD]">No quotation sent yet.</p>
                  )}
                  <input
                    type="text"
                    defaultValue={r.owner_remarks}
                    onBlur={(e) => handleRequestUpdate(r.id, { owner_remarks: e.target.value })}
                    placeholder="Add customer-visible owner remarks..."
                    className="w-full rounded-lg border border-white/10 bg-[#191B20] px-3 py-1.5 text-xs text-[#F6F5F2]"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ORDERS */}
      {tab === 'orders' && (
        <div className="mt-8 space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="rounded-2xl border border-white/10 bg-[#191B20] p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="font-mono text-xs text-[#FF7138]">{o.order_number}</span>
                  <h3 className="font-display text-lg font-bold text-[#F6F5F2]">
                    {o.customer_name} · {formatINR(o.total_inr)}
                  </h3>
                  <p className="text-xs text-[#A4A5AD]">
                    {o.customer_email} · {o.payment_method.toUpperCase()} ({o.payment_status})
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    value={o.status}
                    onChange={(e) => handleOrderUpdate(o.id, { status: e.target.value })}
                    className="rounded-xl border border-white/15 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2]"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <select
                    value={o.payment_status}
                    onChange={(e) => handleOrderUpdate(o.id, { payment_status: e.target.value })}
                    className="rounded-xl border border-white/15 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2]"
                  >
                    {['pending', 'paid', 'failed', 'refunded'].map((ps) => (
                      <option key={ps} value={ps}>
                        Payment: {ps}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                <input
                  defaultValue={o.tracking_carrier}
                  placeholder="Courier (e.g. BlueDart)"
                  onBlur={(e) => handleOrderUpdate(o.id, { tracking_carrier: e.target.value })}
                  className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-[#F6F5F2]"
                />
                <input
                  defaultValue={o.tracking_number}
                  placeholder="Tracking Number"
                  onBlur={(e) => handleOrderUpdate(o.id, { tracking_number: e.target.value })}
                  className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-[#F6F5F2]"
                />
                <input
                  defaultValue={o.owner_remarks}
                  placeholder="Customer Remarks"
                  onBlur={(e) => handleOrderUpdate(o.id, { owner_remarks: e.target.value })}
                  className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-[#F6F5F2]"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* REVIEWS & ENQUIRIES */}
      {tab === 'reviews' && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#F6F5F2]">Review Moderation</h2>
            {reviews.map((rev) => (
              <div key={rev.id} className="rounded-2xl border border-white/10 bg-[#191B20] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#F6F5F2]">
                    {rev.author_name} on {rev.product_name} ({rev.rating}★)
                  </span>
                  <span className="font-mono text-[10px] uppercase text-[#FF7138]">{rev.status}</span>
                </div>
                <p className="mt-1.5 text-[#A4A5AD]">{rev.comment}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleReviewStatus(rev.id, 'approved')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-emerald-300"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewStatus(rev.id, 'hidden')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-[#A4A5AD]"
                  >
                    <EyeOff className="h-3.5 w-3.5" /> Hide
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#F6F5F2]">Contact Enquiries ({enquiries.length})</h2>
            {enquiries.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-[#191B20] p-6 text-xs text-[#A4A5AD]">
                No contact enquiries yet.
              </p>
            ) : (
              enquiries.map((e) => (
                <div key={e.id} className="rounded-2xl border border-white/10 bg-[#191B20] p-4 text-xs">
                  <div className="flex justify-between">
                    <span className="font-bold text-[#F6F5F2]">{e.name} ({e.email})</span>
                    <span className="font-mono text-[10px] text-[#A4A5AD]">{e.created_at.slice(0, 10)}</span>
                  </div>
                  <p className="mt-1 font-semibold text-[#FF7138]">{e.subject}</p>
                  <p className="mt-1 text-[#A4A5AD]">{e.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* WEBSITE SETTINGS */}
      {tab === 'settings' && settingsForm && (
        <form onSubmit={handleSaveSettings} className="mt-8 space-y-6 rounded-3xl border border-white/10 bg-[#191B20] p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#F6F5F2]">Studio & Business Configuration</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <div>
              <label className="mb-1 block font-mono uppercase text-[#A4A5AD]">Business Name</label>
              <input
                value={settingsForm.business_name}
                onChange={(e) => setSettingsForm({ ...settingsForm, business_name: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono uppercase text-[#A4A5AD]">Contact Email</label>
              <input
                value={settingsForm.contact_email}
                onChange={(e) => setSettingsForm({ ...settingsForm, contact_email: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono uppercase text-[#A4A5AD]">Phone Number</label>
              <input
                value={settingsForm.phone_number}
                onChange={(e) => setSettingsForm({ ...settingsForm, phone_number: e.target.value })}
                placeholder="Configure studio phone"
                className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono uppercase text-[#A4A5AD]">WhatsApp Number (with country code)</label>
              <input
                value={settingsForm.whatsapp_number}
                onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })}
                placeholder="e.g. +9198XXXXXXXX"
                className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono uppercase text-[#A4A5AD]">Delivery Charge (INR)</label>
              <input
                type="number"
                value={settingsForm.delivery_charge_inr}
                onChange={(e) => setSettingsForm({ ...settingsForm, delivery_charge_inr: Number(e.target.value) })}
                className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono uppercase text-[#A4A5AD]">Homepage Banner Label</label>
              <input
                value={settingsForm.homepage_banner_text}
                onChange={(e) => setSettingsForm({ ...settingsForm, homepage_banner_text: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 font-mono text-xs uppercase text-[#A4A5AD]">Enabled Checkout Payment Methods</p>
            <div className="flex flex-wrap gap-3 text-xs">
              {(['upi', 'card', 'netbanking', 'cod'] as const).map((m) => (
                <label key={m} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#101114] px-4 py-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(settingsForm.enabled_payment_methods[m])}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        enabled_payment_methods: {
                          ...settingsForm.enabled_payment_methods,
                          [m]: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#FF7138]"
                  />
                  <span className="uppercase">{m}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div>
              <label className="mb-1 block font-mono uppercase text-[#A4A5AD]">Custom Printing Conditions</label>
              <textarea
                rows={3}
                value={settingsForm.custom_printing_conditions}
                onChange={(e) => setSettingsForm({ ...settingsForm, custom_printing_conditions: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#101114] p-3 text-[#F6F5F2]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono uppercase text-[#A4A5AD]">Return & Refund Policy</label>
              <textarea
                rows={3}
                value={settingsForm.return_refund_policy}
                onChange={(e) => setSettingsForm({ ...settingsForm, return_refund_policy: e.target.value })}
                className="w-full rounded-xl border border-white/10 bg-[#101114] p-3 text-[#F6F5F2]"
              />
            </div>
          </div>

          <button type="submit" className="rounded-full bg-[#FF7138] px-7 py-3 text-xs font-bold text-[#101114]">
            Save All Studio Settings
          </button>
        </form>
      )}

      {/* PRODUCT CREATE / EDIT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md">
          <form
            onSubmit={handleSaveProduct}
            className="my-auto w-full max-w-2xl rounded-3xl border border-white/15 bg-[#191B20] p-6 space-y-4 text-xs"
          >
            <h3 className="font-display text-xl font-bold text-[#F6F5F2]">
              {editingProduct.id ? 'Edit Product' : 'Add New Product'}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                value={editingProduct.name || ''}
                onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                placeholder="Product Name"
                className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
              <select
                value={editingProduct.category_slug || 'home-decor'}
                onChange={(e) => setEditingProduct({ ...editingProduct, category_slug: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                value={editingProduct.base_price_inr || 0}
                onChange={(e) => setEditingProduct({ ...editingProduct, base_price_inr: Number(e.target.value) })}
                placeholder="Base Price (INR)"
                className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
              <input
                type="number"
                value={editingProduct.stock_quantity ?? 10}
                onChange={(e) => setEditingProduct({ ...editingProduct, stock_quantity: Number(e.target.value) })}
                placeholder="Stock Quantity"
                className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
              <input
                type="number"
                step="0.5"
                value={editingProduct.estimated_print_hours ?? 6}
                onChange={(e) => setEditingProduct({ ...editingProduct, estimated_print_hours: Number(e.target.value) })}
                placeholder="Est. Print Hours"
                className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              />
              <select
                value={editingProduct.availability || 'in_stock'}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    availability: e.target.value as Product['availability'],
                  })
                }
                className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
              >
                <option value="in_stock">In Stock</option>
                <option value="made_to_order">Made to Order</option>
                <option value="out_of_stock">Out of Stock</option>
              </select>
            </div>

            <input
              value={editingProduct.short_tagline || ''}
              onChange={(e) => setEditingProduct({ ...editingProduct, short_tagline: e.target.value })}
              placeholder="Short Editorial Tagline"
              className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2.5 text-[#F6F5F2]"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[10px] uppercase text-[#A4A5AD]">Supported Materials</p>
                <div className="flex flex-wrap gap-1.5">
                  {['PLA', 'PETG', 'ABS', 'TPU', 'Resin'].map((m) => {
                    const list = editingProduct.available_materials || [];
                    const active = list.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          setEditingProduct({
                            ...editingProduct,
                            available_materials: active ? list.filter((x) => x !== m) : [...list, m],
                          })
                        }
                        className={`rounded-lg border px-2.5 py-1 text-[11px] ${
                          active ? 'border-[#FF7138] bg-[#FF7138] text-[#101114]' : 'border-white/10 bg-[#101114] text-[#A4A5AD]'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="mb-1 text-[10px] uppercase text-[#A4A5AD]">Available Colors</p>
                <div className="flex flex-wrap gap-1.5">
                  {['Black', 'White', 'Grey', 'Red', 'Blue', 'Yellow'].map((c) => {
                    const list = editingProduct.available_colors || [];
                    const active = list.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() =>
                          setEditingProduct({
                            ...editingProduct,
                            available_colors: active ? list.filter((x) => x !== c) : [...list, c],
                          })
                        }
                        className={`rounded-lg border px-2.5 py-1 text-[11px] ${
                          active ? 'border-[#E9E3D9] bg-[#E9E3D9] text-[#101114]' : 'border-white/10 bg-[#101114] text-[#A4A5AD]'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <textarea
              rows={3}
              required
              value={editingProduct.description || ''}
              onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
              placeholder="Product description..."
              className="w-full rounded-xl border border-white/10 bg-[#101114] p-3 text-[#F6F5F2]"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/15 bg-[#101114] p-3 text-[#A4A5AD] hover:border-[#FF7138]">
                <Upload className="h-4 w-4 text-[#FF7138]" />
                <span>Upload Product Image</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleUploadAsset(e.target.files[0], 'image')}
                />
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/15 bg-[#101114] p-3 text-[#A4A5AD] hover:border-[#FF7138]">
                <Upload className="h-4 w-4 text-[#FF7138]" />
                <span>Upload 3D Model (.stl / .obj / .3mf)</span>
                <input
                  type="file"
                  accept=".stl,.obj,.3mf,.glb"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleUploadAsset(e.target.files[0], 'model')}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.is_featured)}
                  onChange={(e) => setEditingProduct({ ...editingProduct, is_featured: e.target.checked })}
                  className="accent-[#FF7138]"
                />
                Featured Product
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingProduct.is_active !== false}
                  onChange={(e) => setEditingProduct({ ...editingProduct, is_active: e.target.checked })}
                  className="accent-[#FF7138]"
                />
                Active / Visible in Store
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-full border border-white/15 px-5 py-2 text-[#A4A5AD]"
              >
                Cancel
              </button>
              <button type="submit" className="rounded-full bg-[#FF7138] px-6 py-2 font-bold text-[#101114]">
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* QUOTATION BUILDER MODAL */}
      {quoteReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md">
          <form
            onSubmit={handleSendQuotation}
            className="my-auto w-full max-w-xl rounded-3xl border border-white/15 bg-[#191B20] p-6 space-y-4 text-xs"
          >
            <h3 className="font-display text-xl font-bold text-[#F6F5F2]">
              Issue Quotation — {quoteReq.request_code}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Base Printing (INR)', qBase, setQBase],
                ['Material Cost (INR)', qMat, setQMat],
                ['Printing Time Cost (INR)', qTime, setQTime],
                ['Design Modification (INR)', qMod, setQMod],
                ['Finishing Cost (INR)', qFin, setQFin],
                ['Shipping Charges (INR)', qShip, setQShip],
                ['Discount (INR)', qDisc, setQDisc],
              ].map(([lbl, val, setter]) => (
                <div key={String(lbl)}>
                  <label className="mb-1 block text-[#A4A5AD]">{String(lbl)}</label>
                  <input
                    type="number"
                    value={Number(val)}
                    onChange={(e) => (setter as (n: number) => void)(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-[#F6F5F2]"
                  />
                </div>
              ))}
              <div>
                <label className="mb-1 block text-[#A4A5AD]">Estimated Delivery Date</label>
                <input
                  type="date"
                  value={qEta}
                  onChange={(e) => setQEta(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-[#F6F5F2]"
                />
              </div>
            </div>
            <textarea
              rows={2}
              value={qTerms}
              onChange={(e) => setQTerms(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#101114] p-3 text-[#F6F5F2]"
            />
            <div className="flex items-center justify-between rounded-2xl border border-[#FF7138]/30 bg-[#101114] p-4">
              <span className="text-[#A4A5AD]">Final Quoted Total</span>
              <span className="font-display text-2xl font-bold text-[#FF7138]">
                {formatINR(Math.max(0, qBase + qMat + qTime + qMod + qFin + qShip - qDisc))}
              </span>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuoteReq(null)}
                className="rounded-full border border-white/15 px-5 py-2 text-[#A4A5AD]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FF7138] px-6 py-2 font-bold text-[#101114]"
              >
                <Send className="h-3.5 w-3.5" />
                Send Quotation
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
