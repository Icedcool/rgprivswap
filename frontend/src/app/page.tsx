"use client";

import { useState, useCallback } from "react";
import { WalletButton } from "@/components/WalletButton";
import { SwapCard } from "@/components/SwapCard";
import { EducationPanel } from "@/components/EducationPanel";
import { StepVisualizer } from "@/components/StepVisualizer";
import { CommitmentExplorer } from "@/components/CommitmentExplorer";
import { ShieldPanel } from "@/components/ShieldPanel";
import { usePrivateSwap } from "@/hooks/usePrivateSwap";
import { usePrivacyPool } from "@/hooks/usePrivacyPool";

export default function Home() {
  const [showEducation, setShowEducation] = useState(false);
  const [showExplorer, setShowExplorer] = useState(false);
  const [showShield, setShowShield] = useState(false);
  const { state: swapState } = usePrivateSwap();
  const { refetch: refetchPool } = usePrivacyPool();

  const handleDepositChange = useCallback(() => {
    refetchPool();
  }, [refetchPool]);

  return (
    <div className="min-h-screen bg-background">
      {/* Background gradient */}
      <div className="fixed inset-0 bg-privacy-glow opacity-30 pointer-events-none" />

      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent to-privacy flex items-center justify-center">
              <svg
                className="w-6 h-6 text-white"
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
              <h1 className="text-xl font-bold text-gradient">PrivateSwap</h1>
              <p className="text-xs text-muted">Educational Demo</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <a
              href="https://github.com/Icedcool/rgprivswap"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted hover:text-text-primary transition-colors"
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
      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold mb-4">
            Learn How <span className="text-gradient">Privacy Swaps</span> Work
          </h2>
          <p className="text-lg text-muted max-w-2xl mx-auto">
            An educational demonstration of Railgun-inspired privacy pool concepts.
            See how commitments, nullifiers, and shielded transactions provide
            privacy for DEX swaps.
          </p>
          <div className="flex items-center justify-center gap-4 mt-6">
            <span className="token-badge">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
              Sepolia Testnet
            </span>
            <span className="token-badge">
              <svg
                className="w-4 h-4 text-accent"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
              Educational Demo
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

          {/* Right Column - Educational Content */}
          <div className="space-y-4">
            <EducationPanel
              isOpen={showEducation}
              onToggle={() => setShowEducation(!showEducation)}
              currentStep={swapState.step}
              commitment={swapState.secrets?.secretIn}
              nullifier={swapState.secrets?.nullifierIn}
            />
            <ShieldPanel
              isOpen={showShield}
              onToggle={() => setShowShield(!showShield)}
              onDepositChange={handleDepositChange}
            />
            <CommitmentExplorer
              isOpen={showExplorer}
              onToggle={() => setShowExplorer(!showExplorer)}
            />
          </div>
        </div>

        {/* How It Works Section */}
        <section className="mt-16 pt-16 border-t border-border">
          <h3 className="text-2xl font-bold text-center mb-8">How It Works</h3>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              {
                step: 1,
                title: "Generate Secrets",
                description:
                  "Create a random secret and nullifier. These cryptographic values are known only to you.",
                icon: (
                  <svg
                    className="w-8 h-8"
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
                description:
                  "Deposit tokens into the privacy pool with a commitment hash. The deposit joins an anonymity set.",
                icon: (
                  <svg
                    className="w-8 h-8"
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
                description:
                  "The swap executes from the privacy pool through Uniswap. The link between your deposit and the swap is broken.",
                icon: (
                  <svg
                    className="w-8 h-8"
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
                description:
                  "Withdraw your swapped tokens using your secret. The nullifier prevents double-spending.",
                icon: (
                  <svg
                    className="w-8 h-8"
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
            ].map((item) => (
              <div key={item.step} className="card text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-accent/20 to-privacy/20 flex items-center justify-center text-accent">
                  {item.icon}
                </div>
                <div className="text-sm text-accent font-medium mb-1">
                  Step {item.step}
                </div>
                <h4 className="text-lg font-semibold mb-2">{item.title}</h4>
                <p className="text-sm text-muted">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Disclaimer */}
        <section className="mt-16 p-6 bg-yellow-500/10 border border-yellow-500/30 rounded-2xl">
          <div className="flex items-start gap-4">
            <svg
              className="w-6 h-6 text-yellow-500 flex-shrink-0 mt-0.5"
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
              <h4 className="font-semibold text-yellow-500 mb-2">
                Educational Demo - Not Production Ready
              </h4>
              <p className="text-sm text-muted">
                This is a simplified educational demonstration of privacy pool
                concepts. It does NOT use real zero-knowledge proofs and provides
                NO actual privacy. Real privacy systems like Railgun use
                sophisticated ZK-SNARKs to cryptographically hide transaction
                details. This demo uses mock tokens on Sepolia testnet for learning
                purposes only.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-16 py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-muted">
          <p>
            Built for educational purposes. Learn more about real privacy
            technology at{" "}
            <a
              href="https://railgun.org"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent hover:text-accent-hover"
            >
              Railgun
            </a>
            .
          </p>
        </div>
      </footer>
    </div>
  );
}
