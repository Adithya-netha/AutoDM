'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  InstagramIcon,
  HeartIcon,
  CheckCircle2Icon,
  LinkIcon,
  MusicIcon,
  CameraIcon,
  MicIcon,
  ChatBubbleIcon,
  SendIcon,
  ChevronLeftIcon,
  PhoneCallIcon,
} from '@/components/icons';
import PhoneFrame from '@/components/ui/PhoneFrame';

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
];

type Step = 1 | 2 | 3;

export default function PhoneDemoAnimation() {
  // Single story, auto-playing on a loop — no taps needed
  const preset = PRESETS[0];
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [typedComment, setTypedComment] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [commentPosted, setCommentPosted] = useState<boolean>(false);
  const [isCommentTapped, setIsCommentTapped] = useState<boolean>(false);

  // Perf: only run the infinite autoplay loop while the demo is actually
  // visible on screen. Pauses off-screen, in background tabs, and for
  // prefers-reduced-motion users (static first frame instead).
  const wrapRef = useRef<HTMLDivElement>(null);
  const [isInView, setIsInView] = useState<boolean>(false);
  const [isTabVisible, setIsTabVisible] = useState<boolean>(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden'
  );
  const [prefersReduced, setPrefersReduced] = useState<boolean>(false);

  useEffect(() => {
    const el = wrapRef.current;
    let disconnectObserver: (() => void) | undefined;
    if (el && typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            if (entry.isIntersecting) {
              // Ensure animation starts from the beginning (step 1) when scrolled into view
              setCurrentStep(1);
              setIsDrawerOpen(false);
              setIsCommentTapped(false);
              setTypedComment('');
              setIsTyping(false);
              setCommentPosted(false);
              setIsInView(true);
            } else {
              setIsInView(false);
            }
          }
        },
        { threshold: 0.2 }
      );
      observer.observe(el);
      disconnectObserver = () => observer.disconnect();
    }
    const onVisibility = () => setIsTabVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let onMediaChange: ((e: MediaQueryListEvent) => void) | undefined;
    if (media) {
      setPrefersReduced(media.matches);
      onMediaChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
      media.addEventListener?.('change', onMediaChange);
    }
    return () => {
      if (disconnectObserver) disconnectObserver();
      document.removeEventListener('visibilitychange', onVisibility);
      if (media && onMediaChange) media.removeEventListener?.('change', onMediaChange);
    };
  }, []);

  const canPlay = isInView && isTabVisible && !prefersReduced;

  // Auto-play timeline: reel → comment → notification → DM, then loops
  useEffect(() => {
    // Paused (off-screen / background tab / reduced motion): leave the
    // current frame as-is instead of burning CPU on invisible timers.
    if (!canPlay) return;

    let tapTimeout: ReturnType<typeof setTimeout> | undefined;
    let openDrawerTimeout: ReturnType<typeof setTimeout> | undefined;
    let startTypingTimeout: ReturnType<typeof setTimeout> | undefined;
    let postTimeout: ReturnType<typeof setTimeout> | undefined;
    let typeInterval: ReturnType<typeof setInterval> | undefined;
    let nextStepTimeout: ReturnType<typeof setTimeout> | undefined;

    if (currentStep === 1) {
      setIsDrawerOpen(false);
      setIsCommentTapped(false);
      setTypedComment('');
      setIsTyping(false);
      setCommentPosted(false);

      // 1. After 700ms: follower taps the comments icon on the Reel
      tapTimeout = setTimeout(() => {
        setIsCommentTapped(true);
      }, 700);

      // 2. After 1000ms: comments sheet slides up
      openDrawerTimeout = setTimeout(() => {
        setIsDrawerOpen(true);
      }, 1000);

      // 3. After 1400ms: follower types the keyword
      startTypingTimeout = setTimeout(() => {
        setIsTyping(true);
        const targetText = preset.keyword;
        let currentIndex = 0;

        typeInterval = setInterval(() => {
          if (currentIndex < targetText.length) {
            setTypedComment(targetText.slice(0, currentIndex + 1));
            currentIndex++;
          } else {
            if (typeInterval) clearInterval(typeInterval);
            setIsTyping(false);
            // 4. After typing finishes: comment posts
            postTimeout = setTimeout(() => {
              setCommentPosted(true);
            }, 350);
          }
        }, 150);
      }, 1400);

      // 5. After 3800ms: move to the DM notification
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
  }, [currentStep, preset, canPlay]);

  return (
    <div ref={wrapRef} className="w-full max-w-5xl mx-auto flex flex-col items-center gap-10">

      {/* ── Centered auto-playing iPhone demo ── */}
      <div className="flex justify-center w-full px-2 sm:px-4">

        {/* iPhone 16 Pro mockup — plays the follower story on loop */}
        <div className="w-full max-w-[320px] sm:w-[336px] flex justify-center mx-auto">
          
          {/* ══════════════════════════════════════════════════════════════════════════════ */}
          {/* iPHONE 16 PRO HARDWARE CHASSIS (PhoneFrame Reusable Primitive)                 */}
          {/* ══════════════════════════════════════════════════════════════════════════════ */}
          <PhoneFrame
            theme={currentStep === 3 ? 'light' : 'dark'}
            className="w-full max-w-[320px] sm:w-[336px] py-2 mx-auto flex justify-center"
            frameClassName="w-full h-[600px] sm:h-[668px]"
          >
                  
                  {/* ────────────────────────────────────────────────────────────── */}
                  {/* SCREEN 1 & 2: REEL WITH ANIMATED OPENING COMMENTS DRAWER       */}
                  {/* ────────────────────────────────────────────────────────────── */}
                  <div
                    className={`absolute inset-0 flex flex-col justify-between pt-11 transition-all duration-500 ${
                      currentStep === 3
                        ? 'opacity-0 scale-95 pointer-events-none'
                        : 'opacity-100 scale-100'
                    }`}
                    style={{ background: preset.reelBg }}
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
                      <p className="text-xl font-extrabold tracking-tight drop-shadow-md leading-snug">
                        {preset.reelHook}
                      </p>
                      <p className="text-xs text-white/80 max-w-[240px] mx-auto leading-relaxed">
                        {preset.reelCaption}
                      </p>
                    </div>

                    {/* Reel Floating Right Action Rail */}
                    <div className="absolute right-3.5 bottom-28 flex flex-col items-center gap-3.5 z-20 text-white">
                      <div className="flex flex-col items-center gap-0.5">
                        <div className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center">
                          <HeartIcon className="w-5 h-5 text-rose-500" />
                        </div>
                        <span className="text-[10px] font-bold">{preset.reelLikes}</span>
                      </div>

                      {/* Comment Icon with Tap Animation Indicator */}
                      <div className="flex flex-col items-center gap-0.5 relative">
                        <div className={`w-9 h-9 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center transition-all ${
                          isCommentTapped ? 'scale-125 bg-blue-600/80 ring-2 ring-white' : ''
                        }`}>
                          <ChatBubbleIcon className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-[10px] font-bold">{preset.reelComments}</span>

                        {/* Tap hint wave */}
                        {isCommentTapped && (
                          <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-blue-400 animate-ping" />
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-0.5">
                        <div className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center">
                          <SendIcon className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-[10px] font-bold">{preset.reelShares}</span>
                      </div>
                    </div>

                    {/* Reel Creator Info Row (at bottom before drawer opens) */}
                    <div className="px-4 pb-8 pt-3 bg-gradient-to-t from-black/90 via-black/40 to-transparent text-white z-10 flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-full bg-gradient-to-tr ${preset.creatorAvatar} p-[1.5px] shrink-0`}>
                        <div className="w-full h-full rounded-full bg-black flex items-center justify-center text-[10px] font-bold">
                          {preset.creatorHandle[0]?.toUpperCase()}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold flex items-center gap-1">
                          @{preset.creatorHandle}
                          <span className="w-3 h-3 rounded-full bg-blue-500 text-white text-[7px] flex items-center justify-center font-bold">✓</span>
                          <span className="text-[10px] text-blue-400 font-semibold ml-1">Follow</span>
                        </div>
                        <div className="text-[9px] text-white/70 truncate flex items-center gap-1">
                          <MusicIcon className="w-3 h-3 text-white/80" />
                          <span>{preset.audioName}</span>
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
                            Comments <span className="text-zinc-400 font-normal">({preset.reelComments})</span>
                          </span>
                          <span className="text-zinc-400 text-xs p-1" aria-hidden="true">
                            ✕
                          </span>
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
                            <div className={`w-7 h-7 rounded-full bg-gradient-to-tr ${preset.commentUserAvatar} p-[1px] shrink-0 text-[10px] font-bold flex items-center justify-center`}>
                              S
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-[11px]">
                                <span className="font-bold text-white mr-1.5">{preset.commentUser}</span>
                                <span className="text-amber-300 font-mono font-bold">{preset.keyword}</span>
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
                        <div className={`w-7 h-7 rounded-full bg-gradient-to-tr ${preset.commentUserAvatar} text-[10px] font-bold flex items-center justify-center shrink-0`}>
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
                                Add a comment for {preset.creatorHandle}...
                              </span>
                            )}
                          </div>

                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full transition-all ${
                              typedComment
                                ? 'bg-blue-500 text-white shadow-sm scale-105'
                                : 'text-zinc-500'
                            }`}
                          >
                            Post
                          </span>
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
                      <span
                        className="text-surface-900 flex items-center gap-1 pr-1"
                        aria-hidden="true"
                      >
                        <ChevronLeftIcon className="w-5 h-5" />
                      </span>

                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-full bg-gradient-to-tr ${preset.creatorAvatar} p-[1.5px]`}>
                          <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[11px] font-bold text-surface-900">
                            {preset.creatorHandle[0]?.toUpperCase()}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-bold text-surface-900 flex items-center gap-1">
                            {preset.creatorHandle}
                            <span className="w-3 h-3 rounded-full bg-blue-500 text-white text-[7px] flex items-center justify-center font-bold">✓</span>
                          </div>
                          <div className="text-[10px] text-surface-500">Active now</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-surface-700">
                        <PhoneCallIcon className="w-4 h-4" />
                      </div>
                    </div>

                    {/* Chat Feed Body */}
                    <div className="flex-1 p-3.5 space-y-3 overflow-y-auto flex flex-col justify-between bg-[#FAFAFA]">
                      
                      {/* Creator Profile Banner in Chat */}
                      <div className="flex flex-col items-center text-center pt-2 space-y-1.5">
                        <div className={`w-16 h-16 rounded-full bg-gradient-to-tr ${preset.creatorAvatar} p-[2.5px] shadow-sm flex items-center justify-center shrink-0`}>
                          <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-lg font-extrabold text-surface-900">
                            {preset.creatorHandle[0]?.toUpperCase()}
                          </div>
                        </div>
                        <div className="text-xs font-bold text-surface-900 flex items-center justify-center gap-1">
                          {preset.creatorHandle}
                          <span className="w-3.5 h-3.5 rounded-full bg-blue-500 text-white text-[8px] flex items-center justify-center font-bold">✓</span>
                        </div>
                        <div className="text-[11px] text-surface-600">
                          {preset.followers} followers · {preset.postsCount} posts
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
                          {preset.dmGreeting}
                        </div>

                        {/* Rich Link Preview Card */}
                        <div className="rounded-xl border border-surface-200 bg-white p-2.5 shadow-sm space-y-1.5 hover:border-brand-300 transition-colors">
                          <div className="flex items-start gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0 text-sm border border-brand-100">
                              <LinkIcon className="w-4 h-4 text-brand-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-bold text-surface-900 truncate">
                                {preset.dmLinkTitle}
                              </div>
                              <div className="text-[11px] text-brand-600 font-medium truncate">
                                {preset.dmLinkUrl}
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
                    className={`absolute top-[60px] left-3 right-3 z-30 transition-all duration-500 pointer-events-none ${
                      currentStep === 2
                        ? 'translate-y-0 opacity-100 scale-100 shadow-2xl'
                        : '-translate-y-20 opacity-0 scale-95'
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
                            {preset.creatorHandle}
                          </div>
                          <div className="text-[11px] text-zinc-300 line-clamp-1 mt-0.5">
                            Sent you a message: "{preset.dmGreeting}"
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

          </PhoneFrame>
        </div>
      </div>

      {/* ── Static story strip: what the loop above is showing ── */}
      <div className="w-full max-w-3xl mx-auto">
        <div className="bg-white border border-surface-200 rounded-2xl px-6 py-5 shadow-card">
          <div className="flex flex-col sm:flex-row items-stretch gap-4">
            {[
              { n: '01', title: 'Follower comments', desc: 'Types your keyword on the Reel' },
              { n: '02', title: 'DM lands in ~1s', desc: 'Message + tappable link card' },
              { n: '03', title: 'They tap & convert', desc: 'Guide, coupon or booking page' },
            ].map((s, i) => (
              <div key={s.n} className="flex-1 flex items-center gap-3 min-w-0">
                <span className="font-display text-[1.65rem] leading-none text-brand-500 shrink-0">{s.n}</span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-surface-900">{s.title}</p>
                  <p className="text-xs text-surface-500">{s.desc}</p>
                </div>
                {i < 2 && <span className="hidden sm:block w-8 h-px bg-surface-200 shrink-0 ml-auto" aria-hidden="true" />}
              </div>
            ))}
          </div>
        </div>
        <p className="text-center text-xs text-surface-500 mt-4 flex items-center justify-center gap-1.5">
          <CheckCircle2Icon className="w-3.5 h-3.5 text-emerald-700" />
          <span>Official Meta Graph API · No password sharing · Loops automatically</span>
        </p>
      </div>

    </div>
  );
}
