import { useState } from "react";
import { GitCompare } from "lucide-react";
import { EmptyState } from "../../components/dashboard/EmptyState.tsx";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import type { DocumentRecord } from "../../types/documents.ts";

function Picker({
  legend,
  documents,
  selectedId,
  onSelect,
}: {
  legend: string;
  documents: DocumentRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-3 grid max-h-80 gap-2 overflow-y-auto pr-1">
        {documents.map((document) => {
          const selected = document.id === selectedId;
          return (
            <button
              key={document.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(document.id)}
              className={`rounded-xl border px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                selected ? "border-primary bg-primary/5" : "border-ink/10 bg-white hover:border-ink/25"
              }`}
            >
              <span className="block truncate text-sm font-medium">{document.name}</span>
              <span className="mt-1 block text-xs text-ink/50">
                {document.status === "ready"
                  ? document.pageCount === 1
                    ? "1 page"
                    : `${document.pageCount} pages`
                  : (document.errorMessage ?? "Uploaded")}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ComparePage() {
  const { documents } = useLibrary();
  const [leftId, setLeftId] = useState<string | null>(null);
  const [rightId, setRightId] = useState<string | null>(null);
  const left = documents.find((document) => document.id === leftId) ?? null;
  const right = documents.find((document) => document.id === rightId) ?? null;

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <header>
        <h1 className="text-3xl font-medium tracking-tight">Compare Documents</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-ink/65">
          Choose two files from this tab. The selection is only a choice. No comparison is generated.
        </p>
      </header>

      {documents.length < 2 ? (
        <EmptyState
          icon={GitCompare}
          title="Two documents are needed"
          body="Upload two PDFs. Nothing is compared, and no model is called."
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Picker legend="First document" documents={documents} selectedId={left?.id ?? null} onSelect={setLeftId} />
            <Picker legend="Second document" documents={documents} selectedId={right?.id ?? null} onSelect={setRightId} />
          </div>
          <div className="rounded-2xl border border-ink/10 bg-white p-5">
            {!left || !right ? (
              <p className="text-sm leading-6 text-ink/65">Select one document on each side.</p>
            ) : left.id === right.id ? (
              <p className="text-sm leading-6 text-ink/65">Choose two different documents.</p>
            ) : (
              <p className="text-sm leading-6 text-ink/70">
                <span className="font-medium text-ink">{left.name}</span> and{" "}
                <span className="font-medium text-ink">{right.name}</span> are selected. Comparison has not run. This
                screen does not call a model or invent a difference.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
