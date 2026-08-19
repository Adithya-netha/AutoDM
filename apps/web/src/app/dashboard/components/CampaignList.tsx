'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  PlayIcon,
  PauseIcon,
  Trash2Icon,
  ExternalLinkIcon,
  SparklesIcon,
  MessageCircleIcon,
  SendIcon,
  PlusIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
} from '../../../components/icons';
import { toggleCampaignStatus, deleteCampaign } from '../../actions/campaigns';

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
  isPro: boolean;
  canCreateMore: boolean;
  isIgConnected: boolean;
}

export default function CampaignList({
  initialCampaigns,
  isPro,
  canCreateMore,
  isIgConnected,
}: CampaignListProps) {
  const [campaigns, setCampaigns] = useState<CampaignWithStats[]>(initialCampaigns);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteModal, setConfirmDeleteModal] = useState<CampaignWithStats | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleToggle = (campaign: CampaignWithStats) => {
    const nextStatus = campaign.status === 'active' ? 'paused' : 'active';
    // Optimistic UI update
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaign.id ? { ...c, status: nextStatus } : c))
    );

    startTransition(async () => {
      const res = await toggleCampaignStatus(campaign.id, campaign.status);
      if (res.error) {
        // Rollback on error
        setCampaigns((prev) =>
          prev.map((c) => (c.id === campaign.id ? { ...c, status: campaign.status } : c))
        );
        alert(res.error);
      }
    });
  };

  const handleDelete = (campaign: CampaignWithStats) => {
    setConfirmDeleteModal(null);
    setDeletingId(campaign.id);

    startTransition(async () => {
      const res = await deleteCampaign(campaign.id);
      if (res.error) {
        alert(res.error);
        setDeletingId(null);
      } else {
        setCampaigns((prev) => prev.filter((c) => c.id !== campaign.id));
        setDeletingId(null);
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            Active Campaigns
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {campaigns.length}
            </span>
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Automations active on your Instagram posts and reels.
          </p>
        </div>

        <div>
          {isIgConnected ? (
            canCreateMore ? (
              <Link
                href="/dashboard/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:via-rose-400 hover:to-amber-400 shadow-lg shadow-rose-500/20 hover:scale-[1.02] transition-all"
              >
                <PlusIcon className="w-4 h-4" />
                New Campaign
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-amber-400 font-medium hidden sm:inline">
                  Free limit reached (1/1)
                </span>
                <Link
                  href="/dashboard?upgrade=pro"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition-all"
                >
                  <SparklesIcon className="w-3.5 h-3.5" />
                  Upgrade for Unlimited
                </Link>
              </div>
            )
          ) : null}
        </div>
      </div>

      {/* Campaigns Grid / Cards */}
      {campaigns.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-10 text-center relative overflow-hidden backdrop-blur-xl">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-tr from-fuchsia-600/20 via-rose-500/20 to-amber-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <SparklesIcon className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">No Campaigns Created Yet</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
            Pick an Instagram post or reel, set a keyword trigger (like "LINK" or "GUIDE"), and start automatically sending DMs to your commenters.
          </p>
          {isIgConnected ? (
            <Link
              href="/dashboard/new"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-fuchsia-600 via-rose-500 to-amber-500 hover:from-fuchsia-500 hover:via-rose-400 hover:to-amber-400 shadow-xl shadow-rose-500/25 transition-transform hover:scale-105"
            >
              <PlusIcon className="w-4 h-4" />
              Create Your First Campaign
            </Link>
          ) : (
            <p className="text-xs text-rose-400 font-medium">
              Please connect your Instagram account above to create your first campaign.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {campaigns.map((campaign) => {
            const isActive = campaign.status === 'active';
            const isDeleting = deletingId === campaign.id;

            return (
              <div
                key={campaign.id}
                className={`relative rounded-2xl border transition-all overflow-hidden flex flex-col justify-between ${
                  isActive
                    ? 'bg-slate-900/90 border-slate-800 shadow-lg shadow-black/40 hover:border-slate-700'
                    : 'bg-slate-950/60 border-slate-850 opacity-75'
                }`}
              >
                {/* Card Header with Status & Sent Metric */}
                <div className="p-5 pb-3">
                  <div className="flex items-center justify-between mb-4">
                    {/* Status Badge */}
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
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

                    {/* Sent Count Metric */}
                    <div className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-800/80 text-slate-200 border border-slate-700/60">
                      <SendIcon className="w-3.5 h-3.5 text-rose-400" />
                      <span>{campaign.sent_count} sent</span>
                    </div>
                  </div>

                  {/* Post preview / Media */}
                  <div className="flex gap-3 mb-4">
                    {campaign.trigger_post_thumbnail_url ? (
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-800 shrink-0 border border-slate-700/50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={campaign.trigger_post_thumbnail_url}
                          alt="Post thumbnail"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            // Hide broken image and fallback to background icon
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-slate-800 shrink-0 border border-slate-700/50 flex items-center justify-center text-slate-500">
                        <MessageCircleIcon className="w-6 h-6" />
                      </div>
                    )}


                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-slate-400 mb-1">Trigger Keyword</div>
                      <div className="inline-block px-2.5 py-1 rounded-lg bg-gradient-to-r from-fuchsia-950/80 to-rose-950/80 border border-rose-500/30 text-rose-300 font-mono font-bold text-sm truncate max-w-full">
                        #{campaign.trigger_keyword.toUpperCase()}
                      </div>
                      {campaign.trigger_post_permalink && (
                        <a
                          href={campaign.trigger_post_permalink}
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
                  <div className="rounded-xl bg-slate-950/80 border border-slate-800/80 p-3 text-xs text-slate-300 font-sans leading-relaxed line-clamp-3 mb-2">
                    {campaign.reply_message}
                  </div>

                  {campaign.reply_link && (
                    <div className="text-[11px] text-slate-400 truncate flex items-center gap-1 mb-2">
                      <span className="text-slate-500">Link:</span>
                      <a
                        href={campaign.reply_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-400 hover:underline truncate"
                      >
                        {campaign.reply_link}
                      </a>
                    </div>
                  )}
                </div>

                {/* Card Actions Footer */}
                <div className="px-5 py-3 bg-slate-950/60 border-t border-slate-800/60 flex items-center justify-between gap-2">
                  <button
                    onClick={() => handleToggle(campaign)}
                    disabled={isPending || isDeleting}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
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
                    onClick={() => setConfirmDeleteModal(campaign)}
                    disabled={isPending || isDeleting}
                    className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 rounded-lg transition-colors"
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

      {/* Delete Confirmation Modal */}
      {confirmDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-xl bg-rose-950/80 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertTriangleIcon className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-white">Delete Campaign?</h3>
              <p className="text-sm text-slate-400 mt-1">
                Are you sure you want to delete the automation for{' '}
                <span className="font-mono text-rose-300 font-semibold">
                  #{confirmDeleteModal.trigger_keyword}
                </span>
                ? New comments will no longer receive automated DMs. This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteModal(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white rounded-xl bg-slate-800 hover:bg-slate-750 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(confirmDeleteModal)}
                className="px-4 py-2 text-sm font-semibold text-white rounded-xl bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/20 transition-colors"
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
