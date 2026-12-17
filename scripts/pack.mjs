import { packager } from '@electron/packager';
import fs from 'node:fs';
import path from 'node:path';

const appPaths = await packager({
  dir: path.resolve('.'),
  name: '纯白音乐',
  executableName: '纯白音乐',
  platform: 'win32',
  arch: 'x64',
  out: path.resolve('release'),
  overwrite: true,
  asar: true,
  icon: path.resolve('resources/icon.ico'),
  download: {
    mirrorOptions: {
      mirror: 'https://npmmirror.com/mirrors/electron/',
    },
  },
  ignore: [
    /^\/src($|\/)/,
    /^\/electron($|\/)/,
    /^\/tests($|\/)/,
    /^\/scripts($|\/)/,
    /^\/release($|\/)/,
    /^\/node_modules($|\/)/,
    /^\/tsconfig\.json$/,
    /^\/vite\.config\.ts$/,
  ],
});

for (const appDir of appPaths) {
  // Copy unpacked icon assets so Win32 Tray and Window always load crisp native icons
  const extResDir = path.join(appDir, 'resources', 'resources');
  fs.mkdirSync(extResDir, { recursive: true });
  for (const file of ['icon.ico', 'icon.png', 'tray.png']) {
    const src = path.resolve('resources', file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(extResDir, file));
    }
  }

  // Trim unused Chromium locale packs to keep app slim (keep zh-CN, zh-TW, en-US)
  const localesDir = path.join(appDir, 'locales');
  if (fs.existsSync(localesDir)) {
    const keep = new Set(['zh-CN.pak', 'zh-TW.pak', 'en-US.pak']);
    for (const f of fs.readdirSync(localesDir)) {
      if (f.endsWith('.pak') && !keep.has(f)) {
        fs.rmSync(path.join(localesDir, f), { force: true });
      }
    }
  }
}

console.log('Packaged app at:', appPaths.join(', '));
