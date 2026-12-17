import { DocumentLibrary } from "../../components/dashboard/DocumentLibrary.tsx";
import { UploadDropzone } from "../../components/dashboard/UploadDropzone.tsx";

export function DocumentsPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-8">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-medium tracking-tight">My Documents</h1>
        <p className="mt-3 text-base leading-7 text-ink/65">
          Upload a PDF, then open it in the workspace. Delete removes the stored file from this computer.
        </p>
      </header>
      <UploadDropzone />
      <DocumentLibrary />
    </div>
  );
}
