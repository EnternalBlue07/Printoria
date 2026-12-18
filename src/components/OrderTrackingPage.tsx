import React, { useEffect, useState } from 'react';
import { Search, CheckCircle2, Clock, Package, Truck, Send, ThumbsUp, ThumbsDown } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { useApp } from '../context/AppContext';
import type { CustomPrintRequest, Order } from '../types';

const STAGES = [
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
];

export const OrderTrackingPage: React.FC = () => {
  const { user, showToast } = useApp();
  const [lookupCode, setLookupCode] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [result, setResult] = useState<
    | { kind: 'order'; data: Order }
    | { kind: 'custom_request'; data: CustomPrintRequest }
    | null
  >(null);
  const [loading, setLoading] = useState(false);

  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [myRequests, setMyRequests] = useState<CustomPrintRequest[]>([]);
  const [msgText, setMsgText] = useState('');

  const loadMine = async () => {
    if (!user) return;
    try {
      const [ords, reqs] = await Promise.all([
        apiRequest<Order[]>('/api/orders/mine'),
        apiRequest<CustomPrintRequest[]>('/api/custom-requests/mine'),
      ]);
      setMyOrders(ords);
      setMyRequests(reqs);
      if (!result && ords[0]) {
        setResult({ kind: 'order', data: ords[0] });
      } else if (!result && reqs[0]) {
        setResult({ kind: 'custom_request', data: reqs[0] });
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadMine();
  }, [user]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setLoading(true);
    try {
      const q = lookupEmail.trim() ? `?email=${encodeURIComponent(lookupEmail.trim())}` : '';
      const res = await apiRequest<{ kind: 'order' | 'custom_request'; data: Order | CustomPrintRequest }>(
        `/api/orders/track/${encodeURIComponent(lookupCode.trim())}${q}`
      );
      setResult(res as typeof result);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to find tracking record', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleQuotationDecision = async (quotationId: string, decision: 'accepted' | 'rejected') => {
    try {
      await apiRequest(`/api/quotations/${quotationId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      showToast(`Quotation ${decision}!`, 'success');
      if (result?.kind === 'custom_request') {
        const updated = await apiRequest<{ kind: 'custom_request'; data: CustomPrintRequest }>(
          `/api/orders/track/${encodeURIComponent(result.data.request_code)}`
        );
        setResult(updated);
      }
      loadMine();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update quotation', 'error');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result || !msgText.trim()) return;
    try {
      const endpoint =
        result.kind === 'order'
          ? `/api/orders/${result.data.id}/messages`
          : `/api/custom-requests/${result.data.id}/messages`;
      await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({ message: msgText }),
      });
      setMsgText('');
      const refreshed = await apiRequest<typeof result>(
        `/api/orders/track/${encodeURIComponent(
          result.kind === 'order' ? result.data.order_number : result.data.request_code
        )}`
      );
      setResult(refreshed);
      showToast('Message sent to studio team', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign in to send order messages', 'error');
    }
  };

  const currentStatus = result?.data.status || 'Request Received';
  const currentIdx = Math.max(0, STAGES.indexOf(currentStatus));

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <span className="font-mono text-xs uppercase tracking-[0.28em] text-[#FF7138]">
          LIVE PRODUCTION TELEMETRY
        </span>
        <h1 className="mt-3 font-display text-4xl font-bold text-[#F6F5F2]">Track Your Print & Order.</h1>
        <p className="mt-2 text-sm text-[#A4A5AD]">
          Follow every stage from CAD verification and quotation approval to print bed execution and dispatch.
        </p>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleTrack} className="mt-8 grid grid-cols-1 gap-3 rounded-3xl border border-white/10 bg-[#191B20] p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#A4A5AD]" />
          <input
            type="text"
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
            placeholder="Order / Request Code (e.g. PRT-ORD-2602)"
            className="w-full rounded-xl border border-white/10 bg-[#101114] py-2.5 pl-10 pr-3 text-sm text-[#F6F5F2]"
          />
        </div>
        <div className="sm:col-span-4">
          <input
            type="email"
            value={lookupEmail}
            onChange={(e) => setLookupEmail(e.target.value)}
            placeholder={user ? `Signed in (${user.email})` : 'Email used on order'}
            className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-3 rounded-xl bg-[#FF7138] px-5 py-2.5 text-sm font-bold text-[#101114] hover:brightness-110"
        >
          {loading ? 'Searching...' : 'Track Status'}
        </button>
      </form>

      {/* Quick Selector for Logged-In Customer */}
      {user && (myOrders.length > 0 || myRequests.length > 0) && (
        <div className="mt-6 flex flex-wrap gap-2">
          {myOrders.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setResult({ kind: 'order', data: o })}
              className={`rounded-full border px-4 py-1.5 font-mono text-xs transition ${
                result?.kind === 'order' && result.data.id === o.id
                  ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#FF7138]'
                  : 'border-white/10 bg-[#202229] text-[#A4A5AD]'
              }`}
            >
              <Package className="mr-1.5 inline h-3.5 w-3.5" />
              {o.order_number} ({o.status})
            </button>
          ))}
          {myRequests.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setResult({ kind: 'custom_request', data: r })}
              className={`rounded-full border px-4 py-1.5 font-mono text-xs transition ${
                result?.kind === 'custom_request' && result.data.id === r.id
                  ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#FF7138]'
                  : 'border-white/10 bg-[#202229] text-[#A4A5AD]'
              }`}
            >
              <Clock className="mr-1.5 inline h-3.5 w-3.5" />
              {r.request_code} ({r.status})
            </button>
          ))}
        </div>
      )}

      {/* Tracking Result Card */}
      {result && (
        <div className="mt-8 space-y-6 rounded-3xl border border-white/10 bg-[#191B20] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <span className="font-mono text-xs text-[#FF7138]">
                {result.kind === 'order' ? 'MARKETPLACE ORDER' : 'CUSTOM PRINT REQUEST'}
              </span>
              <h2 className="mt-1 font-display text-3xl font-bold text-[#F6F5F2]">
                {result.kind === 'order' ? result.data.order_number : result.data.request_code}
              </h2>
              <p className="mt-1 text-xs text-[#A4A5AD]">
                Customer: {result.data.customer_name} · Current Stage:{' '}
                <strong className="text-[#E9E3D9]">{result.data.status}</strong>
              </p>
            </div>
            <div className="text-right">
              {result.kind === 'order' ? (
                <>
                  <p className="font-display text-2xl font-bold text-[#F6F5F2]">
                    {formatINR(result.data.total_inr)}
                  </p>
                  <p className="font-mono text-xs text-[#A4A5AD]">
                    Payment: {result.data.payment_method.toUpperCase()} ({result.data.payment_status})
                  </p>
                </>
              ) : result.data.quotation ? (
                <>
                  <p className="font-display text-2xl font-bold text-[#FF7138]">
                    {formatINR(result.data.quotation.final_quoted_inr)}
                  </p>
                  <p className="font-mono text-xs text-[#A4A5AD]">
                    Quote {result.data.quotation.quotation_number} ({result.data.quotation.status})
                  </p>
                </>
              ) : (
                <span className="rounded-full border border-white/15 bg-[#202229] px-3 py-1 font-mono text-xs text-[#E9E3D9]">
                  Awaiting Studio Quotation
                </span>
              )}
            </div>
          </div>

          {/* 11-Stage Pipeline */}
          <div>
            <p className="mb-3 font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
              11-Stage Studio Fulfillment Timeline
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {STAGES.map((stage, idx) => {
                const reached = idx <= currentIdx;
                const active = stage === currentStatus;
                return (
                  <div
                    key={stage}
                    className={`rounded-xl border p-2.5 text-[11px] transition ${
                      active
                        ? 'border-[#FF7138] bg-[#FF7138]/15 font-bold text-[#F6F5F2]'
                        : reached
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : 'border-white/5 bg-[#101114] text-[#A4A5AD]/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${reached ? 'text-[#FF7138]' : 'opacity-30'}`} />
                      <span className="leading-tight">{stage}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Owner Remarks & Delivery */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#202229] p-4 text-xs">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#FF7138]">Owner Remarks</p>
              <p className="mt-1.5 text-[#E9E3D9]">
                {result.data.owner_remarks || 'Your project is queued with our print engineers.'}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#202229] p-4 text-xs">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#FF7138]">
                <Truck className="mr-1 inline h-3.5 w-3.5" /> Expected Delivery & Tracking
              </p>
              {result.kind === 'order' ? (
                <p className="mt-1.5 text-[#E9E3D9]">
                  Expected: {result.data.expected_delivery_date || 'Confirmed upon print start'}
                  {result.data.tracking_number && ` · ${result.data.tracking_carrier}: ${result.data.tracking_number}`}
                </p>
              ) : (
                <p className="mt-1.5 text-[#E9E3D9]">
                  Preferred Date: {result.data.preferred_delivery_date || 'Flexible'}
                  {result.data.quotation?.estimated_delivery_date &&
                    ` · Studio ETA: ${result.data.quotation.estimated_delivery_date}`}
                </p>
              )}
            </div>
          </div>

          {/* Quotation Breakdown & Accept/Reject */}
          {result.kind === 'custom_request' && result.data.quotation && (
            <div className="rounded-2xl border border-[#FF7138]/30 bg-[#202229] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#FF7138]">
                    OFFICIAL STUDIO QUOTATION · {result.data.quotation.quotation_number}
                  </span>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#F6F5F2]">
                    Quoted Total: {formatINR(result.data.quotation.final_quoted_inr)}
                  </h3>
                </div>
                {result.data.quotation.status === 'sent' && (
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleQuotationDecision(result.data.quotation!.id, 'accepted')}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FF7138] px-5 py-2.5 text-xs font-bold text-[#101114]"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      Accept Quotation
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuotationDecision(result.data.quotation!.id, 'rejected')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-5 py-2.5 text-xs font-semibold text-[#F6F5F2]"
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-4 text-xs sm:grid-cols-4">
                <div>Base Print: {formatINR(result.data.quotation.base_printing_inr)}</div>
                <div>Material: {formatINR(result.data.quotation.material_cost_inr)}</div>
                <div>Print Time: {formatINR(result.data.quotation.printing_time_cost_inr)}</div>
                <div>Modification: {formatINR(result.data.quotation.design_modification_inr)}</div>
                <div>Finishing: {formatINR(result.data.quotation.finishing_cost_inr)}</div>
                <div>Shipping: {formatINR(result.data.quotation.shipping_inr)}</div>
                <div>Discount: -{formatINR(result.data.quotation.discount_inr)}</div>
                <div className="font-bold text-[#FF7138]">
                  Status: {result.data.quotation.status.toUpperCase()}
                </div>
              </div>
              {result.data.quotation.terms_and_conditions && (
                <p className="mt-3 text-[11px] text-[#A4A5AD]">{result.data.quotation.terms_and_conditions}</p>
              )}
            </div>
          )}

          {/* Order / Request Communication Thread */}
          <div className="rounded-2xl border border-white/10 bg-[#101114] p-5">
            <h3 className="font-display text-sm font-bold text-[#F6F5F2]">Studio Communication Thread</h3>
            <div className="mt-3 space-y-2.5 max-h-56 overflow-y-auto">
              {result.data.messages.length === 0 ? (
                <p className="text-xs text-[#A4A5AD]">No messages yet. Ask our print engineers a question below.</p>
              ) : (
                result.data.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3 text-xs ${
                      m.sender_role === 'admin'
                        ? 'border border-[#FF7138]/30 bg-[#FF7138]/10 text-[#F6F5F2]'
                        : 'border border-white/10 bg-[#191B20] text-[#E9E3D9]'
                    }`}
                  >
                    <div className="flex justify-between font-mono text-[10px] text-[#A4A5AD]">
                      <span>{m.sender_name} ({m.sender_role})</span>
                      <span>{m.created_at.slice(0, 16)}</span>
                    </div>
                    <p className="mt-1">{m.message}</p>
                  </div>
                ))
              )}
            </div>
            {user && (
              <form onSubmit={handleSendMessage} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="Write a message to the studio owner..."
                  className="flex-1 rounded-xl border border-white/10 bg-[#191B20] px-3.5 py-2 text-xs text-[#F6F5F2]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E9E3D9] px-4 py-2 text-xs font-bold text-[#101114]"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
