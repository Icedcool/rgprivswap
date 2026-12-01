# Privacy Academy

A hands-on course in privacy infrastructure on Sepolia, in the style of Ethernaut. Each level gives the
student's wallet a live contract and one new primitive. Every action is staged in an inspector that shows
the function, the raw calldata, a dry run, and the equivalent `cast` command before anything is signed,
then the receipt, events and state changes after.

## How it fits together

- `contracts/src/academy/Academy.sol` registers levels and records each wallet's progress on chain.
- Each level in `contracts/src/academy/levels/` is an instance contract plus a factory with
  `createInstance(player)` and `validateInstance(instance, player)`.
- `frontend/src/levels/` holds one file per level: its interface, lesson text and workspace.
  `frontend/src/levels/index.ts` lists them in the same order `DeployAcademy.s.sol` registers them.
- `frontend/src/lib/academy/inspector.tsx` is the call inspector every level and platform action goes through.
- `circuits/` holds the zero-knowledge circuits used from level 4 on. Its build writes a Solidity verifier
  per circuit to `contracts/src/academy/verifiers/` and the files the browser proves with to
  `frontend/public/circuits/`. Both are committed, so nothing here needs building to run the course.
- `frontend/src/app/api/relay` is the relayer for level 6: a funded key that submits withdrawals for a fee.
- `/admin` is the instructor view: a roster stored in Postgres and a gradebook read live from `Academy`.

| # | Level | Introduces |
|---|-------|------------|
| 0 | A public transaction | what an ordinary call reveals |
| 1 | Hashes and commitments | Poseidon, hiding and binding |
| 2 | Merkle trees | a shared tree, membership paths, root history |
| 3 | Nullifiers | spend-once without marking the deposit |
| 4 | Your first proof | a Groth16 proof built in the browser and verified on chain |
| 5 | The pool | fixed-size deposits, withdrawal by proof, the anonymity set |
| 6 | Relayers | withdrawing to an address with no ETH, fees bound into the proof |
| 7 | Notes | notes with values, two-in two-out transfers, change |

Later levels (keys and scanning, disclosure, stealth addresses and more) are listed on the home page as planned.

## Deploy

```bash
# 1. Contracts: writes addresses to frontend/src/lib/academy/deployments.json
cd contracts
forge test
forge script script/DeployAcademy.s.sol:DeployAcademy --rpc-url sepolia --broadcast --slow --gas-estimate-multiplier 1000

# 2. Frontend: commit deployments.json, then deploy frontend/ to Vercel
cd ../frontend
cp .env.example .env.local   # WalletConnect ID, RPC, DATABASE_URL, ADMIN_ADDRESSES, SESSION_SECRET
npm install && npm run dev
```

`DeployAcademy` creates a new Academy, so progress recorded by an earlier one is not carried over. To add
levels 4 to 7 to the Academy already listed in `deployments.json`, keeping everyone's progress, run this
instead with the key that deployed it:

```bash
forge script script/DeployAcademy.s.sol:AddProofLevels --rpc-url sepolia --broadcast --slow --gas-estimate-multiplier 1000
```

Until that has run, levels 4 to 7 are readable but their calls are disabled.

Level 6 needs a relayer. Set `RELAYER_PRIVATE_KEY` for the frontend to a Sepolia key holding a little ETH.
It is repaid from each withdrawal, at a fee it quotes from the current gas price. Without the key the
level shows that no relayer is configured and cannot be completed.

Sepolia charges much more gas for stored contract code than Foundry 1.4 estimates locally, hence the
multiplier (unused gas is refunded). If the PoseidonT3 library transaction still runs out of gas, send
it by hand with `cast send --gas-limit 30000000` and pass `--libraries`. If a run stops partway, finish
it with `--resume`, then check `deployments.json` against `broadcast/.../run-latest.json`: a re-run
simulation overwrites the file with addresses it predicts, not the ones already deployed.

The roster table is created on first use. Student names live only in the database; the chain sees wallet
addresses. To add a level, write its contract and factory, register it in `DeployAcademy.s.sol`, and add a
file in `frontend/src/levels/`.

### Circuits

```bash
cd circuits
npm install && npm run build   # about a minute
```

This compiles `circuits/src/*.circom`, runs a Groth16 setup, and regenerates the verifier contracts, the
browser proving files and the proofs the Foundry tests replay (`contracts/test/fixtures/proofs.json`).
Only run it when a circuit changes: every run produces new keys, so the verifiers have to be redeployed
and the new files committed together. The setup is a single local contribution. That is acceptable for a
classroom on a testnet and for nothing else, because whoever ran it could forge proofs.

Local builds need Node 18 to 24. Node 25 ships an experimental `localStorage` that breaks the wallet
libraries during prerender; if you are on 25, run with `NODE_OPTIONS=--no-experimental-webstorage`.

---

# Swap sandbox (original demo)

The original PrivateSwap demo is still served at `/sandbox`. The rest of this document describes it.

An educational demonstration of Railgun-inspired privacy pool concepts on Sepolia testnet. This project shows how commitments, nullifiers, and shielded transactions can provide privacy for DEX swaps.

