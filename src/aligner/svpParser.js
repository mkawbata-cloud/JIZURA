// svpParser.js
const TICK_DENOMINATOR = 1470000; // SVP標準タイムベース基準（実ファイルで tempo/timeAxis 確認推奨）

export function parseSvpText(rawText, trackIndex = 0) {
  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error("SVPがJSON形式ではありません。圧縮版の場合は事前解凍が必要です。");
  }

  const tracks = Array.isArray(data.tracks) ? data.tracks : [];
  const track = tracks[trackIndex];
  if (!track || !track.mainGroup) {
    throw new Error("指定トラックまたは mainGroup が見つかりません。");
  }

  const notes = (track.mainGroup.notes || []).map((n, idx) => {
    const startSec = (n.onset ?? 0) / TICK_DENOMINATOR;
    const durSec = (n.duration ?? 0) / TICK_DENOMINATOR;
    return {
      index: idx,
      lyrics: (n.lyrics || "").trim(),
      phonemes: n.phonemes || "",
      startSec,
      endSec: startSec + durSec,
    };
  });

  return {
    trackName: track.name || `Track ${trackIndex + 1}`,
    trackCount: tracks.length,
    notes,
  };
}

// 休符（gapSec以上）を境に仮の行へ分割
export function notesToLines(notes, gapSec = 0.8) {
  const lines = [];
  let current = [];

  for (const note of notes) {
    if (current.length > 0) {
      const prev = current[current.length - 1];
      if (note.startSec - prev.endSec >= gapSec) {
        lines.push(current);
        current = [];
      }
    }
    current.push(note);
  }
  if (current.length > 0) lines.push(current);
  return lines;
}
