# Contributing to Tectra Island

Thanks for wanting to make the island better — new districts, cars, weather, sounds and fixes are all welcome.

## Set up

```bash
git clone https://github.com/kulakovskyi/tectra-island.git
cd tectra-island
npm install
npm start
```

The dev server runs on http://127.0.0.1:4500. In development the engine is exposed as `window.landEngine` for poking around in the console.

## Before you open a pull request

```bash
npm run check
```

This runs the structure check, ESLint on every project (module boundaries, Angular rules, Prettier) and a production build. CI runs the same.

## How the code is organised

Read [ARCHITECTURE.md](ARCHITECTURE.md) first. In short:

- **`libs/land-engine/*`** — three.js code, no Angular. Put rendering, world building, sound and the game loop here.
- **`libs/land-pages/*`** — Angular. A feature never imports another feature; shared code goes into a `shared/` capability library.
- One barrel per library (`src/index.ts`), types only in `types/*.interface.ts`, constants and shaders in `data/*.data.ts`, components in `modules/<name>/<name>.component.{ts,html,scss}`.
- Signal inputs and outputs, `inject()` in fields, OnPush everywhere, no comments in code (JSDoc only on the public engine class).

## Pixel-art rules of thumb

- Textures use `NearestFilter` and should be drawn at about one texel per screen pixel at the zoom they are seen.
- Avoid anything that moves the camera by fractions of a pixel every frame; snap or settle instead.
- Text in the 3D world uses the 3×5 bitmap font in `@land-engine/pixel`.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org): `feat(world): add a ferry`, `fix(drive): keep the car on the pier`. Keep one topic per pull request and add a screenshot or a short clip for anything visual.

## Code of conduct

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
