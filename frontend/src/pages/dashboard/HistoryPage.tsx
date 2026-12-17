import { NoteList } from "../../components/dashboard/NoteList.tsx";
import { ConversationHistory } from "../../components/workspace/ConversationHistory.tsx";

export function HistoryPage() {
  return (
    <div className="mx-auto grid max-w-3xl gap-10">
      <NoteList heading="Chat History" titleAs="h1" />
      <section aria-labelledby="workspace-history-title">
        <h2 id="workspace-history-title" className="text-xl font-medium tracking-tight">
          Workspace conversations
        </h2>
        <p className="mt-1 mb-4 text-sm leading-6 text-ink/55">
          Local threads from AI Workspace. Demonstration replies are labeled. Other files stay not connected.
        </p>
        <ConversationHistory linked />
      </section>
    </div>
  );
}
