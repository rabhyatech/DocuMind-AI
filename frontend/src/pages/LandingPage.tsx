import { FinalCta } from "../components/FinalCta.tsx";
import { FeatureGrid } from "../components/FeatureGrid.tsx";
import { Hero } from "../components/Hero.tsx";
import { HowItWorks } from "../components/HowItWorks.tsx";
import { ProductPreview } from "../components/ProductPreview.tsx";
import { SiteFooter } from "../components/SiteFooter.tsx";
import { SiteNav } from "../components/SiteNav.tsx";
import { UseCases } from "../components/UseCases.tsx";

export function LandingPage() {
  return (
    <div id="top" className="min-h-screen bg-canvas text-ink">
      <SiteNav />
      <main>
        <Hero />
        <ProductPreview />
        <FeatureGrid />
        <HowItWorks />
        <UseCases />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
