import Markdown from "react-markdown";

export function MarkdownView({ markdown }: { markdown: string }) {
  return (
    <div className="text-sm leading-6 text-ink [&_a]:text-primary [&_a]:underline [&_blockquote]:mt-2 [&_blockquote]:border-l-2 [&_blockquote]:border-secondary [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-white/80 [&_code]:px-1 [&_code]:text-[0.85em] [&_h1]:mt-3 [&_h1]:text-base [&_h1]:font-medium [&_h2]:mt-3 [&_h2]:text-sm [&_h2]:font-medium [&_h3]:mt-2 [&_h3]:text-sm [&_h3]:font-medium [&_li+li]:mt-1 [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-2 [&_strong]:font-medium [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
      <Markdown>{markdown}</Markdown>
    </div>
  );
}
