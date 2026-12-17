import { Inbox } from "lucide-react";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { DocumentCard } from "./DocumentCard.tsx";
import { EmptyState } from "./EmptyState.tsx";
import { ViewToggle } from "./ViewToggle.tsx";

export function DocumentLibrary() {
  const { documents, visibleDocuments, view, setView, query, originFilter, open, removeDocument } = useLibrary();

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
            {originFilter === "local" ? " · on this device only" : ""}
          </p>
        </div>
        <ViewToggle view={view} onChange={setView} />
      </div>

      {documents.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={Inbox}
            title="No documents yet"
            body="The demonstration records are gone from this tab, and no PDF has been selected. Add a PDF above. It will not be uploaded."
          />
        </div>
      ) : visibleDocuments.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={Inbox}
            title="No documents match"
            body="Try another name, or set the filter back to all documents. The library itself has not been changed."
          />
        </div>
      ) : (
        <div className={view === "grid" ? "mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "mt-5 grid gap-3"}>
          {visibleDocuments.map((document) => (
            <DocumentCard
              key={document.id}
              document={document}
              layout={view}
              onOpen={() => open(document.id)}
              onDelete={() => removeDocument(document.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
