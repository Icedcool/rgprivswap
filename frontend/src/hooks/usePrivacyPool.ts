"use client";

import { useReadContract, useReadContracts } from "wagmi";
import { MockPrivacyPoolABI } from "@/lib/contracts";
import { CONTRACT_ADDRESSES } from "@/lib/constants";
import { calculatePrivacyScore, type AnonymityInfo } from "@/lib/privacy";
import { type Address } from "viem";

export interface Deposit {
  commitment: `0x${string}`;
  amount: bigint;
  token: Address;
  timestamp: bigint;
  spent: boolean;
}

export function usePrivacyPool() {
  const { data: depositsCount, refetch: refetchCount } = useReadContract({
    address: CONTRACT_ADDRESSES.MOCK_PRIVACY_POOL,
    abi: MockPrivacyPoolABI,
    functionName: "getDepositsCount",
  });

  const { data: anonymitySetSize, refetch: refetchAnonymity } = useReadContract({
    address: CONTRACT_ADDRESSES.MOCK_PRIVACY_POOL,
    abi: MockPrivacyPoolABI,
    functionName: "getAnonymitySetSize",
  });

  const refetch = () => {
    refetchCount();
    refetchAnonymity();
  };

  const getAnonymityInfo = (): AnonymityInfo | null => {
    if (anonymitySetSize === undefined || depositsCount === undefined) {
      return null;
    }

    const setSize = Number(anonymitySetSize);
    return {
      setSize,
      activeDeposits: setSize,
      privacyScore: calculatePrivacyScore(setSize),
    };
  };

  return {
    depositsCount: depositsCount ? Number(depositsCount) : 0,
    anonymitySetSize: anonymitySetSize ? Number(anonymitySetSize) : 0,
    anonymityInfo: getAnonymityInfo(),
    refetch,
  };
}

export function useDeposits(start: number = 0, count: number = 10) {
  const { data, isLoading, refetch } = useReadContract({
    address: CONTRACT_ADDRESSES.MOCK_PRIVACY_POOL,
    abi: MockPrivacyPoolABI,
    functionName: "getDeposits",
    args: [BigInt(start), BigInt(count)],
  });

  const deposits: Deposit[] = data
    ? (data as readonly {
        commitment: `0x${string}`;
        amount: bigint;
        token: Address;
        timestamp: bigint;
        spent: boolean;
      }[]).map((d) => ({
        commitment: d.commitment,
        amount: d.amount,
        token: d.token,
        timestamp: d.timestamp,
        spent: d.spent,
      }))
    : [];

  return {
    deposits,
    isLoading,
    refetch,
  };
}

export function useCommitmentExists(commitment: `0x${string}` | undefined) {
  const { data: exists } = useReadContract({
    address: CONTRACT_ADDRESSES.MOCK_PRIVACY_POOL,
    abi: MockPrivacyPoolABI,
    functionName: "hasCommitment",
    args: commitment ? [commitment] : undefined,
    query: {
      enabled: !!commitment,
    },
  });

  return exists ?? false;
}

export function useNullifierSpent(nullifier: `0x${string}` | undefined) {
  const { data: spent } = useReadContract({
    address: CONTRACT_ADDRESSES.MOCK_PRIVACY_POOL,
    abi: MockPrivacyPoolABI,
    functionName: "isNullifierSpent",
    args: nullifier ? [nullifier] : undefined,
    query: {
      enabled: !!nullifier,
    },
  });

  return spent ?? false;
}
