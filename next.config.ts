import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const forwardedOrigin = process.env.SERVER_ACTIONS_ALLOWED_ORIGIN?.trim();

if (forwardedOrigin && !/^[a-z0-9-]+(\.[a-z0-9-]+)+(?::[0-9]{1,5})?$/i.test(forwardedOrigin)) {
  throw new Error("SERVER_ACTIONS_ALLOWED_ORIGIN deve conter apenas um hostname exato, com porta opcional.");
}

const config: NextConfig = {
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
