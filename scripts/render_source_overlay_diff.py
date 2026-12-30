#!/usr/bin/env python3
"""
Visual Source-vs-Game Architectural Overlay Diff Generator.

Compares ALL 13 official HKDI & IVE (Lee Wai Lee) floorplan cut-out PNGs directly against
the live `web-game/scenes.js` maps and outputs:
  1. 13 3-panel comparison PNGs (`1920x660`) in `docs/campus-maps/comparisons/`:
     - Panel 1: Official Source Map (auto-cropped, watermark & caption stripped)
     - Panel 2: Direct Alpha Overlay Diff (Source + translucent Game Architecture wireframe)
     - Panel 3: Game Blueprint (tight footprint with room codes & directional lifts)
  2. 1 Master Poster (`docs/campus-maps/OVERVIEW_SOURCE_VS_GAME_OVERLAY.png`) showing
     all 13 Direct Alpha Overlay Diff panels on a single sheet.
"""

import json
import os
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SRC_DIR = r"C:\Users\cyrus\.gemini\antigravity\brain\be2246ee-f478-461b-80cd-eeb9cd3ab473\.user_uploaded"
OUT_BASE = os.path.join(REPO_ROOT, "docs", "campus-maps")
COMP_DIR = os.path.join(OUT_BASE, "comparisons")
MIRROR_COMP_DIR = os.path.join(REPO_ROOT, "exports", "campus-maps", "comparisons")
MIRROR_BASE = os.path.join(REPO_ROOT, "exports", "campus-maps")

FLOOR_SPECS = [
    {"num": 1,  "tag": "GF",  "title": "G/F Plaza · 地下廣場",           "src": "media_1798621482530_ff20ee85.png", "mode": "single", "scenes": ["cloudstarter"]},
    {"num": 2,  "tag": "MF",  "title": "M/F Mezzanine · 閣樓",           "src": "media_1798621490087_79b6799a.png", "mode": "mf",     "scenes": ["floor_mf_b", "floor_mf_cd", "floor_mf_ive"]},
    {"num": 3,  "tag": "1F",  "title": "1/F Podium · 一樓高低台平台",     "src": "media_1798621501880_de162e7f.png", "mode": "single", "scenes": ["route1"]},
    {"num": 4,  "tag": "2F",  "title": "2/F Deck & Towers · 二樓",       "src": "media_1798621513154_52e7e326.png", "mode": "2f",     "scenes": ["floor_2f", "f2_c", "f2_d"]},
    {"num": 5,  "tag": "3F",  "title": "3/F Towers & LW3 · 三樓",        "src": "media_1798621524002_edeaad54.png", "mode": "towers", "scenes": ["f3_a", "f3_b", "f3_c", "f3_d", "harbor"]},
    {"num": 6,  "tag": "4F",  "title": "4/F Towers & LW4 · 四樓",        "src": "media_1798621530793_340e3a66.png", "mode": "towers", "scenes": ["f4_a", "f4_b", "f4_c", "f4_d", "lw4"]},
    {"num": 7,  "tag": "5F",  "title": "5/F Towers & LW5 · 五樓",        "src": "media_1798621560951_63d672ed.png", "mode": "towers", "scenes": ["f5_a", "f5_b", "f5_c", "f5_d", "lw5"]},
    {"num": 8,  "tag": "6F",  "title": "6/F Towers & LW6 · 六樓",        "src": "media_1798621571015_57c69f58.png", "mode": "towers", "scenes": ["f6_a", "f6_b", "f6_c", "f6_d", "lw6"]},
    {"num": 9,  "tag": "6MF", "title": "6M/F IVE LWL · 六樓閣樓",        "src": "media_1798621585546_41ee33c2.png", "mode": "single", "scenes": ["lw6m"]},
    {"num": 10, "tag": "7F",  "title": "7/F Tabletop · 七樓空中平台",    "src": "media_1798621576555_1bd7a74c.png", "mode": "single", "scenes": ["forest"]},
    {"num": 11, "tag": "8F",  "title": "8/F Tabletop · 八樓空中平台",    "src": "media_1798621593938_c8df5898.png", "mode": "single", "scenes": ["ridge"]},
    {"num": 12, "tag": "9F",  "title": "9/F Roof & Tennis · 九樓天台",   "src": "media_1798621607583_e26829b7.png", "mode": "single", "scenes": ["sanctuary"]},
    {"num": 13, "tag": "10F", "title": "10/F Top Pavilions · 十樓",      "src": "media_1798621621004_27c66989.png", "mode": "10f",    "scenes": ["f10_a", "f10_b", "f10_c", "f10_d"]},
]

