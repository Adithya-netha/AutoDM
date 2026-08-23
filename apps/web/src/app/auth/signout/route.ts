import { createNextServerClient } from '@AutoDM/db';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  await supabase.auth.signOut();

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.url;
  return NextResponse.redirect(new URL('/', baseUrl), { status: 303 });
}

