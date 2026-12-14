import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { verifyPassword } from '@/lib/password';
import { setSessionCookie } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const { data: user } = await supabase
      .from('users')
      .select('id, name, email, status, password_hash')
      .eq('email', email)
      .maybeSingle();

    // Same message for unknown email and wrong password.
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }
    if (user.status === 'suspended') {
      return NextResponse.json({ error: 'Account is suspended' }, { status: 403 });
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
