# BuildCraft Constructions

Marketing website for BuildCraft Constructions, built with the Next.js App Router, React 19, TypeScript, Tailwind CSS, and Three.js. The centerpiece is a procedural 3D build sequence that plays automatically and loops while remaining scrubbable and inspectable.

## Demo

Live static demo: [https://tharshan2001.github.io/aka_constructions/](https://tharshan2001.github.io/aka_constructions/)

## Features

- Responsive landing page with hero, stats, services, projects, about, process, testimonials, CTA, and footer sections.
- Muted, autoplaying, looping hero background video with a CSS fallback if the remote video fails.
- Procedural WebGL construction sequence: excavation, foundation, structure, slabs, core, facade, rooftop plant, and crane demobilization.
- Playback controls, scrubbing, speed, wireframe, auto-orbit, camera presets, progress metrics, and phase callouts.
- Graceful fallback when WebGL is unavailable: controls and metrics remain usable.
- Small GraphQL-style API route that returns the build sequence payload with a built-in sample fallback.
- Reduced-motion CSS and visible keyboard focus styles.

## Tech stack

- Next.js 16.5.3 (App Router, webpack build)
- React 19.3.1
- TypeScript 5
- Tailwind CSS 3.4
- Three.js 0.187
- ESLint 10
- Playwright 1.66 (development dependency)

## Requirements

- Node.js 20 or newer
- npm

No environment variables are required.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For a production run:

```bash
npm run build
npm start
```

The `dev` and `build` scripts intentionally pass `--webpack`. The Turbopack native binding is broken in this environment, so keep those flags unless the underlying installation is fixed.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server on port 3000. |
| `npm run build` | Create a production build. |
| `npm start` | Serve the existing production build. |
| `npm run lint` | Run ESLint. |
| `npx tsc --noEmit` | Type-check without emitting files. |

## Project structure

```text
src/
  app/
    api/graphql/route.ts   # Build sequence API endpoint
    globals.css            # Tailwind layers and global styles
    layout.tsx             # Root layout, fonts, metadata
    page.tsx               # Landing page composition
  components/
    build-sequence/
      BuildSequence.tsx    # React UI, playback state, controls, metrics
      buildScene.ts        # Imperative Three.js scene and renderer API
    site/                  # Hero, Header, Services, Projects, etc.
    icons.tsx              # Local icon set
  lib/
    data/                  # Static content for all site sections
    graphql/               # Query string and response normalization
public/                    # Static assets
ui-shots/                  # Local UI verification artifacts (gitignored)
```

## Build sequence

`BuildSequence.tsx` owns the user interface and playback state. `buildScene.ts` owns the Three.js renderer and exposes an imperative API used by React:

```ts
type BuildSceneApi = {
  update(progress: number, now: number, autoOrbit: boolean): void;
  resize(): void;
  setWireframe(enabled: boolean): void;
  setCameraPreset(preset: "iso" | "front" | "top" | "street"): void;
  dispose(): void;
};
```

Playback advances automatically on load and wraps back to `0` after `100`. Scrubbing, step buttons, reset, camera presets, wireframe, and auto-orbit update the same scene without recreating it.

Only the pure procedural sequence is rendered on the page. The GraphQL layer remains available for data-driven consumers.

## GraphQL endpoint

`POST /api/graphql` accepts a query containing `buildingBuildSequence` and optional `variables.projectId`.

Example:

```bash
curl -X POST http://localhost:3000/api/graphql \
  -H 'Content-Type: application/json' \
  -d '{
    "query": "query BuildingBuildSequence($projectId: ID!) { buildingBuildSequence(projectId: $projectId) { projectId projectName phases { step key title duration rangeStart rangeEnd primarySystem crew status milestone summary callouts } } }",
    "variables": { "projectId": "bc-tower-01" }
  }'
```

The route currently returns the bundled sample sequence from `src/lib/data/build-sequence.ts`. A supplied `projectId` is echoed back with a sample label.

The rendered page uses the local data directly and does not call this endpoint on load. The GitHub Pages build is static and does not export the route.

## Media

The hero video and poster image are loaded from public remote URLs. If the video fails, the hero keeps its CSS gradient fallback. The video element is muted, autoplaying, looping, `playsInline`, and has no visible native or custom controls.

## Validation

Before considering a change complete, run:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Visual and interaction checks are done with Playwright against `http://localhost:3000`; generated screenshots live in the gitignored `ui-shots/` directory.

## GitHub Pages deployment

Pushing to `main` runs `.github/workflows/deploy.yml`. The workflow sets `GITHUB_PAGES=true`, which applies:

- `output: "export"` so the build writes a static site to `out/`.
- `basePath: "/aka_constructions"` for the project-site URL.
- `trailingSlash: true` and unoptimized images.
- `public/.nojekyll` so GitHub Pages does not ignore `_next/` assets.

In GitHub repository settings, set Pages source to **GitHub Actions**. The deployed demo URL is:

```text
https://tharshan2001.github.io/aka_constructions/
```

For a standard server deployment, build without `GITHUB_PAGES` and run `npm start`. Keep the webpack flags in the scripts until the local Turbopack binding issue is resolved.
