// Run with: npm test   (node --test tests/)
// Uses a throw-away HOME, a mock license server on 127.0.0.1 and a test-only Ed25519 key pair.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';

const HOME = mkdtempSync(join(tmpdir(), 'gerak-license-test-'));
process.env.HOME = HOME; // os.homedir() reads this on macOS/Linux
process.env.USERPROFILE = HOME; // …and this on Windows
delete process.env.GERAK_LICENSE_KEY;
delete process.env.GERAK_API_KEY;

const lic = await import('../skills/gerak-motion/scripts/license.mjs');

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const PUBLIC_PEM = publicKey.export({ type: 'spki', format: 'pem' });

function mintKey(payload = {}) {
  const body = Buffer.from(JSON.stringify({ id: 'k1', c: 'Test Buyer', p: 'pro', ...payload })).toString('base64url');
  const sig = crypto.sign(null, Buffer.from(body, 'utf8'), privateKey).toString('base64url');
  return `GM1.${body}.${sig}`;
}

// Mock license server: behaviour is switched per test through `server.mode`.
const server = { mode: 'valid', hits: 0, http: null, url: '' };
before(async () => {
  server.http = http.createServer((req, res) => {
    server.hits += 1;
    req.resume();
    if (server.mode === 'valid') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ valid: true, customer: 'Test Buyer', plan: 'pro' }));
    } else if (server.mode === 'revoked') {
      res.writeHead(403, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ valid: false, reason: 'REVOKED', message: 'Key dicabut.' }));
    } else if (server.mode === 'error') {
      res.writeHead(500);
      res.end('boom');
    } else {
      req.socket.destroy(); // simulate a dropped connection
    }
  });
  await new Promise((r) => server.http.listen(0, '127.0.0.1', r));
  server.url = `http://127.0.0.1:${server.http.address().port}/verify`;
});
after(() => {
  server.http.close();
  rmSync(HOME, { recursive: true, force: true });
});
beforeEach(() => {
  lic._testing.setApiUrl(server.url);
  lic._testing.setPublicKey(PUBLIC_PEM);
  lic.deactivateKey();
  delete process.env.GERAK_LICENSE_KEY;
  server.mode = 'valid';
  server.hits = 0;
});

const ageLease = (ms) => {
  const saved = lic.loadSavedLicense();
  saved.verifiedAt = Date.now() - ms;
  writeFileSync(lic.LICENSE_FILE, JSON.stringify(saved));
};
const DAY = 24 * 60 * 60 * 1000;

describe('signed (GM1) keys', () => {
  it('activates with a valid signature and a valid server answer', async () => {
    const res = await lic.activateKey(mintKey());
    assert.equal(res.ok, true);
    assert.equal(res.customer, 'Test Buyer');
    assert.equal((await lic.getLicenseStatus()).active, true);
  });

  it('rejects a forged signature without contacting the server', async () => {
    const forged = mintKey().replace(/\.[^.]+$/, `.${Buffer.alloc(64, 1).toString('base64url')}`);
    const res = await lic.activateKey(forged);
    assert.equal(res.ok, false);
    assert.equal(server.hits, 0);
  });

  it('rejects a key signed by a different private key', async () => {
    const other = crypto.generateKeyPairSync('ed25519');
    const body = Buffer.from(JSON.stringify({ id: 'x', c: 'Mallory' })).toString('base64url');
    const sig = crypto.sign(null, Buffer.from(body, 'utf8'), other.privateKey).toString('base64url');
    const res = await lic.activateKey(`GM1.${body}.${sig}`);
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'SIGNATURE_INVALID');
  });

  it('rejects an expired key', async () => {
    const res = await lic.activateKey(mintKey({ exp: Math.floor(Date.now() / 1000) - 60 }));
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'EXPIRED');
  });

  it('does not ask the server again while the 7-day lease is fresh', async () => {
    await lic.activateKey(mintKey());
    server.hits = 0;
    const status = await lic.getLicenseStatus();
    assert.equal(status.active, true);
    assert.equal(server.hits, 0);
  });

  it('stops working after the lease expires if the server says the key is revoked', async () => {
    await lic.activateKey(mintKey());
    ageLease(8 * DAY);
    server.mode = 'revoked';
    const status = await lic.getLicenseStatus();
    assert.equal(status.active, false);
    assert.equal(status.reason, 'REVOKED');
  });

  it('keeps working when the server is unreachable (fail-open)', async () => {
    await lic.activateKey(mintKey());
    ageLease(8 * DAY);
    server.mode = 'drop';
    const status = await lic.getLicenseStatus();
    assert.equal(status.active, true);
    assert.equal(status.mode, 'signed-offline-grace');
  });

  it('keeps working when the server answers with a 5xx (fail-open)', async () => {
    await lic.activateKey(mintKey());
    ageLease(8 * DAY);
    server.mode = 'error';
    assert.equal((await lic.getLicenseStatus()).active, true);
  });

  it('renews the lease after a successful re-check', async () => {
    await lic.activateKey(mintKey());
    ageLease(8 * DAY);
    const status = await lic.getLicenseStatus();
    assert.equal(status.mode, 'signed-online');
    assert.ok(Date.now() - lic.loadSavedLicense().verifiedAt < 60_000);
  });

  it('a key from GERAK_LICENSE_KEY is also re-checked, so revocation applies', async () => {
    process.env.GERAK_LICENSE_KEY = mintKey();
    server.mode = 'revoked';
    assert.equal((await lic.getLicenseStatus()).active, false);
  });

  it('refuses to activate when the server is unreachable', async () => {
    server.mode = 'drop';
    const res = await lic.activateKey(mintKey());
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'LICENSE_SERVER_UNREACHABLE');
  });
});

