# Campus Lore & Interactive Easter Eggs

HKIIT Cloud Guardians hides **8 HKDI & IVE (Lee Wai Lee) Campus Lore Easter Eggs** and **4 Playful Interactive Secret Easter Eggs** across its 36-floor real-scale campus (`web-game/gcp-world-data.js` and `web-game/app.js`). Every secret pairs real campus architecture, engineering trivia, or student life with a playful Google Cloud analogy and awards optional **Bonus XP** (or cosmetic/utility perks) persisted locally in your browser.

> **Total Bonus Rewards Available:** **+340 Bonus XP** (`8 × 25 XP` Lore Scrolls + `50 XP` Konami Code + `50 XP` Sky Escalator Run + `4 × 10 XP` Facility Mini-Animations), **+3 Deploy Tokens**, a toggleable **👑 Golden Cloud Architect Crown**, and on-demand **15s Espresso Overdrive Turbo Speed**!

---

## 1. The 8 Hidden Campus Lore Easter Eggs (`CAMPUS_LORE_EGGS`)

Scattered across iconic spots on the unified HKDI & IVE (Lee Wai Lee) campus are **8 sparkling golden `★` lore scrolls**. Step directly onto a scroll's tile—or click it to auto-walk and inspect—to collect it, trigger a chime and lore banner, and earn **`+25 Bonus XP`** per scroll (`+200 Bonus XP` total).

All 8 scrolls are tracked live inside **CloudDex (`M`) → `📘 GCP Concepts` → `🥚 Campus Lore Easter Eggs (X / 8)`**, and campus NPCs drop floor-specific clues (`getFloorLoreHint`) when you chat with them.

### Quick Reference Table

| # | Icon | ID | Floor / Scene | Tile `(col, row)` | Title (EN & ZH) | Bonus Reward |
| :-: | :-: | --- | --- | :-: | --- | --- |
| 1 | 📄 | `egg-floating-paper` | **G/F** (`cloudstarter`) | `(24, 42)` | **Floating White Sheet** · 飄浮半空的白紙 · Coldefy 建築傳奇 | `+25 Bonus XP` |
| 2 | 🌊 | `egg-mirror-bay` | **G/F** (`cloudstarter`) | `(8, 36)` | **Mirror Bay Geography** · 照鏡灣古今冷知識 · 調景嶺海灣 | `+25 Bonus XP` |
| 3 | 🚀 | `egg-sky-escalator` | **1/F** (`route1`) | `(16, 39)` | **Sky Escalator Legend** · 60 米空中天梯傳說 · 直飛七樓平台 | `+25 Bonus XP` |
| 4 | 🧭 | `egg-floor-maze` | **2/F** (`floor_2f`) | `(72, 29)` | **Two-Building Floor-Offset Maze** · 兩棟大樓樓層錯位迷宮 · 建築巧思 | `+25 Bonus XP` |
| 5 | 🏆 | `egg-worldskills-lab` | **3/F IVE · LW332** (`harbor`) | `(42, 24)` | **Cloud Champions Hub (LW332)** · HKIIT 雲端冠軍搖籃 · LW332 雲端創新應用中心 | `+25 Bonus XP` |
| 6 | ☕ | `egg-design-night-owl` | **7/F · D724 LRC** (`forest`) | `(44, 48)` | **LRC Espresso Cache** · 設計系不眠傳說 · D724 學習資源中心 | `+25 Bonus XP` + **15s Espresso Overdrive** |
| 7 | 🏙️ | `egg-four-towers` | **8/F** (`ridge`) | `(75, 38)` | **City in the Sky & Sunlit Lightwells** · 四柱空中之城與採光天井 · 8/F 空中平台 | `+25 Bonus XP` |
| 8 | 🎾 | `egg-rooftop-court` | **9/F** (`sanctuary`) | `(87, 36)` | **9/F Sky Secret Terrace** · 九樓空中秘境 · 網球場與天台燒烤場 | `+25 Bonus XP` |

### Detailed Lore & Cloud Analogies

