# **Refined PRD: PrivateSwap via Railgun**
*Privacy-First Uniswap Router - Sepolia MVP*

---

## **Executive Summary**

**Vision:** One-click private swaps that shield complexity from users while maintaining trustless, cypherpunk principles.

**Architecture Philosophy:** Trustless client-side execution with smart contract coordination. No backend custody, no reliance on centralized services, pure web3.

**Timeline:** 2 weeks to Sepolia MVP

---

## **Technical Architecture**

### **Core Flow Design**

```
User Wallet (MetaMask)
    ↓ [Single signature]
CoordinatorContract.executePrivateSwap()
    ↓
1. Shield tokens → Railgun 0zk address (temporary)
2. Swap via Railgun → Uniswap V3/Universal Router  
3. Unshield tokens → User wallet
    ↓
Success ✓ (or handle failure)
```

**Key Decision: Smart Contract Coordinator**
- Single contract that orchestrates shield → swap → unshield atomically
- User approves tokens once, signs once, done
- Gas bundled into single transaction
- Revert entire flow if any step fails (atomic safety)

---

## **Technical Specifications**

### **1. Smart Contracts (Solidity)**

**CoordinatorContract.sol**
```solidity
// Pseudocode structure
contract PrivateSwapCoordinator {
    
    // Main entry point
    function executePrivateSwap(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 minAmountOut,
        bytes calldata railgunShieldData,
        bytes calldata uniswapSwapData
    ) external returns (uint256 amountOut) {
        // 1. Pull tokens from user
        // 2. Shield into temporary Railgun 0zk address
        // 3. Execute private swap via Railgun → Uniswap
        // 4. Unshield to user
        // 5. Emit event for frontend tracking
    }
    
    // Emergency recovery if user needs to manually unshield
    function emergencyUnshield(bytes calldata proof) external {
        // Allows user to recover funds if auto-unshield fails
    }
}
```

**Deployment:**
- Sepolia testnet initially
- Verified on Etherscan
- Ownable/upgradeable (for MVP fixes) → transition to immutable later

---

### **2. Frontend Architecture**

**Tech Stack:**
- **Framework:** Next.js 14 (App Router)
- **Deployment:** Vercel
- **Styling:** Tailwind CSS
- **Web3:** 
  - ethers.js v6 or viem for contract interactions
  - RainbowKit/ConnectKit for MetaMask connection (or custom MetaMask-only)
  - @railgun-community/quickstart SDK
  - @uniswap/v3-sdk or Universal Router SDK

**State Management:**
- Zustand (lightweight) or React Context for client-side state
- No Redux needed for MVP
- LocalStorage for temporary 0zk keypairs (encrypted with user password or derived from wallet signature)

**Key Components:**

```
src/
├── app/
│   ├── page.tsx              # Main swap interface
│   ├── layout.tsx            # Root layout
│   └── api/                  # Serverless API routes (if needed)
├── components/
│   ├── SwapCard.tsx          # Main swap UI
│   ├── ProgressIndicator.tsx # Multi-step progress
│   ├── PriceBreakdown.tsx    # Fee breakdown display
│   └── WalletConnect.tsx     # MetaMask connection
├── hooks/
│   ├── useRailgun.ts         # Railgun SDK integration
│   ├── useUniswapQuote.ts    # Price quotes
│   └── usePrivateSwap.ts     # Main swap logic
├── lib/
│   ├── contracts/            # Contract ABIs & addresses
│   ├── railgun.ts            # Railgun helper functions
│   └── analytics.ts          # Event tracking
└── utils/
    ├── encryption.ts         # Client-side key management
    └── formatters.ts         # Display helpers
```

---

### **3. Railgun Integration**

**SDK Choice:** `@railgun-community/quickstart`
- Most actively maintained
- Abstracts ZK proof generation
- Handles shield/unshield operations

**0zk Address Strategy (Disposable):**
```typescript
// Generate ephemeral 0zk address per swap
async function createTemporary0zkAddress() {
  const randomEntropy = crypto.getRandomValues(new Uint8Array(32));
  const zkKeypair = await railgun.generateKeypair(randomEntropy);
  
  // Store in sessionStorage (cleared after swap completes)
  sessionStorage.setItem('temp_zk_key', encrypt(zkKeypair));
  
  return zkKeypair.address; // 0zk...
}
```

**Client-Side Key Management:**
- Encrypt 0zk private key with user-derived password (or MetaMask signature)
- Store in sessionStorage during swap
- Clear immediately after unshield completes
- **Security note:** Warn user not to refresh during swap

**Future Enhancement:** Deterministic key derivation from MetaMask signature for persistent privacy address

---

### **4. Uniswap Integration**

**Router Choice:** **Universal Router** (most efficient, latest)
- `UniversalRouter` contract on Sepolia
- Handles V2, V3, and other protocols in one interface
- Better gas optimization than V3 router alone

