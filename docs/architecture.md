# Architecture --- KL Meme Bullet Hell

> **Project type:** Browser-based top-down 2.5D bullet-hell game\
> **Working title:** KL Meme Mayhem\
> **Architecture status:** MVP implementation brief for Claude Code\
> **Primary target:** Desktop browsers; responsive controls can follow
> after the desktop vertical slice\
> **Visual modes:** Pixel 2.5D and Full 3D\
> **Core principle:** One game simulation, two interchangeable visual
> render modes.

------------------------------------------------------------------------

## 1. Vision and scope

Create a compact, replayable, meme-driven bullet-hell game that runs
entirely in the browser.

The default presentation is a voxel-like pixel 2.5D style inspired by
the visual direction of [Mecha Voxel /
不周](https://vagabondshun.itch.io/mecha-voxel). The game uses a
three-quarter top-down camera, small but tactically interesting arenas,
elevation, buildings, cover and dense but readable projectile patterns.

The game is primarily about internet memes and regional humour. Each
stage can draw from a different region's meme culture (for example
Malaysia / Southeast Asia, Japan, Korea or global internet culture).
Meme references should become gameplay mechanics, enemies, weapons, boss
phases, pickups and stage events---not just decorative images.

### 1.1 Visual modes

The MVP supports two modes:

1.  **Pixel 2.5D --- default**
    -   Real 3D geometry and a three-quarter top-down camera.
    -   Low-resolution render target.
    -   Nearest-neighbour upscaling for crisp pixels.
    -   Voxel / chunky geometry, restrained palette and pixel-friendly
        lighting.
2.  **Full 3D**
    -   Same world, geometry, transforms, animation states and gameplay.
    -   Native-resolution rendering, smoother materials, lighting,
        shadows and anti-aliasing.
    -   Optional higher-detail assets where available.

These are not separate games or separate simulations. They are two
render pipelines consuming the same world state.

**HD illustrated mode is explicitly out of scope for the MVP.** Do not
design or implement a third renderer yet.

### 1.2 Product pillars

-   **Readable chaos:** projectiles are visually distinct and attacks
    are telegraphed.
-   **Compact tactical maps:** small arenas with meaningful routes,
    elevation, cover and chokepoints.
-   **Meme-driven identity:** humour is integrated into enemy behaviour
    and game mechanics.
-   **Renderer independence:** changing visual mode never changes
    collision, damage, AI or level layout.
-   **Data-driven content:** adding a new stage or regional meme pack
    should not require rewriting core systems.

------------------------------------------------------------------------

## 2. Technical decisions

Use a web-native stack. Do not introduce Unity, Unreal or Godot for the
MVP.

  -----------------------------------------------------------------------
  Layer                   Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  App shell and UI        React + TypeScript      Menus, HUD, settings,
                                                  pause and results

  Build tooling           Vite                    Local development and
                                                  production build

  3D rendering            Three.js                Scene, camera,
                                                  geometry, materials,
                                                  render targets and
                                                  post-processing

  Game simulation         Plain TypeScript        Game loop, entities,
                                                  movement, combat, AI
                                                  and stage flow

  Collision               Custom lightweight      Circle, AABB, grid and
                          collision               height-aware checks

  UI state                Zustand (optional)      Menu and settings state
                                                  only

  Audio                   Howler.js or Web Audio  Music and sound effects
                          API                     

  Tests                   Vitest + Playwright     Unit tests and browser
                                                  smoke tests

  Deployment              Vercel or Cloudflare    Static web deployment
                          Pages                   
  -----------------------------------------------------------------------

### 2.1 Why Three.js instead of a full game engine?

The game needs real-time 3D rendering, an orthographic camera,
render-target control and two presentation modes. It does not initially
need a full rigid-body physics engine, complex animation graph tooling,
multiplayer networking or a large-world streaming system.

