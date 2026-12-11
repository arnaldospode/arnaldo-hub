"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { eventPalette, normalizeEventColor } from "./colors";

export function EventColorField({ initial }: { initial?: string | null }) {
  const [hex, setHex] = useState(initial ?? "");
  const selection = normalizeEventColor(hex);

  return (
    <fieldset className="cal-color-field">
      <legend>Cor do evento</legend>
      <div className="cal-color-palette" role="group" aria-label="Paleta de cores">
        {eventPalette.map(([label, color]) => (
          <button key={color} type="button" className="cal-swatch" aria-label={label}
            title={label} aria-pressed={selection === color} onClick={() => setHex(color)}>
            <span style={{ backgroundColor: color }} aria-hidden="true">
              {selection === color && <Check size={15} />}
            </span>
          </button>
        ))}
      </div>
      <div className="cal-color-custom">
        <label>Seletor personalizado
          <input type="color" value={selection ?? "#2563eb"} onChange={event => setHex(event.target.value)} />
        </label>
        <label>Código HEX
          <input name="color" value={hex} maxLength={7} placeholder="#2563EB" spellCheck={false}
            autoComplete="off" onChange={event => setHex(event.target.value)}
            pattern="#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})"
            title="Informe um código HEX de 3 ou 6 dígitos." />
        </label>
        <button type="button" className="cal-button" aria-pressed={!hex} onClick={() => setHex("")}>Cor padrão</button>
      </div>
    </fieldset>
  );
}
