import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { supabase } from '@/lib/supabase';
import { hashPassword, verifyPassword } from '@/lib/password';
import { setSessionCookie } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const identifier = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (!identifier || !password) {
      return NextResponse.json({ error: 'Email/username and password are required' }, { status: 400 });
    }

    const column = identifier.includes('@') ? 'email' : 'username';
    const { data: user } = await supabase
      .from('users')
      .select('id, name, email, status, password_hash')
      .eq(column, identifier)
      .maybeSingle();

    let valid = false;
    let needsHashUpgrade = false;
    if (user?.password_hash) {
      if (user.password_hash.startsWith('scrypt$')) {
        valid = await verifyPassword(password, user.password_hash);
      } else {
        // Legacy plaintext password compatibility: verify safely and upgrade to scrypt$
        const a = Buffer.from(password);
        const b = Buffer.from(user.password_hash);
        valid = a.length === b.length && timingSafeEqual(a, b);
        needsHashUpgrade = valid;
      }
    }

    if (!user || !valid) {
      return NextResponse.json({ error: 'Invalid email/username or password' }, { status: 401 });
    }
    if (user.status === 'suspended') {
      return NextResponse.json({ error: 'Account is suspended' }, { status: 403 });
    }

    if (needsHashUpgrade) {
      const upgraded = await hashPassword(password);
      await supabase.from('users').update({ password_hash: upgraded }).eq('id', user.id);
    }

    // pending_payment users are signed in but only get the payment screen
    // until the payment callback marks them active. Logging in never activates.
    const res = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, status: user.status },
    });
    setSessionCookie(res, user.id);
    return res;
  } catch (error) {
    console.error('[Login Error]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