Three.js is sufficient for the rendering requirements while keeping the
project browser-native and relatively lightweight.

### 2.2 Important implementation rules

-   React must not own the game loop.
-   Do not create a React component for every bullet, enemy or particle.
-   The simulation must not import Three.js or React.
-   Three.js must not be the source of truth for gameplay state.
-   Use a fixed timestep for simulation.
-   Start with simple entity structures; do not build a large generic
    ECS framework prematurely.
-   Do not add Rapier or another physics engine unless a demonstrated
    gameplay requirement justifies it.
-   No backend, login, database, multiplayer or live social-media
    scraping in the MVP.

------------------------------------------------------------------------

## 3. High-level architecture

``` text
React Application
├── App Shell
│   ├── Main Menu
│   ├── Stage Select
│   ├── Settings
│   ├── Pause / Results
│   └── Gameplay HUD
│
└── Game Host
    ├── Game Runtime (plain TypeScript)
    │   ├── Fixed Timestep Loop
    │   ├── World State
    │   ├── Entity Management
    │   ├── Input Actions
    │   ├── Player Controller
    │   ├── Enemy AI
    │   ├── Projectile System
    │   ├── Collision / Damage
    │   ├── Stage / Wave Director
    │   └── Pickups / Status Effects
    │
    ├── Renderer Manager
    │   ├── Pixel 2.5D Renderer
    │   └── Full 3D Renderer
    │
    ├── Content
    │   ├── Stage Definitions
    │   ├── Map / Terrain Data
    │   ├── Characters / Enemies / Bosses
    │   ├── Bullet Patterns
    │   ├── Meme Packs
    │   └── Audio / VFX
    │
    └── Platform Services
        ├── Input
        ├── Audio
        ├── Asset Loading
        ├── Save / Settings
        └── Debug Diagnostics
```

### 3.1 Dependency direction

-   `simulation` depends only on game-domain TypeScript modules.
-   `render` reads immutable render snapshots from `simulation`.
-   `content` defines data and asset references; it should not contain
    runtime rendering logic.
-   `ui` calls a small public API exposed by `GameHost`.
-   `GameHost` coordinates runtime, renderer, input and audio.

The simulation is authoritative. A renderer is a presentation adapter.

------------------------------------------------------------------------

## 4. World coordinates and camera

Use a 3D coordinate system:

-   `x`: horizontal map axis.
-   `y`: elevation.
-   `z`: depth / vertical map axis.

Gameplay movement primarily takes place on the XZ plane. The player's
actual floor height is resolved from terrain data.

Use an **orthographic camera** with a three-quarter top-down angle. This
provides stable aiming, consistent screen-space sizing and good
visibility of buildings and incoming projectiles.

The default camera should reveal enough vertical faces to communicate
elevation, while keeping the arena readable. Avoid a completely flat
overhead camera.

### 4.1 Suggested initial scale

These values are starting points for greyboxing, not fixed design
constraints:

-   Arena footprint: approximately 48 × 48 world units.
-   Logical terrain grid: 1 world unit per cell.
-   Player collision radius: approximately 0.4 world units.
-   Typical building footprint: 3--8 world units.
-   Keep the playable arena compact; use distant skyline and decorative
    buildings to imply a larger city.

### 4.2 Camera requirements

-   Keep the player and active combat area visible.
-   Use gentle camera follow with configurable smoothing.
-   Clamp camera movement to stage bounds.
-   Keep the skyline landmarks visible where possible.
-   Do not allow visual-mode changes to unexpectedly change camera
    framing.
-   Full 3D mode may support a limited orbit later, but free camera
    rotation is not required for the MVP.

------------------------------------------------------------------------

## 5. Rendering architecture

### 5.1 Shared scene and world state

Both renderers consume the same `RenderSnapshot` generated by the game
runtime.

A snapshot should contain only the information needed for presentation:

