export const TILE_DIRECTIONS = [
  { dir: "up", dc: 0, dr: -1 },
  { dir: "down", dc: 0, dr: 1 },
  { dir: "left", dc: -1, dr: 0 },
  { dir: "right", dc: 1, dr: 0 },
];

export const QUIZ_PROP_NAMES = new Set([
  "gcp_console_kiosk",
  "info_kiosk",
  "gcp_sre_monitor",
  "gcp_arch_board",
]);

// One breadth-first search serves both click-to-walk and the nearest reachable card.
export function findCampusPath(scene, start, goals, canEnter) {
  if (!goals.length) return null;
  const { cols, rows } = scene;
  const targets = new Set(goals.map(({ col, row }) => row * cols + col));
  const origin = start.row * cols + start.col;
  if (targets.has(origin)) return [];

  const parent = new Int32Array(cols * rows).fill(-1);
  const direction = new Array(cols * rows);
  const queue = [origin];
  parent[origin] = origin;
  let head = 0;
  for (let depth = 0; depth < 320 && head < queue.length; depth++) {
    const end = queue.length;
    while (head < end) {
      const current = queue[head++];
      const col = current % cols;
      const row = Math.floor(current / cols);
      for (const { dir, dc, dr } of TILE_DIRECTIONS) {
        const c = col + dc;
        const r = row + dr;
        if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
        const next = r * cols + c;
        if (parent[next] !== -1 || !canEnter(c, r)) continue;
        parent[next] = current;
        direction[next] = dir;
        if (targets.has(next)) {
          const path = [];
          for (let i = next; i !== origin; i = parent[i]) {
            path.push({ col: i % cols, row: Math.floor(i / cols), dir: direction[i] });
          }
          return path.reverse();
        }
        queue.push(next);
      }
    }
  }
  return null;
}

export function findCardTrail(scene, player, cards, actors, isWalkable) {
  // Transfers, encounters and walk-up games interrupt movement even on open tiles.
  const blocked = new Set();
  const block = (col, row) => blocked.add(row * scene.cols + col);
  for (const gate of scene.gates) {
    for (let x = 0; x < gate.w; x++) {
      for (let y = 0; y < gate.h; y++) block(gate.col + x, gate.row + y);
    }
  }
  for (const station of scene.minigameStations) block(station.col, station.row);
  for (const prop of scene.props) {
    if (QUIZ_PROP_NAMES.has(prop.name)) block(prop.col, prop.row);
  }
  for (const actor of actors) {
    block(actor.col, actor.row);
    if (actor.moving) block(actor.targetCol, actor.targetRow);
  }
  return findCampusPath(scene, player, cards, (col, row) =>
    !blocked.has(row * scene.cols + col) && isWalkable(col, row)
  );
}
