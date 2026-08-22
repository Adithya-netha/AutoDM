'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  InstagramIcon,
  ZapIcon,
  SendIcon,
  CheckCircle2Icon,
} from '../icons';

interface TreeStep {
  step: string;
  side: 'left' | 'right';
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  highlight: string;
}

const TREE_STEPS: TreeStep[] = [
  {
    step: '01',
    side: 'left',
    icon: InstagramIcon,
    title: 'Follower comments your keyword',
    desc: 'Viewer comments #LINK, #GUIDE, or any custom trigger word on your Reel or Post.',
    highlight: 'Instant Trigger',
  },
  {
    step: '02',
    side: 'right',
    icon: ZapIcon,
    title: 'AutoDM verifies via API',
    desc: 'Delivers in under 1.5 seconds with zero password sharing and zero account risk.',
    highlight: '100% Secure',
  },
  {
    step: '03',
    side: 'left',
    icon: SendIcon,
    title: 'Direct Message sent',
    desc: 'Follower receives a private Instagram DM with your direct link or promo code.',
    highlight: '< 2s Delivery',
  },
  {
    step: '04',
    side: 'right',
    icon: CheckCircle2Icon,
    title: 'Follower converts',
    desc: 'Captures interested buyers immediately while their attention and intent is at its peak.',
    highlight: '+340% Click Rate',
  },
];