``` ts
export type RenderMode = "pixel" | "3d";

export interface RenderEntity {
  id: string;
  kind: string;
  position: { x: number; y: number; z: number };
  rotationY: number;
  scale: { x: number; y: number; z: number };
  animationState?: string;
  healthRatio?: number;
  visualId: string;
  flags?: string[];
}

export interface RenderSnapshot {
  tick: number;
  entities: RenderEntity[];
  effects: RenderEffect[];
  camera: CameraState;
  stageId: string;
}
```

The snapshot is read-only from the renderer's perspective. Rendering
must never mutate gameplay state.

### 5.2 Renderer contract

``` ts
export interface GameRenderer {
  readonly mode: RenderMode;

  mount(
    canvas: HTMLCanvasElement,
    assets: AssetRegistry
  ): Promise<void>;

  resize(
    width: number,
    height: number,
    pixelRatio: number
  ): void;

  render(snapshot: RenderSnapshot, alpha: number): void;

  setQuality(settings: GraphicsSettings): void;

  dispose(): void;
}
```

The renderer manager is responsible for creating, switching and
disposing renderers.

### 5.3 Pixel 2.5D pipeline

``` text
Shared World Snapshot
        ↓
Three.js Scene
        ↓
Low-resolution WebGL Render Target
        ↓
Nearest-neighbour Upscaling
        ↓
Pixel 2.5D Canvas Output
```

Implementation guidance:

-   Render the 3D scene to a deliberately low-resolution render target.
-   Use nearest-neighbour sampling when scaling to the display canvas.
-   Disable texture filtering that causes unintended blur in the pixel
    pass.
-   Use voxel-like or chunky geometry, simplified silhouettes and a
    restrained palette.
-   Use pixel-friendly lighting and shadows; avoid excessive
    post-processing.
-   Keep HUD and menu UI outside the low-resolution render pass so text
    remains crisp.
-   Make internal render resolution configurable for performance and
    visual tuning.

Do not rely only on a pixelation shader over detailed realistic assets.
Geometry, materials, texture scale and lighting must support the
intended pixel-art appearance.

### 5.4 Full 3D pipeline

``` text
Shared World Snapshot
        ↓
Three.js Scene
        ↓
Native-resolution Rendering
        ↓
Lighting / Shadows / Optional Post Processing
        ↓
Full 3D Canvas Output
```

Implementation guidance:

-   Use native-resolution rendering.
-   Enable suitable anti-aliasing where supported.
-   Use smoother materials and more detailed lighting.
-   Reuse the same geometry and animation where practical.
-   Allow higher-quality asset variants through the asset manifest.
-   Preserve the same gameplay visibility and hit feedback.

### 5.5 Switching render modes

Switching mode must not reset the game.

1.  Receive a user settings command.
2.  Keep the current simulation state unchanged.
3.  Dispose the previous renderer's GPU resources.
4.  Create and mount the requested renderer.
5.  Restore viewport and camera state.
6.  Render the current snapshot.
7.  Continue the simulation.

A short fade transition is acceptable. Do not keep two complete WebGL
renderers alive simultaneously unless profiling later proves it
necessary.

### 5.6 Asset variants

The same gameplay entity can have different visual assets:

``` ts
export interface VisualAssetSet {
  pixel: {
    model?: string;
    material?: string;
    texture?: string;
  };
  threeD: {
    model?: string;
    material?: string;
    texture?: string;
  };
}
```

If a mode-specific asset is missing, use a deliberate fallback and show
a development warning. Do not silently render broken assets.

------------------------------------------------------------------------

## 6. Game runtime and simulation

### 6.1 Fixed timestep

Use a fixed simulation timestep targeting 60 ticks per second. Rendering
can run at the browser's display refresh rate and interpolate between
simulation states.

