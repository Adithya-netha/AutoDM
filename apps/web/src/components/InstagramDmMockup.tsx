import React from 'react';
import Image from 'next/image';
import PhoneFrame from '@/components/ui/PhoneFrame';
import {
  InstagramIcon,
  InstagramVerifiedIcon,
  PhoneCallIcon,
  VideoCameraIcon,
  InfoIcon,
  HeartIcon,
  ExternalLinkIcon,
  SparklesIcon,
  ChevronLeftIcon,
  CameraIcon,
  MicIcon,
  ImageIcon,
} from '@/components/icons';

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
    <PhoneFrame
      showGlow
      theme="dark"
      className={`mx-auto w-full max-w-[340px] ${className}`}
      frameClassName="w-full text-slate-100 font-sans"
      screenClassName="bg-slate-950 flex flex-col justify-between"
    >
      {/* Native Instagram Chat Top Bar */}
      <div className="pt-10 flex items-center justify-between px-3 py-2.5 border-b border-slate-850/90 bg-slate-950 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Back Chevron */}
            <ChevronLeftIcon className="w-5 h-5 text-slate-300 shrink-0" />

            {/* Creator Avatar with Story Ring */}
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600 p-[1.5px]">
                {creatorAvatar ? (
                  <Image
                    src={creatorAvatar}
                    alt={creatorName}
                    width={36}
                    height={36}
                    unoptimized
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
                          <Image
                            src={postThumbnail}
                            alt="Link preview"
                            width={320}
                            height={80}
                            unoptimized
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
        <div className="px-2 pt-2 pb-5 border-t border-slate-850/80 bg-slate-950 flex items-center gap-2 shrink-0">
          {/* Camera Button */}
          <div className="w-7 h-7 rounded-full bg-rose-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-rose-600/30">
            <CameraIcon className="w-3.5 h-3.5" />
          </div>

          {/* Input Pill */}
          <div className="flex-1 py-1.5 px-3 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-between text-slate-500 text-xs">
            <span>Message...</span>
            <div className="flex items-center gap-2 text-slate-400">
              <MicIcon className="w-3.5 h-3.5" />
              <ImageIcon className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Heart Reaction */}
          <div className="w-7 h-7 flex items-center justify-center text-rose-500 shrink-0">
            <HeartIcon className="w-5 h-5 fill-rose-500" />
          </div>
        </div>
    </PhoneFrame>
  );
}
