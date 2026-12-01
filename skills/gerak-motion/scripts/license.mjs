/**
 * Gerak Studio Motion — License & API Key Verification Module (license.mjs)
 *
 * Supports TWO licensing modes:
 *  1. Cryptographically Signed Keys (`GM1.<payload>.<ed25519-sig>`):
 *     Each customer receives a unique signed key minted with the owner's private Ed25519 key.
 *     The signature is always verified locally with the embedded public key (unforgeable).
 *     The license server is asked at activation and then again every 7 days (a "lease"), so a
 *     revoked key stops working. If the server cannot be reached, a signed key keeps working
 *     (fail-open), so offline or travelling customers are never locked out.
 *  2. Server-verified keys (`gm_live_…`): verified by the license server (seat limits,
 *     revocation). A 7-day machine-bound lease allows offline use; a key that cannot be
 *     verified at all is rejected.
 *
 * The license server address is fixed in this file. It cannot be changed through environment
 * variables, command-line flags or the saved license file.
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, hostname, platform, arch } from 'node:os';
import { dirname, join } from 'node:path';

export const LICENSE_FILE = join(homedir(), '.gerak-motion', 'license.json');
const LEASE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // how long a successful server check stays valid
const OFFLINE_GRACE_MS = 30 * 24 * 60 * 60 * 1000; // server-verified keys: max offline use since last check
const REQUEST_TIMEOUT_MS = 8000;

// Production Cloudflare Workers license verification endpoint (seat limits + revocation)
export const DEFAULT_LICENSE_API_URL = 'https://gerak-license-api.mail-bernand.workers.dev/v1/license/verify';

// Ed25519 Public Key (safe to ship publicly — only the owner's private key can mint valid GM1 keys)
const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA3EJ90gFi7H2hPer6Dpw48snLUYRYIZz+k1vVGsjIcsE=
-----END PUBLIC KEY-----`;

let apiUrl = DEFAULT_LICENSE_API_URL;
let publicKeyPem = PUBLIC_KEY_PEM;

/**
 * Test seam for tests/license.test.mjs only. Nothing in the CLI, the environment or the saved
 * license file reaches these setters.
 */
export const _testing = {
  setApiUrl(url) {
    apiUrl = url;
  },
  setPublicKey(pem) {
    publicKeyPem = pem;
  },
  reset() {
    apiUrl = DEFAULT_LICENSE_API_URL;
    publicKeyPem = PUBLIC_KEY_PEM;
  },
};

/**
 * The OS install ID. The hostname is not used when this is available: macOS renames the host
 * per network, and each new name would use up one of the buyer's device seats.
 */
function readOsMachineId() {
  try {
    if (platform() === 'darwin') {
      const out = execFileSync('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], { encoding: 'utf8', timeout: 3000 });
      return /"IOPlatformUUID"\s*=\s*"([^"]+)"/.exec(out)?.[1] || '';
    }
    if (platform() === 'win32') {
      const out = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'], { encoding: 'utf8', timeout: 3000 });
      return /MachineGuid\s+REG_SZ\s+(\S+)/.exec(out)?.[1] || '';
    }
    for (const p of ['/etc/machine-id', '/var/lib/dbus/machine-id']) {
      if (existsSync(p)) return readFileSync(p, 'utf8').trim();
    }
  } catch {
    // fall back to the hostname below
  }
  return '';
}

let machineIdCache;
export function getMachineId() {
  machineIdCache ??= crypto
    .createHash('sha256')
    .update(`${readOsMachineId() || hostname()}|${platform()}|${arch()}|${homedir()}`)
    .digest('hex')
    .slice(0, 24);
  return machineIdCache;
}

export function maskKey(key) {
  if (!key || key.length < 12) return '***';
  return `${key.slice(0, 8)}...${key.slice(-6)}`;
}

export function loadSavedLicense() {
  try {
    if (existsSync(LICENSE_FILE)) {
      return JSON.parse(readFileSync(LICENSE_FILE, 'utf8'));
    }
  } catch {
    // ignore corrupt file
  }
  return null;
}

