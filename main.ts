// main.ts — the make.fun submission entry for Emberwatch.
//
// The program does three things, in order:
//   1. stage the entry: copy game/ and screenshots/ from beside this file into the output
//      directory ($MAKEFUN_OUTPUT_DIR, /output when unset), where the scorer reads them;
//   2. ask the vendored make.fun helper to build dossier.json from the staged entry;
//   3. report: a short summary on success, or every reason the helper refused the entry
//      on stderr, with a non-zero exit code.
//
// To try it outside the grader:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
} from 'node:fs';
import type { Dirent } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  readGameTree,
  type DossierCaps,
} from './vendor/makefun-game.ts';

/** This directory: game/ and screenshots/ live beside the entrypoint. */
const HERE = fileURLToPath(new URL('.', import.meta.url));
/** Where the scorer looks, overridable for local runs. */
const STAGE = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/**
 * The scorer's own limits (best-game-01's gate.json). Only text_max_bytes shapes the dossier text; the
 * rest exist to fail here, before submission, wherever the scorer would fail after it: at most 4
 * screenshots of 256 KiB, at most 993 game/ entries (output's 1000 less screenshots and dossier.json),
 * 48 MiB of game files, and 1000-byte paths under game/.
 */
const LIMITS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** A dossier root, the game kit's or the app kit's. */
type EntryRoot = 'game' | 'app';

// ------------------------------------------------------------------ staging

