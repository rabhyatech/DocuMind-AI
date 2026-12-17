import { Check, Copy } from "lucide-react";
import { useState } from "react";
import type { ConversationMessage, SourceCitation } from "../../types/conversation.ts";
import { CitationCard } from "./CitationCard.tsx";
import { MarkdownView } from "./MarkdownView.tsx";

export function ChatMessage({
  message,
  onOpenPage,
}: {
  message: ConversationMessage;
  onOpenPage: (citation: SourceCitation) => void;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const mine = message.role === "user";

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.markdown);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }

  return (
    <article className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[40rem] rounded-2xl px-4 py-3 ${
          mine
            ? "bg-ink text-white"
            : message.role === "notice"
              ? "border border-ink/10 bg-canvas text-ink"
              : "border border-secondary/30 bg-secondary/10 text-ink"
        }`}
      >
        {message.role === "demonstration" ? (
          <p className="mb-2 text-[11px] font-medium tracking-[0.14em] text-primary uppercase">Demonstration</p>
        ) : null}
        {message.role === "notice" ? (
          <p className="mb-2 text-[11px] font-medium tracking-[0.14em] text-ink/45 uppercase">Not connected</p>
        ) : null}
        {mine ? <p className="text-sm leading-6">{message.markdown}</p> : <MarkdownView markdown={message.markdown} />}
        {message.citations.map((citation) => (
          <CitationCard key={`${citation.documentId}-${citation.page}-${citation.quote}`} citation={citation} onOpenPage={onOpenPage} />
        ))}
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void copy()}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-2 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              mine ? "text-white/75 hover:text-white" : "text-ink/50 hover:text-ink"
            }`}
          >
            {copyState === "copied" ? (
              <Check aria-hidden="true" className="size-3.5" />
            ) : (
              <Copy aria-hidden="true" className="size-3.5" />
            )}
            {copyState === "copied" ? "Copied" : copyState === "error" ? "Could not copy" : "Copy"}
          </button>
        </div>
      </div>
    </article>
  );
}
