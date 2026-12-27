# Asset Notes — Phases 6–7

## Phase 6 terrain assets

- `public/assets/biomes/iron-highlands/*.webp`: generated dark-fantasy terrain textures cropped from a 4×4 source sheet.
- `public/assets/biomes/drowned-hollows/*.webp`: generated/regraded terrain textures from the Phase 6 content pass.
- `public/assets/biomes/drowned-hollows/*.svg`: hand-authored SVG tile art for shallow water, deep water, bog and reeds.

## Phase 7 terrain assets

- `public/assets/biomes/ember-crucible/*.webp`: generated volcanic/industrial terrain atlas crops, including basalt, ash, ember cracks, lava, obsidian and floor/wall textures.
- `public/assets/biomes/shattered-firmament/*.webp`: generated celestial/astral terrain atlas crops, including crystal, starstone, rift, void and floor/wall textures.
- `public/assets/biomes/veils-heart/*.webp`: color-graded variants of the astral atlas crops, shifted toward violet/indigo for the final biome.
- The tile textures were generated for this project and cropped/resized into local 128×128 WebP files. They are not copied from a commercial game or third-party asset pack.

## Rendering behavior

- Textures are loaded locally from `public/assets/biomes/` and rendered by the Canvas 2D renderer.
- Procedural Canvas fallback drawing remains available if a texture is missing or has not loaded yet.
- Existing Phase 5.5 VFX and skill-icon SVGs remain under `public/assets/effects/` and `public/assets/ui/skills/`.
- Existing character portrait and UI assets are retained unchanged.
