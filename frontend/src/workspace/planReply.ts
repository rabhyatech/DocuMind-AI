import {
  DEMO_DOCUMENT_ID,
  DEMO_DOCUMENT_NAME,
  fieldNotesInsights,
  fieldNotesQuestions,
  fieldNotesSummary,
} from "../data/fieldNotesDemonstration.ts";
import type { SourceCitation } from "../types/conversation.ts";

export type ReplyPlan =
  | { type: "blocked"; message: string }
  | { type: "not-connected"; notice: string }
  | { type: "unscripted"; notice: string }
  | { type: "demonstration"; markdown: string; citation: SourceCitation };

export type ScriptedPanel =
  | { type: "ready"; markdown: string; citation: SourceCitation; insights?: readonly string[] }
  | { type: "not-connected"; message: string };

function isDemoOnly(documentIds: readonly string[]): boolean {
  return documentIds.length === 1 && documentIds[0] === DEMO_DOCUMENT_ID;
}

function fieldNotesCitation(page: number, quote: string): SourceCitation {
  return {
    documentId: DEMO_DOCUMENT_ID,
    documentName: DEMO_DOCUMENT_NAME,
    page,
    quote,
    demonstration: true,
  };
}

export function planReply(text: string, documentIds: readonly string[]): ReplyPlan {
  const trimmed = text.trim();
  if (!trimmed) return { type: "blocked", message: "Write a question before sending." };
  if (documentIds.length === 0) {
    return { type: "blocked", message: "Select a document before sending." };
  }
  if (!isDemoOnly(documentIds)) {
    return {
      type: "not-connected",
      notice:
        "Not connected. No model was called, and no answer or citation was created for this selection.",
    };
  }

  const match = fieldNotesQuestions.find((item) => item.question.toLowerCase() === trimmed.toLowerCase());
  if (!match) {
    return {
      type: "unscripted",
      notice:
        "No demonstration reply is scripted for that question. Use a suggested question on Field notes.pdf. No model was called.",
    };
  }

  return {
    type: "demonstration",
    markdown: match.markdown,
    citation: fieldNotesCitation(match.page, match.quote),
  };
}

export function scriptedSummary(documentIds: readonly string[]): ScriptedPanel {
  if (!isDemoOnly(documentIds)) {
    return {
      type: "not-connected",
      message:
        "Not connected. A demonstration summary exists only for Field notes.pdf on its own. No summary was generated.",
    };
  }
  return {
    type: "ready",
    markdown: fieldNotesSummary,
    citation: fieldNotesCitation(1, "Keep each claim attached to the page it came from."),
  };
}

export function scriptedInsights(documentIds: readonly string[]): ScriptedPanel {
  if (!isDemoOnly(documentIds)) {
    return {
      type: "not-connected",
      message:
        "Not connected. Demonstration insights exist only for Field notes.pdf on its own. None were generated.",
    };
  }
  return {
    type: "ready",
    markdown: fieldNotesInsights.map((insight) => `- ${insight}`).join("\n"),
    insights: fieldNotesInsights,
    citation: fieldNotesCitation(
      1,
      "Next, compare the March draft with the April draft and cite the paragraph each difference comes from.",
    ),
  };
}
