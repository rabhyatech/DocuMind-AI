export type RagMode = "chat" | "summary" | "insights";

export type RagCitation = {
  documentId: string;
  documentName: string;
  page: number;
  quote: string;
};

export type RagInsight = {
  text: string;
};

export type RagChatRequest = {
  documentIds: string[];
  message: string;
  mode: RagMode;
};

export type RagChatStatus = "answered" | "not_in_notes" | "missing_key" | "network" | "quota" | "ollama_down";

export type CompareCitation = {
  documentId: string;
  documentName: string;
  page: number;
  quote: string;
};

export type CompareItem = {
  text: string;
  citations: CompareCitation[];
};

export type CompareResult = {
  status: "ready" | "incomplete" | "empty" | "ollama_down" | "not_in_notes";
  cached: boolean;
  message: string;
  similarities: CompareItem[];
  differences: CompareItem[];
  unique: CompareItem[];
  changes: CompareItem[];
};

export type DocumentBrief = {
  markdown: string;
  citations: RagCitation[];
  status: "ready" | "incomplete" | "empty" | "ollama_down" | "not_in_notes";
  cached: boolean;
};

export type RagChatResponse = {
  markdown: string;
  citations: RagCitation[];
  insights: RagInsight[];
  status?: RagChatStatus;
  source?: string;
};
