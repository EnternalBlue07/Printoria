import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', onClick }) => {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 40 : 32;
  const textClass =
    size === 'sm'
      ? 'text-base tracking-[0.22em]'
      : size === 'lg'
      ? 'text-2xl tracking-[0.26em]'
      : 'text-lg tracking-[0.24em]';

  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex items-center gap-3 text-left focus:outline-none"
      aria-label="PRINTORA Home"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="transition-transform duration-300 group-hover:scale-105"
      >
        <path
          d="M18 3L31 10.5V25.5L18 33L5 25.5V10.5L18 3Z"
          stroke="rgba(246,245,242,0.22)"
          strokeWidth="1.25"
          fill="#191B20"
        />
        {/* Extruded Isometric Print Layers */}
        <path d="M18 7.5L26.5 12.4L18 17.3L9.5 12.4L18 7.5Z" fill="#FF7138" />
        <path d="M9.5 15.6L18 20.5L26.5 15.6" stroke="#E9E3D9" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M9.5 19.8L18 24.7L26.5 19.8" stroke="#F6F5F2" strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M9.5 24L18 28.9L26.5 24" stroke="#FF7138" strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <div className="flex flex-col leading-none">
        <span className={`font-display font-bold text-[#F6F5F2] ${textClass}`}>PRINTORA</span>
        <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.28em] text-[#A4A5AD] group-hover:text-[#FF7138] transition-colors">
          3D STUDIO
        </span>
      </div>
    </button>
  );
};
