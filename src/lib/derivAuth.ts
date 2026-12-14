"use client";

/**
 * Deriv API token verification.
 * The token goes straight from the browser to Deriv's WebSocket (`authorize`) and is kept
 * only in sessionStorage for this tab. It is never sent to or stored on our server.
 */

const APP_ID = process.env.NEXT_PUBLIC_DERIV_APP_ID || 1089;
const WS_URL = `wss://ws.derivws.com/websockets/v3?app_id=${APP_ID}`;
const STORAGE_KEY = 'alpha_deriv_session';

export interface DerivAccount {
  loginid: string;
  fullname: string;
  currency: string;
  balance: number;
  isVirtual: boolean;
}

export interface DerivSession {
  token: string;
  account: DerivAccount;
}

export function authorizeDerivToken(token: string): Promise<DerivAccount> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let ws: WebSocket;

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws?.close(); } catch { /* ignore */ }
      fn();
    };

    const timer = setTimeout(
      () => finish(() => reject(new Error('Deriv did not respond in time. Check your connection and try again.'))),
      12000
    );

    try {
      ws = new WebSocket(WS_URL);
    } catch {
      clearTimeout(timer);
      reject(new Error('Could not open a connection to Deriv.'));
      return;
    }

    ws.onopen = () => ws.send(JSON.stringify({ authorize: token }));

    ws.onmessage = (msg) => {
      let data;
      try { data = JSON.parse(msg.data); } catch { return; }
      if (data.error) {
        const code = data.error.code;
        const text = code === 'InvalidToken'
          ? 'That token is not valid. Check it and make sure it has not been deleted on Deriv.'
          : data.error.message || 'Deriv rejected the token.';
        finish(() => reject(new Error(text)));
      } else if (data.authorize) {
        const a = data.authorize;
        finish(() => resolve({
          loginid: a.loginid,
          fullname: a.fullname || a.loginid,
          currency: a.currency || 'USD',
          balance: Number(a.balance) || 0,
          isVirtual: !!a.is_virtual,
        }));
      }
    };

    ws.onerror = () => finish(() => reject(new Error('Could not reach Deriv. Check your connection and try again.')));
  });
}

export function loadDerivSession(): DerivSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DerivSession) : null;
  } catch {
    return null;
  }
}

export function saveDerivSession(session: DerivSession) {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session)); } catch { /* storage blocked */ }
}

export function clearDerivSession() {
  try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}