1. **📄 Floating White Sheet** (`egg-floating-paper` — `cloudstarter` G/F at `(24, 42)`)
   - **Campus Lore:** French architectural studio Coldefy & Associés designed HKDI's iconic upper deck as a floating blank sheet of white paper resting lightly atop four glass towers—symbolizing boundless student creativity above an open, breezy plaza.
   - **Cloud Analogy:** A clean stateless application tier floating effortlessly across 4 independent GCP Zones (`a/b/c/d`).

2. **🌊 Mirror Bay Geography** (`egg-mirror-bay` — `cloudstarter` G/F at `(8, 36)`)
   - **Campus Lore:** Long before the MTR station and modern campus rose here, calm sheltered Tseung Kwan O waters earned this cove the poetic name *Mirror Bay* (`照鏡灣`) because its glassy surface reflected clouds and hills like a mirror.
   - **Cloud Analogy:** Crystal-clear visibility into every layer—just like **Cloud Monitoring** and **Cloud Trace** observability.

3. **🚀 Sky Escalator Legend** (`egg-sky-escalator` — `route1` 1/F at `(16, 39)`)
   - **Campus Lore:** One of Hong Kong's longest dramatic open-air escalator spans climbs in two stages from G/F Plaza to the 1/F Escalator Bridge and straight up to the 7/F Floating Tabletop. Student folklore says riding all 60 meters without looking down brings zero-downtime demos.
   - **Cloud Analogy:** Instant vertical lift from zero to peak elevation—just like **Cloud Run** autoscaling under burst traffic.

4. **🧭 Two-Building Floor-Offset Maze** (`egg-floor-maze` — `floor_2f` 2/F at `(72, 29)`)
   - **Campus Lore:** Because HKDI's tall design studios (`~4.3m`) and IVE Lee Wai Lee's classrooms (`~3.7m`) have different ceiling heights, the campus features M/F mezzanines, an IVE-only `6M/F` watchmaking floor, split-level 1/F decks (AB lower vs CD higher), and standalone `3/F–6/F` towers.
   - **Cloud Analogy:** Real-life **VPC Network Peering**—bridging two distinct networks cleanly via 5 designated Sky Link-Bridges.

5. **🏆 Cloud Champions Hub (LW332)** (`egg-worldskills-lab` — `harbor` 3/F at `(42, 24)`)
   - **Campus Lore:** Inside **LW332 Cloud Innovation Centre**'s signature cobalt-blue workstation pods, HKIIT students architect live Kubernetes clusters, serverless APIs, and hybrid VPCs while training for **WorldSkills Hong Kong Cloud Computing** competitions.
   - **Cloud Analogy:** Hands-on mastery of **GKE Autopilot**, **Cloud Build CI/CD**, and **Workload Identity Federation** in action.

6. **☕ LRC Espresso Cache** (`egg-design-night-owl` — `forest` 7/F at `(44, 48)`)
   - **Campus Lore:** Campus folklore jokes that during graduation exhibition season, **D724 Learning Resources Centre** stays powered by a steady pipeline of `B002` Pacific Coffee iced lattes and sketchbooks stacked taller than bookshelves.
   - **Cloud Analogy:** Ultra-low-latency caffeine delivery right next to your workload—the campus's finest human **Cloud CDN** edge cache.
   - **Special Bonus:** Collecting this scroll immediately triggers a **15s Espresso Overdrive Turbo Speed** boost (`16 px/frame`) with golden confetti!

7. **🏙️ City in the Sky & Sunlit Lightwells** (`egg-four-towers` — `ridge` 8/F at `(75, 38)`)
   - **Campus Lore:** HKDI's four structural towers (`A`, `B`, `C`, `D`) stand completely separated on `3/F–6/F` and `10/F`, while huge sculpted lightwells cut through the `7/F–8/F` Tabletop to pour natural daylight all the way down to Design Boulevard.
   - **Cloud analogy:** The four separate towers illustrate zonal isolation. The tower letters describe the campus, not literal zone names or a count of zones in the Hong Kong region.

8. **🎾 9/F Sky Secret Terrace** (`egg-rooftop-court` — `sanctuary` 9/F at `(87, 36)`)
   - **Campus Lore:** Tucked nine stories above Tseung Kwan O sits a breezy green rooftop garden, four symmetric HKDI sky pavilions, a tournament-grade tennis court (`LW998`), and a panoramic BBQ terrace—the ultimate post-lab celebration spot.
   - **Cloud Analogy:** The **Multi-Region Cloud Summit**—where **Vertex AI**, **Gemma**, and **Cloud Spanner** overlook the entire architecture.

