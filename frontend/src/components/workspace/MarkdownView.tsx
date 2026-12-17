import Markdown from "react-markdown";

export function MarkdownView({ markdown }: { markdown: string }) {
  return (
    <div className="text-sm leading-6 text-ink [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-2 [&_strong]:font-medium [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
      <Markdown>{markdown}</Markdown>
    </div>
  );
}
