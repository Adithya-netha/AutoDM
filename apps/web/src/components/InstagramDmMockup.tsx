import React, { useState, useEffect, useRef } from 'react';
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
  RefreshCwIcon,
  SendIcon,
  CheckCircle2Icon,
} from '@/components/icons';
import {
  DEFAULT_LEAD_PROMPTS,
  DEFAULT_CAMPAIGN_MESSAGES,
  SIMULATOR_DEFAULTS,
  formatNameFollowupPrompt,
} from '@AutoDM/shared';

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
  followGateEnabled?: boolean;
  followGateMessage?: string;
  leadCaptureEnabled?: boolean;
  leadCaptureField?: 'email' | 'phone' | 'both';
  leadAskName?: boolean;
  namePromptMessage?: string;
  leadPromptMessage?: string;
  phonePromptMessage?: string;
  matchAllComments?: boolean;
  triggerType?: 'post' | 'story' | 'all_stories' | 'story_mention';
}

type MockupStep = 'gate' | 'lead_name' | 'lead_email' | 'lead_phone' | 'delivery';

/**
 * Hyper-Realistic Instagram Direct Message Mobile Preview
 * Faithfully mirrors Instagram's iOS / Android dark-mode DM interface
 * with interactive simulation for Follow-to-Unlock gates and Lead Capture.
 */
