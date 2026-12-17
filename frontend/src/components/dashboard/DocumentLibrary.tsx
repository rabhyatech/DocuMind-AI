import { Inbox } from "lucide-react";
import { useNavigate } from "react-router";
import { paths } from "../../routes.ts";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { DocumentCard } from "./DocumentCard.tsx";
import { EmptyState } from "./EmptyState.tsx";
import { ViewToggle } from "./ViewToggle.tsx";

export function DocumentLibrary() {
  const navigate = useNavigate();
  const {
    documents,
    visibleDocuments,
    view,
    setView,
    query,
    originFilter,
    open,
    removeDocument,
    loading,
    libraryError,
  } = useLibrary();

  return (
    <section aria-labelledby="library-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="library-title" className="text-xl font-medium tracking-tight">
            Document library
          </h2>
          <p className="mt-1 text-sm text-ink/55">
            {visibleDocuments.length} of {documents.length} shown
            {query.trim() ? ` for “${query.trim()}”` : ""}
            {originFilter === "demonstration" ? " · demonstration only" : ""}
            {originFilter === "local" ? " · uploaded only" : ""}
          </p>
        </div>
        <ViewToggle view={view} onChange={setView} />
      </div>

      {libraryError ? (
        <p className="mt-4 rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm leading-6 text-ink/70" role="alert">
          {libraryError}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-5 text-sm text-ink/55" role="status">
          Loading documents…
        </p>
      ) : documents.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={Inbox}
            title="No documents yet"
            body="Upload a PDF above. It is stored on this computer and can be opened in the workspace viewer."
          />
        </div>
      ) : visibleDocuments.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={Inbox}
            title="No documents match"
            body="Try another name, or set the filter back to all documents."
          />
        </div>
      ) : (
        <div className={view === "grid" ? "mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "mt-5 grid gap-3"}>
          {visibleDocuments.map((document) => (
            <DocumentCard
              key={document.id}
              document={document}
              layout={view}
              onOpen={() => {
                open(document.id);
                navigate(paths.workspace);
              }}
              onDelete={() => removeDocument(document.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
