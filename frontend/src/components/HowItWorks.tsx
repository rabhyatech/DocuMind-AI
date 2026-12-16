import { PageContainer } from "./PageContainer.tsx";
import { Reveal } from "./Reveal.tsx";

const steps = [
  {
    number: "01",
    title: "Upload",
    body: "Add the document you want to read more closely.",
  },
  {
    number: "02",
    title: "Ask",
    body: "Request a summary, a comparison, or an answer to a question.",
  },
  {
    number: "03",
    title: "Read the source",
    body: "Follow the citation back to the passage in the document.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="border-t border-ink/10 py-20 sm:py-28" aria-labelledby="how-title">
      <PageContainer>
        <Reveal className="max-w-2xl">
          <h2 id="how-title" className="text-3xl font-medium tracking-tight sm:text-4xl">
            How it works
          </h2>
          <p className="mt-4 text-base leading-7 text-ink/65">
            Three steps from a document to an answer you can check.
          </p>
        </Reveal>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          {steps.map((step, index) => (
            <li key={step.number}>
              <Reveal delay={index * 0.05} className="border-t border-ink/10 pt-6">
                <p className="text-sm font-medium text-primary">{step.number}</p>
                <h3 className="mt-3 text-xl font-medium tracking-tight">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink/65">{step.body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </PageContainer>
    </section>
  );
}
