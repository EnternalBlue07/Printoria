import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Eye, Clock, Box, ArrowUpRight, Star } from 'lucide-react';
import type { Product } from '../types';
import { COLOR_HEX_MAP, formatINR } from '../lib/api';
import { useApp } from '../context/AppContext';

interface ProductCardProps {
  product: Product;
  onOpenDetail: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onOpenDetail }) => {
  const { wishlistIds, toggleWishlist } = useApp();
  const isWishlisted = wishlistIds.includes(product.id);
  const primaryImage = product.images[0] || '/images/prod-sculpture.jpg';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#202229] transition-all duration-300 hover:-translate-y-1 hover:border-[#FF7138]/40 hover:shadow-card"
    >
      {/* Studio Image Header */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#191B20]">
        <img
          src={primaryImage}
          alt={product.name}
          loading="lazy"
          onClick={() => onOpenDetail(product)}
          className="h-full w-full cursor-pointer object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#202229] via-transparent to-black/25 opacity-80" />

        {/* Top Badges */}
        <div className="absolute left-3.5 top-3.5 flex items-center gap-2">
          <span className="rounded-full border border-white/15 bg-[#101114]/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#E9E3D9] backdrop-blur">
            {product.category_name}
          </span>
          {product.model_format === 'stl' && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FF7138]/40 bg-[#FF7138]/15 px-2 py-1 font-mono text-[10px] text-[#FF7138] backdrop-blur">
              <Box className="h-3 w-3" /> 3D
            </span>
          )}
        </div>

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          className={`absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition ${
            isWishlisted
              ? 'border-[#FF7138] bg-[#FF7138] text-[#101114]'
              : 'border-white/15 bg-[#101114]/75 text-[#F6F5F2] hover:border-[#FF7138]'
          }`}
          aria-label="Toggle Wishlist"
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>

        {/* Hover Quick View Strip */}
        <div className="absolute inset-x-3.5 bottom-3 flex items-center justify-between gap-2 opacity-0 translate-y-2 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#101114]/90 px-3 py-2 text-xs font-semibold text-[#F6F5F2] backdrop-blur border border-white/15 hover:border-[#FF7138]"
          >
            <Eye className="h-3.5 w-3.5 text-[#FF7138]" />
            Quick View & 3D
          </button>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              onClick={() => onOpenDetail(product)}
              className="cursor-pointer font-display text-lg font-semibold leading-snug text-[#F6F5F2] transition-colors group-hover:text-[#FF7138]"
            >
              {product.name}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#A4A5AD]">
              {product.short_tagline || product.description}
            </p>
          </div>
        </div>

        {/* Metadata Strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5 text-xs">
          <div className="flex items-center gap-1.5 text-[#A4A5AD]">
            <Clock className="h-3.5 w-3.5 text-[#FF7138]" />
            <span className="font-mono">~{product.estimated_print_hours}h print</span>
          </div>
          <div className="flex items-center gap-1 text-[#E9E3D9]">
            <Star className="h-3.5 w-3.5 fill-[#FF7138] text-[#FF7138]" />
            <span className="font-mono text-xs">{product.avg_rating ?? 4.9}</span>
          </div>
        </div>

        {/* Materials & Colors */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {product.available_materials.slice(0, 3).map((m) => (
              <span
                key={m}
                className="rounded-md border border-white/10 bg-[#191B20] px-2 py-0.5 font-mono text-[10px] text-[#A4A5AD]"
              >
                {m}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {product.available_colors.slice(0, 5).map((col) => (
              <span
                key={col}
                title={col}
                className="h-3 w-3 rounded-full border border-white/25"
                style={{ backgroundColor: COLOR_HEX_MAP[col] || '#888' }}
              />
            ))}
          </div>
        </div>

        {/* Price + Details CTA */}
        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[#A4A5AD]">
              Starting From
            </span>
            <span className="font-display text-xl font-bold tabular-nums text-[#F6F5F2]">
              {formatINR(product.base_price_inr)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#191B20] px-3.5 py-2 text-xs font-semibold text-[#F6F5F2] transition hover:border-[#FF7138] hover:bg-[#FF7138] hover:text-[#101114]"
          >
            View Details
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.article>
  );
};
