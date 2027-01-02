---
title: "Part 1: Learn Google Cloud on a Shared Campus, One Practical Lab at a Time"
published: false
description: "Meet a classmate on a 36-floor online campus, pair via contextual nearby Private chat, and earn marks across 4 real Firestore score paths—live GCP labs, 101 speak-once concepts, server-graded voice oral defense, and 16 graded GCP mini-games."
series: "HKIIT Cloud Guardians & Autonomous Google ADK Lab Generator"
cover_image: https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/cover_hkiit_cloud_guardians.jpg?v=2
tags: googlecloud, gcp, gamedev, gde
---

> 🎬 **Watch the Official Promotion Video — *[HKIIT Cloud Guardians | 36-Floor GCP RPG, Voice Oral Defense & 4-Layer Anti-Cheat](https://youtu.be/o6ftj8GZlwA)***

{% youtube o6ftj8GZlwA %}

> 📺 **Full Video Playlist:** [HKIIT Cloud Guardians — Official Demos & Google ADK Guides (All 14 Videos)](https://www.youtube.com/playlist?list=PLNSMDTV0RoT4)

> **Series Overview**:
> - **Part 1 (this post)**: *Learn Google Cloud by Playing a Cloud Guardians RPG* — the gamified learning experience, 36-floor real-scale HKDI & IVE (Lee Wai Lee) Campus / HKIIT, Living GCP Architecture World, Buddy Trails, **4 real Firestore DB score paths** (live GCP CloudMon labs with zero `???` masking, 101 speak-once GCP concepts, Voice-Only Oral Defense, and 16 graded GCP mini-games) + 3 hidden campus Easter eggs & 8 lore scrolls, 5 on-device Gemma 4 E2B WebGPU UX capabilities (Battle AI Tutor `0%` XP penalty, Live Battle Narrator, 203 Floor-Aware NPCs, Multi-Turn Trainer Stylist with `apply_trainer_look` tool calling, and 100% GCP Name Picker), `Solo mode` ↔ `Join campus` with contextual nearby `Private chat`, Trilingual UI switcher (`EN` | `繁體` | `简体`), and classroom Exam Mode.
> - **Part 2**: *Inside HKIIT Cloud Guardians* — why classmates meet over WebSockets (`Open`/`Close` campus toggle + `Solo mode` ↔ `Join campus`) while practical labs are graded through Cloud Workflows, plus Firebase admission, 4-path gradebook with Oral Round/Epoch rotation & live `💸 Gemini Spend`, up to **7-sheet `.xlsx`** gradebooks, 4-layer anti-cheat hardening, and 36-floor collision verification.
> - **Part 3**: *Why We Built a 6-Agent, 4-Loop GCP Learning Exercise Generator* — how hands-on Terraform/pytest tasks are autonomously created with Google ADK, fresh session isolation, and the 5-phase stateful grader lifecycle.
> - **Part 4**: *Inside Google ADK — 6-Agent BaseAgent Streaming, Native SkillToolset, FinOps & Lean MCP* — `BaseAgent` 6-agent graph streaming, native `SkillToolset` (`21` skills), `after_model_callback` FinOps, and Lean MCP (zero Terraform Docker).
> - **Part 5**: *One Complete `$0.26` Cycle & `$80` Scale-Up — 6-Agent Prompts, 16 Artifacts & 226 Verified Labs* — real prompts, all 16 output artifacts, and live `$80` (`93.7%` pass rate) scale-up benchmarks.
> - **Part 6**: *5 On-Device Gemma 4 E2B WebGPU UX Capabilities & 100% Server-Side Voice-Only Oral Defense (`gemini-decision-2`)* — Classic Web Worker OPFS architecture, multi-turn `preface.tools` (`apply_trainer_look`), `1,080` GCP-themed trainer names, and 100% server-side Voice-Only Trilingual Oral & Concept Grading via Vertex AI Decisions API (`gemini-decision-2`, `0` output tokens, `~$0.000044/call`) + `gemini-3.1-flash-lite` failover, SHA-256 voice hash anti-sharing, and live Teacher Oral Marks & Gemini Spend reports.
> - **Part 7**: *Gen-Question on Google ADK — 4-Agent Cyclic Oral Question Bank Generator with MCP & SkillToolset* — how `GcpOralQuestionWorkflowAgent` mines, grounds in official `cloud.google.com` docs via Developer Knowledge MCP + 21 ADK skills, localizes into spoken HK Cantonese (`zh-HK`), and calibrates 100-point oral rubrics.

## TL;DR

- **36-Floor, 258-Room Real-Scale Campus:** Explore a 2.5D pixel-art recreation of **HKDI & IVE (Lee Wai Lee) / HKIIT** (`6` unified `112×78` floors + `30` independent `76×54` towers/wings, `59` 4-way directional lifts, `5` animated GCP sky bridges, and real **3D Marzipano virtual lab tours** inside `LW332` Cloud Innovation Centre, `B004` Multimedia Entertainment Studio, and `C822` Interactive Media Studio).
- **4 Real Firestore DB Score Paths (+ Zero `???` CloudMon Masking):** Every assessed path persists verified marks in Firestore:
    1. **Live GCP CloudMon Labs (`marks`):** `187+`–`226` live-verified tasks across an unmasked zero-`???` CloudDex (all CloudMon visible & playable in any order, zero tier locks), solved in your own sandbox project via 3 zero-key Cloud Shell steps and 4-trial live `pytest` verification.
    2. **101 Speak-Once GCP Concepts (`concept_completions`):** Hunt collectible flashcards across all 36 floors with **Buddy Trails (`F`)** and speak each concept aloud once (validated against a server-only 101 concept catalog) to earn Firestore-backed concept marks.
    3. **Voice-Only Trilingual Oral Architecture Defense (`quiz_completions` + `gemini_usage`):** 24 campus kiosks + 35-service ADK bank (`🎤 粵語 zh-HK` | `🎤 English en-US` | `🎤 普通话 zh-TW`), typing/pasting blocked, zero answer keys in client JS, Round/Epoch rotation (`Round 1/2/3`), and **100% server-side grading** via Vertex AI Decisions API **`gemini-decision-2`** (`0` output tokens, `$0.10/1M` input, `~$0.000044/call`, live 24h-cached Cloud Billing Catalog API pricing) with **`gemini-3.1-flash-lite`** Preview failover, SHA-256 voice audio hash anti-sharing (`409 Conflict`), and a `$0.05/day` per-student spend circuit breaker.
    4. **16 Graded GCP Concept Mini-Games (`arcade_completions`):** 8 Core Infra/Data/Security + 8 Serverless/Storage/DB/Workflows/GenAI/SRE/Pairs/CDN drills across 38 walk-up stations & the HUD Arcade Hub, protected by signed single-use `run_token` + minimum play duration — while the **3 non-GCP campus breaks** (`rooftop_hoops`, `swim_sprint`, `canteen_rush`) and **8 Campus Lore Scrolls** are hidden non-graded Easter Eggs!
- **5 On-Device Gemma 4 E2B WebGPU UX Capabilities (`$0` Cloud AI Spend, `47–60 FPS` UI):** On-device **Gemma 4 E2B** runs inside a dedicated WebGPU Classic Web Worker (`0% XP` penalty, `$0` cloud LLM cost) with instant deterministic manual fallbacks—powering:
    1. **Zero-Penalty Battle AI Tutor (`coachBattleTask`)** for non-spoiler concept help & `pytest` `404`/`403` log decoding,
    2. **Live Battle Narrator (`narrateBattleEvent`)** for 1-sentence encounter & capture callouts,
    3. **203 Floor-Aware Campus NPCs (`greetAsNpc` & `replyAsNpc`)** with `SamplerType.TOP_P` + 8 rotating greeting angles,
    4. **Multi-Turn Trainer Stylist with Native Tool Calling (`suggestTrainer` + `apply_trainer_look`)** across **11 campus role presets**, **12 hairstyles/hats**, **11 accessories**, **9 patterns**, **6 skin tones**, and custom hex colors (editable anytime), and
    5. **100% GCP-Styled Trainer Name Picker (`suggestTrainerNames`)** producing 5 style- and chat-matched Google Cloud nicknames (`Eventarc Trigger`, `Vertex Pioneer`, `Kube Architect`, `Spanner Shard`, etc.) with `🎲 Regenerate` and 3-layer duplicate prevention.
    *(Official oral & concept marking never runs on-device — it runs 100% server-side via `gemini-decision-2` + `gemini-3.1-flash-lite` failover!)*
- **Shared Campus (`Solo mode` ↔ `Join campus`), Contextual Nearby `Private chat` & Trilingual UI Switcher (`EN` | `繁體` | `简体`):** Custom 16-frame trainer sprites (`31-byte` recipes) appear together in the same game, floor, and room (instructor **`Open` / `Close`** toggle + 1-click student **`Solo mode` ↔ `Join campus`** HUD switch). **`Private chat` appears contextually only when walking near or touching another player** and requires an invitation + accept consent. Switch the HUD display language anytime (`EN` | `繁體` | `简体`) independently of Voice Input Language (`🎤 粵語` | `🎤 English` | `🎤 普通话`). Exam Mode closes the map.

![TL;DR Infographic showing GCP regions, 6 Cloud Guardian power tiers, 4-trial battle loop, 3 help modes, and classroom stats](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/tldr_part1_learn_gcp_rpg.jpg)
<figcaption>The original gameplay loop, power tiers and help modes. The cost pictured is the earlier US grading model, without multiplayer.</figcaption>

***

## Why Schools Need More Than Self-Paced Labs (Solving the "Start & End Lab" Problem)

Why build a full Google Cloud RPG and automated grading platform for a school programme (**IT114115 Higher Diploma in Cloud and Data Centre Administration at HKIIT**) instead of just assigning existing online labs? Because in real classroom teaching, **engagement is only half the problem—verifiable mastery is the other half.**

Traditional self-paced cloud lab platforms like **Google Cloud Skills Boost** are designed for individual self-study: they hand students a step-by-step copy-paste script from step 1 to the end. In a school cohort of 100+ students, this creates three recurring classroom blind spots for teachers:

1. **The "Start & End Lab" Shortcut:** Students can click **"Start Lab"**, blindly copy-paste commands (or idle until the timer finishes), and click **"End Lab"** without ever understanding *why* an IAM binding failed or *how* a VPC route works.
2. **Zero Visibility Into Genuine Troubleshooting:** Teachers cannot easily tell whether a student actually debugged a broken cloud architecture on their own, copied a classmate's commands in 15 seconds, or gave up the moment they hit a `403 PermissionDenied` or `404 NotFound` error.
3. **No Penalty-Free Middle Ground Between "Stuck" and "Spoiled":** If a student gets stuck on a real console error, traditional labs either give away the exact answer immediately or leave the student blocked waiting for a lecturer.

**HKIIT Cloud Guardians** was engineered specifically to solve this classroom assessment gap for schools and universities:

| Classroom Challenge in Traditional Labs | How HKIIT Cloud Guardians Solves It for Schools & Teachers |
| :--- | :--- |
| **Students just click "Start Lab" & "End Lab" or copy-paste recipes** | **Objective Live `pytest` Verification:** Default **Challenge Mode (`100% XP`)** gives only the engineering problem brief—zero copy-paste steps. A Cloud Guardian is only certified when our server-side Cloud Workflows + Cloud Run `pytest` grader inspects the student's live GCP project via official Python SDKs (`test_05_check.py`). |
| **Teachers don't know if students really completed or understood the exercise** | **Transparent 3-Tier Scaffolding (`100%` / `-50%` / `0%` XP):** Teachers see whether each student solved the task from the brief alone (`100% XP`), unlocked the server-gated **Detailed Guide (`-50% XP`)**, or used the **on-device Gemma 4 AI Tutor (`0% XP` penalty)** to explain their live `pytest` error trace without spoiling the solution. |
| **No audit trail or academic-integrity checks across 100+ students** | **Instructor Admin Console (`/admin.html`), Exam Mode & Forensic 7-Sheet `.xlsx` Export:** Every trial, solve duration, error signature, full `pytest-html` / `.log` transcript, **101 Speak-Once GCP Concept** record, **16 Graded GCP Arcade** score, spoken **Voice-Only Oral Defense** mark (with **Round/Epoch rotation `Round 1/2/3`**), and live per-student **`💸 Gemini Spend`** is archived and exported into an **up to 7-sheet Excel gradebook** (`Final Grades`, `Per-Task Marks`, `Oral Defense Marks`, `GCP Concepts Spoken`, `GCP Arcade Marks`, `Gemini Spend`, `All Trials & Forensics`) with completion-time ranking, 6 behavioral integrity flags (`ultra_fast_solve`, `brief_copied_full`, `zero_console_quick_pass`, `burst_peer_pass`, `shared_error_signature`, `same_device_fingerprint`), and 4-layer anti-cheat hardening (SHA-256 voice hash anti-sharing, server-only concept catalog, signed single-use Arcade `run_token`, and `$0.05/day` Gemini spend cap). |

> **Why this design? (Hands-On Live GCP Grading vs. MCQs):** In the generative-AI era, multiple-choice cloud quizzes are trivial to cheat with an LLM or browser extension in seconds without ever opening the Google Cloud Console. Grading live resources inside each student's own disposable GCP sandbox via server-side `pytest` trades a few seconds of Terraform setup for objective, un-spoofable proof of practical cloud engineering skill.

> [!IMPORTANT]
> **Built for Education Grants & Event Sandboxes:** Connect only a dedicated, throwaway sandbox project funded by **Google Cloud Education Grants** (faculty teaching credits—typically up to `$50` per student and `$100` for instructors, no student credit card required) or **community event credits** (**GDG DevFests**, **Cloud Study Jams**, **Buildathons**, **hackathons**). Never connect a production or personal-billing project.

![HKIIT Cloud Guardians Gameplay Loop showing explore, battle, fix in GCP, verify, and catch phases](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/gameplay_loop_gcp_rpg.jpg)
<figcaption>Core player journey from spawning on G/F Plaza to catching wild CloudMon in live GCP sandboxes.</figcaption>

## Meet on campus, then solve in your own project

Imagine asking a class to meet outside **LW332, the Cloud Innovation Centre**, before a storage lab. Students sign in with course accounts, select the same game, optionally switch the top-HUD **Trilingual UI Switcher (`EN` | `繁體` | `简体`)** (decoupled from their spoken Voice Input Language `🎤 粵語` | `🎤 English` | `🎤 普通话`), and open **Create your trainer** (`#trainer-dialog`). First, they design their 16-frame walking pixel-art avatar—either by chatting multi-turn with the **on-device Gemma 4 E2B Stylist** (which invokes LiteRT-LM's native `apply_trainer_look` tool call to layer **11 campus role starters** like *HKIIT Student*, *Design Student*, *IT Student*, or *Cloud Engineer* with **12 hairstyles & hats**, **11 accessories**, **9 outfit patterns**, **6 skin tones**, and custom hex colors) or by adjusting the dropdowns by hand. Directly underneath the style workshop, Gemma 4's **100% GCP-Styled Name Picker** suggests 5 clickable two-word Google Cloud nicknames (`Eventarc Trigger`, `Vertex Pioneer`, `Kube Architect`, `Spanner Shard`, `Cloud Scaler`, with a `🎲 Regenerate` button and 3-layer duplicate check) inspired by **both** their stylist chat history and final outfit. Players can update their look and GCP nickname anytime, or toggle between **`Solo mode`** and **`Join campus`** right from the top HUD.

![On-Device Gemma 4 E2B Multi-Turn Trainer Stylist with native apply_trainer_look tool calling and GCP-styled name chips](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_14_trainer_stylist_gemma4.png)
<figcaption>Inside the Trainer Workshop (#trainer-dialog): style-first multi-turn Gemma 4 chat invoking native apply_trainer_look tool calls (12 hairstyles/hats, 11 accessories, 9 patterns) followed by 5 clickable GCP-styled name chips (🎲 Regenerate) underneath.</figcaption>

> **Why this design? (Decoupled Display Language vs. Voice Language):** Locking the HUD and microphone to a single locale forces an artificial trade-off for bilingual learners. In Hong Kong classrooms, students routinely read English Google Cloud Console menus and official docs (or Traditional/Simplified Chinese UI labels) while thinking and explaining architecture trade-offs most naturally in spoken Cantonese (`粵語`) or Mandarin (`普通話`) with English GCP terms. Decoupling Display Language (`EN` / `繁` / `簡`) from Voice Language (`粵語` / `EN` / `普通話`) matches how engineers actually work.

> 🎬 **Guide 1 — *[Trilingual HUD & On-Device Gemma 4 Trainer Stylist](https://youtu.be/q6LNSfmv45s)***

{% youtube q6LNSfmv45s %}

Once saved, classmates in the corridor see one another's custom 31-byte sprite recipes (`base.jacket.head.tone.pattern.hair.gear`) and GCP nicknames walking live, while students inside LW332 meet separately. To find an assigned monster, open the unmasked zero-`???` **CloudDex** (every CloudMon is visible and playable in any order with zero tier locks), check **Run to selected monster**, and click **`🏃 Run to ...`** (the same auto-run + **Ignore interruptions** flow also powers **📘 GCP Concepts** and **🕹️ Cloud Arcade** stations). The trainer runs there; the student still has to complete the lab.

> **Why this design? (Two Playstyles + Zero `???` Masking / Any-Order Play):** Not every student approaches a lab the same way. Gamers enjoy exploring 36 floors, riding lifts, and hunting landmarks, whereas exam-focused students need to jump straight to today's assigned topic without wandering corridors or grinding prerequisite tiers. Pairing **Explorer vs. Auto-Navigation (`🏃 Run to ...`)** with an **unmasked, zero-`???` any-order CloudDex** preserves RPG immersion for explorers while keeping graded coursework frictionless for everyone.

Suppose two students want to compare what *public access prevention* and *uniform bucket-level access* do. When they walk near or touch each other in the same room, the contextual **`Private chat`** control appears automatically. One creates an invite code and shows it to their partner in person. The partner enters it and chooses **Request chat**; the creator still has to accept. A third student standing next to them sees neither the code nor the conversation. There is no public chat channel or saved transcript.

> **Why this design? (Explicit `Open` / `Close` Campus Toggle & Contextual Nearby `Private chat`):** Automated time-window schedules break easily when lectures run over, shift rooms, or switch into an ad-hoc quiz—a single instructor **`Open` / `Close`** toggle in `/admin.html` eliminates schedule drift. Likewise, an always-on global chatbox invites off-topic noise and answer broadcasting; surfacing **`Private chat` only when standing near a classmate** (gated by an out-of-band invite code and explicit consent) mirrors real corridor pair-discussion while keeping the HUD clean.

Now each student switches to Cloud Console. The game keeps its connection while the tab can send heartbeats; a disconnect **does not end the lab**. When they return and submit, the grader checks the actual bucket in **their own project**. The conversation helped them reason about the task; it didn't give either student a catch or a mark. For a formal assessment, the instructor can use Exam Mode instead.

The [online campus guide](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/ONLINE_CAMPUS_DESIGN.md) has the exact controls, invite lifetime and reconnect behavior.

> 🎬 **Guide 3 — *[Online Shared Campus, Solo Mode & Nearby Private Chat](https://youtu.be/ThoAjW_-E30)***

{% youtube ThoAjW_-E30 %}

***

## Explore a Real-Scale 36-Floor, 258-Room Campus (`HKDI & IVE Lee Wai Lee / HKIIT`)

Earlier prototypes used six flat inland RPG maps (`50×38` tiles). We rebuilt the entire world into a faithful, real-scale **36-floor, 258-room** 2.5D pixel-art twin of our home campus in Tseung Kwan O—**HKDI & IVE (Lee Wai Lee) / Hong Kong Institute of Information Technology (HKIIT)**—where architectural geography directly teaches Google Cloud topology:

- **6 Unified Cross-Building Floors (`112×78` tiles):** `G/F Plaza`, `1/F Podium`, `2/F 2A·2B ↔ LW2`, `7/F Tabletop`, `8/F Tabletop`, and `9/F Roof`—connecting HKDI's four glass towers (`A, B, C, D`) with IVE (Lee Wai Lee) across **5 animated GCP Sky Bridges**.
- **30 Independent Towers & Wings (`76×54` tiles):** `24` standalone HKDI tower & mezzanine floors (`M/F`, `2C–6D`, `10A–10D`) + `6` independent IVE (LWL) wings (`M/F`, `LW3–LW6M`). The separation between towers on `3/F–6/F` illustrates zonal isolation. It is a map analogy, not a claim that the Hong Kong deployment has four zones.
- **59 Single 4-Way Directional Lifts & Sky Escalator:** Real vertical elevator shafts with 3D alignment across floors, position-aware two-building lift isolation (zero accidental HKDI ↔ IVE teleports), and HKDI's famous 60m open-air **Sky Escalator** (`G/F → 1/F → 7/F`).
- **Real 3D Marzipano Virtual Lab Tours Inside the Game:** Walk into HKIIT's real specialized labs—**`LW332` Cloud Innovation Centre (`雲端創新應用中心`)**, **`C822` Interactive Media Studio (`互動媒體工作室`)**, and **`B004` Multimedia Entertainment Studio (`多媒體娛樂工作室`)**—and launch official embeddable **360° Marzipano real-world lab tours** directly from the landmark modal (paired with a one-click fullscreen link).

![Unified 6 Connected Campus Floors blueprint showing G/F, 1/F, 2/F, 7/F, 8/F, and 9/F across HKDI Towers A-D and IVE Lee Wai Lee](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/campus-maps/OVERVIEW_UNIFIED_6_FLOORS.png)
<figcaption>All 6 unified 112×78 cross-building floors exported directly from web-game/scenes.js — browse all 36 blueprints in docs/campus-maps/.</figcaption>

| Complete 36-Floor Campus Blueprint Atlas (`6` Unified + `30` Zonal Towers/Wings) | 24 Independent HKDI Zonal Tower Floors (`Towers A/B/C/D` = `Zones a/b/c/d`) |
| :--- | :--- |
| ![All 36 Campus Floors Blueprint](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/campus-maps/OVERVIEW_ALL_36_FLOORS.png) | ![24 HKDI Zonal Tower Floors](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/campus-maps/OVERVIEW_HKDI_24_INDEPENDENT.png) |

![Live 360-degree Marzipano Virtual Lab Tour inside 3/F LW332 Cloud Innovation Centre](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_09_lw332_360_tour.png)
<figcaption>Inside 3/F LW332 Cloud Innovation Centre (雲端創新應用中心) — interactive 360° Marzipano real-world lab tour launched directly from the in-game landmark.</figcaption>

> [!TIP]
> Browse all 36 architectural floor blueprints and the 13-floor Official Source-vs-Game Overlay Atlas in [`docs/campus-maps/README.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/campus-maps/README.md).

> 🎬 **Guide 2 — *[Exploring 36 Floors, Campus Lifts & Quick Floor Chips](https://youtu.be/8Q-CUL0pjsc)***

{% youtube 8Q-CUL0pjsc %}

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

- **101 Speak-Once GCP Concepts (`concept_completions`) + CloudDex `📘 GCP Concepts` Tab:** Glowing architecture pickups tucked inside real labs, studios, and corridors unlock bite-sized exam-grade GCP flashcards—speak each concept aloud once (verified against the server-only 101 concept catalog) to earn Firestore-backed concept marks permanently tracked in CloudDex alongside your caught CloudMon.
- **Buddy Trails (`F` / `Find card`) & Field Companion:** Your selected Cloud Guardian partner walks right behind you on the overworld. Press **`F`** (or click **Find card [F]** on the top-left partner card) to reveal gold directional arrows toward the nearest reachable flashcard on the current floor (automatically routing around gates, kiosks, arcade cabinets, and roaming encounters). All partners share a **Scout Rank** (`0 / 20 / 80 / 200 / 500 Bonus XP` → revealing `3 / 4 / 5 / 6 / 7` steps ahead; Bonus XP stays in the browser and never affects assessed marks; disabled in Exam Mode).
- **24 Voice-Only Trilingual Oral Architecture Defense Kiosks (`quiz_completions` + `gemini_usage`):** Walk up to glowing architecture kiosks across the floors to defend real Google Cloud design scenarios aloud in **🎤 粵語 (`zh-HK` Cantonese)**, **🎤 English (`en-US`)**, or **🎤 普通话 (`zh-TW` Mandarin)** via `SpeechRecognition` + `MediaRecorder` (typing and copy-paste blocked, zero answer keys in client JS, Round/Epoch rotation `Round 1/2/3`, **100% server-side grading** via Vertex AI Decisions API **`gemini-decision-2`** at `~$0.000044/call` with `gemini-3.1-flash-lite` Preview failover, SHA-256 voice audio hash anti-sharing `409 Conflict`, `$0.05/day` per-student spend circuit breaker, and live Teacher Oral Marks & Gemini Spend export).
- **52 Holographic GCP Service Landmarks (`36` Product SVG Icons):** Press `Space` or click any holographic landmark to read real architecture field notes tied to that room's engineering role.
- **Dynamic Floor-Habitat & Room-Spread CloudMon Spawning:** Wild CloudMon no longer clump around a single spawn tile—they dynamically inhabit matching floor domains and spread across real indoor rooms, tracked live by the **Room-Aware `NEARBY RADAR`** and **CloudDex habitat pills** so you always know which floor and room holds the CloudMon you need next.
- **Running Shoes (`Shift` / `R`) & Smooth Navigation:** Move with IME-safe `WASD`/Arrows, click-to-walk BFS pathfinding, or toggle **`2×` Running Shoes** (`Shift`, `R`, or the HUD button) to zip across 112-tile corridors.
- **203 Campus NPCs Powered by On-Device Gemma 4 E2B:** Professors, lab technicians, baristas, and fellow students across all 36 floors greet you with **always-different `SamplerType.TOP_P` dialogue** grounded in their exact room and role, using **physical-proximity chat** that automatically closes as you walk away.

| CloudDex `📘 GCP Concepts` (`101` Flashcards + `🥚 Campus Lore Easter Eggs`) | Interactive GCP Scenario Micro-Quiz Kiosk (`+15 Bonus XP` & `+1 Deploy Token`) |
| :--- | :--- |
| ![CloudDex GCP Concepts & Lore Eggs](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_10_clouddex_flashcards.png) | ![GCP Scenario Micro-Quiz Kiosk](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_11_micro_quiz_kiosk.png) |

| HKDI & IVE (Lee Wai Lee) Cloud Arcade (`16` Graded GCP Mini-Games + `3` Hidden Campus Breaks) | Active GCP Drill: `IAM Least-Privilege Inspector` (`IAM Security`) |
| :--- | :--- |
| ![Cloud Arcade Hub](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_12_cloud_arcade_hub.png) | ![IAM Least-Privilege Inspector Mini-Game](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_13_arcade_vpc_firewall.png) |

### 16 Graded GCP Concept Mini-Games (`arcade_completions`) + 3 Hidden Campus Fun Easter Eggs

Walk up to arcade cabinets across **38 walk-up stations**—or open the **🕹️ Arcade Hub** from the HUD—to earn real Firestore-backed **`arcade_completions`** marks across **16 graded GCP troubleshooting drills** (each protected by a server-issued signed single-use `run_token` + minimum play duration to stop scripted submissions, showing your next unearned rank target `B → A → S` or personal-best goal):

- **8 Core Infrastructure, Data & Security Drills:**
    - **🛡️ VPC Firewall Defender** (priority evaluation order, ingress/egress CIDR rules, default-deny posture)
    - **☸️ GKE Pod Bin-Packing Stacker** (CPU/Memory requests vs. limits, node pool sizing, DaemonSet overhead)
    - **🔑 IAM Least-Privilege Inspector** (replacing primitive `roles/owner` & `roles/editor` with predefined roles & conditions)
    - **📊 BigQuery Partition & Cluster Optimizer** (partitioning by date/timestamp, clustering keys, avoiding full-table scans)
    - **🌐 Global Load Balancer Traffic Router** (Cloud Armor WAF rules, Cloud CDN caching, URL Map path routing)
    - **🔐 Cloud KMS & Secret Manager Vault** (CMEK rotation schedules, envelope encryption, IAM secret accessor bindings)
    - **📡 Pub/Sub Dead-Letter & Ordering Wiring** (ACK deadlines, dead-letter topics, ordering keys, push/pull subscriptions)
    - **🧱 Terraform Plan & Policy Audit** (`terraform plan` diff inspection, `force_destroy`, `disable_on_destroy = false`)
- **8 Serverless, Storage, Database, Orchestration, GenAI, SRE & Strategy Puzzle Drills:**
    - **🚀 Cloud Run Autoscaler & Cold-Start Tuner** (`--min-instances`, `--concurrency=1 vs 80`, `--cpu-boost`, `--no-cpu-throttling`)
    - **🗄️ Cloud Storage Tier & FinOps Sorter** (`Standard`, `Nearline 30d`, `Coldline 90d`, `Archive 365d` & early-deletion rules)
    - **🛡️ Cloud SQL HA & Read Replica Commander** (Regional HA synchronous standby failover, Read Replicas, Auth Proxy + IAM DB Auth, PITR)
    - **🔄 Cloud Workflows & Eventarc Orchestrator** (`$0` idle wait, retry backoff, Saga `try/except` compensation, Eventarc & Cloud Tasks)
    - **🧠 Vertex AI & Gemini Architecture Tuner** (`gemini-embedding-001` RAG, Context Caching, `response_schema`, ADK `include_contents="none"`, Model Armor)
    - **📈 Cloud Trace, Logging & SLO Commander** (Cloud Trace waterfalls, Log Router exclusion filters, Global Uptime Checks, SLO error-budget burn-rate alerts)
    - **🧩 Cloud Pairs (`G/F B001` & `9/F B940`)** (study the board, hide the cards, and match 6 Google Cloud services `1–6` to their architecture jobs `A–F` from memory)
    - **⚡ Cloud CDN Cache Dash (`2/F Deck` & `8/F LW897`)** (manage a 3-slot edge cache across 20 festival requests using a 5-request lookahead preview `1–3` to maximize cache-hit streaks)
- **3 Hidden Non-Graded Campus Fun Easter Eggs:** **🏀 Rooftop Hoops (`1/F C112` & `9/F`, `rooftop_hoops`)**, **🏊 Pool Swim Sprint (`1/F D114`, `swim_sprint`)**, and **🍱 Canteen Rush (`canteen_rush`)** — lighthearted campus breaks that never affect Firestore grades!

> **Why this design? (16 Graded GCP Mini-Games vs. Hidden Non-GCP Easter Eggs):** Assessment integrity requires that every Firestore mark map directly to a real Google Cloud competency (VPC firewall rules, IAM least privilege, BigQuery partitioning, Cloud Run scaling). Keeping the 3 non-GCP campus sports/canteen games and 8 architectural lore scrolls as hidden, ungraded Easter eggs preserves campus charm and short study breaks without letting basketball high scores inflate cloud-engineering grades.

> 🎬 **Guide 7 — *[16 Graded GCP Arcade Mini-Games & Hidden Campus Easter Eggs (Score Path 4)](https://youtu.be/P62e1iHpoZk)***

{% youtube P62e1iHpoZk %}

***

## 6 Cloud Guardian Power Tiers (Weaker Near Spawn, Stronger Across Higher Floors)

Nobody wants to walk out of G/F Plaza and immediately hit a multi-service debugging boss—or fight a `Lv.30` Tier-3 Boss just to create a single storage bucket. Every CloudMon species, level, CP, and habitat tier is ranked strictly across **6 Cloud Guardian Power Tiers** matched to GCP task complexity:

| Power Tier | GCP Task Level | Cloud Guardian Examples | Level & Habitat Spread |
| :--- | :--- | :--- | :--- |
| **Tier 0 (GCP 101 Starters)** | 1-resource `create` (e.g., *Cloud Storage Bucket*, *Docker Repo*, *Pub/Sub Topic*, *Secret*) | **Tier 0 Starter Cloud Guardians** | **`Lv.3–6`** · *Right beside you on G/F Plaza!* |
| **Tier 1 (Basic Create)** | Beginner `create` | **Verdanode, Pyrobit, Aquapacket, Voltspark, Adaptnode** | `Lv.8–14` · Lower podium & entry labs |
| **Tier 2 (Mid Modify)** | Beginner `modify` | **Floramesh, Blazepod, Tiderelay, Mindnode, Cipherwisp** | `Lv.16–22` · Networking & tower workshops |
| **Tier 3 (Strong Debug)** | Beginner `debug` / Inter `create` | **Voltcrest, Bladekern, Tidecore, Sparkfang, Auralattice** | `Lv.24–34` · Mid-tower labs & LW332 Cloud Hub |
| **Tier 4 (Elite)** | Inter `modify`/`debug` / Adv `create` | **Ignisvault, Shadowproxy, Hydrocluster, Skykernel** | `Lv.40–52` · 7/F & 8/F Tabletop & Server Core |
| **Tier 5 (Boss Legendaries)** | Advanced `modify`/`debug` | **Psymatrix, Stratowyrm & Tier 5 Legendaries** | `Lv.60–75` · *9/F Roof & 10/F Sky Pavilions* |

![6 Cloud Guardian Power Tiers & Campus Habitat Progression showing Tier 0 through Tier 5 original Cloud Guardian artwork, token tiers, and GCP lab scope](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part1_power_tiers.jpg)
<figcaption>All 6 Cloud Guardian power tiers (`Tier 0` G/F starters through `Tier 5` 9/F rooftop legendaries) mapped to real Google Cloud lab complexity and Deploy Token tiers.</figcaption>

Catching CloudMon across campus domains unlocks hexagonal **GCP Domain Badges** in CloudDex, and completing every task unlocks the printable **GCP Cloud Champion Certificate**. Because task-to-CloudMon assignments live in a decoupled `game_manifest.json` inside each task pack (not hardcoded in the game), our private curriculum pack already scales to **`187+` live-verified GCP tasks**—and instructors can offer multiple numbered packs (`game01`, `game02`, `game03`, …) right from the HUD **`GAME`** switcher without ever breaking existing students' CloudDex progress.

> 🎬 **Guide 8 — *[Connecting Your Live GCP Project & Multi-Game Selector](https://youtu.be/AP57-aZoC_U)***

{% youtube AP57-aZoC_U %}

***

## The 4-Trial Partner Battle & Capture Loop

1. **One-time Cloud Shell setup, no JSON keys:** Check that **Google Cloud Shell** is on your disposable lab project, then run the game's personal setup script. It shows the selected Project ID and grants the grader **Editor** and **Project IAM Admin** without another prompt. Open the link it prints, sign in if prompted, and choose **Verify & connect to `<project-id>`**. There's no ID to retype. The private grader checks both the trainer's project label and its IAM access before the game saves the connection.
2. **Pick Your Partner & Meet the Matchup:** Walk into a wild CloudMon and the **Partner Picker** opens first—choose from 8 unlocked starters (Voltspark, Verdanode, Pyrobit, Aquapacket, Adaptnode, Sproutlink, Emberping, Ripplecache), milestone unlocks (Ignisvault, Hydrocluster, Canopycore, Shadowproxy, Auralattice, Skykernel, Psymatrix, Stratowyrm), **or any CloudMon you've already caught!** Once selected, your partner delivers an off-thread **Gemma 4** battle cry (with an instant partner-specific fallback line).
3. **Check Waiting Times First, Then Prepare GCP Lab:** Before clicking `1. Prepare GCP Lab`, every battle card displays **per-phase ETA pills** (`Setup` / `Solve` / `Verify` / `Cleanup`) plus a **long-running lab notice** for slower tasks (e.g., Firestore/Workflows) so you can safely close and skip for later with zero penalty. Once started, follow the 4-step student bar with a live elapsed timer (`1. Prepare Lab → 2. Solve in GCP → 3. Verify & Catch → 4. Cleanup`), and jump straight to the exact GCP Console pages via 1-click deep links.
4. **Verify the lab with your partner's signature move:** Choose **Verify lab · Surge Bolt** (the move name depends on your partner). This runs the live grader against your Google Cloud resources. Your partner attacks with matching effects and sound; the Deploy Token catches the CloudMon only on a pass:
    - **If `pytest` fails:** the wild CloudMon **counter-attacks** back (`-25 HP` up to **4 trials**), and the spacious **`📋 Log & Flow`** tab displays the live step-by-step execution flow, extracted root-cause error summary, one-click log copy, and **`✨ Ask AI Tutor Why It Failed`**.
    - **If `pytest` passes:** *now* the **Deploy Token** (`token-standard`, `token-pro`, or `token-enterprise` by difficulty) locks on with a Provision Beam, scans and certifies the CloudMon, awards full XP, and immediately unlocks that CloudMon to fight as your partner!

![4-Trial Partner Battle and Live GCP Grading Loop diagram](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part1_battle_loop_gcp.jpg)
<figcaption>4-trial partner battle loop: pass to catch with a Deploy Token, or diagnose failures with Log & Flow + Gemma 4 at 0% XP penalty.</figcaption>

> 🎬 **Core Live GCP Lab Demo — *[Fail, Fix in Cloud Shell & Catch a CloudMon (Quarkfin · Pub/Sub)](https://youtu.be/eVsfr72g2ts)*** — Watch the full real-GCP loop: prepare randomized Pub/Sub lab → do nothing (`Trial 1` real `pytest` 404 fail & `-25 HP` counter-attack) → fix live in Google Cloud Shell → re-verify (`Trial 2` passes in `4.8s`, auto-cleanup, CloudMon caught for real Firestore marks)!

{% youtube eVsfr72g2ts %}

> 🎬 **Guide 4 — *[Auto-Navigation, Live GCP CloudMon Labs & Gemma 4 AI Tutor (Score Path 1)](https://youtu.be/utooyzorFMg)***

{% youtube utooyzorFMg %}

***

## All 5 On-Device Gemma 4 E2B WebGPU UX Capabilities (+ 100% Server-Side Oral & Concept Grading)

Every creative and coaching AI feature in **HKIIT Cloud Guardians** runs locally in the browser via **Gemma 4 E2B (`gemma-4-E2B-it-web.litertlm`)** inside a dedicated Classic Web Worker (`$0` cloud LLM cost, `100%` on-device privacy)—and **every single capability has a deterministic manual fallback** when WebGPU is unavailable or the model is still downloading (see the full engineering deep dive in **[Part 6](./BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md)**):

| # | On-Device Gemma 4 E2B UX Capability (`web-game/local-ai.js`) | How Gemma 4 E2B Powers It Off-Thread (`local-ai-worker.js`) | Deterministic Manual Fallback (When No WebGPU) |
| :--- | :--- | :--- | :--- |
| **1** | **Zero-Penalty Battle AI Tutor (`coachBattleTask`)** | Decodes live `pytest` assertion failures (`404 NotFound`, `403 PermissionDenied`, wrong subnet/IAM role) at **`0% XP` penalty**, enforcing non-spoiler guardrails while the Detailed Guide (`-50% XP`) is locked (`temp: 0.45`). | `buildOfflineGcpCoachReply()` deterministic concept & `pytest` assertion decoder. |
| **2** | **Live Battle Narrator (`narrateBattleEvent`)** | Streams 1-sentence (`<= 24` words) play-by-play callouts for wild CloudMon encounters, failed check counter-attacks, and Deploy Token certifications (`temp: 0.60`). | `buildFallbackBattleCallout()` partner- and service-aware battle lines. |
| **3** | **203 Floor-Aware Campus NPCs (`greetAsNpc` & `replyAsNpc`)** | Uses `SamplerType.TOP_P` (`k: 40, p: 0.92, temp: 0.88`, randomized `seed`) + 8 rotating greeting angles for always-fresh bilingual (English/Cantonese) campus & GCP chats grounded in each room's `FLOOR_LORE_HINTS`. | Curated per-NPC `npc.dialogue` and floor architecture field notes. |
| **4** | **Multi-Turn Trainer Stylist with Native Tool Calling (`suggestTrainer`)** | Maintains a persistent multi-turn `stylistConv` session declared with LiteRT-LM's native **`preface.tools` (`apply_trainer_look`)**, editing 16-frame pixel-art sprites across **11 role presets**, **12 hairstyles/hats**, **11 accessories**, **9 patterns**, **6 skin tones**, and hex colors (`temp: 0.45`). | **11 Campus Role Starters** + **Adjust by hand** dropdowns/color pickers + deterministic `localStylistDraft()` parser (with multi-turn `"undo"`). |
| **5** | **100% GCP-Styled Trainer Name Picker (`suggestTrainerNames`)** | Combines the player's **stylist chat history** + **final outfit** (`temp: 0.85`) to suggest 5 clickable GCP-themed nicknames (`27 GCP_PREFIXES × 40 GCP_NOUNS`, e.g., `Eventarc Trigger`, `Vertex Pioneer`, `Kube Architect`, `Spanner Shard`) with `🎲 Regenerate` and 3-layer duplicate checks. | Deterministic style- & nearest-RGB-matched `generateStyleNames()` across all `1,080` (`27 × 40`) GCP combinations. |

> [!IMPORTANT]
> **Why Official Oral & Concept Grading Runs 100% Server-Side:** Untrusted browser models never award official grades. Voice-Only Oral Defense (`quiz_completions`) and 101 Speak-Once GCP Concepts (`concept_completions`) are graded **100% server-side** via **Vertex AI Decisions API (`gemini-decision-2`, `0` output tokens, `$0.10/1M` input, `~$0.000044/call`, live 24h-cached Cloud Billing Catalog API pricing)** with automatic **`gemini-3.1-flash-lite`** Preview failover—protected by **4-layer anti-cheat hardening** (SHA-256 voice audio hash anti-sharing `409 Conflict`, server-only 101 concept catalog, signed single-use Arcade `run_token` + minimum play duration, and a `$0.05/day` per-student Gemini spend circuit breaker), verified across **`277` unit tests**, **`8/8` live oral E2E cases**, and **`17/17` live anti-cheat E2E checks** (see **[Part 6](./BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md)**).

For graded assessments, **Exam Mode** (`exam_mode = true`) opens CloudDex directly and disables the social room. Students can launch the same practical tasks without overworld exploration.

***

## Campus Folklore & Secret Easter Eggs

Exploring all 36 floors rewards curious learners with lighthearted architectural trivia and playful secrets (all strictly focused on campus architecture, engineering, geography, and Google Cloud analogies—see the full guide in [`docs/EASTER_EGGS.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/EASTER_EGGS.md)):

- **8 Hidden HKDI & IVE Architectural Lore Eggs (`+25 Bonus XP` each):** Tracked right inside CloudDex → `📘 GCP Concepts` → `🥚 Campus Lore Easter Eggs (X / 8)`:
    - 📄 *Floating White Sheet* (Coldefy's cantilevered HKDI upper deck as a stateless app tier above 4 GCP Zones)
    - 🌊 *Mirror Bay Geography* (Tseung Kwan O's historic `照鏡灣` calm cove as Cloud Monitoring observability)
    - 🚀 *60m Sky Escalator Legend* (`G/F → 1/F → 7/F` open-air span as Cloud Run vertical autoscaling)
    - 🧭 *Two-Building Floor-Offset Maze* (HKDI `4.3m` studios vs. IVE `3.7m` classrooms bridged like VPC Network Peering)
    - 🏆 *Cloud Champions Hub (`LW332`)* (HKIIT's cobalt-blue WorldSkills HK Cloud Computing training lab)
    - ☕ *LRC Espresso Cache (`D724`)* (late-night exhibition lattes as a campus Cloud CDN edge cache)
    - 🏙️ *City in the Sky & Sunlit Lightwells (`8/F`)* (physical Zonal Isolation across Towers `A/B/C/D`)
    - 🎾 *9/F Sky Secret Terrace (`LW998`)* (rooftop tennis court & BBQ terrace as the Multi-Region Cloud Summit)
- **👑 Konami Code (`↑ ↑ ↓ ↓ ← → ← → B A`):** Unleashes 4-color Google Cloud confetti, awards `+3 Deploy Tokens` and `+50 Bonus XP`, and unlocks a toggleable golden crown + 4-color aura.
- **☕ Pacific Coffee Espresso Turbo:** Grab an espresso boost (`G/F B002` / `7/F D724` lore / chatting with the Barista) for 15 seconds of `2.5×` turbo sprint with a golden steam trail and live HUD countdown.
- **🚀 Sky Escalator Zero-Downtime Rider (`G/F → 1/F → 7/F`):** Ride the entire 60m escalator span to trigger a Cloud Run autoscale rainbow burst and `+50 Bonus XP`.
- **🏀🎾🍖🏆 Playable Facility Mini-Animations:** Shoot a hoop at `1/F C112` Basketball Court, volley on `9/F LW998` Rooftop Tennis Court, spark sizzling embers at the `9/F` BBQ Terrace, or activate a cobalt-blue WorldSkills circuit ripple inside `3/F LW332` Cloud Innovation Centre!

***

## Live Gameplay Walkthrough (Real GCP Capture)

| Branded Sign-In (`HKIIT Cloud Guardians` + `IT114115 HKIIT`) | Overworld Exploration (Tier 0 Starters Nearby) |
| :--- | :--- |
| ![Live Sign-In](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_01_signin.png) | ![Live Overworld](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_02_overworld.png) |

| Pick Your Partner (Starters + Unlocked Fighters) | Live Failure Path (`Log & Flow` + `404` Error) |
| :--- | :--- |
| ![Partner Picker](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_03_partner_picker.png) | ![Live Failure Log & Flow](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_04_battle_fail_log.png) |

| On-Device Gemma 4 Reading the Real `404` Error | Trial 2 Passed, Cleaned Up & Verdanode Unlocked as Playable Partner! |
| :--- | :--- |
| ![Gemma 4 AI Tutor](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_05_ai_tutor_404.png) | ![Verdanode Unlocked](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_07_guardian_unlocked.png) |

***

**Source code:** [github.com/wongcyrus/hkiit-cloud-guardians](https://github.com/wongcyrus/hkiit-cloud-guardians) (original engine/infrastructure under MIT; asset ownership & Google Cloud trademark non-affiliation notices in [`NOTICE.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/NOTICE.md)).

*Next in [Part 2](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/docs/BLOG_PART2_CLOUD_GUARDIANS_ARCHITECTURE.md): Why is a classmate’s position disposable, but a grading result durable? Follow the two network paths from the browser to Hong Kong.*

#gde #GoogleDeveloperExperts
