# HKDI & IVE (Lee Wai Lee) / HKIIT Campus Architectural Blueprints (36 Floors)

Deterministic offline architectural blueprints exported directly from [`web-game/scenes.js`](../../web-game/scenes.js).

- **Total Floors:** **36** (6 Unified Connected + 24 HKDI Independent + 6 IVE Independent)
- **Total Walled Rooms:** **254** (0 overlaps, 100% BFS-reachable, 3D vertical lift alignment across G/F → 9/F)
- **Interactive Offline Atlas:** Open [`index.html`](./index.html) directly in any browser (`file://`, zero server required) for clickable floor-matrix navigation, room search (`LW332`, `B004`, `C822`, `LW896`, `D114`, `LW998`), and clickable portal jump links.

## Master Overview Contact Sheets

- [Official Source vs Game Architecture Overlay Diff (All 13 Floors)](./OVERVIEW_SOURCE_VS_GAME_OVERLAY.png)
- [Unified 6 Connected Floors (G/F, 1/F, 2/F, 7/F, 8/F, 9/F)](./OVERVIEW_UNIFIED_6_FLOORS.png)
- [All 36 Floors Master Contact Sheet](./OVERVIEW_ALL_36_FLOORS.png)
- [HKDI 24 Independent Floors (M/F, 2C–6D, 10A–10D)](./OVERVIEW_HKDI_24_INDEPENDENT.png)
- [IVE (LWL) / HKIIT 6 Independent Floors (M/F, LW3–LW6M)](./OVERVIEW_IVE_6_INDEPENDENT.png)

### Official Source vs Game Overlay Diff Preview (All 13 Floors)

![Source vs Game Architectural Overlay Diff](./OVERVIEW_SOURCE_VS_GAME_OVERLAY.png)

Individual 3-panel 1920×660 comparisons live in [`comparisons/`](./comparisons/):
[`01_GF`](./comparisons/compare_01_GF.png) · [`02_MF`](./comparisons/compare_02_MF.png) · [`03_1F`](./comparisons/compare_03_1F.png) · [`04_2F`](./comparisons/compare_04_2F.png) · [`05_3F`](./comparisons/compare_05_3F.png) · [`06_4F`](./comparisons/compare_06_4F.png) · [`07_5F`](./comparisons/compare_07_5F.png) · [`08_6F`](./comparisons/compare_08_6F.png) · [`09_6MF`](./comparisons/compare_09_6MF.png) · [`10_7F`](./comparisons/compare_10_7F.png) · [`11_8F`](./comparisons/compare_11_8F.png) · [`12_9F`](./comparisons/compare_12_9F.png) · [`13_10F`](./comparisons/compare_13_10F.png)

### Unified 6 Connected Floors Preview

![Unified 6 Connected Campus Floors](./OVERVIEW_UNIFIED_6_FLOORS.png)

### Complete 36-Floor Campus Contact Sheet

![All 36 Campus Floors Master Contact Sheet](./OVERVIEW_ALL_36_FLOORS.png)

## All 36 Floor Blueprints

