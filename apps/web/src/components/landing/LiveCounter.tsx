'use client';

import React, { useState, useEffect, useRef } from 'react';
import { StarIcon, ZapIcon, UsersIcon } from '../icons';

export default function LiveCounter() {
  const [creatorCount, setCreatorCount] = useState(0);
  const [dmDisplay, setDmDisplay] = useState('0');
  const [isDone, setIsDone] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;

    const duration = 1800;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);

      setCreatorCount(Math.floor(easeOut * 250));

      const rawK = Math.floor(easeOut * 1000);
      if (progress < 1) {
        if (rawK >= 990) {
          setDmDisplay('1M+');
        } else if (rawK >= 100) {
          setDmDisplay(`${rawK}k+`);
        } else if (rawK > 0) {
          setDmDisplay(`${rawK * 10}k+`);
        } else {
          setDmDisplay('0');
        }
        requestAnimationFrame(animate);
      } else {
        setCreatorCount(250);
        setDmDisplay('1M+');
        setIsDone(true);
      }
    };

    requestAnimationFrame(animate);
  }, [isVisible]);

  const cards = [
    {
      key: 'rating',
      delay: 'delay-100',
      content: (
        <>
          <div className="flex flex-col items-center gap-2">
            <div className="flex text-ig-yellow justify-center gap-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <StarIcon key={i} className="w-5 h-5 drop-shadow-[0_0_8px_rgba(252,175,69,0.5)]" />
              ))}
            </div>
          </div>
          <div>
            <div className="text-3xl font-semibold text-white tracking-tight">4.9 / 5.0</div>
            <div className="text-sm font-medium text-slate-400 mt-0.5">Creator Satisfaction</div>
          </div>
        </>
      ),
    },
    {
      key: 'creators',
      delay: 'delay-200',
      content: (
        <>
          <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center shadow-lg">
            <UsersIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="text-3xl font-semibold text-white tracking-tight">
              {creatorCount}+
            </div>
            <div className="text-sm font-medium text-slate-400 mt-0.5">Active Creators</div>
          </div>
        </>
      ),
    },
    {
      key: 'dms',
      delay: 'delay-300',
      content: (
        <>
          <div className="w-12 h-12 rounded-xl bg-ig-pink/20 border border-ig-pink/30 text-ig-pink flex items-center justify-center shadow-[0_0_15px_rgba(225,48,108,0.3)]">
            <ZapIcon className="w-6 h-6" />
          </div>
          <div>
            <div className={`text-3xl font-semibold tracking-tight text-white transition-opacity ${isDone ? 'opacity-100' : 'opacity-90'}`}>
              {dmDisplay}
            </div>
            <div className="text-sm font-medium text-slate-400 mt-0.5">DMs Delivered</div>
          </div>
        </>
      ),
    },
  ];

  return (
    <div ref={containerRef} className="pt-2 max-w-4xl mx-auto select-none">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
        {cards.map(({ key, delay, content }) => (
          <div
            key={key}
            className={`p-10 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-lg flex flex-col items-center justify-center gap-6 hover:bg-white/10 transition-all hover:-translate-y-1 hover:border-white/20 shadow-lg ${
              isVisible ? `animate-fade-in-up ${delay}` : 'opacity-0'
            }`}
          >
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}
