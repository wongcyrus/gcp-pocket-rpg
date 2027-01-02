import { trainerDesign, trainerSprite } from "./trainer-avatars.js";

// Dark-to-light pixel ramps in the original four-direction sheets. Leave eyes, outlines and transparency alone.
const ramps = {
  cyan: ["112c5c 1c549c", "1288b8 2cccf0 94ecff"],
  amber: ["c07410 f5ac1c ffd058 fff0c0", "171920 24324c 384c6c"],
  rose: ["7c1c38 b42c64 ec5490 d47898 fad0dc", "1c1218 2a2232 44384c"],
  emerald: ["08644c 0e946c 24cc94", "14181e 1e303a 304854 585e6a"],
  indigo: ["5c48b8 8c94fa", "3c44b4 6068ec c0b8ff"],
  coral: ["bc3048 f45c68 ff9878 ffe0d0", "281812 402a3c 5c4054"],
};
const skin = [
  null,
  [0x925331, 0xcf8d54, 0xeab983],
  [0x683e30, 0xa46648, 0xc48b68],
  [0x422a26, 0x764938, 0x985f49],
  [0x82482c, 0xba7a52, 0xe0aa82],
  [0x7c5238, 0xb88864, 0xe2b894],
];
const sheets = new Map(), bases = new Map();
const heads = ["cyan", "amber", "rose", "emerald", "rose", "amber", "emerald", "rose", "rose", "amber", "rose", "emerald"];
const eyeLine = { cyan: 19, amber: 18, rose: 17, emerald: 17, indigo: 19, coral: 18 };
const chin = id => id === "cyan" || id === "indigo" ? 22 : 21;

