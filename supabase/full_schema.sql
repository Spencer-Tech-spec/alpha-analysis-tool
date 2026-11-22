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
  amount               NUMERIC(10, 2) NOT NULL DEFAULT 5000,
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


-- 4. MANUAL & CASH PAYMENT SUPPORT
ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'mpesa';
ALTER TABLE payments ALTER COLUMN checkout_request_id DROP NOT NULL;

-- Function: Activate existing user when they pay cash
CREATE OR REPLACE FUNCTION activate_cash_user(
  identifier TEXT,
  amount_paid NUMERIC DEFAULT 5000,
  admin_note TEXT DEFAULT 'Paid in cash'
)
RETURNS TABLE (
  user_id UUID,
  username TEXT,
  phone TEXT,
  email TEXT,
  new_status TEXT,
  payment_recorded BOOLEAN
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_username TEXT;
  v_phone TEXT;
  v_email TEXT;
BEGIN
  SELECT id, users.username, users.phone, users.email
    INTO v_user_id, v_username, v_phone, v_email
    FROM users
   WHERE users.phone = identifier 
      OR users.email = identifier 
      OR users.username = identifier
   LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User "%" not found.', identifier;
  END IF;

  UPDATE users SET status = 'active' WHERE id = v_user_id;

  INSERT INTO payments (
    checkout_request_id, phone, amount, status, user_id, payment_method, error_message
  ) VALUES (
    'CASH_' || to_char(now(), 'YYYYMMDD_HH24MISS'),
    COALESCE(v_phone, identifier),
    amount_paid,
    'confirmed',
    v_user_id,
    'cash',
    admin_note
  );

  RETURN QUERY SELECT v_user_id, v_username, v_phone, v_email, 'active'::TEXT, TRUE;
END;
$$;
