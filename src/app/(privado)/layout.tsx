import { WorkspaceShell } from "@/components/workspace-shell";
import { requireUser } from "@/lib/auth";
import { accountName, readProfile } from "@/modules/profile/data";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const email = user.email ?? "";
  const { profile } = await readProfile(user.id);

  return <WorkspaceShell email={email} name={accountName(user,profile)} avatar={profile?.avatar_id}>{children}</WorkspaceShell>;
}
