---
title: "Part 1: Learn Google Cloud by Playing a Pocket Monster RPG (6 Regions, 36 GCP Icons & On-Device Gemma 4)"
published: false
description: "Why learning Google Cloud through playable consequences beats passive tutorials: 6 FireRed regions, 36 interactive GCP service pylons, 4-trial capture battles, and an on-device Gemma 4 AI Tutor."
series: "GCP Pocket Monster RPG & Autonomous Google ADK Lab Generator"
cover_image: https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/cover_gcp_pocket_rpg.jpg
tags: googlecloud, gcp, gamedev, gde
---

<!-- Dev.to Publishing Note: Select the "Google Developer Experts" organization before publishing. -->

> **Series Overview**:
> - **Part 1 (this post)**: *Learn Google Cloud by Playing a Pocket Monster RPG* — the gamified learning experience, 6 GCP regions, 36 interactive service pylons, 4-trial capture battles, on-device Gemma 4 AI Tutor, and classroom Exam Mode.
> - **Part 2**: *Inside GCP Pocket Monster RPG* — durable Cloud Workflows grading, hardened Firebase Hosting/Identity Platform, isolated random-suffixed Terraform projects, and zero-key Cross-Project IAM.
> - **Part 3**: *Why We Built a 4-Loop GCP Learning Exercise Generator* — how tasks are autonomously created with Google ADK, fresh session isolation, and the 5-phase stateful grader lifecycle.
> - **Part 4**: *Inside Google ADK* — `BaseAgent` multi-agent graph streaming, native `SkillToolset` (`21` skills), `after_model_callback` FinOps, and Lean MCP (zero Terraform Docker).
> - **Part 5**: *One Complete `$0.26` Cycle End-to-End* — real prompts, all 16 output artifacts, and live `SkillToolset` benchmarks.

## TL;DR

- **6 FireRed-style GCP regions** (`11,400` tiles, `36` interactive service pylons) paired with **6 Canon Pokémon BST Power Tiers** (`Tier 0` starters nearby → `Tier 5` legendaries on the outer edge).
- **Real GCP labs, real consequences:** Connect a throwaway sandbox project in 3 zero-key Cloud Shell steps, fight with any starter or caught CloudMon, and pass live `pytest` verification within 4 trials.
- **Zero-penalty AI Tutor:** On-device **Gemma 4 E2B** runs locally via WebGPU (`0% XP` penalty, `$0` cloud LLM cost) and decodes real `404` / assertion errors without leaking the locked Detailed Guide.
- **Classroom-ready economics:** Roughly `~$15 / month` (`~$0.15 / student`) for 100 active students, with opt-in **Exam Mode** for graded sessions.

![TL;DR Infographic showing 6 GCP regions, 6 BST power tiers, 4-trial battle loop, 3 help modes, and classroom stats](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/tldr_part1_learn_gcp_rpg.jpg)
<figcaption>Part 1 at a glance — gameplay loop, power tiers, help modes, and 100-student cost.</figcaption>

Passive cloud tutorials tell you what button to click, and five minutes later you forget why it mattered. **GCP Pocket Monster RPG** flips that script: every wild encounter in a Pokémon FireRed-style 2.5D world is a live Google Cloud engineering problem running in your own isolated sandbox project—complete with real consequences when your configuration is wrong.

> [!IMPORTANT]
> **Built for Education Grants & Event Sandboxes:** Connect only a dedicated, throwaway sandbox project funded by **Google Cloud Education Grants** (faculty teaching credits—typically up to `$50` per student and `$100` for instructors, no student credit card required) or **community event credits** (**GDG DevFests**, **Cloud Study Jams**, **Buildathons**, **hackathons**). Never connect a production or personal-billing project.

![GCP Pocket Monster RPG Gameplay Loop showing explore, battle, fix in GCP, verify, and catch phases](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/gameplay_loop_gcp_rpg.jpg)
<figcaption>Core player journey from spawning in CloudStarter Town to catching wild CloudMon.</figcaption>

***

## Explore 6 GCP Regions & 36 Interactive Service Pylons

