# Task Pack Static Manifest Contract (`game_manifest.json`)

To keep **GCP Pocket Monster RPG** (`gcp-pocket-rpg`) completely decoupled from any specific curriculum or task pack (`gcp-game-rule-sample`, `gcp-game-rule-private`, etc.), the game engine contains **zero hardcoded task IDs**.

Instead, each task pack owns its own static **`game_manifest.json`** inside `tests/<game>/game_manifest.json` (shipped automatically inside `<game>.zip`).

---

## Why Static Pack Manifests Matter

1. **Add 100+ new tasks with zero game code changes:** Instructors can add new tasks, curate starter order, or swap `sample.zip` for a private `game01.zip` without editing Python/JavaScript or redeploying Cloud Run / Firebase Hosting.
2. **Existing CloudMon never shuffle:** Pinning `pokemon_id`, `power_tier`, `starter_rank`, and `realm` in `game_manifest.json` guarantees that adding Task #31 never alters the Pokémon species, level, CP, or region of Tasks #1–#30.
3. **Saved student progress never breaks:** Firestore marks (`marks`), discoveries (`discovered`), and hints (`hints_used`) are keyed by `task_id`, so adding new tasks strictly extends CloudDex.

---

## Manifest Schema (`schema_version: 1`)

Place `game_manifest.json` at `tests/<game>/game_manifest.json`:

```json
{
  "schema_version": 1,
  "game": "sample",
  "description": "Static task-to-CloudMon mapping owned by this task pack.",
  "tasks": {
    "188_gcs_baseline_beginner": {
      "pokemon_id": 10,
      "power_tier": 0,
      "starter_rank": 0,
      "realm": "Bucket Bay"
    },
    "197_artifact_container_catalog_create": {
      "pokemon_id": 16,
      "power_tier": 0,
      "starter_rank": 1,
      "realm": "Cloudlands"
    }
  }
}
```

### Top-Level Manifest Metadata Fields
| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `schema_version` | `int` | Yes | Currently `1`. |
| `game` | `string` | Yes | Pack ID matching the folder and GCS zip filename (e.g., `game01`, `game02`, `game03`). |
| `title` | `string` | Optional | Display label shown in the HUD `GAME` dropdown (e.g., `"Game 01 · GCP 101 Starter"`). |
| `order` | `int` | Optional | Sort order in `GET /api/games` (defaults to numeric suffix for `gameNN`). |
| `description` | `string` | Optional | Short pack summary returned by `GET /api/games`. |

### Supported Task Entry Fields
| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `pokemon_id` | `int` (`1..386`) | Optional | Pinned Gen 1–3 Pokémon sprite ID (e.g., `10` = Caterpie, `16` = Pidgey, `150` = Mewtwo). |
| `power_tier` | `int` (`0..5`) | Optional | Canon Pokémon BST power tier matching task difficulty & spawn distance ring. |
| `starter_rank` | `int` (`>= 0`) | Optional | Values `< 10` promote the task into **CloudStarter Town's** inner starter ring (`0` = #1 nearest monster when the game starts). |
| `realm` | `string` | Optional | Explicit overworld realm override (`Cloudlands`, `Bucket Bay`, `VPC Route`, `Pub/Sub Forest`, `BigQuery Cavern`, `Firestore Ruins`, `Cloud Run Tower`, `Secret Vault`, `Monitoring Peak`). |
| `level` / `cp` | `int` (`> 0`) | Optional | Explicit level / CP override (otherwise computed deterministically from `power_tier`, `starter_rank`, and service count). |

---

## 3-Tier Resolution Priority (Backward-Compatible)

When `platform-api` loads a pack in `_load_dex_catalog()`, every task resolves fields in strict priority order:

1. **`tests/<game>/game_manifest.json`** (`tasks[task_id]`, or optional top-level `starter_tasks: [...]` shorthand)
2. **Per-task `metadata.json`** (`power_tier`, `pokemon_id`, `starter_rank`, `realm`, `level`, `cp`)
3. **Stable deterministic fallback** (if a new task is not yet in `game_manifest.json`):
   - Derives `power_tier` (`1..5`) from `difficulty` + `task_type`
   - Picks a canon BST-matched Pokémon from that tier via `FNV1a(task_id:primary_service)` (independent of total task count)
   - Routes `realm` from the first domain GCP service (ignoring generic `"project"`)

---

## 6 Canon Pokémon Power Tiers (Weaker = Near, Stronger = Far)

