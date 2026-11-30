"use client";

import { type SwapStep } from "@/hooks/usePrivateSwap";
import { type Hex } from "viem";
import { formatCommitment } from "@/lib/privacy";

interface StepVisualizerProps {
  currentStep: SwapStep;
  tokenIn?: string;
  tokenOut?: string;
  amountIn?: string;
  amountOut?: string;
  commitment?: Hex;
  nullifier?: Hex;
  txHash?: Hex;
}

interface Step {
  id: number;
  name: string;
  description: string;
  icon: JSX.Element;
}

const STEPS: Step[] = [
  {
    id: 1,
    name: "Generate Commitment",
    description: "Creating cryptographic commitment",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
      </svg>
    ),
  },
  {
    id: 2,
    name: "Shield Tokens",
    description: "Depositing into privacy pool",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
  },
  {
    id: 3,
    name: "Execute Swap",
    description: "Swapping through Uniswap",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
      </svg>
    ),
  },
  {
    id: 4,
    name: "Unshield Result",
    description: "Withdrawing to your wallet",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    ),
  },
];

export function StepVisualizer({
  currentStep,
  tokenIn = "WETH",
  tokenOut = "USDC",
  amountIn,
  amountOut,
  commitment,
  nullifier,
  txHash,
}: StepVisualizerProps) {
  const getStepNumber = (step: SwapStep): number => {
    const map: Record<SwapStep, number> = {
      idle: 0,
      approving: 1,
      shielding: 2,
      swapping: 3,
      unshielding: 4,
      complete: 5,
      error: -1,
    };
    return map[step];
  };

  const currentStepNum = getStepNumber(currentStep);

  const getStepStatus = (stepId: number): "pending" | "active" | "completed" => {
    if (currentStep === "error") return stepId <= 1 ? "completed" : "pending";
    if (stepId < currentStepNum) return "completed";
    if (stepId === currentStepNum) return "active";
    return "pending";
  };

  if (currentStep === "idle") return null;

  return (
    <div className="card max-w-md w-full mx-auto mt-4">
      <h3 className="text-sm font-mono mb-4 flex items-center gap-2 text-text-secondary">
        <span className="privacy-badge text-xs">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </span>
        swap_progress
      </h3>

      <div className="relative">
        {/* Progress Line */}
        <div className="absolute left-4 top-4 bottom-4 w-px bg-border" />
        <div
          className="absolute left-4 top-4 w-px bg-cipher transition-all duration-500 shadow-glow"
          style={{
            height: `${Math.max(0, (currentStepNum - 1) * 25)}%`,
          }}
        />

        {/* Steps */}
        <div className="space-y-4">
          {STEPS.map((step) => {
            const status = getStepStatus(step.id);
            return (
              <div key={step.id} className="relative flex items-start gap-4 pl-2">
                {/* Step Indicator */}
                <div
                  className={`relative z-10 flex-shrink-0 w-6 h-6 rounded flex items-center justify-center transition-all duration-300 font-mono text-xs ${
                    status === "completed"
                      ? "bg-cipher text-void shadow-glow"
                      : status === "active"
                      ? "bg-cipher text-void animate-glow-pulse"
                      : "bg-void border border-border text-muted"
                  }`}
                >
                  {status === "completed" ? (
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span>{step.id}</span>
                  )}
                </div>

                {/* Step Content */}
                <div className="flex-1 pb-4">
                  <div className="flex items-center gap-2">
                    <span className={`w-4 h-4 ${status === "active" ? "text-cipher" : status === "completed" ? "text-cipher/70" : "text-muted"}`}>
                      {step.icon}
                    </span>
                    <h4
                      className={`font-mono text-sm ${
                        status === "active"
                          ? "text-cipher text-glow"
                          : status === "completed"
                          ? "text-cipher/80"
                          : "text-muted"
                      }`}
                    >
                      {step.name}
                    </h4>
                    {status === "active" && (
                      <span className="ml-auto text-xs font-mono text-muted animate-pulse">
                        processing...
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-secondary mt-1">{step.description}</p>

                  {/* Step-specific details */}
                  {step.id === 1 && commitment && status !== "pending" && (
                    <div className="mt-2 p-2 bg-void/50 border border-border rounded text-xs font-mono">
                      <span className="text-muted">commit: </span>
                      <span className="text-cipher">{formatCommitment(commitment)}</span>
                    </div>
                  )}
                  {step.id === 2 && amountIn && status !== "pending" && (
                    <div className="mt-2 text-xs font-mono text-text-secondary">
                      {amountIn} {tokenIn} <span className="text-muted">→</span> pool
                    </div>
                  )}
                  {step.id === 3 && status !== "pending" && (
                    <div className="mt-2 text-xs font-mono text-text-secondary">
                      pool <span className="text-muted">→</span> uniswap <span className="text-muted">→</span> pool
                    </div>
                  )}
                  {step.id === 4 && status !== "pending" && (
                    <div className="mt-2 text-xs font-mono text-text-secondary">
                      {amountOut || "?"} {tokenOut} <span className="text-muted">→</span> wallet
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transaction Hash */}
      {txHash && (
        <div className="mt-4 pt-4 border-t border-border">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-muted">tx_hash:</span>
            <a
              href={`https://sepolia.etherscan.io/tx/${txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cipher hover:text-glow font-mono text-xs flex items-center gap-1 transition-all"
            >
              {txHash.slice(0, 10)}...{txHash.slice(-8)}
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          </div>
        </div>
      )}

      {/* Completion Message */}
      {currentStep === "complete" && (
        <div className="mt-4 p-3 bg-cipher/5 border border-cipher/20 rounded-lg">
          <div className="flex items-center gap-2 text-cipher">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="font-mono text-sm">swap_complete</span>
          </div>
          <p className="text-xs text-text-secondary mt-2 font-mono">
            Transaction executed through privacy pool. On-chain link broken.
          </p>
        </div>
      )}

      {/* Error Message */}
      {currentStep === "error" && (
        <div className="mt-4 p-3 bg-error/5 border border-error/20 rounded-lg">
          <div className="flex items-center gap-2 text-error">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="font-mono text-sm">swap_failed</span>
          </div>
          <p className="text-xs text-text-secondary mt-2 font-mono">
            Error during execution. Please try again.
          </p>
        </div>
      )}
    </div>
  );
}
