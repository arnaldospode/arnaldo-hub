import { Calculator, CalendarDays, ChartNoAxesCombined, GitCompareArrows, Palette, Radar, UsersRound, Wallet } from "lucide-react";

// The order follows the menu inside the Hub.
export const landingTools = [
  { id: "calendario", name: "Calendário", icon: CalendarDays },
  { id: "equipe", name: "Equipe", icon: UsersRound },
  { id: "financeiro", name: "Financeiro", icon: Wallet },
  { id: "radar", name: "Radar", icon: Radar },
  { id: "editor", name: "Editor de Artes", icon: Palette },
  { id: "calculadora", name: "Calculadora", icon: Calculator },
  { id: "analise", name: "Análise", icon: ChartNoAxesCombined },
  { id: "comparador", name: "Comparador", icon: GitCompareArrows },
];
