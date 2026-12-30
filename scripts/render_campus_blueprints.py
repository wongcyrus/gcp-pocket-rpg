import json
import os
import sys
from PIL import Image, ImageDraw, ImageFont

TILE_COLORS = {
    "#": (15, 23, 42),       # Dark navy void / diagrid sky
    "=": (30, 41, 59),       # Crisp dark structural wall
    ":": (226, 232, 240),    # Light grey indoor corridor
    ".": (241, 245, 249),    # Outdoor courtyard / terrace stone
    "G": (187, 247, 208),    # Courtyard lawn / grass
    "A": (254, 249, 195),    # Tower A room floor (warm yellow)
    "B": (219, 234, 254),    # Tower B room floor (sky blue)
    "C": (220, 252, 231),    # Tower C room floor (mint green)
    "D": (255, 237, 213),    # Tower D room floor (soft orange)
    "L": (243, 232, 255),    # IVE LW room floor (soft lavender)
    "t": (224, 242, 254),    # Study / encounter zone floor
    "K": (207, 250, 254),    # Glass link-bridge
    "W": (56, 189, 248),     # Swimming pool
    "Q": (254, 215, 170),    # Sports court (basketball hardwood)
    "N": (239, 68, 68),      # Solid tennis net line
    "P": (249, 115, 22),     # Solid BBQ grill square
    "E": (165, 243, 252),    # Escalator span
}

PORTAL_STYLES = {
    "lift":      {"bg": (37, 99, 235),  "border": (191, 219, 254), "tag": "LIFT"},
    "escalator": {"bg": (8, 145, 178),  "border": (165, 243, 252), "tag": "ESC"},
    "stairs":    {"bg": (217, 119, 6),  "border": (253, 230, 138), "tag": "STAIRS"},
    "bridge":    {"bg": (219, 39, 119), "border": (251, 207, 232), "tag": "BRIDGE"},
    "courtyard": {"bg": (5, 150, 105),  "border": (167, 243, 208), "tag": "PLAZA"},
}

TOWER_ACCENTS = {
    "A": (202, 138, 4),
    "B": (37, 99, 235),
    "C": (22, 163, 74),
    "D": (234, 88, 12),
    "L": (124, 58, 237),
}


