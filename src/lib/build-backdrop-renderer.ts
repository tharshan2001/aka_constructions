/**
 * Scenery behind the building in the pinned build section: a dusk-to-dawn sky with a low sun, drifting cloud
 * bands, a distant city skyline with lit windows and a tower-crane silhouette. It paints a full opaque
 * background, so the 3D model (or the 2D fallback) can be drawn on top with a transparent canvas.
 * `accent` is an "r, g, b" string so the glow follows the site's brand colour.
 */
export function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  accent: string,
) {
  const a = (alpha: number) => `rgba(${accent}, ${alpha})`;
  const portrait = h > w;
  const horizon = h * (portrait ? 0.62 : 0.6);

  // Sky, warmest at the horizon
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#0b1424");
  sky.addColorStop(0.55, "#16233a");
  sky.addColorStop(1, "#2a2f3c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon);

  // Sun and its glow
  const sunX = w * (portrait ? 0.78 : 0.78);
  const sunY = h * (portrait ? 0.22 : 0.26);
  const sunR = Math.min(w, h) * (portrait ? 0.075 : 0.1);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunR * 3);
  glow.addColorStop(0, a(0.3));
  glow.addColorStop(1, a(0));
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunR * 3, sunY - sunR * 3, sunR * 6, sunR * 6);
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = a(0.55);
  ctx.fill();

  // Cloud bands that drift sideways as the page scrolls
  const bands = portrait ? 4 : 6;
  for (let i = 0; i < bands; i++) {
    const y = h * (0.1 + i * 0.07);
    const x = ((w * 0.13 + i * 173 + progress * 160) % (w + 320)) - 160;
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      w * (portrait ? 0.22 : 0.105),
      7 + (i % 3) * 3,
      -0.04,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = "rgba(210, 220, 235, 0.06)";
    ctx.fill();
  }

  // Ground, then the skyline standing on the horizon
  const ground = ctx.createLinearGradient(0, horizon, 0, h);
  ground.addColorStop(0, "#0e1522");
  ground.addColorStop(1, "#070b14");
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, w, h - horizon);

  const count = portrait ? 12 : 18;
  for (let i = 0; i < count; i++) {
    const bw = (18 + ((i * 13) % 31)) * (portrait ? 1.1 : 1);
    const bh = (24 + ((i * 29) % 78)) * (portrait ? 0.9 : 1);
    const bx = (i * w) / count;
    ctx.fillStyle = "rgba(7, 11, 20, 0.7)";
    ctx.fillRect(bx, horizon - bh, bw, bh);
    ctx.fillStyle = a(0.2);
    for (let row = 0; row < Math.floor(bh / 17); row++)
      ctx.fillRect(bx + 5, horizon - bh + 8 + row * 14, 2, 3);
  }

  // Tower-crane silhouette
  const cx = w * (portrait ? 0.1 : 0.16);
  const top = h * (portrait ? 0.3 : 0.2);
  const jibEnd = w * (portrait ? 0.62 : 0.52);
  ctx.strokeStyle = "rgba(5, 8, 15, 0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, horizon);
  ctx.moveTo(cx - 20, top); // counter-jib
  ctx.lineTo(jibEnd, top); // jib
  ctx.moveTo(cx - 20, top);
  ctx.lineTo(cx + 8, top - 28); // tower cap
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(jibEnd * 0.9, top); // hoist cable and hook
  ctx.lineTo(jibEnd * 0.9, top + (horizon - top) * 0.42);
  ctx.moveTo(cx + 8, top - 28);
  ctx.lineTo(jibEnd, top);
  ctx.moveTo(cx + 8, top - 28);
  ctx.lineTo(cx - 20, top);
  // lattice bracing on the mast
  for (let y = top; y < horizon - 14; y += 16) {
    ctx.moveTo(cx - 5, y);
    ctx.lineTo(cx + 5, y + 16);
    ctx.moveTo(cx + 5, y);
    ctx.lineTo(cx - 5, y + 16);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(5, 8, 15, 0.85)";
  ctx.fillRect(jibEnd * 0.9 - 3, top + (horizon - top) * 0.42, 6, 7);

  // A soft warm haze along the horizon ties the sky to the site
  const haze = ctx.createLinearGradient(
    0,
    horizon - h * 0.08,
    0,
    horizon + h * 0.04,
  );
  haze.addColorStop(0, a(0));
  haze.addColorStop(0.7, a(0.07));
  haze.addColorStop(1, a(0));
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon - h * 0.08, w, h * 0.12);
}