---

## 2. The 4 Playful Interactive Secret Easter Eggs

Beyond the 8 collectible lore scrolls, four interactive gameplay secrets are wired directly into movement, input, NPC chat, and campus facilities in `web-game/app.js`. All particle bursts and floating animations automatically respect `prefers-reduced-motion`.

### 1. 👑 Classic Konami Code — Golden Cloud Architect Crown
- **Location:** Anywhere in the overworld (when no text input or modal is open).
- **Trigger:** Press the physical key sequence:
  `↑` `↑` `↓` `↓` `←` `→` `←` `→` `B` `A`
  (`ArrowUp, ArrowUp, ArrowDown, ArrowDown, ArrowLeft, ArrowRight, ArrowLeft, ArrowRight, KeyB, KeyA`).
- **First-Time Reward:** **`+3 Deploy Tokens`**, **`+50 Bonus XP`**, a 4-color Google Cloud confetti burst (`#4285F4`, `#EA4335`, `#FBBC05`, `#34A853`), and permanent unlock of the **👑 Golden Cloud Architect Crown** (bobbing crown above your head + rotating 4-color GCP aura ring beneath your feet).
- **Repeat Trigger:** Re-entering the Konami Code toggles the crown and aura on or off anytime with a celebratory confetti burst.
- **Persistence (`localStorage`):** `gcp_rpg_konami`, `gcp_rpg_cloud_balls`, `gcp_rpg_bonus_xp`.

### 2. ☕ Pacific Coffee Espresso Overdrive (`15s` Turbo Speed Boost)
- **Triggers (3 ways to activate):**
  1. Walk inside **`B002 Pacific Coffee`** on **G/F** (`cloudstarter`) — auto-triggers with a `20s` cooldown.
  2. Collect the **`egg-design-night-owl`** (`☕ LRC Espresso Cache`) lore scroll on **7/F** (`forest`, `(44, 48)`).
  3. Chat with the **Barista** NPC and ask about coffee (`espresso`, `coffee`, `latte`, `turbo`, `咖啡`, or `飲`).
- **Effect:** Activates **`15s` Espresso Overdrive** at **`16 px/frame`** (`3 frames/tile` — faster than both `6 px/frame` Walk and `12 px/frame` Running Shoes), accompanied by golden sprint dust puffs, amber/gold confetti, and a live **`☕ Turbo Xs`** countdown pill in the top HUD.
- **Persistence:** Session-only timed buff (no permanent `localStorage` flag required).

### 3. 🚀 Sky Escalator Zero-Downtime Rider (`G/F → 1/F → 7/F`)
- **Location:** HKDI's iconic 60-meter open-air Sky Escalator (`E` portals).
- **Trigger:** Ride the Sky Escalator continuously in two unbroken escalator hops—from **G/F** (`cloudstarter`) → **1/F** (`route1`) → **7/F** (`forest`)—without taking any lift or other portal in between.
- **First-Time Reward:** **🚀 SKY ESCALATOR CHAMPION!** celebration banner (*"Zero-downtime ride from G/F → 1/F → 7/F without looking down! +50 Bonus XP — true Cloud Run autoscaling!"*), **`+50 Bonus XP`**, and 4-color Google Cloud confetti.
- **Repeat Trigger:** Every subsequent unbroken `G/F → 1/F → 7/F` ride replays the confetti burst and completion banner.
- **Persistence (`localStorage`):** `gcp_rpg_escalator_champ`, `gcp_rpg_bonus_xp`.

### 4. 🏀 4 Playable Campus Facility Mini-Animations
Walking into—or clicking on—four signature campus venues plays a custom canvas mini-animation (`5s` per-facility cooldown) and awards **`+10 Bonus XP`** the first time you trigger each venue (`+40 Bonus XP` total):

