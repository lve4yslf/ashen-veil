# Changelog — Ashen Veil

All notable changes to **Ashen Veil** are documented in this file.

## [0.11.0] — Persistent Inventory & Story-based Party System (Specification 1)

### Persistent Account Progression
- Migrated the meta profile to version 2 with account-wide Gold, shared inventory, inventory capacity, unlocked characters, active party and per-character progress.
- Claimed loot now moves directly into the permanent shared inventory; full-capacity rewards remain pending until the player makes room.
- Character equipment is stored independently per character. A UID can exist only once across shared inventory and all character equipment.
- Gold, XP and level persist after defeat, checkpoint reset and new expeditions. RunState inventory/equipment/gold/xp remain compatibility mirrors while MetaProgression is the source of truth.
- Replaced the old Secure upgrade with Fortune's Gaze (+3% magic find per rank); Wayfarer's Harness increases shared capacity from 60 to 120 slots.
- Restored old Secure-rank costs as Veil Shards during migration (ranks 1–3 refund 20/52/100 Shards).

### Save Migration
- Added MetaProgression v1 → v2 migration from the legacy IndexedDB and localStorage keys.
- Merges v1 stash, prepared relics and active-run inventory with UID de-duplication; moves active-run equipment and character XP/level into the persistent character profile.
- Supplies starter weapons for newly migrated recruits and preserves previously unlocked characters. Veteran profiles with at least three recorded boss defeats keep the complete roster.
- Preserves already-earned character unlock events as seen so migrated veteran profiles do not replay unlock rewards.
- Keeps `active-run` and `meta-profile` writes serialized through the shared save queue and the same IndexedDB transaction when saving an expedition. Completed runs with an unfinished story/reward screen remain resumable after reload.

### Story Roster & Tag-team Combat
- New profiles begin with Ashen Vanguard only. Veilstrider, Thornweaver and Hollow Heir join through data-driven post-boss story events after Biomes I, II and III.
- Added StoryModalView and pending/seen story event persistence; recruits receive a starter weapon and join the party automatically while a slot is available.
- Added character switching with keys 1–4 and Party Dock portraits/HP/down states. Manual swaps have a 1.2s cooldown; automatic tag-out on a downed character grants a 1s safety window.
- Defeat occurs only when every active party member is down. Checkpoint reset restores the party and keeps all account assets, Gold, XP and levels.
- Rest rooms fully heal living party members and revive fallen members at 50% HP. Active characters receive 100% XP; reserves receive 50%.
- Skill cooldowns are not reset by tag swaps; transient target/guard input is cleared to prevent stale actions carrying to the incoming character.

### UI Integration
- Rebuilt Inventory around per-character equipment tabs and the account-wide shared inventory with filtering, sorting and stat comparison.
- Updated Veil Sanctum to show permanent upgrades, shared vault and party roster; removed Secure/Prepared Relic actions from the active flow.
- Added story-unlock states to character selection and a persistent Party Dock during gameplay.
- Kept the v0.10.0 Dark Fantasy UI redesign, six biomes, Endless Rift, combat targeting and all existing content.

### Verification
- Strict TypeScript check passed for app and test source using a temporary Vitest declaration shim because npm dependencies were incomplete.
- 17 independent runtime integration checks passed, including v1 migration, Shard refund, persistent assets after checkpoint reset, story unlock, swap cooldown, automatic tag-out, rest recovery, reserve XP and defeat only after the full active party is down.
- Static HTML/asset checks and ZIP integrity were run before packaging.
- Official Vitest CLI and Vite production build could not be run in this environment: npm installation timed out and left incomplete dependencies. Run `npm install` and `npm run verify` locally.

---

## [0.10.0] — UI Redesign: Dark Fantasy Action RPG (Specification 2)

