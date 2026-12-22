/**
 * Draws the four-stage construction sequence (foundation, frame, envelope, handover) on a 2D canvas for a
 * scroll position between 0 and 1. It is pure drawing: no DOM reads and no state, so it can be called every
 * frame. `accent` is an "r, g, b" string so the lines follow the site's brand colour.
 */

type Point = { x: number; y: number; z: number };
type Camera = {
  yaw: number;
  pitch: number;
  cx: number;
  cy: number;
  scale: number;
};
type Box = { x: number; y: number; z: number; w: number; h: number; d: number };

export const PHASES = [
  {
    id: "foundation",
    short: "Foundation",
    title: "Excavation & foundation",
    spec: "Piling • raft footing • rebar cages",
    at: 0.12,
  },
  {
    id: "frame",
    short: "Frame",
    title: "Structural steel & RC frame",
    spec: "Columns • post-tensioned slabs • trusses",
    at: 0.38,
  },
  {
    id: "envelope",
    short: "Envelope",
    title: "Envelope & roofing",
    spec: "Blockwork • waterproofing • glazing",
    at: 0.64,
  },
  {
    id: "handover",
    short: "Handover",
    title: "Completed handover",
    spec: "MEP commissioned • QA passed • ready",
    at: 0.92,
  },
] as const;

/** Which of the four phases a progress value falls in. */
export function phaseIndex(progress: number): number {
  if (progress >= 0.76) return 3;
  if (progress >= 0.5) return 2;
  if (progress >= 0.25) return 1;
  return 0;
}

function project(x: number, y: number, z: number, cam: Camera): Point {
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);
  const y1 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;
  const persp = 6.8 / (6.8 + z2 * 0.35);
  return {
    x: cam.cx + x1 * cam.scale * persp,
    y: cam.cy - y1 * cam.scale * persp,
    z: z2,
  };
}

