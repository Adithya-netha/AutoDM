import { NextRequest, NextResponse } from 'next/server';
import { createNextServerClient } from '@AutoDM/db';
import { cookies } from 'next/headers';

function escapeCsvField(val: string | null | undefined): string {
  if (val === null || val === undefined) return '';
  let str = String(val);
  // Mitigate CSV / formula injection (CWE-1236): prepend single quote if cell starts with =, +, -, @, \t, or \r
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createNextServerClient(cookieStore);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const campaignId = searchParams.get('campaign_id');
    const igAccountId = searchParams.get('ig_account_id');

    let query = supabase
      .from('leads')
      .select('first_name, email, phone, ig_username, recipient_ig_scoped_id, captured_at, campaign_name, campaigns(name, trigger_keyword), instagram_accounts(username)')
      .eq('user_id', user.id)
      .order('captured_at', { ascending: false })
      .limit(5000); // 5k leads batch

    if (igAccountId && igAccountId !== 'all') {
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(igAccountId)) {
        query = query.eq('ig_account_id', igAccountId);
      }
    }

    if (campaignId && campaignId !== 'all') {
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(campaignId)) {
        query = query.eq('campaign_id', campaignId);
      }
    }

    const { data: leads, error } = await query;

    if (error) {
      console.error('Failed to export leads:', error);
      return new NextResponse('Database query error', { status: 500 });
    }

    interface ExportLeadRecord {
      first_name: string | null;
      email: string | null;
      phone: string | null;
      ig_username: string | null;
      recipient_ig_scoped_id: string;
      captured_at: string;
      campaign_name?: string | null;
      campaigns?: { name: string; trigger_keyword: string } | null;
      instagram_accounts?: { username: string | null } | null;
    }

    const header = 'First Name,Email,Phone,Instagram Username,Target Instagram Account,Instagram Scoped ID,Campaign Name,Campaign Keyword,Captured At\r\n';
    const rows = ((leads as unknown as ExportLeadRecord[]) || []).map((lead) => {
      const campaignName = lead.campaigns?.name || lead.campaign_name || '';
      const keyword = lead.campaigns?.trigger_keyword || '';
      const targetAccount = lead.instagram_accounts?.username ? `@${lead.instagram_accounts.username}` : '';
      return [
        escapeCsvField(lead.first_name),
        escapeCsvField(lead.email),
        escapeCsvField(lead.phone),
        escapeCsvField(lead.ig_username),
        escapeCsvField(targetAccount),
        escapeCsvField(lead.recipient_ig_scoped_id),
        escapeCsvField(campaignName),
        escapeCsvField(keyword),
        escapeCsvField(lead.captured_at ? new Date(lead.captured_at).toISOString() : ''),
      ].join(',');
    });

    // Include UTF-8 BOM (\uFEFF) so Excel on Windows/macOS correctly opens non-ASCII and international characters
    const csvContent = '\uFEFF' + header + rows.join('\r\n');
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `autodm_leads_${dateStr}.csv`;

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (err) {
    console.error('Unhandled export error:', err);
    return new NextResponse('Internal server error', { status: 500 });
  }
}
