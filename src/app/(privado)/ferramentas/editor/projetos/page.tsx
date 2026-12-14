import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MoveUpRight } from "lucide-react";
import { loadStudio } from "@/modules/editor/studio/actions";
import { Studio } from "@/modules/editor/studio/studio";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/instrument-serif/latin-400.css";
import "../studio.css";

export const metadata: Metadata = { title: "Editor de Artes" };

export default async function EditorPage() {
  const data = await loadStudio();

  return (
    <section className="studio-page">
      <div className="studio-header">
        <div><Link href="/ferramentas/editor" className="back-link"><ArrowLeft size={16} /> Voltar à criação rápida</Link><h1>Meus projetos</h1></div>
        <Link className="studio-button" href="/ferramentas/editor/stories">Editor de Stories original <MoveUpRight size={15} /></Link>
      </div>
      {"error" in data ? <p className="form-error" role="alert">{data.error}</p>
        : <Studio initialProjects={data.projects} initialAssets={data.assets} initialIdentity={data.identity} />}
    </section>
  );
}