``` ts
const FIXED_DELTA = 1 / 60;

let accumulator = 0;
let previousState: WorldState;
let currentState: WorldState;

function frame(frameDelta: number) {
  const safeDelta = Math.min(frameDelta, 0.1);
  accumulator += safeDelta;

  while (accumulator >= FIXED_DELTA) {
    previousState = currentState;
    simulate(currentState, FIXED_DELTA);
    accumulator -= FIXED_DELTA;
  }

  const alpha = accumulator / FIXED_DELTA;
  renderer.render(
    createRenderSnapshot(previousState, currentState),
    alpha
  );

  requestAnimationFrame(onFrame);
}
```

The actual implementation should handle pause, tab visibility and
disposal cleanly. Avoid huge catch-up loops after a tab becomes
inactive.

### 6.2 Entity model

Use simple entity records with focused components. A lightweight
ECS-like approach is acceptable, but do not create a generic framework
before gameplay needs it.

Possible components:

-   `Transform`
-   `Health`
-   `Movement`
-   `PlayerController`
-   `EnemyBrain`
-   `Collider`
-   `Elevation`
-   `Projectile`
-   `DamageDealer`
-   `StatusEffect`
-   `Visual`
-   `Lifetime`
-   `Pickup`
-   `Destructible`

### 6.3 Systems

-   Input System
-   Player Movement System
-   Enemy AI System
-   Projectile System
-   Collision System
-   Damage System
-   Status Effect System
-   Spawn / Wave System
-   Pickup System
-   Cleanup System

Use object pools for bullets, particles and other frequently created
temporary objects.

### 6.4 Input

Desktop MVP:

  Input            Action
  ---------------- -----------------
  WASD             Move
  Mouse            Aim
  Left click       Primary attack
  Space or Shift   Dash / dodge
  Q                Special ability
  Esc              Pause

Create an input abstraction that turns browser input into game actions.
Player logic should not directly depend on DOM keyboard or pointer
events.

Gamepad and touch controls can be added after the desktop vertical slice
is playable.

------------------------------------------------------------------------

## 7. Collision, terrain and elevation

Do not use a full rigid-body physics engine for the first version.
Bullet-hell gameplay primarily needs predictable and inexpensive
collision.

Start with:

-   Circle collision for player / enemy bodies.
-   Circle-circle collision for projectiles.
-   AABB or simple polygon collision for buildings and props.
-   Grid-based terrain queries.
-   Spatial hashing or a uniform grid if entity counts grow.

### 7.1 Terrain data

Separate visual geometry from gameplay terrain.

``` ts
export type TerrainType =
  | "road"
  | "sidewalk"
  | "grass"
  | "stairs"
  | "ramp"
  | "roof"
  | "indoor";

export interface SurfaceCell {
  walkable: boolean;
  floorHeight: number;
  terrainType: TerrainType;
  movementCost?: number;
  tags?: string[];
}
```

Map objects should separately define:

-   Visual geometry.
-   Movement collision.
-   Projectile blocking.
-   Navigation obstruction.
-   Elevation / floor information.
-   Interactions (if any).

A decorative mesh should not automatically become a collider.

### 7.2 Height rules

-   The player moves on the XZ plane while floor height is resolved from
    terrain.
-   Stairs and ramps connect walkable surfaces at different heights.
-   Roofs and raised platforms are separate walkable surfaces.
-   A player cannot climb a height change without a defined connection.
-   Buildings can block movement and/or projectiles according to
    authored collision data.
-   Projectile height or layer must be considered where attacks can pass
    over low obstacles.
-   Visual occlusion and gameplay collision must be tested separately.

For the MVP, use authored height layers and simple traversal rules. Do
not attempt full physical simulation of stairs, ramps or falling.

------------------------------------------------------------------------

## 8. Combat and bullet-hell design

The combat loop should be satisfying before meme content is introduced.

### 8.1 Player

The first playable character needs:

-   Responsive movement.
-   One primary weapon.
-   One dash with cooldown and a short invulnerability window.
-   One special ability.
-   Health and clear damage feedback.
-   Consistent hitbox behaviour.

