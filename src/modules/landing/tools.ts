import { Calculator, CalendarDays, ChartNoAxesCombined, GitCompareArrows, Palette, Radar, UsersRound, Wallet } from "lucide-react";

// The order follows a coverage, from finding the event to deciding whether to return.
export const landingTools = [
  { id: "radar", name: "Radar", icon: Radar },
  { id: "calculadora", name: "Calculadora", icon: Calculator },
  { id: "calendario", name: "Calendário", icon: CalendarDays },
  { id: "equipe", name: "Equipe", icon: UsersRound },
  { id: "editor", name: "Editor de Artes", icon: Palette },
  { id: "financeiro", name: "Financeiro", icon: Wallet },
  { id: "analise", name: "Análise", icon: ChartNoAxesCombined },
  { id: "comparador", name: "Comparador", icon: GitCompareArrows },
];
