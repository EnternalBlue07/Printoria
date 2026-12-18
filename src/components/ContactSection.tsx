import React, { useState } from 'react';
import { Mail, MapPin, Clock, Phone, MessageCircle, Send, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../context/AppContext';

export const ContactSection: React.FC = () => {
  const { settings, showToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      setSubmitted(true);
      showToast('Enquiry delivered to PRINTORA studio.', 'success');
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send enquiry', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappDigits = (settings?.whatsapp_number || '').replace(/\D/g, '');

  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.28em] text-[#FF7138]">
              STUDIO COMMUNICATION
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-[#F6F5F2] sm:text-4xl">
              Speak With Our Print Engineers.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A4A5AD]">
              Need advice on resin tolerances, batch manufacturing, or custom architectural finishes? Send us
              a direct note or connect on WhatsApp.
            </p>
          </div>

          <div className="space-y-4 rounded-3xl border border-white/10 bg-[#191B20] p-6">
            <div className="flex items-start gap-3.5">
              <Mail className="mt-0.5 h-5 w-5 text-[#FF7138]" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#A4A5AD]">Studio Email</p>
                <p className="text-sm font-medium text-[#F6F5F2]">
                  {settings?.contact_email || 'studio@printora.in'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Phone className="mt-0.5 h-5 w-5 text-[#FF7138]" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#A4A5AD]">Studio Phone</p>
                <p className="text-sm font-medium text-[#F6F5F2]">
                  {settings?.phone_number ? (
                    settings.phone_number
                  ) : (
                    <span className="text-[#A4A5AD]">Configurable by owner in Studio Settings</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <MapPin className="mt-0.5 h-5 w-5 text-[#FF7138]" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#A4A5AD]">Studio Location</p>
                <p className="text-sm font-medium text-[#F6F5F2]">
                  {settings?.business_location || 'Indiranagar Design District, Bengaluru, India'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Clock className="mt-0.5 h-5 w-5 text-[#FF7138]" />
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#A4A5AD]">Business Hours</p>
                <p className="text-sm font-medium text-[#F6F5F2]">
                  {settings?.business_hours || 'Mon – Sat · 9:30 AM – 7:30 PM IST'}
                </p>
              </div>
            </div>

            <div className="pt-2">
              {whatsappDigits ? (
                <a
                  href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
                    'Hello PRINTORA Studio, I have an enquiry regarding 3D printing.'
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366]/15 border border-[#25D366]/40 px-4 py-3 text-xs font-bold text-[#25D366] transition hover:bg-[#25D366]/25"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp ({settings?.whatsapp_number})
                </a>
              ) : (
                <div className="rounded-xl border border-dashed border-white/15 bg-[#202229] px-4 py-3 text-xs text-[#A4A5AD]">
                  WhatsApp direct chat activates automatically once the studio owner configures a WhatsApp number in Owner Settings. Use the enquiry form alongside to reach us immediately.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <form onSubmit={handleSubmit} className="rounded-3xl border border-white/10 bg-[#202229] p-6 sm:p-8">
            <h3 className="font-display text-xl font-bold text-[#F6F5F2]">Send a Studio Enquiry</h3>
            {submitted && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Thank you! Your message has been logged for the PRINTORA studio owner.
              </div>
            )}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
                  Your Name *
                </label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-4 py-3 text-sm text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
                  Email Address *
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-4 py-3 text-sm text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-4 py-3 text-sm text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
                  Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Batch quote / Material question"
                  className="w-full rounded-xl border border-white/10 bg-[#101114] px-4 py-3 text-sm text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-4">
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
                Message *
              </label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your project, tolerances, or order..."
                className="w-full rounded-xl border border-white/10 bg-[#101114] px-4 py-3 text-sm text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#FF7138] px-7 py-3.5 text-sm font-bold text-[#101114] transition hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Sending...' : 'Send Enquiry'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};
