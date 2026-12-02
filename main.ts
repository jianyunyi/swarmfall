import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
} as const;

const ownDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');
const gameSource = join(ownDir, 'game');
const screenshotsSource = join(ownDir, 'screenshots');

type WalkEntry = { path: string; bytes: number; kind: 'file' | 'directory' | 'special' };

function fail(message: string): never {
  process.stderr.write(`SWARMFALL hand-in: ${message}\n`);
  process.exitCode = 1;
  throw new Error(message);
}

function imageFilesIn(directory: string): string[] {
  if (!existsSync(directory)) return [];
  const stat = lstatSync(directory);
  if (!stat.isDirectory()) fail(`${directory} exists but is not a directory.`);
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
}

function verifyInputs(): void {
  const indexPath = join(gameSource, INDEX_HTML);
  if (!existsSync(indexPath) || !lstatSync(indexPath).isFile()) {
    fail(`required page is missing: ${indexPath}`);
  }
  if (!lstatSync(gameSource).isDirectory()) fail(`required game folder is not a directory: ${gameSource}`);

  const screenshotFiles = imageFilesIn(screenshotsSource);
  if (screenshotFiles.length > CAPS.screenshots.max) {
    fail(`screenshots/ contains ${screenshotFiles.length} image files; the limit is ${CAPS.screenshots.max}.`);
  }
}

function copyInputs(): void {
  mkdirSync(outputDir, { recursive: true });
  const gameTarget = join(outputDir, 'game');
  if (existsSync(gameTarget)) rmSync(gameTarget, { recursive: true, force: true });
  cpSync(gameSource, gameTarget, { recursive: true, force: true });

  const screenshotsTarget = join(outputDir, 'screenshots');
  if (existsSync(screenshotsTarget)) rmSync(screenshotsTarget, { recursive: true, force: true });
  if (existsSync(screenshotsSource)) cpSync(screenshotsSource, screenshotsTarget, { recursive: true, force: true });
}

function walkTree(root: string): WalkEntry[] {
  const result: WalkEntry[] = [];
  if (!existsSync(root)) return result;

  function visit(directory: string, prefix: string): void {
    for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      const fullPath = join(directory, entry.name);
      const stat = lstatSync(fullPath);
      if (stat.isDirectory()) {
        result.push({ path, bytes: 0, kind: 'directory' });
        visit(fullPath, path);
      } else if (stat.isFile()) {
        result.push({ path, bytes: stat.size, kind: 'file' });
      } else {
        result.push({ path, bytes: stat.size, kind: 'special' });
      }
    }
  }

  visit(root, '');
  return result;
}

function screenshotFormat(bytes: Uint8Array): string {
  const png = bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return png ? 'PNG' : jpeg ? 'JPEG' : 'unknown';
}

