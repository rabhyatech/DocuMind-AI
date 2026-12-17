import { NoteList } from "../../components/dashboard/NoteList.tsx";

export function HistoryPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <NoteList heading="Chat History" titleAs="h1" />
    </div>
  );
}
