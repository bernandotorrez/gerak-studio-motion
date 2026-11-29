#!/usr/bin/env node
/**
 * Gerak Studio Motion — Interactive Universal Installer
 * Run via:
 *   npx github:bernandotorrez/gerak-studio-motion
 *   npx gerak-studio-motion
 *   node cli/index.mjs [--all]
 */
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SKILL_SRC = join(REPO_ROOT, 'skills', 'gerak-motion');
const HOME = homedir();

const AGENTS = [
  { key: '1', id: 'claude', name: 'Claude Code', dir: join(HOME, '.claude', 'skills', 'gerak-motion') },
  { key: '2', id: 'antigravity', name: 'Antigravity', dir: join(HOME, '.gemini', 'config', 'skills', 'gerak-motion') },
  { key: '3', id: 'gemini', name: 'Gemini CLI', dir: join(HOME, '.gemini', 'skills', 'gerak-motion') },
  { key: '4', id: 'cursor', name: 'Cursor', dir: join(HOME, '.cursor', 'skills', 'gerak-motion') },
  { key: '5', id: 'codex', name: 'Codex', dir: join(HOME, '.codex', 'skills', 'gerak-motion') },
];

const COPY_ITEMS = ['SKILL.md', 'package.json', 'lib', 'references', 'scripts'];

function hasCommand(cmd) {
  try {
    execSync(process.platform === 'win32' ? `where ${cmd}` : `command -v ${cmd}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function findChrome() {
  const paths =
    process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        ]
      : process.platform === 'win32'
        ? [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
            'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
          ]
        : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return paths.some((p) => existsSync(p));
}

function installTo(targetDir, depsReadyDir) {
  mkdirSync(targetDir, { recursive: true });
  for (const item of COPY_ITEMS) {
    const src = join(SKILL_SRC, item);
    const dst = join(targetDir, item);
    if (!existsSync(src)) continue;
    rmSync(dst, { recursive: true, force: true });
    cpSync(src, dst, { recursive: true });
  }
  const srcModules = join(depsReadyDir, 'node_modules');
  const dstModules = join(targetDir, 'node_modules');
  if (existsSync(srcModules)) {
    rmSync(dstModules, { recursive: true, force: true });
    cpSync(srcModules, dstModules, { recursive: true });
  } else {
    execSync('npm install --omit=dev --no-audit --no-fund', { cwd: targetDir, stdio: 'inherit' });
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const nonInteractive = args.has('--all') || args.has('-y') || !process.stdin.isTTY;

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║        Gerak Studio Motion — Universal Installer         ║');
  console.log('║   Studio Motion Videos + Free Neural TTS for AI Agents   ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  // Check prerequisites upfront
  const hasFfmpeg = hasCommand('ffmpeg');
  const hasBrowser = findChrome();
  console.log(`  Node.js : ✓ ${process.version}`);
  console.log(`  FFmpeg  : ${hasFfmpeg ? '✓ terdeteksi' : '⚠ belum terpasang (Mac: brew install ffmpeg | Win: winget install Gyan.FFmpeg)'}`);
  console.log(`  Browser : ${hasBrowser ? '✓ Chrome / Edge terdeteksi' : '⚠ Chrome/Edge tidak ditemukan (akan butuh Chromium)'}\n`);

  let selected = AGENTS.slice(0, 3); // Default: Claude Code, Antigravity, Gemini CLI
  if (!nonInteractive) {
    console.log('Pilih AI agent tempat memasang skill `gerak-motion`:');
    for (const a of AGENTS) {
      console.log(`  ${a.key}. ${a.name.padEnd(13)} → ${a.dir}`);
    }
    console.log('  a. Semua agent di atas (1–5)\n');

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = (await rl.question('Masukkan nomor (pisah koma, contoh "1,2" atau Enter untuk semua): ')).trim().toLowerCase();
    rl.close();

    if (!answer || answer === 'a' || answer === 'all') {
      selected = AGENTS;
    } else {
      const picks = new Set(answer.split(/[,\s]+/).filter(Boolean));
      const matched = AGENTS.filter((a) => picks.has(a.key) || picks.has(a.id));
      selected = matched.length ? matched : AGENTS;
    }
  } else if (args.has('--all')) {
    selected = AGENTS;
  }

  console.log('\nMenyiapkan runtime ringan (msedge-tts & playwright-core)...');
  if (!existsSync(join(SKILL_SRC, 'node_modules', 'msedge-tts')) || !existsSync(join(SKILL_SRC, 'node_modules', 'playwright-core'))) {
    execSync('npm install --omit=dev --no-audit --no-fund', { cwd: SKILL_SRC, stdio: 'inherit' });
  }

  console.log('');
  for (const agent of selected) {
    const abs = resolve(agent.dir);
    installTo(abs, SKILL_SRC);
    console.log(`  ✓ ${agent.name.padEnd(13)} → ${abs}`);
  }

  console.log('\nSelesai! Sekarang buka Claude Code / Antigravity / Gemini CLI lalu ketik:');
  console.log('  /gerak-motion bikinin video tentang kenapa langit berwarna biru\n');
  console.log('Opsional — kalau mau pakai Gemini TTS (gratis AI Studio) atau ElevenLabs:');
  console.log(`  node "${join(selected[0].dir, 'scripts', 'setup-elevenlabs.mjs')}" --gemini-key "AIza..."`);
  console.log(`  node "${join(selected[0].dir, 'scripts', 'setup-elevenlabs.mjs')}" --key "sk_..."\n`);
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exit(1);
});
