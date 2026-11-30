"use client";

import { WalletButton } from "@/components/WalletButton";
import { SwapCard } from "@/components/SwapCard";
import { StepVisualizer } from "@/components/StepVisualizer";
import { InfoPanel } from "@/components/InfoPanel";
import { usePrivateSwap } from "@/hooks/usePrivateSwap";

export default function Home() {
  const { state: swapState } = usePrivateSwap();

  return (
    <div className="min-h-screen relative">
      {/* Background layers */}
      <div className="fixed inset-0 bg-cipher-glow pointer-events-none" />
      <div className="fixed inset-0 grid-overlay pointer-events-none opacity-50" />

      {/* Header */}
      <header className="border-b border-border bg-void/80 backdrop-blur-md sticky top-0 z-50">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cipher/30 to-transparent" />
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative w-10 h-10 rounded-lg bg-gradient-to-br from-cipher to-cipher-dim flex items-center justify-center">
              <div className="absolute inset-0 rounded-lg bg-cipher/20 blur-md" />
              <svg
                className="w-6 h-6 text-void relative z-10"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold font-mono text-gradient">PrivateSwap</h1>
              <p className="text-xs text-muted font-mono tracking-wider uppercase">[educational]</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <a href="/" className="font-mono text-xs text-text-secondary hover:text-cipher transition-colors">&larr; levels</a>
            <a
              href="https://github.com/Icedcool/rgprivswap"
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-secondary hover:text-cipher transition-colors"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path
                  fillRule="evenodd"
                  d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  clipRule="evenodd"
                />
              </svg>
            </a>
            <WalletButton />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-12 relative">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="inline-block mb-4">
            <span className="font-mono text-xs text-text-secondary tracking-widest uppercase px-3 py-1 border border-border rounded-full">
              zero knowledge protocol
            </span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold mb-6 font-mono tracking-tight">
            <span className="text-text-primary">Break the </span>
            <span className="text-gradient text-glow">Chain</span>
          </h2>
          <p className="text-lg text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Explore how privacy pools leverage{" "}
            <span className="text-cipher">commitments</span>,{" "}
            <span className="text-cipher">nullifiers</span>, and{" "}
            <span className="text-cipher">shielded transactions</span>{" "}
            to break the on-chain link between sender and receiver.
          </p>
          <div className="flex items-center justify-center gap-3 mt-8">
            <span className="token-badge group">
              <span className="w-2 h-2 bg-cipher rounded-full animate-pulse shadow-glow"></span>
              <span className="font-mono text-xs">sepolia:connected</span>
            </span>
            <span className="token-badge">
              <svg
                className="w-4 h-4 text-signal"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                />
              </svg>
              <span className="font-mono text-xs">learning mode</span>
            </span>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          {/* Left Column - Swap Interface */}
          <div className="space-y-4">
            <SwapCard />
            <StepVisualizer
              currentStep={swapState.step}
              commitment={swapState.secrets?.secretIn}
              nullifier={swapState.secrets?.nullifierIn}
              txHash={swapState.txHash}
            />
          </div>

          {/* Right Column - Info Panel */}
          <div>
            <InfoPanel
              currentStep={swapState.step}
              commitment={swapState.secrets?.secretIn}
              nullifier={swapState.secrets?.nullifierIn}
            />
          </div>
        </div>

        {/* How It Works Section */}
        <section className="mt-20 pt-16 section-divider">
          <div className="text-center mb-12">
            <span className="font-mono text-xs text-text-secondary tracking-widest uppercase">protocol flow</span>
            <h3 className="text-2xl font-bold font-mono mt-2">How It Works</h3>
          </div>
          <div className="grid md:grid-cols-4 gap-4">
            {[
              {
                step: 1,
                title: "Generate Secrets",
                code: "secret = random()",
                description:
                  "Create a random secret and nullifier. These cryptographic values are known only to you.",
                icon: (
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                    />
                  </svg>
                ),
              },
              {
                step: 2,
                title: "Shield Tokens",
                code: "commit(hash)",
                description:
                  "Deposit tokens into the privacy pool with a commitment hash. The deposit joins an anonymity set.",
                icon: (
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                    />
                  </svg>
                ),
              },
              {
                step: 3,
                title: "Private Swap",
                code: "swap(pool)",
                description:
                  "The swap executes from the privacy pool through Uniswap. The link between your deposit and the swap is broken.",
                icon: (
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                    />
                  </svg>
                ),
              },
              {
                step: 4,
                title: "Unshield",
                code: "withdraw(proof)",
                description:
                  "Withdraw your swapped tokens using your secret. The nullifier prevents double-spending.",
                icon: (
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z"
                    />
                  </svg>
                ),
              },
            ].map((item, index) => (
              <div key={item.step} className="card card-hover group relative">
                {/* Step number badge */}
                <div className="absolute -top-3 -left-3 w-7 h-7 rounded-lg bg-cipher text-void text-xs font-mono font-bold flex items-center justify-center shadow-glow">
                  {item.step}
                </div>

                {/* Connector line */}
                {index < 3 && (
                  <div className="hidden md:block absolute top-1/2 -right-2 w-4 h-px bg-gradient-to-r from-border to-transparent" />
                )}

                <div className="pt-2">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-cipher group-hover:text-glow transition-all">
                      {item.icon}
                    </span>
                    <h4 className="font-semibold font-mono">{item.title}</h4>
                  </div>

                  <code className="block text-xs font-mono text-cipher/70 bg-void/50 px-2 py-1 rounded mb-3">
                    {item.code}
                  </code>

                  <p className="text-sm text-text-secondary leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Disclaimer */}
        <section className="mt-16 p-6 bg-alert/5 border border-alert/20 rounded-lg relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-alert" />
          <div className="flex items-start gap-4 pl-2">
            <svg
              className="w-5 h-5 text-alert flex-shrink-0 mt-0.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <div>
              <h4 className="font-semibold text-alert font-mono text-sm mb-2">
                // NOTICE: Educational Demo
              </h4>
              <p className="text-sm text-text-secondary leading-relaxed">
                This is a simplified educational demonstration of privacy pool
                concepts. It does <span className="text-alert font-medium">NOT</span> use real zero-knowledge proofs and provides
                no actual privacy. Real privacy systems like Railgun use
                sophisticated ZK-SNARKs to cryptographically hide transaction
                details. This demo uses mock tokens on Sepolia testnet for learning
                purposes only.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-20 py-8 relative">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cipher/20 to-transparent" />
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-sm text-text-secondary font-mono">
            <span className="text-muted">//</span> Built for educational purposes{" "}
            <span className="text-muted">|</span>{" "}
            <a
              href="https://railgun.org"
              target="_blank"
              rel="noopener noreferrer"
              className="text-cipher hover:text-glow transition-all"
            >
              Railgun Protocol
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
