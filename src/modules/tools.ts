import { GitCompareArrows, ChartNoAxesCombined, Calculator, CalendarDays, Palette, Radar, UsersRound, Wallet } from "lucide-react";

export const tools = {
  calendar: {
    title: "Calendário",
    description: "Organize seus eventos esportivos e acompanhe ganhos e despesas.",
    href: "/ferramentas/calendario",
    icon: CalendarDays,
    status: "Disponível",
  },
  team: {
    title: "Gestão de Equipe",
    description: "Escale sua equipe nos eventos e avise cada pessoa pelo WhatsApp.",
    href: "/ferramentas/equipe",
    icon: UsersRound,
    status: "Disponível",
  },
  finance: {
    title: "Financeiro",
    description: "Acompanhe receitas, despesas e a rentabilidade das coberturas.",
    href: "/ferramentas/financeiro",
    icon: Wallet,
    status: "Disponível",
  },
  radar: {
    title: "Radar de Eventos",
    description: "Descubra eventos esportivos e planeje novas coberturas.",
    href: "/ferramentas/radar",
    icon: Radar,
    status: "Disponível",
  },
  editor: {
    title: "Editor de Artes",
    description: "Crie e personalize artes para suas redes sociais.",
    href: "/ferramentas/editor",
    icon: Palette,
    status: "Disponível",
  },
  eventCalculator: {
    title: "Calculadora de Eventos",
    description: "Estime custos, vendas e lucro antes de confirmar uma cobertura.",
    href: "/ferramentas/calculadora-eventos",
    icon: Calculator,
    status: "Disponível",
  },
  eventAnalysis: {
    title: "Análise de Eventos",
    description: "Compare a rentabilidade das suas coberturas e identifique onde vale a pena trabalhar.",
    href: "/ferramentas/analise-eventos",
    icon: ChartNoAxesCombined,
    status: "Disponível",
  },
  comparator: {
    title: "Comparador de Eventos",
    description: "Compare vendas, custos e lucro entre coberturas e edições.",
    href: "/ferramentas/comparador-eventos",
    icon: GitCompareArrows,
    status: "Disponível",
  },
} as const;
