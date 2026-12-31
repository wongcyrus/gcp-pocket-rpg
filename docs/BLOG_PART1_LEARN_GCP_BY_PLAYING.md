---
title: "Part 1: Learn Google Cloud by Playing a Pocket Monster RPG (36-Floor Campus, 101 GCP Flashcards & On-Device Gemma 4)"
published: false
description: "Why learning Google Cloud through playable consequences beats passive tutorials: a real-scale 36-floor, 256-room HKDI & IVE (LWL) / HKIIT campus, 101 GCP flashcards, 24 micro-quiz kiosks, 4-trial live pytest battles, and off-thread Gemma 4 E2B AI."
series: "GCP Pocket Monster RPG & Autonomous Google ADK Lab Generator"
cover_image: https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/cover_gcp_pocket_rpg.jpg
tags: googlecloud, gcp, gamedev, gde
---

<!-- Dev.to Publishing Note: Select the "Google Developer Experts" organization before publishing. -->

{% youtube e6G1h-YtfO0 %}

> **Series Overview**:
> - **Part 1 (this post)**: *Learn Google Cloud by Playing a Pocket Monster RPG* — the gamified learning experience, 36-floor real-scale HKDI & IVE (Lee Wai Lee) Campus / HKIIT, Living GCP Architecture World, 11 Cloud Arcade mini-games, 4-trial capture battles, off-thread Gemma 4 E2B AI Tutor & 96 NPCs, campus Easter eggs, and classroom Exam Mode.
> - **Part 2**: *Inside GCP Pocket Monster RPG* — durable Cloud Workflows grading, hardened Firebase Hosting/Identity Platform, off-thread Classic Web Worker Gemma 4 E2B WebGPU, data-driven 36-floor collision & blueprint verification, and zero-key Cross-Project IAM.
> - **Part 3**: *Why We Built a 4-Loop GCP Learning Exercise Generator* — how tasks are autonomously created with Google ADK, fresh session isolation, and the 5-phase stateful grader lifecycle.
> - **Part 4**: *Inside Google ADK* — `BaseAgent` multi-agent graph streaming, native `SkillToolset` (`21` skills), `after_model_callback` FinOps, and Lean MCP (zero Terraform Docker).
> - **Part 5**: *One Complete `$0.26` Cycle End-to-End* — real prompts, all 16 output artifacts, and live `SkillToolset` benchmarks.

## TL;DR

- **36-Floor, 256-Room Real-Scale Campus:** Explore a 2.5D pixel-art recreation of **HKDI & IVE (Lee Wai Lee) / HKIIT** (`6` unified `112×78` floors + `30` independent `76×54` towers/wings, `59` 4-way directional lifts, `5` animated GCP sky bridges, and real **3D Marzipano virtual lab tours** inside `LW332` Cloud Innovation Centre, `B004` Multimedia Entertainment Studio, and `C822` Interactive Media Studio).
- **Living Google Cloud Architecture World:** Every floor maps to a GCP Architecture Domain (`Towers A/B/C/D = GCP Zones a/b/c/d`), packed with **101 collectible GCP Concept Flashcards**, **24 interactive GCP Scenario Micro-Quiz Kiosks**, **36 holographic SVG landmarks**, **Dynamic Floor-Habitat & Room-Spread CloudMon Spawning**, and **96 campus NPCs**.
- **Real GCP labs, real consequences (`187+` live-verified tasks):** Connect a throwaway sandbox project in 3 zero-key Cloud Shell steps, sprint across campus with **Running Shoes (`Shift` / `R`)**, battle with any starter or caught CloudMon, and pass live `pytest` verification within 4 trials.
- **11 Playable Cloud Arcade Mini-Games (`22` Walk-Up Stations):** Practice fast cloud reflexes with **8 GCP Drills** (VPC Firewall, GKE Stacker, IAM Inspector, BigQuery Optimizer, LB Router, KMS Vault, Pub/Sub Wiring, Terraform Plan Audit) and **3 Campus Breaks** (Rooftop Hoops, Swim Sprint, Canteen Rush) directly from arcade cabinets across 7 floors or the HUD Arcade Hub.
- **Zero-penalty, off-thread AI:** On-device **Gemma 4 E2B** runs in a dedicated WebGPU Web Worker (`0% XP` penalty, `$0` cloud LLM cost, 47–60 FPS UI) powering both the **AI Tutor** and always-different `TOP_P` greetings across all 96 NPCs.
- **Classroom-ready economics:** Roughly `~$15 / month` (`~$0.15 / student`) for 100 active students, with opt-in **Exam Mode** for graded sessions.

