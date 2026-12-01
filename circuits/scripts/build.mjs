// Compiles every circuit, runs a Groth16 setup, and puts the results where they are used:
//   contracts/src/academy/verifiers/   one Solidity verifier per circuit
//   frontend/public/circuits/          the wasm witness generator and proving key the browser loads
//   contracts/test/fixtures/           real proofs for the Foundry tests
//
// The setup is a single local contribution, which is fine for a classroom and nothing else.
// Each run produces new keys, so the verifiers change and have to be redeployed: only run
// this when a circuit changes.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as snarkjs from "snarkjs";
import { poseidon2 } from "poseidon-lite/poseidon2";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const BUILD = path("../build/");
const VERIFIERS = path("../../contracts/src/academy/verifiers/");
const FIXTURES = path("../../contracts/test/fixtures/");
const PUBLIC = path("../../frontend/public/circuits/");
const PTAU = `${BUILD}phase2.ptau`;
const POWER = 13; // 2^13 constraints, enough for the largest circuit
const CIRCUITS = { preimage: "PreimageVerifier", withdraw: "WithdrawVerifier", transfer: "TransferVerifier" };

for (const dir of [BUILD, VERIFIERS, FIXTURES, PUBLIC]) mkdirSync(dir, { recursive: true });

if (!existsSync(PTAU)) {
  console.log(`powers of tau, 2^${POWER}`);
  const curve = await snarkjs.curves.getCurveFromName("bn128");
  await snarkjs.powersOfTau.newAccumulator(curve, POWER, `${BUILD}0.ptau`);
  await snarkjs.powersOfTau.contribute(`${BUILD}0.ptau`, `${BUILD}1.ptau`, "academy", crypto.randomUUID());
  await snarkjs.powersOfTau.preparePhase2(`${BUILD}1.ptau`, PTAU);
}

const template = readFileSync(path("../node_modules/snarkjs/templates/verifier_groth16.sol.ejs"), "utf8");

for (const [name, verifier] of Object.entries(CIRCUITS)) {
  console.log(`${name}: compile and setup`);
  execFileSync(
    "npx",
    ["circom2", path(`../src/${name}.circom`), "--r1cs", "--wasm", "--O2", "-o", BUILD, "-l", path("../node_modules")],
    { stdio: ["ignore", "ignore", "inherit"] }
  );
  await snarkjs.zKey.newZKey(`${BUILD}${name}.r1cs`, PTAU, `${BUILD}${name}.0.zkey`);
  await snarkjs.zKey.contribute(`${BUILD}${name}.0.zkey`, `${BUILD}${name}.zkey`, "academy", crypto.randomUUID());

  const solidity = await snarkjs.zKey.exportSolidityVerifier(`${BUILD}${name}.zkey`, { groth16: template });
  writeFileSync(`${VERIFIERS}${verifier}.sol`, solidity.replace("contract Groth16Verifier", `contract ${verifier}`));
  cpSync(`${BUILD}${name}_js/${name}.wasm`, `${PUBLIC}${name}.wasm`);
  cpSync(`${BUILD}${name}.zkey`, `${PUBLIC}${name}.zkey`);
}

// ---------------------------------------------------------------------------------------
// Fixtures. Each scenario below is replayed step for step in contracts/test/Academy.t.sol.
// ---------------------------------------------------------------------------------------

const DEPTH = 10;
const hex = (value) => "0x" + BigInt(value).toString(16).padStart(64, "0");

/** Root and sibling path for one leaf, with MerkleTree.sol's zero values in the empty positions. */
function merklePath(leaves, index) {
  let layer = [...leaves];
  let zero = 0n;
  let position = index;
  const siblings = [];
  for (let height = 0; height < DEPTH; height++) {
    siblings.push(layer[position ^ 1] ?? zero);
    const next = [];
    for (let i = 0; i < layer.length; i += 2) next.push(poseidon2([layer[i], layer[i + 1] ?? zero]));
    layer = next;
    zero = poseidon2([zero, zero]);
    position >>= 1;
  }
  return { root: layer[0], siblings };
}

