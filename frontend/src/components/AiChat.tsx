import { MessageSquare } from "lucide-react";
import { SourceCitation } from "./SourceCitation.tsx";

export function AiChat() {
  return (
    <div className="bg-canvas p-5 sm:p-7">
      <header className="flex items-center gap-2 text-[11px] font-medium tracking-[0.14em] text-ink/45 uppercase">
        <MessageSquare aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        AI chat
      </header>
      <div className="mt-6 space-y-5">
        <p className="ml-auto max-w-[28rem] rounded-2xl rounded-br-md border border-ink/10 bg-white px-4 py-3 text-sm leading-6 text-ink">
          What should happen after this note is read?
        </p>
        <div className="max-w-[32rem]">
          <p className="text-sm leading-6 text-ink/80">
            Compare the March draft with the April draft, and cite the paragraph each difference
            comes from.
          </p>
          <SourceCitation />
        </div>
      </div>
    </div>
  );
}
