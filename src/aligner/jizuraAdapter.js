// jizuraAdapter.js
export function toJizuraTimeline(alignedLines) {
  const segments = [];

  for (const line of alignedLines) {
    if (line.status === "LEFT_ONLY") continue; // 間奏・除外行はスキップ

    const byGroup = new Map();
    for (const ch of line.chars) {
      if (!byGroup.has(ch.groupId)) byGroup.set(ch.groupId, []);
      byGroup.get(ch.groupId).push(ch);
    }

    for (const [groupId, items] of byGroup.entries()) {
      const groupMeta = line.groups[groupId] || { mode: "sync", locked: false, cascadeMs: 35 };
      const startSec = Math.min(...items.map((x) => x.startSec));
      const endSec = Math.max(...items.map((x) => x.endSec));

      segments.push({
        lineIndex: line.lineIndex,
        groupId,
        text: items.map((x) => x.char).join(""),
        startSec,
        endSec: Math.max(startSec + 0.1, endSec),
        mode: groupMeta.mode,
        cascadeMs: groupMeta.cascadeMs,
        locked: groupMeta.locked,
        chars: items.map((x) => ({
          char: x.char,
          startSec: x.startSec,
          endSec: x.endSec,
        })),
      });
    }
  }

  segments.sort((a, b) => a.startSec - b.startSec);
  return segments;
}
