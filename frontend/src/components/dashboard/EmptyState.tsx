import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-ink/15 bg-white px-6 py-12 text-center">
      <Icon aria-hidden="true" className="mx-auto size-5 text-primary" strokeWidth={1.75} />
      <h3 className="mt-4 text-base font-medium tracking-tight">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink/60">{body}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
