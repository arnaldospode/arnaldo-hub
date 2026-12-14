"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { states } from "@/modules/profile/model";

type State = (typeof states)[number];
type Catalog = Record<State, string[]>;
const preference = "hub-calendar-last-state";
const isState = (value: string): value is State => states.some(state => state === value);
const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").trim();

function savedState(): State | "" {
  try {
    const value = localStorage.getItem(preference) ?? "";
    return isState(value) ? value : "";
  } catch {
    return "";
  }
}

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

export function EventLocation({ initialState, initialCity, usePreference }: {
  initialState?: State;
  initialCity?: string;
  usePreference: boolean;
}) {
  const storedState = useSyncExternalStore<State | "">(subscribe, savedState, () => "");
  const [chosenState, setChosenState] = useState<State | "">();
  const state = chosenState ?? initialState ?? (usePreference ? storedState : "");
  const [city, setCity] = useState(initialCity ?? "");
  const [catalog, setCatalog] = useState<Catalog>();
  const [unavailable, setUnavailable] = useState(false);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const cityId = useId();
  const query = normalize(city);
  const suggestions = focused && state && query && catalog
    ? catalog[state].filter(name => normalize(name).startsWith(query)).slice(0, 8)
    : [];
  const expanded = suggestions.length > 0;

  useEffect(() => {
    if (!state) return;
    let cancelled = false;
    // Fonte: https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado
    void import("./municipios-ibge.json").then(({ default: cities }) => {
      if (!cancelled) setCatalog(cities);
    }).catch(() => {
      if (!cancelled) setUnavailable(true);
    });
    return () => { cancelled = true; };
  }, [state]);

  function chooseCity(name: string) {
    setCity(name);
    setFocused(false);
    setActive(-1);
  }

  return <>
    <label>Estado
      <select name="state" aria-label="Estado" value={state} onChange={event => {
        const value = event.target.value;
        const next = isState(value) ? value : "";
        setChosenState(next);
        if (state && next && state !== next) setCity("");
        setActive(-1);
        try {
          if (next) localStorage.setItem(preference, next);
          else localStorage.removeItem(preference);
        } catch {
          // A escolha continua válida para o evento se o navegador bloquear o armazenamento.
        }
      }}>
        <option value="">Selecione a UF</option>
        {states.map(uf => <option key={uf} value={uf}>{uf}</option>)}
      </select>
    </label>
    <div className="cal-city-field">
      <label htmlFor={cityId}>Cidade</label>
      <input id={cityId} name="city" value={city} maxLength={120} autoComplete="off"
        role="combobox" aria-autocomplete="list" aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && active >= 0 && active < suggestions.length ? listId + "-" + active : undefined}
        onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setActive(-1); }}
        placeholder={state ? "Digite o início do nome" : undefined}
        onChange={event => { setCity(event.target.value); setFocused(true); setActive(-1); }}
        onKeyDown={event => {
          if (event.key === "Escape" && expanded) {
            event.preventDefault();
            event.stopPropagation();
            setFocused(false);
            setActive(-1);
          } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            setFocused(true);
            if (expanded) {
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : -1;
              setActive(index => index < 0 && step < 0 ? suggestions.length - 1 : (index + step + suggestions.length) % suggestions.length);
            }
          } else if (event.key === "Enter" && expanded && active >= 0 && active < suggestions.length) {
            event.preventDefault();
            chooseCity(suggestions[active]);
          }
        }} />
      {expanded && <ul id={listId} className="cal-city-suggestions" role="listbox" aria-label="Sugestões de cidades">
        {suggestions.map((name, index) => <li key={name} id={listId + "-" + index} role="option" aria-selected={active === index}
          onPointerDown={event => event.preventDefault()} onClick={() => chooseCity(name)}>{name}</li>)}
      </ul>}
      {focused && state && query && unavailable && !catalog && <p className="cal-help" role="status">Sugestões indisponíveis. Você pode digitar a cidade.</p>}
    </div>
  </>;
}
