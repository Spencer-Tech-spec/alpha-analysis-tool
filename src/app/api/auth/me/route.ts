import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { getSessionUserId } from '@/lib/session';

export async function GET(req: NextRequest) {
  const userId = getSessionUserId(req);
  if (!userId) return NextResponse.json({ user: null }, { status: 401 });

  const { data: user } = await supabase
    .from('users')
    .select('id, name, email, status')
    .eq('id', userId)
    .maybeSingle();

  if (!user || user.status === 'suspended') return NextResponse.json({ user: null }, { status: 401 });
  return NextResponse.json({ user });
}
