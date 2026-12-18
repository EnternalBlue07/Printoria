import React, { useState } from 'react';
import { X, Lock, Mail, User as UserIcon, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../lib/api';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, login, register, showToast, navigate } = useApp();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        setAuthModalOpen(false);
        if (u.role === 'admin') navigate('admin');
      } else if (mode === 'register') {
        await register({ email, password, full_name: fullName, phone });
        setAuthModalOpen(false);
      } else {
        const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        showToast(res.message, 'info');
        setMode('login');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Authentication error', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#191B20] p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#FF7138]">PRINTORA ID</span>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#F6F5F2]">
              {mode === 'login' ? 'Sign In to Studio' : mode === 'register' ? 'Create Studio Account' : 'Reset Password'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="rounded-full border border-white/10 p-2 text-[#A4A5AD] hover:text-[#F6F5F2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#A4A5AD]" />
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full rounded-xl border border-white/10 bg-[#101114] py-3 pl-10 pr-4 text-sm text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
                />
              </div>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#A4A5AD]" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone Number (Optional)"
                  className="w-full rounded-xl border border-white/10 bg-[#101114] py-3 pl-10 pr-4 text-sm text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
                />
              </div>
            </>
          )}

          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#A4A5AD]" />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full rounded-xl border border-white/10 bg-[#101114] py-3 pl-10 pr-4 text-sm text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
            />
          </div>

          {mode !== 'forgot' && (
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#A4A5AD]" />
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl border border-white/10 bg-[#101114] py-3 pl-10 pr-4 text-sm text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#FF7138] py-3.5 text-sm font-bold text-[#101114] transition hover:brightness-110 disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account'
              : 'Send Reset Instructions'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-5 rounded-2xl border border-white/10 bg-[#202229] p-3.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#A4A5AD]">
              Quick Local Evaluation Accounts
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('aarav@example.com');
                  setPassword('Customer#2026');
                }}
                className="rounded-lg border border-white/10 bg-[#101114] px-2.5 py-2 text-[11px] font-medium text-[#E9E3D9] hover:border-[#FF7138]"
              >
                Fill Customer Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('owner@printora.in');
                  setPassword('PrintoraAdmin#2026');
                }}
                className="rounded-lg border border-[#FF7138]/30 bg-[#FF7138]/10 px-2.5 py-2 text-[11px] font-semibold text-[#FF7138] hover:bg-[#FF7138]/20"
              >
                Fill Owner Studio
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between text-xs text-[#A4A5AD]">
          {mode === 'login' ? (
            <>
              <button type="button" onClick={() => setMode('forgot')} className="hover:text-[#F6F5F2]">
                Forgot password?
              </button>
              <button type="button" onClick={() => setMode('register')} className="font-semibold text-[#FF7138]">
                Create account →
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="font-semibold text-[#FF7138]">
              ← Back to Sign In
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