**Quote Calculation:**
```typescript
import { AlphaRouter } from '@uniswap/smart-order-router';

async function getQuote(tokenIn, tokenOut, amountIn) {
  const router = new AlphaRouter({
    chainId: 11155111, // Sepolia
    provider: alchemyProvider
  });
  
  const route = await router.route(
    CurrencyAmount.fromRawAmount(tokenIn, amountIn),
    tokenOut,
    TradeType.EXACT_INPUT,
    {
      slippageTolerance: new Percent(100, 10000), // 1%
      deadline: Math.floor(Date.now()/1000) + 1800 // 30 min
    }
  );
  
  return route;
}
```

**Slippage Handling:**
- Default: 1%
- If swap fails: auto-retry once with same slippage
- If retry fails: prompt user ("Retry with 2% slippage?" or "Cancel and unshield")

---

### **5. Infrastructure**

**Vercel Deployment:**
- Next.js app deployed to Vercel
- Serverless functions for any backend needs (analytics ingestion, etc.)
- Edge functions for rate limiting (optional)

**RPC Provider:**
- Alchemy Sepolia RPC
- WebSocket connection for real-time transaction monitoring

**Transaction Monitoring:**
```typescript
// Most efficient: WebSocket + event polling
async function monitorTransaction(txHash: string) {
  const provider = new ethers.WebSocketProvider(ALCHEMY_WS_URL);
  
  // Listen for transaction receipt
  return new Promise((resolve) => {
    provider.on(txHash, (receipt) => {
      resolve(receipt);
    });
    
    // Fallback: poll every 3 seconds
    const interval = setInterval(async () => {
      const receipt = await provider.getTransactionReceipt(txHash);
      if (receipt) {
        clearInterval(interval);
        resolve(receipt);
      }
    }, 3000);
  });
}
```

**Analytics Database:**
- **Supabase** (PostgreSQL, free tier, easy Vercel integration)
- Track: swap volume, token pairs, success rates, average completion time
- Tables:
  ```sql
  CREATE TABLE swaps (
    id UUID PRIMARY KEY,
    user_address TEXT,
    token_in TEXT,
    token_out TEXT,
    amount_in NUMERIC,
    amount_out NUMERIC,
    status TEXT, -- pending, completed, failed
    gas_used NUMERIC,
    created_at TIMESTAMP,
    completed_at TIMESTAMP
  );
  ```

---

### **6. Gas & Economics**

**Gas Bundling:**
- CoordinatorContract estimates total gas needed for all 3 steps
- User pays upfront in single transaction
- Contract refunds any excess gas (or keeps for protocol fee)

**Fee Structure (Post-MVP):**
```typescript
const PROTOCOL_FEE_BPS = 30; // 0.3% (30 basis points)

function calculateFees(amountIn: bigint) {
  const protocolFee = (amountIn * BigInt(PROTOCOL_FEE_BPS)) / BigInt(10000);
  const gasEstimate = estimateGasCost(); // Shield + swap + unshield
  
  return {
    protocolFee,      // Goes to protocol treasury
    estimatedGas: gasEstimate,
    totalFee: protocolFee + gasEstimate
  };
}
```

**MVP:** No protocol fee, users only pay gas

---

### **7. User Experience**

**UI Flow:**

**Main Swap Card:**
```
┌─────────────────────────────────────┐
│  🔒 Private Swap                    │
├─────────────────────────────────────┤
│  You pay                            │
│  [  1.0  ] [ETH ▼]                 │
│                                     │
│  You receive (estimated)            │
│  [  2,847.32  ] [USDC ▼]           │
│                                     │
│  ───────────────────────────────   │
│  Price: 1 ETH = 2,847.32 USDC      │
│  Privacy Fee: FREE (testnet)        │
│  Gas (est.): ~$12.50               │
│  Slippage: 1.0%                     │
│                                     │
│  [ Swap Privately ]                 │
└─────────────────────────────────────┘
```

**Progress Indicator (During Swap):**
```
┌─────────────────────────────────────┐
│  Processing Private Swap            │
├─────────────────────────────────────┤
│  ✓ 1. Shielding tokens (12s)       │
│  ⟳ 2. Executing swap (est. 45s)    │
│  ○ 3. Unshielding (est. 15s)       │
│                                     │
│  Total est. time: ~1m 12s           │
│                                     │
│  [View on Etherscan ↗]             │
└─────────────────────────────────────┘
```

**Error Handling Modal:**
```
┌─────────────────────────────────────┐
│  ⚠️ Swap Failed                     │
├─────────────────────────────────────┤
│  Your tokens were shielded but the  │
│  swap could not complete due to     │
│  slippage.                          │
│                                     │
│  Your funds are safe in the privacy │
│  contract.                          │
│                                     │
│  What would you like to do?         │
│                                     │
│  [ Retry with 2% slippage ]        │
│  [ Unshield back to wallet ]       │
└─────────────────────────────────────┘
```

---

## **Development Milestones (2 Week Sprint)**

