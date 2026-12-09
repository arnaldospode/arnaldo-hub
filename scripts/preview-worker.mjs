import { existsSync } from "node:fs";
import { unstable_startWorker } from "wrangler";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
if (supabaseUrl.protocol !== "https:") {
  throw new Error("Configure uma URL HTTPS do Supabase para a prévia.");
}

const worker = await unstable_startWorker({
  config: "wrangler.jsonc",
  dev: {
    server: {
      hostname: process.env.HUB_PREVIEW_HOST ?? "127.0.0.1",
      port: Number(process.env.HUB_PREVIEW_PORT ?? "3000"),
    },
    inspector: false,
    watch: false,
    outboundService(request) {
      // O Node usa o proxy e os certificados do ambiente apenas nesta prévia.
      if (new URL(request.url).origin !== supabaseUrl.origin) {
        return new Response("Destino indisponível nesta prévia", { status: 502 });
      }
      return fetch(request.url, {
        method: request.method,
        headers: request.headers,
        body: request.body,
        duplex: "half",
        redirect: "error",
      });
    },
  },
});

await worker.ready;
