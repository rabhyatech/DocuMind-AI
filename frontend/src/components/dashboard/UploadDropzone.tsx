import { Upload } from "lucide-react";
import { useState } from "react";
import { useLibrary } from "../../state/LibraryProvider.tsx";

function describeResult(added: number, errors: readonly string[]): string {
  const parts: string[] = [];
  if (added > 0) {
    parts.push(added === 1 ? "Uploaded 1 PDF." : `Uploaded ${added} PDFs.`);
  }
  parts.push(...errors);
  if (parts.length === 0) return "No file was selected.";
  return parts.join(" ");
}

export function UploadDropzone() {
  const { addLocalFiles } = useLibrary();
  const [dragDepth, setDragDepth] = useState(0);
  const [message, setMessage] = useState("");

  async function takeFiles(files: readonly File[]) {
    if (files.length === 0) {
      setMessage("No file was selected.");
      return;
    }
    setMessage("Uploading…");
    const result = await addLocalFiles(files);
    setMessage(describeResult(result.added, result.errors));
  }

  return (
    <div>
      <label
        onDragEnter={(event) => {
          event.preventDefault();
          setDragDepth((depth) => depth + 1);
        }}
        onDragOver={(event) => {
          event.preventDefault();
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setDragDepth((depth) => Math.max(0, depth - 1));
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragDepth(0);
          takeFiles(Array.from(event.dataTransfer.files));
        }}
        className={`flex cursor-pointer flex-col items-start rounded-2xl border border-dashed px-5 py-8 transition-colors sm:px-7 ${
          dragDepth > 0 ? "border-primary bg-primary/5" : "border-ink/15 bg-white hover:border-ink/30"
        }`}
      >
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Upload aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </span>
        <span className="mt-4 text-base font-medium tracking-tight">Add a PDF</span>
        <span className="mt-1 max-w-md text-sm leading-6 text-ink/60">
          Drag a PDF here or choose one from this device. It is stored on this computer, up to 20 MB.
        </span>
        <span className="mt-5 inline-flex min-h-10 items-center rounded-full border border-ink/10 px-4 text-sm font-medium">
          Choose PDF
        </span>
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="sr-only"
          onChange={(event) => {
            takeFiles(event.target.files ? Array.from(event.target.files) : []);
            event.target.value = "";
          }}
        />
      </label>
      {message ? (
        <p className="mt-3 text-sm text-ink/60" role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