export default function InstagramDmMockup({
  creatorHandle = SIMULATOR_DEFAULTS.creatorHandle,
  creatorName = SIMULATOR_DEFAULTS.creatorName,
  creatorAvatar,
  triggerKeyword = 'LINK',
  matchAllComments = false,
  triggerType = 'post',
  replyMessage,
  replyLink,
  postThumbnail,
  postCaption,
  followerComment,
  isTyping = false,
  className = '',
  followGateEnabled = false,
  followGateMessage,
  leadCaptureEnabled = false,
  leadCaptureField = 'email',
  leadAskName = false,
  namePromptMessage,
  leadPromptMessage,
  phonePromptMessage,
}: InstagramDmMockupProps) {
  const getInitialStep = React.useCallback((): MockupStep => {
    if (followGateEnabled) return 'gate';
    if (leadCaptureEnabled) {
      if (leadAskName) return 'lead_name';
      if (leadCaptureField === 'phone') return 'lead_phone';
      return 'lead_email';
    }
    return 'delivery';
  }, [followGateEnabled, leadCaptureEnabled, leadCaptureField, leadAskName]);

  const [activeStep, setActiveStep] = useState<MockupStep>(getInitialStep);
  const [simulatedTyping, setSimulatedTyping] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync initial step whenever toggles or fields change
  useEffect(() => {
    setActiveStep(getInitialStep());
  }, [getInitialStep]);

  // Clean up any pending transition timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  // Scroll to bottom when step advances or typing animates
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeStep, simulatedTyping]);

  const displayKeyword = (triggerKeyword || 'LINK').toUpperCase().replace('#', '');
  const isEmojiKeyword = /^\p{Emoji}+$/u.test(triggerKeyword || '');
  const isStory = triggerType === 'story' || triggerType === 'all_stories';
  const isStoryMention = triggerType === 'story_mention';

  const commentText =
    followerComment ||
    (isStoryMention
      ? 'Mentioned you in their Story 📸'
      : matchAllComments
      ? (isStory ? 'Awesome story! Can I get more details? 🙌' : 'Love this! Could you send me more info please? 🙌')
      : isEmojiKeyword
      ? (triggerKeyword || '🔥')
      : isStory
      ? `${displayKeyword}`
      : `Can you send me the ${displayKeyword.toLowerCase()} please?`);

  const getNextStep = (current: MockupStep): MockupStep => {
    if (current === 'gate') {
      if (leadCaptureEnabled) {
        if (leadAskName) return 'lead_name';
        if (leadCaptureField === 'phone') return 'lead_phone';
        return 'lead_email';
      }
      return 'delivery';
    }
    if (current === 'lead_name') {
      if (leadCaptureField === 'phone') return 'lead_phone';
      return 'lead_email';
    }
    if (current === 'lead_email') {
      if (leadCaptureField === 'both') return 'lead_phone';
      return 'delivery';
    }
    if (current === 'lead_phone') {
      return 'delivery';
    }
    return 'delivery';
  };

  const advanceStep = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setSimulatedTyping(true);
    timerRef.current = setTimeout(() => {
      setSimulatedTyping(false);
      setActiveStep((prev) => getNextStep(prev));
    }, 450);
  };

  const handleReplay = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setSimulatedTyping(false);
    setActiveStep(getInitialStep());
  };

  const isGateActive = activeStep === 'gate';
  const isLeadActive =
    activeStep === 'lead_name' || activeStep === 'lead_email' || activeStep === 'lead_phone';
  const isDeliveryActive = activeStep === 'delivery';

  return (
    <PhoneFrame
      showGlow
      theme="dark"
      className={`mx-auto w-full max-w-[340px] ${className}`}
      frameClassName="w-full text-slate-100 font-sans shadow-2xl"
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

      {/* Multi-step Preview Stepper Tabs if Follow Gate or Lead Capture is active */}
      {(followGateEnabled || leadCaptureEnabled) && (
        <div className="px-3 pt-2 pb-1.5 bg-slate-950/95 border-b border-slate-850 flex items-center justify-between gap-1 shrink-0">
          <div className="flex items-center gap-1 flex-1 overflow-x-auto no-scrollbar">
            {followGateEnabled && (
              <button
                type="button"
                onClick={() => setActiveStep('gate')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  isGateActive
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <span>1. Follow Gate</span>
                {!isGateActive && <CheckCircle2Icon className="w-2.5 h-2.5 text-emerald-400" />}
              </button>
            )}
            {leadCaptureEnabled && (
              <button
                type="button"
                onClick={() => {
                  if (leadAskName) setActiveStep('lead_name');
                  else if (leadCaptureField === 'phone') setActiveStep('lead_phone');
                  else setActiveStep('lead_email');
                }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  isLeadActive
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <span>{followGateEnabled ? '2. Lead Info' : '1. Lead Info'}</span>
                {isDeliveryActive && <CheckCircle2Icon className="w-2.5 h-2.5 text-emerald-400" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveStep('delivery')}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                isDeliveryActive
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              <span>
                {followGateEnabled && leadCaptureEnabled
                  ? '3. Delivery'
                  : followGateEnabled || leadCaptureEnabled
                  ? '2. Delivery'
                  : 'Delivery'}
              </span>
            </button>
          </div>

          {/* Quick Replay Button */}
          <button
            type="button"
            onClick={handleReplay}
            title="Replay flow simulation"
            className="p-1 rounded-md text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <RefreshCwIcon className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Chat Canvas Area */}
      <div
        ref={chatScrollRef}
        className="p-3 space-y-3.5 h-[460px] sm:h-[530px] flex flex-col justify-start bg-slate-950/95 overflow-y-auto no-scrollbar scroll-smooth"
      >
        {/* Context Notice */}
        <div className="flex items-center justify-center pt-1 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-800 text-[10px] text-slate-300 shadow-sm max-w-[95%]">
            <InstagramIcon className="w-3 h-3 text-rose-400 shrink-0" />
            <span className="truncate">
              {isStoryMention ? (
                <>Mentioned you in their <strong className="text-fuchsia-300">Story</strong></>
              ) : isStory ? (
                matchAllComments ? (
                  <>Replied to your story (<strong className="text-violet-300">Any Reply</strong>)</>
                ) : (
                  <>Replied <strong className="text-rose-300">{isEmojiKeyword ? triggerKeyword : `#${displayKeyword}`}</strong> to your story</>
                )
              ) : matchAllComments ? (
                <>Commented on your post (<strong className="text-violet-300">Any Comment</strong>)</>
              ) : (
                <>Commented <strong className="text-rose-300">#{displayKeyword}</strong> on your post</>
              )}
            </span>
          </div>
        </div>

        {/* Follower Incoming Interaction Bubble */}
        <div className="relative shrink-0">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-wider ml-8">
            <InstagramIcon className="w-3 h-3 text-slate-400" />
            <span>{isStoryMention ? 'Story Mention' : isStory ? 'Story Reply' : 'Comment Received'}</span>
          </div>
          <div className="flex items-end justify-start gap-1.5">
            <div className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-slate-300 font-bold shrink-0">
              U
            </div>
            <div className="max-w-[80%] bg-slate-850 text-slate-200 p-2.5 rounded-2xl rounded-bl-sm text-xs leading-relaxed border border-slate-800 shadow-sm space-y-2">
              {isStory && (
                <div className="flex items-center gap-2 p-1.5 rounded-xl bg-slate-900/90 border border-slate-800">
                  <div className="w-7 h-10 rounded-md bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-500 p-0.5 shrink-0 overflow-hidden">
                    {postThumbnail ? (
                      <div className="w-full h-full rounded-[4px] overflow-hidden bg-slate-950">
                        <Image
                          src={postThumbnail}
                          alt="Story preview"
                          width={28}
                          height={40}
                          unoptimized
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-full h-full rounded-[4px] bg-slate-950 flex items-center justify-center">
                        <InstagramIcon className="w-3.5 h-3.5 text-rose-400" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] font-semibold text-slate-400 flex items-center gap-0.5">
                      <span>Replied to story</span>
                      <span className="text-[8px]">↗</span>
                    </p>
                    <p className="text-[10px] font-bold text-slate-200 truncate mt-0.5">
                      {triggerType === 'all_stories' ? 'Active Story' : (postCaption || 'Your Story')}
                    </p>
                  </div>
                </div>
              )}
              {isStoryMention && (
                <div className="p-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-[10px] text-fuchsia-300 font-medium">
                  📸 Mentioned you in their Story
                </div>
              )}
              <div className="text-slate-100 font-medium px-0.5">
                {commentText}
              </div>
            </div>
          </div>
        </div>

        {/* ── STEP 1: Follow Gate (Rendered if followGateEnabled) ── */}
        {followGateEnabled && (
          <div className="space-y-2 shrink-0 animate-fade-in">
            <div className="relative pt-1">
              <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold text-amber-400 mb-1 uppercase tracking-wider">
                <SparklesIcon className="w-3 h-3" />
                <span>Follow Gate Prompt</span>
              </div>
              <div className="flex items-end justify-end gap-1.5">
                <div className="max-w-[85%]">
                  <div className="bg-gradient-to-tr from-amber-600 via-rose-600 to-fuchsia-600 text-white rounded-2xl rounded-br-sm text-xs leading-relaxed shadow-lg shadow-rose-600/15 overflow-hidden">
                    <p className="p-3.5 whitespace-pre-wrap break-words">
                      {followGateMessage || DEFAULT_CAMPAIGN_MESSAGES.followGatePrompt}
                    </p>

                    {/* Interactive Attached Button if on Gate Step */}
                    {activeStep === 'gate' && (
                      <div className="border-t border-white/20 bg-black/20">
                        <button
                          type="button"
                          onClick={advanceStep}
                          className="w-full py-2.5 px-3 text-center font-bold text-xs text-white hover:bg-white/10 active:bg-white/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <span className="drop-shadow-sm">{DEFAULT_CAMPAIGN_MESSAGES.followGateButton}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Follower response bubble once Gate is cleared */}
            {activeStep !== 'gate' && (
              <div className="flex items-end justify-end gap-1.5 pt-0.5">
                <div className="max-w-[78%] bg-rose-600/20 text-rose-300 border border-rose-500/40 px-3 py-1.5 rounded-2xl rounded-br-sm text-xs font-semibold flex items-center gap-1.5">
                  <CheckCircle2Icon className="w-3.5 h-3.5 text-rose-400" />
                  <span>{DEFAULT_CAMPAIGN_MESSAGES.followGateButton}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── STEP 2: Lead Capture Flow (1-to-1 sync with queue worker state machine) ── */}
        {leadCaptureEnabled && activeStep !== 'gate' && (
          <div className="space-y-3 pt-1 shrink-0 animate-fade-in">
            {/* 2A. Lead Name Question & Answer (if leadAskName) */}
            {leadAskName && (
              <div className="space-y-2">
                <div className="flex items-end justify-end gap-1.5">
                  <div className="max-w-[85%] bg-gradient-to-tr from-cyan-700 to-blue-600 text-white p-3 rounded-2xl rounded-br-sm text-xs shadow-md leading-relaxed">
                    {namePromptMessage?.trim() || DEFAULT_LEAD_PROMPTS.name}
                  </div>
                </div>

                {/* Follower Name Bubble */}
                <div className="flex items-end justify-start gap-1.5">
                  <div className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-slate-300 font-bold shrink-0">
                    U
                  </div>
                  <div className="max-w-[85%] bg-slate-850 text-slate-200 px-3 py-2 rounded-2xl rounded-bl-sm text-xs border border-slate-800 shadow-sm flex items-center gap-2.5">
                    <span className="font-mono text-cyan-300 font-medium text-[11px] select-none">
                      {SIMULATOR_DEFAULTS.followerName}
                    </span>

                    {/* Blinking send button when on lead_name step */}
                    {activeStep === 'lead_name' && (
                      <button
                        type="button"
                        onClick={advanceStep}
                        aria-label="Send name"
                        className="w-5 h-5 rounded-full bg-brand-600 hover:bg-brand-500 active:scale-90 text-white flex items-center justify-center transition-all cursor-pointer shadow-xs shrink-0 animate-pulse ring-2 ring-brand-400/60"
                      >
                        <SendIcon className="w-2.5 h-2.5 translate-x-[0.5px]" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 2B. Email Question & Answer (if email or both) */}
            {(leadCaptureField === 'email' || leadCaptureField === 'both') &&
              activeStep !== 'lead_name' && (
                <div className="space-y-2">
                  <div className="relative">
                    <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold text-cyan-400 mb-1 uppercase tracking-wider">
                      <SparklesIcon className="w-3 h-3" />
                      <span>Email Request</span>
                    </div>
                    <div className="flex items-end justify-end gap-1.5">
                      <div className="max-w-[85%] bg-gradient-to-tr from-cyan-700 via-blue-600 to-indigo-600 text-white p-3.5 rounded-2xl rounded-br-sm text-xs leading-relaxed shadow-lg">
                        <p className="whitespace-pre-wrap break-words">
                          {leadAskName
                            ? formatNameFollowupPrompt(
                                SIMULATOR_DEFAULTS.followerName,
                                'email',
                                leadPromptMessage
                              )
                            : leadPromptMessage?.trim() || DEFAULT_LEAD_PROMPTS.email}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Follower Email Bubble */}
                  <div className="flex items-end justify-start gap-1.5">
                    <div className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-slate-300 font-bold shrink-0">
                      U
                    </div>
                    <div className="max-w-[85%] bg-slate-850 text-slate-200 px-3 py-2 rounded-2xl rounded-bl-sm text-xs border border-slate-800 shadow-sm flex items-center gap-2.5">
                      <span className="font-mono text-emerald-400 font-medium text-[11px] select-none">
                        {SIMULATOR_DEFAULTS.followerEmail}
                      </span>

                      {/* Blinking send button when on lead_email step */}
                      {activeStep === 'lead_email' && (
                        <button
                          type="button"
                          onClick={advanceStep}
                          aria-label="Send email"
                          className="w-5 h-5 rounded-full bg-brand-600 hover:bg-brand-500 active:scale-90 text-white flex items-center justify-center transition-all cursor-pointer shadow-xs shrink-0 animate-pulse ring-2 ring-brand-400/60"
                        >
                          <SendIcon className="w-2.5 h-2.5 translate-x-[0.5px]" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

            {/* 2C. Phone Question & Answer (if phone-only, or second step of both) */}
            {((leadCaptureField === 'phone' && activeStep !== 'lead_name') ||
              (leadCaptureField === 'both' &&
                (activeStep === 'lead_phone' || activeStep === 'delivery'))) && (
              <div className="space-y-2">
                <div className="relative">
                  <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold text-cyan-400 mb-1 uppercase tracking-wider">
                    <SparklesIcon className="w-3 h-3" />
                    <span>Phone Request</span>
                  </div>
                  <div className="flex items-end justify-end gap-1.5">
                    <div className="max-w-[85%] bg-gradient-to-tr from-cyan-700 via-blue-600 to-indigo-600 text-white p-3.5 rounded-2xl rounded-br-sm text-xs leading-relaxed shadow-lg">
                      <p className="whitespace-pre-wrap break-words">
                        {leadCaptureField === 'both'
                          ? phonePromptMessage?.trim() || DEFAULT_CAMPAIGN_MESSAGES.secondStepPhone
                          : leadAskName
                          ? formatNameFollowupPrompt(
                              SIMULATOR_DEFAULTS.followerName,
                              'phone',
                              phonePromptMessage
                            )
                          : phonePromptMessage?.trim() ||
                            leadPromptMessage?.trim() ||
                            DEFAULT_LEAD_PROMPTS.phone}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Follower Phone Bubble */}
                <div className="flex items-end justify-start gap-1.5">
                  <div className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[10px] text-slate-300 font-bold shrink-0">
                    U
                  </div>
                  <div className="max-w-[85%] bg-slate-850 text-slate-200 px-3 py-2 rounded-2xl rounded-bl-sm text-xs border border-slate-800 shadow-sm flex items-center gap-2.5">
                    <span className="font-mono text-emerald-400 font-medium text-[11px] select-none">
                      {SIMULATOR_DEFAULTS.followerPhone}
                    </span>

                    {/* Blinking send button when on lead_phone step */}
                    {activeStep === 'lead_phone' && (
                      <button
                        type="button"
                        onClick={advanceStep}
                        aria-label="Send phone number"
                        className="w-5 h-5 rounded-full bg-brand-600 hover:bg-brand-500 active:scale-90 text-white flex items-center justify-center transition-all cursor-pointer shadow-xs shrink-0 animate-pulse ring-2 ring-brand-400/60"
                      >
                        <SendIcon className="w-2.5 h-2.5 translate-x-[0.5px]" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── STEP 3: Automated Resource Delivery (Rendered if activeStep === 'delivery') ── */}
        {activeStep === 'delivery' && (
          <div className="relative pt-2 shrink-0 animate-fade-in space-y-2">
            <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold text-emerald-400 mb-1 uppercase tracking-wider">
              <SparklesIcon className="w-3 h-3" />
              <span>Automated Resource Delivered</span>
            </div>

            <div className="flex items-end justify-end gap-1.5">
              <div className="max-w-[85%] space-y-2">
                {/* Main Message Gradient Bubble */}
                <div className="bg-gradient-to-tr from-fuchsia-600 via-rose-600 to-amber-600 text-white p-3.5 rounded-2xl rounded-br-sm text-xs leading-relaxed shadow-lg shadow-rose-600/15">
                  <p className="whitespace-pre-wrap break-words">
                    {replyMessage || DEFAULT_CAMPAIGN_MESSAGES.replyMessage}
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

                {/* Timestamp & Verified Receipt */}
                <div className="flex items-center justify-between px-1 text-[10px] text-slate-400">
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <RefreshCwIcon className="w-2.5 h-2.5" />
                    <span>Replay Flow</span>
                  </button>
                  <div className="flex items-center gap-1">
                    <SparklesIcon className="w-3 h-3 text-rose-400" />
                    <span>Sent instantly • Verified</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Typing Indicator Animation (during step transitions or manual prop) */}
        {(simulatedTyping || isTyping) && (
          <div className="flex items-center gap-1.5 pl-8 shrink-0 animate-fade-in">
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
