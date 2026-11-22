import { NextRequest, NextResponse } from 'next/server';
import { createAccount } from '@/lib/accountService';
import { sendWhatsAppCredentials } from '@/lib/whatsapp';
import { supabase } from '@/lib/supabase';

/**
 * POST /api/mpesa/callback
 * Handles asynchronous payment completion callbacks from Pay Hero Kenya or Safaricom Daraja.
 */
export async function POST(req: NextRequest) {
  try {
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

    // Fetch the pending session from Supabase
    let { data: paymentSession, error: fetchError } = await supabase
      .from('payments')
      .select('*')
      .eq('checkout_request_id', checkoutRequestId)
      .maybeSingle();

    // Fallback: If checkout_request_id didn't match directly, try by external reference or phone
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
      console.warn(`[Callback] No pending payment record found for: ${checkoutRequestId}`);
      return NextResponse.json({ message: 'Session not found' }, { status: 404 });
    }

    // If already confirmed, don't recreate account
    if (paymentSession.status === 'confirmed') {
      console.log(`[Callback] Payment already confirmed for session ${paymentSession.id}`);
      return NextResponse.json({ message: 'Already processed' });
    }

    if (!isSuccess) {
      // Payment failed or was cancelled
      await supabase
        .from('payments')
        .update({ status: 'failed', error_message: resultDesc })
        .eq('id', paymentSession.id);

      console.log(`[Callback] Payment failed for ${paymentSession.phone}: ${resultDesc}`);
      return NextResponse.json({ message: 'Payment failure recorded.' });
    }

    // ✅ Payment confirmed — run automated fulfillment flow
    console.log(`[Callback] Payment confirmed for ${paymentSession.phone}`);

    // Step 1: Create account credentials
    const credentials = createAccount();

    // Step 2: Save the user to Supabase
    const { data: user, error: userError } = await supabase
      .from('users')
      .insert({
        username: credentials.username,
        password_hash: credentials.password,
        phone: paymentSession.phone,
        status: 'active',
      })
      .select()
      .single();

    if (userError || !user) {
      console.error('[Callback] Failed to insert user into DB', userError);
      return NextResponse.json({ message: 'Failed to create user record.' }, { status: 500 });
    }

    // Step 3: Link payment to user and mark as confirmed
    await supabase
      .from('payments')
      .update({ status: 'confirmed', user_id: user.id })
      .eq('id', paymentSession.id);

    // Step 4: Send credentials via WhatsApp
    try {
      await sendWhatsAppCredentials(paymentSession.phone, credentials);
    } catch (whatsappError) {
      console.error('[Callback] WhatsApp notification failed:', whatsappError);
    }

    console.log(`[Callback] Flow complete for ${paymentSession.phone} → ${credentials.username}`);

    return NextResponse.json({
      status: 'success',
      message: 'Account created and credentials sent.',
    });
  } catch (error: unknown) {
    console.error('[Callback Error]', error);
    return NextResponse.json({ message: 'Internal error' }, { status: 500 });
  }
}
