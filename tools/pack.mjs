#!/usr/bin/env node
/**
 * Builds the two sellable editions of the skill from one codebase.
 *
 *   node tools/pack.mjs agensi              → dist/gerak-motion-studio-agensi-v<version>.zip
 *   node tools/pack.mjs agensi --to <repo>  → also replaces <repo>/gerak-motion-studio/ with the build
 *   node tools/pack.mjs direct [--order ID] → dist/gerak-studio-motion-direct-v<version>[-<ID>].zip
 *   node tools/pack.mjs all
 *
 * Agensi edition (marketplace, global): only the skill folder, renamed and zipped as
 * `gerak-motion-studio/` with
 * SKILL.md inside (Agensi's required layout), with editions/agensi/ laid over it: English
 * SKILL.md and references, keyless gate.mjs, English edition.mjs. No licence module, no licence
 * server call, no links to other stores or repositories, text files only. The build fails if any
 * of that slips through.
 *
 * Direct edition (Lynk / Indonesian buyers): the full installer package in Indonesian, with
 * License Key activation.
 * `--order` adds a LICENSE-NOTICE.txt naming the buyer's order, so a leaked copy can be traced.
 */
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SKILL_NAME = 'gerak-motion';
// English marketplace name; its SKILL.md frontmatter `name` must match (Agensi rule).
const AGENSI_SKILL_NAME = 'gerak-motion-studio';
const SKILL_DIR = join(ROOT, 'skills', SKILL_NAME);
const DIST = join(ROOT, 'dist');
const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;

const ALWAYS_SKIP = new Set(['node_modules', 'package-lock.json', '.DS_Store', 'Thumbs.db', '.git', '.env']);
// Not shipped to buyers: build tooling, tests, and files that only matter for GitHub-based
// distribution (plugin marketplace manifests, the old public showcase images).
const DIRECT_ROOT_SKIP = new Set([
  'dist', 'tools', 'editions', 'gerak-videos', 'tests', 'assets', '.gitignore',
  '.claude-plugin', '.codex-plugin', '.cursor-plugin', 'gemini-extension.json', 'plugin.json',
]);

// The direct edition is delivered as a zip with a License Key. These must never appear in it:
// they would point buyers at install routes that need the (private) GitHub repository.
const DIRECT_FORBIDDEN = [
  [/npx\s+(github:|skills\s+add)/i, 'npx install instruction'],
  [/github:bernandotorrez/i, 'GitHub install reference'],
  [/github\.com\/bernandotorrez/i, 'link to the GitHub repository'],
  [/plugin\s+(marketplace|install|add)/i, 'plugin marketplace instruction'],
  [/^MIT License\s*$|Permission is hereby granted, free of charge/im, 'MIT licence text'],
  [/GERAK_LICENSE_API_URL|--api\b/, 'licence server override'],
];
const DIRECT_TEXT_EXT = new Set(['.md', '.mjs', '.js', '.json', '.txt', '.command', '.bat']);

// Licence-only files and markers that must never reach the marketplace edition.
const AGENSI_EXCLUDED_FILES = ['scripts/license.mjs', 'scripts/activate.mjs'];
const AGENSI_FORBIDDEN = [
  [/license\.mjs|activate\.mjs/, 'reference to the licence modules'],
  [/gerak-license-api|GERAK_LICENSE/, 'licence server or licence env var'],
  [/edition:direct/, 'leftover direct-edition marker'],
  [/lynk\.id/i, 'link to another store'],
  [/gerakstudio\.web\.id/i, 'link to the own website'],
  [/github\.com\/bernandotorrez|npx github:/i, 'link to the repository'],
  [/\b(Rekomendasi|WAJIB|Pilih|kamu|Kamu|belum|Silakan|detik)\b/, 'Indonesian text in the English edition'],
];
const AGENSI_ALLOWED_EXT = new Set(['.md', '.mjs', '.js', '.json']);

