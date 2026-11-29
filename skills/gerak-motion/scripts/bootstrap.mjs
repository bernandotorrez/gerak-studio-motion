/**
 * Auto-bootstrapper for gerak-motion runtime dependencies (msedge-tts + playwright-core).
 * Makes `npx skills add`, Claude `/plugin install`, and Antigravity `agy plugin install`
 * work automatically on first run even when the installer only copied files without running npm install.
 */
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

export function ensureRuntimeDeps() {
  const hasEdge = existsSync(join(SKILL_ROOT, 'node_modules', 'msedge-tts'));
  const hasPw = existsSync(join(SKILL_ROOT, 'node_modules', 'playwright-core'));
  if (hasEdge && hasPw) return SKILL_ROOT;

  process.stderr.write('[gerak-motion] First-run setup: installing lightweight runtime dependencies (msedge-tts, playwright-core)...\n');
  execSync('npm install --omit=dev --no-audit --no-fund', {
    cwd: SKILL_ROOT,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  return SKILL_ROOT;
}
