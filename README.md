# AKA Construction Works

Marketing website for BuildCraft Constructions, built with the Next.js App Router, React 19, TypeScript, and Tailwind CSS. The centerpiece is a scroll-driven construction timelapse of one house, from empty plot to finished home.

## Demo

Live static demo: [https://tharshan2001.github.io/aka_constructions/](https://tharshan2001.github.io/aka_constructions/)

## Features

- Responsive landing page with hero, stats, services, projects, about, process, testimonials, optional Google reviews ([docs/google-reviews.md](docs/google-reviews.md)), CTA, and footer sections.
- Editor dashboard at `/manage` with its own email-and-password login ([docs/admin-login.md](docs/admin-login.md)).
- Muted, autoplaying, looping hero background video with a CSS fallback if the remote video fails.
- Scroll-driven construction timelapse: eleven stages (empty land to completion) in three views (front, three-quarter, aerial), with a Play button and stage dots. Frames are pre-rendered, computer-generated visualisations, not site footage.
- Reduced-motion CSS and visible keyboard focus styles.

## Tech stack

- Next.js 16.5.3 (App Router, webpack build)
- React 19.3.1
- TypeScript 5
- Tailwind CSS 3.4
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
    globals.css            # Tailwind layers and global styles
    layout.tsx             # Root layout, fonts, metadata
    page.tsx               # Landing page composition
  components/
    build-sequence/
      HouseTimelapse.tsx   # Scroll-driven timelapse section (pinned frames, views, play)
    site/                  # Hero, Header, Services, Projects, etc.
    icons.tsx              # Local icon set
  lib/
    data/                  # Static content for all site sections
public/                    # Static assets
ui-shots/                  # Local UI verification artifacts (gitignored)
```

## Build timelapse

`HouseTimelapse.tsx` pins a frame stage while the page scrolls. Frames live in `public/house/{front,orbit,aerial}_NN.webp` (NN = 00 to 10). Two neighbouring frames cross-fade by scroll position. Image paths use `NEXT_PUBLIC_BASE_PATH`, which `next.config.ts` sets for the GitHub Pages build.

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