function shade(rgb, amount) {
  const channel = shift => {
    const v = (rgb >> shift) & 255;
    return Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount);
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

// Pixel stamps share the sheet's walking bob. Side views are drawn facing left and mirrored for right.
const stamps = {
  bun: ["..ooo..", ".ohhmo.", "ohmmmmo", "ommmmso", ".ossso.", "..ooo.."],
  tail: [".ooo..", "ohmmo.", ".occo.", ".ommo.", ".ohmmo", ".ommso", "ommso.", "osso..", ".oo..."],
  crest: ["..o...o..", ".omo.omo.", ".ohmommo.", "omhhmmmo.", "ommmmmmmo", ".osssmmo."],
  beanie: [".......ooo.......", "......ohhmo......", "....ooommmooo....", "..oommmhhmmmmoo..", ".ommmmmmmmmmmmmo.", "ommmhmmmhmmmhmmmo", "osssmsssmsssmssso", ".ooooooooooooooo."],
  waves: [".ooo.", "ohmmo", "omhmo", "ommso", "omhmo", "ommso", ".osso", "..oo."],
  afro: ["...ooooooooo...", "..ohmhmmmhmho..", ".ommmhmmmhmmmo.", "ohmmmsmmmsmmmho", "ommmhmmmmmmhmmo", "osssmmmmmmmssso", ".ooosssssssooo."],
  beret: ["....ooooooooo....", "..oohhhmmmmmmmoo.", ".ohhhmmmmmmmmmmmo", "ommmmmmmmmmmsssso", ".ooooooooooooooo."],
  bucket: ["....ooooooooo....", "...ohmmmmmmmho...", "..ommmmmmmmmmmo..", ".ooossssssssssooo", "ohhhmmmmmmmmmhhho", ".ooooooooooooooo."],
  glasses: ["ooooo.ooooo", "oh..oooh..o", ".ooo...ooo."],
  lens: ["ooooo", "oh..o", ".ooo."],
  visor: ["ooooooooooooo", "ohhccccccccho", ".ooooooooooo."],
  cup: ["ooo", "oco", "oco", "ooo"],
  scarf: ["omccccccmo", ".ohhhhcco.", "....occmo.", "....oscco.", ".....ohho.", "......oo.."],
  pack: [".oooooo.", "occcccco", "ochhhcco", "occcccco", "osssssso", ".oooooo."],
  bow: ["oo...oo", "ohocomo", "ommcmmo", "oo...oo"],
  lanyard: [".o....o.", ".o....o.", "..o..o..", "..oooo..", "..occo..", "..occo..", "..oooo.."],
  catear: [".oo...oo.", "ohmo.omho", "ommmoommo"],
  satchel: ["..oo....", "..osoo..", "...osoo.", "....osoo", "...ooooo", "...ochco", "...oscco", "...ooooo"],
  crown: [".o...o...o.", "ogo.ogo.ogo", "ogggogggogo", "ogggggggggo", "ooooooooooo"],
};

function addDetails(ctx, d, headId) {
  if (Number(d.hair) < 4 && d.gear === "0") return;
  const rgb = parseInt(d.head, 16);
  const hex = n => "#" + n.toString(16).padStart(6, "0");
  const ink = { o: "#182236", m: "#" + d.head, s: hex(shade(rgb, -.4)), h: hex(shade(rgb, .55)), c: "#68e5df", g: "#f5ac1c" };
  const rect = (x, y, w, h, key) => { ctx.fillStyle = ink[key]; ctx.fillRect(x, y, w, h); };
  const stamp = (name, x, y) => stamps[name].forEach((line, dy) => {
    for (let dx = 0; dx < line.length; dx++) if (line[dx] !== ".") rect(x + dx, y + dy, 1, 1, line[dx]);
  });
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
    const side = row === 1 || row === 2, back = row === 3;
    const dy = chin(d.base) - chin(headId), eye = eyeLine[headId] + dy, neck = chin(d.base) + 1;
    ctx.save();
    ctx.translate(col * 32, row * 32 - col % 2);
    if (row === 2) { ctx.translate(32, 0); ctx.scale(-1, 1); }
    switch (d.hair) {
      case "4":
        stamp("bun", side ? 17 : 5, 7 + dy);
        if (!side) stamp("bun", 20, 7 + dy);
        break;
      case "5": stamp("tail", back ? 13 : 20, 12 + dy); break;
      case "6": stamp("crest", side ? 11 : 12, 1 + dy); break;
      case "7": stamp("beanie", 7, 4 + dy); break;
      case "8":
        stamp("waves", side ? 18 : 6, 13 + dy);
        if (!side) stamp("waves", 21, 13 + dy);
        break;
      case "9": stamp("afro", 8, 3 + dy); break;
      case "10": stamp("beret", 7, 4 + dy); break;
      case "11": stamp("bucket", 7, 4 + dy); break;
    }
    switch (d.gear) {
      case "1":
      case "8":
        if (d.gear === "8") stamp("catear", side ? 11 : 11, eye - 14);
        rect(12, eye - 12, 8, 2, "o");
        rect(10, eye - 11, 3, 2, "o");
        rect(19, eye - 11, 3, 2, "o");
        rect(9, eye - 9, 2, 3, "o");
        rect(21, eye - 9, 2, 3, "o");
        rect(8, eye - 7, 2, 5, "o");
        rect(22, eye - 7, 2, 5, "o");
        stamp("cup", side ? 17 : 7, eye - 3);
        if (!side) stamp("cup", 22, eye - 3);
        if (!back && d.gear === "1") { rect(side ? 11 : 18, eye + 1, side ? 8 : 6, 1, "o"); rect(side ? 10 : 17, eye + 1, 2, 2, "c"); }
        break;
      case "2":
      case "3":
        if (back) { rect(8, eye - 1, 15, 1, "o"); break; }
        if (side) rect(12, eye - 1, 9, 1, "o");
        if (d.gear === "2") stamp(side ? "lens" : "glasses", side ? 9 : 10, eye - 1);
        else if (side) { rect(9, eye - 2, 7, 3, "o"); rect(10, eye - 1, 5, 1, "c"); }
        else stamp("visor", 9, eye - 2);
        break;
      case "4": stamp("scarf", side ? 11 : 10, neck - 1); break;
      case "5":
        if (side || back) stamp("pack", side ? 18 : 12, neck);
        else for (const x of [11, 19]) { rect(x, neck, 2, 5, "o"); rect(x, neck + 1, 1, 3, "c"); }
        break;
      case "6": stamp("bow", side ? 16 : 19, eye - 10); break;
      case "7":
        if (!back) stamp("lanyard", side ? 11 : 12, neck - 1);
        break;
      case "9":
        stamp("satchel", side ? 13 : 12, neck - 1);
        break;
      case "10":
        stamp("crown", 10, 2 + dy);
        break;
    }
    ctx.restore();
  }
}

