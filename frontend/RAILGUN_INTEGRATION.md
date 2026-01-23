# Railgun Integration Guide

This document outlines how to integrate real Railgun privacy technology into this application.

## Toggle Architecture

This branch (`feature/railgun-integration`) implements a **toggle-based approach** where users can switch between:

1. **Educational Mode (Mock)** - The original simplified implementation for learning
2. **Railgun Mode** - Real ZK-SNARK privacy using the Railgun SDK

The toggle is in the header and persists the user's preference. This allows:
- New users to learn with fast, simple mock transactions
- Advanced users to switch to real privacy when ready
- Developers to test both implementations side-by-side

### Key Files

```
src/
├── lib/privacy/
│   ├── types.ts      # Shared interfaces for both implementations
│   ├── context.tsx   # PrivacyModeProvider with toggle state
│   ├── railgun.ts    # Railgun SDK integration (stub)
│   └── index.ts      # Exports
├── components/
│   └── PrivacyModeToggle.tsx  # UI toggle component
```

## Current Educational POC vs Real Railgun

### Educational POC (main branch)

| Aspect | Educational POC |
|--------|-----------------|
| **Privacy** | None - all transactions visible on-chain |
| **Commitments** | Simple hash: `keccak256(secret, nullifier, amount, token)` |
| **Proofs** | None - contract just checks hash matches |
| **Contracts** | Custom MockPrivacyPool on Sepolia |
| **Complexity** | Simple - ~300 lines of Solidity |
| **Purpose** | Teaching privacy pool concepts |

### Real Railgun (this branch)

| Aspect | Real Railgun |
|--------|--------------|
| **Privacy** | Full cryptographic privacy via ZK-SNARKs |
| **Commitments** | Pedersen commitments with Poseidon hashes |
| **Proofs** | Groth16 ZK proofs (20-30 sec generation) |
| **Contracts** | Audited Railgun contracts on mainnet/L2s |
| **Complexity** | Complex - requires artifact downloads, proof generation |
| **Purpose** | Production-ready private transactions |

## Required Packages

```bash
npm install @railgun-community/wallet@10.4.0 \
            @railgun-community/shared-models@7.6.1 \
            ethers@6.13.1 \
            snarkjs \
            @types/snarkjs \
            localforage
```

## Architecture Changes Required

### 1. SDK Initialization (9 steps)

```typescript
// lib/railgun/init.ts
import {
  startRailgunEngine,
  setOnBalanceUpdateCallback,
  setOnWalletPOIProofProgressCallback,
} from '@railgun-community/wallet';
import {
  NetworkName,
  NETWORK_CONFIG,
} from '@railgun-community/shared-models';

// 1. Configure artifact storage (ZK circuit files ~100MB)
// 2. Initialize LevelDB-compatible database
// 3. Start Railgun engine
// 4. Load Groth16 prover
// 5. Connect network providers
// 6. Optional: Configure Waku for relayers
```

### 2. Wallet Creation

```typescript
import {
  createRailgunWallet,
  loadWalletByID,
} from '@railgun-community/wallet';

// Railgun wallets are derived from a mnemonic
// They have a 0zk address format: 0zk1q8hxknrs97q8pjxaagwthzc0df99rzmhl2xnlxmgv9akv32sua0kfrv7j6fe3z53llhxknrs97q8pjxaagwthzc0df99rzmhl2xnlxmgv9akv32sua0kg0zpzts
```

### 3. Shielding (Deposit)

```typescript
import {
  populateShield,
  gasEstimateForShield,
} from '@railgun-community/wallet';
import { RailgunERC20Amount } from '@railgun-community/shared-models';

const shieldERC20 = async (
  tokenAddress: string,
  amount: bigint,
  railgunAddress: string // 0zk address
) => {
  const erc20AmountRecipients: RailgunERC20Amount[] = [{
    tokenAddress,
    amount,
  }];

  // This returns a transaction to sign and send
  const { transaction } = await populateShield(
    TXIDVersion.V2_PoseidonMerkle,
    NetworkName.Ethereum,
    railgunAddress,
    erc20AmountRecipients,
    [], // NFTs
  );

  // Send transaction via wagmi/viem
  return transaction;
};
```

### 4. Unshielding (Withdraw) - Requires ZK Proof

```typescript
import {
  generateUnshieldProof,
  populateProvedUnshield,
  gasEstimateForUnprovenUnshield,
} from '@railgun-community/wallet';

const unshieldERC20 = async (
  tokenAddress: string,
  amount: bigint,
  destinationAddress: string, // Regular 0x address
  railgunWalletInfo: RailgunWalletInfo,
) => {
  const erc20AmountRecipients: RailgunERC20AmountRecipient[] = [{
    tokenAddress,
    amount,
    recipientAddress: destinationAddress,
  }];

  // Generate ZK proof (takes 20-30 seconds!)
  await generateUnshieldProof(
    TXIDVersion.V2_PoseidonMerkle,
    NetworkName.Ethereum,
    railgunWalletInfo.id,
    railgunWalletInfo.railgunAddress,
    encryptionKey,
    erc20AmountRecipients,
    [], // NFTs
    broadcasterFeeERC20AmountRecipient,
    sendWithPublicWallet,
    overallBatchMinGasPrice,
    (progress) => {
      console.log(`Proof progress: ${progress.progress}%`);
    },
  );

  // Get populated transaction
  const { transaction } = await populateProvedUnshield(
    TXIDVersion.V2_PoseidonMerkle,
    NetworkName.Ethereum,
    railgunWalletInfo.id,
    erc20AmountRecipients,
    [], // NFTs
    broadcasterFeeERC20AmountRecipient,
    sendWithPublicWallet,
    overallBatchMinGasPrice,
    gasDetails,
  );

  return transaction;
};
```

