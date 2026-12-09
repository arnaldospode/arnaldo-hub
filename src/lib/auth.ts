import { cache } from "react";
import { redirect } from "next/navigation";
import { hasHubAccess } from "./access";
import { createSupabase } from "./supabase/server";

export const getUser = cache(async () => {
  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.getUser();
  return error || !hasHubAccess(data.user) ? null : data.user;
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}
