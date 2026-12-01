// Offline build pipeline for Token Radar: parse, price, validate, emit, and package.
// In the grader the sealed data and delivery directory are /input and /output. Locally,
// --input accepts either the JSON document or its parent, while MAKEFUN_OUTPUT_DIR or
// --output selects the destination. No network access or third-party runtime is needed.

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { buildDossier } from './vendor/makefun-board.ts';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const deliveryLimits = {
  text_max_bytes: 65_536,
  screenshots: { max: 4, max_bytes: 524_288 },
  dashboard: { max_files: 400, max_bytes: 4_194_304 },
};
const safeImageName = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function optionValue(label: string, otherwise: string): string {
  const inline = process.argv.find((argument) => argument.startsWith(`--${label}=`));
  if (inline !== undefined) return inline.slice(label.length + 3);
  const position = process.argv.indexOf(`--${label}`);
  return position >= 0 && position + 1 < process.argv.length ? process.argv[position + 1]! : otherwise;
}

function transferRegularFiles(sourceDirectory: string, destinationDirectory: string): string[] {
  if (!existsSync(sourceDirectory)) return [];
  mkdirSync(destinationDirectory, { recursive: true });
  const transferred: string[] = [];
  for (const filename of readdirSync(sourceDirectory)) {
    if (filename.startsWith('.')) continue;
    const sourcePath = join(sourceDirectory, filename);
    if (!statSync(sourcePath).isFile()) continue;
    copyFileSync(sourcePath, join(destinationDirectory, filename));
    transferred.push(filename);
  }
  return transferred;
}

function stop(message: string, status: number): never {
  process.stderr.write(`token radar: ${message}\n`);
  process.exit(status);
}

const requestedInput = optionValue('input', '/input');
const snapshotPath = requestedInput.endsWith('.json') ? requestedInput : join(requestedInput, 'snapshot.json');
if (!existsSync(snapshotPath)) {
  stop(`no snapshot at ${snapshotPath}: pass --input <snapshot.json|directory> or mount the sealed /input`, 2);
}
const destination = optionValue('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const snapshot = parseSnapshot(readFileSync(snapshotPath, 'utf8'));
const result = buildRadar(snapshot);
const validationIssue = boardIssue(result.board, snapshot);
if (validationIssue !== null) stop(`the model wrote a board the gate refuses: ${validationIssue}`, 1);

mkdirSync(destination, { recursive: true });
writeFileSync(join(destination, 'board.json'), `${JSON.stringify({ rows: result.board })}\n`);
writeFileSync(join(destination, 'data.js'), dataScript(result.radar));
transferRegularFiles(join(projectRoot, 'dashboard'), join(destination, 'dashboard'));
const imageFiles = transferRegularFiles(join(projectRoot, 'screenshots'), join(destination, 'screenshots'));
if (imageFiles.length < 3) {
  stop(`screenshots/ holds ${imageFiles.length} image${imageFiles.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view`, 1);
}
for (const image of imageFiles) {
  if (!safeImageName.test(image)) stop(`screenshots/${image}: a name is letters, digits and . _ -, 1 to 128 characters`, 1);
}

// Package last so the dossier fingerprints the same files just delivered.
const dossierPath = join(destination, 'dossier.json');
writeFileSync(dossierPath, buildDossier(destination, deliveryLimits));
process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${result.board.length} rows scored (${result.radar.early_size} early, ${result.radar.live_size} live set aside)\n` +
  `token radar: wrote ${join(destination, 'board.json')}, ${join(destination, 'data.js')}, ${join(destination, 'dashboard')} (3 files), ${join(destination, 'screenshots')} (${imageFiles.length} images) and ${dossierPath}\n`,
);
