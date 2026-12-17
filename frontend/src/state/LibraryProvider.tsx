import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "../services/api.ts";
import type { ApiDocument, DocumentOrigin, DocumentRecord, NoteKind, UnsentNote } from "../types/documents.ts";

export type ViewMode = "grid" | "list";
export type OriginFilter = "all" | DocumentOrigin;

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

type UploadOutcome = {
  added: number;
  rejected: number;
  errors: string[];
};

type LibraryContextValue = {
  documents: DocumentRecord[];
  notes: UnsentNote[];
  view: ViewMode;
  query: string;
  originFilter: OriginFilter;
  openId: string | null;
  openDocument: DocumentRecord | null;
  visibleDocuments: DocumentRecord[];
  loading: boolean;
  libraryError: string | null;
  setView: (view: ViewMode) => void;
  setQuery: (query: string) => void;
  setOriginFilter: (filter: OriginFilter) => void;
  addLocalFiles: (files: readonly File[]) => Promise<UploadOutcome>;
  removeDocument: (id: string) => Promise<void>;
  open: (id: string) => void;
  close: () => void;
  saveNote: (note: { kind: NoteKind; text: string; documentId?: string | null }) => boolean;
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

function isPdf(file: File): boolean {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function toRecord(document: ApiDocument): DocumentRecord {
  return {
    ...document,
    origin: "local",
    objectUrl: api.documents.fileUrl(document.id),
  };
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [notes, setNotes] = useState<UnsentNote[]>([]);
  const [view, setView] = useState<ViewMode>("grid");
  const [query, setQuery] = useState("");
  const [originFilter, setOriginFilter] = useState<OriginFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [libraryError, setLibraryError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await api.documents.list();
      if (cancelled) return;
      if (!result.ok) {
        setLibraryError(result.message);
        setLoading(false);
        return;
      }
      setDocuments(result.data.map(toRecord));
      setLibraryError(null);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const addLocalFiles = useCallback(async (files: readonly File[]): Promise<UploadOutcome> => {
    const errors: string[] = [];
    const accepted: File[] = [];
    for (const file of files) {
      if (!isPdf(file)) {
        errors.push(`${file.name} is not a PDF.`);
        continue;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        errors.push(`${file.name} is larger than the 20 MB limit.`);
        continue;
      }
      accepted.push(file);
    }

    if (accepted.length === 0) {
      return { added: 0, rejected: errors.length, errors };
    }

    const result = await api.documents.upload(accepted);
    if (!result.ok) {
      const message = result.message;
      return { added: 0, rejected: errors.length + accepted.length, errors: [...errors, message] };
    }

    const stored = result.data.documents.map(toRecord);
    const apiErrors = result.data.errors.map((error) => `${error.filename}: ${error.message}`);
    if (stored.length > 0) {
      setDocuments((current) => [...stored, ...current]);
      setLibraryError(null);
    }
    return {
      added: stored.length,
      rejected: errors.length + apiErrors.length,
      errors: [...errors, ...apiErrors],
    };
  }, []);

  const removeDocument = useCallback(async (id: string) => {
    const result = await api.documents.remove(id);
    if (!result.ok) {
      setLibraryError(result.message);
      return;
    }
    setDocuments((current) => current.filter((document) => document.id !== id));
    setOpenId((current) => (current === id ? null : current));
    setLibraryError(null);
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
      loading,
      libraryError,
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
      loading,
      libraryError,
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
