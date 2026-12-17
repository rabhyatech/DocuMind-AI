import { MessageSquare, Plus, SquarePen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DEMO_DOCUMENT_ID, fieldNotesQuestions } from "../../data/fieldNotesDemonstration.ts";
import { api } from "../../services/api.ts";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { useWorkspace } from "../../state/WorkspaceProvider.tsx";
import type { ConversationMessage, SourceCitation, WorkspaceTab } from "../../types/conversation.ts";
import type { RagChatStatus } from "../../types/rag.ts";
import { planReply, scriptedInsights, scriptedSummary } from "../../workspace/planReply.ts";
import { EmptyState } from "../dashboard/EmptyState.tsx";
import { ChatMessage } from "./ChatMessage.tsx";
import { DocumentBrief } from "./DocumentBrief.tsx";
import { CitationCard } from "./CitationCard.tsx";
import { ConversationHistory } from "./ConversationHistory.tsx";
import { MarkdownView } from "./MarkdownView.tsx";

const DOCUMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FALLBACK_NOTICE: Partial<Record<RagChatStatus, string>> = {
  missing_key: "The Gemini API key is missing. Showing retrieved passages instead of an answer.",
  network: "The model could not be reached. Showing retrieved passages instead of an answer.",
  quota: "The Gemini quota was reached. Showing retrieved passages instead of an answer.",
  ollama_down: "Local AI is unavailable. Showing retrieved passages instead of an answer.",
};

function makeMessage(role: ConversationMessage["role"], markdown: string, citations: SourceCitation[] = []): ConversationMessage {
  return {
    id: crypto.randomUUID(),
    role,
    markdown,
    citations,
    createdAt: new Date().toISOString(),
  };
}