function parseArgs(argv) {
  const out = { target: argv[0] ?? 'all' };
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--order') out.order = argv[++i];
    if (argv[i] === '--to') out.to = argv[++i];
  }
  return out;
}

function copyTree(src, dest, extraSkip = () => false) {
  cpSync(src, dest, {
    recursive: true,
    filter: (p) => !ALWAYS_SKIP.has(basename(p)) && !extraSkip(p),
  });
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function zipFolder(parentDir, folderName, outFile) {
  rmSync(outFile, { force: true });
  try {
    execFileSync('zip', ['-r', '-X', '-q', outFile, folderName, '-x', '*.DS_Store'], { cwd: parentDir });
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    // Windows 10+ and macOS ship bsdtar, which writes zip archives with -a.
    execFileSync('tar', ['-a', '-c', '-f', outFile, folderName], { cwd: parentDir });
  }
  const kb = (statSync(outFile).size / 1024).toFixed(1);
  console.log(`✓ ${relative(ROOT, outFile)} (${kb} KB)`);
}

function frontmatter(md) {
  const m = md.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  const lines = m[1].split('\n');
  const name = lines.find((l) => l.startsWith('name:'))?.slice(5).trim();
  // description may be inline or a folded block (`>`/`|`) of indented lines.
  const i = lines.findIndex((l) => l.startsWith('description:'));
  let description;
  if (i >= 0) {
    const first = lines[i].slice('description:'.length).trim();
    const parts = first && !['>', '|', '>-', '|-'].includes(first) ? [first] : [];
    for (let j = i + 1; j < lines.length && /^\s+\S/.test(lines[j]); j++) parts.push(lines[j].trim());
    description = parts.join(' ').trim();
  }
  return { name, description };
}

function validateAgensi(folder) {
  const errors = [];
  const md = readFileSync(join(folder, 'SKILL.md'), 'utf8');
  const fm = frontmatter(md);
  if (!fm?.name) errors.push('SKILL.md has no `name` in its frontmatter');
  else if (fm.name !== basename(folder)) errors.push(`frontmatter name "${fm.name}" must equal folder name "${basename(folder)}"`);
  if (!fm?.description) errors.push('SKILL.md has no `description` in its frontmatter');
  else {
    const sentences = fm.description.split(/(?<=[.!?])\s+/).filter(Boolean).length;
    if (sentences > 3) errors.push(`description has ${sentences} sentences; Agensi asks for 1 to 3`);
  }

  for (const file of walk(folder)) {
    const rel = relative(folder, file).split(sep).join('/');
    if (!AGENSI_ALLOWED_EXT.has(extname(file))) errors.push(`${rel}: only text files (.md .mjs .js .json) are allowed`);
    const text = readFileSync(file, 'utf8');
    for (const [re, why] of AGENSI_FORBIDDEN) {
      if (re.test(text)) errors.push(`${rel}: ${why} (${re})`);
    }
  }
  if (errors.length) {
    throw new Error(`Agensi edition failed validation:\n  - ${errors.join('\n  - ')}`);
  }
}

function packAgensi(syncTo) {
  const stage = join(DIST, 'agensi');
  const folder = join(stage, AGENSI_SKILL_NAME);
  rmSync(stage, { recursive: true, force: true });
  mkdirSync(stage, { recursive: true });

  const excluded = new Set(AGENSI_EXCLUDED_FILES.map((f) => join(SKILL_DIR, f)));
  copyTree(SKILL_DIR, folder, (p) => excluded.has(p));
  applyOverlay(join(ROOT, 'editions', 'agensi'), folder);

  for (const f of readdirSync(join(folder, 'scripts'))) chmodSync(join(folder, 'scripts', f), 0o755);

  validateAgensi(folder);
  zipFolder(stage, AGENSI_SKILL_NAME, join(DIST, `${AGENSI_SKILL_NAME}-agensi-v${VERSION}.zip`));
  if (syncTo) syncToRepo(folder, syncTo);
}

// The overlay holds the English texts and the keyless gate/edition modules. Each overlay file must
// replace a file that exists in the base skill, so a rename there can't leave a stale copy behind.
function applyOverlay(overlayDir, folder) {
  for (const file of walk(overlayDir)) {
    const rel = relative(overlayDir, file);
    const target = join(folder, rel);
    if (!existsSync(target)) throw new Error(`overlay file ${rel} has no counterpart in skills/${SKILL_NAME}`);
    cpSync(file, target);
  }
}

// Mirrors the validated build into the gerak-studio-motion-agensi repo. Only its skill folder is
// replaced (plus the pre-rename gerak-motion/ folder, if still there), so that repo's README,
// .gitignore and git history stay untouched.
function syncToRepo(folder, repoDir) {
  const repo = resolve(ROOT, repoDir);
  if (!existsSync(join(repo, '.git'))) throw new Error(`--to ${repoDir}: not a git repository (${repo})`);
  const target = join(repo, AGENSI_SKILL_NAME);
  rmSync(target, { recursive: true, force: true });
  rmSync(join(repo, SKILL_NAME), { recursive: true, force: true });
  cpSync(folder, target, { recursive: true });
  console.log(`✓ synced build to ${relative(ROOT, target) || target}`);
}

function validateDirect(folder) {
  const errors = [];
  for (const file of walk(folder)) {
    const rel = relative(folder, file).split(sep).join('/');
    const base = basename(file);
    if (!DIRECT_TEXT_EXT.has(extname(file)) && !['LICENSE', 'Pasang-Mac.command'].includes(base)) continue;
    const text = readFileSync(file, 'utf8');
    for (const [re, why] of DIRECT_FORBIDDEN) {
      if (re.test(text)) errors.push(`${rel}: ${why} (${re})`);
    }
  }
  const licence = readFileSync(join(folder, 'LICENSE'), 'utf8');
  if (!/All rights reserved/i.test(licence)) errors.push('LICENSE is not the proprietary agreement');
  if (errors.length) throw new Error(`Direct edition failed validation:\n  - ${errors.join('\n  - ')}`);
}

function packDirect(order) {
  const name = 'gerak-studio-motion';
  const stage = join(DIST, 'direct');
  const folder = join(stage, name);
  rmSync(stage, { recursive: true, force: true });
  mkdirSync(stage, { recursive: true });

  // Copy root entries one by one: dist/ lives inside ROOT, so a single recursive copy is refused.
  for (const entry of readdirSync(ROOT)) {
    if (ALWAYS_SKIP.has(entry) || DIRECT_ROOT_SKIP.has(entry)) continue;
    copyTree(join(ROOT, entry), join(folder, entry));
  }
  if (!existsSync(join(folder, 'skills', SKILL_NAME, 'scripts', 'license.mjs'))) {
    throw new Error('Direct edition must keep scripts/license.mjs');
  }

  let suffix = '';
  if (order) {
    const safe = String(order).replace(/[^\w-]/g, '');
    suffix = `-${safe}`;
    writeFileSync(
      join(folder, 'LICENSE-NOTICE.txt'),
      `Gerak Studio Motion v${VERSION}\nLicensed to order ${safe} on ${new Date().toISOString().slice(0, 10)}.\nPersonal licence. Do not redistribute.\n`,
    );
  }
  validateDirect(folder);
  zipFolder(stage, name, join(DIST, `${name}-direct-v${VERSION}${suffix}.zip`));
}

const args = parseArgs(process.argv.slice(2));
mkdirSync(DIST, { recursive: true });
if (args.target === 'agensi' || args.target === 'all') packAgensi(args.to);
if (args.target === 'direct' || args.target === 'all') packDirect(args.order);
if (!['agensi', 'direct', 'all'].includes(args.target)) {
  console.error('Usage: node tools/pack.mjs <agensi|direct|all> [--order <id>]');
  process.exit(1);
}
