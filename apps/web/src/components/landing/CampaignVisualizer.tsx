'use client';

import React, { useEffect, useRef, useState } from 'react';
import { InstagramIcon, SendIcon, ZapIcon, SparklesIcon } from '../icons';

export default function CampaignVisualizer() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className={`w-full max-w-5xl mx-auto mt-24 mb-12 relative transition-all duration-1000 ${
        inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
      }`}
    >
      {/* Background glow for the mockup */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[80%] bg-ig-pink/20 blur-[120px] rounded-full pointer-events-none -z-10" />

      {/* Main Mockup Window */}
      <div className="rounded-2xl border border-white/10 bg-[#0A0A0A]/80 backdrop-blur-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Window Header */}
        <div className="h-12 border-b border-white/10 bg-white/5 flex items-center px-4 gap-2">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-rose-500/80" />
            <div className="w-3 h-3 rounded-full bg-amber-500/80" />
            <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
          </div>
          <div className="mx-auto flex items-center gap-2 px-3 py-1 rounded-md bg-black/40 border border-white/5 text-xs text-slate-400 font-medium">
            <SparklesIcon className="w-3.5 h-3.5 text-ig-pink" />
            autodm.com/campaigns/new
          </div>
        </div>

        {/* Window Body */}
        <div className="p-6 md:p-10 flex flex-col md:flex-row gap-8">
          
          {/* Left Side: Campaign Configuration Flow */}
          <div className="flex-1 space-y-6">
            <div className="space-y-1 mb-8">
              <h4 className="text-xl font-semibold text-white">Create Automation</h4>
              <p className="text-sm text-slate-400">Set up your trigger and response in seconds.</p>
            </div>

            {/* Step 1: Trigger */}
            <div className="relative pl-10">
              <div className="absolute left-0 top-1 w-6 h-6 rounded-full bg-ig-gradient flex items-center justify-center text-xs font-bold text-white shadow-md z-10">
                1
              </div>
              <div className="absolute left-3 top-7 bottom-[-1.5rem] w-px bg-white/10 z-0" />
              <div className="p-4 rounded-xl border border-white/10 bg-white/5 backdrop-blur-md">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-lg bg-black/40 border border-white/5">
                    <InstagramIcon className="w-4 h-4 text-slate-300" />
                  </div>
                  <span className="text-sm font-medium text-white">Select the post</span>
                </div>
                <div className="flex gap-2 mt-2">
                  <div className="w-12 h-12 rounded-md bg-white/10 border border-white/5 flex items-center justify-center overflow-hidden">
                     <div className="w-full h-full bg-gradient-to-tr from-indigo-500/20 to-purple-500/20" />
                  </div>
                  <div className="w-12 h-12 rounded-md bg-white/5 border border-white/5 border-dashed flex items-center justify-center text-slate-500 text-xs">
                    +
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Keyword */}
            <div className="relative pl-10">
              <div className="absolute left-0 top-1 w-6 h-6 rounded-full bg-ig-gradient flex items-center justify-center text-xs font-bold text-white shadow-md z-10">
                2
              </div>
              <div className="absolute left-3 top-7 bottom-[-1.5rem] w-px bg-white/10 z-0" />
              <div className="p-4 rounded-xl border border-white/10 bg-white/5 backdrop-blur-md">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-lg bg-black/40 border border-white/5">
                    <ZapIcon className="w-4 h-4 text-ig-pink" />
                  </div>
                  <span className="text-sm font-medium text-white">Set the keyword</span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-sm text-ig-pink font-semibold">
                  #LINK
                </div>
              </div>
            </div>

            {/* Step 3: Action */}
            <div className="relative pl-10">
              <div className="absolute left-0 top-1 w-6 h-6 rounded-full bg-ig-gradient flex items-center justify-center text-xs font-bold text-white shadow-md z-10">
                3
              </div>
              <div className="p-4 rounded-xl border border-white/10 bg-white/5 backdrop-blur-md border-l-2 border-l-ig-pink shadow-[0_0_20px_rgba(225,48,108,0.1)]">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-lg bg-black/40 border border-white/5">
                    <SendIcon className="w-4 h-4 text-emerald-400" />
                  </div>
                  <span className="text-sm font-medium text-white">Set the message you want to send</span>
                </div>
                <div className="p-3 rounded-lg bg-black/40 border border-white/10 text-sm text-slate-300">
                  Hey there! 👋 Here is the link you requested: <span className="text-blue-400 underline">https://autodm.com/offer</span>
                </div>
              </div>
            </div>

            <div className="pl-10 mt-6">
              <button className="w-full py-3 rounded-xl bg-ig-gradient text-white font-bold text-sm shadow-[0_0_20px_rgba(225,48,108,0.3)] hover:scale-[1.02] transition-transform">
                Launch Campaign
              </button>
            </div>
          </div>

          {/* Right Side: Live Preview */}
          <div className="w-full md:w-[320px] shrink-0">
            <div className="p-4 rounded-2xl border border-white/10 bg-black/60 shadow-inner h-full flex flex-col">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/10">
                <span className="text-sm font-semibold text-white">Preview</span>
                <span className="text-xs px-2 py-0.5 rounded-md bg-white/10 text-slate-300">Instagram</span>
              </div>
              
                {/* Simulated User Comment */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-2">
                    <InstagramIcon className="w-3.5 h-3.5" />
                    <span>Comment Received</span>
                  </div>
                  <div className="flex gap-3 items-start">
                    <div className="w-8 h-8 rounded-full bg-slate-800 shrink-0" />
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-300 mb-0.5">@sarah_creator</span>
                      <div className="text-sm text-slate-200">
                        Send me the <span className="text-ig-pink font-bold">#LINK</span> please! 🔥
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500 font-medium">
                        <span>2m</span>
                        <span>Reply</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="w-px h-6 bg-white/10 ml-4 my-2" />

                {/* Simulated AutoDM Reply */}
                <div className="flex flex-col gap-1 mt-1">
                  <div className="flex items-center justify-end gap-1.5 text-xs font-semibold text-emerald-400 mb-2">
                    <SendIcon className="w-3.5 h-3.5" />
                    <span>DM Sent Instantly</span>
                  </div>
                  <div className="flex gap-3 items-end flex-row-reverse">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-ig-yellow to-ig-pink shrink-0 p-1.5 flex items-center justify-center shadow-lg">
                      <SparklesIcon className="w-full h-full text-white" />
                    </div>
                    <div className="p-3.5 rounded-2xl rounded-br-sm bg-ig-gradient text-sm text-white shadow-[0_0_15px_rgba(225,48,108,0.3)]">
                      Hey there! 👋 Here is the link you requested: <br/>
                      <span className="underline opacity-90 font-medium mt-1 inline-block">https://autodm.com/offer</span>
                    </div>
                  </div>
                </div>

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