### 5. Private Swaps via Cookbook

For private DEX swaps, use the Railgun Cookbook:

```bash
npm install @railgun-community/cookbook
```

```typescript
import { SwapRecipe } from '@railgun-community/cookbook';

// Cookbook provides recipes for:
// - Uniswap V2/V3 swaps
// - 0x swaps
// - Curve swaps
// - And more
```

## Key Differences in UX

| Feature | Educational POC | Real Railgun |
|---------|-----------------|--------------|
| Shield time | ~15 seconds | ~15 seconds |
| Unshield time | ~15 seconds | **20-60 seconds** (proof generation) |
| First load | Instant | **Download ~100MB artifacts** |
| Wallet setup | Connect MetaMask | Create/import Railgun wallet from mnemonic |
| Fees | None | 0.25% shield fee |
| Standby period | None | **1 hour** before private transfers |

## File Structure for Integration

```
frontend/src/
├── lib/
│   └── railgun/
│       ├── init.ts          # SDK initialization
│       ├── wallet.ts        # Wallet creation/loading
│       ├── shield.ts        # Shield operations
│       ├── unshield.ts      # Unshield with proofs
│       ├── balance.ts       # Private balance scanning
│       └── artifacts.ts     # Artifact download/storage
├── hooks/
│   ├── useRailgunWallet.ts  # Wallet state management
│   ├── useRailgunBalance.ts # Private balances
│   ├── useShield.ts         # Shield transactions
│   └── useUnshield.ts       # Unshield with proof progress
└── components/
    ├── RailgunWalletSetup.tsx
    ├── ProofProgress.tsx    # Show proof generation progress
    └── PrivateBalance.tsx
```

## Why This Branch is Separate

1. **Different dependencies** - Railgun SDK adds ~50MB+ to bundle
2. **Different architecture** - Requires LevelDB, artifact storage, proof generation
3. **Different UX** - Users need to understand proof times, standby periods
4. **Different networks** - Railgun is on mainnet/Polygon/BNB, not Sepolia
5. **Production considerations** - Needs proper error handling, relayer integration

The educational POC on `main` remains valuable for:
- Learning privacy pool concepts without complexity
- Quick demos and presentations
- Testing UI/UX without waiting for proofs
- Development without large artifact downloads

## Resources

- [Railgun Developer Guide](https://docs.railgun.org/developer-guide)
- [Wallet SDK GitHub](https://github.com/Railgun-Community/wallet)
- [Cookbook GitHub](https://github.com/Railgun-Community/cookbook)
- [Shared Models NPM](https://www.npmjs.com/package/@railgun-community/shared-models)

---

## How This Separates from the Educational POC

### Branch Strategy

| Branch | Purpose |
|--------|---------|
| `main` | Educational POC only - simple, fast, no external dependencies |
| `feature/railgun-integration` | Both modes available via toggle |

### Why Keep Them Separate?

1. **Bundle Size**
   - Educational POC: ~300KB JS
   - With Railgun SDK: ~500KB+ JS (plus ~100MB artifacts)

2. **Dependencies**
   - POC: Just wagmi, viem, rainbowkit
   - Railgun: Adds leveldb, snarkjs, localforage, ethers, and many crypto libs

3. **Complexity**
   - POC: Simple hooks, instant feedback
   - Railgun: 9-step initialization, proof generation UI, error handling for artifacts

4. **Target Audience**
   - POC: Students, educators, quick demos
   - Railgun: Production apps, users who need real privacy

5. **Network Support**
   - POC: Sepolia testnet (free, fast)
   - Railgun: Mainnet, Polygon, BNB Chain (real funds, real fees)

### Using the Toggle

When a user switches modes:

```
Educational Mode:
├── Uses MockPrivacyPool contract on Sepolia
├── Instant transactions (~15 seconds)
├── No real privacy (educational only)
├── Secrets stored in localStorage
└── Zero fees

Railgun Mode:
├── Uses real Railgun contracts
├── Proof generation (20-30 seconds)
├── Real ZK-SNARK privacy
├── Requires Railgun wallet setup
├── 0.25% shield fee + 1hr standby period
└── Artifacts download required (~100MB)
```

### Implementation Status

| Feature | Educational | Railgun |
|---------|-------------|---------|
| Shield tokens | ✅ Complete | 🔧 Stub |
| Unshield tokens | ✅ Complete | 🔧 Stub |
| Private swaps | ✅ Complete | ❌ TODO |
| Wallet integration | ✅ MetaMask | 🔧 Needs 0zk wallet |
| Proof generation | N/A | 🔧 Stub |
| Artifact download | N/A | ❌ TODO |
| Relayer support | N/A | ❌ TODO |

### Next Steps for Full Railgun Integration

1. **Implement artifact download** - Cache ZK circuits in IndexedDB
2. **Add Railgun wallet creation** - Mnemonic-based 0zk address generation
3. **Wire up shield/unshield** - Connect stubs to actual SDK calls
4. **Add proof progress UI** - Show 0-100% during proof generation
5. **Handle standby period** - Show countdown for new shields
6. **Add relayer support** - For gas-free unshielding
7. **Test on mainnet** - Verify with real Railgun contracts
