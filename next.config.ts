import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const config: NextConfig = { devIndicators: false, poweredByHeader: false };

if (process.env.NODE_ENV === "development") initOpenNextCloudflareForDev();

export default config;
