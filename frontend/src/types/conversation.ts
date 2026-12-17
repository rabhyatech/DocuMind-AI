export type WorkspaceTab = "chat" | "summary" | "insights";

export type MessageRole = "user" | "assistant" | "demonstration" | "notice";

export type SourceCitation = {
  documentId: string;
  documentName: string;
  page: number;
  quote: string;
  demonstration?: boolean;
  missing?: boolean;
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
  missingDocumentIds: string[];
  messages: ConversationMessage[];
  createdAt: string;
  updatedAt: string;
  stored: boolean;
};

export type SavedDocumentRef = {
  id: string;
  name: string | null;
  missing: boolean;
};

export type SavedConversation = {
  id: string;
  title: string;
  documents: SavedDocumentRef[];
  messages: ConversationMessage[];
  createdAt: string;
  updatedAt: string;
};
