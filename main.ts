// Deterministic, dependency-free packaging for the sealed Token Radar snapshot.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-board.ts';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';

const projectDirectory = fileURLToPath(new URL('.', import.meta.url));
const imageNamePattern = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
const packageLimits = {
  text_max_bytes: 65_536,
  screenshots: { max: 4, max_bytes: 524_288 },
  dashboard: { max_files: 400, max_bytes: 4_194_304 },
};

function argument(label: string, fallback: string): string {
  const prefix = `--${label}=`;
  const inline = process.argv.find((value) => value.startsWith(prefix));
  if (inline !== undefined) return inline.slice(prefix.length);
  const flag = process.argv.indexOf(`--${label}`);
  return flag >= 0 && process.argv[flag + 1] !== undefined ? process.argv[flag + 1]! : fallback;
}

function fail(message: string, code: number): never {
  process.stderr.write(`token radar: ${message}\n`);
  process.exit(code);
}

function locateSnapshot(request: string): string {
  const path = request.endsWith('.json') ? request : join(request, 'snapshot.json');
  if (!existsSync(path)) fail(`no snapshot at ${path}: pass --input <snapshot.json|directory> or mount the sealed /input`, 2);
  return path;
}

function copyDirectoryFiles(source: string, target: string): string[] {
  if (!existsSync(source)) return [];
  mkdirSync(target, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(source)) {
    if (name.startsWith('.')) continue;
    const inputPath = join(source, name);
    if (!statSync(inputPath).isFile()) continue;
    copyFileSync(inputPath, join(target, name));
    copied.push(name);
  }
  return copied;
}

const snapshotPath = locateSnapshot(argument('input', '/input'));
const snapshot = parseSnapshot(readFileSync(snapshotPath, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) fail(`the model wrote a board the gate refuses: ${issue}`, 1);

const outputDirectory = argument('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
mkdirSync(outputDirectory, { recursive: true });
writeFileSync(join(outputDirectory, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(outputDirectory, 'data.js'), dataScript(radar));
copyDirectoryFiles(join(projectDirectory, 'dashboard'), join(outputDirectory, 'dashboard'));
const screenshots = copyDirectoryFiles(join(projectDirectory, 'screenshots'), join(outputDirectory, 'screenshots'));
if (screenshots.length < 3) {
  fail(`screenshots/ holds ${screenshots.length} image${screenshots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view`, 1);
}
for (const filename of screenshots) {
  if (!imageNamePattern.test(filename)) fail(`screenshots/${filename}: a name is letters, digits and . _ -, 1 to 128 characters`, 1);
}

// Build the manifest after every referenced artifact is in its final location.
const dossierPath = join(outputDirectory, 'dossier.json');
writeFileSync(dossierPath, buildDossier(outputDirectory, packageLimits));
const plural = screenshots.length === 1 ? '' : 's';
process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n`
  + `token radar: wrote ${join(outputDirectory, 'board.json')}, ${join(outputDirectory, 'data.js')}, ${join(outputDirectory, 'dashboard')} (3 files), ${join(outputDirectory, 'screenshots')} (${screenshots.length} image${plural}) and ${dossierPath}\n`,
);