export function drawBuildStage(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  accent: string,
) {
  const a = (alpha: number) => `rgba(${accent}, ${alpha})`;
  ctx.clearRect(0, 0, w, h);

  const bg = ctx.createRadialGradient(
    w * 0.5,
    h * 0.45,
    20,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.72,
  );
  bg.addColorStop(0, "#162033");
  bg.addColorStop(1, "#0b1120");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // The camera slowly orbits the site. On a tall phone screen the model sits a little higher and smaller.
  const portrait = h > w;
  const cam: Camera = {
    yaw: -0.48 + progress * 1.15,
    pitch: 0.24 + Math.sin(progress * Math.PI) * 0.22,
    scale: Math.min(w, h) * (portrait ? 0.16 : 0.13),
    cx: w * (portrait ? 0.5 : 0.7),
    cy: h * (portrait ? 0.4 : 0.55),
  };

  const beam = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    color: string,
    width: number,
  ) => {
    const p = project(x1, y1, z1, cam);
    const q = project(x2, y2, z2, cam);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };

  const box = (
    b: Box,
    stroke: string,
    top: string,
    front: string,
    side: string,
    lineWidth = 1,
  ) => {
    const { x, y, z, w: bw, h: bh, d } = b;
    const v = [
      project(x, y, z, cam),
      project(x + bw, y, z, cam),
      project(x + bw, y, z + d, cam),
      project(x, y, z + d, cam),
      project(x, y + bh, z, cam),
      project(x + bw, y + bh, z, cam),
      project(x + bw, y + bh, z + d, cam),
      project(x, y + bh, z + d, cam),
    ];
    const faces = [
      { pts: [v[4], v[5], v[6], v[7]], fill: top },
      { pts: [v[0], v[1], v[5], v[4]], fill: front },
      { pts: [v[1], v[2], v[6], v[5]], fill: side },
      { pts: [v[3], v[0], v[4], v[7]], fill: side },
      { pts: [v[2], v[3], v[7], v[6]], fill: front },
    ];
    const depth = (f: (typeof faces)[number]) =>
      f.pts.reduce((s, p) => s + p.z, 0) / 4;
    faces.sort((m, n) => depth(n) - depth(m));
    for (const f of faces) {
      ctx.beginPath();
      ctx.moveTo(f.pts[0].x, f.pts[0].y);
      for (let i = 1; i < f.pts.length; i++) ctx.lineTo(f.pts[i].x, f.pts[i].y);
      ctx.closePath();
      ctx.fillStyle = f.fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  };

  // Survey grid
  for (let i = -5; i <= 5; i++) {
    beam(i * 1.1, -1, -4.5, i * 1.1, -1, 4.5, a(0.12), 0.7);
    beam(-5.5, -1, i * 0.9, 5.5, -1, i * 0.9, a(0.12), 0.7);
  }

  const colXs = [-2.4, -0.8, 0.8, 2.4];
  const colZs = [-1.15, 1.15];

  // Phase 1: raft slab and rebar starters
  const p1 = Math.min(1, progress / 0.25);
  box(
    { x: -2.8, y: -1, z: -1.5, w: 5.6, h: 0.22 * Math.max(0.2, p1), d: 3 },
    a(0.65),
    "#262f40",
    "#1b2230",
    "#141a26",
    1.1,
  );
  if (progress < 0.35) {
    for (const x of colXs)
      for (const z of colZs)
        beam(x, -0.78, z, x, -0.78 + p1 * 0.75, z, `rgb(${accent})`, 1.8);
  }

  // Phase 2: columns, first slab, roof grid
  if (progress > 0.18) {
    const p2 = Math.min(1, (progress - 0.18) / 0.32);
    const colour = progress > 0.72 ? a(0.4) : `rgb(${accent})`;
    for (const x of colXs)
      for (const z of colZs)
        beam(x, -0.78, z, x, -0.78 + 2.65 * p2, z, colour, 2.4);
    if (p2 > 0.45)
      box(
        { x: -2.5, y: 0.52, z: -1.25, w: 5, h: 0.12, d: 2.5 },
        a(0.7),
        "rgba(42,50,64,0.82)",
        "rgba(28,34,46,0.9)",
        "rgba(22,27,38,0.9)",
      );
    if (p2 > 0.85) {
      beam(-2.4, 1.87, -1.15, 2.4, 1.87, -1.15, colour, 2);
      beam(-2.4, 1.87, 1.15, 2.4, 1.87, 1.15, colour, 2);
      for (const x of colXs) beam(x, 1.87, -1.15, x, 1.87, 1.15, colour, 1.6);
    }
  }

  // Phase 3: envelope and glazing
  if (progress > 0.48) {
    const p3 = Math.min(1, (progress - 0.48) / 0.28);
    const alpha = 0.25 + p3 * 0.72;
    box(
      { x: -2.4, y: -0.78, z: -1.15, w: 4.8, h: 1.3 * p3, d: 2.3 },
      "rgba(248,249,250,0.18)",
      `rgba(32,40,54,${alpha.toFixed(2)})`,
      `rgba(22,28,40,${alpha.toFixed(2)})`,
      `rgba(17,22,32,${alpha.toFixed(2)})`,
    );
    if (p3 > 0.35) {
      const up = Math.min(1, (p3 - 0.35) / 0.65);
      box(
        { x: -2.35, y: 0.64, z: -1.1, w: 4.7, h: 1.25 * up, d: 2.2 },
        a(0.35 + up * 0.45),
        `rgba(38,46,60,${(0.35 + up * 0.55).toFixed(2)})`,
        `rgba(26,32,44,${(0.35 + up * 0.6).toFixed(2)})`,
        `rgba(20,26,36,${(0.35 + up * 0.65).toFixed(2)})`,
        1.1,
      );
    }
  }

  // Phase 4: roof cap and the warm handover glow
  if (progress > 0.74) {
    const p4 = Math.min(1, (progress - 0.74) / 0.26);
    box(
      { x: -2.55, y: 1.89, z: -1.25, w: 5.1, h: 0.16 * p4, d: 2.5 },
      a(0.9),
      "rgba(55,64,80,0.95)",
      "rgba(32,40,54,0.95)",
      "rgba(24,30,42,0.95)",
      1.2,
    );
    const glow = ctx.createRadialGradient(
      cam.cx,
      cam.cy - cam.scale * 0.2,
      8,
      cam.cx,
      cam.cy,
      cam.scale * 3.8,
    );
    glow.addColorStop(0, a(0.24 * p4));
    glow.addColorStop(1, a(0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }
}
