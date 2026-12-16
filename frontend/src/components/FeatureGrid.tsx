import { GitCompare, ListChecks, MessageSquare, Quote, Upload } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageContainer } from "./PageContainer.tsx";
import { Reveal } from "./Reveal.tsx";

const features: {
  title: string;
  body: string;
  icon: LucideIcon;
  span: string;
  note?: string;
}[] = [
  {
    title: "Upload documents",
    body: "Add a document, then ask about what is written in it.",
    icon: Upload,
    span: "md:col-span-2",
  },
  {
    title: "Ask questions",
    body: "Write a question in plain language and read the reply next to the document.",
    icon: MessageSquare,
    span: "md:col-span-4",
    note: "Example: “What does paragraph 2 ask the reader to compare?”",
  },
  {
    title: "Summaries",
    body: "Ask for a shorter account of a document without dropping the passage it came from.",
    icon: ListChecks,
    span: "md:col-span-2",
  },
  {
    title: "Compare",
    body: "Put two documents side by side and ask how they differ.",
    icon: GitCompare,
    span: "md:col-span-2",
  },
  {
    title: "Source citations",
    body: "An answer can point back to the paragraph it used.",
    icon: Quote,
    span: "md:col-span-2",
  },
];

export function FeatureGrid() {
  return (
    <section id="features" className="border-t border-ink/10 py-20 sm:py-28" aria-labelledby="features-title">
      <PageContainer>
        <Reveal className="max-w-2xl">
          <h2 id="features-title" className="text-3xl font-medium tracking-tight sm:text-4xl">
            What you can do with a document
          </h2>
          <p className="mt-4 text-base leading-7 text-ink/65">
            Upload, ask, summarize, compare, and follow an answer back to its source.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-3 md:grid-cols-6">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Reveal key={feature.title} delay={index * 0.04} className={feature.span}>
                <article className="h-full rounded-2xl border border-ink/10 bg-white p-6 sm:p-7">
                  <Icon aria-hidden="true" className="size-5 text-primary" strokeWidth={1.75} />
                  <h3 className="mt-5 text-lg font-medium tracking-tight">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink/65">{feature.body}</p>
                  {feature.note ? (
                    <p className="mt-6 border-t border-ink/10 pt-4 text-sm leading-6 text-ink/55">
                      {feature.note}
                    </p>
                  ) : null}
                </article>
              </Reveal>
            );
          })}
        </div>
      </PageContainer>
    </section>
  );
}
