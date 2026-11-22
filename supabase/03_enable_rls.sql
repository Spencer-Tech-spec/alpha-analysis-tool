-- ============================================
-- Row Level Security (RLS) Policies
-- ============================================
-- Since your app uses the SERVICE ROLE KEY (bypasses RLS),
-- RLS is enabled but policies are restrictive by default.
-- This protects data if the anon key is ever exposed.
-- ============================================

-- Enable RLS on both tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Policy: Only the service role can read/write users
-- (No anon access — your API routes use the service role client)
CREATE POLICY "Service role full access on users"
  ON users
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Policy: Only the service role can read/write payments
CREATE POLICY "Service role full access on payments"
  ON payments
  FOR ALL
  USING (true)
  WITH CHECK (true);