function paint(base, head, headId, d) {
  const canvas = document.createElement("canvas");
  canvas.width = base.naturalWidth;
  canvas.height = base.naturalHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(base, 0, 0);
  if (head !== base) {
    // The chin on capped sprites sits one pixel lower; odd walking frames lift all heads one pixel.
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const x = col * 32, y = row * 32, dest = chin(d.base) - col % 2, src = chin(headId) - col % 2;
      ctx.clearRect(x, y, 32, dest);
      ctx.drawImage(head, x, y, 32, src, x, y + dest - src, 32, src);
    }
  }
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const colors = new Map(), fabric = new Set();
  for (const [index, key] of ["jacket", "head"].entries()) {
    const source = key === "head" ? headId : d.base;
    const original = trainerDesign(source);
    const ramp = ramps[source][index].split(" ");
    const anchor = ramp.indexOf(original[key]);
    ramp.forEach((hex, i) => {
      const src = parseInt(hex, 16);
      if (key === "jacket") fabric.add(src);
      const span = Math.max(1, i < anchor ? anchor : ramp.length - 1 - anchor);
      colors.set(src, original[key] === d[key] ? src : shade(parseInt(d[key], 16), .55 * (i - anchor) / span));
    });
  }
  if (skin[d.tone]) {
    const [shadow, mid, light] = skin[d.tone];
    for (const [src, dst] of [[0x784040, shadow], [0xd89870, mid], [0xd8a078, mid], [0xf8d0b8, light]]) colors.set(src, dst);
  }
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const src = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
    if (!colors.has(src)) continue;
    let rgb = colors.get(src);
    const x = (i / 4) % canvas.width, y = Math.floor(i / 4 / canvas.width) + Math.floor(x / 32) % 2;
    if (fabric.has(src) && (d.pattern === "1" && y % 4 < 2 ||
        d.pattern === "2" && ((x >> 1) + (y >> 1)) % 2 === 0 ||
        d.pattern === "3" && x % 4 === (y >> 1) % 4 && y % 2 === 0 ||
        d.pattern === "4" && (x + y) % 4 < 2 ||
        d.pattern === "5" && x % 4 === 0 ||
        d.pattern === "6" && (y % 6 === 0 || x % 8 === 0) ||
        d.pattern === "7" && (x + (y >> 1)) % 4 === 0 ||
        d.pattern === "8" && ((x % 4 === 0 && y % 2 === 0) || (y % 4 === 0 && x % 2 === 0)))) {
      rgb = shade(rgb, ((rgb >> 16) + ((rgb >> 8) & 255) + (rgb & 255)) > 500 ? -.42 : .45);
    }
    px[i] = rgb >> 16; px[i + 1] = (rgb >> 8) & 255; px[i + 2] = rgb & 255;
  }
  ctx.putImageData(image, 0, 0);
  addDetails(ctx, d, headId);
  return canvas;
}

function loadBase(id) {
  if (!bases.has(id)) {
    const img = new Image();
    img.src = trainerSprite(id);
    bases.set(id, img.decode().then(() => img).catch(error => { bases.delete(id); throw error; }));
  }
  return bases.get(id);
}

function artwork(id) {
  if (sheets.has(id)) return sheets.get(id);
  const design = trainerDesign(id);
  if (!design) return null;
  const headId = design.hair === trainerDesign(design.base).hair ? design.base : heads[design.hair];
  const entry = { canvas: null, url: null };
  entry.ready = Promise.all([loadBase(design.base), loadBase(headId)])
    .then(([base, head]) => (entry.canvas = paint(base, head, headId, design))).catch(() => null);
  if (sheets.size >= 64) sheets.delete(sheets.keys().next().value);
  sheets.set(id, entry);
  return entry;
}

export function trainerMapSprite(id) {
  if (!id?.includes(".")) return trainerSprite(id);
  return artwork(id)?.canvas || trainerSprite(id.split(".")[0]);
}

export async function showTrainerImage(img, id) {
  const unchanged = img.dataset.trainer === id && img.getAttribute("src");
  img.dataset.trainer = id;
  if (!unchanged) {
    if (!id.includes(".")) img.src = trainerSprite(id);
    else {
      img.removeAttribute("src");
      const entry = artwork(id);
      const canvas = await entry?.ready;
      if (!canvas) { if (sheets.get(id) === entry) sheets.delete(id); return false; }
      if (img.dataset.trainer !== id) return false;
      img.src = entry.url ||= canvas.toDataURL();
    }
  }
  try {
    await img.decode();
    return img.dataset.trainer === id;
  } catch {
    if (img.dataset.trainer === id && img.complete && !img.naturalWidth) img.removeAttribute("src");
    return false;
  }
}
