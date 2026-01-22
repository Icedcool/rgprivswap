"use client";

import { useState, useCallback } from "react";
import { useWriteContract, useAccount } from "wagmi";
import { parseUnits, type Address, type Hex } from "viem";
import { waitForTransactionReceipt } from "@wagmi/core";
import { config } from "@/app/providers";
import { MockPrivacyPoolABI, MockTokenABI } from "@/lib/contracts";
import { CONTRACT_ADDRESSES } from "@/lib/constants";
import {
  generateRandomBytes32,
  generateCommitment,
  storeShieldedDeposit,
  getShieldedDeposits,
  removeShieldedDeposit,
  type ShieldedDeposit,
} from "@/lib/privacy";

export type ShieldStep = "idle" | "approving" | "shielding" | "complete" | "error";
export type UnshieldStep = "idle" | "unshielding" | "complete" | "error";

export interface ShieldState {
  step: ShieldStep;
  txHash?: Hex;
  error?: string;
}

export interface UnshieldState {
  step: UnshieldStep;
  txHash?: Hex;
  error?: string;
}

export function useDirectShield() {
  const { address } = useAccount();
  const [shieldState, setShieldState] = useState<ShieldState>({ step: "idle" });
  const [unshieldState, setUnshieldState] = useState<UnshieldState>({ step: "idle" });

  const { writeContractAsync } = useWriteContract();

  const resetShieldState = useCallback(() => {
    setShieldState({ step: "idle" });
  }, []);

  const resetUnshieldState = useCallback(() => {
    setUnshieldState({ step: "idle" });
  }, []);

  const shieldTokens = useCallback(
    async (
      tokenAddress: Address,
      amount: string,
      tokenDecimals: number,
      tokenSymbol: string
    ) => {
      if (!address) {
        setShieldState({ step: "error", error: "Wallet not connected" });
        return;
      }

      try {
        const amountParsed = parseUnits(amount, tokenDecimals);

        // Generate secret and nullifier
        const secret = generateRandomBytes32();
        const nullifier = generateRandomBytes32();
        const commitment = generateCommitment(secret, nullifier, amountParsed, tokenAddress);

        // Step 1: Approve tokens
        setShieldState({ step: "approving" });

        const approveTx = await writeContractAsync({
          address: tokenAddress,
          abi: MockTokenABI,
          functionName: "approve",
          args: [CONTRACT_ADDRESSES.MOCK_PRIVACY_POOL, amountParsed],
          gas: BigInt(100000),
        });

        const approveReceipt = await waitForTransactionReceipt(config, {
          hash: approveTx,
          confirmations: 1,
        });

        if (approveReceipt.status !== "success") {
          throw new Error("Approval transaction failed");
        }

        // Step 2: Shield tokens
        setShieldState({ step: "shielding", txHash: approveTx });

        const shieldTx = await writeContractAsync({
          address: CONTRACT_ADDRESSES.MOCK_PRIVACY_POOL,
          abi: MockPrivacyPoolABI,
          functionName: "shield",
          args: [tokenAddress, amountParsed, commitment],
          gas: BigInt(300000),
        });

        const shieldReceipt = await waitForTransactionReceipt(config, {
          hash: shieldTx,
          confirmations: 1,
        });

        if (shieldReceipt.status !== "success") {
          throw new Error("Shield transaction failed");
        }

        // Store the deposit locally so user can unshield later
        storeShieldedDeposit({
          commitment,
          secret,
          nullifier,
          amount: amountParsed.toString(),
          token: tokenAddress,
          tokenSymbol,
          tokenDecimals,
          timestamp: Date.now(),
          txHash: shieldTx,
        });

        setShieldState({ step: "complete", txHash: shieldTx });
      } catch (error) {
        console.error("Shield failed:", error);
        const errorStr = error instanceof Error ? error.message : String(error);

        let errorMessage = "Shield failed";
        if (errorStr.includes("rejected") || errorStr.includes("denied")) {
          errorMessage = "Transaction rejected by user";
        } else if (errorStr.includes("insufficient")) {
          errorMessage = "Insufficient balance";
        } else if (error instanceof Error && error.message.length < 100) {
          errorMessage = error.message;
        }

        setShieldState({ step: "error", error: errorMessage });
      }
    },
    [address, writeContractAsync]
  );

  const unshieldTokens = useCallback(
    async (deposit: ShieldedDeposit) => {
      if (!address) {
        setUnshieldState({ step: "error", error: "Wallet not connected" });
        return;
      }

      try {
        setUnshieldState({ step: "unshielding" });

        const unshieldTx = await writeContractAsync({
          address: CONTRACT_ADDRESSES.MOCK_PRIVACY_POOL,
          abi: MockPrivacyPoolABI,
          functionName: "unshield",
          args: [
            deposit.token,
            BigInt(deposit.amount),
            deposit.nullifier,
            deposit.secret,
            address,
          ],
          gas: BigInt(300000),
        });

        const unshieldReceipt = await waitForTransactionReceipt(config, {
          hash: unshieldTx,
          confirmations: 1,
        });

        if (unshieldReceipt.status !== "success") {
          throw new Error("Unshield transaction failed");
        }

        // Remove from local storage after successful unshield
        removeShieldedDeposit(deposit.commitment);

        setUnshieldState({ step: "complete", txHash: unshieldTx });
      } catch (error) {
        console.error("Unshield failed:", error);
        const errorStr = error instanceof Error ? error.message : String(error);

        let errorMessage = "Unshield failed";
        if (errorStr.includes("rejected") || errorStr.includes("denied")) {
          errorMessage = "Transaction rejected by user";
        } else if (errorStr.includes("NullifierAlreadySpent")) {
          errorMessage = "This deposit has already been withdrawn";
          // Remove from local storage since it's spent
          removeShieldedDeposit(deposit.commitment);
        } else if (errorStr.includes("InvalidProof")) {
          errorMessage = "Invalid proof - commitment mismatch";
        } else if (error instanceof Error && error.message.length < 100) {
          errorMessage = error.message;
        }

        setUnshieldState({ step: "error", error: errorMessage });
      }
    },
    [address, writeContractAsync]
  );

  return {
    shieldState,
    unshieldState,
    shieldTokens,
    unshieldTokens,
    resetShieldState,
    resetUnshieldState,
    getShieldedDeposits,
  };
}
