import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DEMO_DOCUMENT_ID } from "../data/fieldNotesDemonstration.ts";
import type { Conversation, ConversationMessage } from "../types/conversation.ts";

const MIN_PANEL = 280;
const MAX_PANEL = 640;

type WorkspaceContextValue = {
  conversations: Conversation[];
  activeConversation: Conversation;
  selectedDocumentIds: string[];
  viewerDocumentId: string | null;
  page: number;
  zoom: number;
  panelOpen: boolean;
  panelWidth: number;
  setSelectedDocumentIds: (ids: string[]) => void;
  toggleDocument: (id: string) => void;
  setViewerDocumentId: (id: string | null) => void;
  setPage: (page: number) => void;
  setZoom: (zoom: number) => void;
  setPanelOpen: (open: boolean) => void;
  setPanelWidth: (width: number) => void;
  newConversation: () => void;
  openConversation: (id: string) => void;
  appendMessages: (messages: ConversationMessage[]) => void;
  adoptDocument: (id: string) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function createConversation(documentIds: string[]): Conversation {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: "New conversation",
    documentIds,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function clampWidth(width: number): number {
  return Math.min(MAX_PANEL, Math.max(MIN_PANEL, width));
}

function clampZoom(zoom: number): number {
  return Math.min(2, Math.max(0.75, Math.round(zoom * 100) / 100));
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>(() => [createConversation([DEMO_DOCUMENT_ID])]);
  const [activeConversationId, setActiveConversationId] = useState<string>(() => "");
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([DEMO_DOCUMENT_ID]);
  const [viewerDocumentId, setViewerDocumentId] = useState<string | null>(DEMO_DOCUMENT_ID);
  const [page, setPageState] = useState(1);
  const [zoom, setZoomState] = useState(1);
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelWidth, setPanelWidthState] = useState(440);

  const activeConversation = useMemo(() => {
    return (
      conversations.find((conversation) => conversation.id === activeConversationId) ??
      conversations[0] ??
      createConversation([])
    );
  }, [activeConversationId, conversations]);

  const setPage = useCallback((next: number) => {
    setPageState(Math.max(1, Math.floor(next)));
  }, []);

  const setZoom = useCallback((next: number) => {
    setZoomState(clampZoom(next));
  }, []);

  const setPanelWidth = useCallback((next: number) => {
    setPanelWidthState(clampWidth(next));
  }, []);

  const toggleDocument = useCallback((id: string) => {
    setSelectedDocumentIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }, []);

  const adoptDocument = useCallback((id: string) => {
    setViewerDocumentId(id);
    setPageState(1);
    setSelectedDocumentIds((current) => (current.includes(id) ? current : [...current, id]));
  }, []);

  const newConversation = useCallback(() => {
    const active = conversations.find((conversation) => conversation.id === activeConversation.id);
    if (active && active.messages.length === 0) return;
    const next = createConversation(selectedDocumentIds);
    setConversations((current) => [next, ...current]);
    setActiveConversationId(next.id);
  }, [activeConversation.id, conversations, selectedDocumentIds]);

  const openConversation = useCallback((id: string) => {
    setActiveConversationId(id);
    const match = conversations.find((conversation) => conversation.id === id);
    if (!match) return;
    setSelectedDocumentIds(match.documentIds);
    setViewerDocumentId(match.documentIds[0] ?? null);
    setPageState(1);
  }, [conversations]);

  const appendMessages = useCallback(
    (messages: ConversationMessage[]) => {
      if (!activeConversation || messages.length === 0) return;
      const now = new Date().toISOString();
      setConversations((current) =>
        current.map((conversation) => {
          if (conversation.id !== activeConversation.id) return conversation;
          const firstUser = messages.find((message) => message.role === "user");
          const title =
            conversation.title === "New conversation" && firstUser
              ? firstUser.markdown.slice(0, 72)
              : conversation.title;
          return {
            ...conversation,
            title,
            documentIds: selectedDocumentIds,
            messages: [...conversation.messages, ...messages],
            updatedAt: now,
          };
        }),
      );
    },
    [activeConversation, selectedDocumentIds],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      conversations,
      activeConversation:
        activeConversation ?? {
          id: "missing",
          title: "New conversation",
          documentIds: [],
          messages: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      selectedDocumentIds,
      viewerDocumentId,
      page,
      zoom,
      panelOpen,
      panelWidth,
      setSelectedDocumentIds,
      toggleDocument,
      setViewerDocumentId,
      setPage,
      setZoom,
      setPanelOpen,
      setPanelWidth,
      newConversation,
      openConversation,
      appendMessages,
      adoptDocument,
    }),
    [
      conversations,
      activeConversation,
      selectedDocumentIds,
      viewerDocumentId,
      page,
      zoom,
      panelOpen,
      panelWidth,
      toggleDocument,
      setPage,
      setZoom,
      setPanelWidth,
      newConversation,
      openConversation,
      appendMessages,
      adoptDocument,
    ],
  );

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>;
}

export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return value;
}
