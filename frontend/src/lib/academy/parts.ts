/** The pieces of privacy infrastructure the course assembles, in the order they appear. */
export const PARTS = [
  { id: "wallet", label: "Wallet", blurb: "Holds your keys and secrets, signs calls" },
  { id: "contract", label: "Contract", blurb: "Public code and public storage" },
  { id: "hash", label: "Hash", blurb: "Poseidon: one-way, collision-resistant" },
  { id: "commitment", label: "Commitment", blurb: "A hash that hides and binds a value" },
  { id: "tree", label: "Merkle tree", blurb: "One root that summarises every leaf" },
  { id: "nullifier", label: "Nullifier", blurb: "A spent-marker derived from the note" },
  { id: "prover", label: "Prover", blurb: "Builds a ZK proof in the browser" },
  { id: "verifier", label: "Verifier", blurb: "Checks a proof on chain" },
  { id: "pool", label: "Pool", blurb: "Holds everyone's funds as notes" },
  { id: "relayer", label: "Relayer", blurb: "Submits for you and pays the gas" },
  { id: "scanner", label: "Scanner", blurb: "Finds notes addressed to you" },
] as const;

export type PartId = (typeof PARTS)[number]["id"];
