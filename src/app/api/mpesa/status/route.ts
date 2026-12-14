import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { getSessionUserId } from '@/lib/session';

/**
 * GET /api/mpesa/status?checkoutRequestId=XXX
 * Polled by the payment screen. Only the user who started the payment can read it.
 */
export async function GET(req: NextRequest) {
  const userId = getSessionUserId(req);
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const checkoutRequestId = req.nextUrl.searchParams.get('checkoutRequestId');
  if (!checkoutRequestId) {
    return NextResponse.json({ error: 'checkoutRequestId is required' }, { status: 400 });
  }

  const { data: payment } = await supabase
    .from('payments')
    .select('status, error_message')
    .eq('checkout_request_id', checkoutRequestId)
    .eq('user_id', userId)
    .maybeSingle();

  if (!payment) return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  return NextResponse.json({ status: payment.status, errorMessage: payment.error_message });
}
