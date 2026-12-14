-- =====================================================================
-- Lock down users/payments.
-- The old policies used USING (true) with no role, which applies to every
-- role including the public anon key. Drop them: the server uses the
-- service_role key, which bypasses RLS, so anon gets no access at all.
-- =====================================================================
DROP POLICY IF EXISTS "Service role full access on users" ON users;
DROP POLICY IF EXISTS "Service role full access on payments" ON payments;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Existing rows hold plaintext passwords from the old flow. They can no longer log in
-- (the app now verifies scrypt hashes). Users must re-register, or you can reset them.
-- To see how many are affected:
--   SELECT count(*) FROM users WHERE password_hash NOT LIKE 'scrypt$%';
