'use server';

import { createNextServerClient } from '@AutoDM/db';
import { cookies } from 'next/headers';

export async function signInWithMagicLink(email: string) {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Must match the callback route
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}
