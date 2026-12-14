"use client";

/**
 * Deriv API token verification (new Deriv API, developers.deriv.com).
 *
 * The user pastes a Personal Access Token (starts with `pat_`). We verify it by listing the
 * Options accounts over REST with `Authorization: Bearer <pat>` + `Deriv-App-ID`.
 * The token goes straight from the browser to Deriv and is kept only in sessionStorage for
 * this tab. It is never sent to or stored on our server.
 *
 * NOTE: the PAT type App ID must be registered at developers.deriv.com. Legacy app ids
 * (e.g. 1089) do not work with the new API.
 */

export const DERIV_APP_ID =
  process.env.NEXT_PUBLIC_DERIV_APP_ID || '019e476a-63b7-71e0-8bdd-71bfb349156e';
const API_BASE = 'https://api.derivws.com';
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

/* eslint-disable @typescript-eslint/no-explicit-any */
function pickAccounts(body: any): any[] {
  const d = body?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.accounts)) return d.accounts;
  if (Array.isArray(body?.accounts)) return body.accounts;
  return [];
}

function toAccount(a: any): DerivAccount {
  const id = String(a.account_id ?? a.loginid ?? a.id ?? 'Deriv');
  const type = String(a.account_type ?? a.type ?? '').toLowerCase();
  const isVirtual =
    type === 'demo' || type === 'virtual' || a.is_virtual === true || a.is_virtual === 1 || /^VR/i.test(id) || /^DOT/i.test(id);
  return {
    loginid: id,
    fullname: a.fullname || a.nickname || id,
    currency: a.currency || 'USD',
    balance: Number(a.balance) || 0,
    isVirtual,
  };
}

export async function authorizeDerivToken(token: string): Promise<DerivAccount> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/trading/v1/options/accounts`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Deriv-App-ID': DERIV_APP_ID,
      },
      signal: controller.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new Error('Deriv did not respond in time. Check your connection and try again.');
    }
    console.error('[Deriv] Request failed (network or CORS):', e);
    throw new Error('Could not reach Deriv. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }

  let body: any = null;
  try { body = await res.json(); } catch { /* non-JSON body */ }

  if (!res.ok) {
    console.error('[Deriv] accounts error', res.status, body);
    if (res.status === 401) {
      throw new Error('Deriv rejected this token or app ID. Make sure the token is active and was created for the same Deriv app.');
    }
    if (res.status === 403) {
      throw new Error('This token lacks permission. Create a new token with the Read and Trade scopes.');
    }
    throw new Error(body?.errors?.[0]?.message || `Deriv returned an error (${res.status}).`);
  }

  const list = pickAccounts(body);
  if (list.length === 0) {
    console.error('[Deriv] No accounts in response', body);
    throw new Error('Token accepted, but no Deriv accounts were found on it.');
  }

  // Prefer a real account if there is one, otherwise the first (demo)
  const mapped = list.map(toAccount);
  return mapped.find((a) => !a.isVirtual) ?? mapped[0];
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
