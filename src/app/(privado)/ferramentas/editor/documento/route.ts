import theme from "@/app/theme.css?raw";
import interfaceStyles from "@/modules/editor/interface.css?raw";
import { getUser } from "@/lib/auth";
import html from "@/modules/editor/EDITOR.html";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };

  if (!(await getUser())) {
    return new Response("Entre no Arnaldo Hub com uma conta autorizada para abrir o editor.", {
      status: 403,
      headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const styledHtml = html.replace("</style>", () => `</style><style>${theme}
${interfaceStyles}</style>`);
  return new Response(styledHtml, {
    headers: {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": [
        "default-src 'none'",
        "script-src 'unsafe-inline'",
        "style-src 'unsafe-inline'",
        "img-src data: blob:",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'self'",
        "sandbox allow-scripts allow-downloads",
      ].join("; "),
    },
  });
}
