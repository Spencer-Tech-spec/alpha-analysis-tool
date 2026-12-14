import { NextRequest, NextResponse } from 'next/server';
import { initiateStkPush, formatPhone } from '@/lib/mpesa';
import { supabase } from '@/lib/supabase';
import { getSessionUserId } from '@/lib/session';
import { PRICE_KES } from '@/lib/pricing';

/**
 * POST /api/mpesa/stk-push
 * Body: { phone: "0712345678" }
 * Requires a signed-in user. Sends an STK push for the $80 access fee (in KES)
 * and records a pending payment linked to that user.
 */
export async function POST(req: NextRequest) {
  try {
    const userId = getSessionUserId(req);
    if (!userId) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });

    if (!process.env.MPESA_CALLBACK_SECRET) {
      console.error('[STK Push] MPESA_CALLBACK_SECRET is not set');
      return NextResponse.json({ error: 'Payments are not configured yet.' }, { status: 503 });
    }

    const { data: user } = await supabase.from('users').select('id, status').eq('id', userId).maybeSingle();
    if (!user) return NextResponse.json({ error: 'Account not found.' }, { status: 401 });
    if (user.status === 'active') return NextResponse.json({ error: 'Your account is already active.' }, { status: 409 });
    if (user.status === 'suspended') return NextResponse.json({ error: 'Account is suspended.' }, { status: 403 });

    const { phone } = await req.json();
    if (!phone || typeof phone !== 'string') {
      return NextResponse.json({ error: 'Phone number is required.' }, { status: 400 });
    }

    const result = await initiateStkPush(phone, PRICE_KES);
    if (result.ResponseCode !== '0' && result.success !== true) {
      return NextResponse.json({ error: result.ResponseDescription || 'STK push failed.' }, { status: 502 });
    }

    const { error: dbError } = await supabase.from('payments').insert({
      checkout_request_id: result.CheckoutRequestID,
      phone: formatPhone(phone),
      amount: PRICE_KES,
      status: 'pending',
      user_id: user.id,
    });
    if (dbError) {
      console.error('[Supabase Insert Error]', dbError);
      return NextResponse.json({ error: 'Database error storing payment.' }, { status: 500 });
    }

    return NextResponse.json({ checkoutRequestId: result.CheckoutRequestID, message: result.CustomerMessage });
  } catch (error: unknown) {
    console.error('[STK Push Error]', error);
    return NextResponse.json({ error: 'Could not start the payment. Please try again.' }, { status: 500 });
  }
}
