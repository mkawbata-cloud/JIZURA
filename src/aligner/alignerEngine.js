// alignerEngine.js
import { createAlignedLine, createCharItem, createGroup } from "./schema.js";

export function buildInitialAlignment(svpNoteLines, displayLinesText) {
  const rightLines = displayLinesText.replace(/\r\n/g, "\n").split("\n");
  const maxLen = Math.max(svpNoteLines.length, rightLines.length);
  const result = [];

  for (let i = 0; i < maxLen; i++) {
    const notes = svpNoteLines[i] || [];
    const displayText = rightLines[i] ?? "";
    const svpText = notes.map((n) => n.lyrics || "・").join("");

    const defaultGroupId = `g_${i}_0`;
    const groups = {
      [defaultGroupId]: createGroup({ id: defaultGroupId, mode: "sync" }),
    };

    const chars = mapLineCharsToNotes(i, displayText, notes, defaultGroupId);
    const line = createAlignedLine({
      lineIndex: i,
      svpText,
      displayText,
      notes,
      chars,
      groups,
    });

    if (line.status === "MATCHED" && chars.some((c) => c.warning)) {
      line.status = "MISMATCH";
    }
    result.push(line);
  }

  return result;
}

function mapLineCharsToNotes(lineIndex, displayText, notes, defaultGroupId) {
  const chars = [...displayText].filter((ch) => ch !== "\r");
  if (chars.length === 0) return [];

  if (notes.length === 0) {
    return chars.map((ch, idx) =>
      createCharItem({
        id: `c_${lineIndex}_${idx}`,
        char: ch,
        startSec: 0,
        endSec: 0,
        groupId: defaultGroupId,
        warning: "UNMAPPED",
      })
    );
  }

  // 1対多・多対1を吸収する均等按分ベース（後で手動結合・微調整前提）
  return chars.map((ch, idx) => {
    const noteIdx = Math.min(
      notes.length - 1,
      Math.floor((idx / chars.length) * notes.length)
    );
    const note = notes[noteIdx];
    const span = (note.endSec - note.startSec) / Math.max(1, chars.length);
    const startSec = notes.length === chars.length ? note.startSec : note.startSec + span * (idx % chars.length);
    const endSec = notes.length === chars.length ? note.endSec : Math.min(note.endSec, startSec + Math.max(0.08, span));

    return createCharItem({
      id: `c_${lineIndex}_${idx}`,
      char: ch,
      startSec,
      endSec,
      groupId: defaultGroupId,
      noteIndex: noteIdx,
      warning: endSec - startSec < 0.06 ? "SHORT" : null,
    });
  });
}

// 行数不一致の解消操作
export function resolveLineAction(lines, lineIndex, action) {
  const next = structuredClone(lines);
  const target = next[lineIndex];
  if (!target) return next;

  if (action === "MERGE_WITH_PREV" && lineIndex > 0) {
    const prev = next[lineIndex - 1];
    prev.displayText = `${prev.displayText}${target.displayText}`.trim();
    prev.notes = [...prev.notes, ...target.notes];
    next.splice(lineIndex, 1);
  } else if (action === "EXCLUDE_LEFT_ONLY") {
    next.splice(lineIndex, 1);
  } else if (action === "FILL_DUMMY_TIMING") {
    const prevEnd = lineIndex > 0 ? getLineEnd(next[lineIndex - 1]) : 0;
    const fallbackStart = prevEnd + 0.1;
    const dur = Math.max(0.6, [...target.displayText].length * 0.14);
    target.notes = [{ index: -1, lyrics: target.displayText, startSec: fallbackStart, endSec: fallbackStart + dur }];
  }

  return reindexAndRebuild(next);
}

// 選択した文字範囲をグループ化
export function groupSelectedChars(lines, lineIndex, charIds, mode = "sync") {
  const next = structuredClone(lines);
  const line = next[lineIndex];
  if (!line || charIds.length === 0) return next;

  const newGroupId = `g_${lineIndex}_${Date.now()}`;
  line.groups[newGroupId] = createGroup({ id: newGroupId, mode });

  const selected = line.chars.filter((c) => charIds.includes(c.id));
  const minStart = Math.min(...selected.map((c) => c.startSec));
  const maxEnd = Math.max(...selected.map((c) => c.endSec));
  const groupInfo = line.groups[newGroupId];

  line.chars = line.chars.map((c, i) => {
    if (!charIds.includes(c.id)) return c;
    if (mode === "sync") {
      return { ...c, groupId: newGroupId, startSec: minStart, endSec: maxEnd, warning: null };
    }
    const offset = (i * groupInfo.cascadeMs) / 1000;
    return {
      ...c,
      groupId: newGroupId,
      startSec: minStart + offset,
      endSec: Math.max(maxEnd, minStart + offset + 0.12),
      warning: null,
    };
  });

  return next;
}

function getLineEnd(line) {
  if (!line.chars.length) return 0;
  return Math.max(...line.chars.map((c) => c.endSec));
}

function reindexAndRebuild(lines) {
  const rawLeft = lines.map((l) => l.notes);
  const rawRight = lines.map((l) => l.displayText).join("\n");
  return buildInitialAlignment(rawLeft, rawRight);
}
