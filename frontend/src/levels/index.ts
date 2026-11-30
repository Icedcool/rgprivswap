import type { LevelDef } from "./kit";
import { publicLedger } from "./public-ledger";
import { commitReveal } from "./commit-reveal";
import { merkleRegistry } from "./merkle-registry";
import { nullifierVault } from "./nullifier-vault";

/** Playable levels, in course order. This must match the registration order in DeployAcademy.s.sol. */
export const LEVELS: LevelDef[] = [publicLedger, commitReveal, merkleRegistry, nullifierVault];

export const findLevel = (slug: string) => LEVELS.find((level) => level.slug === slug);

/** Levels that are designed but not built yet, shown on the course map. */
export const PLANNED = [
  { title: "Your first proof", tagline: "Prove you know a secret without sending it." },
  { title: "The pool", tagline: "Deposit, then withdraw to a second address with a proof." },
  { title: "Relayers", tagline: "Withdraw to an address that holds no ETH." },
  { title: "Notes", tagline: "Private transfers with values and change." },
  { title: "Keys and scanning", tagline: "Receive a note and find it in encrypted events." },
  { title: "Disclosure", tagline: "Give an auditor a key that reads but cannot spend." },
  { title: "Approved sets", tagline: "Withdraw from a pool that screens deposits." },
  { title: "Private DeFi", tagline: "Unshield, swap and reshield in one transaction." },
  { title: "Stealth addresses", tagline: "Pay someone at an address nobody can link to them." },
  { title: "Encrypted balances", tagline: "Compute on values the chain cannot read." },
  { title: "Order privacy", tagline: "Hide a trade until it executes." },
  { title: "Capstone", tagline: "Run the whole system end to end." },
];
