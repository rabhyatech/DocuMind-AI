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
    <figure className="mt-2 rounded-lg border border-secondary/40 bg-white px-3 py-2">
      <figcaption className="flex items-center gap-1.5 text-[11px] font-medium text-primary">
        <Quote aria-hidden="true" className="size-3 shrink-0" strokeWidth={1.75} />
        {citation.demonstration ? "Demonstration citation" : "From the notes"}
      </figcaption>
      <blockquote className="mt-1 line-clamp-3 text-xs leading-5 text-ink/75">{citation.quote}</blockquote>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 truncate text-[11px] text-ink/50">
          {citation.documentName} · Page {citation.page}
        </p>
        {citation.missing ? (
          <p className="text-[11px] font-medium text-ink/50">This document was deleted.</p>
        ) : (
          <button
            type="button"
            onClick={() => onOpenPage(citation)}
            className="inline-flex min-h-8 items-center rounded-full border border-ink/10 px-2.5 text-[11px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Show page {citation.page}
          </button>
        )}
      </div>
    </figure>
  );
}
