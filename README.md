<p align="center">
  <a href="https://island.tectra-ng.com">
    <img src="apps/land/public/og-image.png" alt="Tectra Island — a pixel-art island city at dusk" width="100%" />
  </a>
</p>

<h1 align="center">Tectra Island</h1>

<p align="center">
  <b>The <a href="https://tectra-ng.com">tectra</a> Angular UI kit as a tiny pixel-art city you can sail around and drive.</b><br />
  Rendered live with three.js. Every control on top of it is a tectra component.
</p>

<p align="center">
  <a href="https://island.tectra-ng.com"><b>▶ Play it live</b></a>
  &nbsp;·&nbsp;
  <a href="https://tectra-ng.com">tectra docs</a>
  &nbsp;·&nbsp;
  <a href="ARCHITECTURE.md">Architecture</a>
  &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

<p align="center">
  <a href="https://github.com/kulakovskyi/tectra-island/actions/workflows/ci.yml"><img src="https://github.com/kulakovskyi/tectra-island/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2560e4" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/Angular-22-dd0031?logo=angular&logoColor=white" alt="Angular 22" />
  <img src="https://img.shields.io/badge/three.js-r187-049ef4?logo=threedotjs&logoColor=white" alt="three.js r187" />
  <img src="https://img.shields.io/badge/Nx-24-143055?logo=nx&logoColor=white" alt="Nx 24" />
  <img src="https://img.shields.io/badge/deploy-Cloudflare-f38020?logo=cloudflare&logoColor=white" alt="Deployed on Cloudflare" />
</p>

---

## What is this

A landing page that behaves like a small video game. A low-resolution isometric island — downtown towers, a harbor with a cargo ship, a lighthouse, a monorail, a blimp, a night market full of neon — is rendered in real time and pixel-snapped, so it reads like hand-made pixel art. Scroll to sail from district to district while the sun goes down, or press <kbd>G</kbd> and drive.

Each district shows off one part of the kit, and the panels are built from the kit itself: the weather switch is a `tx-select-button`, the time of day is a `tx-slider`, the speedometer is a `tx-knob`, the toasts are `tx-toast`. Change the accent in the Night Market and both the interface and every neon sign in the city repaint.

## Screenshots

|                                                                  |                                                                    |
| ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Title screen](docs/media/title-screen.jpg)                     | ![The island at dusk](docs/media/island.jpg)                       |
| **Press start** — 8-bit title screen while the island builds     | **Tectra Island** — the whole city at golden hour                  |
| ![Downtown](docs/media/downtown.jpg)                             | ![Signal Tower](docs/media/signal-tower.jpg)                       |
| **Downtown** — tectra controls run the time, weather and traffic | **Signal Tower** — live telemetry of the page on a knob and meters |
| ![Harbor](docs/media/harbor.jpg)                                 | ![Night Market](docs/media/night-market.jpg)                       |
| **Harbor** — the editors, with a cargo ship and a crane          | **Night Market** — pick an accent, the neon follows                |
| ![Free roam](docs/media/drive.jpg)                               | ![Install](docs/media/install.jpg)                                 |
| **Free roam** — drive through light beams to find every district | **Lights out** — `ng add tectra-ng`                                |

## Features

- **Pixel pipeline** — the scene renders into a low-resolution target and is scaled up by a whole number, with depth and normal outlines, toon lighting, posterized colour and a camera snapped to the pixel grid, so nothing shimmers.
- **A living city** — traffic on loops, a monorail, a blimp with a banner, sailboats, a lighthouse sweep, blinking aircraft lights, an animated rooftop bar chart, fireflies, foam and sparkles on the water.
- **Sunset to night** — the tour moves the clock: golden hour, dusk, then lit windows, street lights and neon.
- **Weather** — clear, rain with lightning and thunder, or fog.
- **Free roam** — an arcade car with drifting, boost, headlights, five districts to discover, a GPS minimap and a see-through cutaway when buildings get in the way.
- **Crashes** — hit a car and it spins out, smokes and blinks its hazards, sparks fly and a comic `BONK!` lands on screen. Traffic brakes when you block its lane.
- **Chiptune** — arpeggios per district, an engine note, rain, thunder and a horn, all synthesized with the Web Audio API — no audio files.
- **3×5 bitmap font** — signs and screens in the city are drawn texel by texel, so they stay readable at pixel scale.
- **Works on phones** — swipe through the tour; on touch screens free roam gets on-screen pedals.
- **Adapts to the hardware** — pixel size drops by itself when the frame rate does.

## Controls

| Tour                                       |                                  |
| ------------------------------------------ | -------------------------------- |
| Scroll · swipe · <kbd>↑</kbd> <kbd>↓</kbd> | One district per step            |
| <kbd>Home</kbd> · <kbd>End</kbd>           | First · last district            |
| <kbd>G</kbd>                               | Take the wheel                   |
| <kbd>P</kbd>                               | Photo mode (hides the interface) |

| Free roam                                                    |                            |
| ------------------------------------------------------------ | -------------------------- |
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> · arrows | Drive                      |
| <kbd>Shift</kbd>                                             | Boost                      |
| <kbd>Space</kbd>                                             | Handbrake drift            |
| <kbd>C</kbd>                                                 | Zoom (city · wide · close) |
| <kbd>Q</kbd> · <kbd>E</kbd>                                  | Rotate the view by 90°     |
| <kbd>H</kbd>                                                 | Horn                       |
| <kbd>R</kbd>                                                 | Back on the road           |
| <kbd>Esc</kbd>                                               | Leave the car              |

## Getting started

Requires Node.js 22.12 or newer (24 recommended).

```bash
git clone https://github.com/kulakovskyi/tectra-island.git
cd tectra-island
npm install
npm start
```

Open http://127.0.0.1:4500.

| Script                    | What it does                                                               |
| ------------------------- | -------------------------------------------------------------------------- |
| `npm start`               | Dev server on port 4500                                                    |
| `npm run build`           | Production build into `dist/apps/land/browser`                             |
| `npm run lint`            | ESLint with module boundaries, Angular rules and Prettier on every project |
| `npm run check:structure` | Checks tags, barrels, folder layers and naming                             |
| `npm run check`           | All of the above                                                           |
| `npm run deploy`          | Deploys the last build to Cloudflare with Wrangler                         |

## How it is built

An Nx monorepo where the app is only a shell and everything else lives in small libraries:

- **`@land-engine/*`** — plain TypeScript on three.js: the pixel pipeline, the island, the sound, the runtime.
- **`@land-pages/*`** — Angular: a signal-based context service, the HUD, and the intro, tour and drive features. The shell loads the features lazily with `@defer`.

Module boundaries are enforced by ESLint tags (`type:` and `scope:`) and by a structure check. See [ARCHITECTURE.md](ARCHITECTURE.md) for the layers and rules.

Built with Angular 22 (zoneless, standalone, signals, OnPush), Nx 24, TypeScript 6, three.js r187, [tectra](https://tectra-ng.com) and Cloudflare Workers.

## Deployment

Every push to `main` runs CI. When the checks pass, the build is deployed to Cloudflare as a static-assets Worker on [island.tectra-ng.com](https://island.tectra-ng.com) — see [`wrangler.jsonc`](wrangler.jsonc) and [`.github/workflows/ci.yml`](.github/workflows/ci.yml). The deploy needs two repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## Credits

- [tectra](https://tectra-ng.com) — the Angular UI kit this island is made of.
- [three.js](https://threejs.org) — the 3D engine underneath.
- [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) and [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) by their project authors — both under the SIL Open Font License 1.1.

Third-party notices are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## License

[MIT](LICENSE) © Tectra contributors
