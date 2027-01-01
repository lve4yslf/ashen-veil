# Phase 8 Preview — Visual & Combat UX

## Character rendering

`src/render/SpriteAnimator.ts` defines a common 4×4 atlas contract and frame timing for idle, walk, attack, skill, dodge and hurt states. CanvasRenderer loads atlases asynchronously and falls back to the existing procedural renderer if an atlas is unavailable.

- Ashen Vanguard: directional 4×4 atlas (south, north, west, east rows).
- Veilstrider: directional 4×4 atlas (south, north, west, east rows).
- Thornweaver: action-row 4×4 atlas (idle, walk, attack, skill).
- Hollow Heir: hand-authored vector atlas with a pale mask, spectral cloak and violet core.

The sprite sheets use local WebP with alpha; `CanvasRenderer` temporarily enables image smoothing only while drawing the detailed hand-painted sprite, preserving the existing crisp map rendering.

## Skill targeting

`src/engine/combat/skillTargeting.ts` provides a data-driven placement profile per character/skill and a global override:

- `smart`: use the skill's authored default (directional, ground, entity or self).
- `cursor`: route placeable non-mobility skills to the cursor; dash/line skills keep directional behavior.
- `directional`: use the cursor aim vector for non-self skills.
- `lock`: prefer the selected/nearest entity for non-self skills.

`ActionCombatController` resolves and clamps ground/entity target positions before applying damage/status. It returns `swingTargetPosition` so Canvas VFX can be drawn at the actual impact point.

Confirm Cast is a presentation/input state in GameApp: skill press arms the cast, preview follows the pointer, left-click confirms, and Escape cancels. Quick Cast remains the default.

## HUD anchors

- Vitality: fixed upper-left, always enabled.
- Character name/level/XP: below Vitality, optional.
- FPS and tile position: fixed upper-right, independently optional.
- Boss health: fixed top-center, visible only for Boss encounters.
- Skill dock: bottom-center, fixed regardless of whether Hollow Heir's T slot is present.

HUD visibility preferences remain in localStorage and do not alter run saves.

## Map node contrast

Map nodes now use distinct dark palettes and icons: Current (gold diamond), Available (moss green/arrow), Cleared (deep green/check) and Locked (charcoal/lock). Text contrast no longer depends on pale backgrounds.

## Verification notes

- Strict app/source TypeScript check passed with a temporary Vitest declaration shim because this build environment's npm installation was incomplete.
- 15 Node runtime integration assertions passed for cursor placement, range clamping, default/override targeting and atlas frame bounds.
- HTML ID/asset path scan found no missing DOM references and no missing static asset references (one template-literal skill SVG path is generated dynamically by character selection).
- Official `npm run verify`, Vitest CLI and Vite production build remain unverified because `npm ci` timed out and left partial `node_modules`.

### Coverage / remaining art work

All four playable characters now use dedicated sprite atlases: directional 4×4 sheets for Vanguard and Veilstrider, action-row sheets for Thornweaver and a hand-authored 4×4 vector sheet for Hollow Heir. This is a first usable animation pass, not a final 8-direction, multi-weapon frame library. The defeat state currently holds the last atlas pose rather than playing a dedicated multi-frame death sequence.
