import { LazyHouseTimelapse } from "@/components/build-sequence/LazyHouseTimelapse";
import { BuildStages } from "@/components/site/BuildStages";
import { InteriorsWipe } from "@/components/site/InteriorsWipe";
import { About } from "@/components/site/About";
import { CtaBanner } from "@/components/site/CtaBanner";
import { Faq } from "@/components/site/Faq";
import { GoogleReviews } from "@/components/site/GoogleReviews";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Maintenance } from "@/components/site/Maintenance";
import { Hero } from "@/components/site/Hero";
import { Process } from "@/components/site/Process";
import { Projects } from "@/components/site/Projects";
import { Services } from "@/components/site/Services";
import { ContentProvider } from "@/components/site/ContentProvider";
import { SiteProvider } from "@/components/site/SiteProvider";
import { StatsStrip } from "@/components/site/StatsStrip";
import { Testimonials } from "@/components/site/Testimonials";
import { faq } from "@/lib/data/faq";
import { settings } from "@/lib/data/settings";
import { faqJsonLd, jsonLdHtml, websiteJsonLd } from "@/lib/seo";

// The pinned 3D build sequence and the "How a build unfolds" timelapse are hidden for now. Their code is kept;
// set this to true to show both again.
const SHOW_BUILD_SECTIONS = false;

// The interiors / fit-out before-and-after section is hidden for now. Its code is kept; set to true to show it again.
const SHOW_INTERIORS = false;

// Set to true to replace the whole home page with a "back soon" notice; set it back to false to go live again.
const MAINTENANCE_MODE = false;

export default function Home() {
  if (MAINTENANCE_MODE) return <Maintenance />;
  return (
    <div className="site-root min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(websiteJsonLd(settings))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(faqJsonLd(faq))} />
      <ContentProvider>
        <SiteProvider>
          <Header />
          <main>
            <Hero />
            <StatsStrip />
            {SHOW_BUILD_SECTIONS && <BuildStages />}
            <Services />
            <Projects />
            {SHOW_INTERIORS && <InteriorsWipe />}
            {SHOW_BUILD_SECTIONS && <LazyHouseTimelapse />}
            <About />
            <div className="screen lg:!justify-start">
              <Process />
              <Testimonials />
            </div>
            <GoogleReviews />
            <Faq />
          </main>
          <div className="screen lg:!justify-start">
            <CtaBanner />
            <Footer />
          </div>
        </SiteProvider>
      </ContentProvider>
    </div>
  );
}