export function ChatPanel({
  tab,
  onTab,
  onOpenPage,
}: {
  tab: WorkspaceTab;
  onTab: (tab: WorkspaceTab) => void;
  onOpenPage: (citation: SourceCitation) => void;
}) {
  const { saveNote } = useLibrary();
  const { activeConversation, selectedDocumentIds, appendMessages, newConversation } = useWorkspace();
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string }>({
    kind: "idle",
  });
  const [loadingLabel, setLoadingLabel] = useState("Loading demonstration reply");
  const [provider, setProvider] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [activeConversation.messages, status, tab]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  function rememberQuestion(text: string) {
    saveNote({
      kind: "question",
      text,
      documentId: selectedDocumentIds.length === 1 ? selectedDocumentIds[0] : null,
    });
  }

  async function askNotes(text: string, documentIds: string[]) {
    rememberQuestion(text);
    appendMessages([makeMessage("user", text)]);
    setDraft("");
    setLoadingLabel("Asking Local AI");
    setStatus({ kind: "loading" });
    const result = await api.rag.chat({ documentIds, message: text, mode: "chat" });
    if (!result.ok) {
      const message =
        result.code === "network"
          ? "The API could not be reached. No answer was generated."
          : result.code === "not_configured"
            ? "No API base URL is configured. No answer was generated."
            : result.message;
      setStatus({ kind: "error", message });
      return;
    }
    const citations: SourceCitation[] = result.data.citations.map((citation) => ({
      documentId: citation.documentId,
      documentName: citation.documentName,
      page: citation.page,
      quote: citation.quote,
    }));
    appendMessages([makeMessage("assistant", result.data.markdown, citations)]);
    setProvider(result.data.source ?? "");
    const notice = result.data.status ? FALLBACK_NOTICE[result.data.status] : undefined;
    setStatus(notice ? { kind: "error", message: notice } : { kind: "idle" });
  }

  function send(text: string) {
    if (status.kind === "loading") return;
    const realDocumentIds = selectedDocumentIds.filter((id) => DOCUMENT_ID.test(id));
    if (realDocumentIds.length > 0) {
      const trimmed = text.trim();
      if (!trimmed) {
        setStatus({ kind: "error", message: "Write a question before sending." });
        return;
      }
      void askNotes(trimmed, realDocumentIds);
      return;
    }
    const plan = planReply(text, selectedDocumentIds);
    if (plan.type === "blocked") {
      setStatus({ kind: "error", message: plan.message });
      return;
    }
    const user = makeMessage("user", text.trim());
    rememberQuestion(text.trim());
    if (plan.type === "demonstration") {
      appendMessages([user]);
      setDraft("");
      setLoadingLabel("Loading demonstration reply");
      setStatus({ kind: "loading" });
      timerRef.current = window.setTimeout(() => {
        appendMessages([makeMessage("demonstration", plan.markdown, [plan.citation])]);
        setStatus({ kind: "idle" });
      }, 350);
      return;
    }
    appendMessages([user, makeMessage("notice", plan.notice)]);
    setDraft("");
    setStatus({ kind: "error", message: plan.notice });
  }

  const summary = scriptedSummary(selectedDocumentIds);
  const insights = scriptedInsights(selectedDocumentIds);
  const isDemo = selectedDocumentIds.length === 1 && selectedDocumentIds[0] === DEMO_DOCUMENT_ID;
  const showSuggestions = tab === "chat" && isDemo;
  const realDocumentIds = selectedDocumentIds.filter((id) => DOCUMENT_ID.test(id));
  const singleDocumentId = realDocumentIds.length === 1 ? realDocumentIds[0] : null;
  const hasRealDocuments = realDocumentIds.length > 0;

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-canvas" aria-label="Conversation">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 bg-white px-4 py-3">
        <div className="inline-flex rounded-full border border-ink/10 p-1" role="tablist" aria-label="Workspace sections">
          {(
            [
              ["chat", "Chat"],
              ["summary", "Summary"],
              ["insights", "Key Insights"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => onTab(id)}
              className={`min-h-9 rounded-full px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                tab === id ? "bg-primary text-white" : "text-ink/65"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setHistoryOpen((open) => !open)}
            className="inline-flex min-h-9 items-center rounded-full border border-ink/10 bg-white px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            History
          </button>
          <button
            type="button"
            onClick={newConversation}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary px-3 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" className="size-3.5" />
            New
          </button>
        </div>
      </div>

      {historyOpen ? (
        <div className="border-b border-ink/10 bg-white px-4 py-3">
          <ConversationHistory />
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {tab === "chat" ? (
          activeConversation.messages.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title={showSuggestions ? "Ask a suggested question" : hasRealDocuments ? "Ask about the selected notes" : "Not connected"}
              body={
                showSuggestions
                  ? "Field notes.pdf has two scripted demonstration replies. Other text is kept here and is not sent to a model."
                  : hasRealDocuments
                    ? "Local AI answers from the selected documents. If Local AI cannot be reached, the retrieved passages are shown instead."
                    : "No model is connected for this selection. A message stays in the conversation as a note, without an answer or citation."
              }
            />
          ) : (
            <div className="grid gap-3">
              {activeConversation.messages.map((message) => (
                <ChatMessage key={message.id} message={message} onOpenPage={onOpenPage} />
              ))}
            </div>
          )
        ) : null}

        {tab === "summary" ? (
          isDemo && summary.type === "ready" ? (
            <div className="rounded-2xl border border-secondary/30 bg-secondary/10 p-4">
              <p className="text-[11px] font-medium tracking-[0.14em] text-primary uppercase">Demonstration</p>
              <div className="mt-2">
                <MarkdownView markdown={summary.markdown} />
              </div>
              <CitationCard citation={summary.citation} onOpenPage={onOpenPage} />
            </div>
          ) : singleDocumentId ? (
            <DocumentBrief documentId={singleDocumentId} kind="summary" onOpenPage={onOpenPage} />
          ) : (
            <EmptyState
              icon={SquarePen}
              title="No summary"
              body={
                realDocumentIds.length > 1
                  ? "Select one PDF to summarize."
                  : summary.type === "not-connected"
                    ? summary.message
                    : "Select one PDF to summarize."
              }
            />
          )
        ) : null}

        {tab === "insights" ? (
          isDemo && insights.type === "ready" ? (
            <div className="rounded-2xl border border-secondary/30 bg-secondary/10 p-4">
              <p className="text-[11px] font-medium tracking-[0.14em] text-primary uppercase">Demonstration</p>
              <div className="mt-2">
                <MarkdownView markdown={insights.markdown} />
              </div>
              <CitationCard citation={insights.citation} onOpenPage={onOpenPage} />
            </div>
          ) : singleDocumentId ? (
            <DocumentBrief documentId={singleDocumentId} kind="insights" onOpenPage={onOpenPage} />
          ) : (
            <EmptyState
              icon={SquarePen}
              title="No insights"
              body={
                realDocumentIds.length > 1
                  ? "Select one PDF to summarize."
                  : insights.type === "not-connected"
                    ? insights.message
                    : "Select one PDF to summarize."
              }
            />
          )
        ) : null}

        {tab === "chat" && hasRealDocuments && provider !== "gemini" ? (
          <p className="mt-3 text-xs font-medium tracking-wide text-ink/45" role="status">
            Local AI
          </p>
        ) : null}
        {status.kind === "loading" ? (
          <p className="mt-3 text-sm text-ink/55" role="status">
            {loadingLabel}
          </p>
        ) : null}
        {status.kind === "error" ? (
          <p className="mt-3 rounded-xl border border-ink/10 bg-white px-3 py-2 text-sm leading-6 text-ink/70" role="alert">
            {status.message}
          </p>
        ) : null}
        <div ref={endRef} />
      </div>

      {tab === "chat" && showSuggestions ? (
        <div className="flex flex-wrap gap-2 px-4 pb-2">
          {fieldNotesQuestions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => send(item.question)}
              className="rounded-full border border-secondary/50 bg-white px-3 py-1.5 text-left text-xs text-ink hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {item.question}
            </button>
          ))}
        </div>
      ) : null}

      {tab === "chat" ? (
        <form
          className="border-t border-ink/10 bg-white px-4 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            send(draft);
          }}
        >
          <label htmlFor="workspace-composer" className="sr-only">
            Question
          </label>
          <textarea
            id="workspace-composer"
            value={draft}
            rows={3}
            onChange={(event) => {
              setDraft(event.target.value);
              if (status.kind === "error") setStatus({ kind: "idle" });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send(draft);
              }
            }}
            placeholder={
              showSuggestions
                ? "Or type a note. Only suggested questions have a demonstration reply."
                : hasRealDocuments
                  ? "Ask a question about the selected notes."
                  : "Write a note. It will not be sent to a model."
            }
            className="w-full resize-none rounded-xl border border-ink/10 px-3 py-3 text-sm leading-6 outline-none focus:border-primary"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink/40">Enter to send · Shift+Enter for a new line · [ ] pages · \ panel</p>
            <button
              type="submit"
              disabled={draft.trim().length === 0 || status.kind === "loading"}
              className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm font-medium text-white disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Send
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