### 8.2 Projectile rules

-   Separate visual projectile size from collision radius.
-   Give dangerous projectiles recognisable silhouettes.
-   Use consistent colours or visual language for projectile types.
-   Telegraph high-damage attacks.
-   Avoid spawning bullets directly on top of the player.
-   Use short spawn grace periods only where required for fairness.
-   Pool projectiles and effects.
-   Keep projectile updates independent from rendering.

### 8.3 Data-driven bullet patterns

``` ts
export interface BulletPatternDefinition {
  id: string;
  cooldown: number;
  telegraphDuration: number;
  projectileId: string;
  count: number;
  speed: number;
  spreadAngle: number;
  rotationSpeed?: number;
  aimedAtPlayer?: boolean;
  repeat?: number;
}
```

Patterns should support deterministic seeded randomness so a problematic
encounter can be reproduced and tested.

### 8.4 Initial patterns

Implement only a small set first:

1.  Radial burst.
2.  Aimed fan shot.
3.  Rotating spiral.

Tune speed, density and telegraph timing before adding more complex
patterns.

------------------------------------------------------------------------

## 9. Stage 01 --- Kuala Lumpur Urban District

### 9.1 Setting

The first arena is a fictionalised, compact Kuala Lumpur-inspired urban
district.

The distant skyline should feature two recognisable landmarks:

-   **Petronas Twin Towers**
-   **Kuala Lumpur Tower (Menara KL)**

These landmarks can be simplified background silhouettes. They do not
need to be explorable or physically accurate in the first stage. Their
purpose is to establish a recognisable KL identity.

The playable map is a small slice of the city. Distant buildings, roads,
skyline layers and haze imply a larger environment beyond the arena.

### 9.2 Arena zones

Include a few distinct tactical spaces:

1.  **Main road / plaza:** open space for early waves and boss patterns.
2.  **Shop-lot alley:** narrow lanes, corners and short cover.
3.  **Construction site:** barriers, scaffolding, ramps and raised
    platforms.
4.  **Parking structure / rooftop:** elevation, stairs or ramps and
    alternate routes.
5.  **Food-stall corner:** visual landmark, optional pickups and flavour
    details.
6.  **Elevated road boundary:** environmental backdrop or clearly marked
    hazard.

### 9.3 Conceptual layout

``` text
┌──────────────────────────────────────────┐
│       KL Skyline: Twin Towers + Menara KL│
│                                          │
│  [Shop lots]       [Parking / rooftop]   │
│  ┌─────────┐       ┌───────────────┐     │
│  │ alley   │───────│ upper level   │     │
│  └────┬────┘ ramp  └──────┬────────┘     │
│       │                  stairs           │
│  [Food stalls]     [Construction site]   │
│       │             barriers / scaffold   │
│       └────────┬─────────────────┘        │
│                │                          │
│          [Main road / plaza]              │
│           Boss / open lanes               │
└──────────────────────────────────────────┘
```

This is a blockout guide, not a final tile map. The map must be
playtested for navigation, kiting routes, line-of-sight fairness and
projectile readability.

### 9.4 Map data

Keep gameplay map data separate from Three.js meshes.

``` ts
export interface StageDefinition {
  id: string;
  name: string;
  region: string;
  bounds: {
    width: number;
    depth: number;
  };
  seed: number;
  terrain: SurfaceCell[][];
  objects: MapObjectDefinition[];
  spawnPoints: SpawnPoint[];
  waves: WaveDefinition[];
  background: BackgroundDefinition;
  memePackId: string;
}
```

Start with TypeScript or JSON map definitions. Do not build a custom map
editor for the MVP.

------------------------------------------------------------------------

## 10. Meme and regional content system

Meme content must be data-driven. Do not hard-code Malaysian jokes into
enemy AI or weapon systems.

A meme pack groups content for a region or theme:

``` ts
export interface MemePack {
  id: string;
  region: string;
  locales: string[];
  displayName: string;
  enemyIds: string[];
  bossIds: string[];
  weaponIds: string[];
  eventIds: string[];
  voiceLineIds: string[];
  references?: MemeReference[];
}

export interface MemeReference {
  id: string;
  title: string;
  sourceUrl?: string;
  creator?: string;
  licence?: string;
  attribution?: string;
  usageNotes?: string;
}
```

Meme content can appear as:

-   Enemies with distinct movement and attack patterns.
-   Bosses with multi-phase encounters.
-   Projectile designs and attack names.
-   Temporary pickups and buffs.
-   Stage events and environmental hazards.
-   Victory / defeat screens and short dialogue.

Potential future regional packs:

-   Malaysia / Southeast Asia.
-   Japan.
-   Korea.
-   US / global internet culture.
-   Community-created packs.

### 10.1 Rights and asset handling

Do not scrape Instagram, YouTube or other platforms at runtime. Do not
assume meme images, videos, characters, music, voices or creator
likenesses are free to reuse.

Prefer original parody-inspired artwork, commissioned assets,
permissively licensed content or material with explicit permission.
Track the source and licence status of every external asset in the asset
manifest.

------------------------------------------------------------------------

## 11. Stage and wave director

A stage contains waves. Each wave controls enemy groups, spawn timing,
stage events and completion conditions.

``` ts
export interface WaveDefinition {
  id: string;
  delayBeforeStart: number;
  spawns: SpawnGroup[];
  events?: StageEvent[];
  clearCondition:
    | "allEnemiesDefeated"
    | "surviveDuration"
    | "bossDefeated";
  reward?: RewardDefinition;
}
```

The Stage Director must:

-   Spawn enemies at valid points away from the player.
-   Prevent spawns inside blocked terrain.
-   Coordinate telegraphed arena hazards.
-   Avoid overlapping too many high-threat attacks.
-   Provide short breathing spaces between major waves.
-   Track stage completion and results.

For the first vertical slice, implement **three normal waves and one
boss encounter**. Do not build a full campaign yet.

------------------------------------------------------------------------

## 12. UI and user experience

### 12.1 Screens

-   Main Menu.
-   Stage Select (one stage initially).
-   Settings.
-   Gameplay HUD.
-   Pause Menu.
-   Stage Clear.
-   Game Over.

### 12.2 HUD

Display:

-   Player health.
-   Dash / skill cooldown.
-   Current wave.
-   Boss health when applicable.
-   Score or survival time.
-   Short objective prompt.

Keep HUD at native resolution in both visual modes.

### 12.3 Settings

-   Visual mode: Pixel 2.5D / Full 3D.
-   Render quality / internal pixel resolution.
-   Music volume.
-   SFX volume.
-   Screen shake.
-   Flash intensity / reduced flashes.
-   Reduced motion.
-   Fullscreen.
-   Control sensitivity.

Store settings locally. Do not let settings changes cause a stage
restart.

------------------------------------------------------------------------

## 13. Project structure

``` text
src/
├── app/
│   ├── App.tsx
│   └── state/
│
├── ui/
│   ├── menu/
│   ├── hud/
│   ├── settings/
│   └── components/
│
├── game/
│   ├── GameHost.ts
│   ├── GameRuntime.ts
│   ├── GameLoop.ts
│   ├── config/
│   ├── core/
│   │   ├── World.ts
│   │   ├── Entity.ts
│   │   ├── EventBus.ts
│   │   ├── Random.ts
│   │   └── types.ts
│   ├── simulation/
│   │   ├── components/
│   │   ├── systems/
│   │   ├── collision/
│   │   ├── navigation/
│   │   └── combat/
│   ├── input/
│   ├── stages/
│   ├── content/
│   ├── audio/
│   └── render/
│       ├── GameRenderer.ts
│       ├── RenderSnapshot.ts
│       ├── RenderModeManager.ts
│       ├── shared/
│       ├── pixel/
│       └── threeD/
│
├── assets/
│   ├── models/
│   ├── textures/
│   ├── sprites/
│   ├── audio/
│   └── manifest/
│
└── tests/
    ├── simulation/
    ├── content/
    └── e2e/
```

