export type WorkspaceTab = "chat" | "summary" | "insights";

export type MessageRole = "user" | "assistant" | "demonstration" | "notice";

export type SourceCitation = {
  documentId: string;
  documentName: string;
  page: number;
  quote: string;
  demonstration?: boolean;
};

export type ConversationMessage = {
  id: string;
  role: MessageRole;
  markdown: string;
  citations: SourceCitation[];
  createdAt: string;
};

export type Conversation = {
  id: string;
  title: string;
  documentIds: string[];
  messages: ConversationMessage[];
  createdAt: string;
  updatedAt: string;
};
