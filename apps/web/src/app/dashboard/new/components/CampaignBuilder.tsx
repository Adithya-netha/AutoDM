'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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
} from '../../../../components/icons';
import { getRecentMedia, resolveInstagramPost, createCampaign } from '../../../actions/campaigns';
import type { MediaItem } from '@AutoDM/shared';

interface CampaignBuilderProps {
  initialMedia?: MediaItem[];
  igAccountId: string;
}

export default function CampaignBuilder({ initialMedia = [], igAccountId }: CampaignBuilderProps) {
  const router = useRouter();

  // Media state
  const [mediaList, setMediaList] = useState<MediaItem[]>(initialMedia);
  const [isLoadingMedia, setIsLoadingMedia] = useState(initialMedia.length === 0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(initialMedia[0] || null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');

  // Mode: 'grid' vs 'paste_url'
  const [pickerMode, setPickerMode] = useState<'grid' | 'paste_url'>('grid');
  const [pastedUrl, setPastedUrl] = useState('');
  const [isResolvingUrl, setIsResolvingUrl] = useState(false);
  const [urlResolveError, setUrlResolveError] = useState<string | null>(null);

  // Form Fields
  const [keyword, setKeyword] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [replyLink, setReplyLink] = useState('');

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Load media on mount if not provided
  useEffect(() => {
    if (initialMedia.length === 0) {
      loadInitialMedia();
    }
  }, [initialMedia.length]);

  const loadInitialMedia = async () => {
    setIsLoadingMedia(true);
    setMediaError(null);
    try {
      const res = await getRecentMedia(24);
      if (res.error) {
        setMediaError(res.error);
      } else if (res.media && res.media.length > 0) {
        setMediaList(res.media);
        if (!selectedMedia) {
          setSelectedMedia(res.media[0]);
        }
      }
    } catch (err: any) {
      setMediaError(err.message || 'Failed to load posts from Instagram.');
    } finally {
      setIsLoadingMedia(false);
    }
  };

  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    try {
      const nextLimit = Math.min(mediaList.length + 24, 100);
      const res = await getRecentMedia(nextLimit);
      if (res.media && res.media.length > 0) {
        // Merge & deduplicate by ID
        const existingIds = new Set(mediaList.map((m) => m.id));
        const newItems = res.media.filter((m) => !existingIds.has(m.id));
        setMediaList((prev) => [...prev, ...newItems]);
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
        // Also ensure it's in the mediaList
        setMediaList((prev) => {
          if (prev.some((m) => m.id === res.media!.id)) return prev;
          return [res.media!, ...prev];
        });
      }
    } catch (err: any) {
      setUrlResolveError(err.message || 'Failed to resolve Instagram post.');
    } finally {
      setIsResolvingUrl(false);
    }
  };

  // Filtered media by search query
  const filteredMedia = useMemo(() => {
    if (!searchQuery.trim()) return mediaList;
    const q = searchQuery.toLowerCase();
    return mediaList.filter(
      (item) =>
        (item.caption && item.caption.toLowerCase().includes(q)) ||
        (item.permalink && item.permalink.toLowerCase().includes(q))
    );
  }, [mediaList, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedMedia) {
      setFormError('Please select an Instagram post or reel for this campaign.');
      return;
    }

    if (!keyword.trim()) {
      setFormError('Please enter a trigger keyword (e.g. LINK, GUIDE, CODE).');
      return;
    }

    if (!replyMessage.trim()) {
      setFormError('Please enter the reply message that will be sent via DM.');
      return;
    }

    if (replyLink.trim()) {
      try {
        new URL(replyLink.trim());
      } catch {
        setFormError('Please enter a valid URL for the reply link (e.g., https://yourlink.com).');
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const result = await createCampaign({
        ig_account_id: igAccountId,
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
    } catch (err: any) {
      setFormError(err.message || 'An unexpected error occurred while saving.');
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Column: 3-Step Campaign Form */}
      <div className="lg:col-span-7 space-y-6">
        {formError && (
          <div className="p-4 rounded-xl bg-rose-950/80 border border-rose-500/30 text-rose-300 text-sm flex items-start gap-3 animate-in fade-in">
            <AlertTriangleIcon className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
            <div className="flex-1 font-medium">{formError}</div>
          </div>
        )}

        {/* Step 1: Select Post or Reel */}
        <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 backdrop-blur-xl shadow-lg space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-fuchsia-500/20 text-fuchsia-400 font-bold text-sm flex items-center justify-center border border-fuchsia-500/30">
                1
              </span>
              <h2 className="text-base font-bold text-white">Select Post or Reel</h2>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPickerMode('grid')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  pickerMode === 'grid'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Visual Feed Grid
              </button>
              <button
                type="button"
                onClick={() => setPickerMode('paste_url')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
                  pickerMode === 'paste_url'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                Paste Post Link
              </button>
            </div>
          </div>

          {pickerMode === 'paste_url' ? (
            /* Mode 2: Paste Post URL Resolver */
            <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Paste Instagram Post or Reel Link:
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={pastedUrl}
                    onChange={(e) => setPastedUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/C8qL..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  />
                  <button
                    type="button"
                    onClick={handleResolveUrl}
                    disabled={isResolvingUrl || !pastedUrl.trim()}
                    className="px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-fuchsia-600 to-rose-500 hover:from-fuchsia-500 hover:to-rose-400 shadow-md shadow-rose-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all shrink-0"
                  >
                    {isResolvingUrl ? (
                      <RefreshCwIcon className="w-4 h-4 animate-spin" />
                    ) : (
                      'Find Post'
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                  Open Instagram, tap <strong>Share → Copy link</strong> on any of your posts or reels, and paste it here.
                </p>
              </div>

              {urlResolveError && (
                <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{urlResolveError}</span>
                </div>
              )}

              {selectedMedia && (
                <div className="p-3.5 rounded-xl bg-slate-900 border border-emerald-500/40 flex items-center gap-3">
                  <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-800 shrink-0 border border-slate-700">
                    {selectedMedia.thumbnail_url || selectedMedia.media_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selectedMedia.thumbnail_url || selectedMedia.media_url}
                        alt="Selected post"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-500">
                        <InstagramIcon className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 mb-0.5">
                      <CheckCircle2Icon className="w-3.5 h-3.5" />
                      Selected Post
                    </div>
                    <div className="text-xs text-white font-medium truncate">
                      {selectedMedia.caption || `Post ID: ${selectedMedia.id}`}
                    </div>
                    {selectedMedia.permalink && (
                      <a
                        href={selectedMedia.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-indigo-400 hover:underline inline-flex items-center gap-1 mt-0.5"
                      >
                        View on Instagram <ExternalLinkIcon className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Mode 1: Visual Feed Grid with Search & Load More */
            <div className="space-y-3">
              {/* Search bar & Refresh */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search posts by caption..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={loadInitialMedia}
                  disabled={isLoadingMedia}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white transition-colors shrink-0"
                  title="Refresh Posts"
                >
                  <RefreshCwIcon className={`w-4 h-4 ${isLoadingMedia ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {isLoadingMedia ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 py-4">
                  {[...Array(8)].map((_, i) => (
                    <div
                      key={i}
                      className="aspect-square rounded-xl bg-slate-800/60 animate-pulse border border-slate-750"
                    />
                  ))}
                </div>
              ) : mediaError ? (
                <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/20 text-rose-300 text-xs">
                  <p>{mediaError}</p>
                  <button
                    type="button"
                    onClick={() => setPickerMode('paste_url')}
                    className="mt-2 text-indigo-400 underline font-semibold"
                  >
                    Paste Post URL instead
                  </button>
                </div>
              ) : filteredMedia.length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-slate-950/50 border border-slate-800 text-xs text-slate-400">
                  <p>
                    {searchQuery
                      ? `No posts found matching "${searchQuery}".`
                      : 'No recent Instagram posts or reels found for your account.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPickerMode('paste_url')}
                    className="mt-2 text-indigo-400 underline font-semibold"
                  >
                    Paste a Post Link directly
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-72 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-700">
                    {filteredMedia.map((item) => {
                      const isSelected = selectedMedia?.id === item.id;
                      const thumb = item.thumbnail_url || item.media_url;

                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedMedia(item)}
                          className={`group relative aspect-square rounded-xl overflow-hidden cursor-pointer border-2 transition-all ${
                            isSelected
                              ? 'border-rose-500 ring-2 ring-rose-500/30 scale-[0.98]'
                              : 'border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
                              alt={item.caption || 'Instagram Post'}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <div className="w-full h-full bg-slate-800 flex items-center justify-center text-slate-500">
                              <InstagramIcon className="w-6 h-6" />
                            </div>
                          )}

                          {/* Media Type Badge */}
                          <div className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/60 backdrop-blur-sm text-white text-[10px]">
                            {item.media_type === 'VIDEO' ? (
                              <VideoIcon className="w-3 h-3" />
                            ) : (
                              <ImageIcon className="w-3 h-3" />
                            )}
                          </div>

                          {/* Selected Checkmark Overlay */}
                          {isSelected && (
                            <div className="absolute inset-0 bg-rose-950/40 backdrop-blur-[1px] flex items-center justify-center">
                              <div className="w-7 h-7 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-lg">
                                <CheckCircle2Icon className="w-5 h-5" />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Load More Button */}
                  {mediaList.length < 100 && (
                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={isLoadingMore}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white text-xs font-semibold transition-colors disabled:opacity-50"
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

                  {/* Selected Preview Banner */}
                  {selectedMedia && (
                    <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-between text-xs text-slate-300">
                      <span className="truncate max-w-[280px]">
                        Selected: <strong className="text-white">{selectedMedia.caption || `Post ID ${selectedMedia.id}`}</strong>
                      </span>
                      {selectedMedia.permalink && (
                        <a
                          href={selectedMedia.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-400 hover:underline inline-flex items-center gap-1 shrink-0"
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
        <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 backdrop-blur-xl shadow-lg space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-400 font-bold text-sm flex items-center justify-center border border-rose-500/30">
              2
            </span>
            <h2 className="text-base font-bold text-white">Trigger Keyword</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              When someone comments this word: <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-mono font-bold">
                #
              </span>
              <input
                type="text"
                required
                maxLength={64}
                value={keyword}
                onChange={(e) => setKeyword(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                placeholder="e.g. LINK, GUIDE, PRICE, SEND"
                className="w-full pl-8 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm font-mono font-bold tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
              AutoDM matches this keyword inside any follower comment (case-insensitive substring, e.g. "Send the link please" matches <strong className="text-slate-200">LINK</strong>).
            </p>
          </div>
        </div>

        {/* Step 3: Reply Message & Link */}
        <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 backdrop-blur-xl shadow-lg space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 font-bold text-sm flex items-center justify-center border border-amber-500/30">
              3
            </span>
            <h2 className="text-base font-bold text-white">Automated DM Reply</h2>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-300">
                  Private Reply Message: <span className="text-rose-400">*</span>
                </label>
                <span className="text-[11px] text-slate-500 font-mono">
                  {replyMessage.length} / 1000
                </span>
              </div>
              <textarea
                required
                rows={4}
                maxLength={1000}
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder="Hey! Thanks for your comment on my post. Here is the link you requested 👇"
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500 resize-y"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Destination Link (Optional)
              </label>
              <input
                type="url"
                value={replyLink}
                onChange={(e) => setReplyLink(e.target.value)}
                placeholder="https://yourwebsite.com/offer"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                If provided, this link will be appended directly below your reply message in the Instagram DM.
              </p>
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-4 pt-2">
          <Link
            href="/dashboard"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:via-rose-400 hover:to-amber-400 shadow-xl shadow-rose-500/25 hover:scale-[1.02] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <RefreshCwIcon className="w-4 h-4 animate-spin" />
                <span>Launching Campaign...</span>
              </>
            ) : (
              <>
                <SendIcon className="w-4 h-4" />
                <span>Launch Campaign</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Right Column: Live Instagram DM Mockup Preview */}
      <div className="lg:col-span-5 sticky top-24">
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <SparklesIcon className="w-3.5 h-3.5 text-rose-400" />
              Live Instagram DM Preview
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
              Direct Message
            </span>
          </div>

          {/* Smartphone Mockup Frame */}
          <div className="mx-auto max-w-[320px] rounded-[2.5rem] p-3 bg-slate-950 border-4 border-slate-800 shadow-2xl">
            {/* Phone Notch */}
            <div className="w-24 h-4 bg-slate-800 rounded-full mx-auto mb-3" />

            {/* Mock IG Chat Header */}
            <div className="pb-3 border-b border-slate-850 flex items-center gap-2.5 px-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 p-[2px]">
                <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-white text-xs font-bold">
                  IG
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-white truncate">Your Creator Profile</div>
                <div className="text-[10px] text-slate-400">Active now</div>
              </div>
            </div>

            {/* Mock IG Messages Area */}
            <div className="py-4 px-1 space-y-3 min-h-[300px] flex flex-col justify-end text-xs">
              {/* Trigger comment notice */}
              <div className="text-center">
                <span className="inline-block px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-800 text-[10px] text-slate-400">
                  Commented <strong className="text-rose-300">#{keyword || 'KEYWORD'}</strong> on your post
                </span>
              </div>

              {/* Follower comment bubble */}
              <div className="flex items-end justify-start gap-1.5">
                <div className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center text-[9px] text-slate-300 font-bold shrink-0">
                  U
                </div>
                <div className="bg-slate-800 text-slate-200 p-2.5 rounded-2xl rounded-bl-sm max-w-[80%] leading-snug">
                  Can you send me the {keyword || 'link'}?
                </div>
              </div>

              {/* AutoDM Response Bubble */}
              <div className="flex items-end justify-end gap-1.5">
                <div className="bg-gradient-to-tr from-fuchsia-600 via-purple-600 to-indigo-600 text-white p-3 rounded-2xl rounded-br-sm max-w-[85%] shadow-md leading-relaxed space-y-2">
                  <p className="whitespace-pre-wrap break-words">
                    {replyMessage || 'Your automated reply message will appear right here when a follower comments your keyword.'}
                  </p>

                  {replyLink && (
                    <div className="p-2 rounded-xl bg-black/30 border border-white/10 text-[11px] truncate flex items-center gap-1 text-indigo-200">
                      <ExternalLinkIcon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{replyLink}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="text-right pr-1">
                <span className="text-[9px] text-slate-500">Sent automatically via AutoDM</span>
              </div>
            </div>

            {/* Mock Bottom Input Bar */}
            <div className="pt-2 border-t border-slate-850 px-2 flex items-center gap-2">
              <div className="flex-1 py-1.5 px-3 rounded-full bg-slate-900 text-[11px] text-slate-500">
                Message...
              </div>
              <div className="w-6 h-6 rounded-full bg-fuchsia-500/20 text-fuchsia-400 flex items-center justify-center text-xs">
                ❤️
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
