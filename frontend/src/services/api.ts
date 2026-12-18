import type { ConversationMessage, SavedConversation } from "../types/conversation.ts";
import type { ApiDocument } from "../types/documents.ts";
import type { CompareResult, DocumentBrief, JobProgress, RagChatRequest, RagChatResponse } from "../types/rag.ts";

export type UploadFileError = {
  filename: string;
  message: string;
};

export type UploadResponse = {
  documents: ApiDocument[];
  errors: UploadFileError[];
};

export type ApiFailureCode = "not_configured" | "network" | "http";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ApiFailureCode; message: string };

export type ApiClient = {
  readonly baseUrl: string;
  readonly configured: boolean;
  documents: {
    list(): Promise<ApiResult<ApiDocument[]>>;
    read(id: string): Promise<ApiResult<ApiDocument>>;
    upload(files: readonly File[]): Promise<ApiResult<UploadResponse>>;
    remove(id: string): Promise<ApiResult<{ id: string }>>;
    fileUrl(id: string): string;
  };
  health(): Promise<ApiResult<{ status: string; ollama?: string; model?: string }>>;
  conversations: {
    list(): Promise<ApiResult<SavedConversation[]>>;
    create(body: {
      id?: string;
      documentIds: string[];
      title?: string;
      messages?: ConversationMessage[];
    }): Promise<ApiResult<SavedConversation>>;
    update(id: string, body: { title?: string; documentIds?: string[] }): Promise<ApiResult<SavedConversation>>;
    append(
      id: string,
      body: { documentIds?: string[]; messages: ConversationMessage[] },
    ): Promise<ApiResult<SavedConversation>>;
    remove(id: string): Promise<ApiResult<{ id: string }>>;
  };
  rag: {
    chat(body: RagChatRequest): Promise<ApiResult<RagChatResponse>>;
    summarize(documentId: string, regenerate?: boolean): Promise<ApiResult<DocumentBrief>>;
    insights(documentId: string, regenerate?: boolean): Promise<ApiResult<DocumentBrief>>;
    compare(leftId: string, rightId: string, regenerate?: boolean): Promise<ApiResult<CompareResult>>;
    compareProgress(leftId: string, rightId: string): Promise<ApiResult<JobProgress>>;
    summaryProgress(documentId: string): Promise<ApiResult<JobProgress>>;
  };
};

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown };
    const detail = body.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (detail && typeof detail === "object" && "message" in detail) {
      const message = detail.message;
      if (typeof message === "string" && message.trim()) return message;
    }
  } catch {
    // The error body was not JSON.
  }
  return `The API replied with status ${response.status}.`;
}

function readApiBaseUrl(): string {
  // Try Live (and other non-5173 forwards) should call the API same-origin so the
  // Vite dev proxy can reach :8000 without depending on a second forwarded port.
  if (typeof window !== "undefined") {
    const port = window.location.port;
    if (port && port !== "5173") {
      return window.location.origin.replace(/\/$/, "");
    }
  }

  const value = import.meta.env.VITE_API_URL;
  return typeof value === "string" ? value.trim().replace(/\/$/, "") : "";
}

async function request<T>(baseUrl: string, path: string, init?: RequestInit): Promise<ApiResult<T>> {
  if (!baseUrl) {
    return {
      ok: false,
      code: "not_configured",
      message: "No API base URL is configured. Set VITE_API_URL to the local API.",
    };
  }

  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (!response.ok) {
      return {
        ok: false,
        code: "http",
        message: await readError(response),
      };
    }

    const data = (await response.json()) as T;
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      code: "network",
      message: "The API could not be reached.",
    };
  }
}

export function createApiClient(baseUrl: string = readApiBaseUrl()): ApiClient {
  return {
    baseUrl,
    configured: baseUrl.length > 0,
    documents: {
      list: () => request<ApiDocument[]>(baseUrl, "/api/documents"),
      read: (id) => request<ApiDocument>(baseUrl, `/api/documents/${encodeURIComponent(id)}`),
      upload: (files) => {
        const body = new FormData();
        for (const file of files) body.append("files", file, file.name);
        return request<UploadResponse>(baseUrl, "/api/documents/upload", { method: "POST", body });
      },
      remove: (id) =>
        request<{ id: string }>(baseUrl, `/api/documents/${encodeURIComponent(id)}`, {
          method: "DELETE",
        }),
      fileUrl: (id) => `${baseUrl}/api/documents/${encodeURIComponent(id)}/file`,
    },
    health: () => request<{ status: string; ollama?: string; model?: string }>(baseUrl, "/health"),
    conversations: {
      list: () => request<SavedConversation[]>(baseUrl, "/api/conversations"),
      create: (body) =>
        request<SavedConversation>(baseUrl, "/api/conversations", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      update: (id, body) =>
        request<SavedConversation>(baseUrl, `/api/conversations/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      append: (id, body) =>
        request<SavedConversation>(baseUrl, `/api/conversations/${encodeURIComponent(id)}/messages`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      remove: (id) =>
        request<{ id: string }>(baseUrl, `/api/conversations/${encodeURIComponent(id)}`, {
          method: "DELETE",
        }),
    },
    rag: {
      chat: (body) =>
        request<RagChatResponse>(baseUrl, "/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      summarize: (documentId, regenerate = false) =>
        request<DocumentBrief>(baseUrl, "/api/summary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ documentId, regenerate }),
        }),
      insights: (documentId, regenerate = false) =>
        request<DocumentBrief>(baseUrl, "/api/insights", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ documentId, regenerate }),
        }),
      compare: (leftId, rightId, regenerate = false) =>
        request<CompareResult>(baseUrl, "/api/compare", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leftId, rightId, regenerate }),
        }),
      compareProgress: (leftId, rightId) =>
        request<JobProgress>(
          baseUrl,
          `/api/compare/progress?leftId=${encodeURIComponent(leftId)}&rightId=${encodeURIComponent(rightId)}`,
        ),
      summaryProgress: (documentId) =>
        request<JobProgress>(baseUrl, `/api/summary/progress?documentId=${encodeURIComponent(documentId)}`),
    },
  };
}

export const api: ApiClient = createApiClient();
