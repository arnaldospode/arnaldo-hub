import { cache } from "react";
import { redirect } from "next/navigation";
import { paymentPath, signupEnabled } from "@/modules/billing/config";
import { hasHubAccess } from "./access";
import { createSupabase } from "./supabase/server";

type Access = { account: boolean; access: boolean; privileged?: boolean; paid?: boolean; trialEndsAt?: string | null };

export async function resolveAccount(supabase: Awaited<ReturnType<typeof createSupabase>>, user: NonNullable<Awaited<ReturnType<typeof supabase.auth.getUser>>["data"]["user"]>) {
  if (user.is_anonymous) return null;
  if (!signupEnabled) {
    return hasHubAccess(user) ? { user, state: { account: true, access: true, privileged: true } as Access } : null;
  }
  const { data, error } = await supabase.rpc("hub_account_access");
  if (error) return null;
  const state = data as Access | null;
  return state?.account === true ? { user, state } : null;
}

export const getAccount = cache(async () => {
  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.getUser();
  return error || !data.user ? null : resolveAccount(supabase, data.user);
});

export const getUser = cache(async () => {
  const account = await getAccount();
  return account?.state.access === true ? account.user : null;
});

export async function requireAccount() {
  const account = await getAccount();
  if (!account) redirect("/login");
  return account;
}

export async function requireUser() {
  const account = await requireAccount();
  if (!account.state.access) redirect(paymentPath);
  return account.user;
}
