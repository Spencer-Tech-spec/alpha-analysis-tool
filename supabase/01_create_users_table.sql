-- ============================================
-- Table: users
-- Description: Stores AlphaDollars user accounts.
-- Users are created either via:
--   1. Manual registration (Sign Up form) → status: 'pending_payment'
--   2. Automated M-Pesa callback flow    → status: 'active'
-- ============================================

CREATE TABLE IF NOT EXISTS users (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  username    TEXT NOT NULL UNIQUE,
  name        TEXT,
  email       TEXT UNIQUE,
  phone       TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending_payment'
                CHECK (status IN ('pending_payment', 'active', 'suspended')),
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- Index for fast login lookups (username + password)
CREATE INDEX IF NOT EXISTS idx_users_username ON users (username);

-- Index for phone lookups (used in M-Pesa flow)
CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone);
