import React from 'react';
import Link from 'next/link';

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  href?: string;
  asLink?: boolean;
  theme?: 'dark' | 'light' | 'white';
  badgeVariant?: 'solid' | 'glass';
  wordmarkClassName?: string;
  className?: string;
}

export function BrandIcon({
  size = 'sm',
  variant = 'solid',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'solid' | 'glass';
  className?: string;
}) {
  const sizeMap = {
    sm: { px: 32 },
    md: { px: 38 },
    lg: { px: 44 },
  }[size];

  return (
    <svg
      width={sizeMap.px}
      height={sizeMap.px}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 transition-transform duration-200 group-hover:scale-[1.04] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`bgGrad-${size}-${variant}`} x1="0%" y1="0%" x2="100%" y2="100%">
          {variant === 'glass' ? (
            <>
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.12" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#D62976" />
              <stop offset="100%" stopColor="#962FBF" />
            </>
          )}
        </linearGradient>

        <radialGradient id={`glow-${size}-${variant}`} cx="15%" cy="15%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={variant === 'glass' ? '0.2' : '0.34'} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>

        <filter id={`shadow-${size}-${variant}`} x="-25%" y="-25%" width="160%" height="160%">
          <feDropShadow dx="1.6" dy="3.6" stdDeviation="3.2" floodColor="#140523" floodOpacity="0.36" />
        </filter>
      </defs>

      {/* Squircle Badge Container */}
      <rect
        width="100"
        height="100"
        rx="26"
        fill={`url(#bgGrad-${size}-${variant})`}
        stroke={variant === 'glass' ? 'rgba(255, 255, 255, 0.35)' : 'none'}
        strokeWidth={variant === 'glass' ? '1.5' : '0'}
      />
      <rect width="100" height="100" rx="26" fill={`url(#glow-${size}-${variant})`} />

      {/* Origami Paper Plane with Shadow */}
      <g filter={`url(#shadow-${size}-${variant})`}>
        {/* Right Wing (Under/shaded facet) */}
        <polygon points="71.5,28.5 46.75,53.25 55.75,73.5" fill="#ECE5F3" />
        {/* Left Wing (Top/illuminated facet) */}
        <polygon points="71.5,28.5 26.5,44.25 46.75,53.25" fill="#FFFFFF" />
        {/* Center fold definition seam */}
        <line x1="71.5" y1="28.5" x2="46.75" y2="53.25" stroke="#C8BED6" strokeWidth="0.9" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export default function BrandLogo({
  size = 'sm',
  showWordmark = true,
  href = '/',
  asLink = true,
  theme = 'dark',
  badgeVariant = 'solid',
  wordmarkClassName = '',
  className = '',
}: BrandLogoProps) {
  const sizeConfig = {
    sm: {
      text: 'text-[15px]',
    },
    md: {
      text: 'text-base sm:text-lg',
    },
    lg: {
      text: 'text-xl',
    },
  }[size];

  const textStyles =
    theme === 'white'
      ? 'text-white'
      : 'text-surface-900';

  const content = (
    <div className={`inline-flex items-center gap-2.5 shrink-0 group ${className}`}>
      <BrandIcon size={size} variant={badgeVariant} />
      {showWordmark && (
        <span className={`${sizeConfig.text} font-extrabold ${textStyles} tracking-tight select-none ${wordmarkClassName}`}>
          Drop Autopilot
        </span>
      )}
    </div>
  );

  if (asLink && href) {
    return (
      <Link href={href} className="inline-flex items-center shrink-0">
        {content}
      </Link>
    );
  }

  return content;
}