### Implemented
- Split the title screen from Expedition Setup. The title now focuses on Continue, Begin/Choose Expedition, Sanctum and Settings; character and biome choices live on the setup screen.
- Rebuilt functional panels with the existing stone/parchment/header art, a consistent dark-fantasy palette, Cinzel/Inter/IBM Plex Mono typography tokens, clearer button states and reduced glass-style blur.
- Added anchored HUD regions: Vitality stays visible during gameplay; character details are optional; FPS and coordinates are independently positioned; Boss health remains top-centre; skill dock remains bottom-centre.
- Added a delayed health trail and a character portrait medallion to the Vitality frame.
- Reworked the Inventory into a three-column character overview / equipment / carried-pack layout, with rarity styling and item detail/stat comparison retained.
- Added tab navigation for Sanctum and Settings, including arrow-key/Home/End tab switching and ARIA tab semantics.
- Reworked map node contrast and Current / Available / Cleared / Locked state symbols, route contrast, and room icon presentation.
- Replaced the mismatched toolbar pictograms with purpose-drawn Map and Inventory SVG icons.
- Raised small functional UI text to an 11px minimum on gameplay panels and menus; added reduced-motion handling for selected UI animations.
- Updated package/menu version to 0.10.0.

### Scope decisions and deferred dependencies
- Inventory remains run-scoped and the Sanctum still uses `stash` plus `preparedItems`. The permanent shared inventory from Specification 1 is not simulated in this build.
- All four currently playable characters remain selectable. Story-locked character unlocks and Party Dock are deferred until the story/party data model exists.
- The existing room-choice/event flow is styled as an RPG panel, but no new story-event trigger or character-unlock dialogue is fabricated.
- The new layout keeps current combat, save, biome, rewards and defeat semantics unchanged.
- Font files are still loaded from the existing Google Fonts CSS import; Georgia/system fallbacks remain available offline. Fonts have not been redistributed inside the project.

### Verification
- App/source strict TypeScript check passed using a temporary config with project-equivalent strict flags and no test-file inclusion.
- Static HTML scan: 115 unique IDs; all 104 static `getElement(...)` references resolve.
- Static asset scan: 31 explicit `/assets/...` references resolve; generated skill-icon paths are dynamic and resolve from the existing skill catalog.
- CSS parsed successfully with PostCSS.
- Official `npm run verify`, Vitest and Vite production build could not be run: the available `node_modules` is incomplete after npm registry/install timeout.

---

## [0.9.5] — Phase 8 Preview: Visual & Combat UX

### Character Art & Animation
- Added a shared `SpriteAnimator`/4×4 atlas contract with idle, walk, attack, skill, dodge and hurt timing.
- Added original transparent sprite atlases for all four characters: raster sheets for Vanguard, Veilstrider and Thornweaver, plus a hand-authored vector atlas for Hollow Heir.
- Added character-specific skill impact forms and VFX palettes; ground/entity skill impacts animate at their resolved target position.

### Combat Targeting
- Added per-skill target placement defaults and global Smart, Cursor, Directional and Lock-selected-target modes.
- Ground/entity targets are clamped to skill range in the combat controller; cursor preview communicates placement and validity.
- Added Quick Cast and Confirm Cast. Confirm Cast previews the area/line, left-click confirms, and Escape cancels.
- Added targeting settings persisted separately in localStorage.

### HUD & Map Readability
- Re-anchored Vitality to upper-left and made it always visible.
- Moved FPS and Position into independent upper-right anchors; Character details remain optional below Vitality.
- Anchored Boss health at top-center and preserved the skill dock at bottom-center.
- Reworked map node color contrast and symbols for Current, Available, Cleared and Locked states.

### Verification
- App/source strict TypeScript check passed with a temporary Vitest declaration shim.
- 15 local runtime integration assertions passed for target resolution, range clamping and sprite atlas frame bounds.
- HTML ID and static asset scan passed; no missing DOM IDs or static assets.
- Official `npm run verify`, Vitest CLI and Vite build were not confirmed because `npm ci` timed out and left partial dependencies.

# Changelog — Ashen Veil

All notable changes to **Ashen Veil** are documented in this file.

## [0.11.0] — Persistent Inventory & Story-based Party System (Specification 1)

### Persistent Account Progression
- Migrated the meta profile to version 2 with account-wide Gold, shared inventory, inventory capacity, unlocked characters, active party and per-character progress.
- Claimed loot now moves directly into the permanent shared inventory; full-capacity rewards remain pending until the player makes room.
- Character equipment is stored independently per character. A UID can exist only once across shared inventory and all character equipment.
- Gold, XP and level persist after defeat, checkpoint reset and new expeditions. RunState inventory/equipment/gold/xp remain compatibility mirrors while MetaProgression is the source of truth.
- Replaced the old Secure upgrade with Fortune's Gaze (+3% magic find per rank); Wayfarer's Harness increases shared capacity from 60 to 120 slots.
- Restored old Secure-rank costs as Veil Shards during migration (ranks 1–3 refund 20/52/100 Shards).