### **Week 1: Core Infrastructure**

**Days 1-2: Smart Contract Development**
- [ ] Write CoordinatorContract.sol
- [ ] Integrate Railgun shield/unshield interfaces
- [ ] Integrate Uniswap Universal Router
- [ ] Write unit tests (Foundry or Hardhat)
- [ ] Deploy to Sepolia, verify on Etherscan

**Days 3-4: Frontend Foundation**
- [ ] Next.js setup + Vercel deployment
- [ ] MetaMask connection component
- [ ] Basic swap UI (no functionality yet)
- [ ] Tailwind styling matching designs

**Days 5-7: Integration Layer**
- [ ] Railgun SDK integration
- [ ] Uniswap quote fetching
- [ ] Contract interaction hooks
- [ ] Client-side 0zk key management

---

### **Week 2: Integration & Testing**

**Days 8-10: End-to-End Flow**
- [ ] Connect UI → smart contract
- [ ] Full swap flow working on Sepolia
- [ ] Progress indicator with real transaction tracking
- [ ] Error handling + retry logic

**Days 11-12: Polish & Testing**
- [ ] Integration tests (full user flow)
- [ ] Analytics tracking setup (Supabase)
- [ ] Gas estimation accuracy
- [ ] Error state handling
- [ ] Mobile responsive design

**Days 13-14: Launch Prep**
- [ ] Security review (self-audit checklist)
- [ ] Documentation (README, user guide)
- [ ] Testnet faucet integration for demo
- [ ] Demo video recording
- [ ] Deploy to production Vercel

---

## **Testing Strategy**

### **Smart Contract Tests (Foundry)**
```solidity
contract PrivateSwapTest is Test {
    function testCompleteSwapFlow() public {
        // Test full shield → swap → unshield
    }
    
    function testSwapFailureReverts() public {
        // Test atomic revert if swap fails
    }
    
    function testGasEstimation() public {
        // Verify gas bundling accuracy
    }
    
    function testEmergencyUnshield() public {
        // Test recovery mechanism
    }
}
```

### **Integration Tests (Playwright/Cypress)**
```typescript
test('complete private swap flow', async () => {
  // 1. Connect MetaMask (mocked)
  // 2. Enter swap amounts
  // 3. Approve tokens
  // 4. Execute swap
  // 5. Verify tokens received
  // 6. Check analytics logged
});

test('handle swap failure gracefully', async () => {
  // Force slippage failure, verify UI prompts retry
});
```

---

## **Risk Mitigation**

| Risk | Mitigation |
|------|------------|
| Railgun SDK complexity | Start with SDK examples, allocate buffer time for learning curve |
| Gas estimation inaccuracy | Add 20% buffer to estimates, refund excess |
| Slippage causing failures | Auto-retry + clear user guidance |
| Client-side key loss (refresh) | Prominent warning + emergency recovery function |
| Contract bugs | Thorough testing + start with small amounts |
| Scope creep | Ruthlessly cut non-MVP features, ship fast |

---

## **Post-MVP Roadmap**

**V2 (Weeks 3-4):**
- Multi-token pair support (ETH/USDC/DAI/WBTC)
- Keep shielded option (persistent privacy balance)
- Hardware wallet integration for 0zk keys
- Flashbots RPC integration

**V3 (Month 2):**
- Multi-hop swaps (ETH → USDC → DAI)
- Other DEX integrations (Sushiswap, Curve)
- Limit orders (private)
- Mobile-responsive → mobile app

**V4 (Month 3):**
- Mainnet deployment
- Protocol fee collection (0.3%)
- Advanced analytics dashboard
- MEV protection enhancements

---

## **Open Questions for Implementation**

1. **Railgun SDK Learning Curve:** Have you used Railgun SDK before, or is this your first time? Should we allocate Day 1 for SDK exploration?

2. **Universal Router vs V3:** Universal Router is newer/better, but has less documentation. Comfortable with that or prefer battle-tested V3 Router?

3. **Testing Tokens:** For Sepolia testing, we'll need testnet ETH and testnet USDC. Do you have Sepolia ETH, or need faucet links?

4. **Analytics Scope:** What specific metrics matter most to you for MVP analytics?
   - Swap volume/count?
   - Success rate?
   - Average gas costs?
   - User retention?

5. **Design System:** Do you have design preferences (color scheme, existing design system to match)? Or should I create a clean, minimal dark/light mode interface?

6. **Error Telemetry:** Should we add Sentry or similar for error tracking, or keep it simple with console logs for MVP?

---

## **Next Steps**

1. **Review & Approve PRD:** Any changes to the architecture or scope?

2. **Set Up Development Environment:**
   - Alchemy API key
   - Supabase project (if analytics)
   - Vercel account
   - GitHub repo structure

3. **Start with Smart Contracts:** This is the foundation - want me to help you write the CoordinatorContract.sol first?

4. **Parallel: Frontend Scaffold:** We can scaffold the Next.js app while iterating on contracts