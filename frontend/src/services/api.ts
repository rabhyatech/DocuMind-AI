import type { ApiDocument } from "../types/documents.ts";
import type { RagChatRequest, RagChatResponse } from "../types/rag.ts";

export type ApiFailureCode = "not_configured" | "network" | "http";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ApiFailureCode; message: string };

export type ApiClient = {
  readonly baseUrl: string;
  readonly configured: boolean;
  documents: {
    list(): Promise<ApiResult<ApiDocument[]>>;
    remove(id: string): Promise<ApiResult<{ id: string }>>;
  };
  health(): Promise<ApiResult<{ status: string }>>;
  rag: {
    chat(body: RagChatRequest): Promise<ApiResult<RagChatResponse>>;
    summarize(documentIds: string[]): Promise<ApiResult<RagChatResponse>>;
    insights(documentIds: string[]): Promise<ApiResult<RagChatResponse>>;
  };
};

function readApiBaseUrl(): string {
  const value = import.meta.env.VITE_API_URL;
  return typeof value === "string" ? value.trim().replace(/\/$/, "") : "";
}

async function request<T>(baseUrl: string, path: string, init?: RequestInit): Promise<ApiResult<T>> {
  if (!baseUrl) {
    return {
      ok: false,
      code: "not_configured",
      message: "No API base URL is configured. This client is ready for a later backend.",
    };
  }

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.headers ?? {}),
      },
    });

    if (!response.ok) {
      return {
        ok: false,
        code: "http",
        message: `The API replied with status ${response.status}.`,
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
      list: () => request<ApiDocument[]>(baseUrl, "/documents"),
      remove: (id) =>
        request<{ id: string }>(baseUrl, `/documents/${encodeURIComponent(id)}`, {
          method: "DELETE",
        }),
    },
    health: () => request<{ status: string }>(baseUrl, "/health"),
    rag: {
      chat: (body) =>
        request<RagChatResponse>(baseUrl, "/rag/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      summarize: (documentIds) =>
        request<RagChatResponse>(baseUrl, "/rag/summary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ documentIds } satisfies Pick<RagChatRequest, "documentIds">),
        }),
      insights: (documentIds) =>
        request<RagChatResponse>(baseUrl, "/rag/insights", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ documentIds } satisfies Pick<RagChatRequest, "documentIds">),
        }),
    },
  };
}

export const api: ApiClient = createApiClient();
