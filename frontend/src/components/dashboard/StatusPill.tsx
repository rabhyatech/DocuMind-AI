import type { DocumentOrigin } from "../../types/documents.ts";

export function StatusPill({ origin }: { origin: DocumentOrigin }) {
  if (origin === "demonstration") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-2.5 py-1 text-xs font-medium text-ink">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
        Demonstration
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-2.5 py-1 text-xs font-medium text-ink/70">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-ink/40" />
      On this device
    </span>
  );
}
