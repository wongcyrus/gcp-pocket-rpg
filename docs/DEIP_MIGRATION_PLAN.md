# De-IP Migration Plan: HKIIT Cloud Guardians

**Target Brand:** `HKIIT Cloud Guardians`  
**Goal:** Eliminate all third-party Nintendo / The Pokémon Company / FireRed IP (trademarks, species names, ball capture mechanic, tilesets, and monster sprites) while preserving 100% compatibility with the GCP Cloud Workflows grader, Firebase/Terraform backend, ADK task packs (`game_manifest.json` IDs `1..386`), Gemma 4 WebGPU AI Tutor, and the 36-floor HKDI & IVE (Lee Wai Lee) campus.

---

## Phase 1 — Code, Branding, Capture Mechanic & Overworld Tiles (Immediate)

1. **Text, Names & Branding**
   - Rebrand `GCP Pocket Monster RPG` / `GCP Pocket RPG` → **HKIIT Cloud Guardians** across `web-game/index.html`, `web-game/admin.html`, `web-game/app.js`, `web-game/local-ai.js`, `web-game/sound-engine.js`, `README.md`, `NOTICE.md`, `docs/`, `scripts/`, `src/`, `terraform/`, and `tests/`.
   - Replace `POKEMON_NAMES` in `web-game/pokemon-names.js` (keeping `getPokemonName` export alias if needed for backward compatibility, or updating imports cleanly) with 100% original **Cloud Guardian** names (IDs `1..386` mapped to original cloud/cyber/elemental guardian names).
   - Replace canon Pokémon names and moves in `web-game/buddy-catalog.js` with original Cloud Guardian partner fighters and cloud-themed signature moves.
   - Replace `CloudBall` / `BALLS` / `PokeBall` references in UI text with **Deploy Token** (`TOKENS`) / **Cloud Scanner** terminology.

2. **Patent-Safe Capture Mechanic**
   - Replace `web-game/assets/items/poke-ball.png`, `great-ball.png`, `ultra-ball.png` with original pixel-art **Deploy Token** icons (Standard, Pro, Enterprise tiers — or keep filenames/paths aliased while using original `token-standard.png`, `token-pro.png`, `token-enterprise.png` + updated references).
   - Replace the throwing-ball arc animation in `web-game/styles.css` & `web-game/app.js` with a **Provision Beam / Cloud Scanner Sync** animation (a glowing GCP-blue/cyan scanner pulse and certification lock-on).

3. **Overworld Tiles & Character Sprites (`web-game/assets/firered/`)**
   - Generate 100% original 32x32 pixel-art tilesets (`outdoor.png`, `flowers.png`, `house.png`, `center.png`, `mart.png`) matching the exact tile coordinates expected by `TILE_SRC_OUT` and `BUILDING_BODY` in `web-game/app.js`.
   - Generate 100% original 4x4 RPG character sprite sheets for `web-game/assets/firered/characters/` (`player.png`, `prof.png`, `leader.png`, `rival.png`, `scout.png`, `nurse.png`, `hiker.png`, and the 6 `student_*.png` variants).

---

## Phase 2 — Original Cloud Guardian Sprites (Batch Generation)

- Replace `web-game/assets/monsters/` (front + back sprites) and `web-game/assets/artwork/` with original Cloud/Elemental Guardian pixel art & illustrations.
- **Tier-mapped shortcut:** Generate 30–60 distinct original Cloud Guardian sprites mapped across the 6 BST power tiers (`0..5`) in `scripts/sync_game_manifest.py`, keeping existing numeric IDs (`1..386`) in `game_manifest.json` so zero task packs or grader code break.

---

## Phase 3 — Public Cleanup & Redeploy

- Clean `NOTICE.md` once all third-party sprite/tile assets are replaced.
- Scrub old `firered/`, `monsters/`, and `artwork/` blobs from Git history (`git filter-repo` or fresh public repo).
- Redeploy Firebase Hosting (`scripts/deploy_firebase_hosting.py`).
- Update external YouTube titles/thumbnails (`e6G1h-YtfO0`, `cOU2Y6K7hd4`), Dev.to article titles/covers, and GitHub repository name.
