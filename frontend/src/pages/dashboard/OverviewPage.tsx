import { DocumentLibrary } from "../../components/dashboard/DocumentLibrary.tsx";
import { NoteList } from "../../components/dashboard/NoteList.tsx";
import { QuickActions } from "../../components/dashboard/QuickActions.tsx";
import { StatusPill } from "../../components/dashboard/StatusPill.tsx";
import { UploadDropzone } from "../../components/dashboard/UploadDropzone.tsx";
import { useLibrary } from "../../state/LibraryProvider.tsx";

export function OverviewPage() {
  const { documents } = useLibrary();
  const demonstrationCount = documents.filter((document) => document.origin === "demonstration").length;
  const localCount = documents.filter((document) => document.origin === "local").length;

  return (
    <div className="mx-auto grid max-w-6xl gap-8">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Welcome</h1>
        <p className="mt-3 text-base leading-7 text-ink/65">
          This desk lists demonstration records and any PDF you select in this tab. Files are not uploaded, and no model is called from here.
        </p>
      </header>

      <QuickActions />
      <UploadDropzone />

      <section aria-label="Processing status" className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-ink/10 bg-white p-5">
          <StatusPill origin="demonstration" />
          <p className="mt-3 text-2xl font-medium tracking-tight">{demonstrationCount}</p>
          <p className="mt-1 text-sm leading-6 text-ink/60">
            Demonstration records in this tab. They are sample entries, not processed files.
          </p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white p-5">
          <StatusPill origin="local" />
          <p className="mt-3 text-2xl font-medium tracking-tight">{localCount}</p>
          <p className="mt-1 text-sm leading-6 text-ink/60">
            PDFs selected on this device. They stay in the tab until you refresh or delete them.
          </p>
        </div>
      </section>

      <DocumentLibrary />
      <NoteList />
    </div>
  );
}
