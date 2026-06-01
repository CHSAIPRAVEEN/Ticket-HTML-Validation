import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: [
    "localhost",
    "127.0.0.1",
    "172.28.0.1",
    "object-studies-analyze-buyers.trycloudflare.com",
  ],
  experimental: {
    serverActions: {
      allowedOrigins: [
        "localhost:3000",
        "127.0.0.1:3000",
        "172.28.0.1:3000",
        "object-studies-analyze-buyers.trycloudflare.com",
      ],
    },
  },
};

export default nextConfig;
