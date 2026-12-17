import { LayoutGrid, List } from "lucide-react";
import type { ViewMode } from "../../state/LibraryProvider.tsx";

export function ViewToggle({
  view,
  onChange,
}: {
  view: ViewMode;
  onChange: (view: ViewMode) => void;
}) {
  const options: { id: ViewMode; label: string; icon: typeof LayoutGrid }[] = [
    { id: "grid", label: "Grid", icon: LayoutGrid },
    { id: "list", label: "List", icon: List },
  ];

  return (
    <div className="inline-flex rounded-full border border-ink/10 bg-white p-1" role="group" aria-label="Library layout">
      {options.map((option) => {
        const Icon = option.icon;
        const selected = view === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.id)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              selected ? "bg-primary text-white" : "text-ink/65 hover:text-ink"
            }`}
          >
            <Icon aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
