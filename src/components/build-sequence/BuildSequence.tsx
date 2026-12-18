"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fallbackBuildSequence,
  getActivePhase,
  type BuildSequence,
} from "@/lib/data/build-sequence";
import { normalizeSequencePayload } from "@/lib/graphql/normalize";
import { BUILD_SEQUENCE_QUERY } from "@/lib/graphql/query";
import {
  createBuildScene,
  supportsWebGL,
  type BuildSceneApi,
  type CameraPreset,
} from "./buildScene";

type BuildSequenceVariant = "pure" | "graphql";

const speeds = [1, 2, 0.5];
const cameraPresets: { key: CameraPreset; label: string }[] = [
  { key: "iso", label: "Isometric" },
  { key: "front", label: "Front" },
  { key: "top", label: "Top" },
  { key: "street", label: "Street" },
];
const samplePayload = JSON.stringify(
  { data: { buildingBuildSequence: fallbackBuildSequence } },
  null,
  2,
);

function resize2D(canvas: HTMLCanvasElement) {
  const rect = canvas.parentElement?.getBoundingClientRect();
  canvas.width = Math.max(300, Math.round(rect?.width ?? 300));
  canvas.height = Math.max(240, Math.round(rect?.height ?? 240));
}

function draw2D(canvas: HTMLCanvasElement, progress: number) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const width = canvas.width;
  const height = canvas.height;
  const groundY = height * 0.78;
  const cx = width * 0.5;
  const bw = Math.min(260, width * 0.42);
  const maxH = height * 0.52;

  context.clearRect(0, 0, width, height);
  context.fillStyle = "#070C17";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "#243044";
  context.beginPath();
  context.moveTo(width * 0.1, groundY);
  context.lineTo(width * 0.9, groundY);
  context.stroke();

  if (progress > 0.02) {
    context.fillStyle = "#3B2A1E";
    context.fillRect(cx - bw * 0.55, groundY, bw * 1.1, Math.min(1, progress / 0.16) * 26);
  }
  if (progress > 0.32) {
    const frameHeight = Math.min(1, (progress - 0.32) / 0.2) * maxH;
    context.strokeStyle = "#F58220";
    context.lineWidth = 2;
    context.strokeRect(cx - bw * 0.5, groundY - frameHeight, bw, frameHeight);
  }
  if (progress > 0.5) {
    const coreHeight = Math.min(1, (progress - 0.5) / 0.2) * maxH;
    context.fillStyle = "#1E293B";
    context.fillRect(cx - bw * 0.48, groundY - coreHeight, bw * 0.96, coreHeight);
  }
  if (progress > 0.68) {
    const facadeHeight = Math.min(1, (progress - 0.68) / 0.18) * maxH;
    context.fillStyle = "rgba(56, 189, 248, 0.38)";
    context.fillRect(cx - bw * 0.48, groundY - facadeHeight, bw * 0.96, facadeHeight);
  }
  if (progress > 0.85) {
    context.fillStyle = "#CBD5E1";
    context.fillRect(cx - bw * 0.25, groundY - maxH - 18, bw * 0.5, 18);
  }
}