**This is NOT production-ready code. It uses simplified verification instead of real ZK proofs for educational purposes.**

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (Next.js 14)                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │ SwapCard    │  │ EducationPanel │  │ TransactionFlow  │ │
│  │ (main UI)   │  │ (under hood)   │  │ (step visualizer)│ │
│  └─────────────┘  └─────────────┘  └─────────────────────┘ │
│                         │                                   │
│              RainbowKit + wagmi + viem                      │
└─────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                   Smart Contracts (Sepolia)                  │
│  ┌─────────────────┐    ┌─────────────────────────────────┐ │
│  │ MockPrivacyPool │───▶│ PrivateSwapCoordinator          │ │
│  │ - commitments   │    │ - shield → swap → unshield      │ │
│  │ - nullifiers    │    │ - integrates Uniswap            │ │
│  │ - deposits[]    │    │ - educational events            │ │
│  └─────────────────┘    └─────────────────────────────────┘ │
│                                    │                         │
│                                    ▼                         │
│                    ┌───────────────────────────┐            │
│                    │ Uniswap SwapRouter02      │            │
│                    │ (Sepolia)                 │            │
│                    └───────────────────────────┘            │
└─────────────────────────────────────────────────────────────┘
```

## Project Structure

```
rgprivswap/
├── contracts/                    # Foundry project
│   ├── src/
│   │   ├── MockPrivacyPool.sol       # Core privacy primitives
│   │   ├── PrivateSwapCoordinator.sol # Orchestrates the flow
│   │   └── MockTokens.sol            # Faucet-enabled test tokens
│   ├── test/
│   │   └── PrivateSwap.t.sol
│   ├── script/
│   │   └── Deploy.s.sol
│   └── foundry.toml
│
├── frontend/                     # Next.js 14 app
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── styles/
│   ├── package.json
│   └── tailwind.config.ts
│
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 18+
- [Foundry](https://book.getfoundry.sh/getting-started/installation)
- A wallet with Sepolia ETH for gas

### Contract Development

```bash
cd contracts

# Install dependencies
forge install

# Build contracts
forge build

# Run tests
forge test -vv

# Deploy to Sepolia
cp .env.example .env
# Edit .env with your private key and RPC URL
forge script script/Deploy.s.sol --rpc-url $SEPOLIA_RPC_URL --broadcast
```

### Frontend Development

```bash
cd frontend

# Install dependencies
npm install

# Set up environment
cp .env.example .env.local
# Edit .env.local with your WalletConnect project ID

# Update contract addresses in src/lib/constants.ts after deployment

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

## Key Concepts

### Commitment
A cryptographic hash that hides deposit details while proving you made a deposit:
```
commitment = keccak256(secret, nullifier, amount, token)
```

### Nullifier
A unique identifier that prevents double-spending. Once revealed during withdrawal, it marks the deposit as spent.

### Anonymity Set
The pool of active deposits that could potentially be the source of any withdrawal. Larger pool = more privacy.

### Shield → Swap → Unshield Flow
1. **Shield**: Deposit tokens with a commitment
2. **Swap**: Execute trade through Uniswap from the privacy pool
3. **Unshield**: Withdraw with your secret, revealing the nullifier

## Smart Contracts

### MockPrivacyPool
- `shield(token, amount, commitment)` - Deposit tokens
- `unshield(token, amount, nullifier, secret, recipient)` - Withdraw tokens
- `generateCommitment(secret, nullifier, amount, token)` - Helper to create commitments

### PrivateSwapCoordinator
- `shieldForSwap(...)` - Step 1: Shield tokens for swap
- `executePrivateSwap(...)` - Step 2: Execute swap
- `unshieldResult(...)` - Step 3: Unshield result
- `demoPrivateSwap(...)` - All-in-one demo function

### MockTokens
- `MockWETH` - Mock Wrapped ETH with faucet
- `MockUSDC` - Mock USDC (6 decimals) with faucet

## Educational vs Real Privacy

| Feature | This Demo | Real Privacy (e.g., Railgun) |
|---------|-----------|------------------------------|
| Commitment hiding | Simple hash | ZK-SNARK proof |
| Proof verification | Check hash matches | Verify ZK proof |
| Privacy level | None (visible on-chain) | Cryptographic privacy |
| Anonymity set | Basic mixing | Merkle tree proofs |

## Sepolia Addresses

### Deployed Contracts

| Contract | Address |
|----------|---------|
| MockWETH | `0xc575150185EbeC28FEa92c1B11aB98Ae8be2aAF8` |
| MockUSDC | `0xf96d309a84214BcE3646533B8a022240F02b9C9D` |
| MockPrivacyPool | `0x927279e7d10d7D578FeFA215e6B510f5bd1F9813` |
| PrivateSwapCoordinator | `0x36124694dd9EcaE7C6067a7a1E3f93EbA718eab5` |

### Uniswap (Sepolia)

| Contract | Address |
|----------|---------|
| SwapRouter02 | `0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E` |
| V3 Factory | `0x0227628f3F023bb0B980b67D528571c95c6DaC1c` |
| NonfungiblePositionManager | `0x1238536071E1c677A632429e3655c799b22cDA52` |

These addresses are configured in `frontend/src/lib/constants.ts`.

## Learn More

- [Railgun Protocol](https://railgun.org) - Real privacy protocol
- [Zero-Knowledge Proofs](https://ethereum.org/en/zero-knowledge-proofs/)
- [Tornado Cash Docs](https://docs.tornado.ws/) - Historic reference
- [Foundry Book](https://book.getfoundry.sh/)
