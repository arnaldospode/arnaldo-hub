import { WorkspaceShell } from "@/components/workspace-shell";
import { requireUser } from "@/lib/auth";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const email = user.email ?? "";
  const metadataName: unknown = user.user_metadata?.full_name;
  const name = (typeof metadataName === "string" && metadataName.trim()) || email.split("@")[0] || "Minha conta";

  return <WorkspaceShell email={email} name={name}>{children}</WorkspaceShell>;
}
