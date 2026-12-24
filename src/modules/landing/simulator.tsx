"use client";

import { useId, useState } from "react";
import { coverageResult } from "./result";
import styles from "./simulator.module.css";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function Range({ label, value, min = 0, max, step = 1, format, onChange }: {
  label: string; value: number; min?: number; max: number; step?: number; format: (value: number) => string; onChange: (value: number) => void;
}) {
  const id = useId();
  return <div className={styles.range}>
    <label htmlFor={id}>{label}</label>
    <output htmlFor={id}>{format(value)}</output>
    <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={format(value)}
      style={{ "--fill": (value - min) / (max - min) * 100 + "%" } as React.CSSProperties} onChange={event => onChange(Number(event.target.value))} />
  </div>;
}

export function Simulator() {
  const [photos, setPhotos] = useState(92);
  const [price, setPrice] = useState(15);
  const [rate, setRate] = useState(12);
  const [costs, setCosts] = useState(240);
  const { gross, commission, profit } = coverageResult({ photos, price, rate, costs });
  const parts = [
    { name: "Comissão da plataforma", value: commission, tone: styles.commission },
    { name: "Gastos do evento", value: costs, tone: styles.costs },
    { name: "Fica com você", value: Math.max(profit, 0), tone: styles.profit },
  ];
  const total = parts.reduce((sum, part) => sum + part.value, 0);

  return <div className={styles.simulator}>
    <div className={styles.controls}>
      <Range label="Fotos vendidas" value={photos} max={400} format={value => String(value)} onChange={setPhotos} />
      <Range label="Preço médio da foto" value={price} min={5} max={60} format={value => money.format(value)} onChange={setPrice} />
      <Range label="Comissão da plataforma" value={rate} max={40} format={value => value + "%"} onChange={setRate} />
      <Range label="Combustível, pedágio e equipe" value={costs} max={1500} step={10} format={value => money.format(value)} onChange={setCosts} />
    </div>
    <div className={styles.result}>
      <p>{profit < 0 ? "Prejuízo nesta cobertura" : "Sobra nesta cobertura"}</p>
      <strong className={styles.total} aria-live="polite">{money.format(Math.abs(profit))}</strong>
      <div className={styles.bar} aria-hidden="true">{total > 0 && parts.map(part => <i key={part.name} className={part.tone} style={{ flexGrow: part.value }} />)}</div>
      <dl>
        <div><dt>Vendas</dt><dd>{money.format(gross)}</dd></div>
        {parts.slice(0, 2).map(part => <div key={part.name}><dt><i className={part.tone} />{part.name}</dt><dd>− {money.format(part.value)}</dd></div>)}
      </dl>
    </div>
  </div>;
}
