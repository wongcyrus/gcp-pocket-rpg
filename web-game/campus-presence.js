const LIMIT = 8;
export const MAX_FRAME = 16_384;
const validId = (id) => typeof id === "string" && id.length > 0 && id.length <= 128;

export function applyPresence(baseline, frame) {
  const full = frame.type === "peers";
  const patches = full ? frame.peers : frame.set ?? [];
  const removed = full ? [] : frame.drop ?? [];
  if ((!full && !baseline) || !Array.isArray(patches) || patches.length > LIMIT ||
      !Array.isArray(removed) || removed.length > LIMIT) throw new Error("Invalid presence view");
  const next = full ? new Map() : new Map(baseline);
  for (const id of removed) {
    if (!validId(id) || !next.delete(id)) throw new Error("Unknown peer");
  }
  for (const patch of patches) {
    if (!validId(patch?.id)) throw new Error("Invalid peer");
    const peer = { ...next.get(patch.id), ...patch };
    if (typeof peer.floor !== "string" || typeof peer.room !== "string" || !Number.isInteger(peer.col) || !Number.isInteger(peer.row) ||
        typeof peer.dir !== "string" || typeof peer.moving !== "boolean") throw new Error("Missing peer baseline");
    next.set(peer.id, peer);
  }
  if (next.size > LIMIT) throw new Error("Oversized presence view");
  return next;
}

export async function inflatePresence(data) {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0, text = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      length += value.byteLength;
      if (length > MAX_FRAME) {
        await reader.cancel();
        throw new Error("Oversized presence frame");
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}
