import { cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, closeSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const project = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
cpSync(join(project, 'game'), join(output, 'game'), { recursive: true });
mkdirSync(join(output, 'screenshots'), { recursive: true });
if (existsSync(join(project, 'screenshots'))) {
  cpSync(join(project, 'screenshots'), join(output, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const reasons = inspectOutput(output);
  console.error(reasons.length
    ? `Hand-in stopped: ${reasons.length} issue${reasons.length === 1 ? '' : 's'} found.\n${reasons.map((reason) => `  ${reason}`).join('\n')}\nLibrary detail: ${error.message}`
    : `Hand-in stopped: ${error.message}`);
  process.exitCode = 1;
}

function inspectOutput(root: string): string[] {
  const reasons: string[] = [];
  const gameRoot = join(root, 'game');
  let entries = 0;
  let totalBytes = 0;
  const stack: string[] = [''];
  while (stack.length) {
    const relative = stack.pop()!;
    const directory = relative ? join(gameRoot, relative) : gameRoot;
    let children;
    try { children = readdirSync(directory, { withFileTypes: true }); }
    catch { reasons.push('game/ is missing or cannot be read'); continue; }
    for (const child of children) {
      const path = relative ? `${relative}/${child.name}` : child.name;
      entries += 1;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes) reasons.push(`game/${path} exceeds the path-length cap`);
      const fullPath = join(gameRoot, path);
      const stat = lstatSync(fullPath);
      if (stat.isDirectory()) stack.push(path);
      else if (stat.isFile()) totalBytes += stat.size;
      else reasons.push(`game/${path} must be a plain file or directory`);
    }
  }
  if (entries > caps.game_max_files) reasons.push(`game/ has ${entries} entries; the limit is ${caps.game_max_files}`);
  if (totalBytes > caps.game_max_bytes) reasons.push(`game/ totals ${totalBytes} bytes; the limit is ${caps.game_max_bytes}`);
  try {
    const index = lstatSync(join(gameRoot, 'index.html'));
    if (!index.isFile()) reasons.push('game/index.html is not a regular file');
    else if (index.size > 1048576) reasons.push(`game/index.html is ${index.size} bytes; the limit is 1048576`);
  } catch { reasons.push('game/index.html is missing'); }

  const shotsRoot = join(root, 'screenshots');
  try {
    const images = readdirSync(shotsRoot, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (!images.length) reasons.push('screenshots/ has no image files');
    if (images.length > caps.screenshots!.max!) reasons.push(`screenshots/ has ${images.length} images; the limit is ${caps.screenshots!.max}`);
    for (const name of images) {
      const imagePath = join(shotsRoot, name);
      const stat = lstatSync(imagePath);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) reasons.push(`screenshots/${name} has an invalid name`);
      if (stat.size > caps.screenshots!.max_bytes!) reasons.push(`screenshots/${name} is ${stat.size} bytes; the limit is ${caps.screenshots!.max_bytes}`);
      const header = Buffer.alloc(8);
      const descriptor = openSync(imagePath, 'r');
      try { readSync(descriptor, header, 0, header.length, 0); }
      finally { closeSync(descriptor); }
      const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
      const jpeg = header[0] === 255 && header[1] === 216 && header[2] === 255;
      if (!header.equals(png) && !jpeg) reasons.push(`screenshots/${name} is not a PNG or JPEG`);
    }
  } catch { reasons.push('screenshots/ is missing or unreadable'); }
  return reasons;
}
