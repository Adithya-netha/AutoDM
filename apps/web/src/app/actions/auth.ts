'use server';

import { createNextServerClient } from '@AutoDM/db';
import { cookies } from 'next/headers';

export async function signInWithMagicLink(email: string) {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export async function signInWithPassword(email: string, password: string) {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export async function signUpWithPassword(email: string, password: string) {
  const cookieStore = await cookies();
  const supabase = createNextServerClient(cookieStore);

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

