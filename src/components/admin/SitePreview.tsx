"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { withBase } from "@/lib/asset";
import { PREVIEW_READY, type PreviewMessage } from "@/lib/preview-message";
import type { PreviewId } from "./nav";

const DEVICES = { phone: { width: 390, label: "Phone", icon: Smartphone }, computer: { width: 1280, label: "Computer", icon: Monitor } } as const;
type Device = keyof typeof DEVICES;

type Props = { show: PreviewId; name: string; data: unknown; projectId?: number };

/** The section being edited, as visitors will see it, updated while typing. On small screens it opens on request, to save data. */
export function SitePreview({ show, name, data, projectId }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(0);
  const [device, setDevice] = useState<Device>("phone");
  const [wide, setWide] = useState(false);
  const [asked, setAsked] = useState(false);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const open = wide || asked;

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === frame.current?.contentWindow && event.data === PREVIEW_READY) setReady((n) => n + 1);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      const message: PreviewMessage = { type: "aka-preview", show, name, data, projectId };
      frame.current?.contentWindow?.postMessage(message, window.location.origin);
    }, 120);
    return () => clearTimeout(timer);
  }, [ready, show, name, data, projectId]);

  useEffect(() => {
    const el = box.current;
    if (!open || !el) return;
    const observer = new ResizeObserver(([entry]) => setSpace({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);

  const target = DEVICES[device].width;
  // A phone view never needs shrinking below the space there is; a computer view is drawn full size and scaled down to fit.
  const width = device === "phone" ? Math.min(target, space.width || target) : target;
  // Sections size themselves to the screen height, so a computer view gets a real screen of 900, not the height of this box.
  const scale = device === "phone" ? 1 : Math.min(1, (space.width || target) / target);

  return (
    <section aria-label="Preview" className="grid min-w-0 gap-2">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Preview</h2>
        {!wide && (
          <Button type="button" variant="outline" size="sm" className="min-h-11" aria-expanded={asked} onClick={() => {
            setReady(0);
            setAsked(!asked);
          }}>
            {asked ? <EyeOff /> : <Eye />} {asked ? "Hide preview" : "Show preview"}
          </Button>
        )}
        {wide && (
          <div className="flex gap-1" role="group" aria-label="Preview size">
            {(Object.keys(DEVICES) as Device[]).map((key) => {
              const { label, icon: Icon } = DEVICES[key];
              return (
                <Button key={key} type="button" size="sm" variant="ghost" aria-pressed={device === key} className="aria-pressed:bg-secondary" onClick={() => setDevice(key)}>
                  <Icon /> {label}
                </Button>
              );
            })}
          </div>
        )}
      </div>
      {open && (
        <div ref={box} className="relative h-[26rem] overflow-hidden rounded-lg border bg-secondary lg:h-[min(38rem,calc(100svh-13rem))]" style={device === "computer" ? { height: Math.round(900 * scale) } : undefined}>
          <iframe
            ref={frame}
            title="Preview of this section on the website"
            src={withBase("/manage/preview/")}
            className="absolute left-1/2 top-0 origin-top bg-white"
            style={{ width, height: device === "computer" ? 900 : space.height, transform: `translateX(-50%) scale(${scale})` }}
          />
        </div>
      )}
    </section>
  );
}
