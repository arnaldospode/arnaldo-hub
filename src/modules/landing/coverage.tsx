"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { CalendarPlus, Check, Heart, MapPin } from "lucide-react";
import { coverageResult } from "./result";
import styles from "./coverage.module.css";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const sale = { photos: 92, price: 15, rate: 12, costs: 240 };
const { gross, commission, profit } = coverageResult(sale);

function RadarScene() {
  return <div className={styles.panel}>
    <div className={styles.row}><span className={styles.tag}>Futsal</span><Heart size={20} /></div>
    <b className={styles.title}>Final da Copa Regional de Futsal</b>
    <p>Dom, 14 de mar. às 15:00</p>
    <p className={styles.place}><MapPin size={16} /> Santa Maria/RS, a 37 km de você</p>
    <span className={styles.action}><CalendarPlus size={17} /> Levar para o Calendário</span>
  </div>;
}

function CalendarScene() {
  return <div className={styles.panel}>
    <div className={styles.week}>{["Seg 8", "Ter 9", "Qua 10", "Qui 11", "Sex 12", "Sáb 13", "Dom 14"].map(day => {
      const [name, number] = day.split(" ");
      return <span key={day} className={number === "14" ? styles.today : ""}>{name}<b>{number}</b></span>;
    })}</div>
    <b className={styles.title}>Final da Copa Regional de Futsal</b>
    <p>15:00, Centro Desportivo Municipal</p>
    <ul className={styles.tasks}>
      <li data-done><i><Check size={13} strokeWidth={3} /></i>Carregar baterias</li>
      <li data-done><i><Check size={13} strokeWidth={3} /></i>Confirmar credencial</li>
      <li><i />Publicar a galeria até segunda</li>
    </ul>
  </div>;
}

function ArtScene() {
  return <div className={styles.story}>
    <Image src="/landing/campo.webp" alt="" fill sizes="280px" unoptimized />
    <span><b>Fotos</b><b>no ar!</b><small>Final da Copa Regional de Futsal</small></span>
  </div>;
}

function FinanceScene() {
  return <div className={styles.panel}>
    <p>Lucro líquido</p>
    <strong className={styles.profit}>{money.format(profit)}</strong>
    <dl className={styles.lines}>
      <div><dt>{sale.photos} fotos vendidas</dt><dd>{money.format(gross)}</dd></div>
      <div><dt>Comissão</dt><dd>− {money.format(commission)}</dd></div>
      <div><dt>Combustível</dt><dd>− {money.format(90)}</dd></div>
      <div><dt>Ajudante</dt><dd>− {money.format(150)}</dd></div>
    </dl>
  </div>;
}

const steps = [
  { id: "radar", tool: "Radar de Eventos", heading: "Descubra onde vale estar", text: "Veja corridas, torneios e jogos anunciados perto de você, com a fonte para conferir. Filtre por modalidade, período e distância.",
    alt: "Exemplo do Radar: final de futsal em Santa Maria, a 37 km, com botão para levar ao Calendário", scene: RadarScene },
  { id: "calendario", tool: "Calendário", heading: "Chegue com tudo pronto", text: "Horário, local, equipamento e prazo de entrega ficam no mesmo evento. A lista mostra o que preparar e o que falta publicar.",
    alt: "Exemplo do Calendário: a final marcada no domingo com lista de tarefas da cobertura", scene: CalendarScene },
  { id: "editor", tool: "Editor de Artes", heading: "Avise que as fotos estão no ar", text: "Escolha um dos 30 modelos, coloque sua foto e ajuste na prévia. Baixe no tamanho de Story ou Feed e publique.",
    alt: "Exemplo do Editor de Artes: arte de Story com a foto de um jogador e o texto Fotos no ar", scene: ArtScene },
  { id: "financeiro", tool: "Financeiro", heading: "Saiba quanto sobrou", text: "O Hub desconta comissão, combustível e equipe das suas vendas. Você compara o lucro de cada evento e escolhe melhor o próximo.",
    alt: `Exemplo do Financeiro: lucro líquido de ${money.format(profit)} depois de comissão, combustível e ajudante`, scene: FinanceScene },
];

export function Coverage() {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
    }, { rootMargin: "-50% 0px -50% 0px" });
    for (const item of list.current?.children ?? []) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  return <div className={styles.coverage}>
    <ol ref={list}>{steps.map(({ id, tool, heading, text, alt, scene: Scene }, index) => <li key={id} id={id} data-step={index} data-active={active === index || undefined}>
      <h3>{heading}</h3>
      <p>{text}</p>
      <p className={styles.tool}>{tool}</p>
      <div className={styles.inline} role="img" aria-label={alt}><Scene /></div>
    </li>)}</ol>
    <div className={styles.stage}>
      {steps.map(({ id, alt, scene: Scene }, index) => <div key={id} className={styles.scene} data-active={active === index || undefined} role="img" aria-label={alt} aria-hidden={active !== index}><Scene /></div>)}
    </div>
  </div>;
}
