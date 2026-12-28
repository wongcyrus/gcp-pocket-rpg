# Third-Party Notices & Attributions

This project is a **non-commercial, educational fan project** created to help students learn Google Cloud Platform through hands-on labs.

## Non-Affiliation Disclaimer

- **Pokémon / Pocket Monsters** and all related character names, sprites, artwork, item icons, and trademarks are the property of **Nintendo, Creatures Inc., and GAME FREAK inc.** (The Pokémon Company). **They are NOT public domain and are NOT covered by this repository's MIT License.**
- **Google Cloud**, **Gemini**, **Gemma**, **Cloud Run**, **Cloud Workflows**, **Firestore**, **Firebase**, and related logos/icons are trademarks of **Google LLC**.
- This project is **not affiliated with, endorsed by, sponsored by, or approved by** Nintendo, Creatures Inc., GAME FREAK inc., The Pokémon Company, or Google LLC.

## Referenced Assets & Sources

| Asset Category | Location | Source / Reference | Rights |
| --- | --- | --- | --- |
| Monster sprites, back-sprites, artwork, ball icons | `web-game/assets/monsters/`, `web-game/assets/artwork/`, `web-game/assets/items/` | [PokeAPI/sprites](https://github.com/PokeAPI/sprites) | Characters/artwork © Nintendo / Creatures Inc. / GAME FREAK inc. |
| Retro 32x32 overworld tileset & character references | `web-game/assets/firered/`, `web-game/assets/world/` | [blackscythe123/FireRed-RPG](https://github.com/blackscythe123/FireRed-RPG) | Visual style/tiles derived from FireRed © Nintendo / GAME FREAK inc. |
| Cloud service icons | `web-game/assets/gcp-icons/` | Google Cloud Architecture Icons | © Google LLC (subject to Google Cloud brand guidelines) |
| Platform API, Grader Worker, Workflows YAML, Terraform, scripts, docs | `src/`, `terraform/`, `scripts/`, `tests/`, `docs/` | Original project code | [MIT License](./LICENSE) |

## Note for Public Redistribution or Commercial Use

If you fork this repository for **public distribution, SaaS, or commercial use**, you should **replace** all Pokémon sprites, names, and FireRed tilesets inside `web-game/assets/` with original or CC0/licensed monster art (for example from [OpenGameArt.org](https://opengameart.org/)) and keep only the MIT-licensed engine, grader, and Google Cloud lab integrations.