export function BuildSequence({ variant = "pure" }: { variant?: BuildSequenceVariant }) {
  const isPure = variant === "pure";
  const [sequence, setSequence] = useState<BuildSequence>(fallbackBuildSequence);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [webglActive, setWebglActive] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("iso");
  const [endpoint, setEndpoint] = useState("/api/graphql");
  const [projectId, setProjectId] = useState("bc-tower-01");
  const [payloadText, setPayloadText] = useState(samplePayload);
  const [feedback, setFeedback] = useState("Ready. Uses local fallback when the endpoint is unreachable.");
  const [loading, setLoading] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<BuildSceneApi | null>(null);
  const progressRef = useRef(0);
  const playingRef = useRef(true);
  const speedRef = useRef(1);
  const wireframeRef = useRef(false);
  const autoOrbitRef = useRef(false);
  const cameraPresetRef = useRef<CameraPreset>("iso");
  const frameRef = useRef(0);
  const lastFrameRef = useRef(0);

  const setSequenceProgress = useCallback((value: number) => {
    const next = Math.max(0, Math.min(100, value));
    progressRef.current = next;
    setProgress(next);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    let cancelled = false;

    resize2D(canvas);

    const initScene = async () => {
      if (!supportsWebGL()) {
        setWebglActive(false);
        return;
      }
      try {
        const THREE = await import("three");
        if (cancelled) return;
        const scene = createBuildScene(host, THREE);
        scene.setWireframe(wireframeRef.current);
        scene.setCameraPreset(cameraPresetRef.current);
        sceneRef.current = scene;
        setWebglActive(true);
      } catch {
        if (!cancelled) setWebglActive(false);
      }
    };
    void initScene();

    const onResize = () => {
      if (sceneRef.current) sceneRef.current.resize();
      else resize2D(canvas);
    };
    window.addEventListener("resize", onResize);

    const loop = (now: number) => {
      const delta = Math.min(0.1, (now - (lastFrameRef.current || now)) / 1000);
      lastFrameRef.current = now;
      if (playingRef.current) {
        let next = progressRef.current + delta * 7.5 * speedRef.current;
        if (next >= 100) next = 0;
        progressRef.current = next;
        setProgress(next);
      }
      const value = progressRef.current / 100;
      if (sceneRef.current) sceneRef.current.update(value, now, autoOrbitRef.current);
      else draw2D(canvas, value);
      frameRef.current = requestAnimationFrame(loop);
    };
    frameRef.current = requestAnimationFrame(loop);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frameRef.current);
      window.removeEventListener("resize", onResize);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const fetchSequence = useCallback(async () => {
    setLoading(true);
    setFeedback(`Querying ${endpoint || "/api/graphql"}...`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetch(endpoint || "/api/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: BUILD_SEQUENCE_QUERY,
          variables: { projectId: projectId || "bc-tower-01" },
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json: unknown = await response.json();
      const next = normalizeSequencePayload(json);
      setSequence(next);
      setFeedback(`Live GraphQL loaded for ${next.projectId}.`);
    } catch (error) {
      setFeedback(
        `Endpoint unreachable (${error instanceof Error ? error.message : "unknown error"}). Using local fallback.`,
      );
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }, [endpoint, projectId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSequence();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchSequence]);

  const active = useMemo(() => getActivePhase(sequence, progress), [sequence, progress]);
  const percent = Math.round(progress);
  const floorsBuilt = Math.min(
    6,
    Math.max(0, Math.floor(((progress / 100 - 0.3) / 0.42) * 6)),
  );
  const structuralLoad = Math.round((progress / 100) * 48500).toLocaleString("en-US");
  const phaseStatus = percent >= 100 ? "Complete" : active.phase.status;

  const togglePlay = () => {
    if (!playingRef.current && progressRef.current >= 100) setSequenceProgress(0);
    playingRef.current = !playingRef.current;
    setPlaying(playingRef.current);
    lastFrameRef.current = performance.now();
  };

  const reset = () => {
    playingRef.current = false;
    setPlaying(false);
    setSequenceProgress(0);
  };

  const cycleSpeed = () => {
    const next = speeds[(speeds.indexOf(speedRef.current) + 1) % speeds.length];
    speedRef.current = next;
    setSpeed(next);
  };

  const toggleWireframe = () => {
    const next = !wireframeRef.current;
    wireframeRef.current = next;
    setWireframe(next);
    sceneRef.current?.setWireframe(next);
  };

  const toggleAutoOrbit = () => {
    const next = !autoOrbitRef.current;
    autoOrbitRef.current = next;
    setAutoOrbit(next);
  };

  const selectCamera = (key: CameraPreset) => {
    cameraPresetRef.current = key;
    setCameraPreset(key);
    sceneRef.current?.setCameraPreset(key);
  };

  const applyPayload = () => {
    try {
      const next = normalizeSequencePayload(JSON.parse(payloadText));
      setSequence(next);
      setFeedback(`Applied custom payload (${next.phases.length} phases).`);
    } catch (error) {
      setFeedback(`Invalid JSON: ${error instanceof Error ? error.message : "parse error"}`);
    }
  };

  const resetSample = () => {
    setPayloadText(samplePayload);
    setSequence(structuredClone(fallbackBuildSequence));
    setFeedback("Reset to sample fallback payload.");
  };

  return (
    <section id="build-sequence" className="border-t border-charcoal-border bg-charcoal-deep py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {isPure && (
          <div className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">
                Interactive 3D Build Sequence
              </p>
              <h2 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-4xl">
                From Scratch to <span className="text-brand">Handover</span>, Layer by Layer.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
                Scrub or play the real-time 3D construction sequence of a 6-story commercial tower—from excavation and footings through steel framing, concrete core, glazed curtain wall, rooftop MEP, and crane demobilization.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 rounded-lg border border-charcoal-border bg-charcoal px-3.5 py-2 text-xs font-semibold text-slate-200">
                <span className="h-2.5 w-2.5 rounded-full bg-brand" />
                <span>WebGL / Three.js Engine</span>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          <div className="flex flex-col overflow-hidden rounded-2xl border border-charcoal-border bg-charcoal shadow-2xl lg:col-span-8">
            <div
              className={`relative w-full touch-none select-none bg-[#070C17] ${
                isPure ? "h-[380px] sm:h-[470px]" : "h-[360px] sm:h-[440px]"
              }`}
            >
              <div
                ref={hostRef}
                id="build-webgl-host"
                className={`h-full w-full ${webglActive ? "" : "hidden"}`}
              />
              <canvas
                ref={canvasRef}
                id="build-2d-fallback"
                className={`h-full w-full ${webglActive ? "hidden" : ""}`}
              />

              <div
                className={`absolute left-4 top-4 z-10 rounded-lg border border-charcoal-border bg-charcoal-deep/85 px-3.5 py-2 backdrop-blur-md ${
                  isPure ? "pointer-events-none" : ""
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-widest text-brand">
                  Phase <span id="seq-phase-num">{active.index + 1}</span> of {sequence.phases.length} ·{" "}
                  <span id="seq-progress-label">{percent}%</span>
                </div>
                <div id="seq-phase-title" className="font-display text-sm font-bold text-white">
                  {active.phase.title}
                </div>
              </div>

              {isPure ? (
                <div className="absolute right-4 top-20 z-10 flex flex-wrap items-center justify-end gap-2 sm:top-4">
                  <button
                    type="button"
                    id="seq-wireframe-btn"
                    onClick={toggleWireframe}
                    className={`min-h-[24px] rounded-md border border-charcoal-border bg-charcoal-deep/85 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition-all hover:border-brand/60 ${
                      wireframe ? "text-brand" : "text-slate-200"
                    }`}
                  >
                    {wireframe ? "Wireframe On" : "Solid View"}
                  </button>
                  <button
                    type="button"
                    id="seq-autoorbit-btn"
                    onClick={toggleAutoOrbit}
                    className={`min-h-[24px] rounded-md border border-charcoal-border bg-charcoal-deep/85 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition-all hover:border-brand/60 ${
                      autoOrbit ? "text-brand" : "text-slate-200"
                    }`}
                  >
                    Auto-Orbit: {autoOrbit ? "On" : "Off"}
                  </button>
                </div>
              ) : (
                <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
                  <span
                    id="seq-renderer-tag"
                    className="rounded-md border border-charcoal-border bg-charcoal-deep/85 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300 backdrop-blur-md"
                  >
                    {webglActive ? "WebGL · Drag to Orbit" : "2D Isometric Fallback"}
                  </span>
                </div>
              )}

              <div className="absolute bottom-3 left-4 right-4 z-10 flex flex-wrap items-center justify-between gap-2">
                {isPure && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-charcoal-border bg-charcoal-deep/85 p-1 backdrop-blur-md">
                    {cameraPresets.map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        data-cam={preset.key}
                        className={`cam-preset-btn min-h-[24px] rounded px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                          cameraPreset === preset.key
                            ? "bg-brand text-charcoal-deep"
                            : "text-slate-300 hover:text-white"
                        }`}
                        onClick={() => selectCamera(preset.key)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}
                <div
                  className={`flex flex-wrap items-center gap-2 rounded-lg border border-charcoal-border/80 bg-charcoal-deep/80 px-3 py-1.5 text-[10px] text-slate-300 backdrop-blur-sm ${
                    isPure ? "hidden sm:flex pointer-events-none" : "pointer-events-none"
                  }`}
                >
                  {isPure ? (
                    <>
                      <span className="inline-flex items-center gap-1">
                        <i className="h-2 w-2 rounded-full bg-[#F58220]" /> Steel &amp; Crane
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <i className="h-2 w-2 rounded-full bg-[#94A3B8]" /> Slabs &amp; Core
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <i className="h-2 w-2 rounded-full bg-[#38BDF8]" /> Glazing
                      </span>
                      <span
                        id="seq-renderer-tag"
                        className="border-l border-charcoal-border pl-2 text-slate-400"
                      >
                        {webglActive ? "Drag to Orbit · Scroll to Zoom" : "2D Isometric Fallback"}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1">
                        <i className="h-2 w-2 rounded-full bg-[#F58220]" /> Crane &amp; Steel
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <i className="h-2 w-2 rounded-full bg-[#94A3B8]" /> Slabs &amp; Core
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <i className="h-2 w-2 rounded-full bg-[#38BDF8]" /> Curtain Wall
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <i className="h-2 w-2 rounded-full bg-[#475569]" /> Excavation
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4 border-t border-charcoal-border bg-charcoal p-4 sm:p-5">
              <div
                className={
                  isPure
                    ? "flex flex-wrap items-center gap-3 sm:flex-nowrap sm:gap-4"
                    : "flex items-center gap-4"
                }
              >
                <button
                  type="button"
                  id="seq-play-btn"
                  onClick={togglePlay}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal-deep transition-colors hover:bg-brand-hover"
                >
                  <span id="seq-play-label">{playing ? "Pause" : "Play"}</span>
                </button>
                <button
                  type="button"
                  id="seq-reset-btn"
                  onClick={reset}
                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-charcoal-border bg-charcoal-card px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 transition-colors hover:bg-charcoal-deep"
                >
                  Reset
                </button>
                <button
                  type="button"
                  id="seq-speed-btn"
                  onClick={cycleSpeed}
                  title="Toggle playback speed"
                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-charcoal-border bg-charcoal-card px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-brand transition-colors hover:bg-charcoal-deep"
                >
                  {speed}x
                </button>
                <div className="flex w-full flex-1 items-center gap-3">
                  <input
                    id="seq-scrubber"
                    type="range"
                    min="0"
                    max="100"
                    value={percent}
                    aria-label="Build sequence progress"
                    onChange={(event) => {
                      playingRef.current = false;
                      setPlaying(false);
                      setSequenceProgress(Number(event.target.value));
                    }}
                    className="build-scrubber w-full"
                  />
                </div>
              </div>

              <div id="seq-steps-bar" className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
                {sequence.phases.map((phase, index) => {
                  const isActive = index === active.index;
                  const share = Math.max(0, Math.round(phase.rangeEnd - phase.rangeStart));
                  return (
                    <button
                      key={`${phase.key}-${index}`}
                      type="button"
                      data-step-index={index}
                      onClick={() => {
                        playingRef.current = false;
                        setPlaying(false);
                        setSequenceProgress(phase.rangeStart);
                      }}
                      className={`seq-step-btn flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-all ${
                        isActive
                          ? "border-brand bg-brand/15 text-white"
                          : "border-charcoal-border bg-charcoal-card text-slate-400 hover:border-slate-500 hover:text-white"
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span title={phase.title} className="w-full truncate text-[11px] font-semibold">
                        {phase.title}
                      </span>
                      {isPure && (
                        <span
                          data-share-of="build-coverage"
                          className={`font-mono text-[10px] tabular-nums ${
                            isActive ? "text-brand" : "text-slate-400"
                          }`}
                        >
                          {share}%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-charcoal-border bg-charcoal p-6 shadow-xl lg:col-span-4">
            <div>
              <div
                className={`flex justify-between gap-3 border-b border-charcoal-border pb-4 ${
                  isPure ? "items-start" : "items-center"
                }`}
              >
                <div>
                  {isPure ? (
                    <div id="seq-spec-badge" className="text-[10px] font-bold uppercase tracking-widest text-brand">
                      Phase {String(active.index + 1).padStart(2, "0")} / {String(sequence.phases.length).padStart(2, "0")}
                    </div>
                  ) : (
                    <div className="text-[10px] font-bold uppercase tracking-widest text-brand">
                      Active Phase Specs
                    </div>
                  )}
                  <h3 id="seq-spec-title" className="mt-0.5 font-display text-xl font-bold text-white">
                    {active.phase.title}
                  </h3>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span
                    id="seq-spec-duration"
                    className="shrink-0 rounded border border-charcoal-border bg-charcoal-card px-2.5 py-1 text-xs font-semibold text-slate-200"
                  >
                    {active.phase.duration}
                  </span>
                  {isPure && (
                    <span
                      data-total-of="build-coverage"
                      className="font-mono text-[10px] tabular-nums text-slate-400"
                    >
                      100%
                    </span>
                  )}
                </div>
              </div>

              <p id="seq-spec-desc" className="mt-4 text-xs leading-relaxed text-slate-300 sm:text-sm">
                {active.phase.summary}
              </p>

              {isPure ? (
                <>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-charcoal-border bg-charcoal-card p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Completion
                      </div>
                      <div
                        id="seq-metric-completion"
                        className="mt-0.5 font-display text-lg font-extrabold tabular-nums text-brand"
                      >
                        {percent}%
                      </div>
                    </div>
                    <div className="rounded-xl border border-charcoal-border bg-charcoal-card p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Floors Built
                      </div>
                      <div
                        id="seq-metric-floors"
                        className="mt-0.5 font-display text-lg font-extrabold tabular-nums text-white"
                      >
                        {floorsBuilt} / 6
                      </div>
                    </div>
                    <div className="rounded-xl border border-charcoal-border bg-charcoal-card p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Structural Load
                      </div>
                      <div
                        id="seq-metric-load"
                        className="mt-1 font-mono text-sm font-bold tabular-nums text-white"
                      >
                        {structuralLoad} kN
                      </div>
                    </div>
                    <div className="rounded-xl border border-charcoal-border bg-charcoal-card p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Status
                      </div>
                      <div id="seq-metric-status" className="mt-1 text-sm font-bold text-emerald-400">
                        {phaseStatus}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-charcoal-border bg-charcoal-card/70 p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Primary System
                      </div>
                      <div id="seq-spec-system" className="mt-1 text-xs font-bold text-white">
                        {active.phase.primarySystem}
                      </div>
                    </div>
                    <div className="rounded-xl border border-charcoal-border bg-charcoal-card/70 p-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Active Crew
                      </div>
                      <div
                        id="seq-spec-crew"
                        className="mt-1 font-mono text-xs font-bold tabular-nums text-brand"
                      >
                        {active.phase.crew}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="mb-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Engineering Callouts
                    </div>
                    <ul id="seq-callouts-list" className="space-y-2 text-xs text-slate-300">
                      {active.phase.callouts.map((callout) => (
                        <li key={callout} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                          <span>{callout}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-charcoal-border pt-4 text-[11px] text-slate-400">
                    <span>
                      Tower Height: <strong className="font-mono tabular-nums text-white">28.4 m</strong>
                    </span>
                    <span>
                      Footprint: <strong className="font-mono tabular-nums text-white">32 × 24 m</strong>
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-charcoal-border bg-charcoal-card p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Primary System
                      </div>
                      <div id="seq-spec-system" className="mt-1 text-xs font-bold text-white">
                        {active.phase.primarySystem}
                      </div>
                    </div>
                    <div className="rounded-xl border border-charcoal-border bg-charcoal-card p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Crew / Safety
                      </div>
                      <div
                        id="seq-spec-crew"
                        className="mt-1 font-mono text-xs font-bold tabular-nums text-brand"
                      >
                        {active.phase.crew}
                      </div>
                    </div>
                    <div className="col-span-2 rounded-xl border border-charcoal-border bg-charcoal-card p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Key Milestone Deliverable
                      </div>
                      <div id="seq-spec-milestone" className="mt-1 text-xs font-semibold text-slate-200">
                        {active.phase.milestone}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="mb-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                      Engineering Callouts
                    </div>
                    <ul id="seq-callouts-list" className="space-y-2 text-xs text-slate-300">
                      {active.phase.callouts.map((callout) => (
                        <li key={callout} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                          <span>{callout}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div id="gql-panel" className="mt-6 space-y-3 border-t border-charcoal-border pt-5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                          GraphQL Source Tester
                        </span>
                        <span id="gql-project-label" className="font-mono text-[10px] text-brand">
                          projectId: &quot;{projectId}&quot;
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          id="gql-endpoint-input"
                          type="text"
                          value={endpoint}
                          onChange={(event) => setEndpoint(event.target.value)}
                          placeholder="GraphQL Endpoint"
                          aria-label="GraphQL endpoint"
                          className="rounded-lg border border-charcoal-border bg-charcoal-deep px-3 py-2 font-mono text-xs text-slate-200 focus:border-brand focus:outline-none sm:col-span-2"
                        />
                        <input
                          id="gql-project-id-input"
                          type="text"
                          value={projectId}
                          onChange={(event) => setProjectId(event.target.value)}
                          placeholder="Project ID"
                          aria-label="Project ID"
                          className="rounded-lg border border-charcoal-border bg-charcoal-deep px-3 py-2 font-mono text-xs text-slate-200 focus:border-brand focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          id="gql-fetch-btn"
                          onClick={() => void fetchSequence()}
                          disabled={loading}
                          className="rounded-lg bg-brand px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-charcoal-deep transition-colors hover:bg-brand-hover disabled:opacity-60"
                        >
                          {loading ? "Fetching..." : "Fetch GraphQL"}
                        </button>
                        <button
                          type="button"
                          id="gql-apply-json-btn"
                          onClick={applyPayload}
                          className="rounded-lg border border-charcoal-border bg-charcoal-card px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-200 transition-colors hover:bg-charcoal-deep"
                        >
                          Apply JSON Payload
                        </button>
                        <button
                          type="button"
                          id="gql-reset-sample-btn"
                          onClick={resetSample}
                          className="px-2 py-1.5 text-[11px] font-semibold text-slate-400 transition-colors hover:text-brand"
                        >
                          Sample JSON
                        </button>
                      </div>
                      <label htmlFor="gql-payload-textarea" className="sr-only">
                        GraphQL JSON payload
                      </label>
                      <textarea
                        id="gql-payload-textarea"
                        rows={5}
                        spellCheck={false}
                        value={payloadText}
                        onChange={(event) => setPayloadText(event.target.value)}
                        className="w-full rounded-lg border border-charcoal-border bg-charcoal-deep p-2.5 font-mono text-[11px] text-slate-300 focus:border-brand focus:outline-none"
                      />
                      <div
                        id="gql-feedback"
                        role="status"
                        aria-live="polite"
                        className="truncate font-mono text-[11px] text-slate-400"
                      >
                        {loading ? "Loading..." : feedback}
                      </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
