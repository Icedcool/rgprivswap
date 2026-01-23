"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import {
  type PrivacyMode,
  type RailgunFeatures,
  MOCK_FEATURES,
  RAILGUN_FEATURES,
} from "./types";

interface PrivacyModeContextValue {
  mode: PrivacyMode;
  setMode: (mode: PrivacyMode) => void;
  features: RailgunFeatures;
  isRailgunAvailable: boolean;
  railgunInitError?: string;
}

const PrivacyModeContext = createContext<PrivacyModeContextValue | null>(null);

export function PrivacyModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<PrivacyMode>("mock");
  const [railgunInitError, setRailgunInitError] = useState<string>();

  // Check if Railgun SDK is available (it requires browser APIs)
  const isRailgunAvailable = typeof window !== "undefined";

  const setMode = useCallback((newMode: PrivacyMode) => {
    if (newMode === "railgun" && !isRailgunAvailable) {
      setRailgunInitError("Railgun requires browser environment");
      return;
    }
    setModeState(newMode);
    // Store preference
    if (typeof window !== "undefined") {
      localStorage.setItem("privacy_mode", newMode);
    }
  }, [isRailgunAvailable]);

  const features = mode === "railgun" ? RAILGUN_FEATURES : MOCK_FEATURES;

  return (
    <PrivacyModeContext.Provider
      value={{
        mode,
        setMode,
        features,
        isRailgunAvailable,
        railgunInitError,
      }}
    >
      {children}
    </PrivacyModeContext.Provider>
  );
}

export function usePrivacyMode() {
  const context = useContext(PrivacyModeContext);
  if (!context) {
    throw new Error("usePrivacyMode must be used within PrivacyModeProvider");
  }
  return context;
}
