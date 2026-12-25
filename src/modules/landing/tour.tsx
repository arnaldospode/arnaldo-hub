"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { startTour } from "./tour-engine";
import { landingTools } from "./tools";
import styles from "./tour.module.css";

const captions = [
  ["Chegue com tudo pronto", "No Calendário, horário, local, tarefas e prazos ficam no mesmo evento."],
  ["Saiba quem vai para onde", "Escale a equipe com função, horário e posição. O aviso sai pronto para o WhatsApp."],
  ["Saiba quanto sobrou", "Comissão, combustível e equipe saem da conta. O Financeiro mostra o seu lucro."],
  ["Descubra onde vale estar", "O Radar mostra corridas, torneios e jogos anunciados, com a distância até você."],
  ["Avise que as fotos estão no ar", "Escolha um dos 30 modelos do Editor, coloque sua foto e baixe a arte."],
  ["Veja se compensa antes de ir", "Informe gastos, preço e quantas fotos espera vender. A Calculadora mostra o lucro previsto."],
  ["Descubra o que rende mais", "A Análise compara modalidades, cidades e dias. Você vê onde o seu tempo vale mais."],
  ["Decida se volta no ano que vem", "O Comparador coloca duas edições do mesmo evento lado a lado."],
];

export function Tour({ signup }: { signup: boolean }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => startTour(root.current!, styles), []);

  return <section className={styles.tour} ref={root} aria-labelledby="titulo">
    <div className={styles.stage} data-tour="stage">
      <div className={styles.night} data-tour="night" aria-hidden="true"><Image src="/landing/telas/fundo.webp" alt="" fill sizes="100vw" unoptimized preload /></div>
      <div className={`${styles.tint} ${styles.blue}`} data-tour="blue" />
      <div className={`${styles.tint} ${styles.ice}`} data-tour="ice" />
      <div className={styles.world} data-tour="world" aria-hidden="true" />
      <Image className={styles.athlete} data-tour="athlete" src="/landing/telas/atleta.webp" alt="" width={473} height={813} unoptimized preload />
      <div className={styles.veil} />
      <nav className={styles.dock} aria-label="Ferramentas">{landingTools.map(({ id, name, icon: Icon }) =>
        <button type="button" key={id} data-scene={id} aria-label={name}><Icon size={20} aria-hidden="true" /><span>{name}</span></button>)}</nav>
      <div className={`${styles.caption} ${styles.first}`} data-caption="">
        <h1 id="titulo"><span>Você captura grandes momentos.</span> <span>Nós simplificamos o resto.</span></h1>
        <p>Feito de fotógrafo para fotógrafo. Role para abrir o Hub.</p>
      </div>
      {captions.map(([title, text]) => <div className={styles.caption} data-caption="" key={title}><h2>{title}</h2><p>{text}</p></div>)}
      <div className={styles.caption} data-caption="">
        <h2>Um plano, as oito ferramentas</h2>
        <Link className={styles.button} href={signup ? "/login/cadastro" : "/login"}>{signup ? "Criar conta grátis" : "Entrar no Hub"}</Link>
        {signup && <small>7 dias com tudo liberado, sem cartão</small>}
      </div>
      <div className={styles.bar} data-tour="bar" />
    </div>
  </section>;
}
