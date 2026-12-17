import {
  CircleUser,
  Files,
  GitCompare,
  History,
  LayoutDashboard,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavLink } from "react-router";
import { LocalAiStatus } from "./LocalAiStatus.tsx";
import { Logo } from "../Logo.tsx";
import { paths } from "../../routes.ts";
import { useDashboardUi } from "../../state/DashboardUiProvider.tsx";

const items: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: paths.dashboard, label: "Overview", icon: LayoutDashboard, end: true },
  { to: paths.documents, label: "My Documents", icon: Files },
  { to: paths.workspace, label: "AI Workspace", icon: MessageSquare },
  { to: paths.compare, label: "Compare Documents", icon: GitCompare },
  { to: paths.history, label: "Chat History", icon: History },
  { to: paths.settings, label: "Settings", icon: Settings },
];

function NavItems({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  return (
    <nav className="grid gap-1" aria-label="Dashboard">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            aria-label={item.label}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isActive ? "bg-primary/10 text-primary" : "text-ink/70 hover:bg-ink/5 hover:text-ink"
              }`
            }
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
            {collapsed ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}
    </nav>
  );
}

function Profile({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl px-2 py-2 ${collapsed ? "justify-center" : ""}`}>
      <CircleUser aria-hidden="true" className="size-5 shrink-0 text-ink/50" strokeWidth={1.75} />
      {collapsed ? (
        <span className="sr-only">Stored on this computer. No account is used.</span>
      ) : (
        <span>
          <span className="block text-sm font-medium">This computer</span>
          <span className="block text-xs text-ink/50">No account is used</span>
        </span>
      )}
    </div>
  );
}

export function Sidebar({ variant }: { variant: "desktop" | "mobile" }) {
  const { collapsed, toggleCollapsed, setMobileOpen } = useDashboardUi();
  const compact = variant === "desktop" && collapsed;

  return (
    <div className="flex h-full flex-col px-3 py-4">
      <div className={compact ? "grid justify-items-center gap-2" : "flex items-center justify-between gap-2"}>
        <NavLink
          to={paths.dashboard}
          aria-label="DocuMind AI overview"
          className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          onClick={() => setMobileOpen(false)}
        >
          <Logo compact={compact} />
        </NavLink>
        {variant === "desktop" ? (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex size-9 items-center justify-center rounded-lg text-ink/55 hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden="true" className="size-4" />
            ) : (
              <PanelLeftClose aria-hidden="true" className="size-4" />
            )}
          </button>
        ) : null}
      </div>
      <div className="mt-6 flex-1">
        <NavItems collapsed={compact} onNavigate={variant === "mobile" ? () => setMobileOpen(false) : undefined} />
      </div>
      <div className="mt-4 border-t border-ink/10 pt-3">
        <LocalAiStatus compact={compact} />
        <Profile collapsed={compact} />
        {compact ? null : (
          <NavLink
            to={paths.home}
            className="mt-2 block rounded-lg px-2 py-2 text-sm text-ink/55 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            onClick={() => setMobileOpen(false)}
          >
            Introduction
          </NavLink>
        )}
      </div>
    </div>
  );
}