### Save Migration
- Added MetaProgression v1 → v2 migration from the legacy IndexedDB and localStorage keys.
- Merges v1 stash, prepared relics and active-run inventory with UID de-duplication; moves active-run equipment and character XP/level into the persistent character profile.
- Supplies starter weapons for newly migrated recruits and preserves previously unlocked characters. Veteran profiles with at least three recorded boss defeats keep the complete roster.
- Preserves already-earned character unlock events as seen so migrated veteran profiles do not replay unlock rewards.
- Keeps `active-run` and `meta-profile` writes serialized through the shared save queue and the same IndexedDB transaction when saving an expedition. Completed runs with an unfinished story/reward screen remain resumable after reload.

### Story Roster & Tag-team Combat
- New profiles begin with Ashen Vanguard only. Veilstrider, Thornweaver and Hollow Heir join through data-driven post-boss story events after Biomes I, II and III.
- Added StoryModalView and pending/seen story event persistence; recruits receive a starter weapon and join the party automatically while a slot is available.
- Added character switching with keys 1–4 and Party Dock portraits/HP/down states. Manual swaps have a 1.2s cooldown; automatic tag-out on a downed character grants a 1s safety window.
- Defeat occurs only when every active party member is down. Checkpoint reset restores the party and keeps all account assets, Gold, XP and levels.
- Rest rooms fully heal living party members and revive fallen members at 50% HP. Active characters receive 100% XP; reserves receive 50%.
- Skill cooldowns are not reset by tag swaps; transient target/guard input is cleared to prevent stale actions carrying to the incoming character.

### UI Integration
- Rebuilt Inventory around per-character equipment tabs and the account-wide shared inventory with filtering, sorting and stat comparison.
- Updated Veil Sanctum to show permanent upgrades, shared vault and party roster; removed Secure/Prepared Relic actions from the active flow.
- Added story-unlock states to character selection and a persistent Party Dock during gameplay.
- Kept the v0.10.0 Dark Fantasy UI redesign, six biomes, Endless Rift, combat targeting and all existing content.

### Verification
- Strict TypeScript check passed for app and test source using a temporary Vitest declaration shim because npm dependencies were incomplete.
- 17 independent runtime integration checks passed, including v1 migration, Shard refund, persistent assets after checkpoint reset, story unlock, swap cooldown, automatic tag-out, rest recovery, reserve XP and defeat only after the full active party is down.
- Static HTML/asset checks and ZIP integrity were run before packaging.
- Official Vitest CLI and Vite production build could not be run in this environment: npm installation timed out and left incomplete dependencies. Run `npm install` and `npm run verify` locally.

---

## [0.8.0] — Phase 6: World Expansion (Playable Biomes II–III)

### World Content
- Added playable **The Iron Highlands** and **The Drowned Hollows**, each with its own deterministic biome map theme and environmental terrain.
- Added sequential Boss-gated biome unlocks: The Hollow Warden opens Iron Highlands; The Iron Colossus opens Drowned Hollows. Unlock state persists in the meta profile.
- Added biome selection cards to the title screen; selected biome is remembered locally while Continue always resumes the active saved expedition.
- Added themed room labels, map headers, reward titles, Rest-room naming, and victory copy.

### Combat and Environment
- Added three normal enemy definitions, one Elite and one Boss for each new biome: Slagbound Sentry, Shardwing Harrier, Giltvein Brute, Ferrum Ravager, The Iron Colossus; Drowned Acolyte, Mireling, Wisp Eel, Chapel Dredger, The Bell Below.
- Added scorched-slag and bog encounter hazards, shallow-water and bog movement penalties, traversable reeds, and blocked shale/deep-water tiles.
- Added data-driven arc, line and circle telegraph shapes; Ferrum Ravager and ranged drowned enemies use line attacks, while both new Bosses use large area telegraphs.
- Added biome-specific Canvas enemy palettes and themed ground textures with procedural fallbacks.

### Items and Progression
- Added six Iron Highlands item bases and six Drowned Hollows item bases.
- Added biome-specific rarity weights, item-level floors, Tier 3 affixes and scaled Shard/Gold/XP rewards.
- Starter weapons and item levels now match the selected biome.
- Legacy v1 meta profiles without `unlockedBiomeIndices` migrate to Biome I without losing currency, rites, stash or prepared relics.

