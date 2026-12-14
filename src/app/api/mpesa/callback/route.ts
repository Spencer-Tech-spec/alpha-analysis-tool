import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { supabase } from '@/lib/supabase';

function secretMatches(provided: string | null): boolean {
  const expected = process.env.MPESA_CALLBACK_SECRET;
  if (!expected || !provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * POST /api/mpesa/callback
 * Payment completion callback from Pay Hero Kenya or Safaricom Daraja.
 * The callback URL we hand the provider carries ?secret=MPESA_CALLBACK_SECRET;
 * anything without it is rejected, so a forged "success" can't activate an account.
 */
export async function POST(req: NextRequest) {
  try {
    if (!secretMatches(req.nextUrl.searchParams.get('secret'))) {
      console.warn('[Callback] Rejected: missing or invalid secret');
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    console.log('[Payment Callback] Received payload:', JSON.stringify(body));

    // Handle Safaricom Daraja nested structure or Pay Hero structure
    const stk = body?.Body?.stkCallback;
    const responseObj = body?.response || body;

    const checkoutRequestId =
      stk?.CheckoutRequestID ||
      responseObj?.CheckoutRequestID ||
      responseObj?.checkout_request_id ||
      responseObj?.reference ||
      responseObj?.ExternalReference ||
      responseObj?.external_reference;

    if (!checkoutRequestId) {
      console.warn('[Callback] No transaction ID or reference found in payload');
      return NextResponse.json({ message: 'Invalid callback body' }, { status: 400 });
    }

    // Determine success
    let isSuccess = false;
    let resultDesc = 'Payment completed';

    if (stk) {
      isSuccess = stk.ResultCode === 0;
      resultDesc = stk.ResultDesc || (isSuccess ? 'Success' : 'Failed');
    } else {
      const statusStr = String(
        responseObj?.Status || responseObj?.status || ''
      ).toLowerCase();
      const resultCode = responseObj?.ResultCode ?? responseObj?.result_code;

      isSuccess =
        statusStr === 'success' ||
        statusStr === 'completed' ||
        statusStr === 'confirmed' ||
        resultCode === 0 ||
        responseObj?.success === true;

      resultDesc =
        responseObj?.ResultDesc ||
        responseObj?.result_desc ||
        responseObj?.message ||
        (isSuccess ? 'Payment Confirmed' : 'Payment Failed');
    }

    // Fetch the pending payment (created by /api/mpesa/stk-push, so it already belongs to a user)
    let { data: paymentSession } = await supabase
      .from('payments')
      .select('*')
      .eq('checkout_request_id', checkoutRequestId)
      .maybeSingle();

    if (!paymentSession && (responseObj?.ExternalReference || responseObj?.external_reference)) {
      const extRef = responseObj?.ExternalReference || responseObj?.external_reference;
      const { data: byExtRef } = await supabase
        .from('payments')
        .select('*')
        .eq('checkout_request_id', extRef)
        .maybeSingle();
      if (byExtRef) paymentSession = byExtRef;
    }

    if (!paymentSession) {
      console.warn(`[Callback] No payment record found for: ${checkoutRequestId}`);
      return NextResponse.json({ message: 'Session not found' }, { status: 404 });
    }

    if (paymentSession.status === 'confirmed') {
      return NextResponse.json({ message: 'Already processed' });
    }

    if (!isSuccess) {
      await supabase
        .from('payments')
        .update({ status: 'failed', error_message: resultDesc })
        .eq('id', paymentSession.id);
      return NextResponse.json({ message: 'Payment failure recorded.' });
    }

    // Guard against underpayment when the provider reports the paid amount.
    const metaAmount = stk?.CallbackMetadata?.Item?.find((i: { Name: string }) => i.Name === 'Amount')?.Value;
    const paidAmount = Number(metaAmount ?? responseObj?.Amount ?? responseObj?.amount);
    if (Number.isFinite(paidAmount) && paidAmount < Number(paymentSession.amount)) {
      await supabase
        .from('payments')
        .update({ status: 'failed', error_message: `Amount paid (${paidAmount}) is less than required` })
        .eq('id', paymentSession.id);
      return NextResponse.json({ message: 'Underpayment recorded.' });
    }

    // Mark confirmed only if still pending, so duplicate callbacks can't double-process.
    const { data: claimed } = await supabase
      .from('payments')
      .update({ status: 'confirmed' })
      .eq('id', paymentSession.id)
      .eq('status', 'pending')
      .select('id');
    if (!claimed || claimed.length === 0) {
      return NextResponse.json({ message: 'Already processed' });
    }

    if (paymentSession.user_id) {
      const { error: activateError } = await supabase
        .from('users')
        .update({ status: 'active' })
        .eq('id', paymentSession.user_id)
        .neq('status', 'suspended');
      if (activateError) {
        console.error('[Callback] Failed to activate user', activateError);
        return NextResponse.json({ message: 'Failed to activate user.' }, { status: 500 });
      }
    }

    console.log(`[Callback] Payment confirmed, user ${paymentSession.user_id} activated`);
    return NextResponse.json({ status: 'success', message: 'Payment confirmed. Account activated.' });
  } catch (error: unknown) {
    console.error('[Callback Error]', error);
    return NextResponse.json({ message: 'Internal error' }, { status: 500 });
  }
}
