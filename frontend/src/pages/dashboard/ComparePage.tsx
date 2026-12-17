import { useState } from "react";
import { GitCompare } from "lucide-react";
import { useNavigate } from "react-router";
import { EmptyState } from "../../components/dashboard/EmptyState.tsx";
import { CitationCard } from "../../components/workspace/CitationCard.tsx";
import { api } from "../../services/api.ts";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { useWorkspace } from "../../state/WorkspaceProvider.tsx";
import type { SourceCitation } from "../../types/conversation.ts";
import type { DocumentRecord } from "../../types/documents.ts";
import type { CompareItem, CompareResult } from "../../types/rag.ts";
import { paths } from "../../routes.ts";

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

const SECTIONS = [
  ["similarities", "Similarities"],
  ["differences", "Differences"],
  ["unique", "Unique information"],
  ["changes", "Important changes"],
] as const;

export function ComparePage() {
  const { documents } = useLibrary();
  const { adoptDocument, setPage, setPanelOpen } = useWorkspace();
  const navigate = useNavigate();
  const [leftId, setLeftId] = useState<string | null>(null);
  const [rightId, setRightId] = useState<string | null>(null);
  const [phase, setPhase] = useState<
    | { kind: "idle" }
    | { kind: "loading"; message: string }
    | { kind: "error"; message: string }
    | { kind: "ready"; result: CompareResult }
  >({ kind: "idle" });
  const left = documents.find((document) => document.id === leftId) ?? null;
  const right = documents.find((document) => document.id === rightId) ?? null;
  const readyPair = left !== null && right !== null && left.id !== right.id && left.status === "ready" && right.status === "ready";

  function openCitation(citation: SourceCitation) {
    adoptDocument(citation.documentId);
    setPage(citation.page);
    setPanelOpen(true);
    navigate(`${paths.workspace}?document=${encodeURIComponent(citation.documentId)}&page=${citation.page}`);
  }

  async function run(regenerate: boolean) {
    if (!left || !right || left.id === right.id) return;
    setPhase({ kind: "loading", message: "Comparing the selected PDFs" });
    const timer = window.setInterval(() => {
      void api.rag.compareProgress(left.id, right.id).then((progress) => {
        if (progress.ok && progress.data.message) {
          setPhase((current) => (current.kind === "loading" ? { kind: "loading", message: progress.data.message } : current));
        }
      });
    }, 1000);
    const result = await api.rag.compare(left.id, right.id, regenerate);
    window.clearInterval(timer);
    if (!result.ok) {
      setPhase({ kind: "error", message: result.message });
      return;
    }
    if (result.data.status === "ollama_down") {
      setPhase({ kind: "error", message: "Local AI is unavailable. No comparison was generated." });
      return;
    }
    if (result.data.status === "generation_failed") {
      setPhase({
        kind: "error",
        message: "Local AI could not finish a comparison. No comparison was generated.",
      });
      return;
    }
    if (result.data.status === "empty") {
      setPhase({ kind: "error", message: "One of these PDFs has no extractable text." });
      return;
    }
    if (result.data.status === "not_in_notes") {
      setPhase({ kind: "error", message: "The documents do not contain enough text to compare." });
      return;
    }
    setPhase({ kind: "ready", result: result.data });
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6">
      <header>
        <h1 className="text-3xl font-medium tracking-tight">Compare Documents</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-ink/65">
          Choose two uploaded PDFs. Local AI reports similarities, differences, and changes, with a page citation from
          each document.
        </p>
      </header>

      {documents.length < 2 ? (
        <EmptyState
          icon={GitCompare}
          title="Two documents are needed"
          body="Upload two PDFs. A comparison runs after you select one on each side."
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Picker
              legend="First document"
              documents={documents}
              selectedId={left?.id ?? null}
              onSelect={(id) => {
                setLeftId(id);
                setPhase({ kind: "idle" });
              }}
            />
            <Picker
              legend="Second document"
              documents={documents}
              selectedId={right?.id ?? null}
              onSelect={(id) => {
                setRightId(id);
                setPhase({ kind: "idle" });
              }}
            />
          </div>
          <div className="rounded-2xl border border-ink/10 bg-white p-5">
            {!left || !right ? (
              <p className="text-sm leading-6 text-ink/65">Select one document on each side.</p>
            ) : left.id === right.id ? (
              <p className="text-sm leading-6 text-ink/65">Choose two different documents.</p>
            ) : (
              <div className="grid gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm leading-6 text-ink/70">
                    <span className="font-medium text-ink">{left.name}</span> and{" "}
                    <span className="font-medium text-ink">{right.name}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => void run(phase.kind === "ready")}
                    disabled={!readyPair || phase.kind === "loading"}
                    className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm font-medium text-white disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {phase.kind === "ready" ? "Regenerate" : "Compare"}
                  </button>
                </div>
                {phase.kind === "loading" ? (
                  <p className="text-sm text-ink/55" role="status">
                    {phase.message}
                  </p>
                ) : null}
                {phase.kind === "error" ? (
                  <p className="rounded-xl border border-ink/10 px-3 py-2 text-sm leading-6 text-ink/70" role="alert">
                    {phase.message}
                  </p>
                ) : null}
                {phase.kind === "ready" && phase.result.status === "incomplete" ? (
                  <p className="rounded-xl border border-ink/10 px-3 py-2 text-sm leading-6 text-ink/70" role="alert">
                    {phase.result.message || "The comparison is incomplete."}
                  </p>
                ) : null}
                {phase.kind === "ready" ? (
                  <p className="text-sm leading-6 text-ink/65">
                    {phase.result.cached || phase.result.source === "cached"
                      ? "Showing a saved comparison generated earlier with local AI."
                      : "Generated with local AI from both PDFs."}
                  </p>
                ) : null}
                {phase.kind === "ready" ? <CompareSections result={phase.result} onOpenPage={openCitation} /> : null}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function CompareSections({
  result,
  onOpenPage,
}: {
  result: CompareResult;
  onOpenPage: (citation: SourceCitation) => void;
}) {
  return (
    <div className="grid gap-5">
      {SECTIONS.map(([key, title]) => {
        const items = result[key];
        if (items.length === 0 && key !== "differences") return null;
        return (
          <section key={key} className="grid gap-2">
            <h2 className="text-sm font-medium">{title}</h2>
            {items.length === 0 ? (
              <p className="text-sm leading-6 text-ink/65">No grounded difference was found between these two documents.</p>
            ) : (
              items.map((item) => (
                <ComparePoint key={`${key}-${item.text}`} item={item} onOpenPage={onOpenPage} />
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}

function ComparePoint({
  item,
  onOpenPage,
}: {
  item: CompareItem;
  onOpenPage: (citation: SourceCitation) => void;
}) {
  return (
    <div>
      <p className="text-sm leading-6 text-ink/75">{item.text}</p>
      {item.citations.map((citation) => (
        <CitationCard
          key={`${citation.documentId}-${citation.page}-${citation.quote}`}
          citation={citation}
          onOpenPage={onOpenPage}
        />
      ))}
    </div>
  );
}
