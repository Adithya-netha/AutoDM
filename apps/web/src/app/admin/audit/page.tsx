// apps/web/src/app/admin/audit/page.tsx
import { createServiceClient } from '@AutoDM/db';
import { AdminPageHeader, AdminEmptyState, TxnStatusBadge } from '../components/AdminChrome';
import { CreditCardIcon, WebhookIcon } from '@/components/icons';

export const dynamic = 'force-dynamic';

export default async function AdminAuditPage() {
  const supabase = createServiceClient();

  const [transactionsRes, webhooksRes] = await Promise.all([
    supabase
      .from('payment_transactions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('webhook_events')
      .select('*')
      .order('received_at', { ascending: false })
      .limit(30),
  ]);

  const transactions = transactionsRes.data || [];
  const webhooks = webhooksRes.data || [];

  return (
    <div className="space-y-8 animate-fade-in">
      <AdminPageHeader
        title="Payment Audit"
        description="Complete chronological ledger of incoming payments, Cashfree/Dodo transaction IDs, and idempotency events."
      />

      {/* Payment Transactions Table */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CreditCardIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-surface-900">Payment Transactions</h2>
              <p className="text-xs text-surface-400">Latest 50 processed transactions</p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-surface-500">{transactions.length} records</span>
        </div>

        {transactions.length === 0 ? (
          <AdminEmptyState>No payment transactions recorded yet.</AdminEmptyState>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-surface-100 -mx-4 sm:mx-0">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-surface-100 bg-surface-50/50 text-surface-400 uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-2.5 px-3">Transaction / Order</th>
                  <th className="py-2.5 px-3">Gateway</th>
                  <th className="py-2.5 px-3">User UUID</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100 text-surface-700">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-surface-50/60 transition-colors">
                    <td className="py-3 px-3">
                      <div className="font-mono text-[11px] font-bold text-surface-900">{tx.payment_id || tx.order_id}</div>
                      <div className="text-[10px] text-surface-400 font-mono">{tx.order_id}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="badge bg-surface-100 text-surface-700 border border-surface-200 text-[10px] font-semibold uppercase">
                        {tx.provider}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-surface-500 truncate max-w-[120px]">
                      {tx.user_id}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-surface-900">
                      ₹{Number(tx.amount || 0).toLocaleString()} {tx.currency || 'INR'}
                    </td>
                    <td className="py-3 px-3">
                      <TxnStatusBadge status={tx.status} />
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-surface-400">
                      {new Date(tx.created_at).toLocaleString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Webhook Events Ledger */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center">
              <WebhookIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-surface-900">Webhook Idempotency Ledger</h2>
              <p className="text-xs text-surface-400">Incoming webhooks tracked to prevent duplicate billing or executions</p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-surface-500">{webhooks.length} records</span>
        </div>

        {webhooks.length === 0 ? (
          <AdminEmptyState>No webhook events in ledger.</AdminEmptyState>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-surface-100 -mx-4 sm:mx-0">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-surface-100 bg-surface-50/50 text-surface-400 uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-2.5 px-3">External Event ID</th>
                  <th className="py-2.5 px-3">Source</th>
                  <th className="py-2.5 px-3">Processed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100 text-surface-700">
                {webhooks.map((w) => (
                  <tr key={w.id} className="hover:bg-surface-50/60 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-surface-800 truncate max-w-[240px]">
                      {w.external_id}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="badge bg-surface-100 text-surface-600 border border-surface-200 text-[10px] font-semibold uppercase">
                        {w.source}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-surface-400">
                      {w.processed_at ? new Date(w.processed_at).toLocaleString('en-IN') : 'In Flight'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
