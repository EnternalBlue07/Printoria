import React, { useMemo, useState } from 'react';
import { Search, X, ArrowUpRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR } from '../lib/api';

export const SearchOverlay: React.FC = () => {
  const { searchOpen, setSearchOpen, products, setSelectedProduct, navigate } = useApp();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category_name.toLowerCase().includes(q) ||
          p.short_tagline.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [query, products]);

  if (!searchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 px-4 pt-20 backdrop-blur-md">
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-white/15 bg-[#191B20] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <Search className="h-5 w-5 text-[#FF7138]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 3D models, lamps, gears, architecture..."
            className="flex-1 bg-transparent text-sm text-[#F6F5F2] placeholder-[#A4A5AD] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="rounded-full border border-white/10 p-1.5 text-[#A4A5AD] hover:text-[#F6F5F2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] divide-y divide-white/10 overflow-y-auto p-3">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#A4A5AD]">
              No creations matched "{query}".{' '}
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  navigate('custom-printing');
                }}
                className="font-semibold text-[#FF7138] hover:underline"
              >
                Request a custom print instead →
              </button>
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSelectedProduct(item);
                }}
                className="flex w-full items-center justify-between gap-4 rounded-2xl p-3 text-left transition hover:bg-[#202229]"
              >
                <div className="flex items-center gap-3.5">
                  <img
                    src={item.images[0] || '/images/prod-sculpture.jpg'}
                    alt={item.name}
                    className="h-12 w-12 rounded-xl object-cover"
                  />
                  <div>
                    <p className="font-display text-sm font-bold text-[#F6F5F2]">{item.name}</p>
                    <p className="font-mono text-[11px] text-[#A4A5AD]">
                      {item.category_name} · ~{item.estimated_print_hours}h print
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#E9E3D9]">
                    {formatINR(item.base_price_inr)}
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[#FF7138]" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
