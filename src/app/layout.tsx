import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Arnaldo Hub", template: "%s | Arnaldo Hub" },
  description: "Sua central de ferramentas pessoais e profissionais.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try {
          const theme = localStorage.getItem("arnaldo-theme");
          document.documentElement.dataset.theme = theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
        } catch {}` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
