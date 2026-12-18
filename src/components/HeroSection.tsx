import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Upload, Layers, Sparkles, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const HeroSection: React.FC = () => {
  const { navigate, settings, products, setSelectedProduct } = useApp();

  const bannerText = settings?.homepage_banner_text || 'PRECISION. CREATIVITY. INNOVATION.';
  const featured = products.filter((p) => p.is_featured).slice(0, 3);

  return (
    <section className="relative overflow-hidden border-b border-white/10 bg-[#101114] bg-studio-grid">
      {/* Subtle Studio Ambient Glow (controlled, never excessive) */}
      <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#FF7138]/12 blur-[140px]" />
      <div className="pointer-events-none absolute -left-32 bottom-0 h-[380px] w-[380px] rounded-full bg-[#E9E3D9]/5 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Left Editorial Copy */}
          <div className="lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-[#191B20]/90 px-4 py-1.5 backdrop-blur"
            >
              <span className="h-2 w-2 rounded-full bg-[#FF7138]" />
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-[#E9E3D9]">
                {bannerText}
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08 }}
              className="mt-7 font-display text-5xl font-bold leading-[0.96] tracking-tight text-[#F6F5F2] sm:text-6xl xl:text-7xl"
            >
              FROM DIGITAL
              <br />
              <span className="text-[#E9E3D9]">TO PHYSICAL</span>
              <span className="text-[#FF7138]">.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.16 }}
              className="mt-6 max-w-xl text-base leading-relaxed text-[#A4A5AD] sm:text-lg"
            >
              Discover unique 3D printed creations or bring your own ideas to life. We turn digital
              imagination into something you can actually hold.
            </motion.p>

            {/* Primary & Secondary CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.24 }}
              className="mt-9 flex flex-wrap items-center gap-4"
            >
              <button
                type="button"
                onClick={() => navigate('explore', 'explore-catalog')}
                className="group inline-flex items-center gap-2.5 rounded-full bg-[#FF7138] px-7 py-4 text-sm font-bold text-[#101114] shadow-glow transition hover:brightness-110"
              >
                Explore Collection
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => navigate('custom-printing')}
                className="inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-[#191B20] px-7 py-4 text-sm font-semibold text-[#F6F5F2] transition hover:border-[#FF7138] hover:text-[#FF7138]"
              >
                <Upload className="h-4 w-4 text-[#FF7138]" />
                Start Custom Printing
              </button>
            </motion.div>

            {/* Studio Spec Telemetry */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.35 }}
              className="mt-12 grid grid-cols-3 gap-4 border-t border-white/10 pt-7"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#A4A5AD]">Layer Precision</p>
                <p className="mt-1 font-display text-lg font-bold text-[#F6F5F2]">25μm – 0.2mm</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#A4A5AD]">Studio Polymers</p>
                <p className="mt-1 font-display text-lg font-bold text-[#F6F5F2]">PLA · PETG · SLA</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#A4A5AD]">Custom Formats</p>
                <p className="mt-1 font-display text-lg font-bold text-[#F6F5F2]">STL · OBJ · STEP</p>
              </div>
            </motion.div>
          </div>

          {/* Right Immersive Studio Showcase */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="relative lg:col-span-6"
          >
            <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-[#191B20] shadow-2xl">
              <img
                src="/images/hero-studio.jpg"
                alt="PRINTORA curated 3D printed sculptures, gears, architectural miniatures, and desk organizers"
                className="aspect-[16/11] w-full object-cover transition-transform duration-1000 hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101114]/90 via-transparent to-black/20" />

              {/* Floating Studio Label */}
              <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/15 bg-[#101114]/80 px-3.5 py-1.5 backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-[#FF7138]" />
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#F6F5F2]">
                  Studio Showcase · Edition 04
                </span>
              </div>

              {/* Bottom Interactive Overlay */}
              <div className="absolute inset-x-5 bottom-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#FF7138]">
                    Imagine It. Design It. Print It.
                  </p>
                  <p className="mt-1 font-display text-lg font-semibold text-[#F6F5F2]">
                    Sculptural Luminaires · Gears · Architectural Models
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('custom-printing')}
                  className="shrink-0 rounded-xl border border-white/20 bg-[#101114]/85 px-4 py-2 text-xs font-semibold text-[#E9E3D9] backdrop-blur transition hover:border-[#FF7138] hover:text-[#FF7138]"
                >
                  Upload 3D File →
                </button>
              </div>
            </div>

            {/* Featured Mini Strip */}
            {featured.length > 0 && (
              <div className="mt-4 grid grid-cols-3 gap-3">
                {featured.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedProduct(item)}
                    className="group flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#191B20]/90 p-2.5 text-left transition hover:border-[#FF7138]/50"
                  >
                    <img
                      src={item.images[0] || '/images/prod-sculpture.jpg'}
                      alt={item.name}
                      className="h-11 w-11 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#F6F5F2] group-hover:text-[#FF7138]">
                        {item.name}
                      </p>
                      <p className="font-mono text-[10px] text-[#A4A5AD]">
                        ₹{item.base_price_inr.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Floating Quality Badge */}
            <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/10 bg-[#191B20] px-4 py-3 text-xs text-[#A4A5AD]">
              <span className="inline-flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#FF7138]" />
                Interactive Three.js 3D Preview on every model
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#E9E3D9]">
                <ShieldCheck className="h-4 w-4 text-[#FF7138]" />
                Studio QC
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
