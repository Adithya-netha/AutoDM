import React from 'react';
import Link from 'next/link';
import { SendIcon } from './icons';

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
      badge: 'w-8 h-8 rounded-xl',
      icon: 'w-4 h-4',
      text: 'text-[15px]',
    },
    md: {
      badge: 'w-9 h-9 rounded-xl',
      icon: 'w-4 h-4',
      text: 'text-base sm:text-lg',
    },
    lg: {
      badge: 'w-10 h-10 rounded-xl',
      icon: 'w-5 h-5',
      text: 'text-xl',
    },
  }[size];

  const badgeStyles =
    badgeVariant === 'glass'
      ? 'bg-white/20 border border-white/30 text-white backdrop-blur-md shadow-xs'
      : 'bg-brand-gradient shadow-brand-sm text-white';

  const textStyles =
    theme === 'white'
      ? 'text-white'
      : 'text-surface-900';

  const content = (
    <div className={`inline-flex items-center gap-2.5 shrink-0 group ${className}`}>
      <div
        className={`${sizeConfig.badge} ${badgeStyles} flex items-center justify-center transition-transform duration-200 group-hover:scale-[1.03]`}
        aria-hidden="true"
      >
        <SendIcon className={`${sizeConfig.icon} text-white`} />
      </div>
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