### Technical
- Added `WorldMap.biomeId` (optional for backwards compatibility) and validated the new terrain tile types in run saves.
- Preserved the original Verdant map seed behavior; new biome maps are deterministic per seed and biome.
- Removed obsolete turn-based combat source and test files from the active project.
- Updated package version and menu build label to `0.8.0`.

### Verification
- Strict TypeScript source check passed.
- Custom runtime harness passed 1,520 assertions, including 100 seeded path-connectivity checks per new biome, item/affix constraints, live boss-unlock progression and terrain hazards.
- Official Vitest and Vite production build were not run because npm dependency installation timed out in the build environment. Run `npm install` and `npm run verify` locally.

---

## [0.7.0] — Hoàn thiện Vertical Slice (Complete Basic Game Polish)

### Đã sửa lỗi (Bug Fixes)
- **`src/GameApp.ts` — Sửa lỗi `importSave()`**: Xóa dòng `this.canContinue = true;` ghi đè sai sau `state.run.status === 'active'`, đồng thời cập nhật đúng trạng thái hiển thị/khóa của nút `Continue` và `Export` khi nạp bản lưu.
- **`src/GameApp.ts` — Sửa lỗi thông báo Toast bị kẹt**: Xóa `this.lastToast` khi toast tự ẩn sau 3.2 giây để các cảnh báo lặp lại (như không đủ vàng, đổi chế độ khi đang giao tranh) vẫn hiển thị bình thường.
- **`src/GameApp.ts` — Tối ưu hiệu năng `updateActionHud()`**: Chỉ cập nhật lại icon (`innerHTML`), `title` và `aria-label` của các ô kỹ năng khi đổi nhân vật (`characterId`), chấm dứt việc ghi lại DOM mỗi 80ms trong lúc giao tranh.
- **`src/store/gameStore.ts` — Sửa thông báo sự kiện `moss-blessing`**: Hiển thị đúng số vàng thực tế đã hiến tế (`Math.min(10, run.gold)`) thay vì luôn ghi cố định "10 gold was offered" khi người chơi có ít hơn 10 vàng.
- **Dọn dẹp file rác**: Xóa file tạm 0-byte `src/ui/views/SanctumView.ts.tmp`.

### Cải tiến Gameplay & Giao diện (UX / Complete-Game Polish)
- **HUD mặc định cho người chơi mới (`src/GameApp.ts`, `index.html`)**: Bật mặc định thanh Máu (`health: true`) và Thông tin nhân vật/Cấp độ/XP (`character: true`) thay vì ẩn hết như trước.
- **Hiển thị Vàng trực tiếp trên HUD (`index.html`, `src/GameApp.ts`, `src/styles.css`)**: Thêm dòng `GOLD` ngay trong khung HUD để người chơi luôn theo dõi được vàng hiện có mà không cần mở Túi đồ hay vào phòng Nghỉ.
- **Bật/Tắt Âm thanh SFX trong Settings (`index.html`, `src/GameApp.ts`)**: Thêm tùy chọn `Sound effects` (lưu trong `localStorage` qua khóa `ashen-veil.audio.v1`), kết nối trực tiếp với `GameAudio.setEnabled(...)`.
- **Nút kỹ năng có thể bấm chuột (`index.html`, `src/GameApp.ts`, `src/styles.css`)**: Chuyển các ô kỹ năng (`LMB`, `Q`, `E`, `R`, `T`, `SPACE`) từ `<div>` sang `<button type="button">` kèm hiệu ứng hover/active, hỗ trợ chơi bằng chuột/trackpad và tăng khả năng truy cập.
- **Phím `Esc` thông minh (`src/GameApp.ts`)**: Khi đang mở Map, Inventory, Veil Sanctum, Reward hoặc Choice overlay, nhấn `Esc` sẽ đóng panel hiện tại trước thay vì bật Settings chồng lên.
- **Hỗ trợ phím `Enter` khi Thất bại (`src/GameApp.ts`)**: Cho phép nhấn `Enter` trên nút `RETURN TO CHECKPOINT` (`#combat-retry`).
- **Cải thiện phòng Nghỉ & Thương nhân (`src/GameApp.ts`, `src/styles.css`)**: Vô hiệu hóa (`disabled`) nút mua Relic 55 G khi người chơi không đủ vàng hoặc đầy túi đồ, kèm ghi chú rõ ràng số vàng còn thiếu / túi đầy.
- **Cải thiện gợi ý ngữ cảnh (`updateInteractionPrompt`)**: Bổ sung hướng dẫn `APPROACH FOE TO ENGAGE` khi có quái trong phòng và `M / OPEN MAP TO ADVANCE` khi đã dọn xong phòng và còn đường đi tiếp.
- **Sửa nhãn thanh máu Boss (`index.html`, `src/GameApp.ts`)**: Hiển thị `BOSS PRESENCE` đúng khi đánh Boss thay vì luôn ghi cứng `ELITE PRESENCE`.
- **Đồng bộ phiên bản**: Cập nhật phiên bản lên `0.7.0` trong `package.json` và màn hình chính `index.html`.

