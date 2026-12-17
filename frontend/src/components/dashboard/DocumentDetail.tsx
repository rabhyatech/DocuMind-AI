import { X } from "lucide-react";
import { formatBytes, formatDate } from "../../lib/format.ts";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { DocumentActions } from "./DocumentActions.tsx";
import { StatusPill } from "./StatusPill.tsx";

export function DocumentDetail() {
  const { openDocument, close, removeDocument } = useLibrary();
  if (!openDocument) return null;

  const document = openDocument;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" aria-label="Close document" className="absolute inset-0 bg-ink/20" onClick={close} />
      <aside className="relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-ink/10 bg-white p-5 shadow-[0_24px_60px_-36px_rgba(24,24,27,0.45)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] text-ink/45 uppercase">Document</p>
            <h2 className="mt-2 text-xl font-medium tracking-tight">{document.name}</h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="inline-flex size-10 items-center justify-center rounded-full border border-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <StatusPill
            origin={document.origin}
            status={document.status === "demonstration" ? undefined : document.status}
          />
          <span className="text-xs text-ink/50">
            {document.pageCount === 1 ? "1 page" : `${document.pageCount} pages`}
          </span>
        </div>
        <p className="mt-4 text-sm leading-6 text-ink/65">
          {document.errorMessage ??
            (document.status === "ready"
              ? "Text was extracted on this computer. No model has read this file."
              : "This PDF is stored on this computer. No model has read it.")}
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-ink/45">Type</dt>
            <dd className="mt-1 font-medium uppercase">{document.type}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink/45">Size</dt>
            <dd className="mt-1 font-medium">{formatBytes(document.sizeBytes)}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-ink/45">Added</dt>
            <dd className="mt-1 font-medium">{formatDate(document.uploadedAt)}</dd>
          </div>
        </dl>
        {document.objectUrl ? (
          <object
            data={document.objectUrl}
            type="application/pdf"
            aria-label={`Local preview of ${document.name}`}
            className="mt-6 h-80 w-full rounded-xl border border-ink/10"
          >
            <p className="p-4 text-sm text-ink/60">
              This browser did not preview the PDF. Open it from the library to use the workspace viewer.
            </p>
          </object>
        ) : null}
        <div className="mt-6">
          <DocumentActions
            name={document.name}
            showOpen={false}
            onDelete={() => removeDocument(document.id)}
          />
        </div>
      </aside>
    </div>
  );
}
