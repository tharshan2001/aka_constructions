import { LazyHouseTimelapse } from "@/components/build-sequence/LazyHouseTimelapse";
import { BuildStages } from "@/components/site/BuildStages";
import { InteriorsWipe } from "@/components/site/InteriorsWipe";
import { About } from "@/components/site/About";
import { CtaBanner } from "@/components/site/CtaBanner";
import { GoogleReviews } from "@/components/site/GoogleReviews";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Hero } from "@/components/site/Hero";
import { Process } from "@/components/site/Process";
import { Projects } from "@/components/site/Projects";
import { Services } from "@/components/site/Services";
import { ContentProvider } from "@/components/site/ContentProvider";
import { SiteProvider } from "@/components/site/SiteProvider";
import { StatsStrip } from "@/components/site/StatsStrip";
import { Testimonials } from "@/components/site/Testimonials";

export default function Home() {
  return (
    <div className="site-root min-h-screen bg-white">
      <ContentProvider>
        <SiteProvider>
          <Header />
          <main>
            <Hero />
            <StatsStrip />
            <BuildStages />
            <Services />
            <Projects />
            <InteriorsWipe />
            <LazyHouseTimelapse />
            <About />
            <Process />
            <Testimonials />
            <GoogleReviews />
            <CtaBanner />
          </main>
          <Footer />
        </SiteProvider>
      </ContentProvider>
    </div>
  );
}
