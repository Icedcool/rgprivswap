"use client";

import { useState } from "react";
import { PRIVACY_STEPS } from "@/lib/constants";
import { formatCommitment } from "@/lib/privacy";
import { type SwapStep } from "@/hooks/usePrivateSwap";
import { type Hex } from "viem";

interface EducationPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  currentStep?: SwapStep;
  commitment?: Hex;
  nullifier?: Hex;
}

export function EducationPanel({
  isOpen,
  onToggle,
  currentStep = "idle",
  commitment,
  nullifier,
}: EducationPanelProps) {
  const [activeTab, setActiveTab] = useState<"flow" | "concepts" | "code">("flow");

  const getStepStatus = (stepId: number): "pending" | "active" | "completed" => {
    const stepMap: Record<SwapStep, number> = {
      idle: 0,
      approving: 0,
      shielding: 2,
      swapping: 3,
      unshielding: 4,
      complete: 5,
      error: 0,
    };

    const currentStepNum = stepMap[currentStep];
    if (stepId < currentStepNum) return "completed";
    if (stepId === currentStepNum) return "active";
    return "pending";
  };

  return (
    <div className="card max-w-md w-full mx-auto mt-4">
      {/* Toggle Header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-2 -m-2 hover:bg-card-hover rounded-lg transition-colors"
      >
        <div className="flex items-center gap-2">
          <svg
            className="w-5 h-5 text-accent"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
            />
          </svg>
          <span className="font-semibold">Under the Hood</span>
        </div>
        <svg
          className={`w-5 h-5 text-muted transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {isOpen && (
        <div className="mt-4 pt-4 border-t border-border">
          {/* Tabs */}
          <div className="flex gap-2 mb-4">
            {[
              { id: "flow", label: "Flow" },
              { id: "concepts", label: "Concepts" },
              { id: "code", label: "Code" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  activeTab === tab.id
                    ? "bg-accent text-white"
                    : "bg-background text-muted hover:text-text-primary"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Flow Tab */}
          {activeTab === "flow" && (
            <div className="space-y-3">
              {PRIVACY_STEPS.map((step) => {
                const status = getStepStatus(step.id);
                return (
                  <div
                    key={step.id}
                    className={`p-3 rounded-lg border transition-all ${
                      status === "active"
                        ? "border-accent bg-accent/10"
                        : status === "completed"
                        ? "border-privacy bg-privacy/10"
                        : "border-border bg-background"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`step-indicator flex-shrink-0 ${
                          status === "active"
                            ? "step-active"
                            : status === "completed"
                            ? "step-completed"
                            : "step-pending"
                        }`}
                      >
                        {status === "completed" ? (
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        ) : (
                          step.id
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-text-primary">
                          {step.title}
                        </h4>
                        <p className="text-sm text-muted mt-0.5">
                          {step.description}
                        </p>
                        <code className="block mt-2 text-xs font-mono text-accent bg-background p-2 rounded overflow-x-auto">
                          {step.code}
                        </code>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Concepts Tab */}
          {activeTab === "concepts" && (
            <div className="space-y-4">
              <ConceptCard
                title="Commitment"
                description="A cryptographic hash that hides the deposit details while proving you made a deposit."
                formula="commitment = keccak256(secret, nullifier, amount, token)"
                example={commitment ? formatCommitment(commitment) : undefined}
              />
              <ConceptCard
                title="Nullifier"
                description="A unique identifier that prevents double-spending. Once revealed, it marks your deposit as spent."
                formula="nullifier = random 32 bytes"
                example={nullifier ? formatCommitment(nullifier) : undefined}
              />
              <ConceptCard
                title="Secret"
                description="Your private key to the commitment. Only you know this, and it proves ownership."
                formula="secret = random 32 bytes"
              />
              <ConceptCard
                title="Anonymity Set"
                description="The pool of deposits your transaction is mixed with. Larger set = more privacy."
              />
            </div>
          )}

          {/* Code Tab */}
          {activeTab === "code" && (
            <div className="space-y-4">
              <div>
                <h4 className="font-medium mb-2">Shield (Deposit)</h4>
                <pre className="code-block text-xs overflow-x-auto">
                  {`function shield(
  address token,
  uint256 amount,
  bytes32 commitment
) external {
  // Verify commitment is unique
  require(!commitments[commitment]);

  // Store commitment
  commitments[commitment] = true;

  // Transfer tokens to pool
  IERC20(token).transferFrom(
    msg.sender,
    address(this),
    amount
  );
}`}
                </pre>
              </div>
              <div>
                <h4 className="font-medium mb-2">Unshield (Withdraw)</h4>
                <pre className="code-block text-xs overflow-x-auto">
                  {`function unshield(
  address token,
  uint256 amount,
  bytes32 nullifier,
  bytes32 secret,
  address recipient
) external {
  // Verify nullifier not spent
  require(!nullifiers[nullifier]);

  // Verify commitment exists
  bytes32 commitment = hash(
    secret, nullifier, amount, token
  );
  require(commitments[commitment]);

  // Mark nullifier as spent
  nullifiers[nullifier] = true;

  // Transfer tokens to recipient
  IERC20(token).transfer(recipient, amount);
}`}
                </pre>
              </div>
            </div>
          )}

          {/* Educational Note */}
          <div className="mt-4 p-3 bg-background border border-border rounded-lg">
            <div className="flex items-start gap-2">
              <svg
                className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <p className="text-sm text-muted">
                <strong className="text-yellow-500">Educational Demo:</strong>{" "}
                This uses simplified verification instead of real ZK proofs.
                Production privacy systems like Railgun use zero-knowledge proofs
                for true privacy.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ConceptCardProps {
  title: string;
  description: string;
  formula?: string;
  example?: string;
}

function ConceptCard({ title, description, formula, example }: ConceptCardProps) {
  return (
    <div className="p-3 bg-background border border-border rounded-lg">
      <h4 className="font-medium text-text-primary">{title}</h4>
      <p className="text-sm text-muted mt-1">{description}</p>
      {formula && (
        <code className="block mt-2 text-xs font-mono text-accent bg-card p-2 rounded">
          {formula}
        </code>
      )}
      {example && (
        <div className="mt-2 text-xs text-muted">
          <span className="text-text-secondary">Current: </span>
          <span className="font-mono">{example}</span>
        </div>
      )}
    </div>
  );
}
