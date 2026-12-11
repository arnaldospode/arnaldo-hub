import "server-only";
import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createSupabase } from "@/lib/supabase/server";
import type { Profile } from "./model";

export const readProfile = cache(async (userId: string) => {
  const db = await createSupabase();
  const { data, error } = await db.from("hub_profiles")
    .select("full_name,business_name,contact_email,phone,city,state,instagram,website,bio,avatar_id,revision")
    .eq("user_id", userId).maybeSingle<Profile>();
  return { profile: data, unavailable: Boolean(error) };
});

export function accountName(user: User, profile: Profile | null) {
  const current = user.user_metadata?.full_name;
  return profile?.full_name || (typeof current === "string" && current.trim()) || user.email?.split("@")[0] || "Minha conta";
}
