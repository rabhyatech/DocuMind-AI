import { Quote } from "lucide-react";

export function SourceCitation() {
  return (
    <figure className="mt-4 rounded-xl border border-ink/10 bg-white p-4">
      <figcaption className="flex items-center gap-2 text-xs font-medium text-primary">
        <Quote aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        Source citation
      </figcaption>
      <blockquote className="mt-2 text-sm leading-6 text-ink/75">
        Next, compare the March draft with the April draft and cite the paragraph each
        difference comes from.
      </blockquote>
      <p className="mt-2 text-xs text-ink/45">Field notes, paragraph 2</p>
    </figure>
  );
}