describe('server-verified keys', () => {
  it('activates through the server and is accepted from the lease afterwards', async () => {
    assert.equal((await lic.activateKey('gm_live_abc123def456')).ok, true);
    server.hits = 0;
    assert.equal((await lic.getLicenseStatus()).active, true);
    assert.equal(server.hits, 0);
  });

  it('is rejected when the server rejects it', async () => {
    server.mode = 'revoked';
    assert.equal((await lic.activateKey('gm_live_abc123def456')).ok, false);
  });

  it('works offline for up to 30 days after the last successful check', async () => {
    await lic.activateKey('gm_live_abc123def456');
    ageLease(10 * DAY);
    server.mode = 'drop';
    assert.equal((await lic.getLicenseStatus()).active, true);
  });

  it('stops working offline after more than 30 days', async () => {
    await lic.activateKey('gm_live_abc123def456');
    ageLease(31 * DAY);
    server.mode = 'drop';
    assert.equal((await lic.getLicenseStatus()).active, false);
  });

  it('a hand-written license.json for another machine is not trusted', async () => {
    mkdirSync(join(HOME, '.gerak-motion'), { recursive: true });
    writeFileSync(
      lic.LICENSE_FILE,
      JSON.stringify({ licenseKey: 'gm_live_fake', machineId: 'someone-elses-machine', verifiedAt: Date.now(), customer: 'x', plan: 'pro' }),
    );
    server.mode = 'revoked';
    assert.equal((await lic.getLicenseStatus()).active, false);
  });
});

describe('license server address is locked', () => {
  it('ignores GERAK_LICENSE_API_URL and the apiUrl stored in license.json', async () => {
    const decoy = http.createServer((_req, res) => {
      decoyHits += 1;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ valid: true }));
    });
    let decoyHits = 0;
    await new Promise((r) => decoy.listen(0, '127.0.0.1', r));
    const decoyUrl = `http://127.0.0.1:${decoy.address().port}/verify`;
    process.env.GERAK_LICENSE_API_URL = decoyUrl;
    mkdirSync(join(HOME, '.gerak-motion'), { recursive: true });
    writeFileSync(lic.LICENSE_FILE, JSON.stringify({ apiUrl: decoyUrl }));

    server.mode = 'revoked'; // the real (mock) server rejects the key
    const res = await lic.activateKey('gm_live_abc123def456');
    decoy.close();
    delete process.env.GERAK_LICENSE_API_URL;

    assert.equal(res.ok, false);
    assert.equal(decoyHits, 0);
    assert.ok(server.hits > 0);
  });

  it('has no apiUrl option and the source has no env or flag override', () => {
    const src = readFileSync(new URL('../skills/gerak-motion/scripts/license.mjs', import.meta.url), 'utf8');
    assert.ok(!/process\.env\.GERAK_LICENSE_API_URL/.test(src));
    assert.equal(lic.activateKey.length, 1);
  });
});
