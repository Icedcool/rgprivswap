/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Keep the Postgres driver out of the bundle; it runs only in API routes.
  experimental: { serverComponentsExternalPackages: ["postgres"] },

  // Optimize for Vercel deployment
  images: {
    unoptimized: false,
  },

  // Handle Web3 library compatibility
  webpack: (config, { isServer }) => {
    config.resolve.fallback = { fs: false, net: false, tls: false };

    // Level contracts are imported as text so lessons can show their source.
    config.module.rules.push({ test: /\.sol$/, type: "asset/source" });

    // Only apply externals on server-side to avoid chunk loading issues
    if (isServer) {
      // snarkjs only ever runs in the browser, where a dynamic import loads it.
      config.externals.push("pino-pretty", "lokijs", "encoding", "snarkjs");
    }

    return config;
  },

  // Ensure environment variables are available
  env: {
    NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID: process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID,
    NEXT_PUBLIC_SEPOLIA_RPC_URL: process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL,
  },
};

module.exports = nextConfig;
