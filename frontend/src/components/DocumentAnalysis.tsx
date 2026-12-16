import { FileSearch } from "lucide-react";

export function DocumentAnalysis() {
  return (
    <article className="border-b border-ink/10 p-5 sm:p-7 md:border-r md:border-b-0">
      <header className="flex items-center gap-2 text-[11px] font-medium tracking-[0.14em] text-ink/45 uppercase">
        <FileSearch aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        Document analysis
      </header>
      <p className="mt-6 text-xs text-ink/45">Field notes.pdf · demonstration file</p>
      <h3 className="mt-1 text-lg font-medium tracking-tight">Field notes</h3>
      <p className="mt-4 text-sm leading-6 text-ink/70">
        Keep each claim attached to the page it came from. A summary should stay shorter than
        the note, and a comparison should name both drafts.
      </p>
      <p className="mt-4 border-l-2 border-primary bg-primary/5 px-4 py-3 text-sm leading-6 text-ink">
        Next, compare the March draft with the April draft and cite the paragraph each
        difference comes from.
      </p>
      <p className="mt-2 text-xs text-ink/45">Highlighted passage · paragraph 2</p>
      <div className="mt-6 border-t border-ink/10 pt-5">
        <p className="text-[11px] font-medium tracking-[0.14em] text-ink/45 uppercase">Summary</p>
        <p className="mt-2 text-sm leading-6 text-ink/75">
          The note asks for a comparison of the March and April drafts, with a citation for
          each difference.
        </p>
      </div>
    </article>
  );
}
