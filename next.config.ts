import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;

// Gives `next dev` a local D1 database and rate limiters.
initOpenNextCloudflareForDev();