![TL;DR Infographic showing GCP regions, 6 BST power tiers, 4-trial battle loop, 3 help modes, and classroom stats](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/tldr_part1_learn_gcp_rpg.jpg)
<figcaption>Part 1 at a glance — core gameplay loop, Canon BST power tiers, 3 help modes, and 100-student classroom cost.</figcaption>

Passive cloud tutorials tell you what button to click, and five minutes later you forget why it mattered. **GCP Pocket Monster RPG** flips that script: every wild encounter across a 36-floor Pokémon FireRed-style 2.5D campus is a live Google Cloud engineering problem running in your own isolated sandbox project—complete with real consequences when your configuration is wrong.

> [!IMPORTANT]
> **Built for Education Grants & Event Sandboxes:** Connect only a dedicated, throwaway sandbox project funded by **Google Cloud Education Grants** (faculty teaching credits—typically up to `$50` per student and `$100` for instructors, no student credit card required) or **community event credits** (**GDG DevFests**, **Cloud Study Jams**, **Buildathons**, **hackathons**). Never connect a production or personal-billing project.

![GCP Pocket Monster RPG Gameplay Loop showing explore, battle, fix in GCP, verify, and catch phases](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/gameplay_loop_gcp_rpg.jpg)
<figcaption>Core player journey from spawning on G/F Plaza to catching wild CloudMon in live GCP sandboxes.</figcaption>

***

## Explore a Real-Scale 36-Floor, 256-Room Campus (`HKDI & IVE Lee Wai Lee / HKIIT`)

Earlier prototypes used six flat inland RPG maps (`50×38` tiles). We rebuilt the entire world into a faithful, real-scale **36-floor, 256-room** 2.5D pixel-art twin of our home campus in Tseung Kwan O—**HKDI & IVE (Lee Wai Lee) / Hong Kong Institute of Information Technology (HKIIT)**—where architectural geography directly teaches Google Cloud topology:

- **6 Unified Cross-Building Floors (`112×78` tiles):** `G/F Plaza`, `1/F Podium`, `2/F 2A·2B ↔ LW2`, `7/F Tabletop`, `8/F Tabletop`, and `9/F Roof`—connecting HKDI's four glass towers (`A, B, C, D`) with IVE (Lee Wai Lee) across **5 animated GCP Sky Bridges**.
- **30 Independent Towers & Wings (`76×54` tiles):** `24` standalone HKDI tower & mezzanine floors (`M/F`, `2C–6D`, `10A–10D`) + `6` independent IVE (LWL) wings (`M/F`, `LW3–LW6M`). Because `3/F–6/F` towers stand completely separated, **`Towers A/B/C/D` naturally mirror isolated GCP Availability Zones (`us-central1-a/b/c/d`)**!
- **59 Single 4-Way Directional Lifts & Sky Escalator:** Real vertical elevator shafts with 3D alignment across floors, position-aware two-building lift isolation (zero accidental HKDI ↔ IVE teleports), and HKDI's famous 60m open-air **Sky Escalator** (`G/F → 1/F → 7/F`).
- **Real 3D Marzipano Virtual Lab Tours Inside the Game:** Walk into HKIIT's real specialized labs—**`LW332` Cloud Innovation Centre (`雲端創新應用中心`)**, **`C822` Interactive Media Studio (`互動媒體工作室`)**, and **`B004` Multimedia Entertainment Studio (`多媒體娛樂工作室`)**—and launch official embeddable **360° Marzipano real-world lab tours** directly from the landmark modal (paired with a one-click fullscreen link).

![Unified 6 Connected Campus Floors blueprint showing G/F, 1/F, 2/F, 7/F, 8/F, and 9/F across HKDI Towers A-D and IVE Lee Wai Lee](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/campus-maps/OVERVIEW_UNIFIED_6_FLOORS.png)
<figcaption>All 6 unified 112×78 cross-building floors exported directly from web-game/scenes.js — browse all 36 blueprints in docs/campus-maps/.</figcaption>

