'use client';

import { useEffect, useState, useTransition, useMemo } from 'react';
import Link from 'next/link';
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
} from '../../../components/icons';
import { toggleCampaignStatus, deleteCampaign } from '../../actions/campaigns';
import InstagramDmMockup from '../../../components/InstagramDmMockup';

export interface CampaignWithStats {
  id: string;
  trigger_post_id: string;
  trigger_post_permalink: string | null;
  trigger_post_thumbnail_url: string | null;
  trigger_keyword: string;
  reply_message: string;
  reply_link: string | null;
  status: 'active' | 'paused' | string;
  created_at: string;
  sent_count: number;
}

interface CampaignListProps {
  initialCampaigns: CampaignWithStats[];
  isPro?: boolean;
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
        c.trigger_keyword.toLowerCase().includes(q) ||
        c.reply_message.toLowerCase().includes(q);

      return matchesStatus && matchesQuery;
    });
  }, [campaigns, statusFilter, searchQuery]);

  const handleToggle = (campaign: CampaignWithStats) => {
    setActionError(null);
    const nextStatus = campaign.status === 'active' ? 'paused' : 'active';
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaign.id ? { ...c, status: nextStatus } : c))
    );

    startTransition(async () => {
      const res = await toggleCampaignStatus(campaign.id, campaign.status);
      if (res.error) {
        setCampaigns((prev) =>
          prev.map((c) => (c.id === campaign.id ? { ...c, status: campaign.status } : c))
        );
        setActionError(res.error);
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
        setActionError(res.error);
        setDeletingId(null);
      } else {
        setCampaigns((prev) => prev.filter((c) => c.id !== campaign.id));
        setDeletingId(null);
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Action Error Alert */}
      {actionError && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-rose-950/80 border border-rose-500/30 text-rose-300 text-sm font-medium animate-in fade-in">
          <AlertTriangleIcon className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
          <span className="flex-1">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-400 hover:text-white transition-colors p-0.5"
            aria-label="Dismiss error"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Section Header & Filters Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-2.5">
            <span>Your Campaigns</span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {campaigns.length} total
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Active comment automations on your Instagram posts and reels.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold overflow-x-auto w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'all'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'active'
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('paused')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'paused'
                  ? 'bg-slate-800 text-slate-300'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Paused
            </button>
          </div>

          {/* Search Box */}
          <div className="relative flex-1 min-w-[140px] sm:flex-none">
            <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-44 pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-1 focus:ring-rose-500"
            />
          </div>

          {/* New Campaign Action */}
          {isIgConnected && canCreateMore && (
            <Link
              href="/dashboard/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs text-white bg-ig-gradient hover:opacity-90 shadow-[0_0_15px_rgba(225,48,108,0.3)] hover:scale-105 transition-all"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>New Campaign</span>
            </Link>
          )}
        </div>
      </div>

      {/* Campaigns Grid */}
      {filteredCampaigns.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-white/5 p-10 text-center relative overflow-hidden backdrop-blur-xl space-y-4 shadow-xl">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-ig-pink/20 border border-ig-pink/30 flex items-center justify-center text-ig-pink">
            <SparklesIcon className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">
              {searchQuery || statusFilter !== 'all' ? 'No Matching Campaigns' : 'No Campaigns Created Yet'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
              {searchQuery || statusFilter !== 'all'
                ? 'Try adjusting your search query or status filter.'
                : 'Pick an Instagram post or reel, set a keyword trigger (like "LINK" or "GUIDE"), and start sending automated DMs.'}
            </p>
          </div>
          {isIgConnected ? (
            <Link
              href="/dashboard/new"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-xs text-white bg-ig-gradient hover:opacity-90 hover:scale-105 shadow-[0_0_15px_rgba(225,48,108,0.4)] transition-all"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Create Your First Campaign</span>
            </Link>
          ) : (
            <p className="text-xs text-rose-400 font-semibold">
              Please connect your Instagram account above to launch automations.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCampaigns.map((campaign) => {
            const isActive = campaign.status === 'active';
            const isDeleting = deletingId === campaign.id;

            return (
              <div
                key={campaign.id}
                className={`relative rounded-3xl border transition-all overflow-hidden flex flex-col justify-between backdrop-blur-xl ${
                  isActive
                    ? 'bg-white/5 border-white/10 hover:border-white/20 shadow-xl hover:bg-white/10'
                    : 'bg-white/5 border-white/5 opacity-70'
                }`}
              >
                <div className="p-5 pb-3 space-y-4">
                  {/* Status & Sent Counter */}
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                        isActive
                          ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800/90 text-slate-400 border border-slate-700'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                        }`}
                      />
                      {isActive ? 'Active' : 'Paused'}
                    </span>

                    <div className="flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-slate-800 text-slate-200 border border-slate-700/60">
                      <SendIcon className="w-3.5 h-3.5 text-rose-400" />
                      <span>{campaign.sent_count} sent</span>
                    </div>
                  </div>

                  {/* Thumbnail & Trigger Keyword */}
                  <div className="flex gap-3">
                    {campaign.trigger_post_thumbnail_url ? (
                      <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-800 shrink-0 border border-slate-700/50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={campaign.trigger_post_thumbnail_url}
                          alt="Post thumbnail"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-slate-800 shrink-0 border border-slate-700/50 flex items-center justify-center text-slate-500">
                        <InstagramIcon className="w-6 h-6" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] text-slate-400 mb-0.5">Trigger Keyword</div>
                      <div className="inline-block px-2.5 py-1 rounded-lg bg-ig-gradient text-white font-mono font-bold text-xs truncate max-w-full shadow-sm">
                        #{campaign.trigger_keyword.toUpperCase()}
                      </div>
                      {isSafeWebUrl(campaign.trigger_post_permalink) && (
                        <a
                          href={campaign.trigger_post_permalink as string}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-400 mt-1 transition-colors"
                        >
                          <span>View on Instagram</span>
                          <ExternalLinkIcon className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Reply Message Preview */}
                  <div className="rounded-2xl bg-slate-950/80 border border-slate-850 p-3.5 text-xs text-slate-300 leading-relaxed line-clamp-3">
                    {campaign.reply_message}
                  </div>

                  {isSafeWebUrl(campaign.reply_link) && (
                    <div className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                      <span className="text-slate-500">Link:</span>
                      <a
                        href={campaign.reply_link as string}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-rose-300 hover:underline truncate"
                      >
                        {campaign.reply_link}
                      </a>
                    </div>
                  )}
                </div>

                {/* Footer Controls & Live Preview Trigger */}
                <div className="px-5 py-3 bg-black/20 border-t border-white/5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggle(campaign)}
                      disabled={isPending || isDeleting}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                        isActive
                          ? 'text-slate-300 hover:text-amber-300 hover:bg-slate-800'
                          : 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/40'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <PauseIcon className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <PlayIcon className="w-3.5 h-3.5" />
                          <span>Resume</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewModalCampaign(campaign)}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                      title="Preview live Instagram DM"
                    >
                      Preview DM
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteModal(campaign)}
                    disabled={isPending || isDeleting}
                    className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 rounded-xl transition-colors"
                    title="Delete Campaign"
                  >
                    {isDeleting ? (
                      <RefreshCwIcon className="w-4 h-4 animate-spin text-rose-400" />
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

      {/* Live Instagram DM Preview Modal */}
      {previewModalCampaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900/90 border border-white/10 p-6 shadow-2xl space-y-4 relative backdrop-blur-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                <SparklesIcon className="w-3.5 h-3.5" />
                Live Instagram DM Preview
              </span>
              <button
                type="button"
                onClick={() => setPreviewModalCampaign(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white bg-slate-800 transition-colors"
                title="Close"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <InstagramDmMockup
              triggerKeyword={previewModalCampaign.trigger_keyword}
              replyMessage={previewModalCampaign.reply_message}
              replyLink={previewModalCampaign.reply_link}
              postThumbnail={previewModalCampaign.trigger_post_thumbnail_url}
            />

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setPreviewModalCampaign(null)}
                className="w-full py-2.5 rounded-xl font-bold text-xs text-slate-300 hover:text-white bg-slate-900 border border-slate-800 transition-colors"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-3xl bg-slate-900/90 border border-white/10 p-6 shadow-2xl space-y-4 backdrop-blur-2xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 shadow-sm">
              <AlertTriangleIcon className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-white">Delete Automation Campaign?</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Are you sure you want to delete the automation for{' '}
                <span className="font-mono text-rose-300 font-bold">
                  #{confirmDeleteModal.trigger_keyword}
                </span>
                ? New comments will no longer trigger direct messages.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteModal(null)}
                className="px-4 py-2.5 text-xs font-bold text-slate-300 hover:text-white rounded-xl bg-slate-800 hover:bg-slate-750 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(confirmDeleteModal)}
                className="px-4 py-2.5 text-xs font-bold text-white rounded-xl bg-ig-gradient hover:opacity-90 shadow-lg hover:scale-105 transition-all"
              >
                Delete Campaign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
