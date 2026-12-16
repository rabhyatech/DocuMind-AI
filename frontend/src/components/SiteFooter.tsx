import { Logo } from "./Logo.tsx";
import { PageContainer } from "./PageContainer.tsx";

const links = [
  { href: "#demo", label: "Preview" },
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#use-cases", label: "Use cases" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-ink/10 py-10">
      <PageContainer className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-6 text-ink/55">
            Turn documents into conversations.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink/65">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </PageContainer>
      <PageContainer className="mt-8">
        <p className="text-xs leading-5 text-ink/40">
          The product preview uses demonstration data. © 2026 DocuMind AI
        </p>
      </PageContainer>
    </footer>
  );
}
