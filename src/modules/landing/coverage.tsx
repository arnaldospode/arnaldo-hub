"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { CalendarPlus, Check, Heart, MapPin, MessageCircle } from "lucide-react";
import { landingTools } from "./tools";
import { coverageResult } from "./result";
import styles from "./coverage.module.css";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const whole = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const sale = { photos: 92, price: 15, rate: 12, costs: 240 };
const { gross, commission, profit } = coverageResult(sale);
const forecast = coverageResult({ ...sale, photos: 80 }).profit;
const lastEdition = coverageResult({ ...sale, photos: 61 }).profit;
const hours = 5;
const growth = (now: number, before: number) => "+" + Math.round((now / before - 1) * 100) + "%";

function RadarScene() {
  return <div className={styles.radar}>
    <svg viewBox="0 0 400 400"><circle cx="200" cy="200" r="60" /><circle cx="200" cy="200" r="125" /><circle cx="200" cy="200" r="190" /><g><path d="M200 200 L200 10 A190 190 0 0 1 334 66 Z" /></g><circle className={styles.dot} cx="118" cy="96" r="7" /><circle className={styles.dot} cx="290" cy="118" r="7" /><circle className={styles.dot} cx="72" cy="230" r="7" /></svg>
    <div className={styles.panel}>
    <div className={styles.row}><span className={styles.tag}>Futsal</span><Heart size={20} /></div>
    <b className={styles.title}>Final da Copa Regional de Futsal</b>
    <p>Dom, 14 de mar. às 15:00</p>
    <p className={styles.place}><MapPin size={16} /> Santa Maria/RS, a 37 km de você</p>
    <span className={styles.action}><CalendarPlus size={17} /> Levar para o Calendário</span>
    </div>
  </div>;
}

