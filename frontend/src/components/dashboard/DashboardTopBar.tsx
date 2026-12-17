import { Menu, Search } from "lucide-react";
import type { OriginFilter } from "../../state/LibraryProvider.tsx";
import { useDashboardUi } from "../../state/DashboardUiProvider.tsx";
import { useLibrary } from "../../state/LibraryProvider.tsx";

const filters: { id: OriginFilter; label: string }[] = [
  { id: "all", label: "All documents" },
  { id: "demonstration", label: "Demonstration" },
  { id: "local", label: "On this device" },
];

export function DashboardTopBar() {
  const { setMobileOpen, mobileOpen } = useDashboardUi();
  const { query, setQuery, originFilter, setOriginFilter } = useLibrary();

  return (
    <div className="sticky top-0 z-20 border-b border-ink/10 bg-canvas/85 px-4 py-3 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-white md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-expanded={mobileOpen}
          aria-controls="dashboard-sidebar"
          onClick={() => setMobileOpen(true)}
        >
          <Menu aria-hidden="true" className="size-4" />
          <span className="sr-only">Open menu</span>
        </button>
        <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_11.5rem]">
          <label className="relative block">
            <span className="sr-only">Search documents</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink/40"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search documents"
              className="h-11 w-full rounded-full border border-ink/10 bg-white pr-4 pl-10 text-sm text-ink outline-none placeholder:text-ink/35 focus:border-primary"
            />
          </label>
          <label className="block">
            <span className="sr-only">Filter documents</span>
            <select
              value={originFilter}
              onChange={(event) => setOriginFilter(event.target.value as OriginFilter)}
              className="h-11 w-full rounded-full border border-ink/10 bg-white px-3 text-sm text-ink outline-none focus:border-primary"
            >
              {filters.map((filter) => (
                <option key={filter.id} value={filter.id}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
