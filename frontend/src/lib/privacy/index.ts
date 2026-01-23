// Privacy module - supports both Mock (educational) and Railgun (real) implementations

export * from "./types";
export * from "./context";

// Re-export existing privacy utilities
export {
  generateRandomBytes32,
  generateCommitment,
  createCommitmentData,
  formatCommitment,
  formatNullifier,
  generateSwapSecrets,
  storeSecretsLocally,
  retrieveSecretsLocally,
  clearSecretsLocally,
  calculatePrivacyScore,
  getPrivacyScoreColor,
  getPrivacyScoreDescription,
  storeShieldedDeposit,
  getShieldedDeposits,
  removeShieldedDeposit,
  getShieldedDepositByCommitment,
  type CommitmentData,
  type PrivateSwapSecrets,
  type AnonymityInfo,
  type ShieldedDeposit,
} from "../privacy";

// Railgun-specific exports
export * as railgun from "./railgun";
