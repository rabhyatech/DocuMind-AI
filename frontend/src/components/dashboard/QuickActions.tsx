import { GitCompare, ListChecks, MessageSquare } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router";
import { paths } from "../../routes.ts";

const actions: { to: string; title: string; body: string; icon: LucideIcon }[] = [
  {
    to: paths.workspace,
    title: "AI chat",
    body: "Ask a selected PDF. Answers stay on this computer.",
    icon: MessageSquare,
  },
  {
    to: `${paths.workspace}?intent=summary`,
    title: "Summarization",
    body: "Summarize one uploaded PDF, with page citations.",
    icon: ListChecks,
  },
  {
    to: paths.compare,
    title: "Comparison",
    body: "Compare two uploaded PDFs and read the citations.",
    icon: GitCompare,
  },
];

export function QuickActions() {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <Link
            key={action.title}
            to={action.to}
            className="rounded-2xl border border-ink/10 bg-white p-5 shadow-[0_18px_40px_-32px_rgba(24,24,27,0.45)] transition-colors hover:border-ink/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Icon aria-hidden="true" className="size-4 text-primary" strokeWidth={1.75} />
            <h2 className="mt-4 text-base font-medium tracking-tight">{action.title}</h2>
            <p className="mt-1 text-sm leading-6 text-ink/60">{action.body}</p>
          </Link>
        );
      })}
    </div>
  );
}
