import { MessageSquare } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { DEMO_DOCUMENT_ID, DEMO_DOCUMENT_NAME } from "../../data/fieldNotesDemonstration.ts";
import { formatDate } from "../../lib/format.ts";
import { paths } from "../../routes.ts";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { useWorkspace } from "../../state/WorkspaceProvider.tsx";
import type { Conversation } from "../../types/conversation.ts";
import { EmptyState } from "./EmptyState.tsx";

function documentLine(conversation: Conversation, names: Map<string, string>): string {
  if (conversation.documentIds.length === 0) return "No document selected";
  return conversation.documentIds
    .map((id) => {
      if (conversation.missingDocumentIds.includes(id)) return "Document deleted";
      return names.get(id) ?? "Document";
    })
    .join(", ");
}

export function NoteList({
  heading = "Recent conversations",
  titleAs = "h2",
  manage = false,
  limit,
}: {
  heading?: string;
  titleAs?: "h1" | "h2";
  manage?: boolean;
  limit?: number;
}) {
  const navigate = useNavigate();
  const { documents } = useLibrary();
  const {
    conversations,
    historyReady,
    historyError,
    openConversation,
    newConversation,
    renameConversation,
    deleteConversation,
  } = useWorkspace();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const names = new Map(documents.map((document) => [document.id, document.name]));
  names.set(DEMO_DOCUMENT_ID, DEMO_DOCUMENT_NAME);
  const visible = [...conversations]
    .filter((conversation) =>
      manage ? conversation.stored || conversation.messages.length > 0 : conversation.messages.length > 0,
    )
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, limit);

  function startNew() {
    newConversation();
    void navigate(paths.workspace);
  }

  return (
    <section aria-labelledby="notes-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {titleAs === "h1" ? (
            <h1 id="notes-title" className="text-3xl font-medium tracking-tight">
              {heading}
            </h1>
          ) : (
            <h2 id="notes-title" className="text-xl font-medium tracking-tight">
              {heading}
            </h2>
          )}
          <p className="mt-1 text-sm leading-6 text-ink/55">
            {manage
              ? "Saved on this computer. Reopen a chat to restore its messages and citations."
              : "Recent chats saved on this computer."}
          </p>
        </div>
        {manage ? (
          <button
            type="button"
            onClick={startNew}
            className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            New conversation
          </button>
        ) : null}
      </div>
      {historyError ? (
        <p className="mt-4 rounded-xl border border-ink/10 bg-white px-3 py-2 text-sm leading-6 text-ink/70" role="alert">
          {historyError}
        </p>
      ) : null}
      {!historyReady ? (
        <p className="mt-4 text-sm text-ink/55" role="status">
          Loading conversations
        </p>
      ) : visible.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={MessageSquare}
            title="No conversations yet"
            body="Questions you ask in AI Workspace are saved on this computer."
            action={
              <Link
                to={paths.workspace}
                className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Open AI Workspace
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="mt-4 grid gap-3">
          {visible.map((conversation) => (
            <li key={conversation.id} className="rounded-2xl border border-ink/10 bg-white p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-ink/45">{formatDate(conversation.updatedAt)}</span>
                {conversation.missingDocumentIds.length > 0 ? (
                  <span className="text-xs text-ink/45">Document deleted</span>
                ) : null}
              </div>
              {editingId === conversation.id ? (
                <form
                  className="mt-3 flex flex-wrap items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    renameConversation(conversation.id, draft);
                    setEditingId(null);
                  }}
                >
                  <label className="sr-only" htmlFor={`rename-${conversation.id}`}>
                    Conversation title
                  </label>
                  <input
                    id={`rename-${conversation.id}`}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-ink/10 px-3 text-sm outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-10 items-center rounded-full bg-primary px-3 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="inline-flex min-h-10 items-center rounded-full border border-ink/10 px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <Link
                  to={paths.workspace}
                  onClick={() => openConversation(conversation.id)}
                  className="mt-3 block text-sm leading-6 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {conversation.title}
                </Link>
              )}
              <p className="mt-2 text-xs text-ink/45">{documentLine(conversation, names)}</p>
              {manage ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(conversation.id);
                      setDraft(conversation.title);
                      setPendingDelete(null);
                    }}
                    className="inline-flex min-h-9 items-center rounded-full border border-ink/10 px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (pendingDelete !== conversation.id) {
                        setPendingDelete(conversation.id);
                        return;
                      }
                      deleteConversation(conversation.id);
                      setPendingDelete(null);
                    }}
                    className="inline-flex min-h-9 items-center rounded-full border border-ink/10 px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {pendingDelete === conversation.id ? "Delete this chat" : "Delete"}
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
