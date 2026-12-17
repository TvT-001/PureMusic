import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseFile } from 'music-metadata';
import { decodeTextBuffer } from '../src/shared/lrc';
import type { LyricsPayload, ScanProgressPayload, Track } from '../src/shared/types';

export const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.flac',
  '.wav',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus',
  '.wma',
  '.webm',
]);

export function isSupportedAudioFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return AUDIO_EXTENSIONS.has(ext);
}

export function computeTrackId(filePath: string): string {
  const normalized = path.resolve(filePath).toLowerCase();
  return crypto.createHash('sha1').update(normalized).digest('hex').slice(0, 16);
}

export function collectAudioFiles(inputPaths: string[]): string[] {
  const results: string[] = [];
  const seen = new Set<string>();

  function walk(targetPath: string) {
    let stat: fs.Stats;
    try {
      stat = fs.statSync(targetPath);
    } catch {
      return;
    }

    if (stat.isFile()) {
      if (isSupportedAudioFile(targetPath)) {
        const resolved = path.resolve(targetPath);
        const key = resolved.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          results.push(resolved);
        }
      }
      return;
    }

    if (stat.isDirectory()) {
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(targetPath, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        walk(path.join(targetPath, entry.name));
      }
    }
  }

  for (const p of inputPaths) {
    walk(p);
  }

  return results;
}

function parseFilenameFallback(filePath: string): { title: string; artist: string } {
  const base = path.basename(filePath, path.extname(filePath)).trim();
  const sepIdx = base.indexOf(' - ');
  if (sepIdx > 0 && sepIdx < base.length - 3) {
    return {
      artist: base.slice(0, sepIdx).trim() || '未知歌手',
      title: base.slice(sepIdx + 3).trim() || base,
    };
  }
  return { title: base || '未知歌曲', artist: '未知歌手' };
}

function findSidecarCover(audioFilePath: string): string | undefined {
  const dir = path.dirname(audioFilePath);
  const base = path.basename(audioFilePath, path.extname(audioFilePath));
  const candidates = [
    `${base}.jpg`,
    `${base}.png`,
    `${base}.webp`,
    'cover.jpg',
    'cover.png',
    'folder.jpg',
    'album.jpg',
  ];
  for (const name of candidates) {
    const full = path.join(dir, name);
    if (fs.existsSync(full)) {
      return full;
    }
  }
  return undefined;
}

export async function scanAudioFiles(
  filePaths: string[],
  coversDir: string,
  existingIds: Set<string>,
  onProgress?: (p: ScanProgressPayload) => void
): Promise<{ addedTracks: Track[]; skippedDuplicates: number }> {
  fs.mkdirSync(coversDir, { recursive: true });
  const addedTracks: Track[] = [];
  let skippedDuplicates = 0;

  for (let i = 0; i < filePaths.length; i++) {
    const filePath = filePaths[i];
    onProgress?.({
      current: i + 1,
      total: filePaths.length,
      currentFile: path.basename(filePath),
    });

    const id = computeTrackId(filePath);
    if (existingIds.has(id)) {
      skippedDuplicates++;
      continue;
    }

    const fallback = parseFilenameFallback(filePath);
    let title = fallback.title;
    let artist = fallback.artist;
    let album = '未知专辑';
    let duration = 0;
    let coverPath: string | undefined;

    try {
      const metadata = await parseFile(filePath, { duration: true });
      if (metadata.common.title?.trim()) {
        title = metadata.common.title.trim();
      }
      if (metadata.common.artists && metadata.common.artists.length > 0) {
        artist = metadata.common.artists.map((a) => a.trim()).filter(Boolean).join(' / ') || artist;
      } else if (metadata.common.artist?.trim()) {
        artist = metadata.common.artist.trim();
      }
      if (metadata.common.album?.trim()) {
        album = metadata.common.album.trim();
      }
      if (typeof metadata.format.duration === 'number' && Number.isFinite(metadata.format.duration)) {
        duration = metadata.format.duration;
      }

      const pic = metadata.common.picture?.[0];
      if (pic && pic.data && pic.data.length > 0) {
        const fmt = (pic.format || '').toLowerCase();
        const ext = fmt.includes('png') ? 'png' : fmt.includes('webp') ? 'webp' : 'jpg';
        const targetCover = path.join(coversDir, `${id}.${ext}`);
        if (!fs.existsSync(targetCover)) {
          fs.writeFileSync(targetCover, pic.data);
        }
        coverPath = targetCover;
      }
    } catch {
      // Corrupt tag header: still allow importing and playing by filename fallback
    }

    if (!coverPath) {
      coverPath = findSidecarCover(filePath);
    }

    existingIds.add(id);
    addedTracks.push({
      id,
      filePath,
      title,
      artist,
      album,
      duration,
      coverPath,
      addedAt: Date.now(),
    });
  }

  return { addedTracks, skippedDuplicates };
}

