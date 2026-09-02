'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  InstagramIcon,
  HeartIcon,
  CheckCircle2Icon,
  ShieldCheckIcon,
  ZapIcon,
  TrendingUpIcon,
  LinkIcon,
  MusicIcon,
  CameraIcon,
  MicIcon,
} from '../icons';

interface DemoPreset {
  id: string;
  name: string;
  badge: string;
  category: string;
  creatorHandle: string;
  creatorAvatar: string;
  followers: string;
  postsCount: string;
  reelBg: string;
  reelHook: string;
  reelCaption: string;
  reelLikes: string;
  reelComments: string;
  reelShares: string;
  audioName: string;
  keyword: string;
  commentUser: string;
  commentUserAvatar: string;
  dmGreeting: string;
  dmLinkTitle: string;
  dmLinkUrl: string;
}

const PRESETS: DemoPreset[] = [
  {
    id: 'guide',
    name: 'Lead Magnet & Free Guide',
    badge: 'Creator & Educator',
    category: 'Lead Generation',
    creatorHandle: 'alex.growth',
    creatorAvatar: 'from-amber-400 via-rose-500 to-purple-600',
    followers: '142K',
    postsCount: '318',
    reelBg: 'linear-gradient(180deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)',
    reelHook: 'How I generate 40,000+ leads every month on autopilot',
    reelCaption: 'Drop "LINK" in comments and I will send you my exact Notion growth blueprint instantly.',
    reelLikes: '38.4K',
    reelComments: '1,892',
    reelShares: '4.2K',
    audioName: 'alex.growth · Original Audio',
    keyword: 'LINK',
    commentUser: 'sarah.designs',
    commentUserAvatar: 'from-pink-500 to-rose-500',
    dmGreeting: 'Hey Sarah! Here is your instant access to the 2026 Instagram Growth Blueprint Notion template:',
    dmLinkTitle: 'Instagram Growth Blueprint · Notion Template',
    dmLinkUrl: 'notion.so/alexgrowth/blueprint-2026',
  },
  {
    id: 'discount',
    name: 'E-Commerce VIP Promo',
    badge: 'E-Commerce Brand',
    category: 'Product Sales',
    creatorHandle: 'urban.fits',
    creatorAvatar: 'from-rose-500 via-orange-500 to-amber-500',
    followers: '85K',
    postsCount: '194',
    reelBg: 'linear-gradient(180deg, #18181b 0%, #3f3f46 50%, #18181b 100%)',
    reelHook: 'Summer 2026 Streetwear drop is officially live',
    reelCaption: 'Comment "VIP" below to get our secret 25% off launch coupon delivered straight to your DMs.',
    reelLikes: '52.1K',
    reelComments: '3,410',
    reelShares: '8.9K',
    audioName: 'urban.fits · Trending Beat',
    keyword: 'VIP',
    commentUser: 'marcus_v',
    commentUserAvatar: 'from-cyan-500 to-blue-600',
    dmGreeting: 'Thanks for supporting us! Here is your exclusive 25% off VIP checkout code for the summer collection:',
    dmLinkTitle: 'Claim 25% Off Summer Collection Drop',
    dmLinkUrl: 'urbanfits.shop/vip-summer-sale',
  },
  {
    id: 'webinar',
    name: 'Live Masterclass Pass',
    badge: 'Coaches & Agencies',
    category: 'Event Booking',
    creatorHandle: 'scale.mastery',
    creatorAvatar: 'from-emerald-400 to-teal-600',
    followers: '64K',
    postsCount: '142',
    reelBg: 'linear-gradient(180deg, #022c22 0%, #064e3b 50%, #022c22 100%)',
    reelHook: 'How our agency scaled from $5k to $60k/mo in 90 days',
    reelCaption: 'Comment "PASS" to grab a free VIP ticket to Thursday live masterclass.',
    reelLikes: '21.7K',
    reelComments: '1,120',
    reelShares: '2.8K',
    audioName: 'scale.mastery · Masterclass Voice',
    keyword: 'PASS',
    commentUser: 'claire_agency',
    commentUserAvatar: 'from-violet-500 to-indigo-600',
    dmGreeting: 'You are officially registered for Thursday live session. Tap below to claim your seat:',
    dmLinkTitle: 'VIP Masterclass Access Pass · Thursday 7 PM',
    dmLinkUrl: 'masterclass.live/agency-scaling',
  },
];

type Step = 1 | 2 | 3;

