import { ChevronLeft, ChevronRight, FileText, Minus, PanelLeftClose, Plus } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { fieldNotesDocument } from "../../data/fieldNotesDemonstration.ts";
import { formatBytes, formatDate } from "../../lib/format.ts";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { useWorkspace } from "../../state/WorkspaceProvider.tsx";
import { StatusPill } from "../dashboard/StatusPill.tsx";
import { EmptyState } from "../dashboard/EmptyState.tsx";
import { PdfViewport } from "./PdfViewport.tsx";

export function DocumentPanel({ onPageCount }: { onPageCount: (count: number) => void }) {
  const { documents } = useLibrary();
  const viewerDocuments = useMemo(
    () =>
      documents.some((item) => item.id === fieldNotesDocument.id) ? documents : [fieldNotesDocument, ...documents],
    [documents],
  );
  const {
    selectedDocumentIds,
    viewerDocumentId,
    page,
    zoom,
    setPage,
    setZoom,
    setPanelOpen,
    toggleDocument,
    adoptDocument,
  } = useWorkspace();
  const [pageCount, setPageCount] = useState(1);
  const reportPageCount = useCallback(
    (count: number) => {
      setPageCount(count);
      onPageCount(count);
    },
    [onPageCount],
  );
  const document = viewerDocuments.find((item) => item.id === viewerDocumentId) ?? null;
  const safePage = Math.min(page, pageCount);

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex items-start justify-between gap-3 border-b border-ink/10 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-[0.14em] text-ink/45 uppercase">Document</p>
          <h2 className="truncate text-base font-medium tracking-tight">{document?.name ?? "No document"}</h2>
        </div>
        <button
          type="button"
          onClick={() => setPanelOpen(false)}
          aria-label="Collapse document panel"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink/55 hover:bg-ink/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <PanelLeftClose aria-hidden="true" className="size-4" />
        </button>
      </div>

      <div className="grid gap-3 border-b border-ink/10 px-4 py-3">
        <label className="block">
          <span className="text-xs text-ink/50">Show in the viewer</span>
          <select
            value={viewerDocumentId ?? ""}
            onChange={(event) => adoptDocument(event.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-ink/10 bg-white px-3 text-sm outline-none focus:border-primary"
          >
            {viewerDocuments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.origin === "demonstration" ? " · demonstration" : ""}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend className="text-xs text-ink/50">Include in this conversation</legend>
          <div className="mt-2 grid max-h-28 gap-1 overflow-y-auto">
            {viewerDocuments.map((item) => (
              <label key={item.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={selectedDocumentIds.includes(item.id)}
                  onChange={() => toggleDocument(item.id)}
                  className="size-4 accent-primary"
                />
                <span className="truncate">{item.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {document ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-ink/10 px-4 py-3 text-xs text-ink/55">
          <StatusPill
            origin={document.origin}
            status={document.status === "demonstration" ? undefined : document.status}
          />
          <span className="uppercase">{document.type}</span>
          <span>{formatBytes(document.sizeBytes)}</span>
          <span>{formatDate(document.uploadedAt)}</span>
          <span>
            {document.status === "demonstration"
              ? "Demonstration"
              : document.status === "ready"
                ? "Text extracted"
                : (document.errorMessage ?? document.status)}
          </span>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 border-b border-ink/10 px-3 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous page"
            onClick={() => setPage(safePage - 1)}
            disabled={!document?.objectUrl || safePage <= 1}
            className="inline-flex size-9 items-center justify-center rounded-lg text-ink/70 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <label className="text-xs text-ink/60">
            <span className="sr-only">Page</span>
            <input
              type="number"
              min={1}
              max={pageCount}
              value={safePage}
              onChange={(event) => setPage(Number(event.target.value))}
              className="h-9 w-14 rounded-lg border border-ink/10 text-center text-sm outline-none focus:border-primary"
            />
            <span className="px-1">/ {document?.objectUrl ? pageCount : 0}</span>
          </label>
          <button
            type="button"
            aria-label="Next page"
            onClick={() => setPage(safePage + 1)}
            disabled={!document?.objectUrl || safePage >= pageCount}
            className="inline-flex size-9 items-center justify-center rounded-lg text-ink/70 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom(zoom - 0.25)}
            className="inline-flex size-9 items-center justify-center rounded-lg text-ink/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Minus aria-hidden="true" className="size-4" />
          </button>
          <span className="w-12 text-center text-xs text-ink/55">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom(zoom + 0.25)}
            className="inline-flex size-9 items-center justify-center rounded-lg text-ink/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>

      {!document ? (
        <div className="p-4">
          <EmptyState icon={FileText} title="No document selected" body="Choose a PDF from the menu above." />
        </div>
      ) : document.objectUrl ? (
        <PdfViewport
          url={document.objectUrl}
          page={safePage}
          zoom={zoom}
          onPageCount={reportPageCount}
        />
      ) : (
        <div className="p-4">
          <EmptyState
            icon={FileText}
            title="No PDF is attached"
            body={
              document.origin === "demonstration"
                ? "This demonstration record has no file. Field notes.pdf is the sample that can be previewed."
                : "This file has no local preview URL."
            }
          />
        </div>
      )}
    </div>
  );
}