TILE_COLORS = {
    "#": (15, 23, 42),
    "=": (30, 41, 59),
    ":": (226, 232, 240),
    ".": (241, 245, 249),
    "G": (187, 247, 208),
    "A": (254, 249, 195),
    "B": (219, 234, 254),
    "C": (220, 252, 231),
    "D": (255, 237, 213),
    "L": (243, 232, 255),
    "t": (224, 242, 254),
    "K": (207, 250, 254),
    "W": (56, 189, 248),
    "Q": (254, 215, 170),
    "N": (239, 68, 68),
    "P": (249, 115, 22),
    "E": (165, 243, 252),
}

FONT_CACHE = {}


def get_font(size: int, bold: bool = False):
    key = (size, bold)
    if key in FONT_CACHE:
        return FONT_CACHE[key]
    cands = (
        [r"C:\Windows\Fonts\msjhbd.ttc", r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf"]
        if bold
        else [r"C:\Windows\Fonts\msjh.ttc", r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"]
    )
    for p in cands:
        if os.path.exists(p):
            try:
                FONT_CACHE[key] = ImageFont.truetype(p, size)
                return FONT_CACHE[key]
            except Exception:
                pass
    FONT_CACHE[key] = ImageFont.load_default()
    return FONT_CACHE[key]


def text_size(draw, text, font):
    bb = draw.textbbox((0, 0), text, font=font)
    return bb[2] - bb[0], bb[3] - bb[1]


def load_scenes_from_js() -> dict:
    cmd = [
        "node",
        "-e",
        "import('./web-game/scenes.js').then(m => { process.stdout.write(JSON.stringify(m.SCENES)); })",
    ]
    res = subprocess.run(cmd, cwd=REPO_ROOT, capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def auto_crop_source(img: Image.Image) -> Image.Image:
    """Tightly crop the actual floorplan ink from an official VTC PNG, cleanly excluding:
    - Top scanner borders and the giant pale-cyan top-right floor number watermark ('G/F', '9/F', etc.)
    - Bottom 'HKDI Building' / 'IVE (Lee Wai Lee) Building' caption text."""
    rgb = img.convert("RGB")
    arr = np.array(rgb, dtype=np.int32)
    H, W, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    min_c = np.minimum(np.minimum(r, g), b)
    # Exclude pale-cyan watermark (R>=205, G>=225, B>=225) and light paper noise
    is_watermark = (r >= 205) & (g >= 225) & (b >= 225)
    is_ink = (min_c < 215) & (~is_watermark)

    # Ignore 12px top scanner edge and 4px side/bottom edges
    is_ink[:14, :] = False
    is_ink[-4:, :] = False
    is_ink[:, :4] = False
    is_ink[:, -4:] = False

    row_counts = np.sum(is_ink, axis=1)

    # Strip bottom 2-line caption ('HKDI Building' / 'IVE (Lee Wai Lee)\nBuilding'):
    # Scan upward from bottom past ALL caption lines by finding the HIGHEST clean white band
    # (>= 7 consecutive rows with <= 5 ink px) located below 76% of the image height!
    y_bot = int(H * 0.87)
    best_gap_top = None
    run = 0
    for y in range(int(H * 0.75), H):
        if row_counts[y] <= 5:
            run += 1
            if run == 7 and best_gap_top is None:
                best_gap_top = y - run + 1
        else:
            run = 0
    if best_gap_top is not None:
        nz = np.where(row_counts[:best_gap_top] > 5)[0]
        if len(nz) > 0:
            y_bot = int(nz[-1]) + 2
    else:
        nz = np.where(row_counts[: int(H * 0.88)] > 5)[0]
        if len(nz) > 0:
            y_bot = int(nz[-1]) + 2

    # Ignore faint top-right watermark zone completely when finding y_top:
    # Real building walls/fills always start below ~14% height and have >= 8 ink pixels per row
    ink_body = is_ink[: y_bot + 1, :].copy()
    # Mask top 22% right-half pale-mint residue just in case
    ink_body[: int(H * 0.22), int(W * 0.45) :] &= (min_c[: int(H * 0.22), int(W * 0.45) :] < 185)

    ys = np.where(np.sum(ink_body, axis=1) >= 6)[0]
    xs = np.where(np.sum(ink_body, axis=0) >= 6)[0]
    if len(ys) == 0 or len(xs) == 0:
        return rgb

    y0 = max(0, int(ys[0]) - 4)
    y1 = min(H, int(ys[-1]) + 5)
    x0 = max(0, int(xs[0]) - 4)
    x1 = min(W, int(xs[-1]) + 5)
    return rgb.crop((x0, y0, x1, y1))


def non_void_bbox(grid: list[str]) -> tuple[int, int, int, int]:
    rows = len(grid)
    cols = len(grid[0])
    r0, r1, c0, c1 = rows, -1, cols, -1
    for r in range(rows):
        row = grid[r]
        for c in range(cols):
            if row[c] != "#":
                if r < r0: r0 = r
                if r > r1: r1 = r
                if c < c0: c0 = c
                if c > c1: c1 = c
    if r1 < r0:
        return 0, 0, cols - 1, rows - 1
    return c0, r0, c1, r1


def draw_lift_chevron(draw: ImageDraw.ImageDraw, gx0, gy0, gx1, gy1, facing: str, fill_col, border_col):
    draw.rectangle([gx0, gy0, gx1, gy1], fill=fill_col, outline=border_col, width=2)
    gcx = (gx0 + gx1) // 2
    gcy = (gy0 + gy1) // 2
    s = max(3, min(gx1 - gx0, gy1 - gy0) // 3)
    if facing == "south":
        tri = [(gcx - s, gcy - s // 2), (gcx + s, gcy - s // 2), (gcx, gcy + s)]
    elif facing == "north":
        tri = [(gcx - s, gcy + s // 2), (gcx + s, gcy + s // 2), (gcx, gcy - s)]
    elif facing == "east":
        tri = [(gcx - s // 2, gcy - s), (gcx - s // 2, gcy + s), (gcx + s, gcy)]
    else:
        tri = [(gcx + s // 2, gcy - s), (gcx + s // 2, gcy + s), (gcx - s, gcy)]
    draw.polygon(tri, fill=(255, 255, 255, 255) if len(fill_col) == 4 else (255, 255, 255))


def render_single_scene_tight(sc: dict, overlay_mode: bool = False, tile_px: int = 16) -> Image.Image:
    """Render one scene's tight non-void footprint at `tile_px` per tile."""
    grid = sc["grid"]
    c0, r0, c1, r1 = non_void_bbox(grid)
    cols = max(1, c1 - c0 + 1)
    rows = max(1, r1 - r0 + 1)
    T = tile_px
    W, H = cols * T, rows * T

    img = Image.new("RGBA", (W, H), (0, 0, 0, 0)) if overlay_mode else Image.new("RGB", (W, H), (15, 23, 42))
    draw = ImageDraw.Draw(img)
    court_type = sc.get("courtType")

    for r in range(r0, r1 + 1):
        row_str = grid[r]
        y0 = (r - r0) * T
        y1 = y0 + T - 1
        for c in range(c0, c1 + 1):
            ch = row_str[c]
            x0 = (c - c0) * T
            x1 = x0 + T - 1
            if overlay_mode:
                if ch == "#":
                    continue
                elif ch == "=":
                    draw.rectangle([x0, y0, x1, y1], fill=(6, 182, 212, 165), outline=(34, 211, 238, 235), width=1)
                elif ch in (":", "."):
                    draw.rectangle([x0, y0, x1, y1], fill=(236, 72, 153, 84))
                elif ch == "K":
                    draw.rectangle([x0, y0, x1, y1], fill=(219, 39, 119, 150), outline=(244, 114, 182, 240), width=2)
                elif ch == "W":
                    draw.rectangle([x0, y0, x1, y1], fill=(14, 165, 233, 115), outline=(56, 189, 248, 210), width=1)
                elif ch == "Q":
                    fill_q = (16, 185, 129, 90) if court_type == "tennis" else (245, 158, 11, 90)
                    draw.rectangle([x0, y0, x1, y1], fill=fill_q)
                elif ch == "N":
                    draw.rectangle([x0, y0, x1, y1], fill=(239, 68, 68, 235), outline=(255, 255, 255, 245), width=1)
                elif ch == "P":
                    draw.rectangle([x0, y0, x1, y1], fill=(249, 115, 22, 235), outline=(255, 255, 255, 245), width=1)
                else:
                    draw.rectangle([x0, y0, x1, y1], fill=(56, 189, 248, 36))
            else:
                if ch == "Q" and court_type == "tennis":
                    col = (167, 243, 208)
                else:
                    col = TILE_COLORS.get(ch, (226, 232, 240))
                draw.rectangle([x0, y0, x1, y1], fill=col)
                if ch == "=":
                    draw.rectangle([x0, y0, x1, y1], fill=(30, 41, 59), outline=(71, 85, 105), width=1)
                elif ch == "K":
                    draw.rectangle([x0, y0, x1, y1], fill=(207, 250, 254), outline=(6, 182, 212), width=1)
                elif ch == "N":
                    draw.rectangle([x0, y0, x1, y1], fill=(239, 68, 68), outline=(255, 255, 255), width=1)
                elif ch == "P":
                    draw.rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], fill=(249, 115, 22), outline=(124, 45, 18), width=2)

    if not overlay_mode:
        for rm in sc.get("rooms") or []:
            rx0 = (rm["col"] - c0) * T
            ry0 = (rm["row"] - r0) * T
            rw = rm["wCols"] * T
            rh = rm["hRows"] * T
            code = (rm.get("code") or "").strip()
            if not code or rw < 18 or rh < 14:
                continue
            f_sz = 14 if rw >= 90 and rh >= 36 else (11 if rw >= 50 else 9)
            font = get_font(f_sz, bold=True)
            tw, th = text_size(draw, code, font)
            if tw > rw - 4:
                font = get_font(9, bold=True)
                tw, th = text_size(draw, code, font)
            cx = rx0 + rw // 2
            cy = ry0 + rh // 2
            draw.rounded_rectangle([cx - tw // 2 - 3, cy - th // 2 - 2, cx + tw // 2 + 3, cy + th // 2 + 2], radius=3, fill=(255, 255, 255))
            draw.text((cx - tw // 2, cy - th // 2 - 1), code, font=font, fill=(15, 23, 42))

    for g in sc.get("gates") or []:
        gx0 = (g["col"] - c0) * T
        gy0 = (g["row"] - r0) * T
        gx1 = gx0 + max(1, g.get("w", 2)) * T
        gy1 = gy0 + max(1, g.get("h", 2)) * T
        gt = (g.get("gateType") or "lift").lower()
        facing = (g.get("facing") or "south").lower()

        if gt == "lift":
            fill_c = (37, 99, 235, 235) if overlay_mode else (37, 99, 235)
            bord_c = (191, 219, 254, 255) if overlay_mode else (191, 219, 254)
            draw_lift_chevron(draw, gx0, gy0, gx1, gy1, facing, fill_c, bord_c)
            sh = (g.get("shaft") or "").upper()
            if sh:
                f_sh = get_font(10, bold=True)
                sw, sh_h = text_size(draw, sh, f_sh)
                bx = gx0
                by = max(0, gy0 - sh_h - 3)
                tag_bg = (30, 58, 138, 235) if overlay_mode else (30, 58, 138)
                draw.rounded_rectangle([bx, by, bx + sw + 6, by + sh_h + 2], radius=3, fill=tag_bg)
                draw.text((bx + 3, by), sh, font=f_sh, fill=(255, 255, 255, 255) if overlay_mode else (255, 255, 255))
        else:
            fill_c = (245, 158, 11, 230) if overlay_mode else (217, 119, 6)
            bord_c = (254, 243, 199, 255) if overlay_mode else (253, 230, 138)
            draw.rectangle([gx0, gy0, gx1, gy1], fill=fill_c, outline=bord_c, width=2)
            lbl = "ESC" if gt == "escalator" else "ST"
            f_g = get_font(10, bold=True)
            tw, th = text_size(draw, lbl, f_g)
            draw.text(((gx0 + gx1 - tw) // 2, (gy0 + gy1 - th) // 2 - 1), lbl, font=f_g, fill=(15, 23, 42, 255) if overlay_mode else (255, 255, 255))

    return img


def paste_fit(dst: Image.Image, src_im: Image.Image, box: tuple[int, int, int, int], is_rgba: bool):
    """Fit src_im aspect-preserving into (x0, y0, x1, y1) inside dst."""
    x0, y0, x1, y1 = box
    bw, bh = max(1, x1 - x0), max(1, y1 - y0)
    scale = min(bw / float(src_im.width), bh / float(src_im.height))
    nw = max(1, int(round(src_im.width * scale)))
    nh = max(1, int(round(src_im.height * scale)))
    ox = x0 + (bw - nw) // 2
    oy = y0 + (bh - nh) // 2
    resized = src_im.resize((nw, nh), Image.Resampling.LANCZOS)
    if is_rgba:
        dst.alpha_composite(resized, (ox, oy))
    else:
        dst.paste(resized, (ox, oy))


def render_floor_layer(spec: dict, scenes: dict, target_size: tuple[int, int], overlay_mode: bool = False) -> Image.Image:
    """Render either a single unified scene OR a clean non-overlapping quadrant composite
    for multi-scene floors matching the exact official PDF layout."""
    mode = spec["mode"]
    sids = spec["scenes"]
    W, H = target_size

    if mode == "single":
        im = render_single_scene_tight(scenes[sids[0]], overlay_mode=overlay_mode, tile_px=16)
        return im.resize((W, H), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0)) if overlay_mode else Image.new("RGB", (W, H), (15, 23, 42))

    # Normalized (x0, y0, x1, y1) boxes matching the exact official VTC floorplan quadrant proportions!
    def box(fx0, fy0, fx1, fy1):
        return (int(round(fx0 * W)), int(round(fy0 * H)), int(round(fx1 * W)), int(round(fy1 * H)))

    if mode == "2f":
        # floor_2f already spans 2A+2B (top) + Bridge + LW2 (east) cleanly across the full frame
        base_im = render_single_scene_tight(scenes["floor_2f"], overlay_mode=overlay_mode, tile_px=16).resize((W, H), Image.Resampling.LANCZOS)
        if overlay_mode:
            canvas.alpha_composite(base_im)
        else:
            canvas.paste(base_im, (0, 0))
        # Place standalone 2D (SW) and 2C (SE) neatly into the open SW/SE HKDI spaces
        paste_fit(canvas, render_single_scene_tight(scenes["f2_d"], overlay_mode=overlay_mode), box(0.02, 0.56, 0.30, 0.96), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes["f2_c"], overlay_mode=overlay_mode), box(0.32, 0.56, 0.53, 0.96), overlay_mode)

    elif mode == "mf":
        # M/F: Tower B compact NE block (right of VTC Auditorium void), Tower C/D (South HKDI), IVE M/F (East)
        paste_fit(canvas, render_single_scene_tight(scenes["floor_mf_b"], overlay_mode=overlay_mode), box(0.44, 0.04, 0.70, 0.45), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes["floor_mf_cd"], overlay_mode=overlay_mode), box(0.14, 0.50, 0.66, 0.96), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes["floor_mf_ive"], overlay_mode=overlay_mode), box(0.72, 0.02, 0.99, 0.98), overlay_mode)

    elif mode == "towers":
        # 3/F, 4/F, 5/F, 6/F: 4 independent HKDI square pillars (A NW, B NE, D SW, C SE) + tall slender IVE wing (East)
        a_id, b_id, c_id, d_id, lw_id = sids
        paste_fit(canvas, render_single_scene_tight(scenes[a_id], overlay_mode=overlay_mode), box(0.01, 0.14, 0.31, 0.48), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes[b_id], overlay_mode=overlay_mode), box(0.36, 0.14, 0.64, 0.46), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes[d_id], overlay_mode=overlay_mode), box(0.01, 0.64, 0.31, 0.98), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes[c_id], overlay_mode=overlay_mode), box(0.36, 0.56, 0.64, 0.98), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes[lw_id], overlay_mode=overlay_mode), box(0.67, 0.02, 0.99, 0.98), overlay_mode)

    elif mode == "10f":
        # 10/F: 4 standalone HKDI rooftop pavilions (no IVE!)
        a_id, b_id, c_id, d_id = sids
        paste_fit(canvas, render_single_scene_tight(scenes[a_id], overlay_mode=overlay_mode), box(0.02, 0.04, 0.44, 0.44), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes[b_id], overlay_mode=overlay_mode), box(0.50, 0.04, 0.96, 0.44), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes[d_id], overlay_mode=overlay_mode), box(0.02, 0.54, 0.44, 0.96), overlay_mode)
        paste_fit(canvas, render_single_scene_tight(scenes[c_id], overlay_mode=overlay_mode), box(0.50, 0.54, 0.96, 0.96), overlay_mode)

    return canvas


def fit_box(src_w: int, src_h: int, box_w: int, box_h: int) -> tuple[int, int, int, int]:
    scale = min(box_w / float(src_w), box_h / float(src_h))
    nw = max(1, int(round(src_w * scale)))
    nh = max(1, int(round(src_h * scale)))
    ox = (box_w - nw) // 2
    oy = (box_h - nh) // 2
    return ox, oy, nw, nh


def render_comparison(spec: dict, scenes: dict) -> tuple[str, Image.Image]:
    src_path = os.path.join(SRC_DIR, spec["src"])
    src_raw = Image.open(src_path)
    src_crop = auto_crop_source(src_raw)

    total_rooms = sum(len(scenes[sid].get("rooms") or []) for sid in spec["scenes"])
    total_gates = sum(len(scenes[sid].get("gates") or []) for sid in spec["scenes"])

    W, H = 1920, 660
    canvas = Image.new("RGB", (W, H), (15, 23, 42))
    draw = ImageDraw.Draw(canvas)

    # Top Header Bar
    draw.rectangle([0, 0, W, 56], fill=(2, 6, 23))
    draw.line([(0, 56), (W, 56)], fill=(56, 189, 248), width=2)

    badge_txt = f"{spec['num']:02d} · {spec['tag']}"
    f_b = get_font(16, bold=True)
    bw, _ = text_size(draw, badge_txt, f_b)
    draw.rounded_rectangle([18, 12, 18 + bw + 20, 44], radius=6, fill=(14, 165, 233))
    draw.text((28, 18), badge_txt, font=f_b, fill=(255, 255, 255))

    title_x = 18 + bw + 34
    draw.text((title_x, 9), f"Source vs Game Architectural Overlay Diff — {spec['title']}", font=get_font(18, bold=True), fill=(248, 250, 252))
    scene_list = ", ".join(spec["scenes"])
    draw.text((title_x, 35), f"Source: {spec['src']}   |   Scenes: [{scene_list}]   |   Rooms: {total_rooms}   |   Portals: {total_gates}", font=get_font(11, bold=False), fill=(148, 163, 184))

    legend_items = [
        ("Walls (=)", (6, 182, 212)),
        ("Corridor/Bridge", (236, 72, 153)),
        ("Lifts (Dir)", (37, 99, 235)),
        ("Esc/Stairs", (245, 158, 11)),
    ]
    lx = W - 520
    f_leg = get_font(12, bold=True)
    for lbl, col in legend_items:
        draw.rounded_rectangle([lx, 18, lx + 14, 34], radius=3, fill=col, outline=(226, 232, 240), width=1)
        draw.text((lx + 20, 18), lbl, font=f_leg, fill=(226, 232, 240))
        tw, _ = text_size(draw, lbl, f_leg)
        lx += tw + 34

    # 3 Equal Panels: 616 x 558 at y = 68..626
    PW, PH = 616, 558
    HEAD_H = 30
    VIEW_W, VIEW_H = PW - 16, PH - HEAD_H - 16
    panel_xs = [20, 652, 1284]
    panel_titles = [
        ("1. OFFICIAL SOURCE MAP (VTC Floorplan)", (71, 85, 105)),
        ("2. DIRECT ALPHA OVERLAY DIFF (Source + Game Wireframe)", (219, 39, 119)),
        ("3. GAME BLUEPRINT (web-game/scenes.js)", (13, 148, 136)),
    ]

    ox, oy, nw, nh = fit_box(src_crop.width, src_crop.height, VIEW_W, VIEW_H)
    src_resized = src_crop.resize((nw, nh), Image.Resampling.LANCZOS)
    overlay_rgba = render_floor_layer(spec, scenes, (nw, nh), overlay_mode=True)
    blueprint_rgb = render_floor_layer(spec, scenes, (nw, nh), overlay_mode=False)

    overlay_comp = src_resized.convert("RGBA")
    overlay_comp.alpha_composite(overlay_rgba)
    overlay_comp_rgb = overlay_comp.convert("RGB")

    panel_imgs = [src_resized, overlay_comp_rgb, blueprint_rgb]
    panel_bgs = [(255, 255, 255), (255, 255, 255), (15, 23, 42)]

    for i in range(3):
        px = panel_xs[i]
        py = 68
        ptitle, accent = panel_titles[i]
        draw.rounded_rectangle([px, py, px + PW, py + PH], radius=8, fill=(30, 41, 59), outline=(71, 85, 105), width=1)
        draw.rounded_rectangle([px, py, px + PW, py + HEAD_H], radius=8, fill=accent)
        draw.rectangle([px, py + HEAD_H - 8, px + PW, py + HEAD_H], fill=accent)
        draw.text((px + 12, py + 6), ptitle, font=get_font(13, bold=True), fill=(255, 255, 255))

        vx = px + 8
        vy = py + HEAD_H + 8
        draw.rectangle([vx, vy, vx + VIEW_W, vy + VIEW_H], fill=panel_bgs[i])
        canvas.paste(panel_imgs[i], (vx + ox, vy + oy))

    draw.text(
        (20, 634),
        "Cyan = Game Structural Walls (=)  |  Magenta = Game Walkable Corridors / Link-Bridges (:, K)  |  Blue Triangles = Single Directional Lifts  |  Amber = Sky Escalator / Stairs",
        font=get_font(11, bold=False),
        fill=(148, 163, 184),
    )

    out_name = f"compare_{spec['num']:02d}_{spec['tag']}.png"
    out_path = os.path.join(COMP_DIR, out_name)
    canvas.save(out_path, "PNG", optimize=True)

    card = Image.new("RGB", (VIEW_W, VIEW_H), (255, 255, 255))
    card.paste(overlay_comp_rgb, (ox, oy))
    return out_path, card


def render_master_overview(cards: list[tuple[dict, Image.Image]], out_path: str):
    cols = 4
    rows = 4
    cell_w = 580
    cell_h = 460
    pad = 16
    header_h = 84
    label_h = 28

    W = pad + cols * (cell_w + pad)
    H = header_h + pad + rows * (cell_h + label_h + pad) + 12
    sheet = Image.new("RGB", (W, H), (15, 23, 42))
    draw = ImageDraw.Draw(sheet)

    draw.rectangle([0, 0, W, header_h], fill=(2, 6, 23))
    draw.line([(0, header_h), (W, header_h)], fill=(219, 39, 119), width=3)
    draw.text((24, 12), "HKDI & IVE (Lee Wai Lee) — All 13 Floors: Official Source vs Game Architecture Overlay Diff", font=get_font(28, bold=True), fill=(248, 250, 252))
    draw.text((24, 50), "Direct Alpha Overlay: Official VTC Floorplan Cut-Outs + Game Wireframe (Cyan = Walls, Magenta = Corridors/Bridges, Blue = Directional Lifts, Amber = Esc/Stairs)", font=get_font(15, bold=False), fill=(148, 163, 184))

    f_lbl = get_font(14, bold=True)
    for idx, (spec, card_im) in enumerate(cards):
        r = idx // cols
        c = idx % cols
        x0 = pad + c * (cell_w + pad)
        y0 = header_h + pad + r * (cell_h + label_h + pad)

        draw.rounded_rectangle([x0, y0, x0 + cell_w, y0 + cell_h + label_h], radius=8, fill=(30, 41, 59), outline=(71, 85, 105), width=1)
        draw.text((x0 + 10, y0 + 5), f"#{spec['num']:02d} {spec['tag']} · {spec['title']}", font=f_lbl, fill=(248, 250, 252))
        resized = card_im.resize((cell_w - 8, cell_h - 8), Image.Resampling.LANCZOS)
        sheet.paste(resized, (x0 + 4, y0 + label_h + 4))

    lx0 = pad + 1 * (cell_w + pad)
    ly0 = header_h + pad + 3 * (cell_h + label_h + pad)
    lw = 3 * cell_w + 2 * pad
    lh = cell_h + label_h
    draw.rounded_rectangle([lx0, ly0, lx0 + lw, ly0 + lh], radius=10, fill=(2, 6, 23), outline=(56, 189, 248), width=2)
    draw.text((lx0 + 28, ly0 + 24), "How to Read This Visual Diff Poster", font=get_font(24, bold=True), fill=(248, 250, 252))

    guide = [
        ("Cyan Solid / Outline (=)", (6, 182, 212), "Game structural walls — traces the room walls of the official VTC source floorplan."),
        ("Magenta Tint (:, ., K)", (236, 72, 153), "Game walkable corridors, open plazas, and Link-Bridges (1/F -> LW113, 2/F, 7/F, 8/F, 9/F)."),
        ("Blue Directional Square (N / S / E / W)", (37, 99, 235), "Single Lift Core per shaft (A, B, C, D, LW) with white door-facing triangle & shaft badge."),
        ("Amber Square (ESC / ST)", (245, 158, 11), "Sky Escalator (G/F <-> 1/F <-> 7/F) and 1/F <-> 2/F Podium Staircase."),
        ("Red Net / Orange BBQ (N, P)", (239, 68, 68), "Solid 9/F LW998 Tennis Net line and compact outdoor BBQ grills."),
    ]
    gy = ly0 + 78
    for title_g, col_g, desc_g in guide:
        draw.rounded_rectangle([lx0 + 28, gy + 2, lx0 + 52, gy + 26], radius=4, fill=col_g, outline=(226, 232, 240), width=1)
        draw.text((lx0 + 66, gy), title_g, font=get_font(17, bold=True), fill=(248, 250, 252))
        draw.text((lx0 + 66, gy + 25), desc_g, font=get_font(14, bold=False), fill=(148, 163, 184))
        gy += 64

    draw.text(
        (lx0 + 28, ly0 + lh - 44),
        "Full 3-panel 1920x660 comparisons saved in docs/campus-maps/comparisons/compare_01_GF.png .. compare_13_10F.png",
        font=get_font(15, bold=True),
        fill=(56, 189, 248),
    )

    sheet.save(out_path, "PNG", optimize=True)


def main():
    os.makedirs(COMP_DIR, exist_ok=True)
    os.makedirs(MIRROR_COMP_DIR, exist_ok=True)
    scenes = load_scenes_from_js()

    cards = []
    for spec in FLOOR_SPECS:
        out_path, card = render_comparison(spec, scenes)
        cards.append((spec, card))
        dst_m = os.path.join(MIRROR_COMP_DIR, os.path.basename(out_path))
        Image.open(out_path).save(dst_m, "PNG", optimize=True)
        print(f"Rendered {os.path.basename(out_path)} ({os.path.getsize(out_path)} B)")

    master_path = os.path.join(OUT_BASE, "OVERVIEW_SOURCE_VS_GAME_OVERLAY.png")
    render_master_overview(cards, master_path)
    mirror_master = os.path.join(MIRROR_BASE, "OVERVIEW_SOURCE_VS_GAME_OVERLAY.png")
    Image.open(master_path).save(mirror_master, "PNG", optimize=True)
    print(f"Rendered master overlay poster: {master_path} ({os.path.getsize(master_path)} B)")


if __name__ == "__main__":
    main()
