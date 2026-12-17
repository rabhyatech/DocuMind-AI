import samplePdfUrl from "../assets/field-notes-sample.pdf";
import type { DocumentRecord } from "../types/documents.ts";

export const DEMO_DOCUMENT_ID = "demo-field-notes";
export const DEMO_DOCUMENT_NAME = "Field notes.pdf";
export const SAMPLE_PDF_BYTE_LENGTH = 851;

export const fieldNotesDocument: DocumentRecord = {
  id: DEMO_DOCUMENT_ID,
  name: DEMO_DOCUMENT_NAME,
  type: "pdf",
  sizeBytes: SAMPLE_PDF_BYTE_LENGTH,
  uploadedAt: "2026-03-12T09:30:00.000Z",
  origin: "demonstration",
  status: "demonstration",
  pageCount: 1,
  errorMessage: null,
  objectUrl: samplePdfUrl,
};

export const fieldNotesQuestions = [
  {
    id: "claim-page",
    question: "What should stay attached to each claim?",
    markdown:
      "Each claim should stay attached to **the page it came from**.\n\nThis reply is demonstration content for Field notes.pdf. A model did not write it.",
    page: 1,
    quote: "Keep each claim attached to the page it came from.",
  },
  {
    id: "compare-drafts",
    question: "What comparison does the note ask for?",
    markdown:
      "The note asks for a comparison of the **March draft** with the **April draft**, with the paragraph each difference comes from.\n\nThis reply is demonstration content for Field notes.pdf. A model did not write it.",
    page: 1,
    quote: "Next, compare the March draft with the April draft and cite the paragraph each difference comes from.",
  },
] as const;

export const fieldNotesSummary = `**Demonstration summary**

The note says each claim should stay attached to the page it came from. It also asks for a comparison of the March and April drafts.

This is saved demonstration content for Field notes.pdf. It was not generated.`;

export const fieldNotesInsights = [
  "Claims stay attached to the page they came from.",
  "The note names the March draft and the April draft.",
  "A comparison is expected to cite the paragraph each difference comes from.",
] as const;
