-- =====================================================================
-- Manual & Cash Payments Support for AlphaDollars
-- Run this in your Supabase Dashboard -> SQL Editor
-- =====================================================================

-- 1. Ensure payments table supports manual/cash entries comfortably:
-- Add payment_method column (e.g. 'mpesa', 'cash', 'bank_transfer', 'crypto')
ALTER TABLE payments 
  ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'mpesa';

-- Allow checkout_request_id to auto-generate for cash/manual payments
ALTER TABLE payments 
  ALTER COLUMN checkout_request_id SET DEFAULT 'CASH_' || substr(md5(random()::text), 1, 10);

-- Make checkout_request_id nullable if needed
ALTER TABLE payments 
  ALTER COLUMN checkout_request_id DROP NOT NULL;


-- =====================================================================
-- 2. HELPER FUNCTION: activate_cash_user()
-- One-command activation for anyone who pays via cash/manual payment.
--
-- Usage Example:
--   SELECT activate_cash_user('0706656544', 3000, 'Paid in cash');
--   SELECT activate_cash_user('muneneoscar599@gmail.com', 3000, 'Cash');
--   SELECT activate_cash_user('trader_a3f2k', 3000, 'Cash');
-- =====================================================================

CREATE OR REPLACE FUNCTION activate_cash_user(
  identifier TEXT,              -- phone number, email, or username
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
  -- Find the user by phone, email, or username
  SELECT id, users.username, users.phone, users.email
    INTO v_user_id, v_username, v_phone, v_email
    FROM users
   WHERE users.phone = identifier 
      OR users.email = identifier 
      OR users.username = identifier
   LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User with identifier "%" not found in users table.', identifier;
  END IF;

  -- 1. Update user to active
  UPDATE users 
     SET status = 'active'
   WHERE id = v_user_id;

  -- 2. Record the cash payment in the payments table
  INSERT INTO payments (
    checkout_request_id,
    phone,
    amount,
    status,
    user_id,
    payment_method,
    error_message
  ) VALUES (
    'CASH_' || to_char(now(), 'YYYYMMDD_HH24MISS') || '_' || substr(md5(random()::text), 1, 4),
    COALESCE(v_phone, identifier),
    amount_paid,
    'confirmed',
    v_user_id,
    'cash',
    admin_note
  );

  -- Return summary
  RETURN QUERY SELECT v_user_id, v_username, v_phone, v_email, 'active'::TEXT, TRUE;
END;
$$;


-- =====================================================================
-- 3. HELPER FUNCTION: create_and_activate_cash_user()
-- If someone pays in cash before even registering on the website,
-- run this to create their account and activate it in one step:
--
-- Usage Example:
--   SELECT create_and_activate_cash_user('john_doe', 'Password123!', '0712345678', 'john@gmail.com', 5000);
-- =====================================================================

CREATE OR REPLACE FUNCTION create_and_activate_cash_user(
  p_username TEXT,
  p_password TEXT,
  p_phone TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_amount NUMERIC DEFAULT 5000,
  p_note TEXT DEFAULT 'Cash payment'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_user_id UUID;
BEGIN
  -- Insert active user
  INSERT INTO users (username, password_hash, phone, email, status)
  VALUES (p_username, p_password, p_phone, p_email, 'active')
  RETURNING id INTO new_user_id;

  -- Record payment
  INSERT INTO payments (
    checkout_request_id,
    phone,
    amount,
    status,
    user_id,
    payment_method,
    error_message
  ) VALUES (
    'CASH_' || to_char(now(), 'YYYYMMDD_HH24MISS'),
    COALESCE(p_phone, 'CASH_CLIENT'),
    p_amount,
    'confirmed',
    new_user_id,
    'cash',
    p_note
  );

  RETURN new_user_id;
END;
$$;
