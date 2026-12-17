import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../services/api.ts";
import type { SourceCitation } from "../../types/conversation.ts";
import type { DocumentBrief as BriefPayload } from "../../types/rag.ts";
import { CitationCard } from "./CitationCard.tsx";
import { MarkdownView } from "./MarkdownView.tsx";

const NOTICE: Record<Exclude<BriefPayload["status"], "ready" | "incomplete">, string> = {
  empty: "This PDF has no extractable text. Nothing was generated.",
  ollama_down: "Local AI is unavailable. No summary was generated.",
  not_in_notes: "The notes do not contain enough text to summarize.",
};

export function DocumentBrief({
  documentId,
  kind,
  onOpenPage,
}: {
  documentId: string;
  kind: "summary" | "insights";
  onOpenPage: (citation: SourceCitation) => void;
}) {
  const [phase, setPhase] = useState<{ kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; brief: BriefPayload }>(
    { kind: "loading" },
  );
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    let active = true;
    setPhase({ kind: "loading" });
    setCopyState("idle");
    void load(false).then((next) => {
      if (active) setPhase(next);
    });
    return () => {
      active = false;
    };

    async function load(regenerate: boolean) {
      const result = kind === "summary" ? await api.rag.summarize(documentId, regenerate) : await api.rag.insights(documentId, regenerate);
      if (!result.ok) return { kind: "error" as const, message: result.message };
      const notice =
        result.data.status === "ready" || result.data.status === "incomplete" ? undefined : NOTICE[result.data.status];
      if (notice) return { kind: "error" as const, message: notice };
      return { kind: "ready" as const, brief: result.data };
    }
  }, [documentId, kind]);

  async function regenerate() {
    setPhase({ kind: "loading" });
    setCopyState("idle");
    const result = kind === "summary" ? await api.rag.summarize(documentId, true) : await api.rag.insights(documentId, true);
    if (!result.ok) {
      setPhase({ kind: "error", message: result.message });
      return;
    }
    const notice =
      result.data.status === "ready" || result.data.status === "incomplete" ? undefined : NOTICE[result.data.status];
    setPhase(notice ? { kind: "error", message: notice } : { kind: "ready", brief: result.data });
  }

  async function copy() {
    if (phase.kind !== "ready") return;
    const citations = phase.brief.citations
      .map((citation) => `- ${citation.documentName}, page ${citation.page}: ${citation.quote}`)
      .join("\n");
    const text = citations ? `${phase.brief.markdown}\n\nCitations\n${citations}` : phase.brief.markdown;
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  const loadingLabel = kind === "summary" ? "Summarizing the selected PDF" : "Finding key insights";

  return (
    <div className="rounded-2xl border border-secondary/30 bg-secondary/10 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-medium tracking-[0.14em] text-primary uppercase">Local AI</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void copy()}
            disabled={phase.kind !== "ready"}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-ink/10 bg-white px-3 text-xs font-medium disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {copyState === "copied" ? <Check aria-hidden="true" className="size-3.5" /> : <Copy aria-hidden="true" className="size-3.5" />}
            {copyState === "copied" ? "Copied" : copyState === "error" ? "Could not copy" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => void regenerate()}
            disabled={phase.kind === "loading"}
            className="inline-flex min-h-9 items-center rounded-full border border-ink/10 bg-white px-3 text-xs font-medium disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Regenerate
          </button>
        </div>
      </div>
      {phase.kind === "loading" ? (
        <p className="mt-3 text-sm text-ink/55" role="status">
          {loadingLabel}
        </p>
      ) : null}
      {phase.kind === "error" ? (
        <p className="mt-3 rounded-xl border border-ink/10 bg-white px-3 py-2 text-sm leading-6 text-ink/70" role="alert">
          {phase.message}
        </p>
      ) : null}
      {phase.kind === "ready" ? (
        <>
          <div className="mt-3">
            <MarkdownView markdown={phase.brief.markdown} />
          </div>
          {phase.brief.citations.map((citation) => (
            <CitationCard
              key={`${citation.documentId}-${citation.page}-${citation.quote}`}
              citation={citation}
              onOpenPage={onOpenPage}
            />
          ))}
        </>
      ) : null}
    </div>
  );
}
