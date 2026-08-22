'use client';

import React from 'react';
import {
  InstagramIcon,
  InstagramVerifiedIcon,
  PhoneCallIcon,
  VideoCameraIcon,
  InfoIcon,
  HeartIcon,
  ExternalLinkIcon,
  SparklesIcon,
} from './icons';

interface InstagramDmMockupProps {
  creatorHandle?: string;
  creatorName?: string;
  creatorAvatar?: string;
  triggerKeyword?: string;
  replyMessage: string;
  replyLink?: string | null;
  postThumbnail?: string | null;
  postCaption?: string | null;
  followerComment?: string;
  isTyping?: boolean;
  className?: string;
}

/**
 * Hyper-Realistic Instagram Direct Message Mobile Preview
 * Faithfully mirrors Instagram's iOS / Android dark-mode DM interface.
 */
export default function InstagramDmMockup({
  creatorHandle = 'alexcreates',
  creatorName = 'Alex Rivera',
  creatorAvatar,
  triggerKeyword = 'LINK',
  replyMessage,
  replyLink,
  postThumbnail,
  followerComment,
  isTyping = false,
  className = '',
}: InstagramDmMockupProps) {
  const displayKeyword = (triggerKeyword || 'LINK').toUpperCase().replace('#', '');
  const commentText = followerComment || `Can you send me the ${displayKeyword.toLowerCase()} please?`;

  return (
    <div className={`relative mx-auto w-full max-w-[340px] select-none ${className}`}>
      {/* Ambient Phone Glow */}
      <div className="absolute -inset-2 bg-gradient-to-tr from-fuchsia-600/30 via-rose-500/20 to-amber-500/25 rounded-[3rem] blur-2xl opacity-70 pointer-events-none" />

      {/* Smartphone Chassis Frame */}
      <div className="relative rounded-[2.8rem] p-3 bg-slate-950 border-[5px] border-slate-800 shadow-2xl shadow-black/80 overflow-hidden text-slate-100 font-sans">
        
        {/* Top Phone Speaker / Dynamic Island */}
        <div className="flex items-center justify-between px-5 pt-1.5 pb-2">
          <span className="text-[11px] font-semibold text-slate-400">9:41</span>
          <div className="w-20 h-4 bg-black rounded-full border border-slate-800/80 flex items-center justify-center">
            <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-800 mr-2" />
            <div className="w-1.5 h-1.5 rounded-full bg-slate-800" />
          </div>
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <span>5G</span>
            <div className="w-4 h-2 rounded-sm border border-slate-400 p-[1px] flex items-center">
              <div className="w-full h-full bg-slate-300 rounded-[1px]" />
            </div>
          </div>
        </div>

        {/* Native Instagram Chat Top Bar */}
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-850/90 bg-slate-950">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Back Chevron */}
            <svg className="w-5 h-5 text-slate-300 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>

            {/* Creator Avatar with Story Ring */}
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600 p-[1.5px]">
                {creatorAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={creatorAvatar}
                    alt={creatorName}
                    className="w-full h-full rounded-full object-cover bg-slate-900"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-xs font-bold text-white uppercase">
                    {creatorHandle.slice(0, 2)}
                  </div>
                )}
              </div>
              {/* Active Dot */}
              <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-slate-950" />
            </div>

            {/* Profile Info */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-white truncate max-w-[110px]">
                  {creatorHandle}
                </span>
                <InstagramVerifiedIcon className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-[10px] text-slate-400 truncate">Active now</p>
            </div>
          </div>

          {/* Chat Action Icons */}
          <div className="flex items-center gap-3 text-slate-300">
            <button type="button" aria-label="Audio call" className="hover:text-white transition-colors">
              <PhoneCallIcon className="w-4 h-4" />
            </button>
            <button type="button" aria-label="Video call" className="hover:text-white transition-colors">
              <VideoCameraIcon className="w-4 h-4" />
            </button>
            <button type="button" aria-label="Chat details" className="hover:text-white transition-colors">
              <InfoIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Chat Canvas Area */}
        <div className="p-3 space-y-3 h-[460px] sm:h-[540px] flex flex-col justify-end bg-slate-950/95 overflow-hidden">
          
          {/* Post/Reel Comment Context Notice */}
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-800 text-[10px] text-slate-300 shadow-sm max-w-[95%]">
              <InstagramIcon className="w-3 h-3 text-rose-400 shrink-0" />
              <span className="truncate">
                Commented <strong className="text-rose-300">#{displayKeyword}</strong> on your post
              </span>
            </div>
          </div>

          {/* Follower Incoming Comment Bubble */}
          <div className="relative">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider ml-8">
              <InstagramIcon className="w-3 h-3" />
              <span>Comment Received</span>
            </div>
            <div className="flex items-end justify-start gap-1.5">
              <div className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-slate-300 font-bold shrink-0">
                U
              </div>
              <div className="max-w-[78%] bg-slate-850 text-slate-200 px-3.5 py-2.5 rounded-2xl rounded-bl-sm text-xs leading-relaxed border border-slate-800 shadow-sm relative">
                {commentText}
              </div>
            </div>
          </div>

          {/* AutoDM Automated Response Bubble */}
          <div className="relative pt-3">
            <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold text-emerald-400 mb-1.5 uppercase tracking-wider">
              <SparklesIcon className="w-3 h-3" />
              <span>Automated DM Sent</span>
            </div>
            <div className="flex items-end justify-end gap-1.5">
              <div className="max-w-[85%] space-y-2">
                
                {/* Main Message Gradient Bubble */}
                <div className="bg-gradient-to-tr from-fuchsia-600 via-rose-600 to-amber-600 text-white p-3.5 rounded-2xl rounded-br-sm text-xs leading-relaxed shadow-lg shadow-rose-600/15">
                  <p className="whitespace-pre-wrap break-words">
                    {replyMessage || 'Hey! Here is the exclusive link and access you requested 👇'}
                  </p>

                  {/* Rich Link Card Attachment if provided */}
                  {replyLink && (
                    <div className="mt-2.5 p-2 rounded-xl bg-black/40 border border-white/15 backdrop-blur-sm space-y-1.5">
                      {postThumbnail && (
                        <div className="w-full h-20 rounded-lg overflow-hidden bg-slate-900">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={postThumbnail}
                            alt="Link preview"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] uppercase font-bold tracking-wider text-rose-200 truncate">
                            {(() => {
                              try {
                                return new URL(replyLink).hostname.replace('www.', '');
                              } catch {
                                return 'exclusive access';
                              }
                            })()}
                          </div>
                          <div className="text-[11px] font-semibold text-white truncate">
                            Tap to Open Link
                          </div>
                        </div>
                        <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                          <ExternalLinkIcon className="w-3 h-3 text-white" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Timestamp & Seen Receipt */}
                <div className="flex items-center justify-end gap-1 pr-1 text-[10px] text-slate-400">
                  <SparklesIcon className="w-3 h-3 text-rose-400" />
                  <span>Sent in 1.4s • Seen</span>
                </div>
              </div>
            </div>
          </div>

          {/* Typing Indicator Animation (if active) */}
          {isTyping && (
            <div className="flex items-center gap-1.5 pl-8">
              <div className="bg-slate-850 px-3 py-2 rounded-2xl rounded-bl-sm flex items-center gap-1 border border-slate-800">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce" />
              </div>
            </div>
          )}
        </div>

        {/* Native Instagram Bottom Chat Input Bar */}
        <div className="px-2 pt-2 pb-1 border-t border-slate-850/80 bg-slate-950 flex items-center gap-2">
          {/* Camera Button */}
          <div className="w-7 h-7 rounded-full bg-rose-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-rose-600/30">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </div>

          {/* Input Pill */}
          <div className="flex-1 py-1.5 px-3 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-between text-slate-500 text-xs">
            <span>Message...</span>
            <div className="flex items-center gap-2 text-slate-400">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              </svg>
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect width="18" height="18" x="3" y="3" rx="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
            </div>
          </div>

          {/* Heart Reaction */}
          <div className="w-7 h-7 flex items-center justify-center text-rose-500 shrink-0">
            <HeartIcon className="w-5 h-5 fill-rose-500" />
          </div>
        </div>

        {/* Home Navigation Bar Indicator */}
        <div className="w-28 h-1 bg-slate-700 rounded-full mx-auto mt-2 mb-0.5" />
      </div>
    </div>
  );
}
