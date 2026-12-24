import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { tools } from "@/modules/tools";

export const metadata: Metadata = { title: tools.editor.title };

export default async function EditorPage() {
  await requireUser();
  const { href } = tools.editor;

  return (
    <section className="editor-page">
      <Link href="/ferramentas/editor" className="back-link"><ArrowLeft size={16} /> Voltar ao Editor de Artes</Link>
      <h1>Editor de Stories original</h1>
      <iframe
        className="mt-4 block h-[max(30rem,calc(100dvh-15rem))] w-full rounded-xl border border-[var(--line)]"
        title="Editor de Stories — Studio Arnaldo Spode"
        src={`${href}/documento`}
        sandbox="allow-scripts allow-downloads"
        referrerPolicy="no-referrer"
      />
    </section>
  );
}
