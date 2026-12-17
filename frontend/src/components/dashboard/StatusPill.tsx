import type { DocumentOrigin, ProcessingStatus } from "../../types/documents.ts";

const labels: Record<ProcessingStatus, string> = {
  ready: "Ready",
  empty: "No text",
  scanned: "Scanned",
  encrypted: "Encrypted",
  invalid: "Invalid",
  error: "Failed",
};

export function StatusPill({ origin, status }: { origin?: DocumentOrigin; status?: ProcessingStatus }) {
  if (status) {
    const quiet = status !== "ready";
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
          quiet ? "border border-ink/10 bg-white text-ink/70" : "bg-secondary/15 text-ink"
        }`}
      >
        <span aria-hidden="true" className={`size-1.5 rounded-full ${quiet ? "bg-ink/40" : "bg-primary"}`} />
        {labels[status]}
      </span>
    );
  }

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
      Uploaded
    </span>
  );
}
