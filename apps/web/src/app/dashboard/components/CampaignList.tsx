'use client';

import { useEffect, useState, useTransition, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  PlayIcon,
  PauseIcon,
  Trash2Icon,
  ExternalLinkIcon,
  SparklesIcon,
  SendIcon,
  PlusIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
  XIcon,
  SearchIcon,
  InstagramIcon,
  UsersIcon,
} from '@/components/icons';
import { toggleCampaignStatus, deleteCampaign } from '@/actions/campaigns';
import { sanitizeUserFacingError } from '@/lib/error-utils';
import InstagramDmMockup from '@/components/InstagramDmMockup';

export interface CampaignWithStats {
  id: string;
  name: string;
  trigger_type?: 'post' | 'story' | 'all_stories' | 'story_mention';
  trigger_post_id: string;
  trigger_post_permalink: string | null;
  trigger_post_thumbnail_url: string | null;
  trigger_keyword: string;
  reply_message: string;
  reply_link: string | null;
  status: 'active' | 'paused' | string;
  created_at: string;
  sent_count: number;
  updated_at?: string | null;
  leads_count?: number;
  lead_capture_enabled?: boolean;
  match_all_comments?: boolean;
}

interface CampaignListProps {
  initialCampaigns: CampaignWithStats[];
  canCreateMore: boolean;
  isIgConnected: boolean;
}

function isSafeWebUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function CampaignList({
  initialCampaigns,
  canCreateMore,
  isIgConnected,
}: CampaignListProps) {
  const [campaigns, setCampaigns] = useState<CampaignWithStats[]>(initialCampaigns);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteModal, setConfirmDeleteModal] = useState<CampaignWithStats | null>(null);
  const [previewModalCampaign, setPreviewModalCampaign] = useState<CampaignWithStats | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setCampaigns(initialCampaigns);
  }, [initialCampaigns]);

  useEffect(() => {
    if (!actionError) return;
    const timer = setTimeout(() => setActionError(null), 6000);
    return () => clearTimeout(timer);
  }, [actionError]);

  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && c.status === 'active') ||
        (statusFilter === 'paused' && c.status === 'paused');

      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        (c.name && c.name.toLowerCase().includes(q)) ||
        c.trigger_keyword.toLowerCase().includes(q) ||
        (Boolean(c.match_all_comments) && ('any'.includes(q) || 'all'.includes(q) || 'comment'.includes(q))) ||
        c.reply_message.toLowerCase().includes(q);

      return matchesStatus && matchesQuery;
    });
  }, [campaigns, statusFilter, searchQuery]);

  const handleToggle = (campaign: CampaignWithStats) => {
    setActionError(null);
    const nextStatus = campaign.status === 'active' ? 'paused' : 'active';
    setTogglingId(campaign.id);
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaign.id ? { ...c, status: nextStatus } : c))
    );

    startTransition(async () => {
      try {
        const res = await toggleCampaignStatus(campaign.id);
        if (res.error) {
          setCampaigns((prev) =>
            prev.map((c) => (c.id === campaign.id ? { ...c, status: campaign.status } : c))
          );
          setActionError(sanitizeUserFacingError(res.error, 'Failed to update automation status.'));
        }
      } finally {
        setTogglingId(null);
      }
    });
  };

  const handleDelete = (campaign: CampaignWithStats) => {
    setConfirmDeleteModal(null);
    setDeletingId(campaign.id);
    setActionError(null);

    startTransition(async () => {
      const res = await deleteCampaign(campaign.id);
      if (res.error) {
        setActionError(sanitizeUserFacingError(res.error, 'Failed to delete automation.'));
        setDeletingId(null);
      } else {
        setCampaigns((prev) => prev.filter((c) => c.id !== campaign.id));
        setDeletingId(null);
      }
    });
  };

  return (
    <div className="space-y-5">

      {/* ── Action Error ──────────────────────────────────────────── */}
      {actionError && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-sm font-medium animate-fade-in">
          <AlertTriangleIcon className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
          <span className="flex-1">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-400 hover:text-rose-600 transition-colors cursor-pointer"
            aria-label="Dismiss error"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── Header + Filters ─────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-surface-900 flex items-center gap-2">
            Your Automations
            <span className="badge bg-surface-100 text-surface-600 border border-surface-200">
              {campaigns.length} total
            </span>
          </h2>
          <p className="text-xs text-surface-400 mt-0.5">
            Comment automations running on your Instagram posts and reels.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Status filter tabs */}
          <div className="flex items-center p-1 rounded-xl bg-surface-100 border border-surface-200 text-xs font-semibold">
            {(['all', 'active', 'paused'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                className={`px-3 py-1.5 rounded-lg capitalize transition-all duration-150 cursor-pointer ${
                  statusFilter === f
                    ? f === 'active'
                      ? 'bg-accent-emerald/10 text-accent-emerald'
                      : 'bg-white text-surface-900 shadow-card'
                    : 'text-surface-500 hover:text-surface-700'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative flex-1 sm:flex-initial min-w-[150px]">
            <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search automations or keyword…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-64 pl-8 pr-3 py-1.5 rounded-xl bg-white border border-surface-200 text-surface-900 placeholder-surface-400 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all"
            />
          </div>

          {/* New Campaign */}
          {isIgConnected && canCreateMore && (
            <Link
              href="/dashboard/new"
              className="btn-brand px-4 py-2 text-xs"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              New Automation
            </Link>
          )}
        </div>
      </div>

      {/* ── Campaign Grid ─────────────────────────────────────────── */}
      {filteredCampaigns.length === 0 ? (
        <div className="glass-card p-6 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center shadow-xs">
            <SparklesIcon className="w-7 h-7 text-brand-600" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-surface-900">
              {searchQuery || statusFilter !== 'all' ? 'No Matching Automations Found' : 'No Automations Yet'}
            </h3>
            <p className="text-xs sm:text-sm text-surface-500 max-w-md mx-auto leading-relaxed">
              {searchQuery || statusFilter !== 'all'
                ? 'Try adjusting your search query or switching the status filter tab above.'
                : 'Pick an Instagram post or reel, set a trigger keyword (e.g. "LINK"), and start sending instant automated DMs.'}
            </p>
          </div>
          {isIgConnected ? (
            <Link
              href="/dashboard/new"
              className="btn-brand px-6 py-2.5 text-xs sm:text-sm mx-auto shadow-brand-md"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Create Your First Automation</span>
            </Link>
          ) : (
            <p className="text-xs text-rose-600 font-semibold bg-rose-50 px-4 py-2 rounded-xl border border-rose-200/70 inline-block">
              Connect your Instagram account above to launch automations.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCampaigns.map((campaign) => {
            const isActive = campaign.status === 'active';
            const isDeleting = deletingId === campaign.id;
            const isToggling = togglingId === campaign.id;

            return (
              <div
                key={campaign.id}
                className={`glass-card flex flex-col justify-between transition-all duration-200 overflow-hidden hover:-translate-y-0.5 hover:shadow-card-hover ${
                  isActive
                    ? 'border-surface-200/90'
                    : 'border-surface-200/70 bg-surface-50/50'
                } ${isToggling || isDeleting ? 'opacity-70' : ''}`}
              >
                {/* Active status top border accent */}
                <div className={`h-1 w-full ${isActive ? 'bg-accent-emerald' : 'bg-surface-300'}`} />

                <div className="p-5 space-y-4">
                  {/* Status + sent count */}
                  <div className="flex items-center justify-between">
                    <span className={`badge ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-xs'
                        : 'bg-surface-100 text-surface-500 border border-surface-200'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500 animate-pulse' : 'bg-surface-400'}`} />
                      {isActive ? 'Active' : 'Paused'}
                    </span>

                    <div className="flex items-center gap-2">
                      {campaign.lead_capture_enabled && (
                        <Link
                          href="/dashboard/leads"
                          className="flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200/80 px-2 py-0.5 rounded-full hover:bg-rose-100 transition-colors"
                          title="View captured leads"
                        >
                          <UsersIcon className="w-3 h-3 text-rose-500" />
                          <span>{(campaign.leads_count ?? 0).toLocaleString()}</span>
                        </Link>
                      )}
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-surface-500">
                        <SendIcon className="w-3.5 h-3.5 text-accent-pink" />
                        <span title="DMs delivered via instagram_business_manage_messages private replies">
                          {campaign.sent_count.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-surface-400">
                    via private reply · last activity{' '}
                    {campaign.updated_at
                      ? new Date(campaign.updated_at).toLocaleDateString()
                      : new Date(campaign.created_at).toLocaleDateString()}
                  </p>

                  {/* Thumbnail + Keyword */}
                  <div className="flex gap-3 items-start">
                    {campaign.trigger_type === 'all_stories' || campaign.trigger_post_id === 'ALL_STORIES' ? (
                      <div className="w-14 h-14 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 shrink-0 p-0.5 shadow-sm flex items-center justify-center">
                        <div className="w-full h-full rounded-[10px] bg-white flex flex-col items-center justify-center text-rose-600">
                          <InstagramIcon className="w-5 h-5 text-rose-500" />
                          <span className="text-[9px] font-extrabold uppercase tracking-tight text-surface-700 mt-0.5">Stories</span>
                        </div>
                      </div>
                    ) : campaign.trigger_post_thumbnail_url ? (
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-surface-100 shrink-0 border border-surface-200 shadow-xs relative">
                        <Image
                          src={campaign.trigger_post_thumbnail_url}
                          alt="Content thumbnail"
                          width={56}
                          height={56}
                          unoptimized
                          className="w-full h-full object-cover"
                          onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                        />
                        {campaign.trigger_type === 'story' && (
                          <div className="absolute bottom-0 inset-x-0 bg-black/70 text-[8px] text-white font-extrabold text-center py-0.5 uppercase tracking-wider">
                            Story
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-surface-100 shrink-0 border border-surface-200 flex items-center justify-center text-surface-400 shadow-xs">
                        <InstagramIcon className="w-5 h-5" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        {campaign.trigger_type === 'all_stories' || campaign.trigger_post_id === 'ALL_STORIES' ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200/80 text-[10px] font-extrabold uppercase tracking-wider">
                            <SparklesIcon className="w-2.5 h-2.5 text-rose-500" />
                            All Stories
                          </span>
                        ) : campaign.trigger_type === 'story' ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200/80 text-[10px] font-extrabold uppercase tracking-wider">
                            Live Story
                          </span>
                        ) : null}
                      </div>

                      <h3 className="font-bold text-sm text-surface-900 truncate mb-1" title={campaign.name || (campaign.match_all_comments ? 'Automation · Any Comment' : campaign.trigger_keyword)}>
                        {campaign.name || (campaign.match_all_comments ? 'Automation · Any Comment' : `Automation #${campaign.trigger_keyword}`)}
                      </h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        {campaign.match_all_comments ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-violet-50 text-violet-700 border border-violet-200 font-bold text-xs shadow-xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse" />
                            <span>💬 {campaign.trigger_type === 'all_stories' ? 'Any Story Reply' : 'Any Comment'}</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-brand-600 text-white font-mono font-bold text-xs shadow-brand-sm">
                            <span>#{campaign.trigger_keyword.toUpperCase()}</span>
                          </div>
                        )}
                        {campaign.trigger_post_id !== 'ALL_STORIES' && isSafeWebUrl(campaign.trigger_post_permalink) && (
                          <a
                            href={campaign.trigger_post_permalink as string}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-surface-500 hover:text-brand-600 transition-colors"
                          >
                            <span>{campaign.trigger_type === 'story' ? 'View story' : 'View post'}</span>
                            <ExternalLinkIcon className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Message preview */}
                  <div className="rounded-xl bg-surface-50/80 border border-surface-200/80 p-3 text-xs text-surface-600 leading-relaxed line-clamp-3">
                    {campaign.reply_message}
                  </div>

                  {isSafeWebUrl(campaign.reply_link) && (
                    <div className="text-[11px] text-surface-500 truncate flex items-center gap-1 pt-0.5">
                      <span className="font-semibold text-surface-400">Link:</span>
                      <a
                        href={campaign.reply_link as string}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand-600 hover:underline truncate"
                      >
                        {campaign.reply_link}
                      </a>
                    </div>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="px-5 py-3 bg-surface-50/90 border-t border-surface-100 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleToggle(campaign)}
                      disabled={isPending || isDeleting || isToggling}
                      aria-busy={isToggling}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-wait ${
                        isActive
                          ? 'text-surface-600 hover:text-amber-700 hover:bg-amber-50'
                          : 'text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {isToggling ? (
                        <><RefreshCwIcon className="w-3.5 h-3.5 animate-spin" /><span>{isActive ? 'Pausing…' : 'Resuming…'}</span></>
                      ) : isActive ? (
                        <><PauseIcon className="w-3.5 h-3.5" /><span>Pause</span></>
                      ) : (
                        <><PlayIcon className="w-3.5 h-3.5" /><span>Resume</span></>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewModalCampaign(campaign)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-surface-600 hover:text-surface-900 hover:bg-surface-100 transition-colors cursor-pointer"
                    >
                      Preview DM
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteModal(campaign)}
                    disabled={isPending || isDeleting}
                    className="p-1.5 text-surface-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    title="Delete Automation"
                  >
                    {isDeleting ? (
                      <RefreshCwIcon className="w-4 h-4 animate-spin text-rose-500" />
                    ) : (
                      <Trash2Icon className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── DM Preview Modal ─────────────────────────────────────── */}
      {previewModalCampaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-backdrop-fade overflow-y-auto">
          <div className="w-full max-w-sm card p-6 shadow-card-hover space-y-4 animate-modal-pop my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-600 flex items-center gap-1.5">
                <SparklesIcon className="w-3.5 h-3.5" />
                Live DM Preview
              </span>
              <button
                type="button"
                onClick={() => setPreviewModalCampaign(null)}
                className="p-1.5 rounded-lg text-surface-400 hover:text-surface-700 hover:bg-surface-100 transition-colors cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <InstagramDmMockup
              triggerType={previewModalCampaign.trigger_type || (previewModalCampaign.trigger_post_id === 'ALL_STORIES' ? 'all_stories' : 'post')}
              triggerKeyword={previewModalCampaign.trigger_keyword}
              matchAllComments={previewModalCampaign.match_all_comments}
              replyMessage={previewModalCampaign.reply_message}
              replyLink={previewModalCampaign.reply_link}
              postThumbnail={previewModalCampaign.trigger_post_thumbnail_url}
            />

            <button
              type="button"
              onClick={() => setPreviewModalCampaign(null)}
              className="btn-secondary w-full justify-center py-2.5 text-xs"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal ──────────────────────────────────── */}
      {confirmDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-backdrop-fade overflow-y-auto">
          <div className="w-full max-w-md card p-6 shadow-card-hover space-y-4 animate-modal-pop my-auto max-h-[90dvh] overflow-y-auto">
            <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center">
              <AlertTriangleIcon className="w-5 h-5 text-rose-500" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-surface-900">Delete Automation?</h3>
              <p className="text-sm text-surface-600 leading-relaxed">
                Are you sure you want to delete{' '}
                {confirmDeleteModal.name ? (
                  <span className="font-semibold text-surface-900">&ldquo;{confirmDeleteModal.name}&rdquo; </span>
                ) : null}
                (
                <span className="font-mono font-bold text-brand-600">
                  {confirmDeleteModal.match_all_comments
                    ? confirmDeleteModal.trigger_type === 'all_stories'
                      ? 'Any Story Reply'
                      : 'Any Comment'
                    : `#${confirmDeleteModal.trigger_keyword}`}
                </span>
                )? New comments or story replies will no longer trigger DMs.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteModal(null)}
                className="btn-secondary px-4 py-2.5 text-xs w-full sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(confirmDeleteModal)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-rose-500 hover:bg-rose-600 shadow-sm transition-all cursor-pointer w-full sm:w-auto"
              >
                Delete Automation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
