import type { LyricLine } from './types';

export function decodeTextBuffer(buf: Uint8Array): string {
  if (!buf || buf.length === 0) return '';

  // UTF-8 BOM
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(buf.subarray(3));
  }
  // UTF-16 LE BOM
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(buf.subarray(2));
  }
  // UTF-16 BE BOM
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(buf.subarray(2));
  }

  // Try strict UTF-8 first; fallback to GB18030 (covers GBK / GB2312)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    try {
      return new TextDecoder('gb18030').decode(buf);
    } catch {
      return new TextDecoder('utf-8').decode(buf);
    }
  }
}

const META_TAG_RE = /^\[(ti|ar|al|by|re|ve|au|length|id):.*\]$/i;
const OFFSET_TAG_RE = /^\[offset:\s*([+-]?\d+)\s*\]$/i;
const TIME_TAG_GLOBAL_RE = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

export function parseLyrics(raw: string): { lines: LyricLine[]; synced: boolean } {
  if (!raw || !raw.trim()) {
    return { lines: [], synced: false };
  }

  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');

  let offsetSeconds = 0;
  const timedLines: LyricLine[] = [];
  const plainLines: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const offsetMatch = trimmed.match(OFFSET_TAG_RE);
    if (offsetMatch) {
      offsetSeconds = Number(offsetMatch[1]) / 1000;
      continue;
    }

    if (META_TAG_RE.test(trimmed)) {
      continue;
    }

    TIME_TAG_GLOBAL_RE.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = TIME_TAG_GLOBAL_RE.exec(trimmed)) !== null) {
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      let frac = 0;
      if (match[3] !== undefined) {
        const fracStr = match[3];
        frac =
          fracStr.length === 1
            ? Number(fracStr) / 10
            : fracStr.length === 2
              ? Number(fracStr) / 100
              : Number(fracStr) / 1000;
      }
      timestamps.push(mins * 60 + secs + frac);
    }

    if (timestamps.length > 0) {
      // Remove inline word-by-word tags like <00:12.34> as well as line time tags
      const text = trimmed
        .replace(TIME_TAG_GLOBAL_RE, '')
        .replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, '')
        .trim();

      for (const ts of timestamps) {
        const adjusted = Math.max(0, ts - offsetSeconds);
        timedLines.push({ time: adjusted, text });
      }
    } else {
      plainLines.push(trimmed);
    }
  }

  if (timedLines.length > 0) {
    timedLines.sort((a, b) => a.time - b.time);
    // Keep non-empty lyric lines, or preserve instrumental spacing if non-consecutive
    const filtered = timedLines.filter((item, idx) => {
      if (item.text.length > 0) return true;
      // Collapse consecutive blank timestamp lines
      return idx > 0 && timedLines[idx - 1].text.length > 0;
    });
    return { lines: filtered, synced: true };
  }

  return {
    lines: plainLines.map((text, idx) => ({ time: idx, text })),
    synced: false,
  };
}

export function findActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  if (!lines.length) return -1;
  // Slight 0.12s lookahead makes lyric highlight feel snappy with vocals
  const target = currentTime + 0.12;
  if (target < lines[0].time) return -1;

  let low = 0;
  let high = lines.length - 1;
  let ans = 0;

  while (low <= high) {
    const mid = (low + high) >>> 1;
    if (lines[mid].time <= target) {
      ans = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return ans;
}
