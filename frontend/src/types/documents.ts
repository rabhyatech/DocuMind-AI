export type DocumentOrigin = "demonstration" | "local";

export type DocumentType = "pdf";

export type DocumentRecord = {
  id: string;
  name: string;
  type: DocumentType;
  sizeBytes: number;
  uploadedAt: string;
  origin: DocumentOrigin;
  objectUrl?: string;
};

export type ApiDocument = Omit<DocumentRecord, "objectUrl">;

export type NoteKind = "question" | "summary";

export type UnsentNote = {
  id: string;
  documentId: string | null;
  documentName: string | null;
  kind: NoteKind;
  text: string;
  createdAt: string;
};
