// schema.js
export function createGroup({ id, mode = "sync", cascadeMs = 35, locked = false, color = "#3b82f6" }) {
  return { id, mode, cascadeMs, locked, color };
}

export function createCharItem({ id, char, startSec, endSec, groupId, noteIndex = null, warning = null }) {
  return {
    id,
    char,
    startSec,
    endSec,
    groupId,
    noteIndex,
    warning, // null | "UNMAPPED" | "SHORT" | "OVERLAP"
  };
}

export function createAlignedLine({ lineIndex, svpText = "", displayText = "", notes = [], chars = [], groups = {} }) {
  const status =
    notes.length === 0 && displayText.trim() !== ""
      ? "RIGHT_ONLY"
      : displayText.trim() === "" && notes.length > 0
      ? "LEFT_ONLY"
      : "MATCHED";

  return {
    lineIndex,
    svpText,
    displayText,
    status, // "MATCHED" | "LEFT_ONLY" | "RIGHT_ONLY" | "MISMATCH"
    notes,
    chars,
    groups,
  };
}