/** Copy game/ and screenshots/ into the output directory. screenshots/ is optional in the source tree. */
function stage(): void {
  mkdirSync(STAGE, { recursive: true });
  cpSync(join(HERE, 'game'), join(STAGE, 'game'), { recursive: true });

  const from = join(HERE, 'screenshots');
  const to = join(STAGE, 'screenshots');
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

/** Tell the caller what was staged, and how big the dossier came out. */
function summarize(dossier: Uint8Array): void {
  const tree = readGameTree(join(STAGE, 'game'));
  const images = readdirSync(join(STAGE, 'screenshots'), { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.')).length;

  console.log('make.fun entry staged');
  console.log(`  output:        ${STAGE}`);
  console.log(`  game/:         ${tree.files.length} files in ${tree.count} entries, ${fmt(tree.totalBytes)} bytes`);
  console.log(`  screenshots/:  ${images} image${images === 1 ? '' : 's'}`);
  console.log(`  dossier.json:  ${fmt(dossier.length)} bytes`);
}

// ------------------------------------------------------------------ refusals

const fmt = (n: number): string => n.toLocaleString('en-US');

/** A screenshot file name the dossier accepts: letters, digits and . _ -, 1 to 128 characters, not starting with . or -. */
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** True when the path exists and is a directory (a missing path is not one). */
function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** One of the caps the caller set for a dossier root, when it set one. */
function capOf(root: EntryRoot, name: 'max_files' | 'max_bytes' | 'path_max_bytes', caps: DossierCaps): number | undefined {
  return (caps as unknown as Record<string, number | undefined>)[`${root}_${name}`];
}

/** What one walk of a dossier root found, enough to explain every cap it breaks. */
interface TreeReport {
  /** Files and directories alike, the platform's own count. */
  entries: number;
  files: { path: string; size: number }[];
  dirs: string[];
  /** Entries below each first path segment, for naming where the count piles up. */
  perTop: Map<string, number>;
  /** Paths past the byte cap, as refusal lines. */
  longPaths: string[];
}

/**
 * Walk a dossier root once, collecting what the caps measure. A directory that cannot be listed
 * becomes a note and the walk continues; anything else unexpected propagates.
 */
function inspectTree(rootDir: string, root: EntryRoot, maxPathBytes: number, notes: string[]): TreeReport {
  const report: TreeReport = { entries: 0, files: [], dirs: [], perTop: new Map(), longPaths: [] };
  const pending: string[] = [''];

  while (pending.length > 0) {
    const rel = pending.pop()!;
    const shown = rel === '' ? `${root}/` : `${root}/${rel}/`;
    let listed: Dirent[];
    try {
      listed = readdirSync(rel === '' ? rootDir : join(rootDir, rel), { withFileTypes: true });
    } catch {
      notes.push(`dossier: ${shown} cannot be read`);
      continue;
    }

    for (const entry of listed) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const width = Buffer.byteLength(path, 'utf8');
      if (width > maxPathBytes) {
        report.longPaths.push(`dossier cap: ${root}/${path} is a path of ${fmt(width)} bytes (max ${fmt(maxPathBytes)})`);
      }

      report.entries += 1;
      const stat = lstatSync(join(rootDir, path));
      if (stat.isDirectory()) {
        report.dirs.push(path);
        pending.push(path);
      } else if (stat.isFile()) {
        report.files.push({ path, size: stat.size });
      } else {
        notes.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
      }

      if (rel !== '') {
        const branch = path.split('/')[0]!;
        report.perTop.set(branch, (report.perTop.get(branch) ?? 0) + 1);
      }
    }
  }

  return report;
}

/** Every refusal the game/ tree earns under `caps`, in the helper's check order. */
function gameRefusals(dir: string, root: EntryRoot, caps: DossierCaps): string[] {
  const notes: string[] = [];
  const treeDir = join(dir, root);
  const maxEntries = capOf(root, 'max_files', caps) ?? Infinity;
  const maxBytes = capOf(root, 'max_bytes', caps) ?? Infinity;
  const maxPathBytes = capOf(root, 'path_max_bytes', caps) ?? GAME_PATH_MAX_BYTES;

  if (!isDirectory(treeDir)) {
    notes.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
    return notes;
  }

  const tree = inspectTree(treeDir, root, maxPathBytes, notes);

  notes.push(...tree.longPaths.slice(0, 5));
  if (tree.longPaths.length > 5) {
    notes.push(`dossier cap: ... and ${fmt(tree.longPaths.length - 5)} more paths under ${root}/ over ${fmt(maxPathBytes)} bytes`);
  }

  if (tree.entries > maxEntries) {
    const busiest = [...tree.perTop]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => `${root}/${name}/ (${fmt(count)})`);
    const where = busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : '';
    notes.push(`dossier cap: ${root}/ has ${fmt(tree.entries)} files and directories (max ${fmt(maxEntries)})${where}`);
  }

  const total = tree.files.reduce((sum, file) => sum + file.size, 0);
  if (total > maxBytes) {
    const largest = [...tree.files]
      .sort((a, b) => b.size - a.size)
      .slice(0, 3)
      .map((file) => `${root}/${file.path} (${fmt(file.size)} bytes)`);
    notes.push(`dossier cap: ${root}/'s files come to ${fmt(total)} bytes (max ${fmt(maxBytes)}); the largest: ${largest.join(', ')}`);
  }

  const page = tree.files.find((file) => file.path === 'index.html');
  if (tree.dirs.includes('index.html')) {
    notes.push(`dossier: ${root}/index.html is a directory, not the page`);
  } else if (page === undefined) {
    notes.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}'s root)`);
  } else if (page.size > INDEX_HTML_MAX_BYTES) {
    notes.push(`dossier cap: ${root}/index.html is ${fmt(page.size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  return notes;
}

/** Every refusal the screenshots/ directory earns under `caps`, as the helper reads it. */
function screenshotRefusals(dir: string, caps: DossierCaps): string[] {
  const notes: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (!isDirectory(shotsDir)) {
    notes.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return notes;
  }

  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    notes.push('dossier: screenshots/ cannot be read');
    return notes;
  }

  if (names.length === 0) notes.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > maxShots) {
    notes.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
  }

  for (const name of names) {
    const path = join(shotsDir, name);
    if (!IMAGE_NAME.test(name)) {
      notes.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }

    const size = lstatSync(path).size;
    if (size > maxShotBytes) {
      notes.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
    }

    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!head.equals(PNG_HEAD) && !jpeg) {
      notes.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }

  return notes;
}

/**
 * The full text printed when buildDossier refuses: every reason found by inspection, then the
 * helper's own words for the first refusal it stopped at. Render failures of the inspection itself
 * (a file vanishing mid-walk) leave only the helper's message.
 */
function refusalReport(err: Error): string {
  let notes: string[] = [];
  try {
    notes = [...gameRefusals(STAGE, 'game', LIMITS), ...screenshotRefusals(STAGE, LIMITS)];
  } catch {
    notes = [];
  }

  if (notes.length === 0) return `main.ts: no dossier.json written: ${err.message}`;

  const count = notes.length === 1 ? '1 reason' : `${notes.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${count}):`,
    ...notes.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

// ------------------------------------------------------------------ main

stage();

try {
  const dossier = buildDossier(STAGE, LIMITS);
  writeFileSync(join(STAGE, 'dossier.json'), dossier);
  summarize(dossier);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(err));
  process.exitCode = 1;
}
