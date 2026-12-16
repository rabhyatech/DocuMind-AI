import { FileText } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-white">
        <FileText aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </span>
      {compact ? null : (
        <span className="text-[15px] font-medium tracking-tight">DocuMind AI</span>
      )}
    </span>
  );
}
