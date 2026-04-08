/**
 * Conditionally adds user_id to an insert payload.
 * Works with both pre-migration (no user_id column) and post-migration schemas.
 */
export function withUserId<T extends Record<string, unknown>>(
  data: T,
  userId: string | null | undefined
): T {
  if (userId) {
    return { ...data, user_id: userId };
  }
  return data;
}
