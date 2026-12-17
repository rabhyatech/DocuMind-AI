import { motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { DashboardTopBar } from "../../components/dashboard/DashboardTopBar.tsx";
import { DocumentDetail } from "../../components/dashboard/DocumentDetail.tsx";
import { Sidebar } from "../../components/dashboard/Sidebar.tsx";
import { useDashboardUi } from "../../state/DashboardUiProvider.tsx";
import { useLibrary } from "../../state/LibraryProvider.tsx";

export function DashboardLayout() {
  const { collapsed, mobileOpen, setMobileOpen } = useDashboardUi();
  const { close } = useLibrary();
  const reduce = useReducedMotion();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    close();
  }, [location.pathname, setMobileOpen, close]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setMobileOpen(false);
      close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setMobileOpen, close]);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="md:flex">
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 76 : 248 }}
          transition={{ duration: reduce ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] as const }}
          className="sticky top-0 hidden h-screen shrink-0 overflow-hidden border-r border-ink/10 bg-white md:block"
        >
          <Sidebar variant="desktop" />
        </motion.aside>

        {mobileOpen ? (
          <button
            type="button"
            className="fixed inset-0 z-30 bg-ink/25 md:hidden"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
        ) : null}
        <aside
          id="dashboard-sidebar"
          className={`fixed inset-y-0 left-0 z-40 w-[min(100%,280px)] border-r border-ink/10 bg-white md:hidden ${
            mobileOpen ? "block" : "hidden"
          }`}
        >
          <Sidebar variant="mobile" />
        </aside>

        <div className="min-w-0 flex-1">
          <DashboardTopBar />
          <main className="px-4 py-6 sm:px-6 sm:py-8">
            <Outlet />
          </main>
        </div>
      </div>
      <DocumentDetail />
    </div>
  );
}