Instead of a flat list of lab exercises, you walk (with `WASD`/Arrows or click-to-move BFS pathfinding) across **6 interconnected inland regions**:
- **CloudStarter Town** (`us-central1-a`) — CloudCenter, Prof. Cloud's Lab, Cloud Console & IAM landmarks
- **Compute Meadow** (`us-central1-b`) — Compute Engine, Pub/Sub, Cloud Functions, Eventarc, Scheduler
- **Storage Harbor** (`us-central1-c`) — Cloud Storage, VPC Network, Cloud NAT, Load Balancing, Cloud CDN
- **IAM Forest** (`us-central1-d`) — Cloud IAM, BigQuery, Firestore, Cloud SQL, Cloud KMS
- **GKE Ridge** (`us-central1-e`) — GKE Cluster, Cloud Run, Secret Manager, Artifact Registry, Cloud Build
- **Gemini Sanctuary** (`us-central1-f`) — Gemini Agent Platform, Cloud Monitoring, Cloud Logging, Cloud Trace, Cloud Armor

Along every road, glowing **GCP Service Pylons** let you click or press `Space` to read quick architecture field notes, while roaming wild Pokémon carry circular **GCP Service Icon badges** so you immediately know which cloud service you're about to battle.

***

## Canon Pokémon Power Ranking (Weaker Near Spawn, Stronger Far Away)

Nobody wants to walk out of the starting town and immediately hit a multi-service debugging boss—or fight a `Lv.16` Onix just to create a single storage bucket. Every CloudMon species, level, CP, and spawn distance ring is ranked strictly across **6 Canon Pokémon Base Stat Total (BST) Power Tiers** matched to GCP task complexity:

| Power Tier | GCP Task Level | Canon Pokémon Examples (by BST) | Level & Spawn Distance |
| --- | --- | --- | --- |
| **Tier 0 (GCP 101 Starters)** | 1-resource `create` (e.g., *Create a Cloud Storage Bucket*, *Create Docker Repo*, *Pub/Sub Topic*, *Secret*) | **Caterpie** (195), **Pidgey** (251), **Rattata** (253), **Togepi** (245) | **`Lv.3–6`** · **`3–7` tiles** *(right beside you in CloudStarter Town!)* |
| **Tier 1 (Basic Create)** | Beginner `create` | **Bulbasaur, Charmander, Squirtle, Pikachu, Eevee, Growlithe** (290–350) | `Lv.8–14` · `6–11` tiles |
| **Tier 2 (Mid Modify)** | Beginner `modify` | **Ivysaur, Charmeleon, Wartortle, Kadabra, Haunter, Dragonair** (385–425) | `Lv.16–22` · `11–17` tiles |
| **Tier 3 (Strong Debug)** | Beginner `debug` / Inter `create` | **Raichu, Scizor, Vaporeon, Jolteon, Gardevoir** (465–525) | `Lv.24–34` · `16–23` tiles |
| **Tier 4 (Elite)** | Inter `modify`/`debug` / Adv `create` | **Charizard, Gengar, Gyarados, Dragonite, Tyranitar, Metagross** (525–600) | `Lv.40–52` · `21–28` tiles |
| **Tier 5 (Boss Legendaries)** | Advanced `modify`/`debug` | **Articuno, Zapdos, Moltres, Mewtwo, Lugia, Rayquaza** (580–680) | `Lv.60–75` · `24+` tiles *(outer boss edge)* |

Catching at least one CloudMon per region unlocks its hexagonal **GCP Region Gym Badge** in CloudDex, and completing every task unlocks the printable **GCP Cloud Champion Certificate**. Because task-to-monster assignments live in a static `game_manifest.json` inside each task pack (not hardcoded in the game), instructors can expand the curriculum from 30 to 300+ tasks—and offer multiple numbered packs (`game01`, `game02`, `game03`, …) right from the HUD **`GAME`** switcher—without ever breaking existing students' CloudDex progress.

***

## The 4-Trial Partner Battle & Capture Loop

