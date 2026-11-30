"use client";

import { useState, useCallback, useEffect } from "react";
import { useAccount, useWriteContract } from "wagmi";
import { formatUnits, parseUnits, type Address } from "viem";
import { TOKENS, CONTRACT_ADDRESSES, FAUCET_AMOUNTS } from "@/lib/constants";
import { useQuote, useSlippage } from "@/hooks/useQuote";
import { usePrivateSwap, useTokenBalance, useFaucetCooldown, formatCooldownTime } from "@/hooks/usePrivateSwap";
import { MockTokenABI } from "@/lib/contracts";

type TokenKey = "WETH" | "USDC";

interface TokenInputProps {
  label: string;
  token: TokenKey;
  amount: string;
  onAmountChange?: (value: string) => void;
  onTokenChange?: (token: TokenKey) => void;
  balance: string;
  disabled?: boolean;
  showMax?: boolean;
  onMax?: () => void;
}

function TokenInput({
  label,
  token,
  amount,
  onAmountChange,
  onTokenChange,
  balance,
  disabled,
  showMax,
  onMax,
}: TokenInputProps) {
  const tokenInfo = TOKENS[token];
  const otherToken = token === "WETH" ? "USDC" : "WETH";

  return (
    <div className="bg-void/50 border border-border rounded-lg p-4 transition-all duration-200 focus-within:border-cipher/30 focus-within:shadow-[0_0_0_3px_rgba(0,255,157,0.05)]">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs text-muted font-mono uppercase tracking-wider">{label}</span>
        <span className="text-xs text-text-secondary font-mono">
          <span className="text-muted">bal:</span> {parseFloat(balance).toFixed(4)} {tokenInfo.symbol}
          {showMax && parseFloat(balance) > 0 && (
            <button
              onClick={onMax}
              className="ml-2 text-cipher hover:text-glow text-xs font-semibold transition-all"
            >
              [MAX]
            </button>
          )}
        </span>
      </div>
      <div className="flex items-center gap-3 flex-nowrap">
        <input
          type="number"
          value={amount}
          onChange={(e) => onAmountChange?.(e.target.value)}
          placeholder="0.0"
          disabled={disabled}
          className="flex-1 min-w-0 bg-transparent text-2xl font-mono font-semibold text-text-primary outline-none disabled:text-muted placeholder:text-muted/50"
        />
        {onTokenChange ? (
          <button
            onClick={() => onTokenChange(otherToken)}
            className="token-badge hover:border-cipher/30 transition-all flex-shrink-0"
          >
            <span className="font-mono font-semibold">{tokenInfo.symbol}</span>
          </button>
        ) : (
          <div className="token-badge flex-shrink-0">
            <span className="font-mono font-semibold">{tokenInfo.symbol}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function SwapCard() {
  const { address, isConnected } = useAccount();
  const [mounted, setMounted] = useState(false);
  const [tokenIn, setTokenIn] = useState<TokenKey>("WETH");
  const [tokenOut, setTokenOut] = useState<TokenKey>("USDC");
  const [amountIn, setAmountIn] = useState("");
  const { slippage, setSlippage } = useSlippage();
  const [showSettings, setShowSettings] = useState(false);

  // Handle hydration mismatch - only check connection after mount
  useEffect(() => {
    setMounted(true);
  }, []);

  const tokenInInfo = TOKENS[tokenIn];
  const tokenOutInfo = TOKENS[tokenOut];

  const { balance: balanceIn, refetch: refetchBalanceIn } = useTokenBalance(
    tokenInInfo.address as Address,
    address
  );
  const { balance: balanceOut, refetch: refetchBalanceOut } = useTokenBalance(
    tokenOutInfo.address as Address,
    address
  );

  // Faucet cooldown tracking
  const wethCooldown = useFaucetCooldown(TOKENS.WETH.address as Address, address);
  const usdcCooldown = useFaucetCooldown(TOKENS.USDC.address as Address, address);
  const [faucetStatus, setFaucetStatus] = useState<{ loading: TokenKey | null; error: string | null }>({
    loading: null,
    error: null,
  });
  const [cooldownTick, setCooldownTick] = useState(0);

  // Update cooldown display every second
  useEffect(() => {
    const hasActiveCooldown = wethCooldown.isInCooldown || usdcCooldown.isInCooldown;
    if (!hasActiveCooldown) return;

    const interval = setInterval(() => {
      setCooldownTick(t => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [wethCooldown.isInCooldown, usdcCooldown.isInCooldown]);

  const { quote, isLoading: isQuoteLoading } = useQuote(
    tokenIn,
    tokenOut,
    amountIn,
    tokenInInfo.decimals,
    tokenOutInfo.decimals,
    slippage
  );

  const { state: swapState, executeDemoSwap, resetState } = usePrivateSwap();
  const { writeContractAsync } = useWriteContract();

  const formattedBalanceIn = formatUnits(balanceIn, tokenInInfo.decimals);
  const formattedBalanceOut = formatUnits(balanceOut, tokenOutInfo.decimals);

  const handleSwapTokens = useCallback(() => {
    setTokenIn(tokenOut);
    setTokenOut(tokenIn);
    setAmountIn("");
  }, [tokenIn, tokenOut]);

  const handleTokenInChange = useCallback(
    (token: TokenKey) => {
      if (token === tokenOut) {
        handleSwapTokens();
      } else {
        setTokenIn(token);
      }
    },
    [tokenOut, handleSwapTokens]
  );

  const handleMax = useCallback(() => {
    const formatted = formatUnits(balanceIn, tokenInInfo.decimals);
    // Leave a small buffer for gas if WETH
    const maxAmount =
      tokenIn === "WETH"
        ? Math.max(0, parseFloat(formatted) - 0.01).toString()
        : formatted;
    setAmountIn(maxAmount);
  }, [balanceIn, tokenInInfo.decimals, tokenIn]);

  const handleFaucet = useCallback(
    async (token: TokenKey) => {
      const tokenInfo = TOKENS[token];
      const cooldown = token === "WETH" ? wethCooldown : usdcCooldown;

      // Check cooldown first
      if (cooldown.isInCooldown) {
        setFaucetStatus({
          loading: null,
          error: `Please wait ${formatCooldownTime(cooldown.remainingSeconds)} before requesting more ${token}`,
        });
        return;
      }

      const amount =
        token === "WETH"
          ? parseUnits(FAUCET_AMOUNTS.WETH, 18)
          : parseUnits(FAUCET_AMOUNTS.USDC, 6);

      setFaucetStatus({ loading: token, error: null });

      try {
        await writeContractAsync({
          address: tokenInfo.address as Address,
          abi: MockTokenABI,
          functionName: "faucet",
          args: [amount],
          gas: BigInt(150000), // Explicit gas limit to avoid estimation issues
        });
        setFaucetStatus({ loading: null, error: null });
        // Refetch balances and cooldown after faucet
        setTimeout(() => {
          refetchBalanceIn();
          refetchBalanceOut();
          wethCooldown.refetch();
          usdcCooldown.refetch();
        }, 2000);
      } catch (error: unknown) {
        console.error("Faucet failed:", error);
        // Parse error message for better feedback
        let errorMessage = "Faucet request failed";
        const errorStr = error instanceof Error ? error.message : String(error);

        if (errorStr.includes("FaucetCooldown") || errorStr.includes("cooldown")) {
          errorMessage = "Please wait 1 hour between faucet requests";
          // Refetch cooldown status
          cooldown.refetch();
        } else if (errorStr.includes("FaucetAmountTooHigh")) {
          errorMessage = "Requested amount exceeds maximum";
        } else if (errorStr.includes("rejected") || errorStr.includes("denied")) {
          errorMessage = "Transaction rejected by user";
        }

        setFaucetStatus({ loading: null, error: errorMessage });
      }
    },
    [writeContractAsync, refetchBalanceIn, refetchBalanceOut, wethCooldown, usdcCooldown]
  );

  const handleSwap = useCallback(async () => {
    if (!quote || !amountIn) return;

    await executeDemoSwap(
      tokenInInfo.address as Address,
      tokenOutInfo.address as Address,
      amountIn,
      quote.amountOutMin,
      tokenInInfo.decimals,
      tokenOutInfo.decimals
    );

    // Refetch balances after swap
    setTimeout(() => {
      refetchBalanceIn();
      refetchBalanceOut();
    }, 2000);
  }, [
    quote,
    amountIn,
    executeDemoSwap,
    tokenInInfo,
    tokenOutInfo,
    refetchBalanceIn,
    refetchBalanceOut,
  ]);

  const isSwapping = swapState.step !== "idle" && swapState.step !== "complete" && swapState.step !== "error";
  // Check both isConnected and address - address may be restored from storage before isConnected becomes true
  const walletReady = mounted && (isConnected || !!address);
  const canSwap =
    walletReady &&
    amountIn &&
    parseFloat(amountIn) > 0 &&
    quote &&
    balanceIn >= parseUnits(amountIn, tokenInInfo.decimals);

  return (
    <div className="card max-w-md w-full mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold font-mono">Private Swap</h2>
        <div className="flex items-center gap-2">
          <span className="privacy-badge text-xs">
            <svg
              className="w-3.5 h-3.5"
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
            shielded
          </span>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-lg transition-all ${showSettings ? 'bg-cipher/10 text-cipher' : 'hover:bg-card-hover text-text-secondary'}`}
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="mb-4 p-4 bg-void/50 border border-border rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted font-mono uppercase tracking-wider">Slippage</span>
            <div className="flex items-center gap-1.5">
              {[0.1, 0.5, 1.0].map((value) => (
                <button
                  key={value}
                  onClick={() => setSlippage(value)}
                  className={`px-2.5 py-1 rounded text-xs font-mono transition-all ${
                    slippage === value
                      ? "bg-cipher text-void font-semibold"
                      : "bg-card hover:bg-card-hover text-text-secondary border border-border"
                  }`}
                >
                  {value}%
                </button>
              ))}
              <input
                type="number"
                value={slippage}
                onChange={(e) => setSlippage(parseFloat(e.target.value) || 0)}
                className="w-14 px-2 py-1 bg-card border border-border rounded text-xs font-mono text-center focus:outline-none focus:border-cipher/30"
              />
              <span className="text-muted text-xs font-mono">%</span>
            </div>
          </div>
        </div>
      )}

      {/* Token Inputs */}
      <div className="space-y-2">
        <TokenInput
          label="You pay"
          token={tokenIn}
          amount={amountIn}
          onAmountChange={setAmountIn}
          onTokenChange={handleTokenInChange}
          balance={formattedBalanceIn}
          showMax
          onMax={handleMax}
        />

        {/* Swap direction button */}
        <div className="flex justify-center -my-2 relative z-10">
          <button
            onClick={handleSwapTokens}
            className="p-2.5 bg-card border border-border rounded-lg hover:border-cipher/30 hover:bg-cipher/5 transition-all group"
          >
            <svg
              className="w-4 h-4 text-text-secondary group-hover:text-cipher transition-colors"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
              />
            </svg>
          </button>
        </div>

        <TokenInput
          label="You receive"
          token={tokenOut}
          amount={quote?.amountOut || ""}
          balance={formattedBalanceOut}
          disabled
        />
      </div>

      {/* Quote details */}
      {quote && (
        <div className="mt-4 p-3 bg-void/30 border border-border rounded-lg space-y-2 text-xs font-mono">
          <div className="flex justify-between">
            <span className="text-muted">rate</span>
            <span className="text-text-secondary">{quote.exchangeRate}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">impact</span>
            <span
              className={
                quote.priceImpact > 3 ? "text-error" : "text-cipher"
              }
            >
              {quote.priceImpact.toFixed(2)}%
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">min_out</span>
            <span className="text-text-secondary">
              {quote.amountOutMin} {tokenOutInfo.symbol}
            </span>
          </div>
        </div>
      )}

      {/* Swap State */}
      {swapState.step !== "idle" && (
        <div className={`mt-4 p-3 rounded-lg overflow-hidden border ${
          swapState.step === "error"
            ? "bg-error/5 border-error/20"
            : swapState.step === "complete"
            ? "bg-cipher/5 border-cipher/20"
            : "bg-void/50 border-border"
        }`}>
          <div className="flex items-start gap-2">
            {isSwapping && (
              <svg
                className="animate-spin h-4 w-4 text-cipher flex-shrink-0 mt-0.5"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            )}
            <span
              className={`text-xs font-mono break-words ${
                swapState.step === "error"
                  ? "text-error"
                  : swapState.step === "complete"
                  ? "text-cipher"
                  : "text-text-secondary"
              }`}
            >
              {swapState.step === "approving" && "> approving tokens..."}
              {swapState.step === "shielding" && "> shielding tokens..."}
              {swapState.step === "swapping" && "> executing private swap..."}
              {swapState.step === "unshielding" && "> unshielding tokens..."}
              {swapState.step === "complete" && "> swap completed successfully"}
              {swapState.step === "error" && `> error: ${swapState.error}`}
            </span>
          </div>
          {swapState.step === "error" && (
            <button
              onClick={resetState}
              className="mt-2 text-xs font-mono text-cipher hover:text-glow transition-all"
            >
              [retry]
            </button>
          )}
          {swapState.step === "complete" && (
            <button
              onClick={resetState}
              className="mt-2 text-xs font-mono text-cipher hover:text-glow transition-all"
            >
              [new swap]
            </button>
          )}
        </div>
      )}

      {/* Swap Button */}
      <button
        onClick={handleSwap}
        disabled={!canSwap || isSwapping}
        className="w-full mt-4 btn-privacy"
      >
        {!walletReady
          ? "Connect Wallet"
          : !amountIn
          ? "Enter an amount"
          : balanceIn < parseUnits(amountIn || "0", tokenInInfo.decimals)
          ? "Insufficient balance"
          : isSwapping
          ? "Swapping..."
          : "Swap Privately"}
      </button>

      {/* Faucet */}
      {walletReady && (
        <div className="mt-4 pt-4 border-t border-border">
          <p className="text-xs text-muted font-mono mb-2">// request test tokens</p>
          <div className="flex gap-2">
            <button
              onClick={() => handleFaucet("WETH")}
              disabled={faucetStatus.loading === "WETH" || wethCooldown.isInCooldown}
              className={`flex-1 px-3 py-2.5 border rounded-lg text-xs font-mono transition-all ${
                wethCooldown.isInCooldown
                  ? "bg-void/30 border-border text-muted cursor-not-allowed"
                  : "bg-card border-border hover:border-cipher/30 hover:bg-cipher/5 text-text-secondary"
              }`}
            >
              {faucetStatus.loading === "WETH" ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-3 w-3" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  requesting...
                </span>
              ) : wethCooldown.isInCooldown ? (
                <span className="text-muted">{formatCooldownTime(wethCooldown.remainingSeconds)}</span>
              ) : (
                `faucet(${FAUCET_AMOUNTS.WETH} WETH)`
              )}
            </button>
            <button
              onClick={() => handleFaucet("USDC")}
              disabled={faucetStatus.loading === "USDC" || usdcCooldown.isInCooldown}
              className={`flex-1 px-3 py-2.5 border rounded-lg text-xs font-mono transition-all ${
                usdcCooldown.isInCooldown
                  ? "bg-void/30 border-border text-muted cursor-not-allowed"
                  : "bg-card border-border hover:border-cipher/30 hover:bg-cipher/5 text-text-secondary"
              }`}
            >
              {faucetStatus.loading === "USDC" ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-3 w-3" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  requesting...
                </span>
              ) : usdcCooldown.isInCooldown ? (
                <span className="text-muted">{formatCooldownTime(usdcCooldown.remainingSeconds)}</span>
              ) : (
                `faucet(${FAUCET_AMOUNTS.USDC} USDC)`
              )}
            </button>
          </div>
          {faucetStatus.error && (
            <p className="mt-2 text-xs font-mono text-error">{faucetStatus.error}</p>
          )}
        </div>
      )}
    </div>
  );
}
