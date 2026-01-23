"use client";

import { ReactNode, useState } from "react";
import {
  getDefaultConfig,
  RainbowKitProvider,
  darkTheme,
} from "@rainbow-me/rainbowkit";
import { WagmiProvider, http } from "wagmi";
import { sepolia } from "wagmi/chains";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PrivacyModeProvider } from "@/lib/privacy/context";

import "@rainbow-me/rainbowkit/styles.css";

export const config = getDefaultConfig({
  appName: "PrivateSwap Demo",
  projectId: process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID || "demo",
  chains: [sepolia],
  transports: {
    [sepolia.id]: http(
      process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL ||
        "https://ethereum-sepolia-rpc.publicnode.com"
    ),
  },
  ssr: true,
});

const customTheme = darkTheme({
  accentColor: "#6366f1",
  accentColorForeground: "white",
  borderRadius: "large",
  fontStack: "system",
  overlayBlur: "small",
});

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          theme={{
            ...customTheme,
            colors: {
              ...customTheme.colors,
              modalBackground: "#12121a",
              modalBorder: "#2a2a3a",
              profileForeground: "#12121a",
              closeButtonBackground: "#2a2a3a",
              generalBorder: "#2a2a3a",
            },
          }}
        >
          <PrivacyModeProvider>
            {children}
          </PrivacyModeProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
