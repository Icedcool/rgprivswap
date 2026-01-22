"use client";

import { useState, useEffect, useCallback } from "react";
import { parseUnits, formatUnits, type Address } from "viem";
import { DEFAULT_SLIPPAGE } from "@/lib/constants";

export interface Quote {
  amountIn: string;
  amountOut: string;
  amountOutMin: string;
  priceImpact: number;
  exchangeRate: string;
  path: Address[];
}

// Mock exchange rate for demo purposes
// In production, you'd fetch this from Uniswap quoter or an API
const MOCK_RATES: Record<string, number> = {
  "WETH-USDC": 2000, // 1 WETH = 2000 USDC
  "USDC-WETH": 0.0005, // 1 USDC = 0.0005 WETH
};

function getMockRate(tokenInSymbol: string, tokenOutSymbol: string): number {
  const key = `${tokenInSymbol}-${tokenOutSymbol}`;
  return MOCK_RATES[key] || 1;
}

export function useQuote(
  tokenInSymbol: string,
  tokenOutSymbol: string,
  amountIn: string,
  tokenInDecimals: number,
  tokenOutDecimals: number,
  slippage: number = DEFAULT_SLIPPAGE
) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchQuote = useCallback(async () => {
    if (!amountIn || parseFloat(amountIn) === 0) {
      setQuote(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 300));

      const rate = getMockRate(tokenInSymbol, tokenOutSymbol);
      const amountInFloat = parseFloat(amountIn);
      const amountOutFloat = amountInFloat * rate;

      // Simulated price impact (small for display purposes)
      const priceImpact = Math.min(amountInFloat * 0.01, 5); // Max 5% impact
      const adjustedAmountOut = amountOutFloat * (1 - priceImpact / 100);

      // Calculate min amount out with slippage
      // Add extra 1% buffer for Uniswap pool rate differences
      const totalSlippage = slippage + 1;
      const amountOutMin = adjustedAmountOut * (1 - totalSlippage / 100);

      setQuote({
        amountIn,
        amountOut: adjustedAmountOut.toFixed(tokenOutDecimals > 6 ? 6 : tokenOutDecimals),
        amountOutMin: amountOutMin.toFixed(tokenOutDecimals > 6 ? 6 : tokenOutDecimals),
        priceImpact,
        exchangeRate: `1 ${tokenInSymbol} = ${rate.toLocaleString()} ${tokenOutSymbol}`,
        path: [], // Would contain actual swap path in production
      });
    } catch (err) {
      setError("Failed to fetch quote");
      setQuote(null);
    } finally {
      setIsLoading(false);
    }
  }, [amountIn, tokenInSymbol, tokenOutSymbol, tokenInDecimals, tokenOutDecimals, slippage]);

  useEffect(() => {
    const timeoutId = setTimeout(fetchQuote, 500); // Debounce
    return () => clearTimeout(timeoutId);
  }, [fetchQuote]);

  return { quote, isLoading, error, refetch: fetchQuote };
}

export function useSlippage(initialSlippage: number = DEFAULT_SLIPPAGE) {
  const [slippage, setSlippage] = useState(initialSlippage);

  const setSlippageWithValidation = useCallback((value: number) => {
    if (value < 0) {
      setSlippage(0);
    } else if (value > 50) {
      setSlippage(50);
    } else {
      setSlippage(value);
    }
  }, []);

  return { slippage, setSlippage: setSlippageWithValidation };
}
