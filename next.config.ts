import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const forwardedOrigin = process.env.SERVER_ACTIONS_ALLOWED_ORIGIN?.trim();

if (forwardedOrigin && !/^[a-z0-9-]+(\.[a-z0-9-]+)+(?::[0-9]{1,5})?$/i.test(forwardedOrigin)) {
  throw new Error("SERVER_ACTIONS_ALLOWED_ORIGIN deve conter apenas um hostname exato, com porta opcional.");
}

// Test billing settings. None is secret and they only apply to the Sandbox preview.
const sandbox = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "preview/asaas-sandbox" ? {
  BILLING_ASAAS_MODE: "sandbox",
  BILLING_RETURN_URL: "https://arnaldo-hub-git-preview-asaas-sandbox-arnaldo-spode.vercel.app",
  BILLING_SIGNUP_ENABLED: "true",
  BILLING_TERMS_VERSION: "sandbox-1",
  BILLING_TERMS_URL: "https://fotografoesportivohub.com.br/termos-de-uso",
  BILLING_PRIVACY_URL: "https://fotografoesportivohub.com.br/politica-de-privacidade",
} : null;

const config: NextConfig = {
  ...(sandbox ? { env: sandbox } : {}),
  devIndicators: false,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        condition: { query: "?raw" },
        loaders: ["./scripts/import-text.cjs"],
        as: "*.js",
      },
      "EDITOR.html": { loaders: ["./scripts/import-text.cjs"], as: "*.js" },
    },
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "3mb",
      ...(forwardedOrigin && { allowedOrigins: [forwardedOrigin.toLowerCase()] }),
    },
  },
};

if (process.env.NODE_ENV === "development") initOpenNextCloudflareForDev();

export default config;
