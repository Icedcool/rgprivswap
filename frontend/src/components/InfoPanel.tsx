"use client";

import { useState, useEffect, useCallback } from "react";
import { formatUnits, type Address, type Hex } from "viem";
import { useAccount, useReadContract } from "wagmi";
import { usePrivacyPool, useDeposits, type Deposit } from "@/hooks/usePrivacyPool";
import { useDirectShield, type ShieldState, type UnshieldState } from "@/hooks/useDirectShield";
import {
  formatCommitment,
  getPrivacyScoreColor,
  getPrivacyScoreDescription,
  getShieldedDeposits,
  type ShieldedDeposit,
} from "@/lib/privacy";
import { TOKENS, PRIVACY_STEPS } from "@/lib/constants";
import { MockTokenABI } from "@/lib/contracts";

type TabId = "education" | "shield" | "explorer";

interface InfoPanelProps {
  currentStep?: string;
  commitment?: Hex;
  nullifier?: Hex;
}

type TokenKey = "WETH" | "USDC";

function getTokenSymbol(tokenAddress: Address): string {
  if (tokenAddress.toLowerCase() === TOKENS.WETH.address.toLowerCase()) return "WETH";
  if (tokenAddress.toLowerCase() === TOKENS.USDC.address.toLowerCase()) return "USDC";
  return "???";
}

function getTokenDecimals(tokenAddress: Address): number {
  if (tokenAddress.toLowerCase() === TOKENS.WETH.address.toLowerCase()) return 18;
  if (tokenAddress.toLowerCase() === TOKENS.USDC.address.toLowerCase()) return 6;
  return 18;
}

