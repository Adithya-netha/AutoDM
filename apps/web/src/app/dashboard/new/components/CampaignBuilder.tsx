'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  InstagramIcon,
  SparklesIcon,
  SendIcon,
  ExternalLinkIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
  CheckCircle2Icon,
  VideoIcon,
  ImageIcon,
  SearchIcon,
  LinkIcon,
  MailIcon,
  PhoneIcon,
} from '@/components/icons';
import { getRecentMedia, getRecentMediaPage, getActiveStories, resolveInstagramPost, createCampaign } from '@/actions/campaigns';
import { sanitizeUserFacingError } from '@/lib/error-utils';
import {
  type MediaItem,
  DEFAULT_LEAD_PROMPTS,
  DEFAULT_CAMPAIGN_MESSAGES,
  serializeLeadPrompts,
} from '@AutoDM/shared';
import InstagramDmMockup from '@/components/InstagramDmMockup';

interface BuilderAccountOption {
  id: string;
  username: string | null;
}

interface CampaignBuilderProps {
  initialMedia?: MediaItem[];
  existingCampaignsByPostId?: Record<string, { id: string; name: string }>;
  accounts?: BuilderAccountOption[];
  activeAccountId?: string;
}

function isSafeWebUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    // M5: mirror of the server rule — reply links must be https-only.
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function CampaignBuilder({
  initialMedia = [],
  existingCampaignsByPostId = {},
  accounts = [],
  activeAccountId,
}: CampaignBuilderProps) {
  const router = useRouter();

  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    activeAccountId || accounts[0]?.id || ''
  );

  const selectedAccount = useMemo(() => {
    return accounts.find((a) => a.id === selectedAccountId) || accounts[0] || null;
  }, [accounts, selectedAccountId]);

  // Content Type: 'post' (Posts & Reels) vs 'story' (Instagram Stories)
  const [contentType, setContentType] = useState<'post' | 'story'>('post');

  // Story state
  const [storyMode, setStoryMode] = useState<'all_stories' | 'specific_story'>('all_stories');
  const [storyList, setStoryList] = useState<MediaItem[]>([]);
  const [isLoadingStories, setIsLoadingStories] = useState(false);
  const [selectedStory, setSelectedStory] = useState<MediaItem | null>(null);
  const [storyError, setStoryError] = useState<string | null>(null);
  const [hasLoadedStories, setHasLoadedStories] = useState(false);

  // Media state
  const [mediaList, setMediaList] = useState<MediaItem[]>(initialMedia);
  const [isLoadingMedia, setIsLoadingMedia] = useState(initialMedia.length === 0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(() => {
    const unautomated = initialMedia.find((m) => !existingCampaignsByPostId[m.id]);
    return unautomated || initialMedia[0] || null;
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'ALL' | 'VIDEO' | 'IMAGE'>('ALL');

  // Mode: 'grid' vs 'paste_url'
  const [pickerMode, setPickerMode] = useState<'grid' | 'paste_url'>('grid');
  const [pastedUrl, setPastedUrl] = useState('');
  const [isResolvingUrl, setIsResolvingUrl] = useState(false);
  const [urlResolveError, setUrlResolveError] = useState<string | null>(null);

  // Form Fields
  const [campaignName, setCampaignName] = useState('');
  const [keyword, setKeyword] = useState('LINK');
  const [matchAllComments, setMatchAllComments] = useState(false);
  const [replyMessage, setReplyMessage] = useState<string>(
    DEFAULT_CAMPAIGN_MESSAGES.replyMessage
  );
  const [replyLink, setReplyLink] = useState('');

  // Growth Boosters State
  const [followGateEnabled, setFollowGateEnabled] = useState(false);
  const [followGateMessage, setFollowGateMessage] = useState<string>(
    DEFAULT_CAMPAIGN_MESSAGES.followGatePrompt
  );
  // Public acknowledgement reply under the comment — ON by default.
  const [publicReplyEnabled, setPublicReplyEnabled] = useState(true);
  const [leadCaptureEnabled, setLeadCaptureEnabled] = useState(false);
  const [leadCaptureField, setLeadCaptureField] = useState<'email' | 'phone' | 'both'>('email');
  const [leadAskName, setLeadAskName] = useState(false);
  const [namePromptMessage, setNamePromptMessage] = useState<string>('');
  const [emailPromptMessage, setEmailPromptMessage] = useState<string>('');
  const [phonePromptMessage, setPhonePromptMessage] = useState<string>('');

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const selectedPostExistingCampaign = selectedMedia ? existingCampaignsByPostId[selectedMedia.id] : null;

  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasLoadedRemotely, setHasLoadedRemotely] = useState(false);

  const loadStories = useCallback(async (targetAccountId?: string) => {
    const accId = targetAccountId ?? selectedAccountId;
    setIsLoadingStories(true);
    setStoryError(null);
    try {
      const res = await getActiveStories(accId || undefined);
      if (res.error) {
        setStoryError(sanitizeUserFacingError(res.error, 'Failed to load stories from Instagram.'));
      } else if (res.stories) {
        setStoryList(res.stories);
        setHasLoadedStories(true);
        if (res.stories.length > 0) {
          setSelectedStory((prev) => prev ?? res.stories![0]);
        }
      }
    } catch (err: unknown) {
      setStoryError(sanitizeUserFacingError(err, 'Failed to load stories from Instagram.'));
    } finally {
      setIsLoadingStories(false);
    }
  }, [selectedAccountId]);

  const loadInitialMedia = useCallback(async (targetAccountId?: string) => {
    const accId = targetAccountId ?? selectedAccountId;
    setIsLoadingMedia(true);
    setMediaError(null);
    try {
      const res = await getRecentMedia(24, accId || undefined);
      if (res.error) {
        setMediaError(sanitizeUserFacingError(res.error, 'Failed to load posts from Instagram.'));
      } else if (res.media) {
        setMediaList(res.media);
        setNextCursor(res.nextCursor ?? null);
        setHasLoadedRemotely(true);
        if (res.media.length > 0) {
          setSelectedMedia((prev) => prev ?? res.media![0]);
        }
      }
    } catch (err: unknown) {
      setMediaError(sanitizeUserFacingError(err, 'Failed to load posts from Instagram.'));
    } finally {
      setIsLoadingMedia(false);
    }
  }, [selectedAccountId]);

  useEffect(() => {
    if (initialMedia.length === 0) {
      loadInitialMedia();
    }
  }, [initialMedia.length, loadInitialMedia]);

  const handleAccountChange = async (newAccountId: string) => {
    if (newAccountId === selectedAccountId) return;
    setSelectedAccountId(newAccountId);
    setSelectedMedia(null);
    setSelectedStory(null);
    setMediaList([]);
    setStoryList([]);
    setNextCursor(null);
    setHasLoadedRemotely(false);
    setHasLoadedStories(false);

    setIsLoadingMedia(true);
    setMediaError(null);
    try {
      const res = await getRecentMedia(24, newAccountId);
      if (res.error) {
        setMediaError(sanitizeUserFacingError(res.error, 'Failed to load posts from Instagram.'));
      } else if (res.media) {
        setMediaList(res.media);
        setNextCursor(res.nextCursor ?? null);
        setHasLoadedRemotely(true);
        if (res.media.length > 0) {
          setSelectedMedia(res.media[0]);
        }
      }
    } catch (err: unknown) {
      setMediaError(sanitizeUserFacingError(err, 'Failed to load posts from Instagram.'));
    } finally {
      setIsLoadingMedia(false);
    }

    if (contentType === 'story') {
      setIsLoadingStories(true);
      setStoryError(null);
      try {
        const sRes = await getActiveStories(newAccountId);
        if (sRes.stories) {
          setStoryList(sRes.stories);
          setHasLoadedStories(true);
          if (sRes.stories.length > 0) {
            setSelectedStory(sRes.stories[0]);
          }
        }
      } catch {
        // quiet
      } finally {
        setIsLoadingStories(false);
      }
    }
  };

  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    try {
      const mergeInto = (incoming: MediaItem[]) => {
        const existingIds = new Set(mediaList.map((m) => m.id));
        const newItems = incoming.filter((m) => !existingIds.has(m.id));
        if (newItems.length > 0) {
          setMediaList((prev) => [...prev, ...newItems]);
        }
      };

      if (!nextCursor && !hasLoadedRemotely) {
        const res = await getRecentMedia(24, selectedAccountId || undefined);
        if (res.media) {
          mergeInto(res.media);
          setNextCursor(res.nextCursor ?? null);
        }
        setHasLoadedRemotely(true);
      } else {
        const res = await getRecentMediaPage(24, nextCursor || undefined, selectedAccountId || undefined);
        if (res.media) {
          mergeInto(res.media);
        }
        setNextCursor(res.nextCursor ?? null);
        setHasLoadedRemotely(true);
      }
    } catch (err) {
      console.error('Failed to load more media:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleResolveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedUrl.trim()) return;

    setIsResolvingUrl(true);
    setUrlResolveError(null);

    try {
      const res = await resolveInstagramPost(pastedUrl.trim());
      if (res.error) {
        setUrlResolveError(sanitizeUserFacingError(res.error, 'Failed to resolve Instagram post.'));
      } else if (res.media) {
        setSelectedMedia(res.media);
        setMediaList((prev) => {
          if (prev.some((m) => m.id === res.media!.id)) return prev;
          return [res.media!, ...prev];
        });
      }
    } catch (err: unknown) {
      setUrlResolveError(sanitizeUserFacingError(err, 'Failed to resolve Instagram post.'));
    } finally {
      setIsResolvingUrl(false);
    }
  };

  const filteredMedia = useMemo(() => {
    return mediaList.filter((item) => {
      const matchesType =
        mediaTypeFilter === 'ALL' ||
        (mediaTypeFilter === 'VIDEO' && item.media_type === 'VIDEO') ||
        (mediaTypeFilter === 'IMAGE' && item.media_type !== 'VIDEO');

      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        (item.caption && item.caption.toLowerCase().includes(q)) ||
        (item.permalink && item.permalink.toLowerCase().includes(q));

      return matchesType && matchesQuery;
    });
  }, [mediaList, mediaTypeFilter, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (contentType === 'post') {
      if (!selectedMedia) {
        setFormError('Please select an Instagram post or reel for this automation.');
        return;
      }
      if (selectedPostExistingCampaign) {
        setFormError(`This post already has an automation ("${selectedPostExistingCampaign.name}"). Each post can only have one automation. Please delete the existing automation first from your dashboard.`);
        return;
      }
    } else {
      if (storyMode === 'specific_story' && !selectedStory) {
        setFormError('Please select a live story or choose "All Active & Future Stories".');
        return;
      }
    }

    const cleanName = campaignName.trim();
    if (!cleanName || cleanName.length < 2) {
      setFormError('Automation name must be at least 2 characters.');
      return;
    }

    if (!matchAllComments && !keyword.trim()) {
      setFormError('Please enter a trigger keyword or emoji (e.g. LINK, GUIDE, 🔥).');
      return;
    }

    if (!replyMessage.trim()) {
      setFormError('Please enter the reply message that will be sent via DM.');
      return;
    }

    if (replyLink.trim()) {
      if (!isSafeWebUrl(replyLink.trim())) {
        setFormError('Only HTTP and HTTPS URLs are allowed for the reply link.');
        return;
      }
    }

    setIsSubmitting(true);

    const resolvedPromptMessage = serializeLeadPrompts({
      leadAskName,
      namePrompt: namePromptMessage,
      leadCaptureField,
      emailPrompt: emailPromptMessage,
      phonePrompt: phonePromptMessage,
    });

    const isAllStories = contentType === 'story' && storyMode === 'all_stories';
    const isSpecificStory = contentType === 'story' && storyMode === 'specific_story';

    const triggerType: 'post' | 'story' | 'all_stories' = isAllStories
      ? 'all_stories'
      : isSpecificStory
      ? 'story'
      : 'post';

    const triggerPostId = isAllStories
      ? 'ALL_STORIES'
      : isSpecificStory
      ? selectedStory!.id
      : selectedMedia!.id;

    const triggerPermalink = isAllStories
      ? undefined
      : isSpecificStory
      ? selectedStory?.permalink || undefined
      : selectedMedia?.permalink || undefined;

    const triggerThumbnailUrl = isAllStories
      ? undefined
      : isSpecificStory
      ? selectedStory?.thumbnail_url || selectedStory?.media_url || undefined
      : selectedMedia?.thumbnail_url || selectedMedia?.media_url || undefined;

    try {
      const result = await createCampaign({
        name: campaignName.trim(),
        trigger_type: triggerType,
        trigger_post_id: triggerPostId,
        trigger_post_permalink: triggerPermalink,
        trigger_post_thumbnail_url: triggerThumbnailUrl,
        trigger_keyword: matchAllComments ? 'ALL' : keyword.trim().toUpperCase(),
        match_all_comments: matchAllComments,
        reply_message: replyMessage.trim(),
        reply_link: replyLink.trim() || undefined,
        follow_gate_enabled: followGateEnabled,
        follow_gate_message: followGateEnabled ? followGateMessage.trim() : undefined,
        public_reply_enabled: publicReplyEnabled,
        lead_capture_enabled: leadCaptureEnabled,
        lead_capture_field: leadCaptureEnabled ? leadCaptureField : undefined,
        lead_ask_name: leadCaptureEnabled ? leadAskName : undefined,
        lead_prompt_message: leadCaptureEnabled ? resolvedPromptMessage : undefined,
        ig_account_id: selectedAccountId || undefined,
      });

      if (result.error) {
        setFormError(sanitizeUserFacingError(result.error, 'Failed to save automation. Please try again.'));
        setIsSubmitting(false);
      } else {
        router.push('/dashboard?success=campaign_created');
      }
    } catch (err: unknown) {
      setFormError(sanitizeUserFacingError(err, 'An unexpected error occurred while saving.'));
      setIsSubmitting(false);
    }
  };

  const SUGGESTED_KEYWORDS = contentType === 'story'
    ? ['LINK', '🔥', '❤️', 'GUIDE', 'VIP', 'FREE']
    : ['LINK', 'GUIDE', 'DISCOUNT', 'VIP', 'PROMO', 'FREE'];
  const selectedMediaThumb = selectedMedia?.thumbnail_url || selectedMedia?.media_url;

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-fade-in">
      {/* Left Column: Form & Config */}
      <div className="lg:col-span-7 space-y-6">
        {formError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-3 animate-fade-in">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
            <div className="flex-1">{formError}</div>
          </div>
        )}

        {/* Progress stepper — live summary of the four steps */}
        <div className="glass-card px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
          {[
            {
              n: 1,
              href: '#cb-post',
              label: contentType === 'story' ? 'Story' : 'Post',
              done: contentType === 'story'
                ? (storyMode === 'all_stories' || !!selectedStory)
                : !!selectedMedia,
              hint: contentType === 'story'
                ? (storyMode === 'all_stories'
                    ? 'All Active Stories'
                    : (selectedStory?.caption ? selectedStory.caption.slice(0, 20) + '…' : 'Story selected'))
                : selectedMedia
                ? (selectedMedia.caption ? selectedMedia.caption.slice(0, 24) + (selectedMedia.caption.length > 24 ? '…' : '') : 'Post selected')
                : 'Pick below',
            },
            { n: 2, href: '#cb-keyword', label: 'Automation', done: campaignName.trim().length > 0 && keyword.trim().length > 0, hint: campaignName.trim() ? campaignName.trim().slice(0, 18) + (campaignName.trim().length > 18 ? '…' : '') : (keyword.trim() ? `#${keyword.trim().toUpperCase()}` : 'Set below') },
            { n: 3, href: '#cb-message', label: 'Message', done: replyMessage.trim().length > 0, hint: `${replyMessage.length}/1000 chars` },
            { n: 4, href: '#cb-growth', label: 'Growth', done: followGateEnabled || leadCaptureEnabled, hint: (followGateEnabled && leadCaptureEnabled) ? 'Follow + Leads' : followGateEnabled ? 'Follow Gate' : leadCaptureEnabled ? 'Lead Capture' : 'Optional' },
          ].map((s, i) => (
            <div key={s.n} className="flex-1 flex items-center gap-3 min-w-0">
              <a href={s.href} className="flex items-center gap-2.5 min-w-0 group">
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 transition-colors ${
                  s.done ? 'bg-emerald-700 text-white' : 'bg-surface-100 text-surface-500 border border-surface-200 group-hover:border-brand-300'
                }`}>
                  {s.done ? <CheckCircle2Icon className="w-4 h-4" /> : s.n}
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-surface-900 leading-tight">{s.label}</span>
                  <span className="block text-[11px] text-surface-500 leading-tight truncate max-w-[180px]">{s.hint}</span>
                </span>
              </a>
              {i < 3 && <span className="hidden sm:block flex-1 h-px bg-surface-200 mx-1" aria-hidden="true" />}
            </div>
          ))}
        </div>

        {/* Step 1: Select Post or Reel */}
        <div id="cb-post" className="glass-card p-6 sm:p-7 space-y-5 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-100">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-brand-gradient text-white font-extrabold text-xs flex items-center justify-center shadow-xs">
                1
              </span>
              <div>
                <h2 className="text-base font-bold text-surface-900">
                  {contentType === 'story' ? 'Select Story Trigger' : 'Select Post or Reel'}
                </h2>
                <p className="text-xs text-surface-500">
                  {contentType === 'story'
                    ? 'Automate replies across all active stories or choose a live story.'
                    : 'Pick the content that will trigger automated DMs.'}
                </p>
              </div>
            </div>

            {/* Mode Switcher Tabs for Posts/Reels */}
            {contentType === 'post' && (
              <div className="flex items-center p-1 rounded-xl bg-surface-100 border border-surface-200 text-xs font-bold self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setPickerMode('grid')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    pickerMode === 'grid'
                      ? 'bg-white text-surface-900 shadow-xs'
                      : 'text-surface-600 hover:text-surface-900'
                  }`}
                >
                  Feed Grid
                </button>
                <button
                  type="button"
                  onClick={() => setPickerMode('paste_url')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    pickerMode === 'paste_url'
                      ? 'bg-white text-surface-900 shadow-xs'
                      : 'text-surface-600 hover:text-surface-900'
                  }`}
                >
                  <LinkIcon className="w-3 h-3" />
                  <span>Paste Link</span>
                </button>
              </div>
            )}
          </div>

          {/* Target Instagram Account Selector */}
          {accounts && accounts.length > 1 ? (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-surface-50 to-brand-50/20 border border-surface-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 p-[1.5px] shrink-0 shadow-xs">
                  <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center">
                    <InstagramIcon className="w-4 h-4 text-surface-800" />
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-surface-900">Target Instagram Account</span>
                    <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-[10px] font-bold">
                      {accounts.length} connected
                    </span>
                  </div>
                  <p className="text-[11px] text-surface-500">
                    This automation will listen for comments and reply from this account.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="target-account-select" className="sr-only">Target Instagram Account</label>
                <select
                  id="target-account-select"
                  value={selectedAccountId}
                  onChange={(e) => handleAccountChange(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-surface-300 text-xs font-bold text-surface-900 shadow-xs focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all cursor-pointer"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      @{acc.username || acc.id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : accounts && accounts.length === 1 && accounts[0].username ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-50 border border-surface-200 text-xs text-surface-600 self-start">
              <InstagramIcon className="w-3.5 h-3.5 text-rose-500" />
              <span>Target Account: <strong className="text-surface-900 font-semibold">@{accounts[0].username}</strong></span>
            </div>
          ) : null}

          {/* Segmented Switcher: Posts & Reels vs Instagram Stories */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-surface-100 border border-surface-200">
            <button
              type="button"
              onClick={() => setContentType('post')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                contentType === 'post'
                  ? 'bg-white text-surface-900 shadow-xs border border-surface-200/80'
                  : 'text-surface-600 hover:text-surface-900'
              }`}
            >
              <VideoIcon className="w-3.5 h-3.5 text-brand-600" />
              <span>Posts & Reels</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setContentType('story');
                if (!hasLoadedStories) {
                  loadStories();
                }
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                contentType === 'story'
                  ? 'bg-white text-surface-900 shadow-xs border border-surface-200/80'
                  : 'text-surface-600 hover:text-surface-900'
              }`}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 p-[1.5px] flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-full flex items-center justify-center">
                  <InstagramIcon className="w-2 h-2 text-rose-500" />
                </div>
              </div>
              <span>Instagram Stories</span>
              <span className="badge bg-rose-50 text-rose-700 border border-rose-200 text-[9px] font-extrabold uppercase tracking-wider py-0 px-1 ml-0.5">
                New
              </span>
            </button>
          </div>

          {contentType === 'story' ? (
            <div className="space-y-4 animate-fade-in">
              {/* Option A: All Active Stories (Recommended) */}
              <div
                onClick={() => setStoryMode('all_stories')}
                className={`p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer relative ${
                  storyMode === 'all_stories'
                    ? 'bg-gradient-to-br from-rose-50/70 via-fuchsia-50/40 to-white border-rose-400 shadow-sm ring-4 ring-rose-500/10'
                    : 'bg-white border-surface-200 hover:border-surface-300'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="pt-0.5">
                    <input
                      type="radio"
                      name="storyMode"
                      checked={storyMode === 'all_stories'}
                      onChange={() => setStoryMode('all_stories')}
                      className="w-4 h-4 text-rose-600 border-surface-300 focus:ring-rose-500 cursor-pointer"
                    />
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 p-0.5 flex items-center justify-center text-white shadow-xs">
                        <SparklesIcon className="w-3.5 h-3.5" />
                      </div>
                      <h3 className="text-sm font-bold text-surface-900">
                        All Active &amp; Future Stories
                      </h3>
                      <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">
                        Recommended
                      </span>
                    </div>

                    <p className="text-xs text-surface-600 leading-relaxed">
                      Automatically sends your DM when a follower replies or reacts to <strong>ANY story</strong> you publish on your profile, including your Story Highlights.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-surface-600 font-medium">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2Icon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Zero maintenance</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2Icon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Works on Highlights</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2Icon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Quick Emojis (🔥/❤️)</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Option B: Specific 24h Live Story */}
              <div
                onClick={() => {
                  setStoryMode('specific_story');
                  if (!hasLoadedStories) loadStories();
                }}
                className={`p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer ${
                  storyMode === 'specific_story'
                    ? 'bg-gradient-to-br from-purple-50/70 to-white border-purple-400 shadow-sm ring-4 ring-purple-500/10'
                    : 'bg-white border-surface-200 hover:border-surface-300'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="pt-0.5">
                    <input
                      type="radio"
                      name="storyMode"
                      checked={storyMode === 'specific_story'}
                      onChange={() => {
                        setStoryMode('specific_story');
                        if (!hasLoadedStories) loadStories();
                      }}
                      className="w-4 h-4 text-purple-600 border-surface-300 focus:ring-purple-500 cursor-pointer"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-surface-900">
                        Specific 24-Hour Live Story
                      </h3>
                    </div>
                    <p className="text-xs text-surface-600 leading-relaxed">
                      Only trigger automations when someone replies to one specific story currently active on your profile.
                    </p>
                  </div>
                </div>

                {/* Live Stories Grid when Option B selected */}
                {storyMode === 'specific_story' && (
                  <div className="mt-4 pt-4 border-t border-surface-200/80 space-y-3 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-surface-800">
                        Choose Active Story ({storyList.length} currently live)
                      </span>
                      <button
                        type="button"
                        onClick={() => loadStories()}
                        disabled={isLoadingStories}
                        className="inline-flex items-center gap-1 text-xs text-brand-600 hover:text-brand-700 font-semibold cursor-pointer"
                      >
                        <RefreshCwIcon className={`w-3 h-3 ${isLoadingStories ? 'animate-spin' : ''}`} />
                        <span>Refresh Stories</span>
                      </button>
                    </div>

                    {isLoadingStories ? (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 py-2">
                        {[...Array(4)].map((_, i) => (
                          <div
                            key={i}
                            className="aspect-[9/16] rounded-xl bg-surface-100 animate-pulse border border-surface-200"
                          />
                        ))}
                      </div>
                    ) : storyError ? (
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                        {storyError}
                      </div>
                    ) : storyList.length === 0 ? (
                      <div className="p-5 text-center rounded-xl bg-surface-50 border border-surface-200 text-xs text-surface-600 space-y-2">
                        <p className="font-semibold text-surface-800">No active stories found right now.</p>
                        <p className="text-[11px] text-surface-500">
                          Instagram stories expire after 24 hours. Select <strong>All Active &amp; Future Stories</strong> above so your automation runs whenever you post!
                        </p>
                        <button
                          type="button"
                          onClick={() => setStoryMode('all_stories')}
                          className="btn-brand px-3.5 py-1.5 text-xs font-bold mt-2"
                        >
                          Use All Active Stories Instead
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
                        {storyList.map((story) => {
                          const isSelected = selectedStory?.id === story.id;
                          const thumb = story.thumbnail_url || story.media_url;

                          return (
                            <button
                              key={story.id}
                              type="button"
                              onClick={() => setSelectedStory(story)}
                              className={`group relative aspect-[9/16] rounded-xl overflow-hidden border-2 transition-all cursor-pointer text-left ${
                                isSelected
                                  ? 'border-purple-600 ring-4 ring-purple-600/20 shadow-md'
                                  : 'border-surface-200 hover:border-purple-300'
                              }`}
                            >
                              {thumb ? (
                                <Image
                                  src={thumb}
                                  alt="Live story"
                                  fill
                                  unoptimized
                                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              ) : (
                                <div className="w-full h-full bg-surface-100 flex items-center justify-center text-surface-400">
                                  <InstagramIcon className="w-6 h-6 text-rose-400" />
                                </div>
                              )}

                              {isSelected && (
                                <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-xs">
                                  <CheckCircle2Icon className="w-3.5 h-3.5" />
                                </div>
                              )}

                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 text-white">
                                <p className="text-[10px] font-bold truncate">
                                  {story.caption || 'Active Story'}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : pickerMode === 'paste_url' ? (
            /* Mode: Paste Post Link */
            <div className="p-4 rounded-2xl bg-surface-50/80 border border-surface-200/80 space-y-4">
              <div>
                <label className="block text-xs font-bold text-surface-800 mb-1.5">
                  Paste Instagram Post or Reel URL:
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={pastedUrl}
                    onChange={(e) => setPastedUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/C8qL..."
                    className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-white border border-surface-200 text-surface-900 placeholder-surface-400 text-xs focus:outline-none focus:ring-4 focus:ring-brand-500/10 focus:border-brand-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={handleResolveUrl}
                    disabled={isResolvingUrl || !pastedUrl.trim()}
                    className="btn-brand px-4 py-2.5 text-xs font-bold shadow-xs shrink-0 w-full sm:w-auto"
                  >
                    {isResolvingUrl ? <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" /> : 'Find Post'}
                  </button>
                </div>
                <p className="text-[11px] text-surface-500 mt-1.5">
                  Copy link from your Instagram app on any of your posts or reels.
                </p>
              </div>

              {urlResolveError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{urlResolveError}</span>
                </div>
              )}

              {selectedMedia && (
                <div className="p-3.5 rounded-2xl bg-white border border-emerald-300 shadow-xs flex items-center gap-3">
                  <div className="w-12 h-16 rounded-xl overflow-hidden bg-surface-100 shrink-0 border border-surface-200">
                    {selectedMediaThumb ? (
                      <Image
                        src={selectedMediaThumb}
                        alt="Selected post"
                        width={48}
                        height={64}
                        unoptimized
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-surface-400">
                        <InstagramIcon className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 mb-0.5">
                      <CheckCircle2Icon className="w-3.5 h-3.5 text-accent-emerald" />
                      Selected Post
                    </div>
                    <div className="text-xs text-surface-900 font-medium truncate">
                      {selectedMedia.caption || `Post ID: ${selectedMedia.id}`}
                    </div>
                    {selectedMedia.permalink && (
                      <a
                        href={selectedMedia.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-brand-600 hover:underline inline-flex items-center gap-1 mt-0.5"
                      >
                        View on Instagram <ExternalLinkIcon className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}

              {selectedPostExistingCampaign && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5 animate-fade-in mt-3">
                  <AlertTriangleIcon className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold">This post already has an automation (&quot;{selectedPostExistingCampaign.name}&quot;)</p>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      Instagram allows only one automation per post. To set up a new automation for this post, please delete the existing one first from your <Link href="/dashboard" className="text-amber-950 font-bold underline">Dashboard</Link>.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Mode: Visual Feed Grid */
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                {/* Media Type Tabs */}
                <div className="flex items-center p-1 rounded-xl bg-surface-100 border border-surface-200 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setMediaTypeFilter('ALL')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      mediaTypeFilter === 'ALL'
                        ? 'bg-white text-surface-900 shadow-xs'
                        : 'text-surface-600 hover:text-surface-900'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaTypeFilter('VIDEO')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      mediaTypeFilter === 'VIDEO'
                        ? 'bg-white text-brand-700 shadow-xs'
                        : 'text-surface-600 hover:text-surface-900'
                    }`}
                  >
                    Reels
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaTypeFilter('IMAGE')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      mediaTypeFilter === 'IMAGE'
                        ? 'bg-white text-surface-900 shadow-xs'
                        : 'text-surface-600 hover:text-surface-900'
                    }`}
                  >
                    Posts
                  </button>
                </div>

                {/* Search */}
                <div className="relative flex-1 min-w-[140px]">
                  <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search caption..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-surface-200 text-surface-900 placeholder-surface-400 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => loadInitialMedia()}
                  disabled={isLoadingMedia}
                  className="p-2 rounded-xl bg-white hover:bg-surface-50 text-surface-600 hover:text-surface-900 transition-colors shrink-0 border border-surface-200 cursor-pointer shadow-xs"
                  title="Refresh Posts"
                >
                  <RefreshCwIcon className={`w-3.5 h-3.5 ${isLoadingMedia ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {isLoadingMedia ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 sm:gap-3 py-4">
                  {[...Array(8)].map((_, i) => (
                    <div
                      key={i}
                      className="aspect-[9/16] rounded-2xl bg-surface-100 animate-pulse border border-surface-200"
                    />
                  ))}
                </div>
              ) : mediaError ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  <p>{mediaError}</p>
                  <button
                    type="button"
                    onClick={() => setPickerMode('paste_url')}
                    className="mt-2 text-rose-600 underline font-bold"
                  >
                    Paste Post Link instead
                  </button>
                </div>
              ) : filteredMedia.length === 0 ? (
                <div className="p-6 text-center rounded-2xl bg-surface-50 border border-surface-200 text-xs text-surface-500 space-y-2">
                  <p>
                    {searchQuery
                      ? `No posts found matching "${searchQuery}".`
                      : 'No recent Instagram posts found.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPickerMode('paste_url')}
                    className="text-brand-600 underline font-bold"
                  >
                    Paste a Post Link directly
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 sm:gap-3 max-h-[460px] overflow-y-auto pr-1">
                    {filteredMedia.map((item) => {
                      const isSelected = selectedMedia?.id === item.id;
                      const thumb = item.thumbnail_url || item.media_url;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedMedia(item)}
                          aria-pressed={isSelected}
                          aria-label={item.caption ? `Select post: ${item.caption.slice(0, 60)}` : 'Select post'}
                          className={`group relative aspect-[9/16] rounded-2xl overflow-hidden cursor-pointer border-2 transition-all text-left p-0 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 ${
                            isSelected
                              ? 'border-brand-500 ring-4 ring-brand-500/20 scale-[0.98]'
                              : 'border-surface-200 hover:border-surface-300'
                          }`}
                        >
                          {thumb ? (
                            <Image
                              src={thumb}
                              alt={item.caption || 'Instagram Post'}
                              width={200}
                              height={200}
                              unoptimized
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <div className="w-full h-full bg-surface-100 flex items-center justify-center text-surface-400">
                              <InstagramIcon className="w-6 h-6" />
                            </div>
                          )}

                          <div className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/60 backdrop-blur-sm text-white text-[10px]">
                            {item.media_type === 'VIDEO' ? (
                              <VideoIcon className="w-3 h-3 text-pink-400" />
                            ) : (
                              <ImageIcon className="w-3 h-3 text-white" />
                            )}
                          </div>

                          {existingCampaignsByPostId[item.id] && (
                            <div className="absolute bottom-1.5 left-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/85 backdrop-blur-xs text-amber-300 text-[9px] font-bold truncate flex items-center gap-1 shadow-xs z-10">
                              <span>⚡ Automated</span>
                            </div>
                          )}

                          {isSelected && (
                            <div className="absolute inset-0 bg-brand-900/30 backdrop-blur-[1px] flex items-center justify-center">
                              <div className="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center shadow-lg">
                                <CheckCircle2Icon className="w-5 h-5" />
                              </div>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {(nextCursor || !hasLoadedRemotely) && (
                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={isLoadingMore}
                        className="btn-secondary text-xs font-bold py-2 px-4 shadow-xs"
                      >
                        {isLoadingMore ? (
                          <>
                            <RefreshCwIcon className="w-3.5 h-3.5 animate-spin" />
                            <span>Loading older posts...</span>
                          </>
                        ) : (
                          <span>Load More Posts</span>
                        )}
                      </button>
                    </div>
                  )}

                  {selectedMedia && (
                    <div className="p-3 rounded-xl bg-surface-50 border border-surface-200 flex flex-col sm:flex-row sm:items-center gap-2 sm:justify-between text-xs text-surface-700">
                      <span className="truncate min-w-0 flex-1">
                        Selected: <strong className="text-surface-900">{selectedMedia.caption || `Post ID ${selectedMedia.id}`}</strong>
                      </span>
                      {selectedMedia.permalink && (
                        <a
                          href={selectedMedia.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand-600 hover:underline inline-flex items-center gap-1 shrink-0 font-semibold"
                        >
                          View Post <ExternalLinkIcon className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Step 2: Campaign Name & Trigger Keyword */}
        <div id="cb-keyword" className="glass-card p-6 sm:p-7 space-y-5 scroll-mt-24">
          <div className="flex items-center gap-3 pb-3 border-b border-surface-100">
            <span className="w-8 h-8 rounded-xl bg-brand-gradient text-white font-extrabold text-xs flex items-center justify-center shadow-xs">
              2
            </span>
            <div>
              <h2 className="text-base font-bold text-surface-900">Automation Details & Trigger</h2>
              <p className="text-xs text-surface-500">Name your automation and pick the keyword that triggers it.</p>
            </div>
          </div>

          <div className="space-y-2 pb-2 border-b border-surface-100">
            <label className="block text-xs font-bold text-surface-800">
              Automation Name: <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              placeholder={contentType === 'story' ? "e.g. Story Ebook Lead Magnet, Story Flash Sale" : "e.g. Summer Ebook Launch, Creator Kit Giveaway"}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-surface-200 text-surface-900 text-xs font-semibold focus:outline-none focus:ring-4 focus:ring-brand-500/10 focus:border-brand-500 transition-all shadow-xs"
            />
            <p className="text-[11px] text-surface-500">
              {contentType === 'story'
                ? 'Must be unique. Helps you distinguish leads and analytics across your story campaigns.'
                : 'Must be unique. Helps you distinguish leads and analytics even if you reuse keywords across multiple reels.'}
            </p>
          </div>

          {/* Feature Toggle: Send DM on Any Comment / Story Reply */}
          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
            matchAllComments
              ? 'bg-violet-50/80 border-violet-300 ring-2 ring-violet-500/20 shadow-xs'
              : 'bg-surface-50 border-surface-200'
          }`}>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-surface-900">
                    {contentType === 'story'
                      ? 'Send DM on Any Story Reply (No Keyword Required)'
                      : 'Send DM on Any Comment (No Keyword Required)'}
                  </span>
                  {matchAllComments && (
                    <span className="text-[10px] font-extrabold uppercase tracking-wider bg-violet-600 text-white px-2 py-0.5 rounded-full shadow-xs">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-surface-600 leading-relaxed">
                  {contentType === 'story'
                    ? 'Automatically deliver this DM whenever anyone replies to your story, with no specific keyword match required.'
                    : 'Automatically deliver this DM whenever anyone comments on this post, with no specific keyword match required.'}
                </p>
              </div>

              {/* Accessible Toggle Button */}
              <button
                type="button"
                role="switch"
                aria-checked={matchAllComments}
                onClick={() => setMatchAllComments(!matchAllComments)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-4 focus:ring-violet-500/20 ${
                  matchAllComments ? 'bg-violet-600' : 'bg-surface-300'
                }`}
              >
                <span className="sr-only">Send DM on any comment or story reply</span>
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    matchAllComments ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {matchAllComments ? (
            <div className="p-4 rounded-xl bg-violet-100/60 border border-violet-200/90 flex items-start gap-3 animate-fade-in text-xs text-violet-900">
              <CheckCircle2Icon className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">
                  {contentType === 'story'
                    ? 'Trigger keyword matching is disabled for this story automation.'
                    : 'Trigger keyword matching is disabled for this automation.'}
                </p>
                <p className="text-[11px] text-violet-700 leading-relaxed">
                  {contentType === 'story'
                    ? "Every reply or reaction received on your story will immediately trigger your DM response and lead capture. Followers don't have to remember or type any specific keyword."
                    : "Every comment received on this post will immediately trigger your DM response and lead capture. Followers don't have to remember or type any specific keyword."}
                </p>
                <p className="text-[10px] text-violet-600/90 font-medium pt-0.5">
                  💡 <strong>Engagement Tip:</strong> Because this triggers for any {contentType === 'story' ? 'story reply' : 'comment'} (including casual emojis), keep your reply message friendly and conversational.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3 animate-fade-in">
              <label className="block text-xs font-bold text-surface-800">
                {contentType === 'story'
                  ? 'When a follower replies with this keyword or emoji:'
                  : 'When a follower comments this keyword:'} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-400 font-mono font-bold">
                  #
                </span>
                <input
                  type="text"
                  required={!matchAllComments}
                  maxLength={64}
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder={contentType === 'story' ? "e.g. LINK, 🔥, VIP" : "e.g. LINK, GUIDE, PROMO"}
                  className="w-full pl-8 pr-4 py-2.5 rounded-xl bg-white border border-surface-200 text-surface-900 text-xs font-mono font-bold uppercase tracking-wider focus:outline-none focus:ring-4 focus:ring-brand-500/10 focus:border-brand-500 transition-all shadow-xs"
                />
              </div>

              {/* Quick Suggestion Pills */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <span className="text-[11px] font-medium text-surface-400 mr-1">Quick Picks:</span>
                {SUGGESTED_KEYWORDS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => setKeyword(sug)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
                      keyword === sug
                        ? 'bg-brand-600 text-white shadow-xs'
                        : 'bg-surface-100 text-surface-600 hover:bg-surface-200 hover:text-surface-900'
                    }`}
                  >
                    #{sug}
                  </button>
                ))}
              </div>

              <p className="text-[11px] text-surface-500">
                {contentType === 'story'
                  ? 'Drop Autopilot triggers whenever a follower replies with this keyword or sends a quick reaction emoji (e.g. 🔥 or "Send me the link" triggers your DM).'
                  : 'Drop Autopilot detects this keyword inside any follower comment (e.g. "Send me the link please" triggers your DM).'}
              </p>
            </div>
          )}
        </div>

        {/* Step 3: Reply Message & Link */}
        <div id="cb-message" className="glass-card p-6 sm:p-7 space-y-4 scroll-mt-24">
          <div className="flex items-center gap-3 pb-3 border-b border-surface-100">
            <span className="w-8 h-8 rounded-xl bg-brand-gradient text-white font-extrabold text-xs flex items-center justify-center shadow-xs">
              3
            </span>
            <div>
              <h2 className="text-base font-bold text-surface-900">Automated DM Reply</h2>
              <p className="text-xs text-surface-500">The message and link delivered privately to your follower.</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-surface-800">
                  Private Reply Message: <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] text-surface-400 font-mono">
                  {replyMessage.length} / 1000
                </span>
              </div>
              <textarea
                required
                rows={4}
                maxLength={1000}
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder={DEFAULT_CAMPAIGN_MESSAGES.replyMessage}
                className="w-full p-3.5 rounded-xl bg-white border border-surface-200 text-surface-900 placeholder-surface-400 text-xs leading-relaxed focus:outline-none focus:ring-4 focus:ring-brand-500/10 focus:border-brand-500 transition-all resize-y shadow-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-surface-800 mb-1.5">
                Destination Link (Optional)
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={replyLink}
                  onChange={(e) => setReplyLink(e.target.value)}
                  placeholder="https://yourwebsite.com/offer"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-surface-200 text-surface-900 placeholder-surface-400 text-xs focus:outline-none focus:ring-4 focus:ring-brand-500/10 focus:border-brand-500 transition-all shadow-xs"
                />
              </div>
              <p className="text-[11px] text-surface-500 mt-1">
                Rendered as a clickable, previewed card attachment in the Instagram DM.
              </p>
            </div>
          </div>
        </div>

        {/* Step 4: Growth Boosters (Follow-to-Unlock & Lead Collection) */}
        <div id="cb-growth" className="glass-card p-6 sm:p-7 space-y-5 scroll-mt-24">
          <div className="flex items-center justify-between pb-3 border-b border-surface-100">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-500 text-white font-extrabold text-xs flex items-center justify-center shadow-xs">
                4
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-surface-900">Growth Boosters</h2>
                  <span className="badge bg-brand-50 text-brand-700 border border-brand-200 text-[10px] font-bold">
                    High Conversion
                  </span>
                </div>
                <p className="text-xs text-surface-500">Lock assets behind follows and capture contact leads inside DM.</p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {/* Feature 1: Follow-to-Unlock Gate */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
              followGateEnabled
                ? 'bg-amber-50/50 border-amber-300/80 shadow-xs'
                : 'bg-surface-50/50 border-surface-200 hover:border-surface-300'
            }`}>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-surface-900">
                      Require Follow to Unlock (Follow-to-Unlock)
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100/80 text-amber-800 border border-amber-300/80">
                      +42% Follower Conversion
                    </span>
                  </div>
                  <p className="text-xs text-surface-600 leading-relaxed">
                    AutoDM automatically checks if the commenter follows your profile via Meta Graph API. If not, prompts them to follow and tap <strong className="text-surface-800">[ I Followed! 🔓 ]</strong> to unlock.
                  </p>
                </div>

                {/* iOS-style toggle */}
                <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                  <input
                    type="checkbox"
                    checked={followGateEnabled}
                    onChange={(e) => setFollowGateEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-surface-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600 shadow-xs" />
                </label>
              </div>

              {followGateEnabled && (
                <div className="mt-4 pt-4 border-t border-amber-200/80 space-y-2 animate-fade-in">
                  <label className="block text-xs font-bold text-surface-800">
                    Follow Prompt Message:
                  </label>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={followGateMessage}
                    onChange={(e) => setFollowGateMessage(e.target.value)}
                    placeholder={DEFAULT_CAMPAIGN_MESSAGES.followGatePrompt}
                    className="w-full p-3 rounded-xl bg-white border border-amber-200 text-surface-900 text-xs leading-relaxed focus:outline-none focus:ring-4 focus:ring-amber-500/10 focus:border-amber-500 transition-all shadow-xs"
                  />
                  <p className="text-[11px] text-surface-500">
                    Includes a one-tap interactive button <span className="font-semibold text-amber-700">[ {DEFAULT_CAMPAIGN_MESSAGES.followGateButton} ]</span> in the follower&apos;s DM.
                  </p>
                </div>
              )}
            </div>

            {/* Feature 2: Public Reply Acknowledgement */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
              publicReplyEnabled
                ? 'bg-sky-50/50 border-sky-300/80 shadow-xs'
                : 'bg-surface-50/50 border-surface-200 hover:border-surface-300'
            }`}>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-surface-900">
                      Public Reply Acknowledgement
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100/80 text-sky-800 border border-sky-300/80">
                      Recommended
                    </span>
                  </div>
                  <p className="text-xs text-surface-600 leading-relaxed">
                    Post a public reply under the commenter&apos;s comment after the DM is sent (e.g. <strong className="text-surface-800">@fan Sent! Please check your DM 📩</strong>). Rotates automatically so it never looks automated, and helps followers find DMs in Requests.
                  </p>
                </div>

                {/* iOS-style toggle */}
                <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                  <input
                    type="checkbox"
                    checked={publicReplyEnabled}
                    onChange={(e) => setPublicReplyEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-surface-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-600 shadow-xs" />
                </label>
              </div>
            </div>

            {/* Feature 3: Conversational Lead Capture */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
              leadCaptureEnabled
                ? 'bg-rose-50/50 border-rose-300/80 shadow-xs'
                : 'bg-surface-50/50 border-surface-200 hover:border-surface-300'
            }`}>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-surface-900">
                      Collect Leads in DM (Lead Collection)
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100/80 text-rose-800 border border-rose-300/80">
                      Zero Friction
                    </span>
                  </div>
                  <p className="text-xs text-surface-600 leading-relaxed">
                    Collect their Email or Phone number inside Instagram DM before delivering the link. All leads stream directly to your Leads Hub.
                  </p>
                </div>

                {/* iOS-style toggle */}
                <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                  <input
                    type="checkbox"
                    checked={leadCaptureEnabled}
                    onChange={(e) => setLeadCaptureEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-surface-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600 shadow-xs" />
                </label>
              </div>

              {leadCaptureEnabled && (
                <div className="mt-4 pt-4 border-t border-rose-200/80 space-y-4 animate-fade-in">
                  {/* Contact Channels 3-Option Selector */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-surface-800">
                      Contact Info to Collect: <span className="text-rose-500">*</span>
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        { id: 'email', label: 'Email Only' },
                        { id: 'phone', label: 'Phone Number' },
                        { id: 'both', label: 'Phone Number + Email' },
                      ].map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setLeadCaptureField(mode.id as 'email' | 'phone' | 'both')}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
                            leadCaptureField === mode.id
                              ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                              : 'bg-white text-surface-700 border-surface-200 hover:border-surface-300 hover:bg-surface-50/80'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>

                    {leadCaptureField === 'both' && (
                      <p className="text-[11px] text-rose-700 bg-rose-50/80 border border-rose-200/90 rounded-xl px-3 py-1.5 font-medium animate-fade-in">
                        ✨ <strong>Two-Step Lead Capture:</strong> AutoDM will first ask for their email, then automatically follow up for their phone number.
                      </p>
                    )}
                  </div>

                  {/* Ask for Name Option */}
                  <div className={`p-3.5 rounded-xl border transition-all ${
                    leadAskName
                      ? 'bg-rose-50/50 border-rose-300 shadow-xs'
                      : 'bg-white border-surface-200/90'
                  }`}>
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-surface-800 select-none">
                      <input
                        type="checkbox"
                        checked={leadAskName}
                        onChange={(e) => setLeadAskName(e.target.checked)}
                        className="w-4 h-4 rounded border-surface-300 text-rose-600 focus:ring-rose-500"
                      />
                      <span>Ask for their first name before contact info</span>
                    </label>

                    {leadAskName && (
                      <div className="mt-3 pt-3 border-t border-rose-200/70 space-y-2 animate-fade-in">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-bold text-surface-800">
                            Name Question Prompt: <span className="text-rose-500">*</span>
                          </label>
                          <span className="text-[10px] text-surface-400 font-mono">
                            {namePromptMessage.length} / 250
                          </span>
                        </div>
                        <input
                          type="text"
                          maxLength={250}
                          value={namePromptMessage}
                          onChange={(e) => setNamePromptMessage(e.target.value)}
                          placeholder={DEFAULT_LEAD_PROMPTS.name}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-rose-200 text-surface-900 text-xs focus:outline-none focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 transition-all shadow-xs"
                        />
                        <p className="text-[11px] text-surface-500">
                          AutoDM asks this first in DM, saves their name, and personalizes subsequent messages.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Contextual Prompt Customization Boxes */}
                  <div className="space-y-3 pt-1">
                    {/* 1. Email Question Prompt (if email or both) */}
                    {(leadCaptureField === 'email' || leadCaptureField === 'both') && (
                      <div className="p-3.5 rounded-xl bg-white border border-surface-200/90 space-y-2 animate-fade-in shadow-xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                              <MailIcon className="w-3.5 h-3.5" />
                            </div>
                            <label className="block text-xs font-bold text-surface-800">
                              {leadCaptureField === 'both' ? 'Step 1: Email Question Prompt' : 'Email Question Prompt'}: <span className="text-rose-500">*</span>
                            </label>
                          </div>
                          <span className="text-[10px] text-surface-400 font-mono">
                            {emailPromptMessage.length} / 250
                          </span>
                        </div>
                        <input
                          type="text"
                          maxLength={250}
                          value={emailPromptMessage}
                          onChange={(e) => setEmailPromptMessage(e.target.value)}
                          placeholder={DEFAULT_LEAD_PROMPTS.email}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface-50 border border-surface-200 text-surface-900 text-xs focus:bg-white focus:outline-none focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 transition-all shadow-xs"
                        />
                        <p className="text-[11px] text-surface-500">
                          AutoDM sends this question in DM to collect the follower&apos;s email address.
                        </p>
                      </div>
                    )}

                    {/* 2. Phone Question Prompt (if phone or both) */}
                    {(leadCaptureField === 'phone' || leadCaptureField === 'both') && (
                      <div className="p-3.5 rounded-xl bg-white border border-surface-200/90 space-y-2 animate-fade-in shadow-xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-lg bg-surface-100 text-surface-700 flex items-center justify-center">
                              <PhoneIcon className="w-3.5 h-3.5" />
                            </div>
                            <label className="block text-xs font-bold text-surface-800">
                              {leadCaptureField === 'both' ? 'Step 2: Phone Question Prompt' : 'Phone Question Prompt'}: <span className="text-rose-500">*</span>
                            </label>
                          </div>
                          <span className="text-[10px] text-surface-400 font-mono">
                            {phonePromptMessage.length} / 250
                          </span>
                        </div>
                        <input
                          type="text"
                          maxLength={250}
                          value={phonePromptMessage}
                          onChange={(e) => setPhonePromptMessage(e.target.value)}
                          placeholder={leadCaptureField === 'both' ? DEFAULT_CAMPAIGN_MESSAGES.secondStepPhone : DEFAULT_LEAD_PROMPTS.phone}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface-50 border border-surface-200 text-surface-900 text-xs focus:bg-white focus:outline-none focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 transition-all shadow-xs"
                        />
                        <p className="text-[11px] text-surface-500">
                          {leadCaptureField === 'both'
                            ? 'After the follower sends their email, AutoDM sends this follow-up question to collect their phone number.'
                            : 'AutoDM sends this question in DM to collect the follower&apos;s phone number.'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>


        {/* Action Controls */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
          <Link
            href="/dashboard"
            className="w-full sm:w-auto text-center btn-secondary py-2.5 px-5 text-xs font-bold"
          >
            Cancel
          </Link>
          {selectedPostExistingCampaign ? (
            <div className="w-full sm:w-auto flex flex-col items-center sm:items-end gap-1">
              <button
                type="button"
                disabled
                className="w-full sm:w-auto btn-secondary py-3 px-6 text-xs sm:text-sm font-bold opacity-75 cursor-not-allowed border-amber-300 text-amber-900 bg-amber-50"
              >
                <span>Post Already Has an Automation</span>
              </button>
              <span className="text-[10px] text-amber-700">Delete the existing automation first to replace it</span>
            </div>
          ) : (
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto btn-brand py-3 px-6 text-xs sm:text-sm font-bold shadow-brand-md"
            >
              {isSubmitting ? (
                <>
                  <RefreshCwIcon className="w-4 h-4 animate-spin" />
                  <span>Launching Automation...</span>
                </>
              ) : (
                <>
                  <SendIcon className="w-4 h-4" />
                  <span>Launch Automation</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Right Column: Hyper-Realistic Live Instagram DM Preview */}
      <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4 self-start w-full min-w-0">
        <div className="glass-card p-6 shadow-brand-sm text-left space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-surface-100">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-700 flex items-center gap-1.5">
              <SparklesIcon className="w-3.5 h-3.5 text-brand-600" />
              Live Instagram DM Preview
            </span>
            <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold">
              Real-Time
            </span>
          </div>

          {/* Authentic Instagram Mobile DM Simulator */}
          <InstagramDmMockup
            creatorHandle={selectedAccount?.username ? `@${selectedAccount.username}` : undefined}
            triggerType={contentType === 'story' ? (storyMode === 'all_stories' ? 'all_stories' : 'story') : 'post'}
            triggerKeyword={keyword}
            matchAllComments={matchAllComments}
            replyMessage={replyMessage}
            replyLink={replyLink}
            postThumbnail={
              contentType === 'story'
                ? (storyMode === 'specific_story'
                    ? (selectedStory?.thumbnail_url || selectedStory?.media_url)
                    : null)
                : (selectedMedia?.thumbnail_url || selectedMedia?.media_url)
            }
            postCaption={
              contentType === 'story'
                ? (storyMode === 'all_stories' ? 'Active Story' : (selectedStory?.caption || 'Story Reply'))
                : selectedMedia?.caption
            }
            followGateEnabled={followGateEnabled}
            followGateMessage={followGateMessage}
            leadCaptureEnabled={leadCaptureEnabled}
            leadCaptureField={leadCaptureField}
            leadAskName={leadAskName}
            namePromptMessage={namePromptMessage}
            leadPromptMessage={emailPromptMessage}
            phonePromptMessage={phonePromptMessage}
          />
        </div>
      </div>
    </form>
  );
}
