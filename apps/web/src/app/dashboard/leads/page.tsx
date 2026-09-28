import { redirect } from 'next/navigation';
import { getDashboardUser, getDashboardCampaigns, getDashboardIgAccounts } from '@/lib/dashboard-queries';
import { getLeads, getLeadStats } from '@/actions/leads';
import LeadsHubClient from './components/LeadsHubClient';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Leads Hub | AutoDM',
  description: 'View and export email and phone leads captured directly through Instagram DM automations.',
};

export default async function LeadsPage() {
  const user = await getDashboardUser();

  if (!user) {
    redirect('/login');
  }

  const [leadsRes, statsRes, rawCampaigns, rawAccounts] = await Promise.all([
    getLeads({ limit: 100 }),
    getLeadStats(),
    getDashboardCampaigns(user.id, 100),
    getDashboardIgAccounts(user.id),
  ]);

  const campaigns = (rawCampaigns || []).map((c) => ({
    id: c.id,
    name: c.name,
    trigger_keyword: c.trigger_keyword,
    trigger_post_thumbnail_url: c.trigger_post_thumbnail_url,
    lead_capture_enabled: Boolean(c.lead_capture_enabled),
    match_all_comments: Boolean(c.match_all_comments),
  }));

  const accounts = (rawAccounts || [])
    .filter((a) => a.connection_status === 'connected')
    .map((a) => ({
      id: a.id,
      username: a.username,
      ig_business_account_id: a.ig_business_account_id,
    }));

  return (
    <LeadsHubClient
      initialLeads={leadsRes.leads || []}
      initialStats={{
        totalLeads: statsRes.totalLeads ?? 0,
        todayLeads: statsRes.todayLeads ?? 0,
      }}
      campaigns={campaigns}
      accounts={accounts}
    />
  );
}
