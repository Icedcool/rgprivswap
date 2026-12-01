import type { LevelDef } from "./kit";
import { publicLedger } from "./public-ledger";
import { commitReveal } from "./commit-reveal";
import { merkleRegistry } from "./merkle-registry";
import { nullifierVault } from "./nullifier-vault";
import { firstProof } from "./first-proof";
import { pool } from "./pool";
import { relayers } from "./relayers";
import { notePool } from "./notes";

/** Playable levels, in course order. This must match the registration order in DeployAcademy.s.sol. */
export const LEVELS: LevelDef[] = [
  publicLedger,
  commitReveal,
  merkleRegistry,
  nullifierVault,
  firstProof,
  pool,
  relayers,
  notePool,
];

export const findLevel = (slug: string) => LEVELS.find((level) => level.slug === slug);

/** Levels that are designed but not built yet, shown on the course map. */
export const PLANNED = [
  { title: "Keys and scanning", tagline: "Receive a note and find it in encrypted events." },
  { title: "Disclosure", tagline: "Give an auditor a key that reads but cannot spend." },
  { title: "Approved sets", tagline: "Withdraw from a pool that screens deposits." },
  { title: "Private DeFi", tagline: "Unshield, swap and reshield in one transaction." },
  { title: "Stealth addresses", tagline: "Pay someone at an address nobody can link to them." },
  { title: "Encrypted balances", tagline: "Compute on values the chain cannot read." },
  { title: "Order privacy", tagline: "Hide a trade until it executes." },
  { title: "Capstone", tagline: "Run the whole system end to end." },
];
