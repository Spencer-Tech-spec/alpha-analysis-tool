import axios from 'axios';

const {
  PAYHERO_API_USERNAME,
  PAYHERO_API_PASSWORD,
  PAYHERO_CHANNEL_ID,
  PAYHERO_AUTH_TOKEN,
  MPESA_CONSUMER_KEY,
  MPESA_CONSUMER_SECRET,
  MPESA_SHORTCODE,
  MPESA_PASSKEY,
  MPESA_CALLBACK_URL,
  MPESA_CALLBACK_SECRET,
  APP_URL,
} = process.env;

const PAYHERO_ENDPOINT = 'https://backend.payhero.co.ke/api/v2/payments';
const DARAJA_BASE = 'https://sandbox.safaricom.co.ke';

/** Formats phone number to 07XXXXXXXX or 254XXXXXXXX */
export function formatPhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('0')) return `254${cleaned.slice(1)}`;
  if (cleaned.startsWith('+')) return cleaned.slice(1);
  return cleaned;
}

export interface StkPushResult {
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
  MerchantRequestID?: string;
  success?: boolean;
}

/**
 * Initiates an M-Pesa STK Push via Pay Hero Kenya.
 * Automatically falls back to Safaricom Daraja if Pay Hero is not configured.
 */
export async function initiateStkPush(phone: string, amountKes: number): Promise<StkPushResult> {
  const formattedPhone = formatPhone(phone);
  const amount = String(amountKes);
  const baseCallback =
    MPESA_CALLBACK_URL ||
    `${APP_URL || 'https://alpha-analysis-tool.vercel.app'}/api/mpesa/callback`;
  // The callback endpoint rejects requests without this secret, so nobody can forge a "paid" call.
  const callbackUrl = `${baseCallback}${baseCallback.includes('?') ? '&' : '?'}secret=${encodeURIComponent(MPESA_CALLBACK_SECRET || '')}`;

  // === 1. PAY HERO KENYA INTEGRATION ===
  if (PAYHERO_AUTH_TOKEN || (PAYHERO_API_USERNAME && PAYHERO_API_PASSWORD)) {
    const authHeader =
      PAYHERO_AUTH_TOKEN ||
      `Basic ${Buffer.from(`${PAYHERO_API_USERNAME}:${PAYHERO_API_PASSWORD}`).toString('base64')}`;
    const channelId = parseInt(PAYHERO_CHANNEL_ID || '12481', 10);
    const externalRef = `alpha_${Date.now()}`;

    const payload = {
      amount: parseFloat(amount),
      phone_number: formattedPhone,
      channel_id: channelId,
      provider: 'm-pesa',
      external_reference: externalRef,
      customer_name: 'Alpha Trader',
      callback_url: callbackUrl,
    };

    console.log('[PayHero] Initiating STK Push:', {
      phone: formattedPhone,
      amount,
      channelId,
      callbackUrl,
    });

    const response = await axios.post(PAYHERO_ENDPOINT, payload, {
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    });

    const data = response.data;
    console.log('[PayHero] Response:', data);

    const checkoutId = data.CheckoutRequestID || data.reference || externalRef;

    return {
      CheckoutRequestID: String(checkoutId),
      ResponseCode: data.success ? '0' : '1',
      ResponseDescription: data.status || data.message || 'Payment request submitted',
      CustomerMessage: 'An M-Pesa STK push has been sent to your phone. Enter your PIN to complete payment.',
      MerchantRequestID: String(data.reference || externalRef),
      success: !!data.success,
    };
  }

  // === 2. SAFARICOM DARAJA FALLBACK ===
  console.log('[M-Pesa] Falling back to Safaricom Daraja');
  const token = await getDarajaToken();
  const timestamp = getTimestamp();
  const password = getLipaNaMpesaPassword(timestamp);

  const darajaPayload = {
    BusinessShortCode: MPESA_SHORTCODE,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: amount,
    PartyA: formattedPhone,
    PartyB: MPESA_SHORTCODE,
    PhoneNumber: formattedPhone,
    CallBackURL: callbackUrl,
    AccountReference: 'AlphaDollars',
    TransactionDesc: 'AlphaDollars Access',
  };

  const { data } = await axios.post(
    `${DARAJA_BASE}/mpesa/stkpush/v1/processrequest`,
    darajaPayload,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  return {
    CheckoutRequestID: data.CheckoutRequestID,
    ResponseCode: data.ResponseCode,
    ResponseDescription: data.ResponseDescription,
    CustomerMessage: data.CustomerMessage,
    MerchantRequestID: data.MerchantRequestID,
    success: data.ResponseCode === '0',
  };
}

async function getDarajaToken(): Promise<string> {
  const credentials = Buffer.from(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`).toString('base64');
  const { data } = await axios.get(`${DARAJA_BASE}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${credentials}` },
  });
  return data.access_token as string;
}

function getTimestamp(): string {
  return new Date()
    .toISOString()
    .replace(/[-:T.Z]/g, '')
    .slice(0, 14);
}

function getLipaNaMpesaPassword(timestamp: string): string {
  return Buffer.from(`${MPESA_SHORTCODE}${MPESA_PASSKEY}${timestamp}`).toString('base64');
}
