# PrivateSwap Smart Contracts

Educational smart contracts demonstrating privacy pool concepts with Uniswap integration on Sepolia testnet.

## Contracts

### MockPrivacyPool.sol
Demonstrates privacy pool concepts without real ZK proofs:
- **Commitments**: Hash-based deposits that hide transaction details
- **Nullifiers**: Prevent double-spending of shielded tokens
- **Shield/Unshield**: Deposit and withdraw tokens with privacy

### PrivateSwapCoordinator.sol
Orchestrates the private swap flow (Shield → Swap → Unshield):
- Integrates with Uniswap V3 SwapRouter02
- Supports both 3-step flow and all-in-one demo mode
- Emits educational events for UI visualization

### MockTokens.sol
Test tokens with faucets:
- **MockWETH**: 18 decimals, 10 WETH max per faucet request
- **MockUSDC**: 6 decimals, 10,000 USDC max per faucet request

### MockSwapRouter.sol
Fallback swap router for testing when Uniswap pool has no liquidity:
- Fixed 1:2000 WETH:USDC exchange rate
- 0.5% simulated slippage

## Deployed Addresses (Sepolia)

| Contract | Address |
|----------|---------|
| MockWETH | `0xc575150185EbeC28FEa92c1B11aB98Ae8be2aAF8` |
| MockUSDC | `0xf96d309a84214BcE3646533B8a022240F02b9C9D` |
| MockPrivacyPool | `0x927279e7d10d7D578FeFA215e6B510f5bd1F9813` |
| PrivateSwapCoordinator | `0x36124694dd9EcaE7C6067a7a1E3f93EbA718eab5` |

## Setup

```bash
# Install dependencies
forge install

# Copy environment file
cp .env.example .env
# Edit .env with your private key and RPC URL

# Build
forge build

# Test
forge test

# Deploy to Sepolia
forge script script/Deploy.s.sol:DeployScript --rpc-url $SEPOLIA_RPC_URL --broadcast
```

## Environment Variables

Create a `.env` file (never commit this):

```bash
PRIVATE_KEY=your_private_key_here
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/your-api-key
ETHERSCAN_API_KEY=your_etherscan_api_key
```

## Scripts

- `Deploy.s.sol:DeployScript` - Full deployment with MockSwapRouter
- `Deploy.s.sol:DeployLocal` - Local Anvil deployment
- `CreatePool.s.sol:CreatePool` - Create Uniswap V3 pool for mock tokens
- `CreatePool.s.sol:AddLiquidity` - Add liquidity to the pool
- `RedeployCoordinator.s.sol` - Redeploy only the coordinator
- `VerifySetup.s.sol` - Verify deployment configuration

## Architecture

```
User → PrivateSwapCoordinator → MockPrivacyPool
                ↓
         Uniswap SwapRouter02
```

## Testing

```bash
# Run all tests
forge test

# Run with verbosity
forge test -vvv

# Run specific test
forge test --match-test testShieldAndUnshield
```
