"use client";

import { createContext, useContext } from "react";

export type WorkOSAuthStatus = {
  enabled: boolean;
  ready: boolean;
  error: string | null;
};

const WorkOSAuthFeatureContext = createContext<WorkOSAuthStatus>({
  enabled: false,
  ready: false,
  error: null,
});

export default function WorkOSAuthFeatureProvider({
  status,
  children,
}: {
  status: WorkOSAuthStatus;
  children: React.ReactNode;
}) {
  return (
    <WorkOSAuthFeatureContext.Provider value={status}>
      {children}
    </WorkOSAuthFeatureContext.Provider>
  );
}

export function useWorkOSAuthStatus() {
  return useContext(WorkOSAuthFeatureContext);
}
