import { DocumentLibrary } from "../../components/dashboard/DocumentLibrary.tsx";
import { NoteList } from "../../components/dashboard/NoteList.tsx";
import { QuickActions } from "../../components/dashboard/QuickActions.tsx";
import { StatusPill } from "../../components/dashboard/StatusPill.tsx";
import { UploadDropzone } from "../../components/dashboard/UploadDropzone.tsx";
import { useLibrary } from "../../state/LibraryProvider.tsx";

export function OverviewPage() {
  const { documents } = useLibrary();
  const readyCount = documents.filter((document) => document.status === "ready").length;
  const attentionCount = documents.length - readyCount;

  return (
    <div className="mx-auto grid max-w-6xl gap-8">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Welcome</h1>
        <p className="mt-3 text-base leading-7 text-ink/65">
          Upload a PDF to store it on this computer. Text is extracted here. Questions and summaries use Local AI.
        </p>
      </header>

      <QuickActions />
      <UploadDropzone />

      <section aria-label="Processing status" className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-ink/10 bg-white p-5">
          <StatusPill status="ready" />
          <p className="mt-3 text-2xl font-medium tracking-tight">{readyCount}</p>
          <p className="mt-1 text-sm leading-6 text-ink/60">
            Uploaded PDFs with extracted text. They stay after a refresh.
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white p-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white px-2.5 py-1 text-xs font-medium text-ink/70">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-ink/40" />
            Needs attention
          </span>
          <p className="mt-3 text-2xl font-medium tracking-tight">{attentionCount}</p>
          <p className="mt-1 text-sm leading-6 text-ink/60">
            Stored PDFs that are empty, scanned, encrypted, or failed. Each card keeps the message.
          </p>
        </div>
      </section>

      <DocumentLibrary />
      <NoteList limit={5} />
    </div>
  );
}
