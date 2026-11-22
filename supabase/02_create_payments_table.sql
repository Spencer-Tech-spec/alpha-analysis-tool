-- ============================================
-- Table: payments
-- Description: Tracks M-Pesa STK push payment sessions.
-- A payment is created when the user initiates an STK push,
-- and updated by the Safaricom callback when payment completes.
-- ============================================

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

-- Index for fast lookup by checkout_request_id (used in callback & status polling)
CREATE INDEX IF NOT EXISTS idx_payments_checkout_request_id ON payments (checkout_request_id);

-- Index for looking up payments by phone
CREATE INDEX IF NOT EXISTS idx_payments_phone ON payments (phone);
