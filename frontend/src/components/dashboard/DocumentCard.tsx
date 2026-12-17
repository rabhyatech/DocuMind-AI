import { FileText } from "lucide-react";
import { formatBytes, formatDate } from "../../lib/format.ts";
import type { DocumentRecord } from "../../types/documents.ts";
import { DocumentActions } from "./DocumentActions.tsx";
import { StatusPill } from "./StatusPill.tsx";

function describe(document: DocumentRecord): string {
  if (document.status === "demonstration") return "Demonstration preview";
  if (document.status === "ready") {
    const pages = document.pageCount === 1 ? "1 page" : `${document.pageCount} pages`;
    return `${pages} · text extracted`;
  }
  return document.errorMessage ?? "Stored without extracted text";
}

export function DocumentCard({
  document,
  layout,
  onOpen,
  onDelete,
}: {
  document: DocumentRecord;
  layout: "grid" | "list";
  onOpen: () => void;
  onDelete: () => void;
}) {
  const meta = (
    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
      <div>
        <dt className="text-xs text-ink/45">Type</dt>
        <dd className="mt-0.5 font-medium uppercase">{document.type}</dd>
      </div>
      <div>
        <dt className="text-xs text-ink/45">Size</dt>
        <dd className="mt-0.5 font-medium">{formatBytes(document.sizeBytes)}</dd>
      </div>
      <div className="col-span-2 sm:col-span-1">
        <dt className="text-xs text-ink/45">Added</dt>
        <dd className="mt-0.5 font-medium">{formatDate(document.uploadedAt)}</dd>
      </div>
    </dl>
  );

  return (
    <article
      className={
        layout === "grid"
          ? "flex h-full flex-col rounded-2xl border border-ink/10 bg-white p-5 shadow-[0_18px_40px_-32px_rgba(24,24,27,0.5)]"
          : "rounded-2xl border border-ink/10 bg-white p-5 shadow-[0_18px_40px_-32px_rgba(24,24,27,0.5)]"
      }
    >
      <div className={layout === "list" ? "flex flex-col gap-5 lg:flex-row lg:items-center" : "flex h-full flex-col"}>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </span>
            <StatusPill
              origin={document.origin}
              status={document.status === "demonstration" ? undefined : document.status}
            />
          </div>
          <h3 className="mt-4 truncate text-base font-medium tracking-tight" title={document.name}>
            {document.name}
          </h3>
          <p className="mt-1 text-xs leading-5 text-ink/50">{describe(document)}</p>
          {meta}
        </div>
        <div className={layout === "grid" ? "mt-5" : "lg:shrink-0"}>
          <DocumentActions name={document.name} onOpen={onOpen} onDelete={onDelete} />
        </div>
      </div>
    </article>
  );
}
