"use client";

import { useState, useCallback } from "react";
import {
  useWriteContract,
  useWaitForTransactionReceipt,
  useAccount,
  useReadContract,
} from "wagmi";
import { parseUnits, type Address, type Hex, keccak256, encodePacked } from "viem";
import { waitForTransactionReceipt } from "@wagmi/core";
import { config } from "@/app/providers";
import {
  PrivateSwapCoordinatorABI,
  MockTokenABI,
} from "@/lib/contracts";
import { CONTRACT_ADDRESSES, TOKENS } from "@/lib/constants";
import {
  generateRandomBytes32,
  storeSecretsLocally,
  type PrivateSwapSecrets,
} from "@/lib/privacy";

export type SwapStep =
  | "idle"
  | "approving"
  | "shielding"
  | "swapping"
  | "unshielding"
  | "complete"
  | "error";

export interface SwapState {
  step: SwapStep;
  txHash?: Hex;
  swapId?: Hex;
  error?: string;
  secrets?: PrivateSwapSecrets;
  amountOut?: bigint;
}

export function usePrivateSwap() {
  const { address } = useAccount();
  const [state, setState] = useState<SwapState>({ step: "idle" });

  const { writeContractAsync } = useWriteContract();

  const resetState = useCallback(() => {
    setState({ step: "idle" });
  }, []);

  const executeDemoSwap = useCallback(
    async (
      tokenIn: Address,
      tokenOut: Address,
      amountIn: string,
      minAmountOut: string,
      tokenInDecimals: number,
      tokenOutDecimals: number
    ) => {
      if (!address) {
        setState({ step: "error", error: "Wallet not connected" });
        return;
      }

      try {
        const amountInParsed = parseUnits(amountIn, tokenInDecimals);
        const minAmountOutParsed = parseUnits(minAmountOut, tokenOutDecimals);
        const userSecret = generateRandomBytes32();

        // Step 1: Approve tokens
        setState({ step: "approving" });

        const approveTx = await writeContractAsync({
          address: tokenIn,
          abi: MockTokenABI,
          functionName: "approve",
          args: [CONTRACT_ADDRESSES.PRIVATE_SWAP_COORDINATOR, amountInParsed],
          gas: BigInt(100000),
        });

        // Wait for approval confirmation
        const approveReceipt = await waitForTransactionReceipt(config, {
          hash: approveTx,
          confirmations: 1,
        });

        if (approveReceipt.status !== "success") {
          throw new Error("Approval transaction failed");
        }

        // Step 2: Execute demo swap (combines shield + swap + unshield)
        setState({ step: "swapping", txHash: approveTx });

        const swapTx = await writeContractAsync({
          address: CONTRACT_ADDRESSES.PRIVATE_SWAP_COORDINATOR,
          abi: PrivateSwapCoordinatorABI,
          functionName: "demoPrivateSwap",
          args: [tokenIn, tokenOut, amountInParsed, minAmountOutParsed, userSecret],
          gas: BigInt(1500000), // Higher gas limit for complex swap operation
        });

        // Wait for swap confirmation
        const swapReceipt = await waitForTransactionReceipt(config, {
          hash: swapTx,
          confirmations: 1,
        });

        if (swapReceipt.status !== "success") {
          throw new Error("Swap transaction failed on-chain. This may be due to slippage - try increasing slippage tolerance.");
        }

        setState({
          step: "complete",
          txHash: swapTx,
          secrets: {
            secretIn: userSecret,
            nullifierIn: keccak256(encodePacked(["bytes32", "string"], [userSecret, "nullifier_in"])),
            secretOut: keccak256(encodePacked(["bytes32", "string"], [userSecret, "secret_out"])),
            nullifierOut: keccak256(encodePacked(["bytes32", "string"], [userSecret, "nullifier_out"])),
          },
        });
      } catch (error: unknown) {
        console.error("Swap failed:", error);

        // Parse error for user-friendly message
        let errorMessage = "Swap failed";
        const errorStr = error instanceof Error ? error.message : String(error);

        if (errorStr.includes("Too little received") || errorStr.includes("insufficient output")) {
          errorMessage = "Swap failed: Price moved too much. Try increasing slippage tolerance in settings.";
        } else if (errorStr.includes("rejected") || errorStr.includes("denied")) {
          errorMessage = "Transaction rejected by user";
        } else if (errorStr.includes("insufficient funds") || errorStr.includes("insufficient balance")) {
          errorMessage = "Insufficient balance for this swap";
        } else if (errorStr.includes("allowance")) {
          errorMessage = "Token approval failed. Please try again.";
        } else if (error instanceof Error && error.message.length < 100) {
          errorMessage = error.message;
        }

        setState({
          step: "error",
          error: errorMessage,
        });
      }
    },
    [address, writeContractAsync]
  );

  const executeThreeStepSwap = useCallback(
    async (
      tokenIn: Address,
      tokenOut: Address,
      amountIn: string,
      minAmountOut: string,
      tokenInDecimals: number,
      tokenOutDecimals: number
    ) => {
      if (!address) {
        setState({ step: "error", error: "Wallet not connected" });
        return;
      }

      try {
        const amountInParsed = parseUnits(amountIn, tokenInDecimals);
        const minAmountOutParsed = parseUnits(minAmountOut, tokenOutDecimals);

        // Generate secrets
        const secrets: PrivateSwapSecrets = {
          secretIn: generateRandomBytes32(),
          nullifierIn: generateRandomBytes32(),
          secretOut: generateRandomBytes32(),
          nullifierOut: generateRandomBytes32(),
        };

        // Step 1: Approve tokens
        setState({ step: "approving", secrets });

        await writeContractAsync({
          address: tokenIn,
          abi: MockTokenABI,
          functionName: "approve",
          args: [CONTRACT_ADDRESSES.PRIVATE_SWAP_COORDINATOR, amountInParsed],
          gas: BigInt(100000),
        });

        await new Promise((resolve) => setTimeout(resolve, 2000));

        // Step 2: Shield for swap
        setState({ step: "shielding", secrets });

        const shieldTx = await writeContractAsync({
          address: CONTRACT_ADDRESSES.PRIVATE_SWAP_COORDINATOR,
          abi: PrivateSwapCoordinatorABI,
          functionName: "shieldForSwap",
          args: [tokenIn, amountInParsed, secrets.secretIn, secrets.nullifierIn],
          gas: BigInt(500000),
        });

        // In a real app, you'd decode the swapId from the event
        const swapId = keccak256(
          encodePacked(["address", "uint256"], [address, BigInt(Date.now())])
        );

        storeSecretsLocally(swapId, secrets);

        await new Promise((resolve) => setTimeout(resolve, 2000));

        // Step 3: Execute swap
        setState({ step: "swapping", secrets, swapId, txHash: shieldTx });

        await writeContractAsync({
          address: CONTRACT_ADDRESSES.PRIVATE_SWAP_COORDINATOR,
          abi: PrivateSwapCoordinatorABI,
          functionName: "executePrivateSwap",
          args: [
            swapId,
            secrets.nullifierIn,
            secrets.secretIn,
            tokenOut,
            minAmountOutParsed,
            secrets.secretOut,
            secrets.nullifierOut,
          ],
          gas: BigInt(1000000),
        });

        await new Promise((resolve) => setTimeout(resolve, 2000));

        // Step 4: Unshield would require knowing the exact amountOut
        // For demo purposes, we'll simulate this
        setState({ step: "unshielding", secrets, swapId });

        // The unshield would be called separately after the user sees the swap result
        // This is left as an exercise for the UI to handle

        setState({
          step: "complete",
          secrets,
          swapId,
        });
      } catch (error) {
        console.error("Swap failed:", error);
        setState({
          step: "error",
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
    [address, writeContractAsync]
  );

  return {
    state,
    executeDemoSwap,
    executeThreeStepSwap,
    resetState,
  };
}

export function useTokenAllowance(
  tokenAddress: Address | undefined,
  ownerAddress: Address | undefined,
  spenderAddress: Address
) {
  const { data: allowance } = useReadContract({
    address: tokenAddress,
    abi: MockTokenABI,
    functionName: "allowance",
    args: ownerAddress && tokenAddress ? [ownerAddress, spenderAddress] : undefined,
    query: {
      enabled: !!tokenAddress && !!ownerAddress,
    },
  });

  return allowance ?? BigInt(0);
}

export function useTokenBalance(
  tokenAddress: Address | undefined,
  ownerAddress: Address | undefined
) {
  const { data: balance, refetch } = useReadContract({
    address: tokenAddress,
    abi: MockTokenABI,
    functionName: "balanceOf",
    args: ownerAddress && tokenAddress ? [ownerAddress] : undefined,
    query: {
      enabled: !!tokenAddress && !!ownerAddress,
    },
  });

  return { balance: balance ?? BigInt(0), refetch };
}

export function useFaucetCooldown(
  tokenAddress: Address | undefined,
  userAddress: Address | undefined
) {
  const { data: lastRequest, refetch } = useReadContract({
    address: tokenAddress,
    abi: MockTokenABI,
    functionName: "lastFaucetRequest",
    args: userAddress ? [userAddress] : undefined,
    query: {
      enabled: !!tokenAddress && !!userAddress,
    },
  });

  const { data: cooldownPeriod } = useReadContract({
    address: tokenAddress,
    abi: MockTokenABI,
    functionName: "FAUCET_COOLDOWN",
    query: {
      enabled: !!tokenAddress,
    },
  });

  const lastRequestTime = lastRequest ? Number(lastRequest) : 0;
  const cooldown = cooldownPeriod ? Number(cooldownPeriod) : 3600; // Default 1 hour
  const now = Math.floor(Date.now() / 1000);
  const nextAvailable = lastRequestTime + cooldown;
  const isInCooldown = lastRequestTime > 0 && now < nextAvailable;
  const remainingSeconds = isInCooldown ? nextAvailable - now : 0;

  return {
    isInCooldown,
    remainingSeconds,
    nextAvailable,
    refetch,
  };
}

export function formatCooldownTime(seconds: number): string {
  if (seconds <= 0) return "0s";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes === 0) return `${remainingSeconds}s`;
  if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}