| `power_tier` | GCP Task Level | Canon Pokémon Pool (by Base Stat Total) | Level & CP | Spawn Distance Band |
| ---: | --- | --- | --- | --- |
| **`0`** | GCP 101 Starters (1-resource `create`) | Caterpie (195), Pidgey (251), Rattata (253), Togepi (245), Weedle, Magikarp, Pichu | `Lv.3–6` · CP `72–84` | **`3–7` tiles** *(right beside spawn)* |
| **`1`** | Beginner `create` | Bulbasaur, Charmander, Squirtle, Pikachu, Eevee, Growlithe (BST `290–350`) | `Lv.8–14` · CP `135–175` | **`6–11` tiles** |
| **`2`** | Beginner `modify` | Ivysaur, Charmeleon, Wartortle, Kadabra, Haunter, Dragonair (BST `385–425`) | `Lv.16–22` · CP `220–260` | **`11–17` tiles** |
| **`3`** | Beginner `debug` / Inter `create` | Raichu, Scizor, Vaporeon, Jolteon, Gardevoir, Rhydon (BST `465–525`) | `Lv.24–34` · CP `315–385` | **`16–23` tiles** |
| **`4`** | Inter `modify`/`debug` / Adv `create` | Charizard, Blastoise, Gengar, Gyarados, Dragonite, Tyranitar, Metagross (BST `525–600`) | `Lv.40–52` · CP `480–560` | **`21–28` tiles** |
| **`5`** | Advanced `modify`/`debug` Bosses | Articuno, Zapdos, Moltres, Mewtwo, Lugia, Ho-Oh, Rayquaza (BST `580–680`) | `Lv.60–75` · CP `690–780` | **`24+` tiles** *(outer boss edge)* |

---

## Numbered Game Packs, Public vs. Private Repos & Memory Dedup

`GET /api/games` automatically discovers every `<game>.zip` uploaded to `GAME_PACKS_BUCKET` (hiding legacy `sample.zip` whenever any `gameNN` pack exists) and populates the HUD **`GAME`** switcher in `order` sequence.

> **Important: What "private" means**
> Here, **private** means *not published on GitHub* (kept in a private repo such as `gcp-game-rule-private` so students cannot read `answer.tf` or task source). Every pack uploaded to the private GCS bucket `GAME_PACKS_BUCKET` is served strictly through `platform-api` and appears in the game for signed-in students.

### Recommended Pack Naming (Avoid GCS Overwrites!)
- **Public repo (`gcp-game-rule-sample`):**
  - `tests/game01/` → `game01.zip` (`Game 01 · GCP 101 Starter` — 4 Tier 0 single-resource tasks)
  - `tests/game02/` → `game02.zip` (`Game 02 · Cloud Builder` — 26 Tier 1–3 tasks)
- **Private repo (`gcp-game-rule-private`):**
  - Use **distinct pack IDs** such as `game03.zip`, `game04.zip`, `exam01.zip`, or `assign01.zip` — **never** upload a private pack as `game01.zip` or `game02.zip`, or it will overwrite the public pack in GCS.
- **Per-pack `README.md`:** Not required by code (`platform-api` only reads `game_manifest.json` + `metadata.json`), but recommended for humans browsing GitHub (see `tests/game01/README.md` and `tests/game02/README.md`).

### Preventing Repeated Questions Between Public & Private Packs
In `gcp-game-rule-builder/.env`, point the generator at your **private** output root while listing **all public pack folders** in `GCP_RULE_EXTRA_MEMORY_ROOTS`:

```env
GCP_RULE_TESTS_ROOT="e:/working/gcp-game-rule-private/tests"
GCP_RULE_GAME_NAME="game01"
GCP_RULE_EXTRA_MEMORY_ROOTS="e:/working/gcp-game-rule-sample/tests/game01,e:/working/gcp-game-rule-sample/tests/game02"
```

Keep `task_ideas_memory.json`, `task_embeddings.json`, and `task_lessons.json` inside the private pack directory so every new generated question is checked against both private history and all public packs (zero repeated tasks).

---

## Workflow: Adding New Tasks Without Touching Game Code

1. Generate new verified tasks with `gcp-game-rule-builder` and place them into `tests/<game>/`.
2. Run the append-only manifest sync helper (preserves all existing task mappings untouched and assigns unique unused BST-matched Pokémon to new tasks):
   ```bash
   python scripts/sync_game_manifest.py --pack-dir ../gcp-game-rule-sample/tests/game01
   python scripts/sync_game_manifest.py --pack-dir ../gcp-game-rule-sample/tests/game02 --check
   ```
3. Add or update `tests/<game>/README.md` for human readability (optional).
4. Re-zip `tests/<game>/` (including `game_manifest.json`) and upload `<game>.zip` to your `GAME_PACKS_BUCKET` — using a **unique** `<game>.zip` name for private packs so you never overwrite `game01.zip` or `game02.zip`. No changes to `platform-api` or `web-game/` required.
