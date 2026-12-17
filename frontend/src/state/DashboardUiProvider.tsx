import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

type DashboardUiContextValue = {
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  toggleCollapsed: () => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
};

const DashboardUiContext = createContext<DashboardUiContextValue | null>(null);

export function DashboardUiProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((current) => !current);
  }, []);

  const value = useMemo(
    () => ({
      collapsed,
      setCollapsed,
      toggleCollapsed,
      mobileOpen,
      setMobileOpen,
    }),
    [collapsed, mobileOpen, toggleCollapsed],
  );

  return <DashboardUiContext value={value}>{children}</DashboardUiContext>;
}

export function useDashboardUi(): DashboardUiContextValue {
  const value = useContext(DashboardUiContext);
  if (!value) {
    throw new Error("useDashboardUi must be used within DashboardUiProvider");
  }
  return value;
}
