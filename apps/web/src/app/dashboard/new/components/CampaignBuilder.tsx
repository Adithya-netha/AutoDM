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
} from '@/components/icons';
import { getRecentMedia, getRecentMediaPage, resolveInstagramPost, createCampaign } from '@/actions/campaigns';
import type { MediaItem } from '@AutoDM/shared';
import InstagramDmMockup from '@/components/InstagramDmMockup';

interface CampaignBuilderProps {
  initialMedia?: MediaItem[];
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

export default function CampaignBuilder({ initialMedia = [] }: CampaignBuilderProps) {
  const router = useRouter();

  // Media state
  const [mediaList, setMediaList] = useState<MediaItem[]>(initialMedia);
  const [isLoadingMedia, setIsLoadingMedia] = useState(initialMedia.length === 0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(initialMedia[0] || null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'ALL' | 'VIDEO' | 'IMAGE'>('ALL');

  // Mode: 'grid' vs 'paste_url'
  const [pickerMode, setPickerMode] = useState<'grid' | 'paste_url'>('grid');
  const [pastedUrl, setPastedUrl] = useState('');
  const [isResolvingUrl, setIsResolvingUrl] = useState(false);
  const [urlResolveError, setUrlResolveError] = useState<string | null>(null);

  // Form Fields
  const [keyword, setKeyword] = useState('LINK');
  const [replyMessage, setReplyMessage] = useState('Hey! Here is the direct link you asked for in the comments 👇');
  const [replyLink, setReplyLink] = useState('');

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasLoadedRemotely, setHasLoadedRemotely] = useState(false);

  const loadInitialMedia = useCallback(async () => {
    setIsLoadingMedia(true);
    setMediaError(null);
    try {
      const res = await getRecentMedia(24);
      if (res.error) {
        setMediaError(res.error);
      } else if (res.media) {
        setMediaList(res.media);
        setNextCursor(res.nextCursor ?? null);
        setHasLoadedRemotely(true);
        if (res.media.length > 0) {
          setSelectedMedia((prev) => prev ?? res.media![0]);
        }
      }
    } catch (err: unknown) {
      setMediaError(err instanceof Error ? err.message : 'Failed to load posts from Instagram.');
    } finally {
      setIsLoadingMedia(false);
    }
  }, []);

  useEffect(() => {
    if (initialMedia.length === 0) {
      loadInitialMedia();
    }
  }, [initialMedia.length, loadInitialMedia]);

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
        const res = await getRecentMedia(24);
        if (res.media) {
          mergeInto(res.media);
          setNextCursor(res.nextCursor ?? null);
        }
        setHasLoadedRemotely(true);
      } else {
        const res = await getRecentMediaPage(24, nextCursor || undefined);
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
        setUrlResolveError(res.error);
      } else if (res.media) {
        setSelectedMedia(res.media);
        setMediaList((prev) => {
          if (prev.some((m) => m.id === res.media!.id)) return prev;
          return [res.media!, ...prev];
        });
      }
    } catch (err: unknown) {
      setUrlResolveError(err instanceof Error ? err.message : 'Failed to resolve Instagram post.');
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

    if (!selectedMedia) {
      setFormError('Please select an Instagram post or reel for this campaign.');
      return;
    }

    if (!keyword.trim()) {
      setFormError('Please enter a trigger keyword (e.g. LINK, GUIDE, DISCOUNT).');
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

    try {
      const result = await createCampaign({
        trigger_post_id: selectedMedia.id,
        trigger_post_permalink: selectedMedia.permalink || undefined,
        trigger_post_thumbnail_url: selectedMedia.thumbnail_url || selectedMedia.media_url || undefined,
        trigger_keyword: keyword.trim().toUpperCase(),
        reply_message: replyMessage.trim(),
        reply_link: replyLink.trim() || undefined,
      });

      if (result.error) {
        setFormError(result.error);
        setIsSubmitting(false);
      } else {
        router.push('/dashboard?success=campaign_created');
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'An unexpected error occurred while saving.');
      setIsSubmitting(false);
    }
  };

  const SUGGESTED_KEYWORDS = ['LINK', 'GUIDE', 'DISCOUNT', 'VIP', 'PROMO', 'FREE'];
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

        {/* Progress stepper — live summary of the three steps */}
        <div className="glass-card px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
          {[
            { n: 1, href: '#cb-post', label: 'Post', done: !!selectedMedia, hint: selectedMedia ? (selectedMedia.caption ? selectedMedia.caption.slice(0, 24) + (selectedMedia.caption.length > 24 ? '…' : '') : 'Post selected') : 'Pick below' },
            { n: 2, href: '#cb-keyword', label: 'Keyword', done: keyword.trim().length > 0, hint: keyword.trim() ? `#${keyword.trim().toUpperCase()}` : 'Set below' },
            { n: 3, href: '#cb-message', label: 'Message', done: replyMessage.trim().length > 0, hint: `${replyMessage.length}/1000 chars` },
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
              {i < 2 && <span className="hidden sm:block flex-1 h-px bg-surface-200 mx-1" aria-hidden="true" />}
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
                <h2 className="text-base font-bold text-surface-900">Select Post or Reel</h2>
                <p className="text-xs text-surface-500">Pick the content that will trigger automated DMs.</p>
              </div>
            </div>

            {/* Mode Switcher Tabs */}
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
          </div>

          {pickerMode === 'paste_url' ? (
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
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-surface-100 shrink-0 border border-surface-200">
                    {selectedMediaThumb ? (
                      <Image
                        src={selectedMediaThumb}
                        alt="Selected post"
                        width={56}
                        height={56}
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
                  onClick={loadInitialMedia}
                  disabled={isLoadingMedia}
                  className="p-2 rounded-xl bg-white hover:bg-surface-50 text-surface-600 hover:text-surface-900 transition-colors shrink-0 border border-surface-200 cursor-pointer shadow-xs"
                  title="Refresh Posts"
                >
                  <RefreshCwIcon className={`w-3.5 h-3.5 ${isLoadingMedia ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {isLoadingMedia ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 py-4">
                  {[...Array(8)].map((_, i) => (
                    <div
                      key={i}
                      className="aspect-square rounded-2xl bg-surface-100 animate-pulse border border-surface-200"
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
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-72 overflow-y-auto pr-1">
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
                          className={`group relative aspect-square rounded-2xl overflow-hidden cursor-pointer border-2 transition-all text-left p-0 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 ${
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

        {/* Step 2: Trigger Keyword */}
        <div id="cb-keyword" className="glass-card p-6 sm:p-7 space-y-4 scroll-mt-24">
          <div className="flex items-center gap-3 pb-3 border-b border-surface-100">
            <span className="w-8 h-8 rounded-xl bg-brand-gradient text-white font-extrabold text-xs flex items-center justify-center shadow-xs">
              2
            </span>
            <div>
              <h2 className="text-base font-bold text-surface-900">Trigger Keyword</h2>
              <p className="text-xs text-surface-500">The specific word that initiates the automated DM.</p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold text-surface-800">
              When a follower comments this keyword: <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-400 font-mono font-bold">
                #
              </span>
              <input
                type="text"
                required
                maxLength={64}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                placeholder="e.g. LINK, GUIDE, PROMO"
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
              Drop Autopilot detects this keyword inside any follower comment (e.g. &quot;Send me the link please&quot; triggers <strong className="text-surface-800">{keyword || 'LINK'}</strong>).
            </p>
          </div>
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
                placeholder="Hey! Thanks for your comment. Here is the link you requested 👇"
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

        {/* Action Controls */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
          <Link
            href="/dashboard"
            className="w-full sm:w-auto text-center btn-secondary py-2.5 px-5 text-xs font-bold"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto btn-brand py-3 px-6 text-xs sm:text-sm font-bold shadow-brand-md"
          >
            {isSubmitting ? (
              <>
                <RefreshCwIcon className="w-4 h-4 animate-spin" />
                <span>Launching Campaign...</span>
              </>
            ) : (
              <>
                <SendIcon className="w-4 h-4" />
                <span>Launch Automation</span>
              </>
            )}
          </button>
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
            triggerKeyword={keyword}
            replyMessage={replyMessage}
            replyLink={replyLink}
            postThumbnail={selectedMedia?.thumbnail_url || selectedMedia?.media_url}
          />
        </div>
      </div>
    </form>
  );
}
