'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  UsersIcon,
  DownloadIcon,
  SearchIcon,
  MailIcon,
  PhoneIcon,
  Trash2Icon,
  ExternalLinkIcon,
  SparklesIcon,
  PlusIcon,
  CheckIcon,
  RefreshCwIcon,
  ZapIcon,
  InstagramIcon,
} from '@/components/icons';
import { deleteLead, type LeadWithCampaign } from '@/actions/leads';

interface LeadsHubClientProps {
  initialLeads: LeadWithCampaign[];
  initialStats: {
    totalLeads: number;
    todayLeads: number;
  };
  campaigns: Array<{
    id: string;
    name?: string;
    trigger_keyword: string;
    trigger_post_thumbnail_url: string | null;
    lead_capture_enabled?: boolean | null;
    match_all_comments?: boolean | null;
  }>;
  accounts?: Array<{
    id: string;
    username: string | null;
    ig_business_account_id: string;
  }>;
}

export default function LeadsHubClient({
  initialLeads,
  initialStats,
  campaigns,
  accounts = [],
}: LeadsHubClientProps) {
  const [leads, setLeads] = useState<LeadWithCampaign[]>(initialLeads);
  const [stats, setStats] = useState(initialStats);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCampaign, setSelectedCampaign] = useState('all');
  const [selectedAccount, setSelectedAccount] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const activeLeadCampaignsCount = useMemo(() => {
    return campaigns.filter((c) => c.lead_capture_enabled).length;
  }, [campaigns]);

  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      if (selectedAccount !== 'all' && lead.ig_account_id !== selectedAccount) {
        return false;
      }
      if (selectedCampaign !== 'all' && lead.campaign_id !== selectedCampaign) {
        return false;
      }
      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase().trim();
      const matchName = lead.first_name?.toLowerCase().includes(q);
      const matchEmail = lead.email?.toLowerCase().includes(q);
      const matchPhone = lead.phone?.toLowerCase().includes(q);
      const matchIg = lead.ig_username?.toLowerCase().includes(q);
      const matchTargetAccount = lead.instagram_accounts?.username?.toLowerCase().includes(q);
      const campaignName = lead.campaigns?.name || lead.campaign_name;
      const matchCampaignName = campaignName?.toLowerCase().includes(q);
      const matchKeyword = lead.campaigns?.match_all_comments
        ? 'any comment'.includes(q)
        : lead.campaigns?.trigger_keyword?.toLowerCase().includes(q);

      return Boolean(matchName || matchEmail || matchPhone || matchIg || matchTargetAccount || matchCampaignName || matchKeyword);
    });
  }, [leads, selectedAccount, selectedCampaign, searchQuery]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (leadId: string) => {
    if (!confirm('Are you sure you want to delete this lead? This action cannot be undone.')) {
      return;
    }

    setDeletingId(leadId);
    const previousLeads = [...leads];
    setLeads((prev) => prev.filter((l) => l.id !== leadId));
    setStats((prev) => ({
      ...prev,
      totalLeads: Math.max(0, prev.totalLeads - 1),
    }));

    try {
      const res = await deleteLead(leadId);
      if (res.error) {
        alert(res.error);
        setLeads(previousLeads);
      }
    } catch {
      alert('Failed to delete lead.');
      setLeads(previousLeads);
    } finally {
      setDeletingId(null);
    }
  };

  const exportUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedCampaign !== 'all') params.set('campaign_id', selectedCampaign);
    if (selectedAccount !== 'all') params.set('ig_account_id', selectedAccount);
    const qs = params.toString();
    return qs ? `/api/leads/export?${qs}` : '/api/leads/export';
  }, [selectedCampaign, selectedAccount]);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* ── Header ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-surface-900 tracking-tight">
              Leads Hub
            </h1>
            <span className="badge bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold px-2.5 py-0.5">
              Conversational Capture
            </span>
          </div>
          <p className="text-xs sm:text-sm text-surface-500">
            Export and manage verified contacts collected inside Instagram DMs.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <a
            href={exportUrl}
            download
            className="btn-secondary inline-flex items-center gap-2 py-2 px-4 text-xs font-bold"
          >
            <DownloadIcon className="w-3.5 h-3.5 text-surface-700" />
            <span>Export CSV</span>
          </a>
          <Link
            href="/dashboard/new"
            className="btn-brand inline-flex items-center gap-1.5 py-2 px-4 text-xs font-bold shadow-brand-sm"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New Automation</span>
          </Link>
        </div>
      </div>

      {/* ── Stat Cards ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        {/* Card 1: Total Leads */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">
              Total Captured
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600 shadow-xs">
              <UsersIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono">
              {stats.totalLeads.toLocaleString()}
            </div>
            <p className="text-xs text-surface-500 mt-1">
              Verified emails & phone numbers
            </p>
          </div>
        </div>

        {/* Card 2: Today's Leads */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">
              Captured Today
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 shadow-xs">
              <ZapIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono">
              {stats.todayLeads.toLocaleString()}
            </div>
            <p className="text-xs text-surface-500 mt-1">
              New contacts collected in the last 24h
            </p>
          </div>
        </div>

        {/* Card 3: Active Campaigns with Lead Capture */}
        <div className="glass-card p-6 space-y-4 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-surface-400 uppercase tracking-wider">
              Lead Automations
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 shadow-xs">
              <SparklesIcon className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold text-surface-900 font-mono">
              {activeLeadCampaignsCount}
              <span className="text-sm font-normal text-surface-400 font-sans ml-1">
                / {campaigns.length} automations
              </span>
            </div>
            <p className="text-xs text-surface-500 mt-1">
              Automations actively asking for leads
            </p>
          </div>
        </div>
      </div>

      {/* ── Toolbar (Search & Filter) ─────────────────────────── */}
      <div className="glass-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <SearchIcon className="w-4 h-4 text-surface-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, phone, or Instagram handle..."
            className="w-full pl-9 pr-4 py-2 bg-surface-50 border border-surface-200 rounded-xl text-xs text-surface-900 placeholder:text-surface-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Instagram Account Filter */}
          {accounts.length > 1 && (
            <div className="flex items-center gap-1.5">
              <InstagramIcon className="w-3.5 h-3.5 text-surface-400 shrink-0" />
              <select
                value={selectedAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                className="px-3 py-2 bg-surface-50 border border-surface-200 rounded-xl text-xs font-semibold text-surface-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all cursor-pointer"
              >
                <option value="all">All Accounts ({leads.length})</option>
                {accounts.map((acc) => {
                  const count = leads.filter((l) => l.ig_account_id === acc.id).length;
                  return (
                    <option key={acc.id} value={acc.id}>
                      @{acc.username || (acc.id ? `creator_${acc.id.slice(0, 5)}` : 'creator')} ({count})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {/* Campaign Filter */}
          <select
            value={selectedCampaign}
            onChange={(e) => setSelectedCampaign(e.target.value)}
            className="px-3 py-2 bg-surface-50 border border-surface-200 rounded-xl text-xs font-semibold text-surface-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all cursor-pointer"
          >
            <option value="all">All Automations ({leads.length})</option>
            {campaigns.map((camp) => (
              <option key={camp.id} value={camp.id}>
                {camp.name
                  ? `${camp.name} (${camp.match_all_comments ? 'Any Comment' : `#${camp.trigger_keyword}`})`
                  : camp.match_all_comments
                  ? 'Any Comment'
                  : `#${camp.trigger_keyword}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Leads Table / Empty State ─────────────────────────── */}
      {leads.length === 0 ? (
        <div className="glass-card p-12 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto shadow-xs">
            <UsersIcon className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-base font-bold text-surface-900">
              No Leads Captured Yet
            </h3>
            <p className="text-xs text-surface-500 leading-relaxed">
              When you create an automation, toggle on <strong>Collect Leads in DM</strong>. AutoDM will ask your commenters for their email or phone number in direct Instagram DM before releasing the link.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/dashboard/new"
              className="btn-brand inline-flex items-center gap-1.5 py-2 px-5 text-xs font-bold"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Create a Lead Automation</span>
            </Link>
          </div>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="glass-card p-8 text-center space-y-3">
          <p className="text-xs font-semibold text-surface-500">
            No leads matched &ldquo;{searchQuery}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCampaign('all');
            }}
            className="btn-secondary py-1.5 px-3 text-xs font-bold"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="glass-card overflow-hidden shadow-brand-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-50/75 border-b border-surface-200 text-[11px] font-bold text-surface-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Lead / Contact</th>
                  {accounts.length > 1 && (
                    <th className="px-6 py-3.5">Target Account</th>
                  )}
                  <th className="px-6 py-3.5">Email</th>
                  <th className="px-6 py-3.5">Phone</th>
                  <th className="px-6 py-3.5">Automation Trigger</th>
                  <th className="px-6 py-3.5">Captured</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100 font-medium">
                {filteredLeads.map((lead) => {
                  const hasEmail = Boolean(lead.email);
                  const hasPhone = Boolean(lead.phone);
                  const cleanPhone = lead.phone ? lead.phone.replace(/[^0-9+]/g, '') : '';
                  const igLink = lead.ig_username
                    ? `https://instagram.com/${lead.ig_username}`
                    : null;

                  return (
                    <tr
                      key={lead.id}
                      className="hover:bg-surface-50/60 transition-colors"
                    >
                      {/* Lead / IG Contact */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-brand-500 to-rose-500 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                            {(lead.first_name?.[0] || lead.ig_username?.[0] || '?').toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-surface-900 truncate">
                              {lead.first_name || 'Contact'}
                            </div>
                            {lead.ig_username ? (
                              <a
                                href={igLink!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] text-brand-600 hover:underline inline-flex items-center gap-1"
                              >
                                <span>@{lead.ig_username}</span>
                                <ExternalLinkIcon className="w-3 h-3 opacity-60" />
                              </a>
                            ) : (
                              <span className="text-[11px] text-surface-400">
                                ID: {lead.recipient_ig_scoped_id.slice(0, 10)}…
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Target Account (if user has multiple accounts) */}
                      {accounts.length > 1 && (
                        <td className="px-6 py-4">
                          {lead.instagram_accounts?.username ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-bold">
                              <InstagramIcon className="w-3 h-3 text-violet-600" />
                              <span>@{lead.instagram_accounts.username}</span>
                            </span>
                          ) : (
                            <span className="text-surface-400 text-[11px]">—</span>
                          )}
                        </td>
                      )}

                      {/* Email */}
                      <td className="px-6 py-4">
                        {hasEmail ? (
                          <div className="flex items-center gap-2">
                            <a
                              href={`mailto:${lead.email}`}
                              className="text-surface-900 hover:text-brand-600 transition-colors truncate max-w-[200px]"
                              title={lead.email!}
                            >
                              {lead.email}
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopy(lead.email!, `email-${lead.id}`)}
                              className="p-1 rounded hover:bg-surface-100 text-surface-400 hover:text-surface-700 transition-colors"
                              title="Copy email"
                            >
                              {copiedId === `email-${lead.id}` ? (
                                <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <MailIcon className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-surface-300">—</span>
                        )}
                      </td>

                      {/* Phone */}
                      <td className="px-6 py-4">
                        {hasPhone ? (
                          <div className="flex items-center gap-2">
                            <a
                              href={`https://wa.me/${cleanPhone.replace('+', '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-surface-900 hover:text-emerald-600 transition-colors"
                              title="Open in WhatsApp"
                            >
                              {lead.phone}
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopy(lead.phone!, `phone-${lead.id}`)}
                              className="p-1 rounded hover:bg-surface-100 text-surface-400 hover:text-surface-700 transition-colors"
                              title="Copy phone"
                            >
                              {copiedId === `phone-${lead.id}` ? (
                                <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <PhoneIcon className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-surface-300">—</span>
                        )}
                      </td>

                      {/* Campaign */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          {lead.campaigns?.trigger_post_thumbnail_url && (
                            <div className="w-7 h-7 rounded-lg overflow-hidden bg-surface-100 shrink-0 relative border border-surface-200">
                              <Image
                                src={lead.campaigns.trigger_post_thumbnail_url}
                                alt="Post thumbnail"
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            {(lead.campaigns?.name || lead.campaign_name) && (
                              <div className="font-bold text-surface-900 text-[11px] truncate max-w-[150px]" title={lead.campaigns?.name || lead.campaign_name || ''}>
                                {lead.campaigns?.name || lead.campaign_name}
                              </div>
                            )}
                            {lead.campaigns?.match_all_comments ? (
                              <span className="badge bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                                💬 Any Comment
                              </span>
                            ) : (
                              <span className="badge bg-surface-100 text-surface-700 border border-surface-200 text-[10px] font-mono font-bold">
                                #{lead.campaigns?.trigger_keyword || 'AUTOMATION'}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Captured At */}
                      <td className="px-6 py-4 text-surface-500 text-[11px]">
                        {lead.captured_at ? (
                          new Date(lead.captured_at).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        ) : (
                          '—'
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          disabled={deletingId === lead.id}
                          onClick={() => handleDelete(lead.id)}
                          className="p-1.5 rounded-lg text-surface-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete lead"
                        >
                          {deletingId === lead.id ? (
                            <RefreshCwIcon className="w-3.5 h-3.5 animate-spin text-rose-500" />
                          ) : (
                            <Trash2Icon className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