| Facility | Floor / Scene | Room Code | Trigger | Canvas Animation & GCP Analogy | First-Time Reward |
| --- | --- | :-: | --- | --- | --- |
| **Basketball Court** | **1/F** (`route1`) | `C112` | Enter room or click room | Animated 3-pointer arc (`🏀 SWISH! ZERO-LATENCY SHOT!` — **Cloud CDN** edge delivery) | `+10 Bonus XP` |
| **Rooftop Tennis Court** | **9/F** (`sanctuary`) | `LW998` | Enter room or click room | Animated cross-court rally (`🎾 ACE! MULTI-REGION SERVE!` — **Cloud Load Balancing** sub-10ms ping) | `+10 Bonus XP` |
| **Rooftop BBQ Terrace** | **9/F** (`sanctuary`) | `BBQ` | Enter room or click room | Rising glowing embers across every grill tile (`🍖 SIZZLE! HOT COMPUTE READY!` — **Compute Engine** autoscale) | `+10 Bonus XP` |
| **Cloud Innovation Centre** | **3/F IVE** (`harbor`) | `LW332` | Enter room or click room | Expanding cobalt circuit pulse across the WorldSkills HK lab (`🏆 WORLDSKILLS HK CLOUD LAB ACTIVATED!` — **GKE**) | `+10 Bonus XP` |

- **Persistence (`localStorage`):** `gcp_rpg_fun_eggs` (object tracking `basketball`, `tennis`, `bbq`, `lw332`), `gcp_rpg_bonus_xp`.

---

## 3. `localStorage` Persistence Summary

All Easter egg progress is client-side cosmetic/bonus state stored cleanly in browser `localStorage` (it never alters server-side graded lab marks in Firestore):

| `localStorage` Key | Type | Purpose |
| --- | --- | --- |
| `gcp_rpg_lore_eggs` | JSON Object | Map of collected `CAMPUS_LORE_EGGS` IDs (`{ "egg-floating-paper": true, ... }`) |
| `gcp_rpg_konami` | `"true"` | Tracks permanent unlock of the Konami Cloud Architect Crown & initial bonus |
| `gcp_rpg_escalator_champ` | `"true"` | Tracks first-time completion of the `G/F → 1/F → 7/F` Sky Escalator run |
| `gcp_rpg_fun_eggs` | JSON Object | Map of discovered facility mini-animations (`basketball`, `tennis`, `bbq`, `lw332`) |
| `gcp_rpg_bonus_xp` | Number String | Cumulative client-side Bonus XP from lore scrolls, micro-quizzes, and Easter eggs |
| `gcp_rpg_cloud_balls` | Number String | Player's overworld Deploy Token count (backward-compatible `localStorage` key, incremented by `+3` on first Konami unlock) |

---

## 4. Strictly Apolitical & Lighthearted Content Policy

All campus lore, NPC dialogue, floor hints, and Easter eggs in HKIIT Cloud Guardians follow a **strictly apolitical and lighthearted educational policy**:

- **Allowed topics only:** HKDI & IVE (Lee Wai Lee) / HKIIT architecture (Coldefy's floating white sheet, four towers, sunlit lightwells, floor-height offsets), WorldSkills HK engineering & design studios, local Mirror Bay (`照鏡灣`) coastal geography, student everyday life (coffee, sketchbooks, sports, BBQ), and Google Cloud architecture analogies.
- **Zero politics or social incidents:** Political commentary, historical controversies, and social incidents are strictly excluded across all lore entries, floor hints, and NPC prompts.
- **Automated CI enforcement (`tests/scenes.test.mjs`):** Every pull request and push to `main` automatically runs `node --test tests/scenes.test.mjs`, which asserts:
  1. Exactly **8** valid `CAMPUS_LORE_EGGS` with unique IDs, positive XP rewards, and bilingual (`EN` + `ZH`) metadata.
  2. **Zero forbidden political or social-incident terms** across every `CAMPUS_LORE_EGGS` text field and all **36** `getFloorLoreHint()` strings.
  3. **100% walkability, non-overlap, and BFS reachability** from each floor's spawn tile—even with every solid corridor prop and indoor room furniture tile blocking movement.

---

*Want to explore the full 36-floor campus layout? See the [36-Floor Architectural Campus Blueprints](./campus-maps/README.md) or return to the [Main README](../README.md).*
