"use client";

import type { ComponentType, ReactNode } from "react";
import type { Abi, Address } from "viem";
import { useInspector, type CallRequest } from "@/lib/academy/inspector";
import type { PartId } from "@/lib/academy/parts";

export interface WorkspaceProps {
  instance: Address;
  player: Address;
}

export interface LevelDef {
  slug: string;
  title: string;
  tagline: string;
  objective: string;
  /** Every part of the system this level touches. */
  parts: PartId[];
  introduces?: PartId;
  /** Name, interface and Solidity source of the instance contract. */
  contract: string;
  abi: Abi;
  source: string;
  /** True when the whole class works on one instance. */
  shared?: boolean;
  Lesson: ComponentType;
  Workspace: ComponentType<WorkspaceProps>;
  takeaway: ReactNode;
}

type Extras = Pick<CallRequest, "value" | "watch" | "parts" | "onMined">;

/** Stage calls to this level's instance without repeating its address and ABI. */
export function useCall(instance: Address, contract: string, abi: Abi) {
  const { propose } = useInspector();
  return (title: string, functionName: string, args: readonly unknown[] = [], extras: Extras = {}) =>
    propose({ title, contract, address: instance, abi, functionName, args, ...extras });
}

/** A view call on the instance, for the inspector's before-and-after panel. */
export const watch = (instance: Address, abi: Abi, functionName: string, args: readonly unknown[] = []) => ({
  label: `${functionName}(${args.join(", ")})`,
  address: instance,
  abi,
  functionName,
  args,
});
