"use client";

import { useEffect, useRef, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const HEADER = 80; // sticky header height (h-20)

const STAGES = [
  ["Empty land", "The plot as surveyed: level ground, road frontage, nothing built."],
  ["Site preparation", "Hoarding goes up, the site is cleared and machinery arrives."],
  ["Excavation", "Trenches are dug to the foundation depth."],
  ["Foundation", "Footings and ground beams are reinforced and poured."],
  ["Ground floor frame", "Columns and the first slab define the carport and entrance."],
  ["First floor frame", "The structure rises; scaffolding follows the walls."],
  ["Second floor frame", "Third storey and roof slab complete the concrete frame."],
  ["Roof, masonry and plaster", "The roof slab goes on and masonry and plaster close in the building."],
  ["Facade and glazing", "Windows, balcony glass, timber cladding and the rooftop pergola."],
  ["External works and landscape", "Gate, boundary walls, paving, carport, palms and planting finish the plot."],
  ["Completion", "Golden hour: the finished house with its lights on."],
] as const;

const VIEWS = [
  { id: "front", label: "Front" },
  { id: "orbit", label: "Three-quarter" },
  { id: "aerial", label: "Aerial" },
  { id: "interior", label: "Interior" },
] as const;

const ROOMS = [
  { id: "living", label: "Living room", text: "Sofa, armchair and coffee table beside the stone feature wall." },
  { id: "stair", label: "Staircase and dining", text: "The timber staircase rises past the dining area." },
  { id: "bed", label: "Bedroom", text: "A four-poster bed with nightstands and a low sideboard on the first floor." },
  { id: "bath", label: "Bathroom", text: "Vanity with a wide mirror, freestanding tub and glass screen." },
  { id: "lounge", label: "Upper lounge", text: "The open second-floor lounge, looking through the glazing to the city." },
] as const;
const LIGHT = [
  { id: "day", label: "Daylight" },
  { id: "eve", label: "Golden hour" },
] as const;

type View = (typeof VIEWS)[number]["id"];
type Room = (typeof ROOMS)[number]["id"];
type Light = (typeof LIGHT)[number]["id"];
const frame = (view: View, n: number) => `${BASE}/house/${view}_${String(n).padStart(2, "0")}.webp`;
const interior = (room: Room, light: Light) => `${BASE}/house/int_${room}_${light}.webp`;

export function HouseTimelapse() {
  const track = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>("front");
  const [p, setP] = useState(0); // stage position, 0..10
  const [auto, setAuto] = useState(false);
  const [room, setRoom] = useState<Room>("living");
  const [light, setLight] = useState<Light>("day");
  const inside = view === "interior";

  // scroll position -> stage position
  useEffect(() => {
    const onScroll = () => {
      const t = track.current;
      if (!t) return;
      const r = t.getBoundingClientRect();
      const max = r.height - (window.innerHeight - HEADER);
      setP(Math.min(Math.max((HEADER - r.top) / max, 0), 1) * 10);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // preload every frame of the active view so scrubbing never stalls
  useEffect(() => {
    if (view === "interior") {
      for (const r of ROOMS) for (const l of LIGHT) { const im = new Image(); im.src = interior(r.id, l.id); }
      return;
    }
    for (let i = 0; i <= 10; i++) {
      const im = new Image();
      im.src = frame(view, i);
    }
  }, [view]);

  const trackTop = () => window.scrollY + track.current!.getBoundingClientRect().top - HEADER;
  const trackSpan = () => track.current!.offsetHeight - (window.innerHeight - HEADER);

  // "Play" auto-scrolls through the pinned section; any wheel/touch/key stops it
  useEffect(() => {
    if (!auto) return;
    let raf = 0;
    const end = () => trackTop() + trackSpan();
    const step = () => {
      if (window.scrollY >= end() - 1) {
        setAuto(false);
        return;
      }
      window.scrollTo({ top: window.scrollY + 2.4, behavior: "instant" });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const stop = () => setAuto(false);
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("keydown", stop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [auto]);

  const play = () => {
    window.scrollTo({ top: trackTop(), behavior: "instant" });
    setAuto(true);
  };
  const jump = (i: number) => {
    setAuto(false);
    window.scrollTo({ top: trackTop() + (i / 10) * trackSpan(), behavior: "smooth" });
  };

  const a = Math.min(Math.floor(p), 10);
  const b = Math.min(a + 1, 10);
  const mix = p - a;
  const idx = Math.round(p);
  const cur = STAGES[idx];
  const rm = ROOMS.find((r) => r.id === room)!;
  const stageView: Exclude<View, "interior"> = view === "interior" ? "front" : view;

  return (
    <section id="build-sequence" className="border-t border-charcoal-border bg-charcoal-deep">
      <div className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">
              Construction timelapse
            </p>
            <h2 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-4xl">
              From empty plot to <span className="text-brand">finished home</span>.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
              Scroll to build the house, one stage at a time. Same plot, same camera, eleven stages, from bare
              land through foundations and frame to the golden-hour reveal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
          <a href="#about" className="text-xs font-bold uppercase tracking-wider text-slate-300 underline decoration-brand underline-offset-4 transition-colors hover:text-white">
            Skip timelapse
          </a>
          <button
            type="button"
            onClick={play}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-3 font-display text-sm font-bold text-brand-ink transition hover:bg-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span aria-hidden>▶</span> Play timelapse
          </button>
          </div>
        </div>
      </div>

      {/* tall track: the pinned stage stays in view while the page scrolls through it */}
      <div ref={track} className="relative mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8" style={{ height: "350vh" }}>
        <div className="sticky" style={{ top: HEADER, height: `calc(100vh - ${HEADER}px)`, paddingBottom: 16 }}>
          <div className="relative h-full overflow-hidden rounded-2xl border border-charcoal-border bg-[#070C17] shadow-2xl">
            {inside ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img key={`${room}-${light}`} src={interior(room, light)} alt={`${rm.label}, ${light === "day" ? "daylight" : "golden hour"}`} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
              </>
            ) : (
              <>
                {/* blurred backdrop fills the side bars of portrait frames */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={frame(stageView, a)} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-45 blur-3xl" draggable={false} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={frame(stageView, a)} alt="" className="absolute inset-0 h-full w-full object-contain" draggable={false} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={frame(stageView, b)}
                  alt={`${cur[0]}, ${stageView} view`}
                  className="absolute inset-0 h-full w-full object-contain"
                  style={{ opacity: mix }}
                  draggable={false}
                />
              </>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/75 to-transparent" />

            <div className="absolute left-4 top-4 flex gap-1 rounded-full border border-white/15 bg-black/40 p-1 backdrop-blur" role="tablist" aria-label="Camera view">
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  role="tab"
                  aria-selected={v.id === view}
                  onClick={() => setView(v.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    v.id === view ? "bg-white text-black" : "text-white/80 hover:text-white"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            {inside && (
              <div className="absolute left-4 top-16 flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-2">
                <div className="flex gap-1 rounded-full border border-white/15 bg-black/40 p-1 backdrop-blur" role="tablist" aria-label="Room">
                  {ROOMS.map((r) => (
                    <button key={r.id} role="tab" aria-selected={r.id === room} onClick={() => setRoom(r.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${r.id === room ? "bg-brand text-brand-ink" : "text-white/80 hover:text-white"}`}>
                      {r.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1 rounded-full border border-white/15 bg-black/40 p-1 backdrop-blur" role="tablist" aria-label="Lighting">
                  {LIGHT.map((l) => (
                    <button key={l.id} role="tab" aria-selected={l.id === light} onClick={() => setLight(l.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${l.id === light ? "bg-white text-black" : "text-white/80 hover:text-white"}`}>
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="absolute bottom-5 left-5 right-16 max-w-md text-white sm:bottom-7 sm:left-7">
              {inside ? (
                <>
                  <div className="font-display text-sm font-bold tracking-widest text-brand">INTERIOR</div>
                  <h3 className="mt-1 font-display text-2xl font-extrabold leading-tight sm:text-3xl">{rm.label}</h3>
                  <p className="mt-1 text-sm text-white/80">{rm.text}</p>
                </>
              ) : (
                <>
                  <div className="font-display text-sm font-bold tracking-widest text-brand">
                    {String(idx + 1).padStart(2, "0")} <span className="text-white/50">/ 11</span>
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-extrabold leading-tight sm:text-3xl">{cur[0]}</h3>
                  <p className="mt-1 text-sm text-white/80">{cur[1]}</p>
                </>
              )}
            </div>

            {!inside && (
              <ol className="absolute right-4 top-1/2 flex -translate-y-1/2 flex-col gap-2.5" aria-label="Stages">
                {STAGES.map((s, i) => (
                  <li key={s[0]}>
                    <button
                      type="button"
                      title={s[0]}
                      aria-label={`Stage ${i + 1}: ${s[0]}`}
                      onClick={() => jump(i)}
                      className={`block h-2.5 w-2.5 rounded-full border transition ${
                        i === idx ? "scale-125 border-brand bg-brand" : i < idx ? "border-white/70 bg-white/70" : "border-white/50 bg-transparent"
                      }`}
                    />
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
        <p className="text-xs leading-relaxed text-slate-500">
          Visualisation of the construction process, not actual site footage. Images are computer-generated. Car model:
          “Red SUV - PSX Car” (itch.io), CC0. Furniture, plants, textures and skies: Poly Haven, CC0. Plant assets by Peak&amp;Tower Flora.
        </p>
      </div>
    </section>
  );
}
