---
title: "Part 1: Learn Google Cloud on a Shared Campus, One Practical Lab at a Time"
published: false
description: "Meet classmates on a 36-floor shared campus RPG, connect a disposable GCP project via Cloud Shell, and earn real Firestore marks through live GCP labs, 101 speak-once concepts, voice oral defense, and 16 GCP mini-games."
series: "HKIIT Cloud Guardians & Autonomous Google ADK Lab Generator"
cover_image: https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/cover_hkiit_cloud_guardians.jpg?v=2
tags: googlecloud, gcp, gamedev, gde
---

> 🎬 **Watch the Full `5:40` Live Demo & Promotion Video — *[HKIIT Cloud Guardians | Cloud Shell Setup, Live GCP Grading, Multiplayer & Oral AI](https://youtu.be/o6ftj8GZlwA)***

{% youtube o6ftj8GZlwA %}

> 📺 **Full Video Playlist:** [HKIIT Cloud Guardians — Official Demos & Google ADK Guides (All 15 Videos)](https://www.youtube.com/playlist?list=PLNSMDTV0RoT4)

> **7-Part Series Roadmap**:
> - **Part 1 (this post)** — *Introduce & Showcase*: the classroom problem, 36-floor shared campus RPG, and all 4 real Firestore score paths.
> - **Part 2** — *Cloud Architecture & FinOps*: WebSockets (`campus-room`) vs. Cloud Workflows grading, zero-key IAM, classroom costs, and `/admin.html`.
> - **Part 3** — *Autonomous Lab Factory*: 6-agent, 4-loop Google ADK exercise generator & 5-phase grader lifecycle.
> - **Part 4** — *Inside Google ADK*: `BaseAgent` streaming, `21` native `SkillToolset` skills, FinOps callbacks & Lean MCP.
> - **Part 5** — *Production Benchmarks*: one `$0.26` cycle, all 16 artifacts & the `$80` (`93.7%` pass) scale-up to 226 verified labs.
> - **Part 6** — *On-Device Gemma 4 & Voice Oral Defense*: WebGPU Classic Web Worker (5 UX features at `$0` cloud spend) + 100% server-side `gemini-decision-2` oral grading & 4-layer anti-cheat.
> - **Part 7** — *ADK Oral Question Bank Generator*: 4-agent cyclic graph with Developer Knowledge MCP + 21 skills (`$3.84` for 35 GCP services).

## TL;DR

- **Built for Real Hands-On Mastery:** Instead of multiple-choice quizzes or copy-paste lab timers, students build real resources inside their own disposable Google Cloud sandbox and earn marks only when our server-side `pytest` grader verifies their live GCP project.
- **4 Verified Firestore Score Paths:**
  1. **Live GCP CloudMon Labs (`marks`):** `187+`–`226` practical tasks across an unmasked, any-order CloudDex (zero `???` locks).
  2. **101 Speak-Once GCP Concepts (`concept_completions`):** Hunt architecture flashcards across 36 floors and speak each concept aloud once.
  3. **Voice-Only Trilingual Oral Defense (`quiz_completions`):** Defend real GCP architecture scenarios aloud in Cantonese, English, or Mandarin — graded 100% server-side via Vertex AI `gemini-decision-2` (deep dive in **[Part 6](./BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md)**).
  4. **16 Graded GCP Arcade Mini-Games (`arcade_completions`):** Fast cloud drills across 38 walk-up stations — while 3 non-GCP campus breaks and 8 lore scrolls stay hidden ungraded Easter eggs.
- **36-Floor Shared Campus + On-Device Gemma 4:** Meet classmates live on a real-scale 2.5D twin of **HKDI & IVE (Lee Wai Lee) / HKIIT**, pair via contextual nearby `Private chat`, switch UI language (`EN` | `繁體` | `简体`) independently of voice language, and get zero-penalty AI tutoring locally in the browser via **Gemma 4 E2B WebGPU** (`$0` cloud LLM cost).

![TL;DR Infographic showing GCP regions, 6 Cloud Guardian power tiers, 4-trial battle loop, 3 help modes, and classroom stats](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/tldr_part1_learn_gcp_rpg.jpg)
<figcaption>Core gameplay loop, Cloud Guardian power tiers, and 3-tier scaffolding (Challenge 100% XP / AI Tutor 0% penalty / Detailed Guide -50% XP).</figcaption>

***

## Why Schools Need More Than Self-Paced Labs

Teaching cloud engineering to 100+ students in **IT114115 (Higher Diploma in Cloud and Data Centre Administration at HKIIT)** exposed three blind spots in traditional self-paced labs:

| Classroom Blind Spot | How HKIIT Cloud Guardians Solves It |
| :--- | :--- |
| **"Start Lab → Copy-Paste → End Lab" shortcut** | **Objective Live `pytest` Grading:** Default Challenge Mode (`100% XP`) gives only the engineering brief — zero copy-paste scripts. A CloudMon is caught only when server-side Cloud Workflows verifies the student's live GCP resources. |
| **No middle ground between stuck and spoiled** | **3-Tier Scaffolding:** Solve from the brief (`100% XP`), ask the **on-device Gemma 4 AI Tutor** (`0% XP` penalty, non-spoiler `pytest` log explanations), or unlock the server-gated **Detailed Guide** (`-50% XP`). |
| **Zero visibility across 100+ students** | **Instructor Admin Console (`/admin.html`) & Exam Mode:** Tracks all 4 score paths, completion-time ranking, behavioral integrity flags, and exports an up-to-7-sheet `.xlsx` gradebook (architecture in **[Part 2](./BLOG_PART2_CLOUD_GUARDIANS_ARCHITECTURE.md)**). |

> **Why this design? (Live GCP Grading vs. MCQs):** In the generative-AI era, multiple-choice cloud quizzes are trivial to bypass with an LLM in seconds without ever opening Cloud Console. Grading real resources inside each student's own disposable GCP sandbox trades a few seconds of Terraform setup for objective, un-spoofable proof of practical cloud skill.

> [!IMPORTANT]
> **Built for Education Grants & Event Sandboxes:** Connect only a dedicated, disposable sandbox project funded by **Google Cloud Education Grants** (teaching credits — no student credit card required) or **GDG DevFests / Cloud Study Jams / hackathons**. Never connect a production or personal-billing project.

***

## Core Loop: Connect via Cloud Shell, Fail Honestly, Fix in GCP & Catch

Every student starts by linking their own disposable GCP project with **zero JSON keys**: copy your personal setup script from **Connect GCP Project**, run it once in **Google Cloud Shell**, open the return link it prints, and click **Verify & connect**. From the HUD **`GAME`** selector, instructors can even run multiple numbered curriculum packs (`Game 01 · GCP 101`, `Game 02 · Cloud Builder`, etc.) side by side.

> 🎬 **Onboarding Demo — *[Connect a New Account via Cloud Shell & Multi-Game Selector](https://youtu.be/AP57-aZoC_U)***

{% youtube AP57-aZoC_U %}

Once connected, walk up to any wild **CloudMon** (or check **Run to selected monster** in the unmasked zero-`???` CloudDex), pick your partner, and start the **4-trial live GCP battle**:

1. **Prepare Lab:** Cloud Workflows provisions randomized per-student resource names and displays per-phase ETA pills (`Setup` / `Solve` / `Verify` / `Cleanup`).
2. **Try & Verify (`Verify lab · Surge Bolt`):** If your GCP project is missing a resource or misconfigured, `pytest` fails with real root-cause logs and the wild CloudMon counter-attacks (`-25 HP`, up to 4 trials).
3. **Fix in GCP & Catch:** Fix the real resource in Cloud Console or Cloud Shell and re-verify. On pass, the Deploy Token certifies the CloudMon, awards full XP/marks in Firestore, and cleans up temporary lab resources automatically!

![4-Trial Partner Battle and Live GCP Grading Loop diagram](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/diagram_part1_battle_loop_gcp.jpg)
<figcaption>4-trial partner battle loop: pass to catch with a Deploy Token, or diagnose failures with Log & Flow + Gemma 4 at 0% XP penalty.</figcaption>

> 🎬 **Core Live GCP Lab Demo — *[Fail, Fix in Cloud Shell & Catch a CloudMon (Quarkfin · Pub/Sub)](https://youtu.be/eVsfr72g2ts)*** — Watch the real loop live: prepare randomized Pub/Sub lab → do nothing (`Trial 1` real `pytest` 404 fail & `-25 HP`) → run `gcloud pubsub` in Cloud Shell → `Trial 2` passes in `4.8s` + auto-cleanup + CloudMon caught!

{% youtube eVsfr72g2ts %}

***

## Meet Classmates on a 36-Floor Real-Scale Campus

Rather than studying in isolated browser tabs, students explore a real-scale **36-floor, 258-room** 2.5D pixel-art twin of **HKDI & IVE (Lee Wai Lee) / HKIIT** (`6` unified `112×78` cross-building floors + `30` independent tower/wing floors, `59` 4-way directional lifts, `5` animated GCP sky bridges, and real **360° Marzipano virtual lab tours** inside `LW332` Cloud Innovation Centre, `B004`, and `C822`).

![Unified 6 Connected Campus Floors blueprint showing G/F, 1/F, 2/F, 7/F, 8/F, and 9/F across HKDI Towers A-D and IVE Lee Wai Lee](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/campus-maps/OVERVIEW_UNIFIED_6_FLOORS.png)
<figcaption>All 6 unified 112×78 cross-building floors — browse all 36 architectural blueprints in docs/campus-maps/.</figcaption>

- **Two Playstyles, Zero Friction:** Gamers can walk corridors, ride lifts, and discover campus Easter eggs (like the Konami Code crown, Pacific Coffee espresso turbo, or 8 hidden architectural lore scrolls), while exam-focused students can check **Run to selected monster** + **Ignore interruptions** to auto-navigate straight to any lab, concept card, or arcade station.
- **Shared Campus & Contextual Nearby `Private chat`:** Instructors control the shared room with one **`Open` / `Close`** toggle in `/admin.html`, and students can flip between **`Solo mode`** and **`Join campus`** anytime. **`Private chat` appears only when standing near a classmate** and requires an out-of-band invite code + explicit accept — zero global chat spam, zero saved transcripts.
- **Decoupled Display vs. Voice Language:** Switch the HUD (`EN` | `繁體` | `简体`) independently of Voice Input Language (`🎤 粵語` | `🎤 English` | `🎤 普通話`) so Hong Kong learners can read English GCP docs while explaining architecture aloud in Cantonese or Mandarin.

> **Why this design? (Two Playstyles + Any-Order Zero-`???` CloudDex):** Gamers love exploring 36 floors, whereas assignment-focused students need direct access to today's topic without grinding prerequisite tiers. Pairing free exploration with **Auto-Navigation (`🏃 Run to ...`)** and an **unmasked any-order CloudDex** keeps the RPG fun without slowing down graded coursework.

> 🎬 **Multiplayer Demo — *[Live 2-Player Shared Campus, Solo Mode & Nearby Private Chat](https://youtu.be/ThoAjW_-E30)***

{% youtube ThoAjW_-E30 %}

***

## Beyond Hands-On Labs: Concepts, Voice Oral Defense & Cloud Arcade

Real cloud mastery combines **doing** (Terraform/Console labs) with **explaining** (oral architecture defense) and **pattern recognition** (fast troubleshooting drills):

| Score Path | Firestore Collection | What Students Do | Key Guardrail |
| :--- | :--- | :--- | :--- |
| **1. Live GCP Labs** | `marks` | Deploy & debug real GCP resources across **6 Cloud Guardian Power Tiers** (`Tier 0` G/F starters → `Tier 5` 9/F bosses) | Server-side Cloud Workflows + `pytest` |
| **2. 101 GCP Concepts** | `concept_completions` | Hunt glowing flashcards with **Buddy Trails (`F`)** and speak each concept aloud once | Server-only 101 concept catalog |
| **3. Voice Oral Defense** | `quiz_completions` | Defend architecture trade-offs aloud at 24 campus kiosks in EN / 粵語 / 普通話 | 100% server-side `gemini-decision-2` + SHA-256 audio hash (**[Part 6](./BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md)**) |
| **4. 16 GCP Mini-Games** | `arcade_completions` | Play 16 focused drills (VPC Firewall, GKE Bin-Packing, IAM Least-Privilege, BigQuery Partitioning, Cloud Run, SQL HA, Workflows, Vertex AI, SRE, CDN, etc.) | Signed single-use `run_token` + minimum play duration *(3 non-GCP sports/canteen games are ungraded Easter eggs)* |

| CloudDex `📘 GCP Concepts` (`101` Speak-Once Flashcards) | HKDI & IVE Cloud Arcade (`16` Graded GCP Drills) |
| :--- | :--- |
| ![CloudDex GCP Concepts & Lore Eggs](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_10_clouddex_flashcards.png) | ![Cloud Arcade Hub](https://raw.githubusercontent.com/wongcyrus/hkiit-cloud-guardians/main/docs/images/live_12_cloud_arcade_hub.png) |

On top of the 4 graded paths, **on-device Gemma 4 E2B WebGPU** powers **5 ungraded UX features at `$0` cloud LLM cost** — Battle AI Tutor (`0% XP` penalty), Live Battle Narrator, 203 floor-aware NPCs, Multi-Turn Trainer Stylist (`apply_trainer_look` tool calling), and a 100% GCP-styled Name Picker — all backed by deterministic instant fallbacks when WebGPU is unavailable (full engineering deep dive in **[Part 6](./BLOG_PART6_GEMMA4_WEBAI_AND_VOICE_ORAL_DEFENSE.md)**).

<details>
<summary>🎬 Browse All Individual Feature Walkthrough Guides (Guides 1, 2, 4, 5, 6, 7)</summary>

- **Guide 1 — Trilingual HUD & On-Device Gemma 4 Trainer Stylist:** https://youtu.be/q6LNSfmv45s
- **Guide 2 — Exploring 36 Floors, Campus Lifts & Quick Floor Chips:** https://youtu.be/8Q-CUL0pjsc
- **Guide 4 — Auto-Navigation, Live GCP CloudMon Labs & Gemma 4 AI Tutor:** https://youtu.be/utooyzorFMg
- **Guide 5 — 101 Trilingual Speak-Once GCP Concept Flashcards:** https://youtu.be/R30sCEzN264
- **Guide 6 — Voice-Only GCP Oral Defense with Vertex AI `gemini-decision-2`:** https://youtu.be/8zFP8jTeKhc
- **Guide 7 — 16 Graded GCP Arcade Mini-Games & Hidden Campus Easter Eggs:** https://youtu.be/P62e1iHpoZk

</details>

***

**Source code:** [github.com/wongcyrus/hkiit-cloud-guardians](https://github.com/wongcyrus/hkiit-cloud-guardians) (original engine & infrastructure under MIT; asset ownership & Google Cloud trademark non-affiliation notices in [`NOTICE.md`](https://github.com/wongcyrus/hkiit-cloud-guardians/blob/main/NOTICE.md)).

**Next in the series:** **[Part 2: Inside HKIIT Cloud Guardians — WebSockets for Classmates, Workflows for Grades](./BLOG_PART2_CLOUD_GUARDIANS_ARCHITECTURE.md)** dives straight into the cloud engineering: why player movement never touches Firestore, how Cloud Workflows grades live GCP sandboxes at `$0` idle cost, zero-key IAM security, real 100-student FinOps math, and the `/admin.html` forensic gradebook.
