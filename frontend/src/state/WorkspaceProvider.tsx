import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { DEMO_DOCUMENT_ID } from "../data/fieldNotesDemonstration.ts";
import { api } from "../services/api.ts";
import type { Conversation, ConversationMessage, SavedConversation } from "../types/conversation.ts";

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
  historyReady: boolean;
  historyError: string | null;
  setSelectedDocumentIds: (ids: string[]) => void;
  toggleDocument: (id: string) => void;
  setViewerDocumentId: (id: string | null) => void;
  setPage: (page: number) => void;
  setZoom: (zoom: number) => void;
  setPanelOpen: (open: boolean) => void;
  setPanelWidth: (width: number) => void;
  newConversation: () => void;
  openConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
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
    missingDocumentIds: [],
    messages: [],
    createdAt: now,
    updatedAt: now,
    stored: false,
  };
}

function fromSaved(row: SavedConversation): Conversation {
  return {
    id: row.id,
    title: row.title,
    documentIds: row.documents.map((document) => document.id),
    missingDocumentIds: row.documents.filter((document) => document.missing).map((document) => document.id),
    messages: row.messages.map((message) => ({
      id: message.id,
      role: message.role,
      markdown: message.markdown,
      createdAt: message.createdAt,
      citations: message.citations.map((citation) => ({
        documentId: citation.documentId,
        documentName: citation.documentName,
        page: citation.page,
        quote: citation.quote,
        demonstration: citation.demonstration,
        missing: citation.missing,
      })),
    })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    stored: true,
  };
}

function usableIds(conversation: Conversation): string[] {
  return conversation.documentIds.filter((id) => !conversation.missingDocumentIds.includes(id));
}

function mergeConversation(remote: Conversation, local: Conversation): Conversation {
  const ids = new Set(remote.messages.map((message) => message.id));
  const extra = local.messages.filter((message) => !ids.has(message.id));
  if (extra.length === 0) return remote;
  return {
    ...remote,
    documentIds: local.documentIds,
    missingDocumentIds: local.missingDocumentIds,
    messages: [...remote.messages, ...extra],
  };
}

function sortConversations(items: Conversation[]): Conversation[] {
  return [...items].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || left.id.localeCompare(right.id));
}

function questionTitle(markdown: string): string {
  return markdown.replace(/\s+/g, " ").trim().slice(0, 72);
}

function clampWidth(width: number): number {
  return Math.min(MAX_PANEL, Math.max(MIN_PANEL, width));
}