function timeAgo(timestamp: bigint): string {
  const now = Math.floor(Date.now() / 1000);
  const diff = now - Number(timestamp);
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function InfoPanel({ currentStep, commitment, nullifier }: InfoPanelProps) {
  const [activeTab, setActiveTab] = useState<TabId>("education");
  const { address, isConnected } = useAccount();

  // Privacy Pool data
  const { depositsCount, anonymityInfo, refetch: refetchPool } = usePrivacyPool();
  const { deposits, isLoading: depositsLoading, refetch: refetchDeposits } = useDeposits(0, 20);

  // Shield data
  const [selectedToken, setSelectedToken] = useState<TokenKey>("WETH");
  const [amount, setAmount] = useState("");
  const [userDeposits, setUserDeposits] = useState<ShieldedDeposit[]>([]);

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

  const { data: balance } = useReadContract({
    address: tokenAddress,
    abi: MockTokenABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const refreshUserDeposits = useCallback(() => {
    setUserDeposits(getShieldedDeposits());
  }, []);

  const [refreshState, setRefreshState] = useState<"idle" | "refreshing" | "cooldown">("idle");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const refreshAll = useCallback(async () => {
    if (refreshState !== "idle") return;

    setRefreshState("refreshing");
    try {
      await Promise.all([refetchPool(), refetchDeposits()]);
      refreshUserDeposits();

      // Start 10 second cooldown
      setRefreshState("cooldown");
      setCooldownSeconds(10);
      const interval = setInterval(() => {
        setCooldownSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            setRefreshState("idle");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch {
      setRefreshState("idle");
    }
  }, [refetchPool, refetchDeposits, refreshUserDeposits, refreshState]);

  useEffect(() => {
    refreshUserDeposits();
  }, [refreshUserDeposits]);

  useEffect(() => {
    if (shieldState.step === "complete" || unshieldState.step === "complete") {
      refreshAll();
    }
  }, [shieldState.step, unshieldState.step, refreshAll]);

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

  const formattedBalance = balance ? formatUnits(balance, tokenDecimals) : "0";
  const isShielding = shieldState.step === "approving" || shieldState.step === "shielding";
  const isUnshielding = unshieldState.step === "unshielding";

  const activeDeposits = deposits.filter((d) => !d.spent);
  const spentDeposits = deposits.filter((d) => d.spent);

  const tabs: { id: TabId; label: string; icon: React.ReactNode; badge?: string; badgeColor?: string }[] = [
    {
      id: "education",
      label: "Under the Hood",
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
        </svg>
      ),
    },
    {
      id: "shield",
      label: "Shield",
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      ),
      badge: userDeposits.length > 0 ? `${userDeposits.length}` : undefined,
      badgeColor: "bg-accent",
    },
    {
      id: "explorer",
      label: "Explorer",
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      ),
      badge: anonymityInfo ? `${anonymityInfo.setSize}` : undefined,
      badgeColor: anonymityInfo ? getPrivacyScoreColor(anonymityInfo.privacyScore).replace("text-", "bg-").replace("-500", "-500/80") : undefined,
    },
  ];

  return (
    <div className="card max-w-lg w-full mx-auto overflow-visible">
      {/* Tabs */}
      <div className="flex justify-center border-b border-border mb-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            type="button"
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors ${
              activeTab === tab.id
                ? "border-accent text-accent"
                : "border-transparent text-muted hover:text-text-primary"
            }`}
          >
            {tab.icon}
            <span className="hidden sm:inline">{tab.label}</span>
            {tab.badge && (
              <span className={`px-1.5 py-0.5 text-xs rounded-full text-white ${tab.badgeColor}`}>
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="h-[540px] overflow-y-auto">
        {/* Education Tab */}
        {activeTab === "education" && (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              This demo shows how privacy pools work. When you swap, tokens go through these steps:
            </p>
            <div className="space-y-3">
              {PRIVACY_STEPS.map((step, index) => {
                const isActive = currentStep === step.title.toLowerCase().replace(" ", "-");
                return (
                  <div
                    key={step.id}
                    className={`p-3 rounded-lg border transition-colors ${
                      isActive
                        ? "border-accent bg-accent/10"
                        : "border-border bg-background"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          isActive
                            ? "bg-accent text-white"
                            : "bg-card text-muted"
                        }`}
                      >
                        {step.id}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-sm">{step.title}</h4>
                        <p className="text-xs text-muted mt-0.5">{step.description}</p>
                      </div>
                    </div>
                    <code className="block mt-2 text-xs font-mono text-accent/80 bg-background p-2 rounded overflow-x-auto">
                      {step.code}
                    </code>
                  </div>
                );
              })}
            </div>
            {(commitment || nullifier) && (
              <div className="p-3 bg-background border border-border rounded-lg">
                <h4 className="text-sm font-medium mb-2">Current Values</h4>
                {commitment && (
                  <div className="text-xs">
                    <span className="text-muted">Commitment: </span>
                    <span className="font-mono text-accent">{formatCommitment(commitment)}</span>
                  </div>
                )}
                {nullifier && (
                  <div className="text-xs mt-1">
                    <span className="text-muted">Nullifier: </span>
                    <span className="font-mono text-privacy">{formatCommitment(nullifier)}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Shield Tab */}
        {activeTab === "shield" && (
          <div className="space-y-4">
            {!isConnected && !address ? (
              <div className="text-center py-12 text-muted">
                Connect your wallet to shield tokens
              </div>
            ) : (
              <>
                <div>
                  <h4 className="text-sm font-medium mb-2">Shield Tokens</h4>
                  <p className="text-xs text-muted mb-3">
                    Deposit tokens to build the anonymity set.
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
                  <div className="relative mb-2">
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.0"
                      className="w-full p-3 pr-16 bg-background border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent"
                      disabled={isShielding}
                    />
                    <button
                      onClick={() => setAmount(formattedBalance)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-accent hover:text-accent-hover"
                    >
                      MAX
                    </button>
                  </div>

                  <div className="text-xs text-muted mb-3">
                    Balance: {parseFloat(formattedBalance).toFixed(6)} {selectedToken}
                  </div>

                  <button
                    onClick={handleShield}
                    disabled={isShielding || !amount || parseFloat(amount) <= 0}
                    className="w-full py-3 rounded-lg font-semibold transition-all bg-gradient-to-r from-accent to-privacy text-white hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isShielding ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        {shieldState.step === "approving" ? "Approving..." : "Shielding..."}
                      </span>
                    ) : (
                      "Shield Tokens"
                    )}
                  </button>

                  <StatusMessage state={shieldState} onReset={resetShieldState} type="shield" />
                </div>

                {/* User Deposits */}
                <div className="border-t border-border pt-4">
                  <h4 className="text-sm font-medium mb-2">My Shielded Deposits ({userDeposits.length})</h4>
                  {userDeposits.length === 0 ? (
                    <p className="text-xs text-muted text-center py-4">No shielded deposits yet</p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {userDeposits.map((deposit) => (
                        <div key={deposit.commitment} className="p-3 bg-background border border-border rounded-lg">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-mono text-xs text-muted">{formatCommitment(deposit.commitment)}</div>
                              <div className="text-sm font-medium">
                                {formatUnits(BigInt(deposit.amount), deposit.tokenDecimals)} {deposit.tokenSymbol}
                              </div>
                            </div>
                            <button
                              onClick={() => handleUnshield(deposit)}
                              disabled={isUnshielding}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-accent/10 text-accent hover:bg-accent/20 disabled:opacity-50 transition-colors"
                            >
                              Unshield
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <StatusMessage state={unshieldState} onReset={resetUnshieldState} type="unshield" />
                </div>
              </>
            )}
          </div>
        )}

        {/* Explorer Tab */}
        {activeTab === "explorer" && (
          <div className="space-y-4">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-background border border-border rounded-lg text-center">
                <div className="text-xl font-bold">{depositsCount}</div>
                <div className="text-xs text-muted">Total</div>
              </div>
              <div className="p-3 bg-background border border-border rounded-lg text-center">
                <div className={`text-xl font-bold ${anonymityInfo ? getPrivacyScoreColor(anonymityInfo.privacyScore) : "text-muted"}`}>
                  {anonymityInfo?.setSize ?? 0}
                </div>
                <div className="text-xs text-muted">Anonymity</div>
              </div>
              <div className="p-3 bg-background border border-border rounded-lg text-center">
                <div className={`text-xl font-bold capitalize ${anonymityInfo ? getPrivacyScoreColor(anonymityInfo.privacyScore) : "text-muted"}`}>
                  {anonymityInfo?.privacyScore ?? "N/A"}
                </div>
                <div className="text-xs text-muted">Privacy</div>
              </div>
            </div>

            {anonymityInfo && (
              <div className={`p-3 rounded-lg border text-sm ${
                anonymityInfo.privacyScore === "high" ? "bg-green-500/10 border-green-500/30 text-green-500" :
                anonymityInfo.privacyScore === "medium" ? "bg-yellow-500/10 border-yellow-500/30 text-yellow-500" :
                "bg-red-500/10 border-red-500/30 text-red-500"
              }`}>
                {getPrivacyScoreDescription(anonymityInfo.privacyScore)}
              </div>
            )}

            {/* Active Deposits */}
            <div>
              <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                <span className="w-2 h-2 bg-privacy rounded-full"></span>
                Active ({activeDeposits.length})
              </h4>
              {depositsLoading ? (
                <p className="text-xs text-muted text-center py-4">Loading...</p>
              ) : activeDeposits.length === 0 ? (
                <p className="text-xs text-muted text-center py-4">No active deposits</p>
              ) : (
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {activeDeposits.map((deposit) => (
                    <DepositRow key={deposit.commitment} deposit={deposit} />
                  ))}
                </div>
              )}
            </div>

            {/* Spent Deposits */}
            {spentDeposits.length > 0 && (
              <div>
                <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-muted rounded-full"></span>
                  Spent ({spentDeposits.length})
                </h4>
                <div className="space-y-2 max-h-32 overflow-y-auto opacity-60">
                  {spentDeposits.slice(0, 5).map((deposit) => (
                    <DepositRow key={deposit.commitment} deposit={deposit} />
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={refreshAll}
              disabled={refreshState !== "idle"}
              className="w-full text-sm text-accent hover:text-accent-hover py-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {refreshState === "refreshing" && "Fetching pool data..."}
              {refreshState === "cooldown" && `Wait ${cooldownSeconds}s`}
              {refreshState === "idle" && "Refresh Pool Data"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function DepositRow({ deposit }: { deposit: Deposit }) {
  const tokenSymbol = getTokenSymbol(deposit.token);
  const tokenDecimals = getTokenDecimals(deposit.token);
  return (
    <div className="p-2 bg-background border border-border rounded-lg flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className={`w-2 h-2 rounded-full ${deposit.spent ? "bg-muted" : "bg-privacy"}`} />
        <span className="font-mono text-xs text-muted">{formatCommitment(deposit.commitment)}</span>
      </div>
      <div className="text-right">
        <div className="text-sm font-medium">{formatUnits(deposit.amount, tokenDecimals)} {tokenSymbol}</div>
        <div className="text-xs text-muted">{timeAgo(deposit.timestamp)}</div>
      </div>
    </div>
  );
}

function StatusMessage({ state, onReset, type }: { state: ShieldState | UnshieldState; onReset: () => void; type: "shield" | "unshield" }) {
  if (state.step === "idle") return null;

  if (state.step === "complete") {
    return (
      <div className="mt-3 p-2 rounded-lg bg-green-500/10 border border-green-500/30 flex items-center justify-between">
        <span className="text-sm text-green-500">
          {type === "shield" ? "Shielded!" : "Unshielded!"}
        </span>
        <button onClick={onReset} className="text-xs text-muted hover:text-text-primary">Dismiss</button>
      </div>
    );
  }

  if (state.step === "error") {
    return (
      <div className="mt-3 p-2 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-between">
        <span className="text-sm text-red-500">{state.error}</span>
        <button onClick={onReset} className="text-xs text-muted hover:text-text-primary">Dismiss</button>
      </div>
    );
  }

  return null;
}
