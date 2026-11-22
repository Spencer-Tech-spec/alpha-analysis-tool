-- =====================================================================
-- AlphaDollars Database Setup (All-in-One Schema)
-- Run this in your Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =====================================================================

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE,
  name          TEXT,
  email         TEXT UNIQUE,
  phone         TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending_payment'
                  CHECK (status IN ('pending_payment', 'active', 'suspended')),
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- Users Indexes
CREATE INDEX IF NOT EXISTS idx_users_username ON users (username);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone);


-- 2. PAYMENTS TABLE
CREATE TABLE IF NOT EXISTS payments (
  id                   UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  checkout_request_id  TEXT NOT NULL UNIQUE,
  phone                TEXT NOT NULL,
  amount               NUMERIC(10, 2) NOT NULL DEFAULT 3000,
  status               TEXT NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending', 'confirmed', 'failed')),
  user_id              UUID REFERENCES users(id) ON DELETE SET NULL,
  error_message        TEXT,
  created_at           TIMESTAMPTZ DEFAULT now()
);

-- Payments Indexes
CREATE INDEX IF NOT EXISTS idx_payments_checkout_request_id ON payments (checkout_request_id);
CREATE INDEX IF NOT EXISTS idx_payments_phone ON payments (phone);


-- 3. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Allow full access for service_role client (used by backend API routes)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'users' AND policyname = 'Service role full access on users'
  ) THEN
    CREATE POLICY "Service role full access on users" ON users FOR ALL USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    
    SELECT 1 FROM pg_policies WHERE tablename = 'payments' AND policyname = 'Service role full access on payments'
  ) THEN
    CREATE POLICY "Service role full access on payments" ON payments FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
