import { type Address, type Hex } from "viem";

// Shared interfaces for both Mock and Railgun implementations

export type PrivacyMode = "mock" | "railgun";

export interface ShieldResult {
  success: boolean;
  txHash?: Hex;
  commitment?: Hex;
  error?: string;
}

export interface UnshieldResult {
  success: boolean;
  txHash?: Hex;
  error?: string;
}

export interface PrivateBalance {
  token: Address;
  tokenSymbol: string;
  tokenDecimals: number;
  balance: bigint;
}

export interface ShieldProgress {
  step: "idle" | "approving" | "shielding" | "generating-proof" | "complete" | "error";
  progress?: number; // 0-100 for proof generation
  message?: string;
}

export interface UnshieldProgress {
  step: "idle" | "generating-proof" | "unshielding" | "complete" | "error";
  progress?: number;
  message?: string;
}

export interface PrivacyProvider {
  mode: PrivacyMode;

  // Initialization
  isInitialized: boolean;
  initialize: () => Promise<void>;

  // Shield/Unshield operations
  shield: (
    tokenAddress: Address,
    amount: bigint,
    tokenDecimals: number,
    tokenSymbol: string,
    onProgress?: (progress: ShieldProgress) => void
  ) => Promise<ShieldResult>;

  unshield: (
    tokenAddress: Address,
    amount: bigint,
    tokenDecimals: number,
    recipient: Address,
    onProgress?: (progress: UnshieldProgress) => void
  ) => Promise<UnshieldResult>;

  // Balance queries
  getPrivateBalances: () => Promise<PrivateBalance[]>;

  // Pool info
  getAnonymitySetSize: () => Promise<number>;
}

// Feature flags for Railgun-specific features
export interface RailgunFeatures {
  requiresProofGeneration: boolean;
  hasStandbyPeriod: boolean;
  standbyPeriodHours: number;
  shieldFeePercent: number;
  supportsRelayers: boolean;
}

export const MOCK_FEATURES: RailgunFeatures = {
  requiresProofGeneration: false,
  hasStandbyPeriod: false,
  standbyPeriodHours: 0,
  shieldFeePercent: 0,
  supportsRelayers: false,
};

export const RAILGUN_FEATURES: RailgunFeatures = {
  requiresProofGeneration: true,
  hasStandbyPeriod: true,
  standbyPeriodHours: 1,
  shieldFeePercent: 0.25,
  supportsRelayers: true,
};
