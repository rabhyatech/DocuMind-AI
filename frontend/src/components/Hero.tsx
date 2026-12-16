import { ButtonLink } from "./ButtonLink.tsx";
import { PageContainer } from "./PageContainer.tsx";
import { Reveal } from "./Reveal.tsx";

export function Hero() {
  return (
    <section className="pt-16 pb-14 sm:pt-24 sm:pb-20" aria-labelledby="hero-title">
      <PageContainer>
        <Reveal className="max-w-3xl">
          <p className="text-sm font-medium text-primary">AI-powered document intelligence</p>
          <h1
            id="hero-title"
            className="mt-4 max-w-[15rem] text-[2.6rem] leading-[1.05] font-medium tracking-[-0.035em] text-ink sm:max-w-[26rem] sm:text-6xl lg:max-w-[34rem] lg:text-7xl"
          >
            Turn documents into conversations.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-ink/65 sm:text-lg sm:leading-8">
            Upload documents, ask questions, request summaries, and compare files. Answers
            include the source citations they came from.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="#features">Start Exploring</ButtonLink>
            <ButtonLink href="#demo" variant="secondary">
              View Demo
            </ButtonLink>
          </div>
        </Reveal>
      </PageContainer>
    </section>
  );
}
