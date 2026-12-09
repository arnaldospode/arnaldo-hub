"use client";

import { ArrowLeft, TriangleAlert } from "lucide-react";

export default function ToolError() {
  return (
    <section className="editor-page">
      <a href="/painel" className="back-link">
        <ArrowLeft size={16} /> Voltar ao painel
      </a>
      <h1>Ferramenta indisponível</h1>
      <div className="editor-placeholder">
        <span className="section-icon"><TriangleAlert size={24} aria-hidden="true" /></span>
        <h2>Não foi possível carregar esta ferramenta.</h2>
        <p>Tente novamente ou volte ao painel para acessar as outras ferramentas.</p>
        <button type="button" className="primary-button px-5" onClick={() => window.location.reload()}>
          Tentar novamente
        </button>
      </div>
    </section>
  );
}