/** Prove, check the proof locally, and flatten it to the uint256[8] the level contracts take. */
async function prove(name, input) {
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(input, `${PUBLIC}${name}.wasm`, `${PUBLIC}${name}.zkey`);
  const key = await snarkjs.zKey.exportVerificationKey(`${PUBLIC}${name}.zkey`);
  if (!(await snarkjs.groth16.verify(key, publicSignals, proof))) throw new Error(`${name}: proof does not verify`);
  const { pi_a: a, pi_b: b, pi_c: c } = proof;
  return [a[0], a[1], b[0][1], b[0][0], b[1][1], b[1][0], c[0], c[1]].map(hex);
}

const BEEF = 0xbeefn;
const RELAYER = 0xfeen;
const FRESH = 0xe05fcc23807536bee418f142d19fa0d21bb0cff7n; // vm.addr(0xA11CE)

console.log("fixtures");
const fixtures = {};

fixtures.preimage = {
  commitment: hex(poseidon2([42n, 777n])),
  proof: await prove("preimage", { commitment: poseidon2([42n, 777n]), secret: 42n, salt: 777n }),
};

// Levels 5 and 6: someone else's leaf (111) is at index 0, the player's note at index 1.
{
  const [nullifier, secret] = [1234n, 5678n];
  const commitment = poseidon2([nullifier, secret]);
  const nullifierHash = poseidon2([nullifier, 0n]);
  const { root, siblings } = merklePath([111n, commitment], 1);
  const note = { root, nullifierHash, nullifier, secret, index: 1, siblings };
  const shared = { commitment: hex(commitment), root: hex(root), nullifierHash: hex(nullifierHash) };

  fixtures.pool = { ...shared, proof: await prove("withdraw", { ...note, recipient: BEEF, relayer: 0n, fee: 0n }) };
  const fee = 10n ** 15n;
  fixtures.relayed = {
    ...shared,
    fee: hex(fee),
    proof: await prove("withdraw", { ...note, recipient: FRESH, relayer: RELAYER, fee }),
  };
}

// Level 7: deposit 0.003 ETH, split it into 0.001 and 0.002, then join both and cash out.
{
  const ETH = 10n ** 15n;
  const lock = (nullifier, secret) => poseidon2([nullifier, secret]);
  const empty = { amount: 0n, nullifier: 21n, secret: 22n, index: 0, siblings: Array(DEPTH).fill(0n) };

  const transact = async (leaves, inputs, outputs, publicAmount, recipient) => {
    const paths = inputs.map((note) => (note.amount ? merklePath(leaves, note.index) : note));
    const root = merklePath(leaves, 0).root;
    const nullifierHashes = inputs.map((note) => poseidon2([note.nullifier, 0n]));
    const commitments = outputs.map((note) => poseidon2([note.amount, note.lock]));
    const proof = await prove("transfer", {
      root,
      nullifierHashes,
      commitments,
      publicAmount,
      recipient,
      inAmount: inputs.map((note) => note.amount),
      inNullifier: inputs.map((note) => note.nullifier),
      inSecret: inputs.map((note) => note.secret),
      inIndex: inputs.map((note) => note.index),
      inSiblings: paths.map((entry) => entry.siblings),
      outAmount: outputs.map((note) => note.amount),
      outLock: outputs.map((note) => note.lock),
    });
    return { root: hex(root), nullifierHashes: nullifierHashes.map(hex), commitments: commitments.map(hex), proof, leaves: commitments };
  };

  const deposited = { amount: 3n * ETH, nullifier: 11n, secret: 12n, index: 0 };
  const payment = { amount: 1n * ETH, nullifier: 31n, secret: 32n, index: 1 };
  const change = { amount: 2n * ETH, nullifier: 41n, secret: 42n, index: 2 };
  const withLock = (note) => ({ ...note, lock: lock(note.nullifier, note.secret) });

  const leaves = [poseidon2([deposited.amount, lock(deposited.nullifier, deposited.secret)])];
  const { leaves: created, ...transfer } = await transact(leaves, [deposited, empty], [withLock(payment), withLock(change)], 0n, 0n);
  leaves.push(...created);
  const { leaves: _, ...cashOut } = await transact(
    leaves,
    [payment, change],
    [{ amount: 0n, lock: lock(51n, 52n) }, { amount: 0n, lock: lock(61n, 62n) }],
    3n * ETH,
    BEEF
  );
  fixtures.notes = { lock: hex(lock(deposited.nullifier, deposited.secret)), transfer, cashOut };
}

writeFileSync(`${FIXTURES}proofs.json`, JSON.stringify(fixtures, null, 2) + "\n");
console.log("done");
process.exit(0);
