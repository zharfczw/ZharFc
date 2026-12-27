export type AdminAuthSource = 'local' | 'none';

export interface AdminAuthStatus {
  configured: boolean;
  source: AdminAuthSource;
  username: string | null;
}

export interface AdminSessionResult {
  username: string;
  source: 'local';
}

interface StoredAdminCredential {
  username: string;
  salt: string;
  hash: string;
  algo: 'pbkdf2-sha256' | 'iter-sha256';
  iterations: number;
  createdAt: string;
}

const ADMIN_CREDENTIAL_KEY = 'zhar_fc_admin_auth_v1';
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,40}$/;
const PBKDF2_ITERATIONS = 100000;
const FALLBACK_ITERATIONS = 2000;

// Active sign-in lives strictly in memory (cleared on refresh or Sign Out).
let activeSessionUsername: string | null = null;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// Compact pure-JS SHA-256 fallback for plain HTTP contexts where crypto.subtle is unavailable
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

function sha256Bytes(message: Uint8Array): Uint8Array {
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const msgLen = message.length;
  const bitLen = msgLen * 8;
  const paddedLen = Math.ceil((msgLen + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(message);
  padded[msgLen] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let i = 0; i < paddedLen; i += 64) {
    for (let t = 0; t < 16; t += 1) {
      w[t] = view.getUint32(i + t * 4, false);
    }
    for (let t = 16; t < 64; t += 1) {
      const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
      const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let t = 0; t < 64; t += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[t] + w[t]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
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

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

function iteratedSha256Hex(password: string, saltHex: string, iterations: number): string {
  const encoder = new TextEncoder();
  const saltBytes = hexToBytes(saltHex);
  const passBytes = encoder.encode(password);
  let state = new Uint8Array(saltBytes.length + passBytes.length);
  state.set(saltBytes);
  state.set(passBytes, saltBytes.length);
  let digest = sha256Bytes(state);
  for (let i = 1; i < iterations; i += 1) {
    const next = new Uint8Array(digest.length + saltBytes.length);
    next.set(digest);
    next.set(saltBytes, digest.length);
    digest = sha256Bytes(next);
  }
  return bytesToHex(digest);
}

async function hashPassword(
  password: string,
  saltHex: string,
  algo?: StoredAdminCredential['algo'],
  iterations?: number,
): Promise<{ hash: string; algo: StoredAdminCredential['algo']; iterations: number }> {
  const canUseSubtle = typeof globalThis.crypto?.subtle?.importKey === 'function';
  const targetAlgo: StoredAdminCredential['algo'] = algo ?? (canUseSubtle ? 'pbkdf2-sha256' : 'iter-sha256');
  const targetIterations =
    iterations ?? (targetAlgo === 'pbkdf2-sha256' ? PBKDF2_ITERATIONS : FALLBACK_ITERATIONS);

  if (targetAlgo === 'pbkdf2-sha256' && canUseSubtle) {
    const encoder = new TextEncoder();
    const keyMaterial = await globalThis.crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const derived = await globalThis.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: hexToBytes(saltHex) as BufferSource,
        iterations: targetIterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return {
      hash: bytesToHex(new Uint8Array(derived)),
      algo: 'pbkdf2-sha256',
      iterations: targetIterations,
    };
  }

  return {
    hash: iteratedSha256Hex(password, saltHex, targetIterations),
    algo: 'iter-sha256',
    iterations: targetIterations,
  };
}

function readStoredCredential(): StoredAdminCredential | null {
  try {
    const raw = window.localStorage.getItem(ADMIN_CREDENTIAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (
      typeof parsed.username === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      (parsed.algo === 'pbkdf2-sha256' || parsed.algo === 'iter-sha256') &&
      typeof parsed.iterations === 'number' &&
      parsed.iterations > 0
    ) {
      return {
        username: parsed.username,
        salt: parsed.salt,
        hash: parsed.hash,
        algo: parsed.algo,
        iterations: parsed.iterations,
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredCredential(cred: StoredAdminCredential): void {
  try {
    window.localStorage.setItem(ADMIN_CREDENTIAL_KEY, JSON.stringify(cred));
  } catch {
    throw new Error('Could not save admin login in this browser. Check storage settings.');
  }
}

export function getAdminAuthStatus(): AdminAuthStatus {
  const cred = readStoredCredential();
  if (!cred) {
    return { configured: false, source: 'none', username: null };
  }
  return { configured: true, source: 'local', username: cred.username };
}

export function getActiveAdminUsername(): string | null {
  return activeSessionUsername;
}

export async function setupAdminAccount(
  username: string,
  password: string,
): Promise<AdminSessionResult> {
  const cleanUser = username.trim();
  if (!USERNAME_REGEX.test(cleanUser)) {
    throw new Error('Username must be 3–40 characters (letters, numbers, dots, underscores, or hyphens).');
  }
  if (password.length < 8 || password.length > 128) {
    throw new Error('Password must be between 8 and 128 characters.');
  }

  const salt = generateSaltHex();
  const { hash, algo, iterations } = await hashPassword(password, salt);

  writeStoredCredential({
    username: cleanUser,
    salt,
    hash,
    algo,
    iterations,
    createdAt: new Date().toISOString(),
  });

  activeSessionUsername = cleanUser;
  return { username: cleanUser, source: 'local' };
}

export async function loginAdmin(username: string, password: string): Promise<AdminSessionResult> {
  const cred = readStoredCredential();
  if (!cred) {
    throw new Error('No admin login exists yet. Please create one first.');
  }

  const cleanUser = username.trim();
  if (!cleanUser || !password) {
    throw new Error('Please enter both username and password.');
  }

  const { hash } = await hashPassword(password, cred.salt, cred.algo, cred.iterations);
  const userMatches = safeEqualHex(cleanUser.toLowerCase(), cred.username.toLowerCase());
  const passMatches = safeEqualHex(hash, cred.hash);

  if (!userMatches || !passMatches) {
    throw new Error('Incorrect username or password.');
  }

  activeSessionUsername = cred.username;
  return { username: cred.username, source: 'local' };
}

export async function logoutAdmin(): Promise<void> {
  activeSessionUsername = null;
}

export async function changeAdminPassword(input: {
  currentPassword: string;
  newUsername: string;
  newPassword: string;
}): Promise<AdminSessionResult> {
  const cred = readStoredCredential();
  if (!cred) {
    throw new Error('No admin login is saved in this browser.');
  }

  const cleanUser = input.newUsername.trim();
  if (!USERNAME_REGEX.test(cleanUser)) {
    throw new Error('Username must be 3–40 characters (letters, numbers, dots, underscores, or hyphens).');
  }
  if (input.newPassword.length < 8 || input.newPassword.length > 128) {
    throw new Error('New password must be between 8 and 128 characters.');
  }

  const check = await hashPassword(input.currentPassword, cred.salt, cred.algo, cred.iterations);
  if (!safeEqualHex(check.hash, cred.hash)) {
    throw new Error('Current password is incorrect.');
  }

  const nextSalt = generateSaltHex();
  const next = await hashPassword(input.newPassword, nextSalt);
  writeStoredCredential({
    username: cleanUser,
    salt: nextSalt,
    hash: next.hash,
    algo: next.algo,
    iterations: next.iterations,
    createdAt: new Date().toISOString(),
  });

  activeSessionUsername = cleanUser;
  return { username: cleanUser, source: 'local' };
}
