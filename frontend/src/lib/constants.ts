import { sepolia } from "wagmi/chains";

export const SUPPORTED_CHAIN = sepolia;

// Sepolia Uniswap addresses
export const UNISWAP_ADDRESSES = {
  UNIVERSAL_ROUTER: "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD" as const,
  SWAP_ROUTER_02: "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E" as const,
  PERMIT2: "0x000000000022D473030F116dDEE9F6B43aC78BA3" as const,
};

// Deployed contract addresses on Sepolia
export const CONTRACT_ADDRESSES = {
  MOCK_WETH: "0xc575150185ebec28fea92c1b11ab98ae8be2aaf8" as const,
  MOCK_USDC: "0xf96d309a84214bce3646533b8a022240f02b9c9d" as const,
  MOCK_PRIVACY_POOL: "0x927279e7d10d7d578fefa215e6b510f5bd1f9813" as const,
  PRIVATE_SWAP_COORDINATOR: "0xab0664f1c73bfaf388deac7fb4886fa11fca44df" as const,
};

export const TOKENS = {
  WETH: {
    symbol: "WETH",
    name: "Wrapped Ether",
    decimals: 18,
    address: CONTRACT_ADDRESSES.MOCK_WETH,
    logo: "/weth.svg",
  },
  USDC: {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    address: CONTRACT_ADDRESSES.MOCK_USDC,
    logo: "/usdc.svg",
  },
} as const;

export const DEFAULT_SLIPPAGE = 15; // 15% - higher default for small liquidity pools
export const MAX_SLIPPAGE = 50; // 50%

export const FAUCET_AMOUNTS = {
  WETH: "1", // 1 WETH
  USDC: "1000", // 1000 USDC
} as const;

export const PRIVACY_STEPS = [
  {
    id: 1,
    title: "Generate Commitment",
    description: "Create a cryptographic commitment hiding your deposit details",
    code: "commitment = hash(secret, nullifier, amount, token)",
  },
  {
    id: 2,
    title: "Shield Tokens",
    description: "Deposit tokens into the privacy pool with your commitment",
    code: "privacyPool.shield(token, amount, commitment)",
  },
  {
    id: 3,
    title: "Execute Private Swap",
    description: "Swap is executed from the privacy pool - breaking the link",
    code: "coordinator.executePrivateSwap(...)",
  },
  {
    id: 4,
    title: "Unshield to Wallet",
    description: "Withdraw swapped tokens using your secret",
    code: "privacyPool.unshield(token, amount, nullifier, secret, recipient)",
  },
] as const;
