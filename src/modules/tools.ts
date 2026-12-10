import { CalendarDays, Palette } from "lucide-react";

export const tools = {
  editor: {
    title: "Editor de Artes",
    description: "Crie e personalize artes para suas redes sociais.",
    href: "/ferramentas/editor",
    icon: Palette,
    status: "Disponível",
  },
  calendar: {
    title: "Calendário",
    description: "Organize seus eventos esportivos e acompanhe ganhos e despesas.",
    href: "/ferramentas/calendario",
    icon: CalendarDays,
    status: "Disponível",
  },
} as const;
