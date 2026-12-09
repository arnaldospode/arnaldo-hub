import type { User } from "@supabase/supabase-js";

export function hasHubAccess(user: User | null): user is User {
  return user?.app_metadata?.hub_access === true && !user.is_anonymous;
}
