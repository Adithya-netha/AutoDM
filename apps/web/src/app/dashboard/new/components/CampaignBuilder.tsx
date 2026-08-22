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
import { getRecentMedia, getRecentMediaPage, resolveInstagramPost, createCampaign } from '../../../actions/campaigns';
import type { MediaItem } from '@AutoDM/shared';
import InstagramDmMockup from '../../../../components/InstagramDmMockup';

interface CampaignBuilderProps {
  initialMedia?: MediaItem[];
  igAccountId: string;
}

interface TemplatePreset {
  id: string;
  name: string;
  keyword: string;
  replyMessage: string;
  sampleLink: string;
}

const TEMPLATES: TemplatePreset[] = [
  {
    id: 'lead-magnet',
    name: 'Free Guide / Lead Magnet',
    keyword: 'GUIDE',
    replyMessage: 'Hey! Here is the free guide you requested from my reel 👇\n\nTap the link below to download your copy!',
    sampleLink: 'https://example.com/free-guide',
  },
  {
    id: 'discount-code',
    name: 'Promo / Discount Code',
    keyword: 'DISCOUNT',
    replyMessage: 'Hey! Thanks for watching my video 🙌\n\nHere is your private 20% discount code: VIP20. Tap below to shop with code applied:',
    sampleLink: 'https://example.com/shop',
  },
  {
    id: 'webinar-live',
    name: 'Webinar / Event Access',
    keyword: 'WEBINAR',
    replyMessage: 'Hey! You’re all set for the upcoming live masterclass 🚀\n\nClick below to reserve your private seat:',
    sampleLink: 'https://example.com/masterclass',
  },
  {
    id: 'product-link',
    name: 'Product / Affiliate Link',
    keyword: 'LINK',
    replyMessage: 'Hey! Here is the exact link to the product shown in my post 👇',
    sampleLink: 'https://example.com/item',
  },
];

function isSafeWebUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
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
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'ALL' | 'VIDEO' | 'IMAGE'>('ALL');

  // Mode: 'grid' vs 'paste_url'
  const [pickerMode, setPickerMode] = useState<'grid' | 'paste_url'>('grid');
  const [pastedUrl, setPastedUrl] = useState('');
  const [isResolvingUrl, setIsResolvingUrl] = useState(false);
  const [urlResolveError, setUrlResolveError] = useState<string | null>(null);

  // Form Fields
  const [keyword, setKeyword] = useState('LINK');
  const [replyMessage, setReplyMessage] = useState('Hey! Here is the direct link you asked for in the comments 👇');
  const [replyLink, setReplyLink] = useState('https://yourwebsite.com/access');

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasLoadedRemotely, setHasLoadedRemotely] = useState(false);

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
      } else if (res.media) {
        setMediaList(res.media);
        setNextCursor(res.nextCursor ?? null);
        setHasLoadedRemotely(true);
        if (!selectedMedia && res.media.length > 0) {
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
    } catch (err: any) {
      setUrlResolveError(err.message || 'Failed to resolve Instagram post.');
    } finally {
      setIsResolvingUrl(false);
    }
  };

  const handleApplyTemplate = (tmpl: TemplatePreset) => {
    setKeyword(tmpl.keyword);
    setReplyMessage(tmpl.replyMessage);
    setReplyLink(tmpl.sampleLink);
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
      {/* Left Column: Form & Config */}
      <div className="lg:col-span-7 space-y-6">
        {formError && (
          <div className="p-4 rounded-2xl bg-rose-950/80 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-start gap-3 animate-in fade-in">
            <AlertTriangleIcon className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
            <div className="flex-1">{formError}</div>
          </div>
        )}

        {/* Templates removed as per user request */}

        {/* Step 1: Select Post or Reel */}
        <div className="p-6 sm:p-7 rounded-3xl glass-panel border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 text-white font-bold text-xs flex items-center justify-center shadow-md">
                1
              </span>
              <h2 className="text-base font-bold text-white">Select Post or Reel</h2>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="flex flex-wrap items-center p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold overflow-x-auto">
              <button
                type="button"
                onClick={() => setPickerMode('grid')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  pickerMode === 'grid'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Feed Grid
              </button>
              <button
                type="button"
                onClick={() => setPickerMode('paste_url')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg transition-all ${
                  pickerMode === 'paste_url'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LinkIcon className="w-3 h-3" />
                <span>Paste Link</span>
              </button>
            </div>
          </div>

          {pickerMode === 'paste_url' ? (
            /* Mode: Paste Post Link */
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-850 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Paste Instagram Post or Reel URL:
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={pastedUrl}
                    onChange={(e) => setPastedUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/C8qL..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl glass-input text-white text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleResolveUrl}
                    disabled={isResolvingUrl || !pastedUrl.trim()}
                    className="px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-fuchsia-600 to-rose-500 hover:from-fuchsia-500 shadow-md disabled:opacity-50 transition-all shrink-0"
                  >
                    {isResolvingUrl ? <RefreshCwIcon className="w-4 h-4 animate-spin" /> : 'Find Post'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Copy link from your Instagram app on any of your posts or reels.
                </p>
              </div>

              {urlResolveError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{urlResolveError}</span>
                </div>
              )}

              {selectedMedia && (
                <div className="p-3.5 rounded-2xl bg-slate-900 border border-emerald-500/40 flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-800 shrink-0 border border-slate-700">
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
                        className="text-[11px] text-rose-400 hover:underline inline-flex items-center gap-1 mt-0.5"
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
              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                {/* Media Type Tabs */}
                <div className="flex flex-wrap items-center p-1 rounded-xl bg-slate-950 border border-slate-850 text-xs font-bold overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setMediaTypeFilter('ALL')}
                    className={`px-2.5 py-1 rounded-lg transition-all ${
                      mediaTypeFilter === 'ALL'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaTypeFilter('VIDEO')}
                    className={`px-2.5 py-1 rounded-lg transition-all ${
                      mediaTypeFilter === 'VIDEO'
                        ? 'bg-slate-800 text-rose-300'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Reels
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaTypeFilter('IMAGE')}
                    className={`px-2.5 py-1 rounded-lg transition-all ${
                      mediaTypeFilter === 'IMAGE'
                        ? 'bg-slate-800 text-slate-200'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Posts
                  </button>
                </div>

                {/* Search */}
                <div className="relative flex-1 min-w-[140px]">
                  <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search caption..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl glass-input text-white text-xs focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={loadInitialMedia}
                  disabled={isLoadingMedia}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-white transition-colors shrink-0 border border-slate-800"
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
                      className="aspect-square rounded-2xl bg-slate-900/60 animate-pulse border border-slate-850"
                    />
                  ))}
                </div>
              ) : mediaError ? (
                <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/20 text-rose-300 text-xs">
                  <p>{mediaError}</p>
                  <button
                    type="button"
                    onClick={() => setPickerMode('paste_url')}
                    className="mt-2 text-rose-400 underline font-bold"
                  >
                    Paste Post Link instead
                  </button>
                </div>
              ) : filteredMedia.length === 0 ? (
                <div className="p-6 text-center rounded-2xl bg-slate-950/50 border border-slate-850 text-xs text-slate-400 space-y-2">
                  <p>
                    {searchQuery
                      ? `No posts found matching "${searchQuery}".`
                      : 'No recent Instagram posts found.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPickerMode('paste_url')}
                    className="text-rose-400 underline font-bold"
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
                        <div
                          key={item.id}
                          onClick={() => setSelectedMedia(item)}
                          className={`group relative aspect-square rounded-2xl overflow-hidden cursor-pointer border-2 transition-all ${
                            isSelected
                              ? 'border-rose-500 ring-2 ring-rose-500/30 scale-[0.98]'
                              : 'border-slate-800 hover:border-slate-700'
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
                            <div className="w-full h-full bg-slate-900 flex items-center justify-center text-slate-500">
                              <InstagramIcon className="w-6 h-6" />
                            </div>
                          )}

                          <div className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/70 backdrop-blur-sm text-white text-[10px]">
                            {item.media_type === 'VIDEO' ? (
                              <VideoIcon className="w-3 h-3 text-rose-400" />
                            ) : (
                              <ImageIcon className="w-3 h-3 text-slate-300" />
                            )}
                          </div>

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

                  {(nextCursor || !hasLoadedRemotely) && (
                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={isLoadingMore}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-white text-xs font-bold transition-colors disabled:opacity-50 border border-slate-800"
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
                    <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-850 flex items-center justify-between text-xs text-slate-300">
                      <span className="truncate max-w-[280px]">
                        Selected: <strong className="text-white">{selectedMedia.caption || `Post ID ${selectedMedia.id}`}</strong>
                      </span>
                      {selectedMedia.permalink && (
                        <a
                          href={selectedMedia.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-rose-400 hover:underline inline-flex items-center gap-1 shrink-0"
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
        <div className="p-6 sm:p-7 rounded-3xl glass-panel border border-slate-800 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 text-white font-bold text-xs flex items-center justify-center shadow-md">
              2
            </span>
            <h2 className="text-base font-bold text-white">Trigger Keyword</h2>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              When a follower comments this word: <span className="text-rose-400">*</span>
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
                placeholder="e.g. LINK, GUIDE, PROMO, WORKOUT"
                className="w-full pl-8 pr-4 py-2.5 rounded-xl glass-input text-white text-xs font-mono font-bold uppercase tracking-wider focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              AutoDM detects this keyword inside any follower comment (e.g. &quot;Send me the link please&quot; triggers <strong className="text-white">LINK</strong>).
            </p>
          </div>
        </div>

        {/* Step 3: Reply Message & Link */}
        <div className="p-6 sm:p-7 rounded-3xl glass-panel border border-slate-800 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-xl bg-gradient-to-tr from-fuchsia-600 via-rose-500 to-amber-500 text-white font-bold text-xs flex items-center justify-center shadow-md">
              3
            </span>
            <h2 className="text-base font-bold text-white">Automated DM Reply</h2>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-300">
                  Private Reply Message: <span className="text-rose-400">*</span>
                </label>
                <span className="text-[10px] text-slate-400 font-mono">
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
                className="w-full p-3 rounded-xl glass-input text-white text-xs leading-relaxed focus:outline-none resize-y"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Destination Link (Optional)
              </label>
              <input
                type="url"
                value={replyLink}
                onChange={(e) => setReplyLink(e.target.value)}
                placeholder="https://yourwebsite.com/offer"
                className="w-full px-3.5 py-2.5 rounded-xl glass-input text-white text-xs focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Appended directly below your message in the Instagram DM.
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 sm:pt-2">
          <Link
            href="/dashboard"
            className="w-full sm:w-auto text-center px-5 py-3 sm:py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-slate-900 border border-slate-800 transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 shadow-xl shadow-rose-500/25 hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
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
      <div className="lg:col-span-5 sticky top-24 space-y-3">
        <div className="p-6 rounded-3xl glass-panel-glow border border-slate-800 shadow-2xl text-left space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
              <SparklesIcon className="w-3.5 h-3.5" />
              Live Instagram DM Preview
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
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
