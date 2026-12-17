# Architecture

An Nx integrated monorepo. The app is only a shell; everything else lives in small libraries with one barrel each, tagged by **type** and **scope** and guarded by `@nx/enforce-module-boundaries` and `scripts/check-structure.mjs`.

```
apps/land                                   type:app      main.ts, app.component, app.config, app.routes, environments
libs/
  land-engine/                              three.js, no Angular
    core        @land-engine/core           type:util     engine types, random + easing functions, render layers
    pixel       @land-engine/pixel          type:util     pixel pipeline (low-res target, outlines, dithering), pixel textures, 3×5 font, island shape
    world       @land-engine/world          type:util     Island (terrain, city, harbor, lighthouse, monorail, blimp, traffic, beacons), voxel cars, shaders
    audio       @land-engine/audio          type:util     SoundDesk: chiptune arpeggios, engine, rain, thunder, horn
    runtime     @land-engine/runtime        type:util     CityEngine: loop, camera tour, pixel-snapped iso camera, driving, weather, telemetry
  land-pages/
    shared/tokens                @land-pages/shared/tokens                 type:shared  LAND_LINKS
    shared/app-core              @land-pages/shared/app-core               type:shared  provideLandCore(): router, tectra, icons, links
    world/shared/world-context   @land-pages/world/shared/world-context    type:shared  WorldContextService (signals, owns the engine), options data
    world/shared/hud             @land-pages/world/shared/hud              type:shared  topbar, minimap, settings modal
    world/features/intro         @land-pages/world/intro                   type:feature title screen
    world/features/tour          @land-pages/world/tour                    type:feature chapters, world controls, telemetry, code sample, theme picker
    world/features/drive         @land-pages/world/drive                   type:feature drive HUD, touch controls
    world/shell                  @land-pages/world/shell                   type:shell   WORLD_ROUTES + layout; loads features with @defer
```

## Dependency rules

| From    | May import                               |
| ------- | ---------------------------------------- |
| app     | shell, shared, ui, util                  |
| shell   | shell, feature, shared, ui, util         |
| feature | shared, ui, util — never another feature |
| shared  | shared, ui, util                         |
| util    | util                                     |

Scope `land` may import `land` and `shared`.

## Library rules

- One barrel per library: `src/index.ts` with one `export *` per file; aliases live in `tsconfig.base.json`.
- `src/lib/` holds only `modules/`, `modals/`, `services/`, `types/`, `data/`, `pipes/`, `providers/`, `directives/`, `routes/`, `tokens/`, `functions/`, `classes/`.
- Components: `modules/<name>/<name>.component.{ts,html,scss}`, standalone, OnPush, `templateUrl` + `styleUrl`, `input()` / `output()`, `inject()` in fields.
- Types only in `types/*.interface.ts`; constants and shaders in `data/*.data.ts`.
- State lives in services with signals. Page services are provided by the shell layout (`provideWorldContext()`), never `providedIn: 'root'`.
- Environment values reach libraries through tokens (`LAND_LINKS`), libraries never import the app.
- No comments in code or styles; JSDoc only on the public engine class.

## Checks

```bash
npm run check:structure   # scripts/check-structure.mjs
npm run lint              # nx run-many -t lint (module boundaries, Angular rules, Prettier)
npm run build             # nx build land
```
