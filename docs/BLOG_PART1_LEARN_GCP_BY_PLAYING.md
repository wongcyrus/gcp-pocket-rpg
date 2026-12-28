---
title: "Part 1: Learn Google Cloud by Playing a Pocket Monster RPG (6 Regions, 36 GCP Icons & On-Device Gemma 4)"
published: false
description: "Why learning Google Cloud through playable consequences beats passive tutorials: 6 FireRed regions, 36 interactive GCP service pylons, 4-trial capture battles, and an on-device Gemma 4 AI Tutor."
series: "GCP Pocket Monster RPG & Autonomous Google ADK Lab Generator"
cover_image: ./images/cover_gcp_pocket_rpg.jpg
tags: googlecloud, gcp, gamedev, learning
---

> **Series Overview**:
> - **Part 1 (this post)**: *Learn Google Cloud by Playing a Pocket Monster RPG* — the gamified learning experience, 6 GCP regions, 36 interactive service pylons, 4-trial capture battles, on-device Gemma 4 AI Tutor, and classroom Exam Mode.
> - **Part 2**: *Inside GCP Pocket Monster RPG* — durable Cloud Workflows grading, hardened Firebase Hosting/Identity Platform, isolated random-suffixed Terraform projects, and zero-key Cross-Project IAM.
> - **Part 3**: *Why We Built a 4-Loop GCP Learning Exercise Generator* — how tasks are autonomously created with Google ADK, fresh session isolation, and the 5-phase stateful grader lifecycle.
> - **Part 4**: *Inside Google ADK* — `BaseAgent` multi-agent graph streaming, native `SkillToolset` (`21` skills), `after_model_callback` FinOps, and Lean MCP (zero Terraform Docker).
> - **Part 5**: *One Complete `$0.26` Cycle End-to-End* — real prompts, all 16 output artifacts, and live `SkillToolset` benchmarks.

Passive cloud tutorials tell you what button to click, and five minutes later you forget why it mattered. **GCP Pocket Monster RPG** flips that script: every wild encounter in a Pokémon FireRed-style 2.5D world is a live Google Cloud engineering problem running in your own isolated sandbox project—complete with real consequences when your configuration is wrong.

> **Built for Education Grants & Event Sandboxes:** This game is specifically designed for dedicated, throwaway sandbox projects funded by **Google Cloud Education Grants** (faculty teaching credits—typically up to `$50` per student and `$100` for instructors, with no student credit card required) or **community event credits** from **GDG DevFests**, **Cloud Study Jams**, **Buildathons**, and **student hackathons**. Because the Grader Worker automates `terraform apply` / `pytest` / `terraform destroy` via cross-project IAM (`roles/editor` + `roles/resourcemanager.projectIamAdmin`), learners should always connect a dedicated sandbox project—never a production or personal-billing project.

![GCP Pocket Monster RPG Gameplay Loop](./images/gameplay_loop_gcp_rpg.jpg)

---

## Explore 6 GCP Regions & 36 Interactive Service Pylons

Instead of a flat list of lab exercises, you walk (with `WASD`/Arrows or click-to-move BFS pathfinding) across **6 interconnected inland regions**:
- **CloudStarter Town** (`us-central1-a`) — CloudCenter, Prof. Cloud's Lab, Cloud Console & IAM landmarks
- **Compute Meadow** (`us-central1-b`) — Compute Engine, Pub/Sub, Cloud Functions, Eventarc, Scheduler
- **Storage Harbor** (`us-central1-c`) — Cloud Storage, VPC Network, Cloud NAT, Load Balancing, Cloud CDN
- **IAM Forest** (`us-central1-d`) — Cloud IAM, BigQuery, Firestore, Cloud SQL, Cloud KMS
- **GKE Ridge** (`us-central1-e`) — GKE Cluster, Cloud Run, Secret Manager, Artifact Registry, Cloud Build
- **Gemini Sanctuary** (`us-central1-f`) — Gemini Agent Platform, Cloud Monitoring, Cloud Logging, Cloud Trace, Cloud Armor

Along every road, glowing **GCP Service Pylons** let you click or press `Space` to read quick architecture field notes, while roaming wild Pokémon carry circular **GCP Service Icon badges** so you immediately know which cloud service you're about to battle.

---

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

Catching at least one CloudMon per region unlocks its hexagonal **GCP Region Gym Badge** in CloudDex—and because task-to-monster assignments live in a static `game_manifest.json` inside the task pack repo (not hardcoded in the game), instructors can expand the curriculum from 30 to 300+ tasks without ever breaking existing students' CloudDex progress.

---

## The 4-Trial Capture Battle Loop

1. **One-Time Zero-Key Cloud Shell Setup (Live-Verified):** Connect your dedicated sandbox GCP project in 3 steps—paste the auto-filled `gcloud` IAM commands into **Google Cloud Shell** (`Open Cloud Shell ↗`, no JSON keys required) and click **Verify & Connect Project**. The backend live-tests Cloud Resource Manager v3 permissions (`roles/editor` + `roles/resourcemanager.projectIamAdmin`) before saving so typos or missing roles are caught immediately.
2. **Prepare GCP Lab**: Click `1. Prepare GCP Lab` and track your mission progress across the 4-step bar (`1. Prepare Lab → 2. Solve in GCP → 3. Verify & Catch → 4. Cleanup`).
3. **Fix Real Resources in Google Cloud Console**: Jump straight to the exact GCP Console pages via 1-click deep links, diagnose the drift, and fix it.
4. **Throw CloudBall!**: If live `pytest` assertions pass, you catch the CloudMon and earn full XP. If they fail, Buddy Pikachu takes `-25 HP` (up to **4 trials**) and the Battle Arena shows the exact `pytest` failure log so you can iterate.

---

## Challenge Mode vs. Detailed Guide vs. ✨ AI Tutor (Free)

- **Challenge Mode (`100% XP`)**: Solve the mission from the problem brief alone.
- **Unlock Detailed Guide (`-50% XP`)**: Reveal step-by-step instructions if you want a walkthrough.
- **✨ AI Tutor (Free, `0% XP` Penalty)**: Powered by **on-device Gemma 4 E2B** running locally in your browser via WebGPU—click `Explain this GCP concept` or `Why did my last check fail?` for plain-English guidance without spoiling the solution, costing XP, or incurring a single cent of cloud LLM API spend (even for a **100-student classroom** asking thousands of questions).

And for instructors running graded assessments, **opt-in Exam Mode** (`exam_mode = true`) bypasses overworld exploration and opens CloudDex directly so students can launch graded tasks immediately—while the entire serverless grading platform runs for roughly **`~$15 / month` (`~$0.15 / student`)** across 100 active students.

---

*Next in Part 2: How do we safely grade live student GCP projects for `~$0.15 / student / month` (`~$15 / month` for 100 students, `$0` idle with cleanup) without JSON service account keys or exposing Firebase secrets on GitHub?*