function CalculatorScene() {
  return <div className={styles.panel}>
    <p>Lucro estimado com 80 fotos</p>
    <strong className={styles.profit}>{money.format(forecast)}</strong>
    <dl className={styles.lines}>
      <div><dt>Lucro por hora</dt><dd>{money.format(forecast / hours)}</dd></div>
      <div><dt>Fotos para cobrir os gastos</dt><dd>{Math.ceil(sale.costs / (sale.price * (1 - sale.rate / 100)))}</dd></div>
      <div><dt>Combustível, 74 km</dt><dd>{money.format(90)}</dd></div>
    </dl>
    <div className={styles.scenarios}>{[["Pessimista", 48], ["Provável", 80], ["Otimista", 112]].map(([name, photos]) =>
      <span key={name}>{name}<b>{money.format(coverageResult({ ...sale, photos: Number(photos) }).profit)}</b></span>)}</div>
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

function TeamScene() {
  const people = [["AL", "Ana", "Lateral da quadra, 14:00", "Confirmada"], ["BR", "Bruno", "Atrás do gol, 14:30", "Confirmado"], ["CA", "Carla", "Vendas na entrada, 14:00", "Aguardando"]];
  return <div className={styles.panel}>
    <b className={styles.title}>Final da Copa Regional de Futsal</b>
    <p>Dom, 14 de mar. às 15:00</p>
    <ul className={styles.team}>{people.map(([initials, name, place, state]) => <li key={name}><i>{initials}</i><span><b>{name}</b>{place}</span><em data-waiting={state === "Aguardando" || undefined}>{state}</em></li>)}</ul>
    <span className={styles.action}><MessageCircle size={17} /> Avisar pelo WhatsApp</span>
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

function AnalysisScene() {
  const rows = [["Corrida de rua", 1420], ["Futsal", 974], ["Ciclismo", 610], ["Vôlei", 385]] as const;
  return <div className={styles.panel}>
    <b className={styles.title}>Lucro médio por modalidade</b>
    <ul className={styles.bars}>{rows.map(([name, value], index) => <li key={name}>
      <span>{name}<b>{whole.format(value)}</b></span><i style={{ width: value / 14.2 + "%", transitionDelay: index * 70 + "ms" }} />
    </li>)}</ul>
  </div>;
}

function CompareScene() {
  const rows = [["Fotos vendidas", "61", "92", growth(92, 61)], ["Lucro", whole.format(lastEdition), whole.format(profit), growth(profit, lastEdition)],
    ["Lucro por hora", whole.format(lastEdition / hours), whole.format(profit / hours), growth(profit, lastEdition)]];
  return <div className={styles.panel}>
    <b className={styles.title}>Copa Regional de Futsal</b>
    <table className={styles.compare}><thead><tr><th /><th>2026</th><th>2027</th></tr></thead>
      <tbody>{rows.map(([name, before, now, change]) => <tr key={name}><th>{name}<b>{change}</b></th><td>{before}</td><td>{now}</td></tr>)}</tbody></table>
  </div>;
}

const steps = [
  { id: "radar", heading: "Descubra onde vale estar", text: "Corridas, torneios e jogos anunciados, com a distância até você e a fonte para conferir.",
    items: ["Filtros por modalidade, cidade, data e raio", "Eventos sugeridos pela sua localização", "Favoritos e pesquisas salvas", "Inscrição e contato, quando divulgados"],
    alt: "Exemplo do Radar: final de futsal em Santa Maria, a 37 km, com botão para levar ao Calendário", scene: RadarScene },
  { id: "calculadora", heading: "Veja se compensa antes de ir", text: "Informe distância, preço e quantas fotos espera vender. A Calculadora mostra o lucro previsto.",
    items: ["Combustível pela distância e consumo", "Cenários de venda", "Quantas fotos pagam os gastos", "Previsão enviada para o evento"],
    alt: `Exemplo da Calculadora: lucro estimado de ${money.format(forecast)} com 80 fotos, lucro por hora e três cenários`, scene: CalculatorScene },
  { id: "calendario", heading: "Chegue com tudo pronto", text: "Horário, local, tarefas e prazo de entrega ficam no mesmo evento.",
    items: ["Mês, semana ou lista", "Checklist e lembretes", "Links da galeria e do evento", "Previsto comparado com o realizado"],
    alt: "Exemplo do Calendário: a final marcada no domingo com lista de tarefas da cobertura", scene: CalendarScene },
  { id: "equipe", heading: "Saiba quem vai para onde", text: "Escale sua equipe nos eventos, com função, horário e posição de cada um.",
    items: ["Semana vista por evento ou por pessoa", "Mensagem pronta para o WhatsApp", "Aviso de dois eventos no mesmo dia", "Pagamento lançado no Financeiro"],
    alt: "Exemplo da Gestão de Equipe: três pessoas escaladas na final, com posição, horário e confirmação", scene: TeamScene },
  { id: "editor", heading: "Avise que as fotos estão no ar", text: "Escolha um modelo, coloque sua foto e baixe a arte pronta para publicar.",
    items: ["30 modelos em Story e Feed", "Nome, data e local puxados do evento", "Seu logo e sua identidade visual", "Editor por camadas para criar do zero"],
    alt: "Exemplo do Editor de Artes: arte de Story com a foto de um jogador e o texto Fotos no ar", scene: ArtScene },
  { id: "financeiro", heading: "Saiba quanto sobrou", text: "Comissão, combustível e equipe saem da conta. O que aparece é o seu lucro.",
    items: ["Importação das vendas do Fotto", "Contas a pagar e a receber", "Metas, contas e comprovantes", "Relatórios em PDF, Excel e CSV"],
    alt: `Exemplo do Financeiro: lucro líquido de ${money.format(profit)} depois de comissão, combustível e ajudante`, scene: FinanceScene },
  { id: "analise", heading: "Descubra o que rende mais", text: "Suas coberturas viram ranking. Você vê onde o seu tempo vale mais.",
    items: ["Lucro por modalidade, cidade e plataforma", "Eventos mais e menos lucrativos", "Melhores dias da semana", "Lucro por hora trabalhada"],
    alt: "Exemplo da Análise: lucro médio por modalidade, com corrida de rua em primeiro lugar", scene: AnalysisScene },
  { id: "comparador", heading: "Decida se volta no ano que vem", text: "Coloque duas edições do mesmo evento lado a lado e veja o que mudou.",
    items: ["Vendas, gastos e lucro", "Fotos vendidas e publicadas", "Vendas em 7, 15 e 30 dias", "Comparação em PDF ou Excel"],
    alt: `Exemplo do Comparador: o lucro da Copa Regional subiu ${growth(profit, lastEdition)} de 2026 para 2027`, scene: CompareScene },
];

export function Coverage() {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const bar = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
    }, { rootMargin: "-50% 0px -50% 0px" });
    for (const item of list.current?.children ?? []) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const link = bar.current?.children[active] as HTMLElement | undefined;
    if (link) bar.current?.scrollTo({ left: link.offsetLeft - (bar.current.clientWidth - link.clientWidth) / 2, behavior: "smooth" });
  }, [active]);

  return <>
    <nav ref={bar} className={styles.tabs} aria-label="As 8 ferramentas">{landingTools.map(({ id, name, icon: Icon }, index) =>
      <a key={id} href={"#" + id} aria-current={active === index ? "true" : undefined}><Icon size={17} aria-hidden="true" />{name}</a>)}</nav>
    <div className={styles.coverage}>
      <ol ref={list}>{steps.map(({ id, heading, text, items, alt, scene: Scene }, index) => <li key={id} id={id} data-step={index} data-active={active === index || undefined}>
        <p className={styles.tool}>{landingTools[index].name}</p>
        <h3>{heading}</h3>
        <p>{text}</p>
        <ul>{items.map(item => <li key={item}><Check size={17} aria-hidden="true" />{item}</li>)}</ul>
        <div className={styles.inline} role="img" aria-label={alt}><Scene /></div>
      </li>)}</ol>
      <div className={styles.stage}>
        <div key={active} className={styles.frame} aria-hidden="true"><i /><i /><i /><i /></div>
        {steps.map(({ id, alt, scene: Scene }, index) => <div key={id} className={styles.scene} data-active={active === index || undefined} role="img" aria-label={alt} aria-hidden={active !== index}><Scene /></div>)}
      </div>
    </div>
  </>;
}
