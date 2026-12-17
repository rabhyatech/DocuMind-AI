import { MessageSquare } from "lucide-react";
import { Link } from "react-router";
import { formatDate } from "../../lib/format.ts";
import { paths } from "../../routes.ts";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { EmptyState } from "./EmptyState.tsx";

export function NoteList({
  heading = "Recent conversations",
  titleAs = "h2",
}: {
  heading?: string;
  titleAs?: "h1" | "h2";
}) {
  const { notes } = useLibrary();

  return (
    <section aria-labelledby="notes-title">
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
        No model replies are stored. Notes you keep here were typed in this browser and were not sent.
      </p>
      {notes.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={MessageSquare}
            title="No conversations yet"
            body="Chat history needs a backend that does not exist yet. You can keep a note in AI Workspace. It will show up here as unsent."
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
          {notes.map((note) => (
            <li key={note.id} className="rounded-2xl border border-ink/10 bg-white p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-ink/10 px-2.5 py-1 text-xs font-medium text-ink/70">
                  Not sent
                </span>
                <span className="text-xs text-ink/45">{note.kind === "summary" ? "Summary note" : "Question"}</span>
                <span className="text-xs text-ink/45">{formatDate(note.createdAt)}</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-ink">{note.text}</p>
              <p className="mt-2 text-xs text-ink/45">
                {note.documentName ? `${note.documentName} · not a reply` : "No document attached · not a reply"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