The structure may be adjusted to fit an existing repository. Do not
create empty folders for systems that do not exist yet.

------------------------------------------------------------------------

## 14. Performance and diagnostics

Target 60 FPS on a typical recent desktop browser.

-   Use object pools for bullets, particles and damage numbers.
-   Use instanced meshes for repeated geometry where appropriate.
-   Avoid per-frame React state updates.
-   Use simple collision primitives.
-   Add spatial partitioning if entity counts justify it.
-   Frustum-cull distant decoration.
-   Dispose geometries, materials, textures and render targets when
    changing renderers or unloading a stage.
-   Profile Pixel and Full 3D modes separately.
-   Add a debug overlay with FPS, frame time, simulation tick, player
    coordinates, active entities, active projectiles and draw calls.

Use a stress-test target of approximately 300--500 active projectiles as
a profiling scenario, not as a guaranteed performance claim.

------------------------------------------------------------------------

## 15. Save data

Use `localStorage` for settings and basic progression in the MVP.
Version the schema.

``` ts
export interface SaveDataV1 {
  version: 1;
  settings: {
    renderMode: RenderMode;
    musicVolume: number;
    sfxVolume: number;
    screenShake: boolean;
  };
  unlockedStages: string[];
  bestScores: Record<string, number>;
}
```

Add migrations when the schema changes. Never persist the complete world
state every frame.

------------------------------------------------------------------------

## 16. Testing strategy

### Simulation tests

-   Player cannot pass through walls or stage boundaries.
-   Stairs and ramps resolve the correct floor height.
-   Projectiles collide with valid targets and blockers.
-   Invulnerability frames prevent repeated damage.
-   Bullet patterns are deterministic for a fixed seed.
-   Waves complete under the correct conditions.
-   Enemies do not spawn inside blocked terrain or unsafe player
    proximity.

### Renderer tests

-   Both renderers can mount, resize, render and dispose.
-   Switching modes preserves the same entity IDs and world state.
-   Missing assets produce clear development warnings and safe
    fallbacks.
-   HUD remains crisp and aligned after resize and fullscreen changes.

### Browser smoke tests

-   Start a stage.
-   Move and aim.
-   Fire the primary weapon.
-   Take damage and use dash.
-   Pause and resume.
-   Switch Pixel / Full 3D during gameplay.
-   Resize the browser.
-   Complete a wave or trigger game over.

------------------------------------------------------------------------

## 17. Implementation roadmap

Build in vertical slices. Each milestone must produce something
playable.

### Milestone 0 --- Rendering and movement prototype

-   Initialise Vite, React, TypeScript and Three.js.
-   Create a GameHost and framework-agnostic simulation loop.
-   Add an orthographic three-quarter camera.
-   Create a small greybox urban arena.
-   Add a placeholder player and WASD movement.
-   Add basic wall collision.
-   Implement the Pixel 2.5D low-resolution render pipeline.
-   Add debug overlay with FPS and player coordinates.

**Exit criteria:** the player can move around a small 3D blockout in the
browser with stable rendering.

### Milestone 1 --- Combat sandbox

-   Add mouse aiming and one primary weapon.
-   Add projectile pooling and collision.
-   Add one enemy with one telegraphed pattern.
-   Add player health, damage feedback and dash.
-   Add combat debug information.

**Exit criteria:** a short combat encounter is understandable and fun
without meme content.

### Milestone 2 --- Full 3D renderer

