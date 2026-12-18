import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ShoppingBag,
  Zap,
  Sparkles,
  Clock,
  Ruler,
  CheckCircle2,
  Star,
  Heart,
  Minus,
  Plus,
  ImagePlus,
} from 'lucide-react';
import type { Product, Review } from '../types';
import { apiRequest, COLOR_HEX_MAP, computeConfiguredUnitPrice, formatINR } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Product3DViewer } from './Product3DViewer';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ product, onClose }) => {
  const {
    user,
    wishlistIds,
    toggleWishlist,
    addToCart,
    setCartOpen,
    setCheckoutOpen,
    setAuthModalOpen,
    navigate,
    showToast,
    setSelectedProduct,
  } = useApp();

  const [material, setMaterial] = useState('PLA');
  const [color, setColor] = useState('Black');
  const [size, setSize] = useState('Medium');
  const [customDimensions, setCustomDimensions] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [viewMode, setViewMode] = useState<'3d' | 'photo'>('3d');

  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Review submission state
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revPhotos, setRevPhotos] = useState<File[]>([]);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!product) return;
    setMaterial(product.available_materials[0] || 'PLA');
    setColor(product.available_colors[0] || 'Black');
    setSize(product.available_sizes.includes('Medium') ? 'Medium' : product.available_sizes[0] || 'Medium');
    setCustomDimensions('');
    setQuantity(1);
    setViewMode('3d');

    setLoadingDetails(true);
    apiRequest<{ product: Product; reviews: Review[]; related: Product[] }>(`/api/products/${product.id}`)
      .then((res) => {
        setReviews(res.reviews);
        setRelated(res.related);
      })
      .catch(() => {})
      .finally(() => setLoadingDetails(false));
  }, [product]);

  if (!product) return null;

  const isWishlisted = wishlistIds.includes(product.id);
  const unitPrice = computeConfiguredUnitPrice(product.base_price_inr, material, size);
  const totalPrice = unitPrice * quantity;
  const allColors = [...product.available_colors, 'Custom Color Request'];
  const allSizes = product.available_sizes.includes('Custom Dimensions')
    ? product.available_sizes
    : [...product.available_sizes, 'Custom Dimensions'];

  const handleAddToCart = () => {
    if (size === 'Custom Dimensions' && !customDimensions.trim()) {
      showToast('Please enter your custom dimensions (H × W × L mm).', 'error');
      return;
    }
    addToCart(product, {
      material,
      color,
      size,
      custom_dimensions: customDimensions.trim(),
      quantity,
    });
    setCartOpen(true);
  };

  const handleBuyNow = () => {
    if (size === 'Custom Dimensions' && !customDimensions.trim()) {
      showToast('Please enter your custom dimensions (H × W × L mm).', 'error');
      return;
    }
    addToCart(product, {
      material,
      color,
      size,
      custom_dimensions: customDimensions.trim(),
      quantity,
    });
    onClose();
    if (!user) {
      setAuthModalOpen(true);
      showToast('Sign in to complete your order checkout.', 'info');
    } else {
      setCheckoutOpen(true);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSubmittingReview(true);
    try {
      const fd = new FormData();
      fd.append('rating', String(revRating));
      fd.append('title', revTitle);
      fd.append('comment', revComment);
      revPhotos.forEach((f) => fd.append('photos', f));
      const res = await apiRequest<{ message: string }>(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        body: fd,
      });
      showToast(res.message, 'success');
      setRevTitle('');
      setRevComment('');
      setRevPhotos([]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 sm:p-6 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ duration: 0.25 }}
          className="relative my-auto max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-3xl border border-white/15 bg-[#191B20] shadow-2xl"
        >
          {/* Top Bar */}
          <div className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#191B20]/90 px-6 py-4 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <span className="rounded-full border border-[#FF7138]/40 bg-[#FF7138]/10 px-3 py-1 font-mono text-xs text-[#FF7138]">
                {product.category_name}
              </span>
              <span className="hidden sm:inline font-mono text-xs text-[#A4A5AD]">
                {product.availability === 'in_stock'
                  ? `In Stock (${product.stock_quantity} ready)`
                  : product.availability === 'made_to_order'
                  ? 'Made to Order'
                  : 'Out of Stock'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                  isWishlisted
                    ? 'border-[#FF7138] bg-[#FF7138] text-[#101114]'
                    : 'border-white/15 bg-[#202229] text-[#F6F5F2] hover:border-[#FF7138]'
                }`}
                aria-label="Wishlist"
              >
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#202229] text-[#F6F5F2] hover:border-[#FF7138]"
                aria-label="Close product details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Left Column: 3D Viewer & Studio Photo */}
              <div className="space-y-4 lg:col-span-7">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      viewMode === '3d'
                        ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#FF7138]'
                        : 'border-white/10 bg-[#202229] text-[#A4A5AD] hover:text-[#F6F5F2]'
                    }`}
                  >
                    Interactive 3D Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('photo')}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      viewMode === 'photo'
                        ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#FF7138]'
                        : 'border-white/10 bg-[#202229] text-[#A4A5AD] hover:text-[#F6F5F2]'
                    }`}
                  >
                    Studio Render Photo
                  </button>
                </div>

                {viewMode === '3d' ? (
                  <Product3DViewer
                    modelUrl={product.model_url}
                    modelFormat={product.model_format}
                    proceduralPreset={product.procedural_preset}
                    colorName={color}
                    materialName={material}
                    fallbackImage={product.images[0]}
                    productName={product.name}
                    heightClass="h-[380px] sm:h-[460px]"
                  />
                ) : (
                  <div className="h-[380px] sm:h-[460px] overflow-hidden rounded-2xl border border-white/10 bg-[#14161B]">
                    <img
                      src={product.images[0] || '/images/prod-sculpture.jpg'}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                {/* Specs Strip */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-[#202229] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs text-[#A4A5AD]">
                      <Clock className="h-3.5 w-3.5 text-[#FF7138]" /> Print Time
                    </div>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#F6F5F2]">
                      ~{product.estimated_print_hours} hours
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-[#202229] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs text-[#A4A5AD]">
                      <Ruler className="h-3.5 w-3.5 text-[#FF7138]" /> Dimensions
                    </div>
                    <p className="mt-1 font-mono text-xs font-semibold text-[#F6F5F2]">
                      {product.dimensions_mm.height}×{product.dimensions_mm.width}×{product.dimensions_mm.length} mm
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-[#202229] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs text-[#A4A5AD]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#FF7138]" /> Tolerance
                    </div>
                    <p className="mt-1 font-mono text-sm font-semibold text-[#F6F5F2]">±0.15 mm</p>
                  </div>
                </div>
              </div>

              {/* Right Column: Configuration & Purchase */}
              <div className="flex flex-col justify-between space-y-6 lg:col-span-5">
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F6F5F2]">
                      {product.name}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#A4A5AD]">{product.description}</p>
                  </div>

                  {/* Estimated Price Box */}
                  <div className="rounded-2xl border border-white/10 bg-[#202229] p-4">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-[#A4A5AD]">
                          Configured Price
                        </span>
                        <div className="mt-0.5 flex items-baseline gap-2">
                          <span className="font-display text-3xl font-bold tabular-nums text-[#F6F5F2]">
                            {formatINR(totalPrice)}
                          </span>
                          {quantity > 1 && (
                            <span className="font-mono text-xs text-[#A4A5AD]">
                              ({formatINR(unitPrice)} / unit)
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="rounded-full bg-[#FF7138]/15 px-3 py-1 font-mono text-[11px] text-[#FF7138]">
                        Incl. Studio QC
                      </span>
                    </div>
                  </div>

                  {/* Material Selector */}
                  <div>
                    <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-[#A4A5AD]">
                      Filament / Resin Material
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {['PLA', 'ABS', 'PETG', 'TPU', 'Resin'].map((m) => {
                        const supported = product.available_materials.includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setMaterial(m)}
                            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                              material === m
                                ? 'border-[#FF7138] bg-[#FF7138] text-[#101114]'
                                : supported
                                ? 'border-white/15 bg-[#202229] text-[#F6F5F2] hover:border-white/30'
                                : 'border-white/10 bg-[#14161B] text-[#A4A5AD]/70 hover:border-white/25'
                            }`}
                          >
                            {m}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Color Selector */}
                  <div>
                    <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-[#A4A5AD]">
                      Color Finish — <span className="text-[#F6F5F2]">{color}</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {allColors.map((c) => {
                        const active = color === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setColor(c)}
                            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                              active
                                ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#F6F5F2]'
                                : 'border-white/10 bg-[#202229] text-[#A4A5AD] hover:border-white/25'
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-white/30"
                              style={{ backgroundColor: COLOR_HEX_MAP[c] || '#FF7138' }}
                            />
                            {c}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Size Selector */}
                  <div>
                    <label className="mb-2 block font-mono text-xs uppercase tracking-wider text-[#A4A5AD]">
                      Size Scale
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {allSizes.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSize(s)}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                            size === s
                              ? 'border-[#E9E3D9] bg-[#E9E3D9] text-[#101114]'
                              : 'border-white/15 bg-[#202229] text-[#F6F5F2] hover:border-white/30'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    {size === 'Custom Dimensions' && (
                      <input
                        type="text"
                        value={customDimensions}
                        onChange={(e) => setCustomDimensions(e.target.value)}
                        placeholder="Specify target H × W × L in mm (e.g. 220 × 150 × 150 mm)"
                        className="mt-2.5 w-full rounded-xl border border-white/15 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2] placeholder-[#A4A5AD]/60 focus:border-[#FF7138] focus:outline-none"
                      />
                    )}
                  </div>

                  {/* Quantity */}
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase tracking-wider text-[#A4A5AD]">Quantity</span>
                    <div className="inline-flex items-center rounded-xl border border-white/15 bg-[#202229]">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="p-2.5 text-[#A4A5AD] hover:text-[#F6F5F2]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-10 text-center font-mono text-sm font-semibold text-[#F6F5F2]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + 1)}
                        className="p-2.5 text-[#A4A5AD] hover:text-[#F6F5F2]"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2.5 pt-2">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#202229] px-5 py-3.5 text-sm font-semibold text-[#F6F5F2] transition hover:border-[#FF7138]"
                    >
                      <ShoppingBag className="h-4 w-4 text-[#FF7138]" />
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      onClick={handleBuyNow}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF7138] px-5 py-3.5 text-sm font-bold text-[#101114] transition hover:brightness-110"
                    >
                      <Zap className="h-4 w-4" />
                      Buy Now
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('custom-printing');
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#E9E3D9]/30 bg-transparent px-5 py-3 text-xs font-semibold text-[#E9E3D9] transition hover:border-[#FF7138] hover:text-[#FF7138]"
                  >
                    <Sparkles className="h-4 w-4 text-[#FF7138]" />
                    Request Bespoke Modification / Custom Quotation
                  </button>
                </div>
              </div>
            </div>

            {/* Customer Reviews */}
            <div className="mt-12 border-t border-white/10 pt-8">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <h3 className="font-display text-xl font-bold text-[#F6F5F2]">
                    Verified Studio Reviews ({reviews.length})
                  </h3>
                  {loadingDetails ? (
                    <p className="mt-4 text-sm text-[#A4A5AD]">Loading reviews...</p>
                  ) : reviews.length === 0 ? (
                    <p className="mt-4 rounded-2xl border border-white/10 bg-[#202229] p-5 text-sm text-[#A4A5AD]">
                      No approved reviews yet for this design. Verified buyers can submit feedback after ordering.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {reviews.map((rev) => (
                        <div key={rev.id} className="rounded-2xl border border-white/10 bg-[#202229] p-4">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#F6F5F2]">{rev.author_name}</span>
                            <div className="flex items-center gap-0.5 text-[#FF7138]">
                              {Array.from({ length: rev.rating }).map((_, idx) => (
                                <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                              ))}
                            </div>
                          </div>
                          {rev.title && <p className="mt-1 text-sm font-semibold text-[#E9E3D9]">{rev.title}</p>}
                          <p className="mt-1 text-xs leading-relaxed text-[#A4A5AD]">{rev.comment}</p>
                          {rev.photo_urls?.length > 0 && (
                            <div className="mt-3 flex gap-2">
                              {rev.photo_urls.map((url, idx) => (
                                <img
                                  key={idx}
                                  src={url}
                                  alt="Customer review"
                                  className="h-14 w-14 rounded-lg border border-white/10 object-cover"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Write Review Form */}
                <div className="lg:col-span-5">
                  <form onSubmit={handleReviewSubmit} className="rounded-2xl border border-white/10 bg-[#202229] p-5">
                    <h4 className="font-display text-base font-bold text-[#F6F5F2]">Write a Verified Review</h4>
                    <p className="mt-1 text-xs text-[#A4A5AD]">
                      Available to customers who completed an order for this item. Approved by studio moderators.
                    </p>
                    <div className="mt-4 flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRevRating(star)}
                          className="p-0.5"
                          aria-label={`${star} stars`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              star <= revRating ? 'fill-[#FF7138] text-[#FF7138]' : 'text-[#A4A5AD]/40'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={revTitle}
                      onChange={(e) => setRevTitle(e.target.value)}
                      placeholder="Headline (e.g. Crisp matte finish)"
                      className="mt-3 w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
                    />
                    <textarea
                      required
                      rows={3}
                      value={revComment}
                      onChange={(e) => setRevComment(e.target.value)}
                      placeholder="Share print quality, tolerances, and finish impressions..."
                      className="mt-2.5 w-full rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-xs text-[#F6F5F2] focus:border-[#FF7138] focus:outline-none"
                    />
                    <label className="mt-2.5 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-white/15 px-3 py-2 text-xs text-[#A4A5AD] hover:border-[#FF7138]">
                      <ImagePlus className="h-4 w-4 text-[#FF7138]" />
                      <span>{revPhotos.length ? `${revPhotos.length} photo(s) selected` : 'Attach print photos (optional)'}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setRevPhotos(Array.from(e.target.files || []).slice(0, 3))}
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="mt-3 w-full rounded-xl bg-[#E9E3D9] px-4 py-2.5 text-xs font-bold text-[#101114] transition hover:bg-[#FF7138] disabled:opacity-50"
                    >
                      {submittingReview ? 'Submitting...' : user ? 'Submit Review' : 'Sign In to Review'}
                    </button>
                  </form>
                </div>
              </div>
            </div>

            {/* Related Products */}
            {related.length > 0 && (
              <div className="mt-10 border-t border-white/10 pt-8">
                <h3 className="font-display text-lg font-bold text-[#F6F5F2]">Related Creations</h3>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {related.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedProduct(item)}
                      className="group rounded-2xl border border-white/10 bg-[#202229] p-3 text-left transition hover:border-[#FF7138]/50"
                    >
                      <img
                        src={item.images[0] || '/images/prod-sculpture.jpg'}
                        alt={item.name}
                        className="aspect-[4/3] w-full rounded-xl object-cover"
                      />
                      <p className="mt-2.5 truncate text-xs font-semibold text-[#F6F5F2] group-hover:text-[#FF7138]">
                        {item.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-[#A4A5AD]">{formatINR(item.base_price_inr)}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
