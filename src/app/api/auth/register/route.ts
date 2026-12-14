import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { hashPassword } from '@/lib/password';
import { setSessionCookie } from '@/lib/session';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (!name || !phone || !email || !password) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }

    const baseUsername = name.split(' ')[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'trader';
    const username = `${baseUsername}${Math.floor(1000 + Math.random() * 9000)}`;

    const { data: user, error } = await supabase
      .from('users')
      .insert({
        username,
        name,
        email,
        phone,
        password_hash: await hashPassword(password),
        status: 'pending_payment',
      })
      .select('id, name, email, status')
      .single();

    if (error) {
      console.error('[Register Error]', error);
      if (error.code === '23505') {
        if (error.message.includes('email')) {
          return NextResponse.json({ error: 'Email is already registered. Try signing in.' }, { status: 409 });
        }
        if (error.message.includes('phone')) {
          return NextResponse.json({ error: 'Phone number is already registered. Try signing in.' }, { status: 409 });
        }
      }
      return NextResponse.json({ error: 'Failed to create account. Please try again.' }, { status: 500 });
    }

    const res = NextResponse.json({ message: 'Registration successful', user });
    setSessionCookie(res, user.id);
    return res;
  } catch (error) {
    console.error('[Register Error]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