function formatMsToLrcTag(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec - mins * 60;
  const mm = String(mins).padStart(2, '0');
  const ss = secs.toFixed(2).padStart(5, '0');
  return `[${mm}:${ss}]`;
}

export async function loadLyricsForTrack(
  audioFilePath: string,
  customLrcPath?: string
): Promise<LyricsPayload> {
  if (customLrcPath && fs.existsSync(customLrcPath)) {
    try {
      const buf = fs.readFileSync(customLrcPath);
      const raw = decodeTextBuffer(buf);
      if (raw.trim()) {
        return { raw, source: 'lrc-file', lrcPath: customLrcPath };
      }
    } catch {
      // Fall through
    }
  }

  // Sidecar .lrc in the same folder
  const dir = path.dirname(audioFilePath);
  const base = path.basename(audioFilePath, path.extname(audioFilePath));
  const directLrc = path.join(dir, `${base}.lrc`);

  let foundLrcPath: string | null = fs.existsSync(directLrc) ? directLrc : null;
  if (!foundLrcPath && fs.existsSync(dir)) {
    try {
      const targetLower = `${base.toLowerCase()}.lrc`;
      const match = fs.readdirSync(dir).find((name) => name.toLowerCase() === targetLower);
      if (match) {
        foundLrcPath = path.join(dir, match);
      }
    } catch {
      // Ignore read errors
    }
  }

  if (foundLrcPath) {
    try {
      const buf = fs.readFileSync(foundLrcPath);
      const raw = decodeTextBuffer(buf);
      if (raw.trim()) {
        return { raw, source: 'lrc-file', lrcPath: foundLrcPath };
      }
    } catch {
      // Fall through to embedded lyrics
    }
  }

  // Embedded lyrics inside audio tags
  if (fs.existsSync(audioFilePath)) {
    try {
      const metadata = await parseFile(audioFilePath, { duration: false });
      const lyricsList = metadata.common.lyrics;
      if (Array.isArray(lyricsList) && lyricsList.length > 0) {
        for (const entry of lyricsList as unknown[]) {
          if (typeof entry === 'string' && entry.trim()) {
            return { raw: entry, source: 'embedded' };
          }
          if (entry && typeof entry === 'object') {
            const obj = entry as {
              text?: string;
              syncText?: Array<{ text: string; timestamp?: number }>;
            };
            if (Array.isArray(obj.syncText) && obj.syncText.length > 0) {
              const lines = obj.syncText
                .map((item) => {
                  const tag =
                    typeof item.timestamp === 'number' ? formatMsToLrcTag(item.timestamp) : '';
                  return `${tag}${item.text || ''}`;
                })
                .join('\n');
              if (lines.trim()) {
                return { raw: lines, source: 'embedded' };
              }
            }
            if (typeof obj.text === 'string' && obj.text.trim()) {
              return { raw: obj.text, source: 'embedded' };
            }
          }
        }
      }
    } catch {
      // Ignore metadata errors
    }
  }

  return { raw: '', source: 'none' };
}
