# AlphaDollars: Deriv digit analysis tool

Next.js 16 + Supabase. Access flow:

1. **Connect Deriv**: the user must enter a valid Deriv API token. It is verified live with Deriv (`authorize`) and kept only in `sessionStorage`; it is never sent to our server.
2. **Create account / sign in**: email + password (scrypt-hashed). A signed, httpOnly cookie holds the session.
3. **Pay $80**: one-time M-Pesa STK push, charged in KES (`$80 × NEXT_PUBLIC_USD_KES_RATE`). The payment callback activates the account.
4. **Tool**: dashboard and analysis views.

## Setup
```bash
cp .env.example .env.local   # fill in values
npm install
npm run dev
```
Run the SQL in `supabase/` (`full_schema.sql`, then `04_fix_rls.sql`).

Set the PayHero/Daraja callback to `APP_URL/api/mpesa/callback` and set `MPESA_CALLBACK_SECRET`; the app appends it as `?secret=…` and rejects callbacks without it.

## Notes
- The Deriv-token gate and the tool UI are client-side. Payment status and sessions are enforced server-side, but the analysis code itself ships to the browser.
- Theme tokens live at the top of `src/app/globals.css`.