export default function PhoneDemoAnimation() {
  const [selectedPreset, setSelectedPreset] = useState<DemoPreset>(PRESETS[0]);
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [typedComment, setTypedComment] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [commentPosted, setCommentPosted] = useState<boolean>(false);
  const [isCommentTapped, setIsCommentTapped] = useState<boolean>(false);
  const [isUserInteracting, setIsUserInteracting] = useState<boolean>(false);

  // Animation timeline for step 1, 2, 3
  useEffect(() => {
    let tapTimeout: ReturnType<typeof setTimeout> | undefined;
    let openDrawerTimeout: ReturnType<typeof setTimeout> | undefined;
    let startTypingTimeout: ReturnType<typeof setTimeout> | undefined;
    let postTimeout: ReturnType<typeof setTimeout> | undefined;
    let typeInterval: ReturnType<typeof setInterval> | undefined;
    let nextStepTimeout: ReturnType<typeof setTimeout> | undefined;

    // If user recently interacted, pause the automated step cycling for 8s
    if (isUserInteracting) {
      const resumeTimeout = setTimeout(() => {
        setIsUserInteracting(false);
      }, 8000);
      return () => clearTimeout(resumeTimeout);
    }

    if (currentStep === 1) {
      setIsDrawerOpen(false);
      setIsCommentTapped(false);
      setTypedComment('');
      setIsTyping(false);
      setCommentPosted(false);

      // 1. After 700ms: Simulate user tapping the comments icon on the Reel
      tapTimeout = setTimeout(() => {
        setIsCommentTapped(true);
      }, 700);

      // 2. After 1000ms: Open comments bottom sheet
      openDrawerTimeout = setTimeout(() => {
        setIsDrawerOpen(true);
      }, 1000);

      // 3. After 1400ms: Start typing keyword
      startTypingTimeout = setTimeout(() => {
        setIsTyping(true);
        const targetText = selectedPreset.keyword;
        let currentIndex = 0;

        typeInterval = setInterval(() => {
          if (currentIndex < targetText.length) {
            setTypedComment(targetText.slice(0, currentIndex + 1));
            currentIndex++;
          } else {
            if (typeInterval) clearInterval(typeInterval);
            setIsTyping(false);
            // 4. After typing finishes: trigger post
            postTimeout = setTimeout(() => {
              setCommentPosted(true);
            }, 350);
          }
        }, 150);
      }, 1400);

      // 5. After 3800ms: Progress to Step 2 (Notification)
      nextStepTimeout = setTimeout(() => {
        setCurrentStep(2);
      }, 3800);
    } else if (currentStep === 2) {
      setIsDrawerOpen(true);
      setCommentPosted(true);
      nextStepTimeout = setTimeout(() => {
        setCurrentStep(3);
      }, 3400);
    } else if (currentStep === 3) {
      nextStepTimeout = setTimeout(() => {
        setCurrentStep(1);
      }, 5500);
    }

    return () => {
      if (tapTimeout) clearTimeout(tapTimeout);
      if (openDrawerTimeout) clearTimeout(openDrawerTimeout);
      if (startTypingTimeout) clearTimeout(startTypingTimeout);
      if (postTimeout) clearTimeout(postTimeout);
      if (typeInterval) clearInterval(typeInterval);
      if (nextStepTimeout) clearTimeout(nextStepTimeout);
    };
  }, [currentStep, selectedPreset, isUserInteracting]);

  const handleStepClick = useCallback((step: Step) => {
    setIsUserInteracting(true);
    setCurrentStep(step);
    if (step === 1) {
      setIsDrawerOpen(true);
      setCommentPosted(true);
      setTypedComment(selectedPreset.keyword);
    } else if (step === 2) {
      setIsDrawerOpen(true);
      setCommentPosted(true);
    }
  }, [selectedPreset.keyword]);

  const handlePresetSelect = (preset: DemoPreset) => {
    setIsUserInteracting(true);
    setSelectedPreset(preset);
    setCurrentStep(1);
  };

  return (
    <div className="w-full max-w-5xl mx-auto">
      
      {/* ── Preset Category Switcher ── */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-12 p-1.5 bg-surface-100/70 backdrop-blur-md rounded-2xl border border-surface-200/80 max-w-2xl mx-auto shadow-inner">
        {PRESETS.map((preset) => {
          const isSelected = selectedPreset.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePresetSelect(preset)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer flex items-center gap-2 ${
                isSelected
                  ? 'bg-white text-surface-900 shadow-brand-sm scale-[1.02] border border-brand-200'
                  : 'text-surface-600 hover:text-surface-900 hover:bg-white/60'
              }`}
            >
              <span className="font-semibold">{preset.name}</span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                  isSelected ? 'bg-brand-50 text-brand-700 border border-brand-200' : 'bg-surface-200/70 text-surface-500'
                }`}
              >
                #{preset.keyword}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── Main Grid: Left Roadmap Steps / Right Full-Screen iPhone 16 Pro ── */}
      <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        
        {/* Left 6 Cols: Step Cards Roadmap */}
        <div className="lg:col-span-6 space-y-6 order-2 lg:order-1">
          
          <div className="space-y-2 text-center lg:text-left">
            <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-xs font-bold shadow-xs">
              Interactive Walkthrough
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-surface-900 tracking-tight">
              How <span className="text-transparent bg-clip-text bg-brand-gradient">Drop Autopilot</span> Works
            </h3>
            <p className="text-sm text-surface-600 leading-relaxed">
              Turn your Instagram comments into sales, leads, and sign-ups on 100% autopilot. Click any step to preview:
            </p>
          </div>

          {/* Interactive Step Cards */}
          <div className="space-y-3 relative">
            
            {/* Step 1 Card */}
            <div
              onClick={() => handleStepClick(1)}
              className={`p-4 sm:p-4.5 rounded-2xl border transition-all duration-200 cursor-pointer relative overflow-hidden ${
                currentStep === 1
                  ? 'bg-white border-brand-400 shadow-brand-md ring-2 ring-brand-500/15 scale-[1.01]'
                  : 'bg-white/80 border-surface-200 hover:bg-white hover:border-surface-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 transition-all ${
                    currentStep === 1
                      ? 'bg-brand-gradient text-white shadow-brand-sm'
                      : 'bg-surface-100 text-surface-500 border border-surface-200'
                  }`}
                >
                  01
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-bold text-surface-900">Follower comments your keyword</div>
                    {currentStep === 1 && (
                      <span className="badge bg-brand-50 text-brand-700 border border-brand-200/80 text-[10px] font-bold flex items-center gap-1.5 shadow-xs">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                        </span>
                        Step 1 · Trigger
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-surface-500 mt-1 leading-relaxed">
                    Your follower leaves a comment with your designated keyword{' '}
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200 font-mono font-bold text-[11px]">
                      #{selectedPreset.keyword}
                    </span>{' '}
                    on your Reel or post.
                  </div>
                </div>
              </div>
              {currentStep === 1 && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-brand-gradient" />
              )}
            </div>

            {/* Step 2 Card */}
            <div
              onClick={() => handleStepClick(2)}
              className={`p-4 sm:p-4.5 rounded-2xl border transition-all duration-200 cursor-pointer relative overflow-hidden ${
                currentStep === 2
                  ? 'bg-white border-brand-400 shadow-brand-md ring-2 ring-brand-500/15 scale-[1.01]'
                  : 'bg-white/80 border-surface-200 hover:bg-white hover:border-surface-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 transition-all ${
                    currentStep === 2
                      ? 'bg-brand-gradient text-white shadow-brand-sm'
                      : 'bg-surface-100 text-surface-500 border border-surface-200'
                  }`}
                >
                  02
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-bold text-surface-900">Drop Autopilot sends the message instantly</div>
                    {currentStep === 2 && (
                      <span className="badge bg-brand-50 text-brand-700 border border-brand-200/80 text-[10px] font-bold flex items-center gap-1.5 shadow-xs">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                        </span>
                        Step 2 · Delivery
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-surface-500 mt-1 leading-relaxed">
                    Drop Autopilot immediately detects the comment via official Meta webhooks and sends your customized message and link straight to their DMs in under 1.5 seconds.
                  </div>
                </div>
              </div>
              {currentStep === 2 && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-brand-gradient" />
              )}
            </div>

            {/* Step 3 Card */}
            <div
              onClick={() => handleStepClick(3)}
              className={`p-4 sm:p-4.5 rounded-2xl border transition-all duration-200 cursor-pointer relative overflow-hidden ${
                currentStep === 3
                  ? 'bg-white border-brand-400 shadow-brand-md ring-2 ring-brand-500/15 scale-[1.01]'
                  : 'bg-white/80 border-surface-200 hover:bg-white hover:border-surface-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 transition-all ${
                    currentStep === 3
                      ? 'bg-brand-gradient text-white shadow-brand-sm'
                      : 'bg-surface-100 text-surface-500 border border-surface-200'
                  }`}
                >
                  03
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-bold text-surface-900">Follower opens your link &amp; converts</div>
                    {currentStep === 3 && (
                      <span className="badge bg-brand-50 text-brand-700 border border-brand-200/80 text-[10px] font-bold flex items-center gap-1.5 shadow-xs">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                        </span>
                        Step 3 · Conversion
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-surface-500 mt-1 leading-relaxed">
                    They receive your message within seconds, tap the rich preview link card, and access your resource, store, or landing page without waiting.
                  </div>
                </div>
              </div>
              {currentStep === 3 && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-brand-gradient" />
              )}
            </div>
          </div>

          {/* ── High-Converting Meta Graph API Security & Trust Card ── */}
          <div className="glass-card p-5 space-y-3.5 border-surface-200/90 shadow-sm">
            <div className="flex items-center justify-between pb-2 border-b border-surface-100">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-emerald-50 text-accent-emerald flex items-center justify-center shadow-xs border border-emerald-200/60">
                  <ShieldCheckIcon className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-bold text-surface-900 tracking-tight">
                  Official Meta Graph API Protection
                </span>
              </div>
              <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold shadow-xs">
                Zero Ban Risk
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-surface-600 leading-snug">
              <div className="flex items-start gap-2">
                <CheckCircle2Icon className="w-4 h-4 text-accent-emerald shrink-0 mt-0.5" />
                <span>
                  <strong className="text-surface-900 font-semibold">Zero Password Sharing</strong> &mdash; Connect via official Meta OAuth 2.0. We never see your credentials.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2Icon className="w-4 h-4 text-accent-emerald shrink-0 mt-0.5" />
                <span>
                  <strong className="text-surface-900 font-semibold">Smart Rate Pacing</strong> &mdash; Intelligent throttles protect your account from Meta hourly limits.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2Icon className="w-4 h-4 text-accent-emerald shrink-0 mt-0.5" />
                <span>
                  <strong className="text-surface-900 font-semibold">100% Cloud-Powered</strong> &mdash; Runs 24/7 on servers without browser extensions or leaving your PC on.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2Icon className="w-4 h-4 text-accent-emerald shrink-0 mt-0.5" />
                <span>
                  <strong className="text-surface-900 font-semibold">Instant Link Cards</strong> &mdash; Follower receives rich, clickable card attachments straight in their DM.
                </span>
              </div>
            </div>
          </div>

          {/* Micro Proof Chips */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-surface-200 text-xs font-semibold text-surface-700 shadow-xs">
              <CheckCircle2Icon className="w-3.5 h-3.5 text-accent-emerald shrink-0" />
              <span>Verified Meta Partner API</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-surface-200 text-xs font-semibold text-surface-700 shadow-xs">
              <ZapIcon className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>&lt; 1.5s Instant Delivery</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-surface-200 text-xs font-semibold text-surface-700 shadow-xs">
              <TrendingUpIcon className="w-3.5 h-3.5 text-brand-600 shrink-0" />
              <span>340% Higher Click Rate</span>
            </div>
          </div>
        </div>

        {/* Right 6 Cols: Clean Edge-to-Edge iPhone 16 Pro Mockup */}
        <div className="lg:col-span-6 flex justify-center order-1 lg:order-2">
          
          {/* ══════════════════════════════════════════════════════════════════════════════ */}
          {/* iPHONE 16 PRO HARDWARE CHASSIS (Clean Bezel & Floating Dynamic Island)         */}
          {/* ══════════════════════════════════════════════════════════════════════════════ */}
          <div className="relative select-none py-2">
            
            {/* Left Hardware Buttons: Action Button + Volume Up + Volume Down */}
            <div className="absolute -left-[3px] top-[108px] w-[3px] h-[24px] bg-[#3a393d] rounded-l-sm" />
            <div className="absolute -left-[3px] top-[148px] w-[3px] h-[45px] bg-[#3a393d] rounded-l-sm" />
            <div className="absolute -left-[3px] top-[204px] w-[3px] h-[45px] bg-[#3a393d] rounded-l-sm" />

            {/* Right Hardware Buttons: Power / Siri Button + Camera Control */}
            <div className="absolute -right-[3px] top-[160px] w-[3px] h-[68px] bg-[#3a393d] rounded-r-sm" />
            <div className="absolute -right-[3px] top-[300px] w-[3px] h-[48px] bg-[#3a393d] rounded-r-sm" />

            {/* Titanium Body Outer Ring */}
            <div className="relative w-[320px] sm:w-[336px] max-w-full h-[668px] rounded-[52px] bg-gradient-to-b from-[#4a494e] via-[#2d2c30] to-[#424145] p-[3px] shadow-[0_30px_90px_-20px_rgba(0,0,0,0.65),0_0_0_1px_rgba(255,255,255,0.12)]">
              
              {/* Ultra-Thin 2.5px Black OLED Bezel */}
              <div className="w-full h-full rounded-[49px] bg-black p-[2.5px] relative overflow-hidden">
                
                {/* ── True iPhone 16 Pro Dynamic Island (Floats cleanly over screen) ── */}
                <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-[96px] h-[26px] bg-black rounded-full z-30 flex items-center justify-between px-3 shadow-md pointer-events-none ring-1 ring-white/10">
                  {/* Camera lens optical reflection */}
                  <div className="w-2.5 h-2.5 rounded-full bg-[#0d0d12] ring-1 ring-blue-950/60" />
                  {/* Proximity / light sensor */}
                  <div className="w-2.5 h-2.5 rounded-full bg-[#080808]" />
                </div>

                {/* ── Dynamic Floating iOS Status Bar ── */}
                <div
                  className={`absolute top-0 inset-x-0 h-10 px-6 pt-1 flex items-center justify-between text-[12px] font-semibold z-20 pointer-events-none transition-colors duration-300 ${
                    currentStep === 3 ? 'text-surface-900' : 'text-white'
                  }`}
                >
                  <span className="font-bold tracking-tight">9:41</span>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    {/* Cellular signal bars */}
                    <div className="flex items-end gap-[1.5px] h-2.5">
                      <div className={`w-[2px] h-1 rounded-[0.5px] ${currentStep === 3 ? 'bg-surface-900' : 'bg-white'}`} />
                      <div className={`w-[2px] h-1.5 rounded-[0.5px] ${currentStep === 3 ? 'bg-surface-900' : 'bg-white'}`} />
                      <div className={`w-[2px] h-2 rounded-[0.5px] ${currentStep === 3 ? 'bg-surface-900' : 'bg-white'}`} />
                      <div className={`w-[2px] h-2.5 rounded-[0.5px] ${currentStep === 3 ? 'bg-surface-900' : 'bg-white'}`} />
                    </div>
                    <span className="font-bold text-[10px]">5G</span>
                    {/* Battery icon */}
                    <div className={`w-5 h-2.5 border rounded-[3px] p-[1px] flex items-center relative ml-0.5 ${
                      currentStep === 3 ? 'border-surface-900' : 'border-white'
                    }`}>
                      <div className={`w-full h-full rounded-[1px] ${
                        currentStep === 3 ? 'bg-surface-900' : 'bg-white'
                      }`} />
                      <div className={`absolute -right-[2.5px] top-1/2 -translate-y-1/2 w-[1.5px] h-1 rounded-r-sm ${
                        currentStep === 3 ? 'bg-surface-900' : 'border-white bg-white'
                      }`} />
                    </div>
                  </div>
                </div>

                {/* ══════════════════════════════════════════════════════════════════ */}
                {/* 100% FULL-BLEED DISPLAY VIEWPORT                                   */}
                {/* ══════════════════════════════════════════════════════════════════ */}
                <div className="w-full h-full rounded-[46px] overflow-hidden relative">
                  
                  {/* ────────────────────────────────────────────────────────────── */}
                  {/* SCREEN 1 & 2: REEL WITH ANIMATED OPENING COMMENTS DRAWER       */}
                  {/* ────────────────────────────────────────────────────────────── */}
                  <div
                    className={`absolute inset-0 flex flex-col justify-between pt-11 transition-all duration-500 ${
                      currentStep === 3
                        ? 'opacity-0 scale-95 pointer-events-none'
                        : 'opacity-100 scale-100'
                    }`}
                    style={{ background: selectedPreset.reelBg }}
                  >
                    {/* Reel Top Bar (Positioned under Dynamic Island) */}
                    <div className="flex items-center justify-between px-4 py-1 text-white z-20">
                      <span className="text-base font-extrabold tracking-tight">Reels</span>
                      <InstagramIcon className="w-4 h-4 text-white/90" />
                    </div>

                    {/* Reel Video Center Graphic */}
                    <div className="px-5 text-center my-auto space-y-3 text-white z-10">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[10px] font-bold text-amber-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        <span>CREATOR REEL · 1080p</span>
                      </div>
                      <h4 className="text-xl font-extrabold tracking-tight drop-shadow-md leading-snug">
                        {selectedPreset.reelHook}
                      </h4>
                      <p className="text-xs text-white/80 max-w-[240px] mx-auto leading-relaxed">
                        {selectedPreset.reelCaption}
                      </p>
                    </div>

                    {/* Reel Floating Right Action Rail */}
                    <div className="absolute right-3.5 bottom-28 flex flex-col items-center gap-3.5 z-20 text-white">
                      <div className="flex flex-col items-center gap-0.5">
                        <div className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center">
                          <HeartIcon className="w-5 h-5 text-rose-500" />
                        </div>
                        <span className="text-[10px] font-bold">{selectedPreset.reelLikes}</span>
                      </div>

                      {/* Comment Icon with Click / Tap Animation Indicator */}
                      <div
                        onClick={() => setIsDrawerOpen(true)}
                        className="flex flex-col items-center gap-0.5 cursor-pointer relative"
                      >
                        <div className={`w-9 h-9 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center transition-all ${
                          isCommentTapped ? 'scale-125 bg-blue-600/80 ring-2 ring-white' : ''
                        }`}>
                          <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                          </svg>
                        </div>
                        <span className="text-[10px] font-bold">{selectedPreset.reelComments}</span>

                        {/* Tap hint wave */}
                        {isCommentTapped && (
                          <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-blue-400 animate-ping" />
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-0.5">
                        <div className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center">
                          <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="m22 2-7 20-4-9-9-4Z" />
                            <path d="M22 2 11 13" />
                          </svg>
                        </div>
                        <span className="text-[10px] font-bold">{selectedPreset.reelShares}</span>
                      </div>
                    </div>

                    {/* Reel Creator Info Row (at bottom before drawer opens) */}
                    <div className="px-4 pb-8 pt-3 bg-gradient-to-t from-black/90 via-black/40 to-transparent text-white z-10 flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-full bg-gradient-to-tr ${selectedPreset.creatorAvatar} p-[1.5px] shrink-0`}>
                        <div className="w-full h-full rounded-full bg-black flex items-center justify-center text-[10px] font-bold">
                          {selectedPreset.creatorHandle[0]?.toUpperCase()}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold flex items-center gap-1">
                          @{selectedPreset.creatorHandle}
                          <span className="w-3 h-3 rounded-full bg-blue-500 text-white text-[7px] flex items-center justify-center font-bold">✓</span>
                          <span className="text-[10px] text-blue-400 font-semibold ml-1">Follow</span>
                        </div>
                        <div className="text-[9px] text-white/70 truncate flex items-center gap-1">
                          <MusicIcon className="w-3 h-3 text-white/80" />
                          <span>{selectedPreset.audioName}</span>
                        </div>
                      </div>
                    </div>

                    {/* ── Real Instagram Comments Bottom Sheet Drawer (Animates Opening from Bottom) ── */}
                    <div
                      className={`absolute inset-x-0 bottom-0 bg-[#18181b]/98 backdrop-blur-2xl rounded-t-[28px] border-t border-white/10 text-white flex flex-col justify-between shadow-[0_-15px_50px_rgba(0,0,0,0.9)] z-30 h-[410px] transition-transform duration-500 ease-out ${
                        isDrawerOpen ? 'translate-y-0' : 'translate-y-full pointer-events-none'
                      }`}
                    >
                      {/* Comments Sheet Header */}
                      <div className="px-4 pt-2 pb-2 border-b border-white/10 flex flex-col items-center">
                        <div className="w-9 h-1 bg-zinc-600 rounded-full mb-2" />
                        <div className="w-full flex items-center justify-between">
                          <span className="text-xs font-extrabold tracking-tight">
                            Comments <span className="text-zinc-400 font-normal">({selectedPreset.reelComments})</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsDrawerOpen(false)}
                            className="text-zinc-400 text-xs cursor-pointer hover:text-white p-1"
                            aria-label="Close comments"
                          >
                            ✕
                          </button>
                        </div>
                      </div>

                      {/* Comments List Feed */}
                      <div className="flex-1 p-3.5 space-y-3 overflow-y-auto">
                        
                        {/* Pre-existing Comment 1 */}
                        <div className="flex items-start gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-cyan-400 to-blue-600 p-[1px] shrink-0 text-[10px] font-bold flex items-center justify-center">
                            M
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[11px]">
                              <span className="font-bold text-white mr-1.5">mike_growth</span>
                              <span className="text-zinc-200">This workflow is pure gold! So clean and fast.</span>
                            </div>
                            <div className="flex items-center gap-3 text-[10px] text-zinc-400 mt-0.5">
                              <span>2h</span>
                              <span>18 likes</span>
                              <span className="hover:text-zinc-200 cursor-pointer">Reply</span>
                            </div>
                          </div>
                          <HeartIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-1" />
                        </div>

                        {/* Pre-existing Comment 2 */}
                        <div className="flex items-start gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-400 to-rose-500 p-[1px] shrink-0 text-[10px] font-bold flex items-center justify-center">
                            J
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-[11px]">
                              <span className="font-bold text-white mr-1.5">jess.creator</span>
                              <span className="text-zinc-200">Saved! Exactly what I was looking for.</span>
                            </div>
                            <div className="flex items-center gap-3 text-[10px] text-zinc-400 mt-0.5">
                              <span>45m</span>
                              <span>7 likes</span>
                              <span className="hover:text-zinc-200 cursor-pointer">Reply</span>
                            </div>
                          </div>
                          <HeartIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-1" />
                        </div>

                        {/* Follower's Live Posted Comment */}
                        {commentPosted && (
                          <div className="flex items-start gap-2.5 animate-fadeIn bg-white/5 p-2 rounded-xl border border-white/10">
                            <div className={`w-7 h-7 rounded-full bg-gradient-to-tr ${selectedPreset.commentUserAvatar} p-[1px] shrink-0 text-[10px] font-bold flex items-center justify-center`}>
                              S
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-[11px]">
                                <span className="font-bold text-white mr-1.5">{selectedPreset.commentUser}</span>
                                <span className="text-amber-300 font-mono font-bold">{selectedPreset.keyword}</span>
                              </div>
                              <div className="flex items-center gap-3 text-[10px] text-zinc-300 mt-0.5">
                                <span className="text-emerald-400 font-semibold">Just now</span>
                                <span className="text-blue-400 font-medium">Triggered Drop Autopilot</span>
                              </div>
                            </div>
                            <HeartIcon className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-1" />
                          </div>
                        )}
                      </div>

                      {/* Instagram Comment Input Bar (Inside the Comment Section) */}
                      <div className="px-3 pt-2 pb-6 bg-[#18181b] border-t border-white/10 flex items-center gap-2 shrink-0">
                        <div className={`w-7 h-7 rounded-full bg-gradient-to-tr ${selectedPreset.commentUserAvatar} text-[10px] font-bold flex items-center justify-center shrink-0`}>
                          S
                        </div>
                        
                        <div className="flex-1 bg-zinc-800/90 rounded-full px-3.5 py-1.5 flex items-center justify-between border border-white/10">
                          <div className="text-xs font-medium text-white min-w-0 flex-1 truncate">
                            {typedComment ? (
                              <span className="font-mono font-bold text-amber-300">
                                {typedComment}
                                {isTyping && <span className="animate-pulse">|</span>}
                              </span>
                            ) : (
                              <span className="text-zinc-400 text-xs">
                                Add a comment for {selectedPreset.creatorHandle}...
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setIsUserInteracting(true);
                              setCurrentStep(2);
                            }}
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full transition-all ${
                              typedComment
                                ? 'bg-blue-500 text-white shadow-sm scale-105'
                                : 'text-zinc-500'
                            }`}
                          >
                            Post
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>

                  {/* ────────────────────────────────────────────── */}
                  {/* SCREEN 3: 100% FULL-SCREEN INSTAGRAM DIRECT    */}
                  {/* ────────────────────────────────────────────── */}
                  <div
                    className={`absolute inset-0 bg-[#FFFFFF] flex flex-col justify-between pt-12 transition-all duration-500 ${
                      currentStep === 3
                        ? 'opacity-100 scale-100'
                        : 'opacity-0 scale-105 pointer-events-none'
                    }`}
                  >
                    {/* Top DM Navigation Header */}
                    <div className="px-3.5 py-2 border-b border-surface-200 flex items-center justify-between bg-white/95 backdrop-blur-md shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserInteracting(true);
                          setCurrentStep(1);
                        }}
                        className="text-surface-900 flex items-center gap-1 cursor-pointer pr-1"
                        aria-label="Back to reel"
                      >
                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="m15 18-6-6 6-6" />
                        </svg>
                      </button>

                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-full bg-gradient-to-tr ${selectedPreset.creatorAvatar} p-[1.5px]`}>
                          <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[11px] font-bold text-surface-900">
                            {selectedPreset.creatorHandle[0]?.toUpperCase()}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-bold text-surface-900 flex items-center gap-1">
                            {selectedPreset.creatorHandle}
                            <span className="w-3 h-3 rounded-full bg-blue-500 text-white text-[7px] flex items-center justify-center font-bold">✓</span>
                          </div>
                          <div className="text-[10px] text-surface-500">Active now</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-surface-700">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                      </div>
                    </div>

                    {/* Chat Feed Body */}
                    <div className="flex-1 p-3.5 space-y-3 overflow-y-auto flex flex-col justify-between bg-[#FAFAFA]">
                      
                      {/* Creator Profile Banner in Chat */}
                      <div className="flex flex-col items-center text-center pt-2 space-y-1.5">
                        <div className={`w-16 h-16 rounded-full bg-gradient-to-tr ${selectedPreset.creatorAvatar} p-[2.5px] shadow-sm flex items-center justify-center shrink-0`}>
                          <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-lg font-extrabold text-surface-900">
                            {selectedPreset.creatorHandle[0]?.toUpperCase()}
                          </div>
                        </div>
                        <div className="text-xs font-bold text-surface-900 flex items-center justify-center gap-1">
                          {selectedPreset.creatorHandle}
                          <span className="w-3.5 h-3.5 rounded-full bg-blue-500 text-white text-[8px] flex items-center justify-center font-bold">✓</span>
                        </div>
                        <div className="text-[11px] text-surface-600">
                          {selectedPreset.followers} followers · {selectedPreset.postsCount} posts
                        </div>
                        <span className="inline-block px-3.5 py-1 rounded-full bg-surface-200 text-[10px] text-surface-700 font-semibold">
                          View profile
                        </span>
                      </div>

                      {/* Delivered Message + Link Card */}
                      <div className="space-y-2 pt-2">
                        <div className="text-center text-[10px] text-surface-500 font-semibold">
                          Today 9:41 AM · Sent via Drop Autopilot
                        </div>

                        {/* Direct Message Bubble (Instagram Signature Blue) */}
                        <div className="bg-[#3797F0] text-white rounded-2xl rounded-tl-sm p-3 text-xs leading-relaxed shadow-sm">
                          {selectedPreset.dmGreeting}
                        </div>

                        {/* Rich Link Preview Card */}
                        <div className="rounded-xl border border-surface-200 bg-white p-2.5 shadow-sm space-y-1.5 hover:border-brand-300 transition-colors">
                          <div className="flex items-start gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0 text-sm border border-brand-100">
                              <LinkIcon className="w-4 h-4 text-brand-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-bold text-surface-900 truncate">
                                {selectedPreset.dmLinkTitle}
                              </div>
                              <div className="text-[11px] text-brand-600 font-medium truncate">
                                {selectedPreset.dmLinkUrl}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-surface-600 pt-1 border-t border-surface-100">
                            <span className="text-accent-emerald font-semibold flex items-center gap-1">
                              <CheckCircle2Icon className="w-3 h-3 text-accent-emerald" /> 1-Tap Instant Open
                            </span>
                            <span className="bg-brand-50 text-brand-700 px-2 py-0.5 rounded font-bold border border-brand-200">
                              Open &rarr;
                            </span>
                          </div>
                        </div>

                        {/* Delivery Confirmation */}
                        <div className="text-[10px] text-surface-600 flex items-center gap-1 pl-1">
                          <CheckCircle2Icon className="w-3.5 h-3.5 text-accent-emerald" />
                          <span>Delivered in 1.1s · 100% Account Safety</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Instagram DM Input Bar with Clean Safe-Area Margin */}
                    <div className="px-3 pt-2 pb-6 bg-white border-t border-surface-100 flex items-center gap-2 shrink-0">
                      <div className="w-8 h-8 rounded-full bg-[#3797F0] flex items-center justify-center text-white shrink-0 shadow-sm">
                        <CameraIcon className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1 bg-[#F0F2F5] rounded-full px-3.5 py-1.5 text-xs text-surface-500">
                        Message...
                      </div>
                      <div className="w-7 h-7 flex items-center justify-center text-surface-500">
                        <MicIcon className="w-3.5 h-3.5 text-surface-500" />
                      </div>
                      <div className="w-7 h-7 flex items-center justify-center text-rose-500">
                        <HeartIcon className="w-4 h-4 text-rose-500" />
                      </div>
                    </div>
                  </div>

                  {/* ────────────────────────────────────────────── */}
                  {/* 100% AUTHENTIC iOS 18 PUSH NOTIFICATION BANNER */}
                  {/* ────────────────────────────────────────────── */}
                  <div
                    onClick={() => {
                      setIsUserInteracting(true);
                      setCurrentStep(3);
                    }}
                    className={`absolute top-[60px] left-3 right-3 z-30 transition-all duration-500 cursor-pointer ${
                      currentStep === 2
                        ? 'translate-y-0 opacity-100 scale-100 pointer-events-auto shadow-2xl'
                        : '-translate-y-20 opacity-0 scale-95 pointer-events-none'
                    }`}
                  >
                    {/* Frosted Translucent iOS Banner */}
                    <div className="bg-[#1C1C1E]/95 backdrop-blur-2xl border border-white/20 rounded-2xl p-3 text-white shadow-2xl ring-1 ring-black/60">
                      <div className="flex items-start gap-2.5">
                        
                        {/* Official Instagram App Icon */}
                        <div className="w-9 h-9 rounded-[10px] bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 flex items-center justify-center text-white shrink-0 shadow-md">
                          <InstagramIcon className="w-5 h-5" />
                        </div>

                        {/* Notification Header & Body */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-zinc-400 text-[10px] tracking-wide uppercase">
                              Instagram
                            </span>
                            <span className="text-zinc-400 text-[10px]">now</span>
                          </div>
                          <div className="text-xs font-bold text-white mt-0.5 truncate">
                            {selectedPreset.creatorHandle}
                          </div>
                          <div className="text-[11px] text-zinc-300 line-clamp-1 mt-0.5">
                            Sent you a message: "{selectedPreset.dmGreeting}"
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>

                {/* iOS Home Indicator Bar */}
                <div className="absolute bottom-1.5 inset-x-0 h-3 flex items-center justify-center pointer-events-none z-30">
                  <div className={`w-28 h-1 rounded-full ${
                    currentStep === 3 ? 'bg-surface-400' : 'bg-white/40'
                  }`} />
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