def load_font(size: int, bold: bool = False):
    candidates = (
        [r"C:\Windows\Fonts\msjhbd.ttc", r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf"]
        if bold
        else [r"C:\Windows\Fonts\msjh.ttc", r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"]
    )
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


FONT_CACHE = {}


def get_font(size: int, bold: bool = False):
    key = (size, bold)
    if key not in FONT_CACHE:
        FONT_CACHE[key] = load_font(size, bold)
    return FONT_CACHE[key]


def sanitize_glyphs(text: str) -> str:
    if not text:
        return ""
    s = (
        str(text)
        .replace("↔", "+")
        .replace("◀", "←")
        .replace("▶", "→")
    )
    return "".join(ch for ch in s if ord(ch) < 0x1F000 and ch not in "🛗🌉🚶🔭✨")


def text_size(draw: ImageDraw.ImageDraw, text: str, font) -> tuple[int, int]:
    bbox = draw.textbbox((0, 0), sanitize_glyphs(text), font=font)
    return bbox[2] - bbox[0], bbox[3] - bbox[1]


def fit_text(draw: ImageDraw.ImageDraw, text: str, font, max_w: int) -> str:
    if not text:
        return ""
    w, _ = text_size(draw, text, font)
    if w <= max_w:
        return text
    s = text
    while len(s) > 1:
        s = s[:-1]
        tw, _ = text_size(draw, s + "…", font)
        if tw <= max_w:
            return s + "…"
    return ""


def infer_gate_kind(gate: dict) -> str:
    gt = (gate.get("gateType") or "").lower().strip()
    if gt in PORTAL_STYLES:
        return gt
    lbl = (gate.get("label") or "").upper()
    if "LIFT" in lbl or "電梯" in lbl:
        return "lift"
    if "天橋" in lbl or "BRIDGE" in lbl:
        return "bridge"
    if "ESCALATOR" in lbl or "天梯" in lbl or "扶手" in lbl:
        return "escalator"
    if "STAIRS" in lbl or "樓梯" in lbl:
        return "stairs"
    if "COURTYARD" in lbl or "地面廣場" in lbl:
        return "courtyard"
    return "lift"


def clean_gate_label(gate: dict, scene_lookup: dict) -> str:
    kind = infer_gate_kind(gate)
    tag = PORTAL_STYLES[kind]["tag"]
    target_id = gate.get("targetScene", "")
    target_sc = scene_lookup.get(target_id, {})
    target_fc = sanitize_glyphs(target_sc.get("floorCode") or target_id)
    target_b = target_sc.get("building") or ""
    raw = (gate.get("label") or "").strip()

    cleaned = "".join(ch for ch in raw if ord(ch) < 0x1F000 and ch not in "🛗🌉🚶🔭✨")
    cleaned = " ".join(cleaned.split())

    if kind == "bridge":
        return f"BRIDGE -> {target_b} {target_fc}"
    if kind == "courtyard":
        return f"PLAZA -> {target_b} {target_fc}"
    if kind == "stairs":
        arrow = "▲" if "▲" in cleaned or "2/F" in cleaned else "▼"
        return f"STAIRS {arrow} {target_fc}"
    if kind == "escalator":
        arrow = "↗" if "↗" in cleaned or "▲" in cleaned else "↙"
        return f"ESC {arrow} {target_fc}"
    arrow = "▲" if "▲" in cleaned else ("▼" if "▼" in cleaned else "")
    shaft_code = (gate.get("shaft") or "").upper().strip()
    if shaft_code and not arrow:
        return "IVE LIFT" if shaft_code == "LW" else f"LIFT {shaft_code}"
    shaft = ""
    upper = cleaned.upper()
    for pat in ("LIFT C/D", "LIFT A", "LIFT B", "LIFT C", "LIFT D", "IVE LIFT", "LIFT"):
        if pat in upper:
            shaft = pat.replace("LIFT", "").strip()
            break
    prefix = f"LIFT {shaft}".strip() if shaft else tag
    return f"{prefix} {arrow} {target_fc}".strip()


def rects_overlap(a, b, pad=2):
    return not (a[2] + pad <= b[0] or a[0] - pad >= b[2] or a[3] + pad <= b[1] or a[1] - pad >= b[3])


def draw_dashed_vline(draw: ImageDraw.ImageDraw, x: int, y0: int, y1: int, color, dash=8, gap=5, width=2):
    y = y0
    while y < y1:
        draw.line([(x, y), (x, min(y1, y + dash))], fill=color, width=width)
        y += dash + gap


def render_blueprint(scene: dict, index_num: int, total_count: int, scene_lookup: dict, out_path: str):
    grid = scene["grid"]
    rows = len(grid)
    cols = len(grid[0]) if rows else 76
    # Use crisp 4:3 canvas dynamically scaled for 112x78 unified scenes vs 76x54 independent scenes
    W, H = (1600, 1200) if (cols > 80 or rows > 60) else (1280, 960)
    HEADER_H = 68
    LEGEND_H = 52
    TOP_RULER = 20
    SIDE_PAD = 42
    avail_w = W - 2 * SIDE_PAD
    avail_h = H - HEADER_H - TOP_RULER - LEGEND_H - 10
    TILE = max(6, min(avail_w // cols, avail_h // rows))
    map_w = cols * TILE
    map_h = rows * TILE
    OX = (W - map_w) // 2
    OY = HEADER_H + TOP_RULER + max(0, (avail_h - map_h) // 2)

    img = Image.new("RGB", (W, H), (15, 23, 42))
    draw = ImageDraw.Draw(img)

    # 1. Top Header Bar
    building = scene.get("building", "HKDI")
    if building == "BOTH":
        b_accent = (13, 148, 136)   # Teal for Unified HKDI + IVE
        b_label = "HKDI + IVE"
    elif building == "IVE":
        b_accent = (139, 92, 246)
        b_label = "IVE (LWL)"
    else:
        b_accent = (59, 130, 246)
        b_label = "HKDI"

    draw.rectangle([0, 0, W, 68], fill=(15, 23, 42))
    draw.rectangle([0, 0, 8, 68], fill=b_accent)
    draw.line([(0, 68), (W, 68)], fill=(51, 65, 85), width=2)

    # Building Pill
    f_pill = get_font(15, bold=True)
    pw, _ = text_size(draw, b_label, f_pill)
    draw.rounded_rectangle([20, 14, 20 + pw + 22, 48], radius=6, fill=b_accent)
    draw.text((31, 21), b_label, font=f_pill, fill=(255, 255, 255))

    # Floor Code Pill
    fc = sanitize_glyphs(scene.get("floorCode", ""))
    f_fc = get_font(16, bold=True)
    fcw, _ = text_size(draw, fc, f_fc)
    fx = 20 + pw + 32
    draw.rounded_rectangle([fx, 14, fx + fcw + 22, 48], radius=6, fill=(30, 41, 59), outline=(100, 116, 139), width=1)
    draw.text((fx + 11, 20), fc, font=f_fc, fill=(248, 250, 252))

    # Scene Title + Metadata
    tx = fx + fcw + 36
    f_title = get_font(19, bold=True)
    f_sub = get_font(12, bold=False)
    draw.text((tx, 11), sanitize_glyphs(scene.get("name", scene["id"])), font=f_title, fill=(248, 250, 252))
    rooms_cnt = len(scene.get("rooms") or [])
    gates_cnt = len(scene.get("gates") or [])
    if building == "BOTH":
        hs = "·".join(scene.get("hkdiShafts") or [])
        ivs = "·".join(scene.get("iveShafts") or [])
        scol = scene.get("iveSplitCol", 53)
        meta_line = f"ID: {scene['id']}  |  Grid: {cols}×{rows}  |  HKDI: [{hs}]  |  IVE: [{ivs}]  |  Split Col: {scol}  |  Rooms: {rooms_cnt}  |  Portals: {gates_cnt}"
    else:
        shafts_str = " · ".join(scene.get("shafts") or [])
        meta_line = f"Scene ID: {scene['id']}   |   Grid: {cols}×{rows}   |   Active Lift Shafts: [{shafts_str}]   |   Rooms: {rooms_cnt}   |   Portals: {gates_cnt}"
    draw.text((tx, 41), meta_line, font=f_sub, fill=(148, 163, 184))

    # Right index badge
    idx_txt = f"#{index_num:02d} / {total_count}"
    f_idx = get_font(14, bold=True)
    iw, _ = text_size(draw, idx_txt, f_idx)
    draw.rounded_rectangle([W - iw - 34, 18, W - 16, 48], radius=6, fill=(30, 41, 59), outline=(71, 85, 105), width=1)
    draw.text((W - iw - 25, 24), idx_txt, font=f_idx, fill=(203, 213, 225))

    # 2. Coordinate Rulers
    f_ruler = get_font(10, bold=False)
    for c in range(0, cols, 5):
        draw.text((OX + c * TILE + 2, OY - 15), str(c), font=f_ruler, fill=(100, 116, 139))
    for r in range(0, rows, 5):
        label_r = str(r)
        rw_t, _ = text_size(draw, label_r, f_ruler)
        draw.text((OX - rw_t - 6, OY + r * TILE + 1), label_r, font=f_ruler, fill=(100, 116, 139))

    # 3. Tile Grid Rendering
    court_type = scene.get("courtType")
    draw.rectangle([OX - 1, OY - 1, OX + map_w + 1, OY + map_h + 1], outline=(71, 85, 105), width=1)

    for r in range(rows):
        row_str = grid[r]
        y0 = OY + r * TILE
        y1 = y0 + TILE - 1
        for c in range(cols):
            ch = row_str[c]
            x0 = OX + c * TILE
            x1 = x0 + TILE - 1
            if ch == "Q" and court_type == "tennis":
                color = (167, 243, 208)
            else:
                color = TILE_COLORS.get(ch, (226, 232, 240))
            draw.rectangle([x0, y0, x1, y1], fill=color)

            if ch == "#":
                if (r + c) % 2 == 0:
                    draw.line([(x0, y0), (x1, y1)], fill=(25, 37, 58), width=1)
                else:
                    draw.line([(x1, y0), (x0, y1)], fill=(25, 37, 58), width=1)
            elif ch == "=":
                draw.rectangle([x0, y0, x1, y1], fill=(30, 41, 59), outline=(51, 65, 85), width=1)
            elif ch == "K":
                draw.rectangle([x0, y0, x1, y1], fill=(207, 250, 254), outline=(6, 182, 212), width=1)
            elif ch == "W":
                if r % 2 == 0:
                    draw.line([(x0, y0 + TILE // 2), (x1, y0 + TILE // 2)], fill=(125, 211, 252), width=1)
            elif ch == "N":
                draw.rectangle([x0, y0, x1, y1], fill=(239, 68, 68), outline=(255, 255, 255), width=1)
                draw.line([(x0, y0 + TILE // 2), (x1, y0 + TILE // 2)], fill=(255, 255, 255), width=2)
            elif ch == "P":
                draw.rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], fill=(249, 115, 22), outline=(124, 45, 18), width=2)
                g1 = max(2, TILE // 3)
                g2 = max(g1 + 2, (2 * TILE) // 3)
                draw.line([(x0 + 3, y0 + g1), (x1 - 3, y0 + g1)], fill=(255, 237, 213), width=1)
                draw.line([(x0 + 3, y0 + g2), (x1 - 3, y0 + g2)], fill=(255, 237, 213), width=1)
            elif ch == "t":
                d1 = max(2, TILE // 3)
                d2 = max(d1 + 2, (2 * TILE) // 3)
                draw.point((x0 + d1, y0 + d1), fill=(148, 163, 184))
                draw.point((x0 + d2, y0 + d2), fill=(148, 163, 184))
            elif ch in (":", "."):
                grid_col = (215, 223, 234) if ch == ":" else (228, 234, 242)
                draw.line([(x0, y1), (x1, y1)], fill=grid_col, width=1)
                draw.line([(x1, y0), (x1, y1)], fill=grid_col, width=1)

    # 3b. Position-Aware Building Split Line on Unified ("BOTH") Scenes
    placed_pills = []
    if building == "BOTH" and isinstance(scene.get("iveSplitCol"), int):
        scol = scene["iveSplitCol"]
        sx_line = OX + scol * TILE
        draw_dashed_vline(draw, sx_line, OY, OY + map_h, (219, 39, 119), dash=7, gap=5, width=2)
        f_sp = get_font(10, bold=True)
        sp_txt = f"← HKDI | IVE → (col {scol})"
        sw_t, sh_t = text_size(draw, sp_txt, f_sp)
        sbox = (sx_line - sw_t // 2 - 6, OY + 4, sx_line + sw_t // 2 + 6, OY + sh_t + 10)
        draw.rounded_rectangle(sbox, radius=4, fill=(131, 24, 67), outline=(244, 114, 182), width=1)
        draw.text((sbox[0] + 6, sbox[1] + 2), sp_txt, font=f_sp, fill=(255, 255, 255))
        placed_pills.append(sbox)

    # 4. Rooms: Accent Left Bar + High-Contrast Code & Short Title
    for rm in scene.get("rooms") or []:
        rx0 = OX + rm["col"] * TILE
        ry0 = OY + rm["row"] * TILE
        rw = rm["wCols"] * TILE
        rh = rm["hRows"] * TILE
        accent = TOWER_ACCENTS.get(rm.get("tower", "A"), (71, 85, 105))
        draw.rectangle([rx0 + 1, ry0 + 1, rx0 + min(4, rw - 1), ry0 + rh - 2], fill=accent)

        code = (rm.get("code") or "").strip()
        title = (rm.get("title") or "").strip()
        max_tw = max(12, rw - 8)
        f_code = get_font(12, bold=True)
        for sz in (13, 12, 11, 10, 9):
            cand = get_font(sz, bold=True)
            cw_t, ch_t = text_size(draw, code, cand)
            if cw_t <= max_tw and ch_t <= rh - 4:
                f_code = cand
                break
        code_txt = fit_text(draw, code, f_code, max_tw)
        cw_t, ch_t = text_size(draw, code_txt, f_code)

        show_title = bool(title) and rh >= 32 and rw >= 48
        title_txt = ""
        f_tit = get_font(10 if rw >= 80 else 9, bold=False)
        tw_t, th_t = 0, 0
        if show_title:
            title_txt = fit_text(draw, title, f_tit, max_tw)
            if title_txt:
                tw_t, th_t = text_size(draw, title_txt, f_tit)
            else:
                show_title = False

        # Shift label up if a solid tennis net 'N' cuts through the room midline
        has_mid_net = False
        mid_r = rm["row"] + rm["hRows"] // 2
        if 0 <= mid_r < rows:
            for cc in range(rm["col"], min(cols, rm["col"] + rm["wCols"])):
                if grid[mid_r][cc] == "N":
                    has_mid_net = True
                    break

        total_h = ch_t + (th_t + 4 if show_title else 0)
        if has_mid_net and rh >= 80:
            ty_start = ry0 + max(6, rh // 4 - total_h // 2)
        else:
            ty_start = ry0 + max(3, (rh - total_h) // 2)
        cx_room = rx0 + rw // 2

        plate_w = min(rw - 4, max(cw_t, tw_t) + 12)
        plate_h = min(rh - 2, total_h + 10)
        px0 = max(rx0 + 2, cx_room - plate_w // 2)
        py0 = max(ry0 + 1, ty_start - 4)
        draw.rounded_rectangle([px0, py0, px0 + plate_w, py0 + plate_h], radius=4, fill=(255, 255, 255))
        placed_pills.append((px0, py0, px0 + plate_w, py0 + plate_h))

        draw.text((cx_room - cw_t // 2, ty_start), code_txt, font=f_code, fill=(15, 23, 42))
        if show_title:
            draw.text((cx_room - tw_t // 2, ty_start + ch_t + 4), title_txt, font=f_tit, fill=(51, 65, 85))

        if rm.get("tour3dUrl") and rw >= 45 and rh >= 26:
            f_3d = get_font(9, bold=True)
            t3 = "3D"
            w3, h3 = text_size(draw, t3, f_3d)
            bx = rx0 + rw - w3 - 8
            by = ry0 + 3
            draw.rounded_rectangle([bx, by, bx + w3 + 6, by + h3 + 3], radius=3, fill=(14, 165, 233))
            draw.text((bx + 3, by + 1), t3, font=f_3d, fill=(255, 255, 255))

    # 5. Reserve gate footprints, then place Bridge/Split-level labels cleanly
    for g in scene.get("gates") or []:
        gx0 = OX + g["col"] * TILE
        gy0 = OY + g["row"] * TILE
        gw = max(1, g.get("w", 2)) * TILE
        gh = max(1, g.get("h", 2)) * TILE
        placed_pills.append((gx0, gy0, gx0 + gw, gy0 + gh))

    f_bl = get_font(10, bold=True)
    for bl in scene.get("bridgeLabels") or []:
        btxt = sanitize_glyphs(bl.get("text") or "").strip()
        if not btxt:
            continue
        bx = OX + int(bl.get("col", 0) * TILE)
        by = OY + int(bl.get("row", 0) * TILE)
        bw, bh = text_size(draw, btxt, f_bl)
        bx = max(OX + 4, min(OX + map_w - bw - 12, bx - bw // 2))
        by = max(OY + 4, min(OY + map_h - bh - 8, by))
        rect = (bx - 5, by - 3, bx + bw + 5, by + bh + 4)
        if any(rects_overlap(rect, other, pad=1) for other in placed_pills):
            for dy in (-bh - 12, bh + 12, -2 * bh - 18, 2 * bh + 18):
                ny = max(OY + 4, min(OY + map_h - bh - 8, by + dy))
                cand = (bx - 5, ny - 3, bx + bw + 5, ny + bh + 4)
                if not any(rects_overlap(cand, other, pad=1) for other in placed_pills):
                    by = ny
                    rect = cand
                    break
        placed_pills.append(rect)
        draw.rounded_rectangle(rect, radius=4, fill=(15, 23, 42), outline=(56, 189, 248), width=1)
        draw.text((bx, by), btxt, font=f_bl, fill=(186, 230, 253))

    # 6. Spawn Markers (HKDI emerald + IVE violet on unified floors)
    sp = scene.get("spawn")
    if sp:
        sx = OX + sp["col"] * TILE + TILE // 2
        sy = OY + sp["row"] * TILE + TILE // 2
        draw.ellipse([sx - 6, sy - 6, sx + 6, sy + 6], fill=(16, 185, 129), outline=(255, 255, 255), width=2)
    isp = scene.get("iveSpawn")
    if isp:
        isx = OX + isp["col"] * TILE + TILE // 2
        isy = OY + isp["row"] * TILE + TILE // 2
        draw.ellipse([isx - 6, isy - 6, isx + 6, isy + 6], fill=(168, 85, 247), outline=(255, 255, 255), width=2)

    # 7. Portals / Gates (Color-coded rectangles + collision-free callout pills)
    f_gate = get_font(10, bold=True)
    for g in scene.get("gates") or []:
        kind = infer_gate_kind(g)
        st = PORTAL_STYLES[kind]
        gx0 = OX + g["col"] * TILE
        gy0 = OY + g["row"] * TILE
        gw = max(1, g.get("w", 2)) * TILE
        gh = max(1, g.get("h", 2)) * TILE
        gx1 = gx0 + gw
        gy1 = gy0 + gh

        draw.rectangle([gx0, gy0, gx1, gy1], fill=st["bg"], outline=st["border"], width=2)
        facing = (g.get("facing") or "south").lower()
        gcx = (gx0 + gx1) // 2
        gcy = (gy0 + gy1) // 2

        if kind == "lift":
            # Thick dark backing wall opposite facing + glowing threshold on facing edge + crisp vector chevron
            bar = 4
            if facing == "south":
                draw.rectangle([gx0 + 1, gy0 + 1, gx1 - 1, gy0 + bar], fill=(15, 23, 42))
                draw.line([(gx0 + 2, gy1 - 1), (gx1 - 2, gy1 - 1)], fill=(125, 211, 252), width=3)
                tri = [(gcx - 6, gcy - 2), (gcx + 6, gcy - 2), (gcx, gcy + 6)]
            elif facing == "north":
                draw.rectangle([gx0 + 1, gy1 - bar, gx1 - 1, gy1 - 1], fill=(15, 23, 42))
                draw.line([(gx0 + 2, gy0 + 1), (gx1 - 2, gy0 + 1)], fill=(125, 211, 252), width=3)
                tri = [(gcx - 6, gcy + 2), (gcx + 6, gcy + 2), (gcx, gcy - 6)]
            elif facing == "east":
                draw.rectangle([gx0 + 1, gy0 + 1, gx0 + bar, gy1 - 1], fill=(15, 23, 42))
                draw.line([(gx1 - 1, gy0 + 2), (gx1 - 1, gy1 - 2)], fill=(125, 211, 252), width=3)
                tri = [(gcx - 2, gcy - 6), (gcx - 2, gcy + 6), (gcx + 6, gcy)]
            else:  # west
                draw.rectangle([gx1 - bar, gy0 + 1, gx1 - 1, gy1 - 1], fill=(15, 23, 42))
                draw.line([(gx0 + 1, gy0 + 2), (gx0 + 1, gy1 - 2)], fill=(125, 211, 252), width=3)
                tri = [(gcx + 2, gcy - 6), (gcx + 2, gcy + 6), (gcx - 6, gcy)]
            draw.polygon(tri, fill=(255, 255, 255))
        else:
            tag_short = {"escalator": "E", "stairs": "S", "bridge": "B", "courtyard": "P"}[kind]
            tw_s, th_s = text_size(draw, tag_short, f_gate)
            draw.text(((gx0 + gx1 - tw_s) // 2, (gy0 + gy1 - th_s) // 2), tag_short, font=f_gate, fill=(255, 255, 255))

        label = clean_gate_label(g, scene_lookup)
        lw, lh = text_size(draw, label, f_gate)
        pw_p = lw + 10
        ph_p = lh + 6

        # Prefer placing callout pill on the door-facing side first
        by_facing = {
            "south": (gcx - pw_p // 2, gy1 + 4),
            "north": (gcx - pw_p // 2, gy0 - ph_p - 4),
            "east":  (gx1 + 6, gcy - ph_p // 2),
            "west":  (gx0 - pw_p - 6, gcy - ph_p // 2),
        }
        primary_order = [by_facing[facing]] if kind == "lift" and facing in by_facing else []
        candidates = primary_order + [
            (gcx - pw_p // 2, gy1 + 4),
            (gcx - pw_p // 2, gy0 - ph_p - 4),
            (gx1 + 6, gcy - ph_p // 2),
            (gx0 - pw_p - 6, gcy - ph_p // 2),
            (gcx - pw_p // 2, gy1 + 4 + ph_p + 3),
            (gcx - pw_p // 2, gy0 - 2 * ph_p - 7),
            (gx1 + 6, gy1 + 4),
            (gx0 - pw_p - 6, gy1 + 4),
            (gx1 + 6, gy0 - ph_p - 4),
            (gx0 - pw_p - 6, gy0 - ph_p - 4),
            (gcx - pw_p // 2, gy1 + 4 + 2 * (ph_p + 3)),
            (gcx - pw_p // 2, gy0 - 3 * ph_p - 10),
        ]
        chosen = None
        for cx_p, cy_p in candidates:
            cx_p = max(12, min(W - pw_p - 12, cx_p))
            cy_p = max(72, min(OY + map_h - ph_p + 4, cy_p))
            rect = (cx_p, cy_p, cx_p + pw_p, cy_p + ph_p)
            if not any(rects_overlap(rect, other) for other in placed_pills):
                chosen = rect
                break
        if chosen is None:
            cx_p = max(12, min(W - pw_p - 12, gcx - pw_p // 2))
            cy_p = max(72, min(OY + map_h - ph_p + 4, gy1 + 4))
            chosen = (cx_p, cy_p, cx_p + pw_p, cy_p + ph_p)

        placed_pills.append(chosen)
        pcx = (chosen[0] + chosen[2]) // 2
        pcy = (chosen[1] + chosen[3]) // 2
        draw.line([(gcx, gcy), (pcx, pcy)], fill=st["border"], width=1)
        draw.rounded_rectangle(chosen, radius=4, fill=st["bg"], outline=st["border"], width=1)
        draw.text((chosen[0] + 5, chosen[1] + 2), label, font=f_gate, fill=(255, 255, 255))

    # 8. Bottom Legend Bar
    ly0 = H - LEGEND_H
    draw.rectangle([0, ly0, W, H], fill=(15, 23, 42))
    draw.line([(0, ly0), (W, ly0)], fill=(51, 65, 85), width=2)
    f_leg = get_font(11, bold=False)
    f_leg_b = get_font(11, bold=True)

    swatches = [
        ("#", "Void", TILE_COLORS["#"]),
        ("=", "Wall", TILE_COLORS["="]),
        (":", "Corridor", TILE_COLORS[":"]),
        (".", "Plaza", TILE_COLORS["."]),
        ("K", "Bridge", TILE_COLORS["K"]),
        ("W", "Pool", TILE_COLORS["W"]),
        ("Q", "Court", (167, 243, 208) if court_type == "tennis" else TILE_COLORS["Q"]),
        ("N", "Net", TILE_COLORS["N"]),
        ("P", "BBQ", TILE_COLORS["P"]),
    ]
    lx = 16
    ly = ly0 + 16
    for _, lbl, col in swatches:
        draw.rectangle([lx, ly + 1, lx + 12, ly + 13], fill=col, outline=(148, 163, 184), width=1)
        draw.text((lx + 16, ly), lbl, font=f_leg, fill=(203, 213, 225))
        tw_l, _ = text_size(draw, lbl, f_leg)
        lx += tw_l + 26

    lx += 4
    draw.line([(lx, ly0 + 10), (lx, H - 10)], fill=(51, 65, 85), width=1)
    lx += 10
    for key in ("lift", "escalator", "stairs"):
        st = PORTAL_STYLES[key]
        tag = "LIFT (Dir)" if key == "lift" else st["tag"]
        tw_p, _ = text_size(draw, tag, f_leg_b)
        draw.rounded_rectangle([lx, ly - 1, lx + tw_p + 10, ly + 17], radius=4, fill=st["bg"], outline=st["border"], width=1)
        draw.text((lx + 5, ly + 1), tag, font=f_leg_b, fill=(255, 255, 255))
        lx += tw_p + 14

    # Split line + Spawn legend
    draw.line([(lx + 2, ly + 2), (lx + 2, ly + 15)], fill=(219, 39, 119), width=2)
    draw.text((lx + 8, ly), "Split", font=f_leg, fill=(244, 114, 182))
    lx += 44
    draw.ellipse([lx, ly + 2, lx + 12, ly + 14], fill=(16, 185, 129), outline=(255, 255, 255), width=1)
    draw.text((lx + 16, ly), "HKDI", font=f_leg, fill=(203, 213, 225))
    lx += 54
    draw.ellipse([lx, ly + 2, lx + 12, ly + 14], fill=(168, 85, 247), outline=(255, 255, 255), width=1)
    draw.text((lx + 16, ly), "IVE Spawn", font=f_leg, fill=(203, 213, 225))

    img.save(out_path, "PNG", optimize=True)


def render_overview(title: str, subtitle: str, accent_rgb: tuple[int, int, int], items: list[dict], cols: int, thumb_w: int, thumb_h: int, out_path: str):
    rows = (len(items) + cols - 1) // cols
    pad = 16
    header_h = 74
    cell_label_h = 26
    cell_w = thumb_w + 12
    cell_h = thumb_h + cell_label_h + 10
    W = pad + cols * (cell_w + pad)
    H = header_h + pad + rows * (cell_h + pad) + 12

    sheet = Image.new("RGB", (W, H), (15, 23, 42))
    draw = ImageDraw.Draw(sheet)

    draw.rectangle([0, 0, W, header_h], fill=(2, 6, 23))
    draw.line([(0, header_h), (W, header_h)], fill=accent_rgb, width=3)
    draw.text((24, 12), title, font=get_font(26, bold=True), fill=(248, 250, 252))
    draw.text((24, 46), subtitle, font=get_font(14, bold=False), fill=(148, 163, 184))

    f_lbl = get_font(13, bold=True)
    for idx, it in enumerate(items):
        r = idx // cols
        c = idx % cols
        x0 = pad + c * (cell_w + pad)
        y0 = header_h + pad + r * (cell_h + pad)

        draw.rounded_rectangle([x0, y0, x0 + cell_w, y0 + cell_h], radius=8, fill=(30, 41, 59), outline=(71, 85, 105), width=1)
        im = Image.open(it["pngPath"]).convert("RGB")
        thumb = im.resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x0 + 6, y0 + cell_label_h + 4))

        n_rooms = len(it.get("rooms") or [])
        cap = sanitize_glyphs(f"#{it['index']:02d} {it['floorCode']} · {it['id']} ({n_rooms} rms)")
        cap = fit_text(draw, cap, f_lbl, cell_w - 16)
        draw.text((x0 + 10, y0 + 5), cap, font=f_lbl, fill=(226, 232, 240))

    sheet.save(out_path, "PNG", optimize=True)


def main():
    manifest_path = sys.argv[1]
    with open(manifest_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    out_dir = data["outDir"]
    os.makedirs(out_dir, exist_ok=True)
    ordered = data["orderedScenes"]
    scene_lookup = {s["id"]: s for s in ordered}
    total = len(ordered)

    for item in ordered:
        render_blueprint(item, item["index"], total, scene_lookup, item["pngPath"])

    unified_items = [s for s in ordered if s["building"] == "BOTH"]
    hkdi_items = [s for s in ordered if s["building"] == "HKDI"]
    ive_items = [s for s in ordered if s["building"] == "IVE"]

    render_overview(
        title="Unified Continuous Campus Floors — All 6 Connected Levels (G/F, 1/F, 2/F, 7/F, 8/F, 9/F)",
        subtitle="Walk continuously between HKDI (West) & IVE LWL (East) across Open Plaza or 5 Link-Bridges · 112×78 Unified Grid · Position-Aware Lift Split Marked",
        accent_rgb=(13, 148, 136),
        items=unified_items,
        cols=3,
        thumb_w=640,
        thumb_h=480,
        out_path=os.path.join(out_dir, "OVERVIEW_UNIFIED_6_FLOORS.png"),
    )
    render_overview(
        title="HKDI Independent Floors — 24 Standalone Tower/Mezzanine Levels (M/F, 2C–6D, 10A–10D)",
        subtitle="Hong Kong Design Institute (West Building) · Vertical Shaft Isolation (A/B/C/D)",
        accent_rgb=(59, 130, 246),
        items=hkdi_items,
        cols=6,
        thumb_w=400,
        thumb_h=300,
        out_path=os.path.join(out_dir, "OVERVIEW_HKDI_24_INDEPENDENT.png"),
    )
    render_overview(
        title="IVE (Lee Wai Lee) Independent Floors — 6 Standalone LW Levels (M/F, LW3–LW6M)",
        subtitle="IVE (LWL) / HKIIT (East Building) · Independent LW Lift Shaft (incl. LW332 Cloud Innovation Centre & 6M/F)",
        accent_rgb=(139, 92, 246),
        items=ive_items,
        cols=3,
        thumb_w=640,
        thumb_h=480,
        out_path=os.path.join(out_dir, "OVERVIEW_IVE_6_INDEPENDENT.png"),
    )
    render_overview(
        title="HKDI & IVE (Lee Wai Lee) Complete Campus — All 36 Floors Master Contact Sheet",
        subtitle="6 Unified Connected Floors (G/F, 1/F, 2/F, 7/F–9/F) + 24 Independent HKDI Floors + 6 Independent IVE Floors · 254 Walled Rooms",
        accent_rgb=(56, 189, 248),
        items=ordered,
        cols=6,
        thumb_w=400,
        thumb_h=300,
        out_path=os.path.join(out_dir, "OVERVIEW_ALL_36_FLOORS.png"),
    )
    print(f"Rendered {total} blueprint PNGs + 4 master overview contact sheets into {out_dir}")


if __name__ == "__main__":
    main()
