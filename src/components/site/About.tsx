import { Icon } from "@/components/icons";
import type { IconName } from "@/components/icons";

const pillars: { lines: string[]; icon: IconName }[] = [
  { lines: ["Quality", "Construction"], icon: "check" },
  { lines: ["Safety", "First Approach"], icon: "shield" },
  { lines: ["Sustainable", "Building"], icon: "design" },
  { lines: ["Client-Centric", "Commitment"], icon: "team" },
];

export function About() {
  return (
    <section id="about" className="bg-white py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl shadow-xl">
              <img
                src="https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1000&q=85"
                alt="Construction engineers in orange hard hats reviewing plans on site"
                className="h-[360px] w-full object-cover sm:h-[420px]"
              />
            </div>
          </div>
          <div className="lg:col-span-6">
            <p className="mb-2.5 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">
              About BuildCraft
            </p>
            <h2 className="font-display text-3xl font-extrabold leading-tight text-charcoal sm:text-4xl">
              Built on Trust.
              <br />
              Driven by <span className="text-brand-ink">Excellence.</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              At BuildCraft Constructions, we blend innovation, expertise, and integrity to deliver
              exceptional results. Our mission is to build structures that stand the test of time and
              relationships that last a lifetime.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-5 border-t border-slate-100 pt-6 sm:grid-cols-4">
              {pillars.map((pillar) => (
                <div key={pillar.lines.join(" ")} className="text-center">
                  <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
                    <Icon name={pillar.icon} className="h-5 w-5" />
                  </div>
                  <div className="text-xs font-bold leading-snug text-charcoal">
                    {pillar.lines.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
