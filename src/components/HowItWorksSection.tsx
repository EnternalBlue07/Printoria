import React from 'react';
import { motion } from 'framer-motion';
import { Compass, Sliders, Cpu, PackageCheck, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';

const STEPS = [
  {
    num: '01',
    title: 'Discover',
    desc: 'Explore our collection of 3D printed products or upload your own STL, OBJ, 3MF, or STEP design.',
    icon: Compass,
  },
  {
    num: '02',
    title: 'Customize',
    desc: 'Choose your materials, colors, dimensions, infill density, and finishing requirements.',
    icon: Sliders,
  },
  {
    num: '03',
    title: 'Print',
    desc: 'Our printing engineers review tolerances, issue exact quotations, and produce your creation.',
    icon: Cpu,
  },
  {
    num: '04',
    title: 'Deliver',
    desc: 'Receive your finished, studio-inspected physical object packed safely at your doorstep.',
    icon: PackageCheck,
  },
];

export const HowItWorksSection: React.FC = () => {
  const { navigate } = useApp();

  return (
    <section className="border-y border-white/10 bg-[#191B20] py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.28em] text-[#FF7138]">
              HOW IT WORKS · STUDIO WORKFLOW
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F6F5F2] sm:text-5xl">
              From Idea to Object in Four Steps.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('custom-printing')}
            className="inline-flex items-center gap-2 self-start rounded-full border border-white/15 bg-[#202229] px-5 py-2.5 text-xs font-semibold text-[#F6F5F2] transition hover:border-[#FF7138] hover:text-[#FF7138]"
          >
            Launch Custom Print Request
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                className="group relative flex flex-col justify-between rounded-2xl border border-white/10 bg-[#202229] p-6 transition hover:border-[#FF7138]/40"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold tracking-widest text-[#FF7138]">
                      STEP {step.num}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#191B20] text-[#E9E3D9] transition group-hover:border-[#FF7138]/40 group-hover:text-[#FF7138]">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <h3 className="mt-6 font-display text-2xl font-bold text-[#F6F5F2]">{step.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#A4A5AD]">{step.desc}</p>
                </div>
                <div className="mt-6 h-[2px] w-10 bg-white/10 transition-all duration-300 group-hover:w-full group-hover:bg-[#FF7138]" />
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
