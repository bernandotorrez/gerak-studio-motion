/**
 * Gerak Studio Motion — License & API Key Verification Module (license.mjs)
 *
 * Supports TWO production licensing modes seamlessly:
 *  1. Cryptographically Signed Offline Keys (`GM1.<payload>.<ed25519-sig>`):
 *     Each customer receives a unique signed key minted with the owner's private Ed25519 key.
 *     Verified locally with the embedded public key (zero server latency, unforgeable).
 *  2. Remote Verification Server (`DEFAULT_LICENSE_API_URL` or `GERAK_LICENSE_API_URL`):
 *     For online seat limits, subscription status, revocation, or Mayar/LemonSqueezy/Cloudflare Workers.
 *     Sends POST { licenseKey, machineId, app: "gerak-motion" } and caches a 7-day machine-bound lease.
 */
import crypto from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, hostname, platform, arch } from 'node:os';
import { dirname, join } from 'node:path';

export const LICENSE_FILE = join(homedir(), '.gerak-motion', 'license.json');
const LEASE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days offline grace for remote API keys

// Production Cloudflare Workers license verification endpoint (KV + seat limits + revocation)
export const DEFAULT_LICENSE_API_URL = 'https://gerak-license-api.mail-bernand.workers.dev/v1/license/verify';

// Ed25519 Public Key (safe to ship publicly — only the owner's private key can mint valid GM1 keys)
const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA3EJ90gFi7H2hPer6Dpw48snLUYRYIZz+k1vVGsjIcsE=
-----END PUBLIC KEY-----`;

export function getMachineId() {
  return crypto
    .createHash('sha256')
    .update(`${hostname()}|${platform()}|${arch()}|${homedir()}`)
    .digest('hex')
    .slice(0, 24);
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
    okSig = crypto.verify(null, Buffer.from(payloadB64, 'utf8'), PUBLIC_KEY_PEM, Buffer.from(sigB64, 'base64url'));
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

/** Verify a license/API key against a remote backend API (Cloudflare Worker / Mayar / LemonSqueezy). */
async function verifyRemoteKey(rawKey, apiUrl) {
  const key = String(rawKey || '').trim();
  const res = await fetch(apiUrl, {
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
  });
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

/** Activate and persist a customer's unique License / API Key. */
export async function activateKey(rawKey, options = {}) {
  const key = String(rawKey || '').trim();
  if (!key) {
    return { ok: false, reason: 'EMPTY_KEY', message: 'License / API key tidak boleh kosong.' };
  }

  const apiUrl = options.apiUrl || process.env.GERAK_LICENSE_API_URL || DEFAULT_LICENSE_API_URL;
  let result;

  if (key.startsWith('GM1.')) {
    result = verifySignedKey(key);
    // Optional: if a remote API URL is also configured, check revocation/seat limit online
    if (result.valid && apiUrl) {
      const remote = await verifyRemoteKey(key, apiUrl);
      if (!remote.valid) return { ok: false, ...remote };
    }
  } else if (apiUrl) {
    result = await verifyRemoteKey(key, apiUrl);
  } else {
    return {
      ok: false,
      reason: 'INVALID_KEY',
      message: 'Format License Key tidak valid. Pastikan kamu menyalin seluruh License Key (diawali GM1. atau API key resmi dari pembelian).',
    };
  }

  if (!result.valid) {
    const msg =
      result.reason === 'EXPIRED'
        ? `License Key sudah kedaluwarsa pada ${result.expiredAt}. Silakan perpanjang lisensi kamu.`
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
    apiUrl: apiUrl || undefined,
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
  const key = envKey || saved?.licenseKey || '';

  if (!key) {
    return {
      active: false,
      reason: 'MISSING_LICENSE',
      message:
        'License / API Key Gerak Studio Motion belum diaktifkan. Aktifkan dengan perintah:\n  node activate.mjs --key "LICENSE_KEY_KAMU"\nAtau tempel License Key kamu langsung di chat!',
    };
  }

  // Signed offline key: always re-verify signature & expiry locally (instant, zero network!)
  if (key.startsWith('GM1.')) {
    const v = verifySignedKey(key);
    if (!v.valid) {
      return {
        active: false,
        reason: v.reason,
        message: v.reason === 'EXPIRED' ? `License Key sudah kedaluwarsa (${v.expiredAt}).` : 'License Key tersimpan tidak valid.',
      };
    }
    return {
      active: true,
      mode: v.mode,
      customer: v.customer,
      plan: v.plan,
      expiresAt: v.expiresAt,
      keyMasked: maskKey(key),
    };
  }

  // Remote API key: honor 7-day machine-bound lease, then refresh online
  const apiUrl = process.env.GERAK_LICENSE_API_URL || saved?.apiUrl || DEFAULT_LICENSE_API_URL;
  const sameMachine = saved?.machineId === getMachineId();
  const leaseFresh = saved?.verifiedAt && Date.now() - saved.verifiedAt < LEASE_TTL_MS;
  if (!envKey && sameMachine && leaseFresh) {
    return {
      active: true,
      mode: 'remote-api-cached',
      customer: saved.customer,
      plan: saved.plan,
      expiresAt: saved.expiresAt,
      keyMasked: maskKey(key),
    };
  }
  if (apiUrl) {
    const remote = await verifyRemoteKey(key, apiUrl);
    if (remote.valid) {
      saveLicense({
        licenseKey: key,
        machineId: getMachineId(),
        mode: 'remote-api',
        keyId: remote.keyId,
        customer: remote.customer,
        plan: remote.plan,
        expiresAt: remote.expiresAt,
        apiUrl,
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
    return { active: false, reason: remote.reason, message: remote.message };
  }

  return {
    active: false,
    reason: 'UNVERIFIED_KEY',
    message: 'License Key tidak dapat diverifikasi. Aktifkan ulang dengan License Key resmi kamu.',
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
