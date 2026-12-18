import React, { useMemo, useState } from 'react';
import { SlidersHorizontal, Search, RotateCcw, Box } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ProductCard } from './ProductCard';
import type { Product } from '../types';

interface CatalogSectionProps {
  title?: string;
  subtitle?: string;
  onlyReadyToBuy?: boolean;
  onOpenDetail: (p: Product) => void;
}

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  title = 'Explore the Possibilities.',
  subtitle = 'Find your next favourite creation.',
  onlyReadyToBuy = false,
  onOpenDetail,
}) => {
  const { categories, products, loadingCatalog } = useApp();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedMaterial, setSelectedMaterial] = useState<string>('all');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [availability, setAvailability] = useState<string>(onlyReadyToBuy ? 'in_stock' : 'all');
  const highestPrice = useMemo(
    () => Math.max(6000, ...products.map((p) => Math.ceil(p.base_price_inr / 500) * 500)),
    [products]
  );
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const effectiveMaxPrice = maxPrice ?? highestPrice;
  const [sortBy, setSortBy] = useState<string>('popular');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filtersOpen, setFiltersOpen] = useState<boolean>(false);

  const filtered = useMemo(() => {
    let list = [...products];
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.category_slug === selectedCategory);
    }
    if (selectedMaterial !== 'all') {
      list = list.filter((p) => p.available_materials.includes(selectedMaterial));
    }
    if (selectedColor !== 'all') {
      list = list.filter((p) => p.available_colors.includes(selectedColor));
    }
    if (availability !== 'all') {
      list = list.filter((p) => p.availability === availability);
    }
    list = list.filter((p) => p.base_price_inr <= effectiveMaxPrice);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category_name.toLowerCase().includes(q) ||
          p.short_tagline.toLowerCase().includes(q)
      );
    }

    switch (sortBy) {
      case 'newest':
        list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
        break;
      case 'price_asc':
        list.sort((a, b) => a.base_price_inr - b.base_price_inr);
        break;
      case 'price_desc':
        list.sort((a, b) => b.base_price_inr - a.base_price_inr);
        break;
      default:
        list.sort((a, b) => b.popularity_score - a.popularity_score);
    }
    return list;
  }, [products, selectedCategory, selectedMaterial, selectedColor, availability, effectiveMaxPrice, searchQuery, sortBy]);

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedMaterial('all');
    setSelectedColor('all');
    setAvailability(onlyReadyToBuy ? 'in_stock' : 'all');
    setMaxPrice(null);
    setSortBy('popular');
    setSearchQuery('');
  };

  return (
    <section id="explore-catalog" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      {/* Editorial Section Header */}
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.28em] text-[#FF7138]">
            {onlyReadyToBuy ? 'READY TO SHIP · CURATED SHOP' : '3D MODEL & OBJECT CATALOG'}
          </span>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F6F5F2] sm:text-5xl">
            {title}
          </h2>
          <p className="mt-2 max-w-xl text-base text-[#A4A5AD]">{subtitle}</p>
        </div>

        {/* Search + Sort + Filter Toggle */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A4A5AD]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search models..."
              className="w-48 sm:w-56 rounded-xl border border-white/10 bg-[#191B20] py-2.5 pl-10 pr-3 text-xs text-[#F6F5F2] placeholder-[#A4A5AD] focus:border-[#FF7138] focus:outline-none"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#191B20] px-3.5 py-2.5 text-xs font-medium text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
            aria-label="Sort products"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
              filtersOpen
                ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#FF7138]'
                : 'border-white/10 bg-[#191B20] text-[#F6F5F2] hover:border-white/25'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </button>
        </div>
      </div>

      {/* Category Pills */}
      <div className="mt-8 flex items-center gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition ${
            selectedCategory === 'all'
              ? 'border-[#FF7138] bg-[#FF7138] text-[#101114]'
              : 'border-white/10 bg-[#191B20] text-[#A4A5AD] hover:border-white/25 hover:text-[#F6F5F2]'
          }`}
        >
          All Categories ({products.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => setSelectedCategory(cat.slug)}
            className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition ${
              selectedCategory === cat.slug
                ? 'border-[#FF7138] bg-[#FF7138] text-[#101114]'
                : 'border-white/10 bg-[#191B20] text-[#A4A5AD] hover:border-white/25 hover:text-[#F6F5F2]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Expandable Multi-Facet Filter Bar */}
      {filtersOpen && (
        <div className="mt-4 grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#191B20] p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
              Material
            </label>
            <select
              value={selectedMaterial}
              onChange={(e) => setSelectedMaterial(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
            >
              <option value="all">All Materials</option>
              {['PLA', 'ABS', 'PETG', 'TPU', 'Resin'].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
              Color Finish
            </label>
            <select
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
            >
              <option value="all">All Colors</option>
              {['Black', 'White', 'Grey', 'Red', 'Blue', 'Yellow'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
              Availability
            </label>
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="in_stock">Ready to Ship (In Stock)</option>
              <option value="made_to_order">Made to Order</option>
            </select>
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
              <span>Max Price</span>
              <span className="text-[#FF7138]">₹{effectiveMaxPrice.toLocaleString('en-IN')}</span>
            </div>
            <input
              type="range"
              min={1000}
              max={highestPrice}
              step={250}
              value={effectiveMaxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#FF7138]"
            />
          </div>
        </div>
      )}

      {/* Product Grid */}
      {loadingCatalog ? (
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[420px] animate-pulse rounded-2xl border border-white/10 bg-[#191B20]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#191B20] px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[#202229] text-[#FF7138]">
            <Box className="h-7 w-7" />
          </div>
          <h3 className="mt-4 font-display text-xl font-bold text-[#F6F5F2]">No Matching Creations Found</h3>
          <p className="mt-2 max-w-md text-sm text-[#A4A5AD]">
            Try broadening your material, color, or price filters—or upload your own custom 3D model for bespoke printing.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FF7138] px-5 py-2.5 text-xs font-bold text-[#101114]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} onOpenDetail={onOpenDetail} />
          ))}
        </div>
      )}
    </section>
  );
};
