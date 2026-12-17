import { NoteList } from "../../components/dashboard/NoteList.tsx";

export function HistoryPage() {
  return (
    <div className="mx-auto grid max-w-3xl gap-10">
      <NoteList heading="Chat History" titleAs="h1" manage />
    </div>
  );
}
