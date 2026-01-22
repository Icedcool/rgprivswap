# PrivateSwap Educational Demo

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
| PrivateSwapCoordinator | `0x3e437f2092b9f013307bef393510396b1731d5d2` |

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
