'use client';

import { useEffect, useRef, useState } from 'react';

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  /** Stagger delay class (see globals.css). */
  delayClass?: 'delay-100' | 'delay-200' | 'delay-300' | 'delay-400';
  threshold?: number;
}

/**
 * Client island that fades content in when scrolled into view.
 * Keeps the surrounding sections as server components so the landing
 * page ships minimal JavaScript.
 */
export default function Reveal({
  children,
  className = '',
  delayClass,
  threshold = 0.15,
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  return (
    <div
      ref={ref}
      className={`${className} ${inView ? `animate-fade-in-up ${delayClass ?? ''}` : 'opacity-0'}`}
    >
      {children}
    </div>
  );
}
