import { useEffect, useState } from "react";
import { api } from "../../services/api.ts";

type AiState = "checking" | "ready" | "missing" | "down" | "offline";

const LABEL: Record<AiState, string> = {
  checking: "Checking Local AI",
  ready: "Local AI",
  missing: "Local AI model missing",
  down: "Local AI unavailable",
  offline: "API unavailable",
};

export function LocalAiStatus({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<AiState>("checking");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const result = await api.health();
      if (cancelled) return;
      if (!result.ok) {
        setState("offline");
        return;
      }
      const ollama = result.data.ollama;
      if (ollama === "ready") setState("ready");
      else if (ollama === "missing") setState("missing");
      else if (ollama === "down") setState("down");
      else setState("down");
    }

    void load();
    const timer = window.setInterval(() => void load(), 30000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const ready = state === "ready";
  const label = LABEL[state];

  return (
    <p className={`flex items-center gap-2 text-xs ${compact ? "justify-center px-1" : "px-2"}`} role="status">
      <span
        aria-hidden="true"
        className={`size-1.5 shrink-0 rounded-full ${ready ? "bg-primary" : "bg-ink/30"}`}
      />
      {compact ? <span className="sr-only">{label}</span> : <span className="text-ink/55">{label}</span>}
    </p>
  );
}
