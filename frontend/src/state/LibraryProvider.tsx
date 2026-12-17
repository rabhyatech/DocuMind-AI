import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import samplePdfUrl from "../assets/field-notes-sample.pdf";
import { demonstrationDocuments } from "../data/demonstrationDocuments.ts";
import { DEMO_DOCUMENT_ID, SAMPLE_PDF_BYTE_LENGTH } from "../data/fieldNotesDemonstration.ts";
import type { DocumentOrigin, DocumentRecord, NoteKind, UnsentNote } from "../types/documents.ts";

export type ViewMode = "grid" | "list";
export type OriginFilter = "all" | DocumentOrigin;

type LibraryContextValue = {
  documents: DocumentRecord[];
  notes: UnsentNote[];
  view: ViewMode;
  query: string;
  originFilter: OriginFilter;
  openId: string | null;
  openDocument: DocumentRecord | null;
  visibleDocuments: DocumentRecord[];
  setView: (view: ViewMode) => void;
  setQuery: (query: string) => void;
  setOriginFilter: (filter: OriginFilter) => void;
  addLocalFiles: (files: readonly File[]) => { added: number; rejected: number };
  removeDocument: (id: string) => void;
  open: (id: string) => void;
  close: () => void;
  saveNote: (note: { kind: NoteKind; text: string; documentId?: string | null }) => boolean;
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

function isPdf(file: File): boolean {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [documents, setDocuments] = useState<DocumentRecord[]>(() =>
    demonstrationDocuments.map((document) =>
      document.id === DEMO_DOCUMENT_ID
        ? { ...document, sizeBytes: SAMPLE_PDF_BYTE_LENGTH, objectUrl: samplePdfUrl }
        : { ...document },
    ),
  );
  const [notes, setNotes] = useState<UnsentNote[]>([]);
  const [view, setView] = useState<ViewMode>("grid");
  const [query, setQuery] = useState("");
  const [originFilter, setOriginFilter] = useState<OriginFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const addLocalFiles = useCallback((files: readonly File[]) => {
    let added = 0;
    let rejected = 0;
    const next: DocumentRecord[] = [];

    for (const file of files) {
      if (!isPdf(file)) {
        rejected += 1;
        continue;
      }
      added += 1;
      next.push({
        id: crypto.randomUUID(),
        name: file.name,
        type: "pdf",
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
        origin: "local",
        objectUrl: URL.createObjectURL(file),
      });
    }

    if (next.length > 0) {
      setDocuments((current) => [...next, ...current]);
    }

    return { added, rejected };
  }, []);

  const removeDocument = useCallback((id: string) => {
    setDocuments((current) => {
      const target = current.find((document) => document.id === id);
      if (target?.objectUrl?.startsWith("blob:")) URL.revokeObjectURL(target.objectUrl);
      return current.filter((document) => document.id !== id);
    });
    setOpenId((current) => (current === id ? null : current));
  }, []);

  const open = useCallback((id: string) => {
    setOpenId(id);
  }, []);

  const close = useCallback(() => {
    setOpenId(null);
  }, []);

  const saveNote = useCallback(
    (note: { kind: NoteKind; text: string; documentId?: string | null }) => {
      const text = note.text.trim();
      if (!text) return false;
      const chosenId = note.documentId === undefined ? openId : note.documentId;
      const document = documents.find((item) => item.id === chosenId) ?? null;
      const entry: UnsentNote = {
        id: crypto.randomUUID(),
        documentId: document?.id ?? null,
        documentName: document?.name ?? null,
        kind: note.kind,
        text,
        createdAt: new Date().toISOString(),
      };
      setNotes((current) => [entry, ...current]);
      return true;
    },
    [documents, openId],
  );

  const openDocument = useMemo(
    () => documents.find((document) => document.id === openId) ?? null,
    [documents, openId],
  );

  const visibleDocuments = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return documents.filter((document) => {
      if (originFilter !== "all" && document.origin !== originFilter) return false;
      if (!needle) return true;
      return document.name.toLowerCase().includes(needle);
    });
  }, [documents, originFilter, query]);

  const value = useMemo<LibraryContextValue>(
    () => ({
      documents,
      notes,
      view,
      query,
      originFilter,
      openId,
      openDocument,
      visibleDocuments,
      setView,
      setQuery,
      setOriginFilter,
      addLocalFiles,
      removeDocument,
      open,
      close,
      saveNote,
    }),
    [
      documents,
      notes,
      view,
      query,
      originFilter,
      openId,
      openDocument,
      visibleDocuments,
      addLocalFiles,
      removeDocument,
      open,
      close,
      saveNote,
    ],
  );

  return <LibraryContext value={value}>{children}</LibraryContext>;
}

export function useLibrary(): LibraryContextValue {
  const value = useContext(LibraryContext);
  if (!value) {
    throw new Error("useLibrary must be used within LibraryProvider");
  }
  return value;
}
