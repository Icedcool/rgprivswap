"use client";

import { useState, useEffect } from "react";
import { formatUnits, type Address } from "viem";
import { useAccount, useReadContract } from "wagmi";
import { useDirectShield, type ShieldState, type UnshieldState } from "@/hooks/useDirectShield";
import { getShieldedDeposits, type ShieldedDeposit, formatCommitment } from "@/lib/privacy";
import { TOKENS } from "@/lib/constants";
import { MockTokenABI } from "@/lib/contracts";

interface ShieldPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  onDepositChange?: () => void;
}

type TokenKey = "WETH" | "USDC";

export function ShieldPanel({ isOpen, onToggle, onDepositChange }: ShieldPanelProps) {
  const { address, isConnected } = useAccount();
  const [selectedToken, setSelectedToken] = useState<TokenKey>("WETH");
  const [amount, setAmount] = useState("");
  const [deposits, setDeposits] = useState<ShieldedDeposit[]>([]);
  const [selectedDeposit, setSelectedDeposit] = useState<ShieldedDeposit | null>(null);

  const {
    shieldState,
    unshieldState,
    shieldTokens,
    unshieldTokens,
    resetShieldState,
    resetUnshieldState,
  } = useDirectShield();

  const tokenAddress = TOKENS[selectedToken].address as Address;
  const tokenDecimals = TOKENS[selectedToken].decimals;

  // Read balance
  const { data: balance } = useReadContract({
    address: tokenAddress,
    abi: MockTokenABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  // Refresh deposits list
  const refreshDeposits = () => {
    const stored = getShieldedDeposits();
    setDeposits(stored);
  };

  useEffect(() => {
    refreshDeposits();
  }, []);

  // Refresh after successful shield/unshield
  useEffect(() => {
    if (shieldState.step === "complete" || unshieldState.step === "complete") {
      refreshDeposits();
      onDepositChange?.();
    }
  }, [shieldState.step, unshieldState.step, onDepositChange]);

  const handleShield = async () => {
    if (!amount || parseFloat(amount) <= 0) return;
    await shieldTokens(tokenAddress, amount, tokenDecimals, selectedToken);
    if (shieldState.step === "complete") {
      setAmount("");
    }
  };

  const handleUnshield = async (deposit: ShieldedDeposit) => {
    await unshieldTokens(deposit);
  };

  const formattedBalance = balance
    ? formatUnits(balance, tokenDecimals)
    : "0";

  const isShielding = shieldState.step === "approving" || shieldState.step === "shielding";
  const isUnshielding = unshieldState.step === "unshielding";

  return (
    <div className="card max-w-2xl w-full mx-auto mt-4">
      {/* Toggle Header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-2 -m-2 hover:bg-card-hover rounded-lg transition-colors"
      >
        <div className="flex items-center gap-2">
          <svg
            className="w-5 h-5 text-privacy"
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
          <span className="font-semibold">Shield & Unshield</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">
            {deposits.length} deposit{deposits.length !== 1 ? "s" : ""}
          </span>
          <svg
            className={`w-5 h-5 text-muted transition-transform ${
              isOpen ? "rotate-180" : ""
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </div>
      </button>

      {isOpen && (
        <div className="mt-4 pt-4 border-t border-border">
          {!isConnected && !address ? (
            <div className="text-center py-8 text-muted">
              Connect your wallet to shield tokens
            </div>
          ) : (
            <>
              {/* Shield Section */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-text-secondary mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 bg-privacy rounded-full"></span>
                  Shield Tokens
                </h4>
                <p className="text-xs text-muted mb-4">
                  Deposit tokens into the privacy pool to build the anonymity set.
                  Your deposit will be stored locally for later withdrawal.
                </p>

                {/* Token Selection */}
                <div className="flex gap-2 mb-3">
                  {(["WETH", "USDC"] as TokenKey[]).map((token) => (
                    <button
                      key={token}
                      onClick={() => setSelectedToken(token)}
                      className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                        selectedToken === token
                          ? "border-accent bg-accent/10 text-accent"
                          : "border-border bg-background hover:bg-card-hover text-text-secondary"
                      }`}
                    >
                      {token}
                    </button>
                  ))}
                </div>

                {/* Amount Input */}
                <div className="relative mb-3">
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.0"
                    className="w-full p-3 pr-20 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent"
                    disabled={isShielding}
                  />
                  <button
                    onClick={() => setAmount(formattedBalance)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-accent hover:text-accent-hover"
                  >
                    MAX
                  </button>
                </div>

                <div className="flex justify-between text-xs text-muted mb-4">
                  <span>Balance: {parseFloat(formattedBalance).toFixed(6)} {selectedToken}</span>
                </div>

                {/* Shield Button */}
                <button
                  onClick={handleShield}
                  disabled={isShielding || !amount || parseFloat(amount) <= 0}
                  className="w-full py-3 rounded-lg font-semibold transition-all bg-gradient-to-r from-accent to-privacy text-white hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isShielding ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      {shieldState.step === "approving" ? "Approving..." : "Shielding..."}
                    </span>
                  ) : (
                    "Shield Tokens"
                  )}
                </button>

                {/* Shield Status */}
                <ShieldStatus state={shieldState} onReset={resetShieldState} />
              </div>

              {/* Divider */}
              <div className="border-t border-border my-6" />

              {/* My Deposits Section */}
              <div>
                <h4 className="text-sm font-medium text-text-secondary mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 bg-accent rounded-full"></span>
                  My Shielded Deposits ({deposits.length})
                </h4>

                {deposits.length === 0 ? (
                  <div className="text-center py-4 text-muted text-sm">
                    No shielded deposits. Shield tokens above to get started.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {deposits.map((deposit) => (
                      <div
                        key={deposit.commitment}
                        className={`p-3 rounded-lg border transition-colors ${
                          selectedDeposit?.commitment === deposit.commitment
                            ? "border-accent bg-accent/10"
                            : "border-border bg-background hover:bg-card-hover"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-mono text-xs text-muted">
                              {formatCommitment(deposit.commitment)}
                            </div>
                            <div className="text-sm font-medium mt-1">
                              {formatUnits(BigInt(deposit.amount), deposit.tokenDecimals)}{" "}
                              {deposit.tokenSymbol}
                            </div>
                          </div>
                          <button
                            onClick={() => handleUnshield(deposit)}
                            disabled={isUnshielding}
                            className="px-4 py-2 rounded-lg text-sm font-medium bg-accent/10 text-accent hover:bg-accent/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          >
                            {isUnshielding && selectedDeposit?.commitment === deposit.commitment
                              ? "Unshielding..."
                              : "Unshield"}
                          </button>
                        </div>
                        <div className="text-xs text-muted mt-2">
                          Shielded {new Date(deposit.timestamp).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Unshield Status */}
                <UnshieldStatus state={unshieldState} onReset={resetUnshieldState} />
              </div>

              {/* Educational Note */}
              <div className="mt-6 p-3 bg-background border border-border rounded-lg">
                <div className="flex items-start gap-2">
                  <svg
                    className="w-5 h-5 text-accent flex-shrink-0 mt-0.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <p className="text-sm text-muted">
                    <strong className="text-accent">Building Anonymity:</strong> When you
                    shield tokens, they join the privacy pool. The more deposits in the pool,
                    the larger the anonymity set, and the better the privacy for everyone.
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ShieldStatus({ state, onReset }: { state: ShieldState; onReset: () => void }) {
  if (state.step === "idle") return null;

  if (state.step === "complete") {
    return (
      <div className="mt-3 p-3 rounded-lg bg-green-500/10 border border-green-500/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-green-500">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="text-sm font-medium">Tokens shielded successfully!</span>
          </div>
          <button onClick={onReset} className="text-xs text-muted hover:text-text-primary">
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  if (state.step === "error") {
    return (
      <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-red-500">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span className="text-sm">{state.error}</span>
          </div>
          <button onClick={onReset} className="text-xs text-muted hover:text-text-primary">
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  return null;
}

function UnshieldStatus({ state, onReset }: { state: UnshieldState; onReset: () => void }) {
  if (state.step === "idle") return null;

  if (state.step === "complete") {
    return (
      <div className="mt-3 p-3 rounded-lg bg-green-500/10 border border-green-500/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-green-500">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="text-sm font-medium">Tokens unshielded successfully!</span>
          </div>
          <button onClick={onReset} className="text-xs text-muted hover:text-text-primary">
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  if (state.step === "error") {
    return (
      <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-red-500">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span className="text-sm">{state.error}</span>
          </div>
          <button onClick={onReset} className="text-xs text-muted hover:text-text-primary">
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  return null;
}
