import { PanelLeftOpen } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { useSearchParams } from "react-router";
import { ChatPanel } from "../../components/workspace/ChatPanel.tsx";
import { DocumentPanel } from "../../components/workspace/DocumentPanel.tsx";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import { useWorkspace } from "../../state/WorkspaceProvider.tsx";
import type { SourceCitation, WorkspaceTab } from "../../types/conversation.ts";

function readTab(value: string | null): WorkspaceTab {
  if (value === "summary" || value === "insights") return value;
  return "chat";
}

export function WorkspacePage() {
  const [params, setParams] = useSearchParams();
  const tab = readTab(params.get("intent"));
  const { openDocument } = useLibrary();
  const {
    adoptDocument,
    page,
    setPage,
    zoom,
    setZoom,
    panelOpen,
    setPanelOpen,
    panelWidth,
    setPanelWidth,
    newConversation,
  } = useWorkspace();
  const [pageCount, setPageCount] = useState(1);
  const synced = useRef(false);
  const reportPageCount = useCallback((count: number) => setPageCount(count), []);

  useEffect(() => {
    if (synced.current) return;
    synced.current = true;
    const requested = params.get("document");
    const requestedPage = Number(params.get("page"));
    if (requested) {
      adoptDocument(requested);
      if (Number.isFinite(requestedPage) && requestedPage > 0) setPage(requestedPage);
      setPanelOpen(true);
      return;
    }
    if (openDocument) adoptDocument(openDocument.id);
  }, [adoptDocument, openDocument, params, setPage, setPanelOpen]);

  function setTab(next: WorkspaceTab) {
    if (next === "chat") {
      setParams({});
      return;
    }
    setParams({ intent: next });
  }

  function openCitation(citation: SourceCitation) {
    if (citation.missing) return;
    adoptDocument(citation.documentId);
    setPage(citation.page);
    setPanelOpen(true);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "n") {
        event.preventDefault();
        newConversation();
        return;
      }
      if (typing) return;
      if (event.key === "[") setPage(Math.max(1, page - 1));
      if (event.key === "]") setPage(Math.min(pageCount, page + 1));
      if (event.key === "-" || event.key === "_") setZoom(zoom - 0.25);
      if (event.key === "=" || event.key === "+") setZoom(zoom + 0.25);
      if (event.key === "\\") setPanelOpen(!panelOpen);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newConversation, page, pageCount, panelOpen, setPage, setPanelOpen, setZoom, zoom]);

  function startResize(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = panelWidth;
    function move(next: globalThis.PointerEvent) {
      setPanelWidth(startWidth + next.clientX - startX);
    }
    function stop() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  return (
    <div className="-mx-4 -my-6 flex h-[calc(100dvh-4.25rem)] min-h-[36rem] flex-col overflow-hidden bg-white sm:-mx-6 sm:-my-8 lg:flex-row">
      {panelOpen ? (
        <>
          <div
            className="h-[42vh] w-full min-w-0 border-b border-ink/10 lg:h-full lg:w-[var(--panel-width)] lg:shrink-0 lg:border-r lg:border-b-0"
            style={{ "--panel-width": `${panelWidth}px` } as CSSProperties}
          >
            <DocumentPanel onPageCount={reportPageCount} />
          </div>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize document panel"
            onPointerDown={startResize}
            className="hidden w-1.5 shrink-0 cursor-col-resize bg-canvas hover:bg-secondary/40 lg:block"
          />
        </>
      ) : (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="inline-flex w-full items-center justify-center gap-2 border-b border-ink/10 py-3 text-sm font-medium text-ink/60 lg:w-12 lg:flex-col lg:border-r lg:border-b-0 lg:py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <PanelLeftOpen aria-hidden="true" className="size-4" />
          <span className="lg:[writing-mode:vertical-rl]">Document</span>
        </button>
      )}
      <ChatPanel tab={tab} onTab={setTab} onOpenPage={openCitation} />
    </div>
  );
}