> [!TIP]
> Browse all 36 architectural floor blueprints and the 13-floor Official Source-vs-Game Overlay Atlas in [`docs/campus-maps/README.md`](https://github.com/wongcyrus/gcp-pocket-rpg/blob/main/docs/campus-maps/README.md).

***

## A Living Google Cloud Architecture World

Every floor, bridge, kiosk, and room is wired into a cohesive **Living Google Cloud Architecture World** (`web-game/gcp-world-data.js`) so students absorb real GCP design patterns simply by walking between classes:

| Unified Floor | Google Cloud Architecture Domain | Animated Sky-Bridge Data Conduit | Highlight Campus & Lab Landmarks |
| :--- | :--- | :--- | :--- |
| **G/F Plaza (`cloudstarter`)** | Ingress & Edge Networking | Open Edge Courtyard · Anycast Ingress | MTR Exit A2, HKDI Gallery (`D001`), Pacific Coffee (`B002`), **B004 Multimedia Entertainment Studio** (360° Tour) |
| **1/F Podium (`route1`)** | Serverless & Event-Driven Architecture | **Pub/Sub & Eventarc Stream** | Sky Escalator Bridge, `D114` Swimming Pool, `C112` Basketball Court, Student Affairs (`A111`) |
| **2/F North & LW2 (`floor_2f`)** | VPC & Hybrid Networking | **VPC Network Peering (`hkdi-vpc ↔ ive-lwl-vpc`)** | `LW214` Optical Shop, `LW216` Ceramic Kiln, `B217/B218` Digital VFX & Screening |
| **3/F–6M/F Towers & LW Wings** | Compute, Containers, CI/CD & Cloud Core | Standalone Zonal Towers (`A/B/C/D`) + IVE Wing | **`LW332` Cloud Innovation Centre** (WorldSkills HK cobalt-blue pods + 360° Tour), `LW6M65–66` Watchmaking |
| **7/F Tabletop (`forest`)** | Data, Analytics & Security | **Private Service Connect & IAM Trust** | `D724` Learning Resources Centre (LRC), Sunlit Lightwells, `LW776–782` Jewellery Wing |
| **8/F Tabletop (`ridge`)** | Observability, SRE & HKIIT Cloud Core | **Cloud Telemetry & SRE Pipeline** | `B817` Server Room, **`C822` Interactive Media Studio** (360° Tour), `LW896–897` HKIIT MIT HQ |
| **9/F Roof (`sanctuary`)** | AI & Multi-Region Summit | **Global Multi-Region Sync** | Rooftop Garden, 4 Sky Pavilions, `LW998` Tennis Court, Panoramic BBQ Terrace |

What makes the campus feel alive as you explore:

- **101 Collectible GCP Concept Flashcards + CloudDex `📘 GCP Concepts` Tab:** Glowing architecture pickups tucked inside real labs, studios, and corridors unlock bite-sized exam-grade GCP cards—permanently tracked in CloudDex alongside your caught CloudMon.
- **24 Interactive GCP Scenario Micro-Quiz Kiosks:** Walk up to glowing architecture kiosks across the floors to answer rapid-fire multiple-choice GCP scenario questions for instant Bonus XP without even launching Terraform.
- **36 Holographic Official GCP SVG Landmarks:** Press `Space` or click any holographic landmark to read real architecture field notes tied to that room's engineering role.
- **Dynamic Floor-Habitat & Room-Spread CloudMon Spawning:** Wild CloudMon no longer clump around a single spawn tile—they dynamically inhabit matching floor domains and spread across real indoor rooms, tracked live by the **Room-Aware `NEARBY RADAR`** and **CloudDex habitat pills** so you always know which floor and room holds the CloudMon you need next.
- **Running Shoes (`Shift` / `R`) & Smooth Navigation:** Move with IME-safe `WASD`/Arrows, click-to-walk BFS pathfinding, or toggle **`2×` Running Shoes** (`Shift`, `R`, or the HUD button) to zip across 112-tile corridors.
- **96 Campus NPCs Powered by On-Device Gemma 4 E2B:** Professors, lab technicians, baristas, and fellow students across all 36 floors greet you with **always-different `SamplerType.TOP_P` dialogue** grounded in their exact room and role, using **physical-proximity chat** that automatically closes as you walk away.

***

## Canon Pokémon Power Ranking (Weaker Near Spawn, Stronger Across Higher Floors)

Nobody wants to walk out of G/F Plaza and immediately hit a multi-service debugging boss—or fight a `Lv.16` Onix just to create a single storage bucket. Every CloudMon species, level, CP, and habitat tier is ranked strictly across **6 Canon Pokémon Base Stat Total (BST) Power Tiers** matched to GCP task complexity:

| Power Tier | GCP Task Level | Canon Pokémon Examples (by BST) | Level & Habitat Spread |
| :--- | :--- | :--- | :--- |
| **Tier 0 (GCP 101 Starters)** | 1-resource `create` (e.g., *Cloud Storage Bucket*, *Docker Repo*, *Pub/Sub Topic*, *Secret*) | **Caterpie** (195), **Pidgey** (251), **Rattata** (253), **Togepi** (245) | **`Lv.3–6`** · *Right beside you on G/F Plaza!* |
| **Tier 1 (Basic Create)** | Beginner `create` | **Bulbasaur, Charmander, Squirtle, Pikachu, Eevee, Growlithe** (290–350) | `Lv.8–14` · Lower podium & entry labs |
| **Tier 2 (Mid Modify)** | Beginner `modify` | **Ivysaur, Charmeleon, Wartortle, Kadabra, Haunter, Dragonair** (385–425) | `Lv.16–22` · Networking & tower workshops |
| **Tier 3 (Strong Debug)** | Beginner `debug` / Inter `create` | **Raichu, Scizor, Vaporeon, Jolteon, Gardevoir** (465–525) | `Lv.24–34` · Mid-tower labs & LW332 Cloud Hub |
| **Tier 4 (Elite)** | Inter `modify`/`debug` / Adv `create` | **Charizard, Gengar, Gyarados, Dragonite, Tyranitar, Metagross** (525–600) | `Lv.40–52` · 7/F & 8/F Tabletop & Server Core |
| **Tier 5 (Boss Legendaries)** | Advanced `modify`/`debug` | **Articuno, Zapdos, Moltres, Mewtwo, Lugia, Rayquaza** (580–680) | `Lv.60–75` · *9/F Roof & 10/F Sky Pavilions* |

Catching CloudMon across campus domains unlocks hexagonal **GCP Domain Badges** in CloudDex, and completing every task unlocks the printable **GCP Cloud Champion Certificate**. Because task-to-monster assignments live in a decoupled `game_manifest.json` inside each task pack (not hardcoded in the game), our private curriculum pack already scales to **`187+` live-verified GCP tasks**—and instructors can offer multiple numbered packs (`game01`, `game02`, `game03`, …) right from the HUD **`GAME`** switcher without ever breaking existing students' CloudDex progress.

***

## The 4-Trial Partner Battle & Capture Loop

1. **One-Time Zero-Key Cloud Shell Setup (Live-Verified):** Connect your dedicated sandbox GCP project in 3 steps—paste the auto-filled `gcloud` IAM commands into **Google Cloud Shell** (`Open Cloud Shell ↗`, no JSON keys required) and click **Verify & Connect Project**. The backend live-tests Cloud Resource Manager v3 permissions (`roles/editor` + `roles/resourcemanager.projectIamAdmin`) before saving so typos or missing roles are caught immediately ([watch setup walkthrough →](https://youtu.be/o308qUcSZ5Y)).
2. **Pick Your Partner & Meet the Matchup:** Walk into a wild CloudMon and the **Partner Picker** opens first—choose from 8 unlocked starters (Pikachu, Bulbasaur, Charmander, Squirtle, Eevee, Treecko, Torchic, Mudkip), milestone unlocks (Charizard, Blastoise, Venusaur, Gengar, Gardevoir, Dragonite, Mewtwo, Rayquaza), **or any CloudMon you've already caught!** Once selected, your partner delivers an off-thread **Gemma 4** battle cry (with an instant monster-specific fallback line).
3. **Check Waiting Times First, Then Prepare GCP Lab:** Before clicking `1. Prepare GCP Lab`, every battle card displays **per-phase ETA pills** (`Setup` / `Solve` / `Verify` / `Cleanup`) plus a **long-running lab notice** for slower tasks (e.g., Firestore/Workflows) so you can safely close and skip for later with zero penalty. Once started, follow the 4-step student bar with a live elapsed timer (`1. Prepare Lab → 2. Solve in GCP → 3. Verify & Catch → 4. Cleanup`), and jump straight to the exact GCP Console pages via 1-click deep links.
4. **Attack with Canon Moves → Catch on Pass (with Elemental Audio):** Click **`2. Use Thunderbolt!`** (or `Flamethrower`, `Hydro Pump`, `Vine Whip`, `Shadow Ball`, `Psychic`, `Hyper Beam` — matching your partner's type VFX and synthesized Web Audio move SFX, controllable anytime with the 3-state **`🔊 All` / `🔔 SFX` / `🔇 Mute`** HUD toggle; audio **auto-mutes and suspends whenever you Alt-Tab or click into Cloud Console** and resumes when you return!). No ball is thrown during combat:
    - **If `pytest` fails:** the wild CloudMon **counter-attacks** back (`-25 HP` up to **4 trials**), and the spacious **`📋 Log & Flow`** tab displays the live step-by-step execution flow, extracted root-cause error summary, one-click log copy, and **`✨ Ask AI Tutor Why It Failed`**.
    - **If `pytest` passes:** *now* the **CloudBall** (`poke-ball`, `great-ball`, or `ultra-ball` by difficulty) flies in an arc, shrinks the CloudMon inside, wobbles 3 times, awards full XP, and immediately unlocks that CloudMon to fight as your partner!

![4-Trial Partner Battle and Live GCP Grading Loop diagram](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/diagram_part1_battle_loop_gcp.jpg)
<figcaption>4-trial partner battle loop: pass to catch with a CloudBall, or diagnose failures with Log & Flow + Gemma 4 at 0% XP penalty.</figcaption>

***

## Challenge Mode vs. Detailed Guide vs. ✨ AI Tutor (Free)

- **Challenge Mode (`100% XP`)**: Solve the mission from the problem brief alone.
- **Unlock Detailed Guide (`-50% XP`)**: Reveal step-by-step instructions if you want a walkthrough.
- **✨ AI Tutor (Free, `0% XP` Penalty)**: Powered by **on-device Gemma 4 E2B** running off the main thread in a WebGPU Web Worker—click `Explain this GCP concept` or `Why did my last check fail?` for plain-English guidance grounded in the Challenge Brief (and the Detailed Guide *only* after unlock) without spoiling the solution, freezing the canvas, costing XP, or incurring a single cent of cloud LLM API spend.

And for instructors running graded assessments, **opt-in Exam Mode** (`exam_mode = true`) bypasses overworld exploration and opens CloudDex directly so students can launch graded tasks immediately—while the entire serverless grading platform runs for roughly **`~$15 / month` (`~$0.15 / student`)** across 100 active students.

***

## Campus Folklore & Secret Easter Eggs

Exploring all 36 floors rewards curious learners with lighthearted architectural trivia and playful secrets (all strictly focused on campus architecture, engineering, geography, and Google Cloud analogies—see the full guide in [`docs/EASTER_EGGS.md`](https://github.com/wongcyrus/gcp-pocket-rpg/blob/main/docs/EASTER_EGGS.md)):

- **8 Hidden HKDI & IVE Architectural Lore Eggs (`+25 Bonus XP` each):** Tracked right inside CloudDex → `📘 GCP Concepts` → `🥚 Campus Lore Easter Eggs (X / 8)`:
    - 📄 *Floating White Sheet* (Coldefy's cantilevered HKDI upper deck as a stateless app tier above 4 GCP Zones)
    - 🌊 *Mirror Bay Geography* (Tseung Kwan O's historic `照鏡灣` calm cove as Cloud Monitoring observability)
    - 🚀 *60m Sky Escalator Legend* (`G/F → 1/F → 7/F` open-air span as Cloud Run vertical autoscaling)
    - 🧭 *Two-Building Floor-Offset Maze* (HKDI `4.3m` studios vs. IVE `3.7m` classrooms bridged like VPC Network Peering)
    - 🏆 *Cloud Champions Hub (`LW332`)* (HKIIT's cobalt-blue WorldSkills HK Cloud Computing training lab)
    - ☕ *LRC Espresso Cache (`D724`)* (late-night exhibition lattes as a campus Cloud CDN edge cache)
    - 🏙️ *City in the Sky & Sunlit Lightwells (`8/F`)* (physical Zonal Isolation across Towers `A/B/C/D`)
    - 🎾 *9/F Sky Secret Terrace (`LW998`)* (rooftop tennis court & BBQ terrace as the Multi-Region Cloud Summit)
- **👑 Konami Code (`↑ ↑ ↓ ↓ ← → ← → B A`):** Unleashes 4-color Google Cloud confetti, awards `+3 CloudBalls` and `+50 Bonus XP`, and unlocks a toggleable golden crown + 4-color aura.
- **☕ Pacific Coffee Espresso Turbo:** Grab an espresso boost (`G/F B002` / `7/F D724` lore / chatting with the Barista) for 15 seconds of `2.5×` turbo sprint with a golden steam trail and live HUD countdown.
- **🚀 Sky Escalator Zero-Downtime Rider (`G/F → 1/F → 7/F`):** Ride the entire 60m escalator span to trigger a Cloud Run autoscale rainbow burst and `+50 Bonus XP`.
- **🏀🎾🍖🏆 Playable Facility Mini-Animations:** Shoot a hoop at `1/F C112` Basketball Court, volley on `9/F LW998` Rooftop Tennis Court, spark sizzling embers at the `9/F` BBQ Terrace, or activate a cobalt-blue WorldSkills circuit ripple inside `3/F LW332` Cloud Innovation Centre!

***

## Watch the Full Showcase, Setup & Live Gameplay Demos

### 1. Full 6-Minute Showcase (English · 粵語 Cantonese · 國語 Mandarin Audio Tracks)

{% youtube e6G1h-YtfO0 %}

> **[Watch Full Showcase on YouTube → `https://youtu.be/e6G1h-YtfO0`](https://youtu.be/e6G1h-YtfO0)** — Complete tour of **HKDI & IVE (Lee Wai Lee) Campus**, real `404` failure → on-device **Gemma 4 AI Tutor** (`0% XP` penalty) & Detailed Guide (`-50% XP`) → live Google Cloud Console fix → `1 passed` CloudBall Catch & Auto-Cleanup, `LW332` 360° 3D Lab Tour, all **11 Cloud Arcade mini-games**, and the **Pure Google ADK 6-Agent Task Factory** (`187+` live-verified labs). *(Use the YouTube ⚙️ gear menu → **Audio track** to switch between English, Cantonese, and Mandarin!)*

### 2. Setup & Connect Your Google Cloud Project (Cloud Shell + IAM)

{% youtube o308qUcSZ5Y %}

> **[Watch Setup Video on YouTube → `https://youtu.be/o308qUcSZ5Y`](https://youtu.be/o308qUcSZ5Y)** — Step-by-step zero-key onboarding using Google Cloud Shell and cross-project IAM verification.

### 3. Quick Live Battle Clip (1m 12s)

{% youtube cOU2Y6K7hd4 %}

> **[Watch Quick Battle Clip on YouTube → `https://youtu.be/cOU2Y6K7hd4`](https://youtu.be/cOU2Y6K7hd4)** *(sped up from 5m 07s of real GCP grading)* — Partner Picker (`Caterpie` vs wild `Pidgey`), live Trial 1 `404` failure decoded by on-device **Gemma 4**, Trial 2 pass + catch animation, full sanitized `Execution Flow`, and evolved partners unlocking.

***

## Live Gameplay Walkthrough (Real GCP Capture)

| Branded Sign-In (`GCP Pocket RPG` + `IT114115 HKIIT`) | Overworld Exploration (Tier 0 Starters Nearby) |
| :--- | :--- |
| ![Live Sign-In](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_01_signin.png) | ![Live Overworld](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_02_overworld.png) |

| Pick Your Partner (Starters + Unlocked Fighters) | Live Failure Path (`Log & Flow` + `404` Error) |
| :--- | :--- |
| ![Partner Picker](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_03_partner_picker.png) | ![Live Failure Log & Flow](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_04_battle_fail_log.png) |

| On-Device Gemma 4 Reading the Real `404` Error | Trial 2 Passed, Cleaned Up & Caterpie Unlocked! |
| :--- | :--- |
| ![Gemma 4 AI Tutor](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_05_ai_tutor_404.png) | ![Caterpie Unlocked](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_07_caterpie_unlocked.png) |

| Instructor Admin Console (`/admin.html`, Fail-Closed Gate) |
| :---: |
| ![Instructor Admin Sign-In](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_08_admin_signin.png) |

***

**Source code:** [github.com/wongcyrus/gcp-pocket-rpg](https://github.com/wongcyrus/gcp-pocket-rpg) (original engine/infrastructure under MIT; third-party Pokémon/Google Cloud asset attributions & non-affiliation notices in [`NOTICE.md`](https://github.com/wongcyrus/gcp-pocket-rpg/blob/main/NOTICE.md)).

*Next in Part 2: How do we run off-thread Gemma 4 E2B WebGPU at 60 FPS, verify a 36-floor / 2,475-solid-tile campus automatically, and safely grade live student GCP projects for `~$0.15 / student / month` without JSON keys or leaking Firebase secrets on GitHub?*

#gde #GoogleDeveloperExperts
