import { AiChat } from "./AiChat.tsx";
import { DocumentAnalysis } from "./DocumentAnalysis.tsx";
import { Logo } from "./Logo.tsx";
import { PageContainer } from "./PageContainer.tsx";
import { Reveal } from "./Reveal.tsx";

export function ProductPreview() {
  return (
    <section id="demo" className="pb-20 sm:pb-28" aria-labelledby="demo-title">
      <PageContainer>
        <Reveal>
          <div className="mb-4 flex items-end justify-between gap-4">
            <h2 id="demo-title" className="text-sm font-medium text-ink">
              Product preview
            </h2>
            <p className="text-[11px] font-medium tracking-[0.14em] text-ink/45 uppercase">
              Demonstration data
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-[0_30px_70px_-42px_rgba(24,24,27,0.45)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 px-4 py-3 sm:px-5">
              <Logo />
              <span className="shrink-0 rounded-full border border-secondary/40 bg-secondary/10 px-2.5 py-1 text-[11px] font-medium tracking-wide text-ink/70">
                Demonstration
              </span>
            </div>
            <div className="grid md:grid-cols-2">
              <DocumentAnalysis />
              <AiChat />
            </div>
          </div>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-ink/50">
            Sample document, summary, question, and citation. This is demonstration data, not a
            live analysis.
          </p>
        </Reveal>
      </PageContainer>
    </section>
  );
}
