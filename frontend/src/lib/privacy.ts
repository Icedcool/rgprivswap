import { keccak256, encodePacked, type Address, type Hex } from "viem";

export interface CommitmentData {
  secret: Hex;
  nullifier: Hex;
  amount: bigint;
  token: Address;
  commitment: Hex;
}

export function generateRandomBytes32(): Hex {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  return `0x${Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}` as Hex;
}

export function generateCommitment(
  secret: Hex,
  nullifier: Hex,
  amount: bigint,
  token: Address
): Hex {
  return keccak256(
    encodePacked(
      ["bytes32", "bytes32", "uint256", "address"],
      [secret, nullifier, amount, token]
    )
  );
}

export function createCommitmentData(
  amount: bigint,
  token: Address
): CommitmentData {
  const secret = generateRandomBytes32();
  const nullifier = generateRandomBytes32();
  const commitment = generateCommitment(secret, nullifier, amount, token);

  return {
    secret,
    nullifier,
    amount,
    token,
    commitment,
  };
}

export function formatCommitment(commitment: Hex): string {
  return `${commitment.slice(0, 10)}...${commitment.slice(-8)}`;
}

export function formatNullifier(nullifier: Hex): string {
  return `${nullifier.slice(0, 10)}...${nullifier.slice(-8)}`;
}

export interface PrivateSwapSecrets {
  secretIn: Hex;
  nullifierIn: Hex;
  secretOut: Hex;
  nullifierOut: Hex;
}

export function generateSwapSecrets(): PrivateSwapSecrets {
  return {
    secretIn: generateRandomBytes32(),
    nullifierIn: generateRandomBytes32(),
    secretOut: generateRandomBytes32(),
    nullifierOut: generateRandomBytes32(),
  };
}

export function storeSecretsLocally(
  swapId: string,
  secrets: PrivateSwapSecrets
): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(`swap_secrets_${swapId}`, JSON.stringify(secrets));
  }
}

export function retrieveSecretsLocally(
  swapId: string
): PrivateSwapSecrets | null {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem(`swap_secrets_${swapId}`);
    if (stored) {
      return JSON.parse(stored) as PrivateSwapSecrets;
    }
  }
  return null;
}

export function clearSecretsLocally(swapId: string): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(`swap_secrets_${swapId}`);
  }
}

export interface AnonymityInfo {
  setSize: number;
  activeDeposits: number;
  privacyScore: "low" | "medium" | "high";
}

export function calculatePrivacyScore(anonymitySetSize: number): AnonymityInfo["privacyScore"] {
  if (anonymitySetSize >= 10) return "high";
  if (anonymitySetSize >= 5) return "medium";
  return "low";
}

export function getPrivacyScoreColor(score: AnonymityInfo["privacyScore"]): string {
  switch (score) {
    case "high":
      return "text-green-500";
    case "medium":
      return "text-yellow-500";
    case "low":
      return "text-red-500";
  }
}

export function getPrivacyScoreDescription(score: AnonymityInfo["privacyScore"]): string {
  switch (score) {
    case "high":
      return "Strong anonymity - your transaction is mixed with many others";
    case "medium":
      return "Moderate anonymity - consider waiting for more deposits";
    case "low":
      return "Low anonymity - the privacy pool needs more deposits";
  }
}

// ============ Shielded Deposit Storage ============

export interface ShieldedDeposit {
  commitment: Hex;
  secret: Hex;
  nullifier: Hex;
  amount: string; // Stored as string for JSON serialization
  token: Address;
  tokenSymbol: string;
  tokenDecimals: number;
  timestamp: number;
  txHash: Hex;
}

const SHIELDED_DEPOSITS_KEY = "shielded_deposits";

export function storeShieldedDeposit(deposit: ShieldedDeposit): void {
  if (typeof window === "undefined") return;

  const existing = getShieldedDeposits();
  existing.push(deposit);
  localStorage.setItem(SHIELDED_DEPOSITS_KEY, JSON.stringify(existing));
}

export function getShieldedDeposits(): ShieldedDeposit[] {
  if (typeof window === "undefined") return [];

  const stored = localStorage.getItem(SHIELDED_DEPOSITS_KEY);
  if (!stored) return [];

  try {
    return JSON.parse(stored) as ShieldedDeposit[];
  } catch {
    return [];
  }
}

export function removeShieldedDeposit(commitment: Hex): void {
  if (typeof window === "undefined") return;

  const existing = getShieldedDeposits();
  const filtered = existing.filter(d => d.commitment !== commitment);
  localStorage.setItem(SHIELDED_DEPOSITS_KEY, JSON.stringify(filtered));
}

export function getShieldedDepositByCommitment(commitment: Hex): ShieldedDeposit | null {
  const deposits = getShieldedDeposits();
  return deposits.find(d => d.commitment === commitment) ?? null;
}
