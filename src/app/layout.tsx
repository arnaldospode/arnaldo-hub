import type { Metadata } from "next";
import { siteUrl } from "@/lib/site";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  robots: { index: false, follow: false },
  title: { default: "Arnaldo Hub", template: "%s | Arnaldo Hub" },
  description: "Sua central de ferramentas pessoais e profissionais.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try {
          const theme = localStorage.getItem("arnaldo-theme");
          document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
        } catch {}` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
