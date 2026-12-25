import type { AppState, MobileTrackerSnapshot } from '../types/models';
import {
  DEFAULT_LAN_SYNC_PORT,
  LAN_SYNC_PROTOCOL_VERSION,
  type LanPairingPayload,
  type LanSyncConfig,
  type LanSyncInfo,
  type LanSyncRemoteBundle,
  type LanWorkspaceSummary,
} from '../types/sync';

const DEFAULT_TIMEOUT_MS = 6500;
const MOBILE_CLIENT_NAME = 'ZPro Mobile';

// ─── Pure-JS UTF-8 + SHA-256 (Zero native deps, identical to Node crypto.createHash('sha256')) ───

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function utf8ToBytes(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let cp = str.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        cp = ((cp - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i++;
      }
    }
    if (cp < 0x80) {
      bytes.push(cp);
    } else if (cp < 0x800) {
      bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }
  return new Uint8Array(bytes);
}

export function sha256Hex(input: string): string {
  const msg = utf8ToBytes(input);
  const bitLen = msg.length * 8;
  const paddedLen = Math.ceil((msg.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(msg);
  padded[msg.length] = 0x80;

  const view = new DataView(padded.buffer);
  const hiBits = Math.floor(bitLen / 0x100000000);
  const loBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hiBits, false);
  view.setUint32(paddedLen - 4, loBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3);
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

/**
 * Deterministic key-sorted JSON stringify matching electron/main.cjs canonicalStableStringify.
 */
export function canonicalStableStringify(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') {
    return typeof value === 'boolean' || Number.isFinite(value)
      ? JSON.stringify(value)
      : 'null';
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalStableStringify(item)).join(',') + ']';
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort();
    return (
      '{' +
      keys.map((k) => JSON.stringify(k) + ':' + canonicalStableStringify(obj[k])).join(',') +
      '}'
    );
  }
  return 'null';
}

/**
 * Computes canonical SHA-256 content hash matching Desktop's computeWorkspaceContentHash.
 */
export function computeWorkspaceContentHash(state: AppState): string {
  const canonicalPayload = {
    version: state.version ?? 3,
    theme: state.theme ?? 'dark',
    eventTagChoices: Array.isArray(state.eventTagChoices) ? state.eventTagChoices : [],
    tables: Array.isArray(state.tables) ? state.tables : [],
    habits: Array.isArray(state.habits) ? state.habits : [],
    nutrition: state.nutrition ?? null,
  };
  return sha256Hex(canonicalStableStringify(canonicalPayload));
}

export function summarizeLocalWorkspace(
  state: AppState,
  mobileTracker: MobileTrackerSnapshot
): LanWorkspaceSummary {
  return {
    tables: Array.isArray(state.tables) ? state.tables.length : 0,
    habits: Array.isArray(state.habits) ? state.habits.length : 0,
    nutritionDays: Array.isArray(state.nutrition?.days) ? state.nutrition.days.length : 0,
    foods: Array.isArray(mobileTracker.foods) ? mobileTracker.foods.length : 0,
    logs: Array.isArray(mobileTracker.logEntries) ? mobileTracker.logEntries.length : 0,
  };
}

// ─── Pairing QR Payload Parser ───────────────────────────────────────────────

export function sanitizeHostInput(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .trim();
}

export function parsePairingQrPayload(rawText: string): LanPairingPayload | null {
  try {
    const trimmed = rawText.trim();
    if (!trimmed) return null;
    const obj = JSON.parse(trimmed) as Record<string, unknown>;
    if (!obj || typeof obj !== 'object') return null;

    // Support compact keys (p, h, o, t, n, i) and verbose keys
    const protocolVersion = Number(obj.p ?? obj.protocolVersion ?? LAN_SYNC_PROTOCOL_VERSION);
    const rawHosts = obj.h ?? obj.hosts ?? (obj.host ? [obj.host] : []);
    const hosts = Array.isArray(rawHosts)
      ? rawHosts
          .map((item) => (typeof item === 'string' ? sanitizeHostInput(item) : ''))
          .filter(Boolean)
      : [];
    const port = Number(obj.o ?? obj.port ?? DEFAULT_LAN_SYNC_PORT);
    const token = String(obj.t ?? obj.token ?? '').trim();
    const deviceName = String(obj.n ?? obj.deviceName ?? 'ZPro Desktop').trim();
    const deviceId = String(obj.i ?? obj.deviceId ?? 'zpro-desktop').trim();

    if (hosts.length === 0 || !token || !Number.isInteger(port) || port < 1024 || port > 65535) {
      return null;
    }

    return {
      protocolVersion: Number.isFinite(protocolVersion)
        ? protocolVersion
        : LAN_SYNC_PROTOCOL_VERSION,
      hosts,
      port,
      token,
      deviceName: deviceName || 'ZPro Desktop',
      deviceId: deviceId || 'zpro-desktop',
    };
  } catch {
    return null;
  }
}

