import { BookOpen, Briefcase, GraduationCap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageContainer } from "./PageContainer.tsx";
import { Reveal } from "./Reveal.tsx";

const cases: { title: string; body: string; icon: LucideIcon }[] = [
  {
    title: "Students",
    body: "Ask questions about a reading and check the passage the answer cites.",
    icon: GraduationCap,
  },
  {
    title: "Researchers",
    body: "Summarize a paper, then compare it with another.",
    icon: BookOpen,
  },
  {
    title: "Professionals",
    body: "Work through a report or brief and keep each answer tied to its source.",
    icon: Briefcase,
  },
];

export function UseCases() {
  return (
    <section id="use-cases" className="border-t border-ink/10 py-20 sm:py-28" aria-labelledby="uses-title">
      <PageContainer>
        <Reveal className="max-w-2xl">
          <h2 id="uses-title" className="text-3xl font-medium tracking-tight sm:text-4xl">
            Who it is for
          </h2>
          <p className="mt-4 text-base leading-7 text-ink/65">
            The same loop — upload, ask, and read the citation — for three kinds of reading.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-3 md:grid-cols-3">
          {cases.map((item, index) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={index * 0.05}>
                <article className="h-full rounded-2xl border border-ink/10 bg-white p-6 sm:p-7">
                  <Icon aria-hidden="true" className="size-5 text-primary" strokeWidth={1.75} />
                  <h3 className="mt-5 text-lg font-medium tracking-tight">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink/65">{item.body}</p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </PageContainer>
    </section>
  );
}