| # | Building | Floor | Name | Scene ID | Active Lift Shafts | Rooms | Blueprint PNG |
|---|---|---|---|---|---|---:|---|
| #01 | HKDI + IVE (Unified) | **G/F** | G/F Plaza · 地下廣場 | `cloudstarter` | HKDI: `A,B,C,D` / IVE: `LW` (split col 77) | 32 | [01_UNIFIED_GF_cloudstarter.png](./01_UNIFIED_GF_cloudstarter.png) |
| #02 | HKDI + IVE (Unified) | **1/F** | 1/F Podium · 一樓平台 | `route1` | HKDI: `A,B,C,D` / IVE: `LW` (split col 77) | 16 | [02_UNIFIED_1F_route1.png](./02_UNIFIED_1F_route1.png) |
| #03 | HKDI + IVE (Unified) | **2A↔2B↔LW2** | 2/F 2A·2B ↔ LW2 · 二樓北平台及李惠利 | `floor_2f` | HKDI: `A,B` / IVE: `LW` (split col 71) | 15 | [03_UNIFIED_2F_floor_2f.png](./03_UNIFIED_2F_floor_2f.png) |
| #04 | HKDI + IVE (Unified) | **7/F** | 7/F Tabletop · 七樓空中平台 | `forest` | HKDI: `A,B,C,D` / IVE: `LW` (split col 77) | 28 | [04_UNIFIED_7F_forest.png](./04_UNIFIED_7F_forest.png) |
| #05 | HKDI + IVE (Unified) | **8/F** | 8/F Tabletop · 八樓空中平台 | `ridge` | HKDI: `A,B,C,D` / IVE: `LW` (split col 77) | 45 | [05_UNIFIED_8F_ridge.png](./05_UNIFIED_8F_ridge.png) |
| #06 | HKDI + IVE (Unified) | **9/F** | 9/F Roof · 九樓天台球場 | `sanctuary` | HKDI: `A,B,C,D` / IVE: `LW` (split col 77) | 7 | [06_UNIFIED_9F_sanctuary.png](./06_UNIFIED_9F_sanctuary.png) |
| #07 | HKDI | **M/F (B)** | M/F Tower B · B座閣樓 | `floor_mf_b` | `B` | 4 | [07_HKDI_MFB_floor_mf_b.png](./07_HKDI_MFB_floor_mf_b.png) |
| #08 | HKDI | **M/F (CD)** | M/F Tower C·D · 南翼閣樓 | `floor_mf_cd` | `C,D` | 1 | [08_HKDI_MFCD_floor_mf_cd.png](./08_HKDI_MFCD_floor_mf_cd.png) |
| #09 | HKDI | **2C** | 2/F Tower C · C座二樓 | `f2_c` | `C` | 1 | [09_HKDI_2C_f2_c.png](./09_HKDI_2C_f2_c.png) |
| #10 | HKDI | **2D** | 2/F Tower D · D座二樓 | `f2_d` | `D` | 1 | [10_HKDI_2D_f2_d.png](./10_HKDI_2D_f2_d.png) |
| #11 | HKDI | **3A** | 3/F Tower A · A座三樓 | `f3_a` | `A` | 8 | [11_HKDI_3A_f3_a.png](./11_HKDI_3A_f3_a.png) |
| #12 | HKDI | **3B** | 3/F Tower B · B座三樓 | `f3_b` | `B` | 2 | [12_HKDI_3B_f3_b.png](./12_HKDI_3B_f3_b.png) |
| #13 | HKDI | **3C** | 3/F Tower C · C座三樓 | `f3_c` | `C` | 2 | [13_HKDI_3C_f3_c.png](./13_HKDI_3C_f3_c.png) |
| #14 | HKDI | **3D** | 3/F Tower D · D座三樓 | `f3_d` | `D` | 2 | [14_HKDI_3D_f3_d.png](./14_HKDI_3D_f3_d.png) |
| #15 | HKDI | **4A** | 4/F Tower A · A座四樓 | `f4_a` | `A` | 4 | [15_HKDI_4A_f4_a.png](./15_HKDI_4A_f4_a.png) |
| #16 | HKDI | **4B** | 4/F Tower B · B座四樓 | `f4_b` | `B` | 1 | [16_HKDI_4B_f4_b.png](./16_HKDI_4B_f4_b.png) |
| #17 | HKDI | **4C** | 4/F Tower C · C座四樓 | `f4_c` | `C` | 1 | [17_HKDI_4C_f4_c.png](./17_HKDI_4C_f4_c.png) |
| #18 | HKDI | **4D** | 4/F Tower D · D座四樓 | `f4_d` | `D` | 2 | [18_HKDI_4D_f4_d.png](./18_HKDI_4D_f4_d.png) |
| #19 | HKDI | **5A** | 5/F Tower A · A座五樓 | `f5_a` | `A` | 2 | [19_HKDI_5A_f5_a.png](./19_HKDI_5A_f5_a.png) |
| #20 | HKDI | **5B** | 5/F Tower B · B座五樓 | `f5_b` | `B` | 1 | [20_HKDI_5B_f5_b.png](./20_HKDI_5B_f5_b.png) |
| #21 | HKDI | **5C** | 5/F Tower C · C座五樓 | `f5_c` | `C` | 2 | [21_HKDI_5C_f5_c.png](./21_HKDI_5C_f5_c.png) |
| #22 | HKDI | **5D** | 5/F Tower D · D座五樓 | `f5_d` | `D` | 2 | [22_HKDI_5D_f5_d.png](./22_HKDI_5D_f5_d.png) |
| #23 | HKDI | **6A** | 6/F Tower A · A座六樓 | `f6_a` | `A` | 4 | [23_HKDI_6A_f6_a.png](./23_HKDI_6A_f6_a.png) |
| #24 | HKDI | **6B** | 6/F Tower B · B座六樓 | `f6_b` | `B` | 2 | [24_HKDI_6B_f6_b.png](./24_HKDI_6B_f6_b.png) |
| #25 | HKDI | **6C** | 6/F Tower C · C座六樓 | `f6_c` | `C` | 1 | [25_HKDI_6C_f6_c.png](./25_HKDI_6C_f6_c.png) |
| #26 | HKDI | **6D** | 6/F Tower D · D座六樓 | `f6_d` | `D` | 1 | [26_HKDI_6D_f6_d.png](./26_HKDI_6D_f6_d.png) |
| #27 | HKDI | **10A** | 10/F Tower A · A座十樓 | `f10_a` | `A` | 1 | [27_HKDI_10A_f10_a.png](./27_HKDI_10A_f10_a.png) |
| #28 | HKDI | **10B** | 10/F Tower B · B座十樓 DFS | `f10_b` | `B` | 3 | [28_HKDI_10B_f10_b.png](./28_HKDI_10B_f10_b.png) |
| #29 | HKDI | **10C** | 10/F Tower C · C座十樓 CDM | `f10_c` | `C` | 4 | [29_HKDI_10C_f10_c.png](./29_HKDI_10C_f10_c.png) |
| #30 | HKDI | **10D** | 10/F Tower D · D座十樓會議室 | `f10_d` | `D` | 2 | [30_HKDI_10D_f10_d.png](./30_HKDI_10D_f10_d.png) |
| #31 | IVE (LWL) | **M/F** | M/F IVE · 李惠利閣樓 | `floor_mf_ive` | `LW` | 5 | [31_IVE_MF_floor_mf_ive.png](./31_IVE_MF_floor_mf_ive.png) |
| #32 | IVE (LWL) | **LW3** | 3/F IVE LWL · 李惠利三樓 | `harbor` | `LW` | 11 | [32_IVE_LW3_harbor.png](./32_IVE_LW3_harbor.png) |
| #33 | IVE (LWL) | **LW4** | 4/F IVE LWL · 李惠利四樓 | `lw4` | `LW` | 9 | [33_IVE_LW4_lw4.png](./33_IVE_LW4_lw4.png) |
| #34 | IVE (LWL) | **LW5** | 5/F IVE LWL · 李惠利五樓 | `lw5` | `LW` | 10 | [34_IVE_LW5_lw5.png](./34_IVE_LW5_lw5.png) |
| #35 | IVE (LWL) | **LW6** | 6/F IVE LWL · 李惠利六樓 | `lw6` | `LW` | 11 | [35_IVE_LW6_lw6.png](./35_IVE_LW6_lw6.png) |
| #36 | IVE (LWL) | **LW6M** | 6M/F IVE LWL · 李惠利六樓閣樓 | `lw6m` | `LW` | 11 | [36_IVE_LW6M_lw6m.png](./36_IVE_LW6M_lw6m.png) |

## Regenerate

```bash
node scripts/export_campus_maps.mjs
```

*(Updates both `docs/campus-maps/` and `exports/campus-maps/`; pass `--out <dir>` to export to a custom directory.)*