-   Formalise renderer interface and render snapshots.
-   Implement native-resolution Full 3D mode.
-   Add renderer switching during a live encounter.
-   Confirm that switching mode does not reset the simulation.

**Exit criteria:** Pixel and Full 3D modes display the same gameplay
state and produce identical gameplay outcomes.

### Milestone 3 --- KL vertical slice

-   Build the compact KL-inspired map.
-   Add Twin Towers and Menara KL skyline silhouettes.
-   Add road, shop-lot alley, food-stall corner, construction site and
    one raised area.
-   Add stairs / ramps and height-aware collision.
-   Add three enemy waves and one boss.
-   Add a small Malaysian meme pack.

**Exit criteria:** one complete stage can be played from start to
finish.

### Milestone 4 --- Polish and release candidate

-   Balance bullet density, enemy health and movement.
-   Add music, sound, hit-stop and restrained camera shake.
-   Add menus, settings, save data and accessibility options.
-   Test desktop browsers and responsive layout.
-   Optimise and deploy the static build.

**Exit criteria:** reliable browser build with no critical gameplay or
renderer-switching bugs.

### Explicitly out of scope

-   HD illustrated renderer.
-   Multiplayer / co-op.
-   Online accounts and cloud saves.
-   Runtime social-media scraping.
-   User-generated content editor.
-   Procedural infinite maps.
-   Large open world.
-   Full rigid-body destruction simulation.
-   Multiple complete regional campaigns.

------------------------------------------------------------------------

## 18. Instructions for Claude Code

1.  Read this document before implementation.
2.  Inspect the existing repository before changing files. Preserve
    useful existing code and conventions.
3.  Implement one milestone at a time. Do not scaffold the entire game
    in one pass.
4.  Start with Milestone 0 only.
5.  Keep TypeScript strict. Avoid `any` unless there is a clear
    documented reason.
6.  Keep gameplay logic out of React components and Three.js render
    callbacks.
7.  Do not import Three.js from simulation modules.
8.  Do not implement the HD renderer.
9.  Do not introduce a full physics engine or elaborate ECS framework
    without a demonstrated need.
10. Keep asset paths in manifests rather than scattering string paths
    through gameplay code.
11. Use seeded randomness for reproducible stage behaviour where
    practical.
12. Add tests as collision, elevation, bullet and renderer systems are
    introduced.
13. Use placeholder primitives only for greyboxing; do not present them
    as final art.
14. Do not copy third-party code or art unless the source and licence
    explicitly permit it.
15. After each milestone, run type-check, tests and a browser smoke
    test. Clearly distinguish verified behaviour from assumptions.
16. Keep the implementation focused on a playable browser game, not a
    website mockup.

### First task

**Implement Milestone 0 only.**

Create the initial project and implement:

-   Vite + React + TypeScript setup.
-   A GameHost that owns the game runtime and renderer.
-   A plain TypeScript fixed-timestep simulation loop.
-   A Three.js renderer with an orthographic three-quarter camera.
-   A small greybox KL-inspired urban arena.
-   A controllable placeholder player using WASD.
-   Basic collision against walls / buildings.
-   Pixel 2.5D rendering using a low-resolution render target and
    nearest-neighbour upscaling.
-   A debug overlay showing FPS and player world coordinates.

Do not implement enemies, weapons, meme content, boss fights, save
progression or the Full 3D renderer in this first task.

The result must run locally in a browser and be playable with WASD. When
finished, report:

-   Architecture and key decisions.
-   Files created or modified.
-   Commands to install and run.
-   Tests and checks actually executed.
-   Known limitations and the next recommended milestone.

------------------------------------------------------------------------

## 19. Visual reference

-   [Mecha Voxel / 不周 ---
    itch.io](https://vagabondshun.itch.io/mecha-voxel)

Use this as a visual direction reference only. Verify the creator's
linked GitHub repository and its licence before considering any code
reuse. Do not assume the source is reusable simply because it is
publicly available.
