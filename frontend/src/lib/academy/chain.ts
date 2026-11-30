import { parseAbi, zeroAddress, type Address, type Hex } from "viem";
import deployments from "./deployments.json";

export const academyAbi = parseAbi([
  "struct Attempt { address instance; uint64 createdAt; uint64 completedAt; }",
  "function createInstance(address level) returns (address instance)",
  "function submit(address level)",
  "function attempts(address player, address level) view returns (address instance, uint64 createdAt, uint64 completedAt)",
  "function progress(address player) view returns (Attempt[])",
  "function levels(uint256 index) view returns (address)",
  "function levelCount() view returns (uint256)",
  "event InstanceCreated(address indexed player, address indexed level, address instance)",
  "event LevelCompleted(address indexed player, address indexed level, address instance)",
  "error UnknownLevel()",
  "error NoInstance()",
  "error NotSolved()",
]);

export const ACADEMY = deployments.academy as Address;
export const isDeployed = ACADEMY !== zeroAddress;

/** Address of a level's factory, or undefined if that level is not deployed yet. */
export const levelAddress = (slug: string) =>
  (deployments.levels as Record<string, Address | undefined>)[slug];

const EXPLORER = "https://sepolia.etherscan.io";
export const explorer = {
  tx: (hash: Hex) => `${EXPLORER}/tx/${hash}`,
  address: (address: Address) => `${EXPLORER}/address/${address}`,
};
