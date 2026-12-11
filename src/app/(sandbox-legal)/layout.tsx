import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sandboxLegalPagesEnabled } from "@/modules/billing/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function SandboxLegalLayout({ children }: { children: ReactNode }) {
  if (!sandboxLegalPagesEnabled()) notFound();

  return (
    <main className="mx-auto grid max-w-2xl gap-6 px-6 py-12">
      <p>Fotógrafo Esportivo Hub · Asaas Sandbox</p>
      {children}
      <nav aria-label="Documentos do Sandbox" className="flex flex-wrap gap-4 underline">
        <Link href="/termos-de-uso">Termos de Uso</Link>
        <Link href="/politica-de-privacidade">Política de Privacidade</Link>
        <Link href="/perfil/assinatura">Minha assinatura</Link>
      </nav>
    </main>
  );
}
