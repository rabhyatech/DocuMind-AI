import { ButtonLink } from "./ButtonLink.tsx";
import { Logo } from "./Logo.tsx";
import { PageContainer } from "./PageContainer.tsx";

export function SiteNav() {
  return (
    <header className="sticky top-0 z-20 border-b border-ink/10 bg-canvas/80 backdrop-blur-md">
      <PageContainer className="flex h-16 items-center justify-between">
        <a href="#top" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          <Logo />
        </a>
        <ButtonLink to="/dashboard">Get Started</ButtonLink>
      </PageContainer>
    </header>
  );
}
