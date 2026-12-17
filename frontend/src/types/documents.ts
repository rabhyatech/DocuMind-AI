export type DocumentOrigin = "demonstration" | "local";

export type DocumentType = "pdf";

export type ProcessingStatus = "ready" | "empty" | "scanned" | "encrypted" | "invalid" | "error";

export type DocumentRecord = {
  id: string;
  name: string;
  type: DocumentType;
  sizeBytes: number;
  uploadedAt: string;
  origin: DocumentOrigin;
  status: ProcessingStatus | "demonstration";
  pageCount: number;
  errorMessage: string | null;
  objectUrl?: string;
};

export type ApiDocument = {
  id: string;
  name: string;
  type: DocumentType;
  sizeBytes: number;
  uploadedAt: string;
  status: ProcessingStatus;
  pageCount: number;
  errorMessage: string | null;
};

export type NoteKind = "question" | "summary";

export type UnsentNote = {
  id: string;
  documentId: string | null;
  documentName: string | null;
  kind: NoteKind;
  text: string;
  createdAt: string;
};