// ─── HTTP Helpers with Timeout & Host Fallback ───────────────────────────────

function buildBaseUrl(host: string, port: number): string {
  return `http://${sanitizeHostInput(host)}:${port}`;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function buildAuthHeaders(token: string, clientId: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'X-ZPro-Token': token,
    'X-ZPro-Client-Id': clientId,
    'X-ZPro-Client-Name': MOBILE_CLIENT_NAME,
    'Content-Type': 'application/json',
  };
}

export async function fetchDesktopInfo(
  host: string,
  port: number,
  token: string,
  clientId: string
): Promise<LanSyncInfo> {
  const url = `${buildBaseUrl(host, port)}/api/sync/info`;
  const res = await fetchWithTimeout(url, {
    method: 'GET',
    headers: buildAuthHeaders(token, clientId),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<LanSyncInfo> & { error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Desktop responded with HTTP ${res.status}`);
  }
  return data as LanSyncInfo;
}

/**
 * Tries primary host first, then fallback LAN IPs (e.g., if PC has Ethernet + Wi-Fi).
 * Returns the reachable host and Desktop info snapshot.
 */
export async function probeDesktopHosts(
  hosts: string[],
  port: number,
  token: string,
  clientId: string
): Promise<{ host: string; info: LanSyncInfo }> {
  const uniqueHosts = Array.from(new Set(hosts.map(sanitizeHostInput).filter(Boolean)));
  let lastErr: Error | null = null;
  for (const host of uniqueHosts) {
    try {
      const info = await fetchDesktopInfo(host, port, token, clientId);
      return { host, info };
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      // If token is explicitly rejected (401), do not keep trying other IPs
      if (lastErr.message.toLowerCase().includes('pairing code')) {
        throw lastErr;
      }
    }
  }
  throw lastErr ?? new Error('Could not reach ZPro Desktop on local Wi-Fi.');
}

export async function pullDesktopState(
  config: LanSyncConfig,
  clientId: string
): Promise<LanSyncRemoteBundle> {
  const url = `${buildBaseUrl(config.host, config.port)}/api/sync/state`;
  const res = await fetchWithTimeout(url, {
    method: 'GET',
    headers: buildAuthHeaders(config.token, clientId),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    state?: AppState | null;
    mobileTracker?: MobileTrackerSnapshot | null;
    meta?: LanSyncInfo;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.meta) {
    throw new Error(data.error || `Pull failed with HTTP ${res.status}`);
  }
  return {
    state: data.state ?? null,
    mobileTracker: data.mobileTracker ?? null,
    meta: data.meta,
  };
}

export interface PushDesktopResponse {
  ok: boolean;
  conflict?: boolean;
  meta?: LanSyncInfo;
  desktopState?: AppState;
  desktopMobileTracker?: MobileTrackerSnapshot | null;
  desktopMeta?: LanSyncInfo;
  error?: string;
}

export async function pushMobileState(params: {
  config: LanSyncConfig;
  clientId: string;
  state: AppState;
  mobileTracker: MobileTrackerSnapshot;
  baseHash: string | null;
  force?: boolean;
}): Promise<PushDesktopResponse> {
  const { config, clientId, state, mobileTracker, baseHash, force } = params;
  const url = `${buildBaseUrl(config.host, config.port)}/api/sync/push`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: buildAuthHeaders(config.token, clientId),
      body: JSON.stringify({
        state,
        mobileTracker,
        baseHash: baseHash ?? '',
        force: Boolean(force),
      }),
    },
    10000
  );

  const data = (await res.json().catch(() => ({}))) as PushDesktopResponse;
  if (res.status === 409 && data.conflict) {
    return data;
  }
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Push failed with HTTP ${res.status}`);
  }
  return data;
}
