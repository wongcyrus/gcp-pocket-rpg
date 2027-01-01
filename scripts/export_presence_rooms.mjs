import { readFileSync, writeFileSync } from "node:fs";
import { SCENES } from "../web-game/scenes.js";

// Keep the Python room service independent of the browser renderer and Node at runtime.
const dest = new URL("../src/multiplayer/campus-rooms.json", import.meta.url);
const entries = Object.values(SCENES).map(({ id, grid, rooms }) => {
  const bounds = rooms.map(({ col, row, wCols, hRows }) => [col, row, wCols, hRows]);
  return `  ${JSON.stringify(id)}: ${JSON.stringify([grid[0].length, grid.length, bounds])}`;
});
const json = `{\n${entries.join(",\n")}\n}\n`;
if (process.argv.includes("--check")) {
  if (readFileSync(dest, "utf8").replaceAll("\r\n", "\n") !== json) {
    throw new Error("Campus room bounds changed. Run node scripts/export_presence_rooms.mjs.");
  }
} else writeFileSync(dest, json);
