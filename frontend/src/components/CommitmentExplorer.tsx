"use client";

import { useState, useEffect } from "react";
import { formatUnits, type Address } from "viem";
import { usePrivacyPool, useDeposits, type Deposit } from "@/hooks/usePrivacyPool";
import { formatCommitment, getPrivacyScoreColor, getPrivacyScoreDescription } from "@/lib/privacy";
import { TOKENS } from "@/lib/constants";

function getTokenSymbol(tokenAddress: Address): string {
  if (tokenAddress.toLowerCase() === TOKENS.WETH.address.toLowerCase()) {
    return "WETH";
  }
  if (tokenAddress.toLowerCase() === TOKENS.USDC.address.toLowerCase()) {
    return "USDC";
  }
  return "???";
}

function getTokenDecimals(tokenAddress: Address): number {
  if (tokenAddress.toLowerCase() === TOKENS.WETH.address.toLowerCase()) {
    return 18;
  }
  if (tokenAddress.toLowerCase() === TOKENS.USDC.address.toLowerCase()) {
    return 6;
  }
  return 18;
}

function formatTimestamp(timestamp: bigint): string {
  const date = new Date(Number(timestamp) * 1000);
  return date.toLocaleDateString() + " " + date.toLocaleTimeString();
}

function timeAgo(timestamp: bigint): string {
  const now = Math.floor(Date.now() / 1000);
  const diff = now - Number(timestamp);

  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

interface CommitmentExplorerProps {
  isOpen: boolean;
  onToggle: () => void;
  refreshTrigger?: number;
}

export function CommitmentExplorer({ isOpen, onToggle, refreshTrigger }: CommitmentExplorerProps) {
  const { depositsCount, anonymityInfo, refetch: refetchPool } = usePrivacyPool();
  const { deposits, isLoading, refetch: refetchDeposits } = useDeposits(0, 50);
  const [selectedDeposit, setSelectedDeposit] = useState<Deposit | null>(null);

  const refetch = () => {
    refetchPool();
    refetchDeposits();
  };

  // Refetch when triggered externally
  useEffect(() => {
    if (refreshTrigger && refreshTrigger > 0) {
      refetchPool();
      refetchDeposits();
    }
  }, [refreshTrigger, refetchPool, refetchDeposits]);

  const activeDeposits = deposits.filter((d) => !d.spent);
  const spentDeposits = deposits.filter((d) => d.spent);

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
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          <span className="font-semibold">Privacy Pool Explorer</span>
        </div>
        <div className="flex items-center gap-3">
          {anonymityInfo && (
            <span
              className={`text-sm font-medium ${getPrivacyScoreColor(
                anonymityInfo.privacyScore
              )}`}
            >
              {anonymityInfo.setSize} in pool
            </span>
          )}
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
          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="p-3 bg-background border border-border rounded-lg text-center">
              <div className="text-2xl font-bold text-text-primary">
                {depositsCount}
              </div>
              <div className="text-xs text-muted">Total Deposits</div>
            </div>
            <div className="p-3 bg-background border border-border rounded-lg text-center">
              <div
                className={`text-2xl font-bold ${
                  anonymityInfo
                    ? getPrivacyScoreColor(anonymityInfo.privacyScore)
                    : "text-muted"
                }`}
              >
                {anonymityInfo?.setSize ?? 0}
              </div>
              <div className="text-xs text-muted">Anonymity Set</div>
            </div>
            <div className="p-3 bg-background border border-border rounded-lg text-center">
              <div
                className={`text-2xl font-bold capitalize ${
                  anonymityInfo
                    ? getPrivacyScoreColor(anonymityInfo.privacyScore)
                    : "text-muted"
                }`}
              >
                {anonymityInfo?.privacyScore ?? "N/A"}
              </div>
              <div className="text-xs text-muted">Privacy Score</div>
            </div>
          </div>

          {/* Privacy Score Description */}
          {anonymityInfo && (
            <div
              className={`mb-4 p-3 rounded-lg border ${
                anonymityInfo.privacyScore === "high"
                  ? "bg-green-500/10 border-green-500/30"
                  : anonymityInfo.privacyScore === "medium"
                  ? "bg-yellow-500/10 border-yellow-500/30"
                  : "bg-red-500/10 border-red-500/30"
              }`}
            >
              <p
                className={`text-sm ${getPrivacyScoreColor(
                  anonymityInfo.privacyScore
                )}`}
              >
                {getPrivacyScoreDescription(anonymityInfo.privacyScore)}
              </p>
            </div>
          )}

          {/* Deposits List */}
          <div className="space-y-4">
            {/* Active Deposits */}
            <div>
              <h4 className="text-sm font-medium text-text-secondary mb-2 flex items-center gap-2">
                <span className="w-2 h-2 bg-privacy rounded-full"></span>
                Active Deposits ({activeDeposits.length})
              </h4>
              {isLoading ? (
                <div className="text-center py-4 text-muted">Loading...</div>
              ) : activeDeposits.length === 0 ? (
                <div className="text-center py-4 text-muted text-sm">
                  No active deposits in the pool
                </div>
              ) : (
                <div className="space-y-2">
                  {activeDeposits.map((deposit, index) => (
                    <DepositRow
                      key={deposit.commitment}
                      deposit={deposit}
                      isSelected={selectedDeposit?.commitment === deposit.commitment}
                      onClick={() =>
                        setSelectedDeposit(
                          selectedDeposit?.commitment === deposit.commitment
                            ? null
                            : deposit
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Spent Deposits */}
            {spentDeposits.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-text-secondary mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-muted rounded-full"></span>
                  Spent Deposits ({spentDeposits.length})
                </h4>
                <div className="space-y-2 opacity-50">
                  {spentDeposits.slice(0, 5).map((deposit) => (
                    <DepositRow
                      key={deposit.commitment}
                      deposit={deposit}
                      isSelected={selectedDeposit?.commitment === deposit.commitment}
                      onClick={() =>
                        setSelectedDeposit(
                          selectedDeposit?.commitment === deposit.commitment
                            ? null
                            : deposit
                        )
                      }
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Selected Deposit Details */}
          {selectedDeposit && (
            <div className="mt-4 p-4 bg-background border border-border rounded-lg">
              <h4 className="font-medium mb-3">Deposit Details</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">Commitment:</span>
                  <span className="font-mono text-xs">
                    {selectedDeposit.commitment}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Amount:</span>
                  <span>
                    {formatUnits(
                      selectedDeposit.amount,
                      getTokenDecimals(selectedDeposit.token)
                    )}{" "}
                    {getTokenSymbol(selectedDeposit.token)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Token:</span>
                  <span className="font-mono text-xs">{selectedDeposit.token}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Timestamp:</span>
                  <span>{formatTimestamp(selectedDeposit.timestamp)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Status:</span>
                  <span
                    className={
                      selectedDeposit.spent ? "text-muted" : "text-privacy"
                    }
                  >
                    {selectedDeposit.spent ? "Spent" : "Active"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Refresh Button */}
          <div className="mt-4 text-center">
            <button
              onClick={refetch}
              className="text-sm text-accent hover:text-accent-hover"
            >
              Refresh Pool Data
            </button>
          </div>

          {/* Educational Note */}
          <div className="mt-4 p-3 bg-background border border-border rounded-lg">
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
                <strong className="text-accent">Anonymity Set:</strong> The number
                of active deposits in the pool. When you withdraw, your transaction
                could have originated from any of these deposits - this is what
                provides privacy.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface DepositRowProps {
  deposit: Deposit;
  isSelected: boolean;
  onClick: () => void;
}

function DepositRow({ deposit, isSelected, onClick }: DepositRowProps) {
  const tokenSymbol = getTokenSymbol(deposit.token);
  const tokenDecimals = getTokenDecimals(deposit.token);
  const formattedAmount = formatUnits(deposit.amount, tokenDecimals);

  return (
    <button
      onClick={onClick}
      className={`w-full p-3 rounded-lg border text-left transition-colors ${
        isSelected
          ? "border-accent bg-accent/10"
          : "border-border bg-background hover:bg-card-hover"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`w-2 h-2 rounded-full ${
              deposit.spent ? "bg-muted" : "bg-privacy"
            }`}
          />
          <span className="font-mono text-xs text-muted">
            {formatCommitment(deposit.commitment)}
          </span>
        </div>
        <div className="text-right">
          <div className="text-sm font-medium">
            {formattedAmount} {tokenSymbol}
          </div>
          <div className="text-xs text-muted">{timeAgo(deposit.timestamp)}</div>
        </div>
      </div>
    </button>
  );
}