### Hiệu ứng Hình ảnh & Âm thanh (Game Feel)
- **Âm thanh lên cấp (`src/audio/GameAudio.ts`, `src/GameApp.ts`)**: Thêm SFX `levelUp` dạng hợp âm đi lên và kích hoạt kèm banner vàng `✦ LEVEL XX` trên canvas + toast khi người chơi tăng cấp (không kích hoạt giả khi khôi phục save).
- **Vòng khiên Guard (`src/render/CanvasRenderer.ts`, `src/GameApp.ts`)**: Truyền trạng thái `guarding` sang renderer để vẽ vòng khiên sáng quanh nhân vật khi đang phòng thủ.
- **Biểu tượng hiệu ứng trạng thái trên quái (`src/render/CanvasRenderer.ts`)**: Vẽ các chấm màu trực quan phía trên thanh máu kẻ địch cho `poison`, `bleed`, `burn`, `corrosion`, `stun`.
- **Cảnh báo đòn đánh (Telegraph) rõ nét hơn (`src/render/CanvasRenderer.ts`)**: Tăng độ tương phản viền và độ phủ vùng đỏ khi kẻ địch chuẩn bị ra đòn.

### Kiểm tra tính toàn vẹn (Verification)
- Kiểm tra tĩnh toàn bộ **93 DOM IDs** được gọi trong `src/GameApp.ts` khớp 100% với `index.html`.
- Kiểm tra tĩnh toàn bộ **21 đường dẫn `/assets/...`** tồn tại đầy đủ trong `public/assets/...`.
- Kiểm tra cân bằng cú pháp ngoặc `{ }` trên tất cả file đã chỉnh sửa (`GameApp.ts`, `CanvasRenderer.ts`, `GameAudio.ts`, `gameStore.ts`, `styles.css`).
- **Lưu ý môi trường**: Môi trường sandbox không có quyền truy cập internet để chạy `npm install`, nên chưa chạy trực tiếp `vite build` / `vitest run`. Vui lòng chạy `npm run verify` trên máy của bạn sau khi ghi đè project.

---

## [0.6.5] — Phase 5.5: Stabilization & Polish

- Serialized active-run and meta-profile persistence through one save queue; split victory cleanup from pause-to-title behavior.
- Consolidated item validation and stat aggregation; removed the unused turn-based combat/AI path.
- Moved enemy combat profiles and Biome I encounter/reward configuration into data catalogs.
- Added real XP level-ups, a Gold merchant in Rest rooms, Tier 2 Elite/Boss item rewards, and item affixes that modify cooldowns, status stacks and Resonance gain.
- Reduced max-rank Sanctum cost from 875 to 743 Veil Shards; added retained-progress information to Defeat.
- Added detailed Vault cards, rarity filters and sorting.
- Added hit-stop, camera shake, hit flash, floating damage numbers, VFX particles, local SVG skill/effect assets and procedural Web Audio SFX.
- Split inventory, Sanctum and HUD rendering into view modules.

## [0.6.0] — Phase 5: Meta Progression

- Added The Veil Sanctum, Veil Shards, permanent rites, Relic Vault, prepared items, and persistent meta-profile saves.

## [0.5.0] — Phase 4: Character System

- Added four characters with distinct combat roles, skill kits, passives, and Hollow Heir Resonance.

## [0.4.0] — Phase 3: Real-time Action Combat

- Replaced turn-based combat with real-time movement, targeting, dodge, cooldowns, and enemy telegraphs.

## [0.3.0] — Phase 2: Biome I Vertical Slice

- Added map graph, inventory, equipment, item affixes, curses, boss rewards, save and checkpoint flow.
