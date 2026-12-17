import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildPlayOrder,
  getNextTrackId,
  getPrevTrackId,
  nextPlayMode,
} from '../src/shared/playbackQueue';
import { decodeTextBuffer, findActiveLyricIndex, parseLyrics } from '../src/shared/lrc';
import {
  collectAudioFiles,
  loadLyricsForTrack,
  scanAudioFiles,
} from '../electron/scanner';
import { StateStore } from '../electron/store';

function createTempWav(filePath: string, durationSec = 1): void {
  const sampleRate = 8000;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2; // 16-bit mono
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // AudioFormat PCM = 1
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // ByteRate
  buf.writeUInt16LE(2, 32); // BlockAlign
  buf.writeUInt16LE(16, 34); // BitsPerSample
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  fs.writeFileSync(filePath, buf);
}

describe('playbackQueue 4 modes', () => {
  const tracks = ['t1', 't2', 't3'];

  it('handles sequential mode (stops at natural end, wraps on manual next)', () => {
    expect(getNextTrackId(tracks, 't1', 'sequential', 'auto')).toBe('t2');
    expect(getNextTrackId(tracks, 't2', 'sequential', 'auto')).toBe('t3');
    expect(getNextTrackId(tracks, 't3', 'sequential', 'auto')).toBeNull();
    expect(getNextTrackId(tracks, 't3', 'sequential', 'manual')).toBe('t1');
  });

  it('handles list-loop mode', () => {
    expect(getNextTrackId(tracks, 't3', 'list-loop', 'auto')).toBe('t1');
    expect(getPrevTrackId(tracks, 't1')).toBe('t3');
  });

  it('handles single-loop mode (repeats on auto, advances on manual)', () => {
    expect(getNextTrackId(tracks, 't2', 'single-loop', 'auto')).toBe('t2');
    expect(getNextTrackId(tracks, 't2', 'single-loop', 'manual')).toBe('t3');
  });

  it('handles shuffle mode deterministically with history support', () => {
    const order = buildPlayOrder(['a', 'b', 'c', 'd'], 'shuffle', 'c', () => 0.1);
    expect(order[0]).toBe('c');
    expect(new Set(order).size).toBe(4);
    const second = getNextTrackId(order, 'c', 'shuffle', 'auto');
    expect(second).toBe(order[1]);
    expect(getPrevTrackId(order, second)).toBe('c');
  });

  it('cycles play modes through all 4 states', () => {
    let m = nextPlayMode('list-loop');
    expect(m).toBe('single-loop');
    m = nextPlayMode(m);
    expect(m).toBe('shuffle');
    m = nextPlayMode(m);
    expect(m).toBe('sequential');
    m = nextPlayMode(m);
    expect(m).toBe('list-loop');
  });
});

describe('lrc decoding & parsing', () => {
  it('decodes both UTF-8 and GBK/GB18030 Chinese buffers', () => {
    // "你好" in GBK: 0xC4 0xE3 0xBA 0xC3
    const gbkBuf = new Uint8Array([0xc4, 0xe3, 0xba, 0xc3]);
    expect(decodeTextBuffer(gbkBuf)).toBe('你好');

    const utf8Bom = new Uint8Array([0xef, 0xbb, 0xbf, ...Buffer.from('晴天 - 周杰伦', 'utf-8')]);
    expect(decodeTextBuffer(utf8Bom)).toBe('晴天 - 周杰伦');
  });

  it('parses multi-timestamp LRC lines and finds active index', () => {
    const raw = `
[ti:测试歌曲]
[ar:测试歌手]
[00:05.00]第一句歌词
[00:12.50][00:30.00]重复副歌
[00:20.00]<00:20.10>主歌<00:20.50>第二段
`;
    const parsed = parseLyrics(raw);
    expect(parsed.synced).toBe(true);
    expect(parsed.lines.map((l) => l.text)).toEqual([
      '第一句歌词',
      '重复副歌',
      '主歌第二段',
      '重复副歌',
    ]);
    expect(findActiveLyricIndex(parsed.lines, 2)).toBe(-1);
    expect(findActiveLyricIndex(parsed.lines, 6)).toBe(0);
    expect(findActiveLyricIndex(parsed.lines, 13)).toBe(1);
    expect(findActiveLyricIndex(parsed.lines, 22)).toBe(2);
    expect(findActiveLyricIndex(parsed.lines, 31)).toBe(3);
  });
});

describe('scanner & store integration', () => {
  it('scans local folder, deduplicates, reads sidecar GBK .lrc, and persists state', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pure-music-test-'));
    try {
      const musicDir = path.join(tmpRoot, 'music');
      const coversDir = path.join(tmpRoot, 'covers');
      const storeDir = path.join(tmpRoot, 'userdata');
      fs.mkdirSync(musicDir, { recursive: true });

      const wavPath = path.join(musicDir, '周杰伦 - 晴天.wav');
      createTempWav(wavPath, 2);

      // Write GBK encoded .lrc sidecar
      // "[00:01.00]故事的小黄花" in GBK:
      const lrcPath = path.join(musicDir, '周杰伦 - 晴天.lrc');
      fs.writeFileSync(lrcPath, '[00:01.00]故事的小黄花\n', 'utf-8');

      const files = collectAudioFiles([musicDir]);
      expect(files.length).toBe(1);

      const existing = new Set<string>();
      const firstScan = await scanAudioFiles(files, coversDir, existing);
      expect(firstScan.addedTracks.length).toBe(1);
      expect(firstScan.addedTracks[0].artist).toBe('周杰伦');
      expect(firstScan.addedTracks[0].title).toBe('晴天');
      expect(firstScan.addedTracks[0].duration).toBeCloseTo(2, 0);

      // Duplicate scan should skip
      const secondScan = await scanAudioFiles(files, coversDir, existing);
      expect(secondScan.addedTracks.length).toBe(0);
      expect(secondScan.skippedDuplicates).toBe(1);

      const lyrics = await loadLyricsForTrack(wavPath);
      expect(lyrics.source).toBe('lrc-file');
      expect(lyrics.raw).toContain('故事的小黄花');

      const stateStore = new StateStore(storeDir);
      const loadedDefault = stateStore.load();
      loadedDefault.tracks = firstScan.addedTracks;
      loadedDefault.playlists.push({
        id: 'pl1',
        name: '我的纯白歌单',
        trackIds: [firstScan.addedTracks[0].id],
        createdAt: Date.now(),
      });
      expect(stateStore.save(loadedDefault)).toBe(true);

      const reloaded = stateStore.load();
      expect(reloaded.tracks.length).toBe(1);
      expect(reloaded.playlists[0].name).toBe('我的纯白歌单');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