function clampZoom(zoom: number): number {
  return Math.min(2, Math.max(0.75, Math.round(zoom * 100) / 100));
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [seed] = useState(() => createConversation([DEMO_DOCUMENT_ID]));
  const [conversations, setConversations] = useState<Conversation[]>([seed]);
  const [activeConversationId, setActiveConversationId] = useState(seed.id);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([DEMO_DOCUMENT_ID]);
  const [viewerDocumentId, setViewerDocumentId] = useState<string | null>(DEMO_DOCUMENT_ID);
  const [page, setPageState] = useState(1);
  const [zoom, setZoomState] = useState(1);
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelWidth, setPanelWidthState] = useState(440);
  const [historyReady, setHistoryReady] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const conversationsRef = useRef(conversations);
  const activeIdRef = useRef(activeConversationId);
  const selectedRef = useRef(selectedDocumentIds);
  const persisted = useRef(new Set<string>());
  conversationsRef.current = conversations;
  activeIdRef.current = activeConversationId;
  selectedRef.current = selectedDocumentIds;

  const replaceConversations = useCallback((next: Conversation[]) => {
    conversationsRef.current = next;
    setConversations(next);
  }, []);

  const applyRemote = useCallback(
    (row: SavedConversation) => {
      const remote = fromSaved(row);
      const next = sortConversations(
        conversationsRef.current.map((item) => (item.id === remote.id ? mergeConversation(remote, item) : item)),
      );
      replaceConversations(next);
      setHistoryError(null);
    },
    [replaceConversations],
  );

  const openSaved = useCallback((conversation: Conversation) => {
    activeIdRef.current = conversation.id;
    setActiveConversationId(conversation.id);
    const usable = usableIds(conversation);
    selectedRef.current = usable;
    setSelectedDocumentIds(usable);
    setViewerDocumentId(usable[0] ?? null);
    setPageState(1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await api.conversations.list();
      if (cancelled) return;
      if (!result.ok) {
        setHistoryError(result.message);
        setHistoryReady(true);
        return;
      }
      const loaded = result.data.map(fromSaved);
      for (const item of loaded) persisted.current.add(item.id);
      const byId = new Map(loaded.map((item) => [item.id, item]));
      for (const item of conversationsRef.current) {
        if (item.messages.length === 0 && !persisted.current.has(item.id)) continue;
        const remote = byId.get(item.id);
        if (!remote) {
          if (item.messages.length > 0) byId.set(item.id, item);
        } else if (item.messages.length > remote.messages.length) {
          byId.set(item.id, mergeConversation(remote, item));
        }
      }
      const next = sortConversations([...byId.values()]);
      const resolved = next.length > 0 ? next : conversationsRef.current;
      replaceConversations(resolved);
      const active = resolved.find((item) => item.id === activeIdRef.current);
      const placeholder = active && active.messages.length === 0 && !persisted.current.has(active.id);
      if (placeholder && loaded.length > 0) {
        const opened = loaded[0];
        const keepDocument = new URLSearchParams(window.location.search).has("document");
        activeIdRef.current = opened.id;
        setActiveConversationId(opened.id);
        const usable = usableIds(opened);
        selectedRef.current = usable;
        setSelectedDocumentIds(usable);
        if (!keepDocument) {
          setViewerDocumentId(usable[0] ?? null);
          setPageState(1);
        }
      }
      setHistoryError(null);
      setHistoryReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [openSaved, replaceConversations]);

  const activeConversation = useMemo(() => {
    return (
      conversations.find((conversation) => conversation.id === activeConversationId) ??
      conversations[0] ??
      seed
    );
  }, [activeConversationId, conversations, seed]);

  const setPage = useCallback((next: number) => {
    setPageState(Math.max(1, Math.floor(next)));
  }, []);

  const setZoom = useCallback((next: number) => {
    setZoomState(clampZoom(next));
  }, []);

  const setPanelWidth = useCallback((next: number) => {
    setPanelWidthState(clampWidth(next));
  }, []);

  const toggleDocument = useCallback(
    (id: string) => {
      const current = selectedRef.current;
      const nextIds = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      selectedRef.current = nextIds;
      setSelectedDocumentIds(nextIds);
      const active = activeIdRef.current;
      replaceConversations(
        conversationsRef.current.map((conversation) =>
          conversation.id === active ? { ...conversation, documentIds: nextIds } : conversation,
        ),
      );
      if (!persisted.current.has(active)) return;
      void (async () => {
        const result = await api.conversations.update(active, { documentIds: nextIds });
        if (!result.ok) setHistoryError(result.message);
        else applyRemote(result.data);
      })();
    },
    [applyRemote, replaceConversations],
  );

  const adoptDocument = useCallback((id: string) => {
    setViewerDocumentId(id);
    setPageState(1);
    setSelectedDocumentIds((current) => {
      const next = current.includes(id) ? current : [...current, id];
      selectedRef.current = next;
      return next;
    });
  }, []);

  const newConversation = useCallback(() => {
    const active = conversationsRef.current.find((conversation) => conversation.id === activeIdRef.current);
    if (active && active.messages.length === 0) return;
    const next = createConversation(selectedRef.current);
    replaceConversations([next, ...conversationsRef.current]);
    openSaved(next);
    void (async () => {
      const result = await api.conversations.create({ id: next.id, documentIds: next.documentIds });
      if (!result.ok) {
        setHistoryError(result.message);
        return;
      }
      persisted.current.add(next.id);
      applyRemote(result.data);
    })();
  }, [applyRemote, openSaved, replaceConversations]);

  const openConversation = useCallback(
    (id: string) => {
      const match = conversationsRef.current.find((conversation) => conversation.id === id);
      if (!match) return;
      openSaved(match);
    },
    [openSaved],
  );

  const renameConversation = useCallback(
    (id: string, title: string) => {
      const trimmed = questionTitle(title);
      if (!trimmed) return;
      const now = new Date().toISOString();
      replaceConversations(
        sortConversations(
          conversationsRef.current.map((conversation) =>
            conversation.id === id ? { ...conversation, title: trimmed, updatedAt: now } : conversation,
          ),
        ),
      );
      if (!persisted.current.has(id)) return;
      void (async () => {
        const result = await api.conversations.update(id, { title: trimmed });
        if (!result.ok) setHistoryError(result.message);
        else applyRemote(result.data);
      })();
    },
    [applyRemote, replaceConversations],
  );

  const deleteConversation = useCallback(
    (id: string) => {
      void (async () => {
        if (persisted.current.has(id)) {
          const result = await api.conversations.remove(id);
          if (!result.ok) {
            setHistoryError(result.message);
            return;
          }
          persisted.current.delete(id);
        }
        const remaining = conversationsRef.current.filter((conversation) => conversation.id !== id);
        const next = remaining.length > 0 ? remaining : [createConversation(selectedRef.current)];
        replaceConversations(next);
        if (activeIdRef.current === id) openSaved(next[0]);
        setHistoryError(null);
      })();
    },
    [openSaved, replaceConversations],
  );

  const appendMessages = useCallback(
    (messages: ConversationMessage[]) => {
      if (messages.length === 0) return;
      const active = conversationsRef.current.find((conversation) => conversation.id === activeIdRef.current);
      if (!active) return;
      const now = new Date().toISOString();
      const firstUser = messages.find((message) => message.role === "user");
      const title =
        active.title === "New conversation" && firstUser ? questionTitle(firstUser.markdown) || active.title : active.title;
      const snapshot: Conversation = {
        ...active,
        title,
        documentIds: selectedRef.current,
        messages: [...active.messages, ...messages],
        updatedAt: now,
      };
      replaceConversations(
        sortConversations(conversationsRef.current.map((conversation) => (conversation.id === active.id ? snapshot : conversation))),
      );
      void (async () => {
        if (!persisted.current.has(snapshot.id)) {
          const result = await api.conversations.create({
            id: snapshot.id,
            documentIds: snapshot.documentIds,
            title: snapshot.title,
            messages: snapshot.messages,
          });
          if (!result.ok) {
            setHistoryError(result.message);
            return;
          }
          persisted.current.add(snapshot.id);
          applyRemote(result.data);
          return;
        }
        const result = await api.conversations.append(snapshot.id, {
          documentIds: snapshot.documentIds,
          messages,
        });
        if (!result.ok) setHistoryError(result.message);
        else applyRemote(result.data);
      })();
    },
    [applyRemote, replaceConversations],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      conversations,
      activeConversation,
      selectedDocumentIds,
      viewerDocumentId,
      page,
      zoom,
      panelOpen,
      panelWidth,
      historyReady,
      historyError,
      setSelectedDocumentIds,
      toggleDocument,
      setViewerDocumentId,
      setPage,
      setZoom,
      setPanelOpen,
      setPanelWidth,
      newConversation,
      openConversation,
      renameConversation,
      deleteConversation,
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
      historyReady,
      historyError,
      toggleDocument,
      setPage,
      setZoom,
      setPanelWidth,
      newConversation,
      openConversation,
      renameConversation,
      deleteConversation,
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
