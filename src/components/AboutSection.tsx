import React from 'react';
import { motion } from 'framer-motion';
import { Layers, ShieldCheck, Wrench, Sparkles, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AboutSection: React.FC = () => {
  const { materials, navigate } = useApp();

  const capabilities = [
    {
      title: 'Multi-Process Additive Lab',
      desc: 'High-speed enclosed CoreXY FDM bays alongside 8K monochrome SLA photopolymer curing stations.',
      icon: Layers,
    },
    {
      title: 'Engineering Material Library',
      desc: 'Studio-grade PLA, impact-tough PETG, heat-resistant ABS, flexible TPU 95A, and fine SLA resins.',
      icon: Wrench,
    },
    {
      title: 'Manual Tolerance Verification',
      desc: 'Every custom file is inspected for manifold geometry, overhang angles, and structural wall thickness.',
      icon: ShieldCheck,
    },
    {
      title: 'Bespoke Post-Processing',
      desc: 'Support scar removal, brass heat-set inserts, vapor smoothing, and matte studio surface finishing.',
      icon: Sparkles,
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="lg:col-span-6"
        >
          <span className="font-mono text-xs uppercase tracking-[0.28em] text-[#FF7138]">
            ABOUT PRINTORA · DESIGN & MANUFACTURING STUDIO
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold leading-[1.08] tracking-tight text-[#F6F5F2] sm:text-5xl">
            WE DON&apos;T JUST PRINT OBJECTS. WE BRING IDEAS TO LIFE.
          </h2>
          <p className="mt-6 text-base leading-relaxed text-[#A4A5AD]">
            PRINTORA is a creative 3D printing studio combining computational design, industrial additive
            manufacturing, and hands-on craftsmanship to transform digital concepts into tactile,
            long-lasting physical objects.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-[#A4A5AD]">
            Whether you are furnishing a minimal architectural space, prototyping a precision planetary
            gearbox, or commissioning a one-off sculpture, our engineers partner with you from CAD
            inspection to final quality assurance.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {capabilities.map((cap) => {
              const Icon = cap.icon;
              return (
                <div key={cap.title} className="rounded-2xl border border-white/10 bg-[#191B20] p-4">
                  <Icon className="h-5 w-5 text-[#FF7138]" />
                  <h3 className="mt-3 font-display text-sm font-bold text-[#F6F5F2]">{cap.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#A4A5AD]">{cap.desc}</p>
                </div>
              );
            })}
          </div>
        </motion.div>

        <div className="space-y-5 lg:col-span-6">
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#191B20]">
            <img
              src="/images/prod-arch.jpg"
              alt="PRINTORA architectural scale modeling and precision material craftsmanship"
              className="aspect-[16/10] w-full object-cover"
            />
          </div>

          {/* Material Selection Matrix */}
          <div className="rounded-3xl border border-white/10 bg-[#202229] p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F6F5F2]">Studio Material Capabilities</h3>
              <button
                type="button"
                onClick={() => navigate('custom-printing')}
                className="font-mono text-xs text-[#FF7138] hover:underline"
              >
                Request Material Sample →
              </button>
            </div>
            <div className="mt-4 divide-y divide-white/10">
              {materials.map((mat) => (
                <div key={mat.code} className="flex items-start justify-between gap-4 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#FF7138]" />
                      <span className="font-mono text-xs font-bold text-[#F6F5F2]">{mat.code}</span>
                      <span className="text-xs font-medium text-[#E9E3D9]">{mat.name}</span>
                    </div>
                    <p className="mt-1 pl-5 text-xs text-[#A4A5AD]">{mat.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
