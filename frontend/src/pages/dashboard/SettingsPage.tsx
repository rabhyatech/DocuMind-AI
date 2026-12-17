import { api } from "../../services/api.ts";
import { useDashboardUi } from "../../state/DashboardUiProvider.tsx";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { ViewToggle } from "../../components/dashboard/ViewToggle.tsx";

export function SettingsPage() {
  const { collapsed, setCollapsed } = useDashboardUi();
  const { view, setView } = useLibrary();

  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <header>
        <h1 className="text-3xl font-medium tracking-tight">Settings</h1>
        <p className="mt-3 text-base leading-7 text-ink/65">
          These controls change this browser tab only. There is no account, and this page does not call the API.
        </p>
      </header>

      <section className="rounded-2xl border border-ink/10 bg-white p-5">
        <h2 className="text-base font-medium">Library layout</h2>
        <p className="mt-1 text-sm leading-6 text-ink/60">The same choice used on Overview and My Documents.</p>
        <div className="mt-4">
          <ViewToggle view={view} onChange={setView} />
        </div>
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white p-5">
        <h2 className="text-base font-medium">Sidebar</h2>
        <p className="mt-1 text-sm leading-6 text-ink/60">Collapse applies to the desktop sidebar.</p>
        <button
          type="button"
          aria-pressed={collapsed}
          onClick={() => setCollapsed(!collapsed)}
          className="mt-4 inline-flex min-h-11 items-center rounded-full border border-ink/10 px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {collapsed ? "Expand sidebar" : "Collapse sidebar"}
        </button>
      </section>

      <section className="rounded-2xl border border-ink/10 bg-white p-5">
        <h2 className="text-base font-medium">API client</h2>
        <p className="mt-1 text-sm leading-6 text-ink/60">
          A typed client is ready for a later backend at <span className="font-medium">/documents</span> and{" "}
          <span className="font-medium">/health</span>. This screen does not send those requests.
        </p>
        <p className="mt-3 text-sm text-ink/70">
          Status: {api.configured ? "A base URL is configured, and it is unused here." : "No base URL is configured."}
        </p>
      </section>
    </div>
  );
}
