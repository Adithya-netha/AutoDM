import { createNextServerClient } from '@AutoDM/db';
import { getSafeCanonicalUrl } from '@/lib/safe-url';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  await supabase.auth.signOut();

  return NextResponse.redirect(getSafeCanonicalUrl('/', request), { status: 303 });
}

