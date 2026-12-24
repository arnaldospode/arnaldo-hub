import Link from "next/link";
import { redirect } from "next/navigation";
import { gateway } from "@/modules/billing/server";
import { trialDaysLeft } from "@/modules/billing/model";
import { WorkspaceShell } from "@/components/workspace-shell";
import { requireAccount } from "@/lib/auth";
import { accountName, readProfile } from "@/modules/profile/data";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const { user, state } = await requireAccount();
  if (!state.access) redirect("/assinatura");
  const days = state.trialEndsAt ? trialDaysLeft(state.trialEndsAt) : 0;
  const email = user.email ?? "";
  const { profile } = await readProfile(user.id);

  return <WorkspaceShell email={email} name={accountName(user,profile)} avatar={profile?.avatar_id}>{days > 0 && !state.paid && !state.privileged && <aside className="trial-notice" aria-label="Período gratuito">
    <span>{days === 1 ? "Seu teste gratuito termina em até 1 dia." : days <= 3 ? `Seu teste gratuito termina em ${days} dias.` : `${days} dias de teste restantes`}</span>
    <Link href="/assinatura">{gateway() ? "Assinar agora" : "Ver meu período de teste"}</Link>
  </aside>}{children}</WorkspaceShell>;
}
