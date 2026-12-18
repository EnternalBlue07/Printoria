import React, { useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { useApp } from '../context/AppContext';
import { X } from 'lucide-react';

export const Footer: React.FC = () => {
  const { navigate, categories, settings } = useApp();
  const [policyModal, setPolicyModal] = useState<'privacy' | 'terms' | null>(null);

  return (
    <footer className="border-t border-white/10 bg-[#0C0D10]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-4">
            <BrandLogo onClick={() => navigate('home')} />
            <p className="text-sm font-medium text-[#E9E3D9]">
              {settings?.tagline || 'Imagine It. Design It. Print It.'}
            </p>
            <p className="max-w-sm text-xs leading-relaxed text-[#A4A5AD]">
              PRINTORA turns digital imagination into precision-crafted physical objects through curated
              designs and bespoke studio 3D printing.
            </p>
          </div>

          <div className="md:col-span-2">
            <h4 className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#F6F5F2]">Navigation</h4>
            <ul className="mt-4 space-y-2.5 text-xs text-[#A4A5AD]">
              <li>
                <button type="button" onClick={() => navigate('home')} className="hover:text-[#FF7138]">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('explore')} className="hover:text-[#FF7138]">
                  Explore Models
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('shop')} className="hover:text-[#FF7138]">
                  Ready to Buy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('custom-printing')} className="hover:text-[#FF7138]">
                  Custom Printing
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('track')} className="hover:text-[#FF7138]">
                  Track Order
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#F6F5F2]">Categories</h4>
            <ul className="mt-4 grid grid-cols-1 gap-2 text-xs text-[#A4A5AD]">
              {categories.slice(0, 6).map((cat) => (
                <li key={cat.slug}>
                  <button
                    type="button"
                    onClick={() => navigate('explore', 'explore-catalog')}
                    className="hover:text-[#FF7138]"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#F6F5F2]">Studio Contact</h4>
            <ul className="mt-4 space-y-2 text-xs text-[#A4A5AD]">
              <li>{settings?.contact_email || 'studio@printora.in'}</li>
              <li>{settings?.phone_number || 'Phone configurable in Owner Studio'}</li>
              <li>{settings?.business_location || 'Indiranagar, Bengaluru, India'}</li>
              <li>{settings?.business_hours || 'Mon – Sat · 9:30 AM – 7:30 PM IST'}</li>
            </ul>
            <div className="mt-4 flex gap-3 text-xs text-[#E9E3D9]">
              <button type="button" onClick={() => navigate('contact')} className="hover:text-[#FF7138]">
                Instagram
              </button>
              <span>·</span>
              <button type="button" onClick={() => navigate('contact')} className="hover:text-[#FF7138]">
                Behance
              </button>
              <span>·</span>
              <button type="button" onClick={() => navigate('contact')} className="hover:text-[#FF7138]">
                LinkedIn
              </button>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-[#A4A5AD] sm:flex-row">
          <p>© {new Date().getFullYear()} {settings?.business_name || 'PRINTORA'} 3D Printing Studio. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setPolicyModal('privacy')} className="hover:text-[#F6F5F2]">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setPolicyModal('terms')} className="hover:text-[#F6F5F2]">
              Terms & Conditions
            </button>
          </div>
        </div>
      </div>

      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-white/15 bg-[#191B20] p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F6F5F2]">
                {policyModal === 'privacy' ? 'Privacy & File Protection Policy' : 'Studio Terms & Conditions'}
              </h3>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="rounded-full p-1.5 text-[#A4A5AD] hover:text-[#F6F5F2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#A4A5AD]">
              {policyModal === 'privacy' ? (
                <>
                  <p>
                    Customer-uploaded 3D files (STL, OBJ, 3MF, STEP, STP) are stored in private studio storage and accessed exclusively by PRINTORA print engineers for printability review and production.
                  </p>
                  <p>
                    We never publish, resell, or redistribute private customer designs.
                  </p>
                </>
              ) : (
                <>
                  <p>{settings?.custom_printing_conditions}</p>
                  <p>{settings?.return_refund_policy}</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