export default function FlowingWorkflow() {
  const [progress, setProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const animFrameRef = useRef<number | null>(null);
  const startTimestampRef = useRef<number | null>(null);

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
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;

    const cycleDuration = 3200;

    const animateLoop = (timestamp: number) => {
      if (!startTimestampRef.current) startTimestampRef.current = timestamp;
      const elapsed = timestamp - startTimestampRef.current;
      const currentProgress = (elapsed % cycleDuration) / cycleDuration;
      setProgress(currentProgress);
      animFrameRef.current = requestAnimationFrame(animateLoop);
    };

    animFrameRef.current = requestAnimationFrame(animateLoop);
    return () => {
      if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isVisible]);

  return (
    <div ref={containerRef} className="w-full max-w-4xl mx-auto py-8 px-4 text-left select-none">
      <div className="text-center space-y-3 mb-16">
        <h3 className="text-3xl font-semibold text-white tracking-tight">
          How It Works
        </h3>
        <p className="text-base text-slate-400">
          From initial comment to direct message delivery.
        </p>
      </div>

      <div className="relative space-y-12 sm:space-y-16">
        {TREE_STEPS.map((item, idx) => {
          const Icon = item.icon;
          const isLeft = item.side === 'left';
          const isLast = idx === TREE_STEPS.length - 1;

          const segStart = idx * 0.25;
          const segEnd = (idx + 1) * 0.25;
          const segFill = isLast
            ? 0
            : Math.max(0, Math.min(1, (progress - segStart) / (segEnd - segStart)));

          const isLit = progress >= segStart;
          const isCurrentHead = progress >= segStart && progress < segEnd;

          return (
            <div
              key={item.step}
              className="relative flex flex-col md:flex-row items-center justify-between group min-h-[120px]"
            >
              {/* Vertical Connecting Line */}
              {!isLast && (
                <div className="absolute left-6 md:left-1/2 -translate-x-1/2 top-1/2 h-[calc(100%+3rem)] sm:h-[calc(100%+4rem)] w-px bg-white/10 z-0 overflow-hidden pointer-events-none">
                  <div
                    className="w-full bg-ig-gradient transition-all"
                    style={{ height: `${segFill * 100}%` }}
                  />
                </div>
              )}

              {/* Center Node */}
              <div
                className={`relative md:absolute left-0 md:left-1/2 md:-translate-x-1/2 w-12 h-12 rounded-xl bg-slate-900/50 backdrop-blur-md border-2 flex items-center justify-center z-20 transition-all duration-300 shrink-0 ${
                  isLit
                    ? isCurrentHead
                      ? 'border-ig-pink shadow-[0_0_15px_rgba(225,48,108,0.5)] scale-110'
                      : 'border-ig-purple opacity-90'
                    : 'border-white/10 opacity-50'
                }`}
              >
                <Icon
                  className={`w-5 h-5 transition-colors duration-200 ${
                    isLit
                      ? isCurrentHead
                        ? 'text-white'
                        : 'text-slate-200'
                      : 'text-slate-500'
                  }`}
                />
              </div>

              {/* Left Branch Card */}
              <div
                className={`w-full md:w-1/2 pl-16 md:pl-0 md:pr-12 relative ${
                  isLeft ? 'md:block' : 'md:invisible md:pointer-events-none'
                }`}
              >
                <div className="hidden md:block absolute top-1/2 -translate-y-1/2 right-0 w-12 h-px pointer-events-none overflow-hidden bg-white/10 z-0">
                  <div
                    className={`w-full h-full bg-ig-gradient transition-all duration-300 ${
                      isLit ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </div>

                <div
                  className={`rounded-2xl p-6 border transition-all duration-300 relative flex flex-col justify-center min-h-[110px] backdrop-blur-md ${
                    isLeft ? 'md:text-right' : 'text-left'
                  } ${
                    isLit
                      ? isCurrentHead
                        ? 'bg-white/10 border-ig-pink shadow-[0_0_25px_rgba(225,48,108,0.25)] scale-[1.02]'
                        : 'bg-white/5 border-ig-purple/40 shadow-[0_0_15px_rgba(131,58,180,0.1)]'
                      : 'bg-white/5 border-white/5 opacity-50 backdrop-blur-sm'
                  }`}
                >
                  <div
                    className={`flex items-center gap-2 flex-wrap mb-2 ${
                      isLeft ? 'md:justify-end' : 'justify-start'
                    }`}
                  >
                    <span className="text-xs font-medium text-slate-500">
                      Step {item.step}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-md border transition-all duration-200 ${
                        isLit
                          ? 'bg-ig-gradient text-white border-transparent shadow-sm'
                          : 'bg-white/5 text-slate-400 border-white/10'
                      }`}
                    >
                      {item.highlight}
                    </span>
                  </div>

                  <h4 className={`text-base font-medium transition-colors duration-200 ${isLit ? 'text-white' : 'text-slate-400'}`}>
                    {item.title}
                  </h4>
                  <p className="text-sm text-slate-500 mt-1">{item.desc}</p>
                </div>
              </div>

              {/* Right Branch Card */}
              <div
                className={`w-full md:w-1/2 pl-16 md:pl-12 relative ${
                  !isLeft ? 'md:block' : 'hidden md:block md:invisible md:pointer-events-none'
                }`}
              >
                <div className="hidden md:block absolute top-1/2 -translate-y-1/2 left-0 w-12 h-px pointer-events-none overflow-hidden bg-white/10 z-0">
                  <div
                    className={`w-full h-full bg-ig-gradient transition-all duration-300 ${
                      isLit ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </div>

                <div
                  className={`rounded-2xl p-6 border transition-all duration-300 relative flex flex-col justify-center min-h-[110px] text-left backdrop-blur-md ${
                    isLit
                      ? isCurrentHead
                        ? 'bg-white/10 border-ig-pink shadow-[0_0_25px_rgba(225,48,108,0.25)] scale-[1.02]'
                        : 'bg-white/5 border-ig-purple/40 shadow-[0_0_15px_rgba(131,58,180,0.1)]'
                      : 'bg-white/5 border-white/5 opacity-50 backdrop-blur-sm'
                  }`}
                >
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="text-xs font-medium text-slate-500">
                      Step {item.step}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-md border transition-all duration-200 ${
                        isLit
                          ? 'bg-ig-gradient text-white border-transparent shadow-sm'
                          : 'bg-white/5 text-slate-400 border-white/10'
                      }`}
                    >
                      {item.highlight}
                    </span>
                  </div>

                  <h4 className={`text-base font-medium transition-colors duration-200 ${isLit ? 'text-white' : 'text-slate-400'}`}>
                    {item.title}
                  </h4>
                  <p className="text-sm text-slate-500 mt-1">{item.desc}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
