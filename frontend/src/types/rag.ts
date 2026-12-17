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

export type RagChatResponse = {
  markdown: string;
  citations: RagCitation[];
  insights: RagInsight[];
  status?: RagChatStatus;
  source?: string;
};
