-- supabase/migrations/20260901000000_multi_provider_payments.sql
-- Migration: Multi-provider payment support (Cashfree for India / INR and Dodo for International / USD)

-- 1. Enhance subscriptions table with provider-agnostic billing fields
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS payment_provider TEXT DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS provider_customer_id TEXT,
  ADD COLUMN IF NOT EXISTS provider_order_id TEXT,
  ADD COLUMN IF NOT EXISTS provider_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS last_payment_at TIMESTAMPTZ;

-- 2. Create payment_transactions table for receipts, invoice audit trail, and reconciliation
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL, -- 'cashfree' | 'dodo'
  order_id TEXT NOT NULL,
  payment_id TEXT,
  amount NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL, -- 'success' | 'failed' | 'pending' | 'refunded'
  payment_method TEXT, -- 'upi' | 'card' | 'netbanking' | 'wallet'
  raw_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_user_id ON public.payment_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_order_id ON public.payment_transactions(order_id);

-- 3. Row Level Security (RLS)
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own payment transactions"
  ON public.payment_transactions
  FOR SELECT
  USING (auth.uid() = user_id);
