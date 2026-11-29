#!/usr/bin/env node
/**
 * Gerak Studio Motion — Interactive Universal Installer + License Activation
 * Run via the one-click installers (Pasang-Mac.command / Pasang-Windows.bat), or from the
 * unzipped package folder:
 *   node cli/index.mjs
 *   node cli/index.mjs --key "GM1...."
 *   node cli/index.mjs --all --key "GM1...."
 */
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { activateKey, getLicenseStatus } from '../skills/gerak-motion/scripts/license.mjs';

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

function parseCliArgs(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) flags[k] = true;
      else {
        flags[k] = next;
        i++;
      }
    } else if (a === '-y') {
      flags.y = true;
    }
  }
  return flags;
}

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
  const flags = parseCliArgs(process.argv.slice(2));
  const nonInteractive = Boolean(flags.all || flags.y || !process.stdin.isTTY);

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║        Gerak Studio Motion — Universal Installer         ║');
  console.log('║   Studio Motion Videos + Free Neural TTS for AI Agents   ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  const hasFfmpeg = hasCommand('ffmpeg');
  const hasBrowser = findChrome();
  const existingLicense = await getLicenseStatus();

  console.log(`  Node.js : ✓ ${process.version}`);
  console.log(`  FFmpeg  : ${hasFfmpeg ? '✓ terdeteksi' : '⚠ belum terpasang (Mac: brew install ffmpeg | Win: winget install Gyan.FFmpeg)'}`);
  console.log(`  Browser : ${hasBrowser ? '✓ Chrome / Edge terdeteksi' : '⚠ Chrome/Edge tidak ditemukan (akan butuh Chromium)'}`);
  console.log(`  Lisensi : ${existingLicense.active ? `✓ Aktif (${existingLicense.customer} · ${existingLicense.plan})` : '○ Belum diaktifkan'}\n`);

  let selected = AGENTS.slice(0, 3);
  let rl = null;
  if (!nonInteractive) {
    rl = createInterface({ input: process.stdin, output: process.stdout });
    console.log('Pilih AI agent tempat memasang skill `gerak-motion`:');
    for (const a of AGENTS) {
      console.log(`  ${a.key}. ${a.name.padEnd(13)} → ${a.dir}`);
    }
    console.log('  a. Semua agent di atas (1–5)\n');

    const answer = (await rl.question('Masukkan nomor (pisah koma, contoh "1,2" atau Enter untuk semua): ')).trim().toLowerCase();
    if (!answer || answer === 'a' || answer === 'all') {
      selected = AGENTS;
    } else {
      const picks = new Set(answer.split(/[,\s]+/).filter(Boolean));
      const matched = AGENTS.filter((a) => picks.has(a.key) || picks.has(a.id));
      selected = matched.length ? matched : AGENTS;
    }
  } else if (flags.all) {
    selected = AGENTS;
  }

  // Step 2: License / API Key activation (during install via --key or interactive prompt)
  let rawKey = String(flags.key || flags.license || '').trim();
  if (!rawKey && rl && !existingLicense.active) {
    console.log('\nAktivasi Lisensi / API Key Gerak Studio Motion:');
    rawKey = (await rl.question('Masukkan License / API Key kamu (atau tekan Enter untuk aktivasi nanti): ')).trim();
  }
  if (rl) rl.close();

  if (rawKey) {
    const act = await activateKey(rawKey);
    if (act.ok) {
      console.log(`\n  ✓ Lisensi aktif untuk: ${act.customer} (paket: ${act.plan}, berlaku: ${act.expiresAt})`);
    } else {
      console.error(`\n  ✗ Aktivasi gagal: ${act.message}`);
      console.error('    Skill tetap dipasang — kamu bisa aktivasi ulang kapan saja lewat activate.mjs atau langsung di chat.');
    }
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

  const finalLicense = await getLicenseStatus();
  console.log('\nSelesai! Sekarang buka Claude Code / Antigravity / Gemini CLI lalu ketik:');
  console.log('  /gerak-motion bikinin video tentang kenapa langit berwarna biru\n');

  if (!finalLicense.active) {
    console.log('Belum memasukkan License / API Key? Aktifkan kapan saja dengan:');
    console.log(`  node "${join(selected[0].dir, 'scripts', 'activate.mjs')}" --key "LICENSE_KEY_KAMU"`);
    console.log('  (atau cukup tempel License Key kamu langsung di dalam chat!)\n');
  }
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exit(1);
});
