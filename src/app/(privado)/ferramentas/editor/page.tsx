import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Palette } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { tools } from "@/modules/tools";

export const metadata: Metadata = { title: "Editor de artes" };

export default async function EditorPage() {
  await requireUser();
  const { title, description, status } = tools.editor;

  return (
    <section className="editor-page">
      <Link href="/painel" className="back-link"><ArrowLeft size={16} /> Voltar à visão geral</Link>
      <h1>{title}</h1>
      <p>{description}</p>
      <div className="editor-placeholder">
        <span className="section-icon"><Palette size={24} /></span>
        <h2>{status}</h2>
        <p>O editor de artes ficará disponível aqui após a integração do arquivo HTML.</p>
      </div>
    </section>
  );
}
