"use client";

import { useState } from "react";
import { usePrivacyMode } from "@/lib/privacy/context";
import { type PrivacyMode, RAILGUN_FEATURES, MOCK_FEATURES } from "@/lib/privacy/types";

export function PrivacyModeToggle() {
  const { mode, setMode, features, isRailgunAvailable } = usePrivacyMode();
  const [showInfo, setShowInfo] = useState(false);

  const handleModeChange = (newMode: PrivacyMode) => {
    if (newMode === "railgun" && !isRailgunAvailable) {
      return;
    }
    setMode(newMode);
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2 p-1 bg-background border border-border rounded-lg">
        <button
          onClick={() => handleModeChange("mock")}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
            mode === "mock"
              ? "bg-accent text-white"
              : "text-muted hover:text-text-primary"
          }`}
        >
          Educational
        </button>
        <button
          onClick={() => handleModeChange("railgun")}
          disabled={!isRailgunAvailable}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
            mode === "railgun"
              ? "bg-privacy text-white"
              : "text-muted hover:text-text-primary"
          } ${!isRailgunAvailable ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          Railgun
        </button>
        <button
          onClick={() => setShowInfo(!showInfo)}
          className="p-1 text-muted hover:text-text-primary"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>
      </div>

      {showInfo && (
        <div className="absolute top-full right-0 mt-2 w-80 p-4 bg-card border border-border rounded-xl shadow-lg z-50">
          <div className="flex justify-between items-start mb-3">
            <h4 className="font-semibold">Privacy Mode</h4>
            <button onClick={() => setShowInfo(false)} className="text-muted hover:text-text-primary">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="space-y-4">
            {/* Educational Mode */}
            <div className={`p-3 rounded-lg border ${mode === "mock" ? "border-accent bg-accent/10" : "border-border"}`}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm font-medium">Educational (Mock)</span>
                {mode === "mock" && <span className="text-xs text-accent">Active</span>}
              </div>
              <ul className="text-xs text-muted space-y-1">
                <li>• No real privacy (for learning)</li>
                <li>• Instant transactions</li>
                <li>• Sepolia testnet</li>
                <li>• No fees</li>
              </ul>
            </div>

            {/* Railgun Mode */}
            <div className={`p-3 rounded-lg border ${mode === "railgun" ? "border-privacy bg-privacy/10" : "border-border"}`}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm font-medium">Railgun (Real Privacy)</span>
                {mode === "railgun" && <span className="text-xs text-privacy">Active</span>}
                {!isRailgunAvailable && <span className="text-xs text-yellow-500">Setup Required</span>}
              </div>
              <ul className="text-xs text-muted space-y-1">
                <li>• Real ZK-SNARK privacy</li>
                <li>• Proof generation: 20-30s</li>
                <li>• {RAILGUN_FEATURES.standbyPeriodHours}h standby after shield</li>
                <li>• {RAILGUN_FEATURES.shieldFeePercent}% shield fee</li>
                <li>• Mainnet/Polygon/BNB</li>
              </ul>
            </div>

            {/* Current mode features */}
            <div className="pt-3 border-t border-border">
              <p className="text-xs text-muted">
                {mode === "mock" ? (
                  <>
                    <strong className="text-accent">Educational mode</strong> uses mock contracts to demonstrate
                    privacy pool concepts without real cryptography. Perfect for learning!
                  </>
                ) : (
                  <>
                    <strong className="text-privacy">Railgun mode</strong> uses real zero-knowledge proofs
                    for actual transaction privacy. Requires wallet setup and artifact download.
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
