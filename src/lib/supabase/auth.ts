import { createClient } from "./server";

/**
 * Get the current authenticated user's ID, or null if not authenticated.
 * Returns null gracefully to support pre-migration (no auth) mode.
 */
export async function requireUserId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Get the current authenticated user, or null if not logged in.
 */
export async function getUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}
