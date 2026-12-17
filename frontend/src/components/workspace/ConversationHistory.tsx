import { Link } from "react-router";
import { formatDate } from "../../lib/format.ts";
import { paths } from "../../routes.ts";
import { useWorkspace } from "../../state/WorkspaceProvider.tsx";

export function ConversationHistory({ linked = false }: { linked?: boolean }) {
  const { conversations, activeConversation, openConversation } = useWorkspace();

  if (conversations.every((conversation) => conversation.messages.length === 0)) {
    return (
      <p className="text-sm leading-6 text-ink/55">
        No workspace conversations yet. Suggested questions on Field notes.pdf can add a labeled demonstration reply.
      </p>
    );
  }

  return (
    <ul className="grid gap-2">
      {conversations
        .filter((conversation) => conversation.messages.length > 0)
        .map((conversation) => {
          const demonstration = conversation.messages.some((message) => message.role === "demonstration");
          const notice = conversation.messages.some((message) => message.role === "notice");
          const body = (
            <>
              <span className="block truncate text-sm font-medium">{conversation.title}</span>
              <span className="mt-1 block text-xs text-ink/45">
                {formatDate(conversation.updatedAt)}
                {demonstration ? " · Demonstration" : ""}
                {notice ? " · Not connected" : ""}
              </span>
            </>
          );
          const className = `block rounded-xl border px-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            conversation.id === activeConversation.id ? "border-primary bg-primary/5" : "border-ink/10 bg-white"
          }`;

          return (
            <li key={conversation.id}>
              {linked ? (
                <Link to={paths.workspace} className={className} onClick={() => openConversation(conversation.id)}>
                  {body}
                </Link>
              ) : (
                <button type="button" className={`${className} w-full`} onClick={() => openConversation(conversation.id)}>
                  {body}
                </button>
              )}
            </li>
          );
        })}
    </ul>
  );
}
