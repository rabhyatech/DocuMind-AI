import { useState } from "react";

export function DocumentActions({
  name,
  onOpen,
  onDelete,
  showOpen = true,
}: {
  name: string;
  onOpen?: () => void;
  onDelete: () => void;
  showOpen?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex flex-wrap gap-2">
      {showOpen && onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex min-h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-[#5b21b6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Open
        </button>
      ) : null}
      {confirming ? (
        <>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Confirm delete
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="inline-flex min-h-10 items-center justify-center rounded-full px-3 text-sm text-ink/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Cancel
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          aria-label={`Delete ${name}`}
          className="inline-flex min-h-10 items-center justify-center rounded-full border border-ink/10 bg-white px-4 text-sm font-medium text-ink/75 transition-colors hover:border-ink/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Delete
        </button>
      )}
    </div>
  );
}