function saveLicense(record) {
  mkdirSync(dirname(LICENSE_FILE), { recursive: true });
  writeFileSync(LICENSE_FILE, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
}

export function deactivateKey() {
  rmSync(LICENSE_FILE, { force: true });
  return { ok: true, status: 'deactivated' };
}

/** Verify an offline Ed25519-signed key (`GM1.<payloadB64Url>.<sigB64Url>`). */
export function verifySignedKey(rawKey) {
  const key = String(rawKey || '').trim();
  const parts = key.split('.');
  if (parts.length !== 3 || parts[0] !== 'GM1') {
    return { valid: false, reason: 'FORMAT_INVALID' };
  }
  const [, payloadB64, sigB64] = parts;
  let okSig = false;
  try {
    okSig = crypto.verify(null, Buffer.from(payloadB64, 'utf8'), publicKeyPem, Buffer.from(sigB64, 'base64url'));
  } catch {
    okSig = false;
  }
  if (!okSig) {
    return { valid: false, reason: 'SIGNATURE_INVALID' };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return { valid: false, reason: 'PAYLOAD_INVALID' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.exp && Number(payload.exp) < nowSec) {
    return {
      valid: false,
      reason: 'EXPIRED',
      expiredAt: new Date(Number(payload.exp) * 1000).toISOString().slice(0, 10),
    };
  }

  return {
    valid: true,
    mode: 'signed-offline',
    keyId: payload.id || 'unknown',
    customer: payload.c || 'Customer',
    plan: payload.p || 'pro',
    seats: payload.s || 1,
    expiresAt: payload.exp ? new Date(Number(payload.exp) * 1000).toISOString().slice(0, 10) : 'lifetime',
  };
}

/**
 * Ask the license server about a key. `unreachable: true` means "no usable answer" (network
 * error, timeout or a 5xx), as opposed to the server explicitly rejecting the key.
 */
async function verifyRemoteKey(rawKey) {
  const key = String(rawKey || '').trim();
  let res;
  try {
    res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        licenseKey: key,
        machineId: getMachineId(),
        app: 'gerak-motion',
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return {
      valid: false,
      unreachable: true,
      reason: 'LICENSE_SERVER_UNREACHABLE',
      message: 'Tidak dapat menghubungi server lisensi. Periksa koneksi internetmu lalu coba lagi.',
    };
  }
  if (res.status >= 500) {
    return {
      valid: false,
      unreachable: true,
      reason: 'LICENSE_SERVER_UNAVAILABLE',
      message: 'Server lisensi sedang tidak tersedia. Coba lagi beberapa saat lagi.',
    };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.valid !== true) {
    return {
      valid: false,
      reason: data.reason || `REMOTE_REJECTED_${res.status}`,
      message: data.message || `Server lisensi menolak key ini (HTTP ${res.status}).`,
    };
  }
  return {
    valid: true,
    mode: 'remote-api',
    keyId: data.keyId || maskKey(key),
    customer: data.customer || data.email || 'Licensed User',
    plan: data.plan || 'pro',
    expiresAt: data.expiresAt || 'active',
  };
}

/** A saved server check for this exact key on this exact machine. */
function savedCheckFor(saved, key) {
  if (!saved || saved.licenseKey !== key || saved.machineId !== getMachineId()) return null;
  return typeof saved.verifiedAt === 'number' ? saved : null;
}

/** Activate and persist a customer's unique License / API Key. */
export async function activateKey(rawKey) {
  const key = String(rawKey || '').trim();
  if (!key) {
    return { ok: false, reason: 'EMPTY_KEY', message: 'License / API key tidak boleh kosong.' };
  }

  let result;
  if (key.startsWith('GM1.')) {
    result = verifySignedKey(key);
    if (result.valid) {
      const remote = await verifyRemoteKey(key);
      if (!remote.valid) return { ok: false, ...remote };
    }
  } else {
    // Any non-GM1 key (for example gm_live_…) can only be vouched for by the server.
    result = await verifyRemoteKey(key);
    if (!result.valid && result.unreachable) return { ok: false, ...result };
  }

  if (!result.valid) {
    const msg =
      result.reason === 'EXPIRED'
        ? `License Key sudah kedaluwarsa pada ${result.expiredAt}. Silakan perpanjang lisensi kamu.`
        : result.reason === 'FORMAT_INVALID' || result.reason === 'SIGNATURE_INVALID' || result.reason === 'PAYLOAD_INVALID'
          ? 'Format License Key tidak valid. Pastikan kamu menyalin seluruh License Key (diawali GM1. atau API key resmi dari pembelian).'
          : result.message || 'License Key tidak valid atau rusak. Periksa kembali key yang kamu salin.';
    return { ok: false, reason: result.reason, message: msg };
  }

  const record = {
    licenseKey: key,
    machineId: getMachineId(),
    mode: result.mode,
    keyId: result.keyId,
    customer: result.customer,
    plan: result.plan,
    expiresAt: result.expiresAt,
    verifiedAt: Date.now(),
  };
  saveLicense(record);

  return {
    ok: true,
    activated: true,
    customer: record.customer,
    plan: record.plan,
    expiresAt: record.expiresAt,
    keyMasked: maskKey(key),
    licenseFile: LICENSE_FILE,
  };
}

/** Check current license state (supports env var GERAK_LICENSE_KEY / GERAK_API_KEY or saved license.json). */
export async function getLicenseStatus() {
  const envKey = process.env.GERAK_LICENSE_KEY || process.env.GERAK_API_KEY || '';
  const saved = loadSavedLicense();
  const key = String(envKey || saved?.licenseKey || '').trim();

  if (!key) {
    return {
      active: false,
      reason: 'MISSING_LICENSE',
      message:
        'License / API Key Gerak Studio Motion belum diaktifkan. Aktifkan dengan perintah:\n  node activate.mjs --key "LICENSE_KEY_KAMU"\nAtau tempel License Key kamu langsung di chat!',
    };
  }

  const check = savedCheckFor(saved, key);
  const leaseFresh = Boolean(check && Date.now() - check.verifiedAt < LEASE_TTL_MS);

  // Signed key: signature and expiry are always checked locally; the server adds revocation.
  if (key.startsWith('GM1.')) {
    const v = verifySignedKey(key);
    if (!v.valid) {
      return {
        active: false,
        reason: v.reason,
        message: v.reason === 'EXPIRED' ? `License Key sudah kedaluwarsa (${v.expiredAt}).` : 'License Key tersimpan tidak valid.',
      };
    }
    const base = { active: true, customer: v.customer, plan: v.plan, expiresAt: v.expiresAt, keyMasked: maskKey(key) };
    if (leaseFresh) return { ...base, mode: 'signed-offline' };

    const remote = await verifyRemoteKey(key);
    if (remote.valid) {
      saveLicense({
        licenseKey: key,
        machineId: getMachineId(),
        mode: 'signed-online',
        keyId: v.keyId,
        customer: v.customer,
        plan: v.plan,
        expiresAt: v.expiresAt,
        verifiedAt: Date.now(),
      });
      return { ...base, mode: 'signed-online' };
    }
    if (remote.unreachable) return { ...base, mode: 'signed-offline-grace' };
    return { active: false, reason: remote.reason, message: remote.message };
  }

  // Server-verified key: only the server can vouch for it.
  if (leaseFresh) {
    return {
      active: true,
      mode: 'remote-api-cached',
      customer: check.customer,
      plan: check.plan,
      expiresAt: check.expiresAt,
      keyMasked: maskKey(key),
    };
  }
  const remote = await verifyRemoteKey(key);
  if (remote.valid) {
    saveLicense({
      licenseKey: key,
      machineId: getMachineId(),
      mode: 'remote-api',
      keyId: remote.keyId,
      customer: remote.customer,
      plan: remote.plan,
      expiresAt: remote.expiresAt,
      verifiedAt: Date.now(),
    });
    return {
      active: true,
      mode: 'remote-api',
      customer: remote.customer,
      plan: remote.plan,
      expiresAt: remote.expiresAt,
      keyMasked: maskKey(key),
    };
  }
  if (remote.unreachable && check && Date.now() - check.verifiedAt < OFFLINE_GRACE_MS) {
    return {
      active: true,
      mode: 'remote-api-offline-grace',
      customer: check.customer,
      plan: check.plan,
      expiresAt: check.expiresAt,
      keyMasked: maskKey(key),
    };
  }
  return {
    active: false,
    reason: remote.reason || 'UNVERIFIED_KEY',
    message: remote.message || 'License Key tidak dapat diverifikasi. Aktifkan ulang dengan License Key resmi kamu.',
  };
}

/** Guard called at the start of voice.mjs and render.mjs. Exits with clear JSON error if unlicensed. */
export async function requireValidLicense() {
  const status = await getLicenseStatus();
  if (!status.active) {
    console.error(
      JSON.stringify(
        {
          ok: false,
          error: 'LICENSE_REQUIRED',
          reason: status.reason,
          message: status.message,
        },
        null,
        2,
      ),
    );
    process.exit(2);
  }
  return status;
}
