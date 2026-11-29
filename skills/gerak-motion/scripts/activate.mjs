#!/usr/bin/env node
/**
 * Gerak Studio Motion — License / API Key Activation CLI (activate.mjs)
 *
 * Usage:
 *   node activate.mjs --key "GM1...."
 *   node activate.mjs --key "gm_live_..." --api "https://api.domainkamu.com/v1/license/verify"
 *   node activate.mjs --status
 *   node activate.mjs --deactivate
 */
import { activateKey, deactivateKey, getLicenseStatus } from './license.mjs';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) args[k] = true;
      else {
        args[k] = next;
        i++;
      }
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.deactivate || args.clear) {
    console.log(JSON.stringify(deactivateKey(), null, 2));
    return;
  }

  if (args.key) {
    const res = await activateKey(args.key, { apiUrl: args.api });
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  const status = await getLicenseStatus();
  console.log(JSON.stringify(status, null, 2));
  if (!status.active) process.exit(1);
}

main().catch((err) => {
  console.error(err?.message || String(err));
  process.exit(1);
});
