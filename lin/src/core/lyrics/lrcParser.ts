import type { LyricLine } from '../model/types';

const LRC_TIME_REGEX = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function parseLrc(lrcContent: string): LyricLine[] {
  if (!lrcContent.trim()) return [];
  const lines: LyricLine[] = [];

  for (const rawLine of lrcContent.split(/\r?\n/)) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    LRC_TIME_REGEX.lastIndex = 0;
    while ((match = LRC_TIME_REGEX.exec(rawLine)) !== null) {
      const mins = parseInt(match[1], 10);
      const secs = parseInt(match[2], 10);
      const fracRaw = match[3] ?? '0';
      const fracMs =
        fracRaw.length === 1
          ? parseInt(fracRaw, 10) * 100
          : fracRaw.length === 2
            ? parseInt(fracRaw, 10) * 10
            : parseInt(fracRaw.slice(0, 3), 10);
      timestamps.push(mins * 60_000 + secs * 1_000 + fracMs);
    }
    const text = rawLine.replace(LRC_TIME_REGEX, '').trim();
    if (timestamps.length > 0) {
      for (const ts of timestamps) {
        lines.push({ timeMs: ts, text });
      }
    }
  }

  lines.sort((a, b) => a.timeMs - b.timeMs);
  return lines;
}

export function findActiveLyricIndex(
  lines: LyricLine[],
  positionMs: number,
  syncOffsetMs: number
): number {
  if (lines.length === 0) return -1;
  const effectivePos = positionMs + syncOffsetMs;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].timeMs <= effectivePos) {
      active = i;
    } else {
      break;
    }
  }
  return active;
}