1. **One-Time Zero-Key Cloud Shell Setup (Live-Verified):** Connect your dedicated sandbox GCP project in 3 steps—paste the auto-filled `gcloud` IAM commands into **Google Cloud Shell** (`Open Cloud Shell ↗`, no JSON keys required) and click **Verify & Connect Project**. The backend live-tests Cloud Resource Manager v3 permissions (`roles/editor` + `roles/resourcemanager.projectIamAdmin`) before saving so typos or missing roles are caught immediately ([watch setup walkthrough →](https://youtu.be/o308qUcSZ5Y)).
2. **Pick Your Partner & Meet the Matchup:** Walk into a wild CloudMon and the **Partner Picker** opens first—choose from 8 unlocked starters (Pikachu, Bulbasaur, Charmander, Squirtle, Eevee, Treecko, Torchic, Mudkip), milestone unlocks (Charizard, Blastoise, Venusaur, Gengar, Gardevoir, Dragonite, Mewtwo, Rayquaza), **or any CloudMon you've already caught!** All 30 manifest CloudMon ship with local FireRed-style back-sprites. Once selected, your partner delivers a battle cry powered by on-device **Gemma 4** (with an instant monster-specific fallback line).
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
- **✨ AI Tutor (Free, `0% XP` Penalty)**: Powered by **on-device Gemma 4 E2B** running locally in your browser via WebGPU—click `Explain this GCP concept` or `Why did my last check fail?` for plain-English guidance grounded in the Challenge Brief (and the Detailed Guide *only* after unlock) without spoiling the solution, costing XP, or incurring a single cent of cloud LLM API spend.

And for instructors running graded assessments, **opt-in Exam Mode** (`exam_mode = true`) bypasses overworld exploration and opens CloudDex directly so students can launch graded tasks immediately—while the entire serverless grading platform runs for roughly **`~$15 / month` (`~$0.15 / student`)** across 100 active students.

***

## Watch the Setup & Live Gameplay Demos

### 1. Setup & Connect Your Google Cloud Project (Cloud Shell + IAM)

[![GCP Pocket Monster RPG: Setup & Connect Your Google Cloud Project (Cloud Shell + IAM)](https://img.youtube.com/vi/o308qUcSZ5Y/hqdefault.jpg)](https://youtu.be/o308qUcSZ5Y)
<figcaption>Step-by-step zero-key onboarding using Google Cloud Shell and cross-project IAM verification.</figcaption>

> **[Watch Setup Video on YouTube → `https://youtu.be/o308qUcSZ5Y`](https://youtu.be/o308qUcSZ5Y)**

### 2. Live Gameplay Demo (1m 12s)

[![Live GCP Pocket RPG Demo: Catching Pidgey with Gemma 4 & Cloud Workflows](https://img.youtube.com/vi/cOU2Y6K7hd4/hqdefault.jpg)](https://youtu.be/cOU2Y6K7hd4)
<figcaption>Real Artifact Registry encounter: Trial 1 live 404 decoded by Gemma 4, Trial 2 pass, catch animation, and Execution Flow.</figcaption>

> **[Watch Gameplay Demo on YouTube → `https://youtu.be/cOU2Y6K7hd4`](https://youtu.be/cOU2Y6K7hd4)** *(sped up from 5m 07s of real GCP grading)* — see the branded loading screen, Partner Picker (`Caterpie` vs wild `Pidgey`), live Trial 1 `404` failure decoded by on-device **Gemma 4**, Trial 2 pass + catch animation, full sanitized `Execution Flow`, and evolved partners unlocking.

***

## Live Gameplay Walkthrough (Real GCP Capture)

| Branded Sign-In (`GCP Pocket RPG` + `IT114115 HKIIT`) | CloudStarter Town Overworld (Tier 0 Starters Nearby) |
| --- | --- |
| ![Live Sign-In](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_01_signin.png) | ![Live Overworld](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_02_overworld.png) |

| Pick Your Partner (Starters + Unlocked Fighters) | Live Failure Path (`Log & Flow` + `404` Error) |
| --- | --- |
| ![Partner Picker](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_03_partner_picker.png) | ![Live Failure Log & Flow](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_04_battle_fail_log.png) |

| On-Device Gemma 4 Reading the Real `404` Error | Trial 2 Passed, Cleaned Up & Caterpie Unlocked! |
| --- | --- |
| ![Gemma 4 AI Tutor](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_05_ai_tutor_404.png) | ![Caterpie Unlocked](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_07_caterpie_unlocked.png) |

| Instructor Admin Console (`/admin.html`, Fail-Closed Gate) |
| :---: |
| ![Instructor Admin Sign-In](https://raw.githubusercontent.com/wongcyrus/gcp-pocket-rpg/main/docs/images/live_08_admin_signin.png) |

***

**Source code:** [github.com/wongcyrus/gcp-pocket-rpg](https://github.com/wongcyrus/gcp-pocket-rpg) (original engine/infrastructure under MIT; third-party Pokémon/Google Cloud asset attributions & non-affiliation notices in [`NOTICE.md`](https://github.com/wongcyrus/gcp-pocket-rpg/blob/main/NOTICE.md)).

*Next in Part 2: How do we safely grade live student GCP projects for `~$0.15 / student / month` (`~$15 / month` for 100 students, `$0` idle with cleanup) without JSON service account keys or exposing Firebase secrets on GitHub?*
