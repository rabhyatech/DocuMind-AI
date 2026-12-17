import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { paths } from "../../routes.ts";
import { useLibrary } from "../../state/LibraryProvider.tsx";
import type { NoteKind } from "../../types/documents.ts";

export function WorkspacePage() {
  const [params, setParams] = useSearchParams();
  const mode: NoteKind = params.get("intent") === "summary" ? "summary" : "question";
  const { openDocument, saveNote } = useLibrary();
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");

  function setMode(next: NoteKind) {
    setNotice("");
    if (next === "summary") {
      setParams({ intent: "summary" });
      return;
    }
    setParams({});
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header>
        <h1 className="text-3xl font-medium tracking-tight">AI Workspace</h1>
        <p className="mt-3 text-base leading-7 text-ink/65">
          Write a question or a summary request. Saving keeps the note in this browser. No model is called and no answer is produced.
        </p>
      </header>

      <div className="rounded-2xl border border-ink/10 bg-white p-5">
        <p className="text-xs font-medium tracking-[0.14em] text-ink/45 uppercase">Open document</p>
        {openDocument ? (
          <p className="mt-2 text-sm font-medium">
            {openDocument.name}
            <span className="ml-2 font-normal text-ink/50">
              {openDocument.origin === "demonstration" ? "Demonstration data" : "On this device"}
            </span>
          </p>
        ) : (
          <p className="mt-2 text-sm leading-6 text-ink/60">
            None selected.{" "}
            <Link to={paths.documents} className="font-medium text-primary">
              Open one from My Documents
            </Link>{" "}
            if you want the note attached to a file.
          </p>
        )}
      </div>

      <div className="inline-flex w-fit rounded-full border border-ink/10 bg-white p-1" role="group" aria-label="Note type">
        <button
          type="button"
          aria-pressed={mode === "question"}
          onClick={() => setMode("question")}
          className={`min-h-9 rounded-full px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            mode === "question" ? "bg-primary text-white" : "text-ink/65"
          }`}
        >
          Question
        </button>
        <button
          type="button"
          aria-pressed={mode === "summary"}
          onClick={() => setMode("summary")}
          className={`min-h-9 rounded-full px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            mode === "summary" ? "bg-primary text-white" : "text-ink/65"
          }`}
        >
          Summary request
        </button>
      </div>

      <form
        className="rounded-2xl border border-ink/10 bg-white p-5"
        onSubmit={(event) => {
          event.preventDefault();
          const saved = saveNote({ kind: mode, text });
          if (!saved) {
            setNotice("Write something before saving.");
            return;
          }
          setText("");
          setNotice("Saved on this device. No model was called.");
        }}
      >
        <label htmlFor="workspace-note" className="text-sm font-medium">
          {mode === "summary" ? "What should a later summary cover?" : "What do you want to ask later?"}
        </label>
        <textarea
          id="workspace-note"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setNotice("");
          }}
          rows={6}
          className="mt-3 w-full resize-y rounded-xl border border-ink/10 px-3 py-3 text-sm leading-6 outline-none focus:border-primary"
          placeholder={mode === "summary" ? "A note about the document. Not a generated summary." : "A question to keep. Not a model reply."}
        />
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-white hover:bg-[#5b21b6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
            disabled={text.trim().length === 0}
          >
            Save note locally
          </button>
          <Link to={paths.history} className="text-sm font-medium text-primary">
            View chat history
          </Link>
        </div>
        {notice ? (
          <p className="mt-3 text-sm text-ink/60" role="status">
            {notice}
          </p>
        ) : null}
      </form>
    </div>
  );
}
