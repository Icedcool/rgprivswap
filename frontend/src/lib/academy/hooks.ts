"use client";

import { useEffect } from "react";
import { getContract, type Address } from "viem";
import { usePublicClient, useReadContract, useWalletClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { ACADEMY, academyAbi, isDeployed } from "./chain";
import { hash2, merklePath, randomField } from "./crypto";
import { prove } from "./prover";
import type { LevelDef } from "@/levels/kit";

/** A wallet's attempt at every level, in course order, straight from the Academy contract. */
export function useProgress(player?: Address) {
  const { data } = useReadContract({
    address: ACADEMY,
    abi: academyAbi,
    functionName: "progress",
    args: player && [player],
    query: { enabled: isDeployed && !!player },
  });
  return data;
}

/** Whether the connected wallet is on the course roster. */
export function useEnrollment(player?: Address) {
  const { data } = useQuery({
    queryKey: ["enrollment", player],
    enabled: !!player,
    queryFn: async (): Promise<{ enrolled: boolean; cohort?: string }> => {
      const response = await fetch(`/api/enrollment?address=${player}`);
      return response.ok ? response.json() : { enrolled: false };
    },
  });
  return data;
}

/**
 * Expose the current level in the browser console, Ethernaut-style, so calls
 * can be made by hand: `await academy.contract.read.root()`.
 */
export function useConsole(level: LevelDef, instance?: Address, player?: Address) {
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();

  useEffect(() => {
    if (!instance || !publicClient) return;
    const contract = getContract({
      address: instance,
      abi: level.abi,
      client: { public: publicClient, wallet: walletClient },
    });
    const help = () =>
      console.table({
        "academy.player": "your address",
        "academy.instance": "address of this level's instance",
        "academy.contract.read.<fn>([args])": "call a view function",
        "academy.contract.write.<fn>([args])": "sign and send a transaction",
        "academy.abi": "the instance interface",
        "academy.poseidon(a, b)": "the hash used on chain, on BigInts",
        "academy.randomField()": "a fresh random secret",
        "academy.merklePath(leaves, index)": "siblings and root for a leaf",
        "academy.prove(circuit, inputs)": "a Groth16 proof from preimage, withdraw or transfer",
      });
    Object.assign(window, {
      academy: { player, instance, contract, abi: level.abi, poseidon: hash2, randomField, merklePath, prove, help },
    });
    console.log(
      `%c${level.contract} %c${instance}\n%cType academy.help() to see what is available.`,
      "color:#00ff9d;font-weight:bold",
      "color:#00d4ff",
      "color:#8888a0"
    );
  }, [instance, level, player, publicClient, walletClient]);
}
