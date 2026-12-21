"use client";

import { useEffect, useRef, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const STAGES = [
  "Empty land",
  "Site preparation",
  "Excavation",
  "Foundation",
  "Ground floor frame",
  "First floor frame",
  "Second floor frame",
  "Roof, masonry and plaster",
  "Facade and glazing",
  "External works and landscape",
  "Completion",
] as const;

const ANGLES = ["front", "orbit", "aerial"] as const;
const ROOMS = [
  { id: "living", label: "Living room" },
  { id: "stair", label: "Staircase and dining" },
  { id: "bed", label: "Bedroom" },
  { id: "bath", label: "Bathroom" },
  { id: "lounge", label: "Upper lounge" },
] as const;

type Angle = (typeof ANGLES)[number];

type Slide = {
  src: string;
  /** The front camera is portrait, so it is shown whole over a blurred copy of itself. */
  contain: boolean;
  label: string;
  caption: string;
  step: number; // 0..10 while building, -1 inside
  hold: number; // milliseconds on screen
  drift: boolean; // slow push-in, used for the interior shots
};

const frame = (angle: Angle, n: number) => `${BASE}/house/${angle}_${String(n).padStart(2, "0")}.webp`;
const interior = (room: string, light: string) => `${BASE}/house/int_${room}_${light}.webp`;
const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

const BUILD_HOLD = 1000;
const FINISH_HOLD = 2600;
const OTHER_HOLD = 2800;
const ROOM_HOLD = 3600;

const ANGLE_NAMES: Record<Angle, string> = { front: "Front view", orbit: "Three-quarter view", aerial: "Aerial view" };

/**
 * One round, always in this order: the construction timelapse first, then the finished house from the other
 * cameras, then three random rooms in random light. The very first round builds from the front camera.
 */
function makePlan(previous: Angle | null): { slides: Slide[]; angle: Angle } {
  const angle = previous === null ? "front" : pick(ANGLES.filter((a) => a !== previous));
  const slides: Slide[] = STAGES.map((name, i) => ({
    src: frame(angle, i),
    contain: angle === "front",
    label: "Building",
    caption: name,
    step: i,
    hold: i === STAGES.length - 1 ? FINISH_HOLD : BUILD_HOLD,
    drift: false,
  }));
  for (const other of ANGLES.filter((a) => a !== angle).sort(() => Math.random() - 0.5)) {
    slides.push({
      src: frame(other, STAGES.length - 1),
      contain: other === "front",
      label: "Finished",
      caption: ANGLE_NAMES[other],
      step: -1,
      hold: OTHER_HOLD,
      drift: other !== "front",
    });
  }
  const rooms = [...ROOMS].sort(() => Math.random() - 0.5).slice(0, 3);
  for (const room of rooms) {
    slides.push({
      src: interior(room.id, pick(["day", "eve"])),
      contain: false,
      label: "Inside",
      caption: room.label,
      step: -1,
      hold: ROOM_HOLD,
      drift: true,
    });
  }
  return { slides, angle };
}

function Frame({ slide, animate }: { slide: Slide; animate: boolean }) {
  const fade = animate ? "tl-fade" : "";
  return (
    <div className={`absolute inset-0 ${fade}`}>
      {slide.contain ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.src} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-45 blur-3xl" draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slide.src} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-contain" draggable={false} />
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={slide.src}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 h-full w-full object-cover ${slide.drift && animate ? "tl-drift" : ""}`}
          style={slide.drift && animate ? { animationDuration: `${slide.hold + 700}ms` } : undefined}
          draggable={false}
        />
      )}
    </div>
  );
}

/**
 * A silent, self-playing film with no controls: the construction timelapse first, then the finished house from the
 * other cameras, then a few random rooms, then it starts over from a different camera. It plays only while on screen.
 */
export function HouseTimelapse() {
  const stage = useRef<HTMLDivElement>(null);
  // Planned once, on the client only (this component is never rendered on the server, so random choices are safe).
  const [start] = useState(() => ({
    plan: makePlan(null),
    still: typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  }));
  const still = start.still; // reduced motion: one still picture of the finished house, no playback
  const anglePrev = useRef<Angle>(start.plan.angle);
  const [slides, setSlides] = useState<Slide[]>(still ? [start.plan.slides[STAGES.length - 1]] : start.plan.slides);
  const [index, setIndex] = useState(0);
  const [prev, setPrev] = useState<Slide | null>(null);
  const [visible, setVisible] = useState(false);
  const [tabShown, setTabShown] = useState(true);

  // Play only while the film is on screen and the tab is in front.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => setVisible(entries.some((e) => e.isIntersecting)), { threshold: 0.25 });
    io.observe(el);
    const onVisibility = () => setTabShown(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Fetch the pictures of a round ahead of time so a cut never waits for the network.
  useEffect(() => {
    for (const slide of slides) {
      const image = new Image();
      image.src = slide.src;
    }
  }, [slides]);

  // The clock: stay on a picture for its hold time, then move on; after the last, plan a new round.
  useEffect(() => {
    if (still || !visible || !tabShown || slides.length === 0) return;
    const timer = window.setTimeout(() => {
      setPrev(slides[index]);
      if (index + 1 < slides.length) {
        setIndex(index + 1);
      } else {
        const plan = makePlan(anglePrev.current);
        anglePrev.current = plan.angle;
        setSlides(plan.slides);
        setIndex(0);
      }
    }, slides[index].hold);
    return () => window.clearTimeout(timer);
  }, [index, slides, still, visible, tabShown]);

  const current = slides[index];

  return (
    <section id="build-sequence" className="border-t border-charcoal-border bg-charcoal py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">How a build unfolds</p>
          <h2 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-4xl">
            From empty plot to <span className="text-brand">finished home.</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
            One house, built in eleven stages from bare land to the golden-hour reveal, then a look inside.
          </p>
        </div>

        <div
          ref={stage}
          role="img"
          aria-label="A computer-generated timelapse of a house being built from empty land to completion, followed by views of its rooms."
          className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-charcoal-border bg-charcoal-deep sm:aspect-video"
        >
          {prev && !still && <Frame key={`prev-${prev.src}`} slide={prev} animate={false} />}
          {current && <Frame key={`${index}-${current.src}`} slide={current} animate={!still} />}

          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-charcoal-deep/90 to-transparent" />

          {current && (
            <div aria-hidden="true" className="pointer-events-none absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">{still ? "Completed" : current.label}</p>
              <p className="mt-1 font-display text-xl font-extrabold leading-tight text-white sm:text-2xl">{still ? STAGES[STAGES.length - 1] : current.caption}</p>
              {!still && (
                <div className="mt-3 flex max-w-xs gap-1">
                  {STAGES.map((name, i) => (
                    <span
                      key={name}
                      className={`h-0.5 flex-1 rounded-full transition-colors duration-500 ${
                        current.step < 0 || i <= current.step ? "bg-brand" : "bg-white/25"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          Visualisation of the construction process, not actual site footage. Images are computer-generated. Car model:
          “Red SUV - PSX Car” (itch.io), CC0. Furniture, plants, textures and skies: Poly Haven, CC0. Plant assets by Peak&amp;Tower Flora.
        </p>
      </div>
    </section>
  );
}
