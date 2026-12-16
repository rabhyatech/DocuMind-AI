import { ButtonLink } from "./ButtonLink.tsx";
import { PageContainer } from "./PageContainer.tsx";
import { Reveal } from "./Reveal.tsx";

export function FinalCta() {
  return (
    <section id="start" className="border-t border-ink/10 py-20 sm:py-28" aria-labelledby="cta-title">
      <PageContainer>
        <Reveal className="max-w-2xl">
          <h2 id="cta-title" className="text-3xl font-medium tracking-tight sm:text-5xl sm:leading-[1.1]">
            Turn documents into conversations.
          </h2>
          <p className="mt-5 max-w-lg text-base leading-7 text-ink/65">
            Upload a document, ask a question, and read the answer next to the passage it cites.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="#demo">View Demo</ButtonLink>
            <ButtonLink href="#how" variant="secondary">
              How it works
            </ButtonLink>
          </div>
        </Reveal>
      </PageContainer>
    </section>
  );
}
