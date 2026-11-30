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
            className={`flex items-center gap-2 px-4 py-3 text-xs font-mono font-medium border-b -mb-px transition-all ${
              activeTab === tab.id
                ? "border-cipher text-cipher"
                : "border-transparent text-muted hover:text-text-secondary"
            }`}
          >
            <span className={activeTab === tab.id ? "text-cipher" : ""}>{tab.icon}</span>
            <span className="hidden sm:inline">{tab.label}</span>
            {tab.badge && (
              <span className={`px-1.5 py-0.5 text-xs rounded font-mono ${
                activeTab === tab.id ? "bg-cipher/20 text-cipher" : "bg-border text-text-secondary"
              }`}>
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
            <p className="text-xs font-mono text-text-secondary">
              // privacy pool execution flow
            </p>
            <div className="space-y-3">
              {PRIVACY_STEPS.map((step, index) => {
                const isActive = currentStep === step.title.toLowerCase().replace(" ", "-");
                return (
                  <div
                    key={step.id}
                    className={`p-3 rounded-lg border transition-all ${
                      isActive
                        ? "border-cipher/30 bg-cipher/5"
                        : "border-border bg-void/30"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-6 h-6 rounded flex items-center justify-center text-xs font-mono font-bold ${
                          isActive
                            ? "bg-cipher text-void shadow-glow"
                            : "bg-card text-muted border border-border"
                        }`}
                      >
                        {step.id}
                      </div>
                      <div className="flex-1">
                        <h4 className={`font-mono text-sm ${isActive ? "text-cipher" : "text-text-primary"}`}>{step.title}</h4>
                        <p className="text-xs text-text-secondary mt-0.5">{step.description}</p>
                      </div>
                    </div>
                    <code className={`block mt-2 text-xs font-mono p-2 rounded overflow-x-auto ${
                      isActive ? "text-cipher bg-void/50" : "text-cipher/60 bg-void/30"
                    }`}>
                      {step.code}
                    </code>
                  </div>
                );
              })}
            </div>
            {(commitment || nullifier) && (
              <div className="p-3 bg-void/50 border border-cipher/20 rounded-lg">
                <h4 className="text-xs font-mono text-cipher mb-2">// current_state</h4>
                {commitment && (
                  <div className="text-xs font-mono">
                    <span className="text-muted">commitment: </span>
                    <span className="text-cipher">{formatCommitment(commitment)}</span>
                  </div>
                )}
                {nullifier && (
                  <div className="text-xs font-mono mt-1">
                    <span className="text-muted">nullifier: </span>
                    <span className="text-signal">{formatCommitment(nullifier)}</span>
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
              <div className="text-center py-12 text-muted font-mono text-sm">
                // connect wallet to shield tokens
              </div>
            ) : (
              <>
                <div>
                  <h4 className="text-xs font-mono text-cipher mb-2">// shield_tokens</h4>
                  <p className="text-xs text-text-secondary mb-3 font-mono">
                    Deposit tokens to build the anonymity set.
                  </p>

                  {/* Token Selection */}
                  <div className="flex gap-2 mb-3">
                    {(["WETH", "USDC"] as TokenKey[]).map((token) => (
                      <button
                        key={token}
                        onClick={() => setSelectedToken(token)}
                        className={`px-4 py-2 rounded-lg border text-xs font-mono font-medium transition-all ${
                          selectedToken === token
                            ? "border-cipher bg-cipher/10 text-cipher"
                            : "border-border bg-void/30 hover:border-cipher/30 text-text-secondary"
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
                      className="w-full p-3 pr-16 bg-void/50 border border-border rounded-lg text-text-primary font-mono focus:outline-none focus:border-cipher/30 transition-all"
                      disabled={isShielding}
                    />
                    <button
                      onClick={() => setAmount(formattedBalance)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-cipher hover:text-glow transition-all"
                    >
                      [MAX]
                    </button>
                  </div>

                  <div className="text-xs font-mono text-muted mb-3">
                    bal: {parseFloat(formattedBalance).toFixed(6)} {selectedToken}
                  </div>

                  <button
                    onClick={handleShield}
                    disabled={isShielding || !amount || parseFloat(amount) <= 0}
                    className="w-full btn-privacy"
                  >
                    {isShielding ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        {shieldState.step === "approving" ? "approving..." : "shielding..."}
                      </span>
                    ) : (
                      "shield tokens"
                    )}
                  </button>

                  <StatusMessage state={shieldState} onReset={resetShieldState} type="shield" />
                </div>

                {/* User Deposits */}
                <div className="border-t border-border pt-4">
                  <h4 className="text-xs font-mono text-text-secondary mb-2">// my_deposits [{userDeposits.length}]</h4>
                  {userDeposits.length === 0 ? (
                    <p className="text-xs font-mono text-muted text-center py-4">no shielded deposits</p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {userDeposits.map((deposit) => (
                        <div key={deposit.commitment} className="p-3 bg-void/30 border border-border rounded-lg hover:border-cipher/20 transition-all">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-mono text-xs text-cipher/60">{formatCommitment(deposit.commitment)}</div>
                              <div className="text-sm font-mono font-medium text-text-primary">
                                {formatUnits(BigInt(deposit.amount), deposit.tokenDecimals)} {deposit.tokenSymbol}
                              </div>
                            </div>
                            <button
                              onClick={() => handleUnshield(deposit)}
                              disabled={isUnshielding}
                              className="px-3 py-1.5 rounded text-xs font-mono font-medium bg-cipher/10 text-cipher hover:bg-cipher/20 disabled:opacity-50 transition-all border border-cipher/20"
                            >
                              unshield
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
              <div className="p-3 bg-void/30 border border-border rounded-lg text-center">
                <div className="text-xl font-mono font-bold text-text-primary">{depositsCount}</div>
                <div className="text-xs font-mono text-muted">total</div>
              </div>
              <div className="p-3 bg-void/30 border border-border rounded-lg text-center">
                <div className={`text-xl font-mono font-bold ${anonymityInfo ? getPrivacyScoreColor(anonymityInfo.privacyScore).replace("text-green-500", "text-cipher").replace("text-yellow-500", "text-alert").replace("text-red-500", "text-error") : "text-muted"}`}>
                  {anonymityInfo?.setSize ?? 0}
                </div>
                <div className="text-xs font-mono text-muted">anon_set</div>
              </div>
              <div className="p-3 bg-void/30 border border-border rounded-lg text-center">
                <div className={`text-xl font-mono font-bold capitalize ${anonymityInfo ? getPrivacyScoreColor(anonymityInfo.privacyScore).replace("text-green-500", "text-cipher").replace("text-yellow-500", "text-alert").replace("text-red-500", "text-error") : "text-muted"}`}>
                  {anonymityInfo?.privacyScore ?? "N/A"}
                </div>
                <div className="text-xs font-mono text-muted">privacy</div>
              </div>
            </div>

            {anonymityInfo && (
              <div className={`p-3 rounded-lg border text-xs font-mono ${
                anonymityInfo.privacyScore === "high" ? "bg-cipher/5 border-cipher/20 text-cipher" :
                anonymityInfo.privacyScore === "medium" ? "bg-alert/5 border-alert/20 text-alert" :
                "bg-error/5 border-error/20 text-error"
              }`}>
                {getPrivacyScoreDescription(anonymityInfo.privacyScore)}
              </div>
            )}

            {/* Active Deposits */}
            <div>
              <h4 className="text-xs font-mono text-text-secondary mb-2 flex items-center gap-2">
                <span className="w-2 h-2 bg-cipher rounded-full shadow-glow"></span>
                active [{activeDeposits.length}]
              </h4>
              {depositsLoading ? (
                <p className="text-xs font-mono text-muted text-center py-4">loading...</p>
              ) : activeDeposits.length === 0 ? (
                <p className="text-xs font-mono text-muted text-center py-4">no active deposits</p>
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
                <h4 className="text-xs font-mono text-text-secondary mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-muted rounded-full"></span>
                  spent [{spentDeposits.length}]
                </h4>
                <div className="space-y-2 max-h-32 overflow-y-auto opacity-50">
                  {spentDeposits.slice(0, 5).map((deposit) => (
                    <DepositRow key={deposit.commitment} deposit={deposit} />
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={refreshAll}
              disabled={refreshState !== "idle"}
              className="w-full text-xs font-mono text-cipher hover:text-glow py-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {refreshState === "refreshing" && "> fetching pool data..."}
              {refreshState === "cooldown" && `> cooldown: ${cooldownSeconds}s`}
              {refreshState === "idle" && "[refresh pool data]"}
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
    <div className="p-2 bg-void/30 border border-border rounded-lg flex items-center justify-between hover:border-cipher/20 transition-all">
      <div className="flex items-center gap-2">
        <span className={`w-1.5 h-1.5 rounded-full ${deposit.spent ? "bg-muted" : "bg-cipher shadow-glow"}`} />
        <span className="font-mono text-xs text-cipher/60">{formatCommitment(deposit.commitment)}</span>
      </div>
      <div className="text-right">
        <div className="text-sm font-mono font-medium text-text-primary">{formatUnits(deposit.amount, tokenDecimals)} {tokenSymbol}</div>
        <div className="text-xs font-mono text-muted">{timeAgo(deposit.timestamp)}</div>
      </div>
    </div>
  );
}

function StatusMessage({ state, onReset, type }: { state: ShieldState | UnshieldState; onReset: () => void; type: "shield" | "unshield" }) {
  if (state.step === "idle") return null;

  if (state.step === "complete") {
    return (
      <div className="mt-3 p-2 rounded-lg bg-cipher/5 border border-cipher/20 flex items-center justify-between">
        <span className="text-xs font-mono text-cipher">
          {type === "shield" ? "> shielded successfully" : "> unshielded successfully"}
        </span>
        <button onClick={onReset} className="text-xs font-mono text-muted hover:text-cipher transition-colors">[dismiss]</button>
      </div>
    );
  }

  if (state.step === "error") {
    return (
      <div className="mt-3 p-2 rounded-lg bg-error/5 border border-error/20 flex items-center justify-between">
        <span className="text-xs font-mono text-error">{state.error}</span>
        <button onClick={onReset} className="text-xs font-mono text-muted hover:text-error transition-colors">[dismiss]</button>
      </div>
    );
  }

  return null;
}