function listCapViolations(): string[] {
  const issues: string[] = [];
  const gameDir = join(outputDir, 'game');
  const gameEntries = walkTree(gameDir);
  const gameFiles = gameEntries.filter((entry) => entry.kind === 'file');
  const gameCount = gameEntries.length;
  const gameBytes = gameFiles.reduce((sum, entry) => sum + entry.bytes, 0);
  const longestPath = gameEntries.reduce((max, entry) => Math.max(max, Buffer.byteLength(entry.path, 'utf8')), 0);

  process.stderr.write(`  game/ entries: ${gameCount} / ${CAPS.game_max_files}\n`);
  process.stderr.write(`  game/ file bytes: ${gameBytes} / ${CAPS.game_max_bytes}\n`);
  process.stderr.write(`  longest game/ path: ${longestPath} / ${CAPS.game_path_max_bytes} UTF-8 bytes\n`);
  if (gameCount > CAPS.game_max_files) issues.push(`game_max_files exceeded (${gameCount} > ${CAPS.game_max_files}).`);
  if (gameBytes > CAPS.game_max_bytes) issues.push(`game_max_bytes exceeded (${gameBytes} > ${CAPS.game_max_bytes}).`);
  if (longestPath > CAPS.game_path_max_bytes) issues.push(`game_path_max_bytes exceeded (${longestPath} > ${CAPS.game_path_max_bytes}).`);
  if (!gameFiles.some((entry) => entry.path === INDEX_HTML)) issues.push(`game/${INDEX_HTML} is missing.`);
  const indexFile = gameFiles.find((entry) => entry.path === INDEX_HTML);
  if (indexFile && indexFile.bytes > INDEX_HTML_MAX_BYTES) {
    issues.push(`game/${INDEX_HTML} exceeds its ${INDEX_HTML_MAX_BYTES}-byte page limit (${indexFile.bytes}).`);
  }
  for (const special of gameEntries.filter((entry) => entry.kind === 'special')) {
    issues.push(`game/${special.path} is a link or special file and cannot be included.`);
  }

  const screenshotsDir = join(outputDir, 'screenshots');
  const shots = walkTree(screenshotsDir).filter((entry) => entry.kind === 'file' && !basename(entry.path).startsWith('.'));
  process.stderr.write(`  screenshots: ${shots.length} / ${Math.min(CAPS.screenshots.max, DOSSIER_MAX_IMAGES)} files\n`);
  if (shots.length > CAPS.screenshots.max) issues.push(`screenshots.max exceeded (${shots.length} > ${CAPS.screenshots.max}).`);
  for (const shot of shots) {
    const bytes = readFileSync(join(screenshotsDir, shot.path));
    const format = screenshotFormat(bytes);
    process.stderr.write(`  screenshots/${shot.path}: ${shot.bytes} bytes, ${format}\n`);
    if (shot.bytes > CAPS.screenshots.max_bytes) {
      issues.push(`screenshots/${shot.path} exceeds screenshots.max_bytes (${shot.bytes} > ${CAPS.screenshots.max_bytes}).`);
    }
    if (format === 'unknown') issues.push(`screenshots/${shot.path} is not a PNG or JPEG image.`);
  }
  if (shots.length === 0) issues.push('screenshots/ contains no images.');

  const dossierPath = join(outputDir, 'dossier.json');
  if (existsSync(dossierPath)) {
    const dossierBytes = readFileSync(dossierPath);
    process.stderr.write(`  dossier.json bytes: ${dossierBytes.length} / ${DOSSIER_MAX_BYTES}\n`);
    if (dossierBytes.length > DOSSIER_MAX_BYTES) issues.push(`dossier.json exceeds its ${DOSSIER_MAX_BYTES}-byte limit.`);
    try {
      const parsed = JSON.parse(dossierBytes.toString('utf8')) as { text?: unknown };
      if (typeof parsed.text === 'string') {
        const textBytes = Buffer.byteLength(parsed.text, 'utf8');
        process.stderr.write(`  dossier text bytes: ${textBytes} / ${CAPS.text_max_bytes}\n`);
        if (textBytes > CAPS.text_max_bytes) issues.push(`text_max_bytes exceeded (${textBytes} > ${CAPS.text_max_bytes}).`);
      }
    } catch {
      issues.push('dossier.json is not valid JSON.');
    }
  }

  return issues;
}

function printRefusal(error: DossierError): void {
  process.stderr.write(`SWARMFALL dossier refused: ${error.message}\n`);
  if (error.limit) process.stderr.write(`  reported cap: ${error.limit}\n`);
  process.stderr.write('Output inspection:\n');
  try {
    const issues = listCapViolations();
    if (issues.length === 0) process.stderr.write('  No additional cap violations were detectable from the copied files.\n');
    else for (const issue of issues) process.stderr.write(`  - ${issue}\n`);
  } catch (reportError) {
    process.stderr.write(`  Could not complete the output walk: ${(reportError as Error).message}\n`);
  }
  process.exitCode = 1;
}

function run(): void {
  verifyInputs();
  copyInputs();
  try {
    const dossier = buildDossier(outputDir, CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
    if (process.argv.includes('--verify')) {
      const written = readFileSync(join(outputDir, 'dossier.json'));
      const rebuilt = buildDossier(outputDir, CAPS);
      let offset = 0;
      while (offset < written.length && offset < rebuilt.length && written[offset] === rebuilt[offset]) offset += 1;
      if (offset !== written.length || offset !== rebuilt.length) {
        process.stdout.write(`verify: first differing byte offset ${offset}\n`);
        process.exitCode = 1;
        return;
      }
      process.stdout.write('verify: dossier matches\n');
      process.exitCode = 0;
    }
  } catch (error) {
    if (error instanceof DossierError) {
      printRefusal(error);
      return;
    }
    throw error;
  }
}

try {
  run();
} catch (error) {
  if (process.exitCode !== 1) {
    process.stderr.write(`SWARMFALL hand-in failed: ${(error as Error).message}\n`);
    process.exitCode = 1;
  }
}
