import { Quote } from "lucide-react";
import type { SourceCitation } from "../../types/conversation.ts";

export function CitationCard({
  citation,
  onOpenPage,
}: {
  citation: SourceCitation;
  onOpenPage: (citation: SourceCitation) => void;
}) {
  return (
    <figure className="mt-3 rounded-xl border border-secondary/40 bg-white p-3">
      <figcaption className="flex flex-wrap items-center gap-2 text-xs font-medium text-primary">
        <Quote aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        {citation.demonstration ? "Demonstration citation" : "From the notes"}
      </figcaption>
      <blockquote className="mt-2 text-sm leading-6 text-ink/80">{citation.quote}</blockquote>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink/50">
          {citation.documentName} · Page {citation.page}
        </p>
        {citation.missing ? (
          <p className="text-xs font-medium text-ink/50">This document was deleted.</p>
        ) : (
          <button
            type="button"
            onClick={() => onOpenPage(citation)}
            className="inline-flex min-h-9 items-center rounded-full border border-ink/10 px-3 text-xs font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Show page {citation.page}
          </button>
        )}
      </div>
    </figure>
  );
}
