import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Strictly server-side storage directory (gitignored, never served over HTTP)
const DATA_DIR = path.resolve(__dirname, '.data');
const CREDENTIALS_FILE = path.join(DATA_DIR, 'admin-auth.json');
const CLUB_DATA_FILE = path.join(DATA_DIR, 'club-data.json');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,40}$/;

type AuthSource = 'env' | 'claimed' | 'none';

interface StoredCredentials {
  username: string;
  salt: string;
  hash: string;
  claimedAt: string;
}

interface SessionEntry {
  username: string;
  expiresAt: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const sessions = new Map<string, SessionEntry>();
const loginAttempts = new Map<string, RateLimitEntry>();

const DEFAULT_CLUB_PROFILE = {
  name: 'Zhar Football Club',
  shortName: 'Zhar FC',
  nickname: 'The Sapphire Pride',
  motto: 'Arte et Labore',
  foundedYear: 2026,
  city: 'Founding Season',
  homeGround: 'Home Pitch TBA',
  league: 'Regional Amateur League',
  tagline: 'Built with discipline, ambition, and community pride from our very first kickoff.',
  mission:
    'Zhar Football Club brings together committed players, dedicated coaches, and local supporters under one badge. Founded in 2026 on the principle of Arte et Labore — by skill and hard work — we are building a transparent, competitive, and welcoming club built to last.',
  trainingSchedule: 'Tue & Thu · 18:30 – 20:00',
  contactEmail: 'tanatswazhakata@gmail.com',
  contactPhone: '',
  whatsappNumber: '',
  groundAddress: '',
  officeHours: 'Mon – Fri · 09:00 – 18:00',
  crestUrl: '',
  trialsOpen: true,
  trialBannerText: 'Open trials for our founding 2026 squad are now accepting registrations across all positions.',
  instagramUrl: '',
  facebookUrl: '',
  xUrl: '',
  tiktokUrl: '',
};

interface ClubDataStore {
  profile: Record<string, unknown>;
  fixtures: Array<Record<string, unknown>>;
  sponsors: Array<Record<string, unknown>>;
  players: Array<Record<string, unknown>>;
  squadPublic: Array<Record<string, unknown>>;
  trialists: Array<Record<string, unknown>>;
  checklist: Array<Record<string, unknown>>;
  transactions: Array<Record<string, unknown>>;
  gallery: Array<Record<string, unknown>>;
  history: Array<Record<string, unknown>>;
  leadership: Array<Record<string, unknown>>;
}

function emptyClubData(): ClubDataStore {
  return {
    profile: { ...DEFAULT_CLUB_PROFILE },
    fixtures: [],
    sponsors: [],
    players: [],
    squadPublic: [],
    trialists: [],
    checklist: [],
    transactions: [],
    gallery: [],
    history: [],
    leadership: [],
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function writeJsonAtomic(filePath: string, payload: unknown): void {
  ensureDataDir();
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path.');
  }
  const tmpPath = `${resolved}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, resolved);
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return {
    salt: salt.toString('hex'),
    hash: derived.toString('hex'),
  };
}

function safeEqualText(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function verifyPasswordHash(password: string, saltHex: string, expectedHashHex: string): boolean {
  const { hash } = hashPassword(password, saltHex);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHashHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readStoredCredentials(): StoredCredentials | null {
  try {
    if (!fs.existsSync(CREDENTIALS_FILE)) return null;
    const raw = fs.readFileSync(CREDENTIALS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredCredentials>;
    if (
      typeof parsed.username === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string'
    ) {
      return {
        username: parsed.username,
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function getAuthState(): {
  source: AuthSource;
  username: string | null;
  envPassword: string | null;
  stored: StoredCredentials | null;
} {
  const envPassword = (process.env.ADMIN_PASSWORD || '').trim();
  if (envPassword.length > 0) {
    const envUsername = (process.env.ADMIN_USERNAME || '').trim() || 'admin';
    return { source: 'env', username: envUsername, envPassword, stored: null };
  }
  const stored = readStoredCredentials();
  if (stored) {
    return { source: 'claimed', username: stored.username, envPassword: null, stored };
  }
  return { source: 'none', username: null, envPassword: null, stored: null };
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [token, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) {
      sessions.delete(token);
    }
  }
}

function createSession(username: string): { token: string; expiresAt: number } {
  pruneExpiredSessions();
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  sessions.set(token, { username, expiresAt });
  return { token, expiresAt };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length >= 20 ? token : null;
}

function getAuthenticatedSession(req: Request): { token: string; session: SessionEntry } | null {
  pruneExpiredSessions();
  const token = extractBearerToken(req);
  if (!token) return null;
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (session) sessions.delete(token);
    return null;
  }
  return { token, session };
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const active = getAuthenticatedSession(req);
  if (!active) {
    res.status(401).json({ error: 'Please sign in to access Admin Hub.' });
    return;
  }
  next();
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

function safeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function safeUrl(val: unknown, maxLen = 300): string {
  const raw = safeStr(val, maxLen);
  if (!raw) return '';
  if (raw.startsWith('/src/assets/')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return raw;
    }
  } catch {
    return '';
  }
  return '';
}

function safeBool(val: unknown, fallback = false): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

function safeNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeArrayOfObjects(raw: unknown, maxItems = 500): Array<Record<string, unknown>> {
  if (!Array.isArray(raw)) return [];
  const result: Array<Record<string, unknown>> = [];
  for (const item of raw.slice(0, maxItems)) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      result.push(item as Record<string, unknown>);
    }
  }
  return result;
}

function sanitizeProfile(raw: unknown): Record<string, unknown> {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    name: safeStr(obj.name, 80) || DEFAULT_CLUB_PROFILE.name,
    shortName: safeStr(obj.shortName, 30) || DEFAULT_CLUB_PROFILE.shortName,
    nickname: safeStr(obj.nickname, 60),
    motto: safeStr(obj.motto, 80),
    foundedYear: Math.round(safeNum(obj.foundedYear, 1850, 2100, 2026)),
    city: safeStr(obj.city, 80),
    homeGround: safeStr(obj.homeGround, 120),
    league: safeStr(obj.league, 100),
    tagline: safeStr(obj.tagline, 200),
    mission: safeStr(obj.mission, 1000),
    trainingSchedule: safeStr(obj.trainingSchedule, 160),
    contactEmail: safeStr(obj.contactEmail, 120).toLowerCase() || DEFAULT_CLUB_PROFILE.contactEmail,
    contactPhone: safeStr(obj.contactPhone, 40),
    whatsappNumber: safeStr(obj.whatsappNumber, 40),
    groundAddress: safeStr(obj.groundAddress, 200),
    officeHours: safeStr(obj.officeHours, 160),
    crestUrl: safeUrl(obj.crestUrl, 300),
    trialsOpen: safeBool(obj.trialsOpen, true),
    trialBannerText: safeStr(obj.trialBannerText, 200),
    instagramUrl: safeUrl(obj.instagramUrl, 240),
    facebookUrl: safeUrl(obj.facebookUrl, 240),
    xUrl: safeUrl(obj.xUrl, 240),
    tiktokUrl: safeUrl(obj.tiktokUrl, 240),
  };
}

function sanitizeClubData(raw: unknown): ClubDataStore {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const profile = sanitizeProfile(src.profile);

  const fixtures = sanitizeArrayOfObjects(src.fixtures).map((f) => ({
    id: safeStr(f.id, 80),
    type: f.type === 'training' ? 'training' : 'match',
    title: safeStr(f.title, 120),
    opponent: safeStr(f.opponent, 100),
    competition: safeStr(f.competition, 80),
    dateTime: safeStr(f.dateTime, 40),
    venue: safeStr(f.venue, 140),
    homeAway: f.homeAway === 'away' || f.homeAway === 'neutral' ? f.homeAway : 'home',
    status: f.status === 'completed' || f.status === 'cancelled' ? f.status : 'scheduled',
    published: safeBool(f.published, false),
    notes: safeStr(f.notes, 500),
    ...(typeof f.homeScore === 'number' && Number.isFinite(f.homeScore)
      ? { homeScore: Math.round(safeNum(f.homeScore, 0, 99, 0)) }
      : {}),
    ...(typeof f.awayScore === 'number' && Number.isFinite(f.awayScore)
      ? { awayScore: Math.round(safeNum(f.awayScore, 0, 99, 0)) }
      : {}),
  })).filter((f) => f.id && f.title);

  const sponsors = sanitizeArrayOfObjects(src.sponsors).map((s) => ({
    id: safeStr(s.id, 80),
    name: safeStr(s.name, 100),
    tier: s.tier === 'principal' || s.tier === 'kit' ? s.tier : 'community',
    websiteUrl: safeUrl(s.websiteUrl, 240),
    contribution: safeStr(s.contribution, 160),
    visible: safeBool(s.visible, true),
  })).filter((s) => s.id && s.name);

  const players = sanitizeArrayOfObjects(src.players).map((p) => ({
    id: safeStr(p.id, 80),
    fullName: safeStr(p.fullName, 100),
    email: safeStr(p.email, 120).toLowerCase(),
    phone: safeStr(p.phone, 40),
    position: p.position === 'GK' || p.position === 'DEF' || p.position === 'FWD' ? p.position : 'MID',
    jerseyNumber: Math.round(safeNum(p.jerseyNumber, 1, 99, 1)),
    isCaptain: safeBool(p.isCaptain, false),
    availability: p.availability === 'injured' || p.availability === 'unavailable' ? p.availability : 'available',
    duesStatus: p.duesStatus === 'paid' || p.duesStatus === 'overdue' ? p.duesStatus : 'pending',
    emergencyContact: safeStr(p.emergencyContact, 120),
    publicDocId: safeStr(p.publicDocId || p.id, 80),
    photoUrl: safeUrl(p.photoUrl, 300),
    notes: safeStr(p.notes, 500),
  })).filter((p) => p.id && p.fullName);

  const squadPublic = sanitizeArrayOfObjects(src.squadPublic).map((s) => ({
    id: safeStr(s.id, 80),
    displayName: safeStr(s.displayName, 80),
    position: s.position === 'GK' || s.position === 'DEF' || s.position === 'FWD' ? s.position : 'MID',
    jerseyNumber: Math.round(safeNum(s.jerseyNumber, 1, 99, 1)),
    isCaptain: safeBool(s.isCaptain, false),
    photoUrl: safeUrl(s.photoUrl, 300),
  })).filter((s) => s.id && s.displayName);

  const trialists = sanitizeArrayOfObjects(src.trialists).map((t) => ({
    id: safeStr(t.id, 80),
    fullName: safeStr(t.fullName, 100),
    ...(typeof t.age === 'number' && Number.isFinite(t.age)
      ? { age: Math.round(safeNum(t.age, 8, 70, 18)) }
      : {}),
    email: safeStr(t.email, 120).toLowerCase(),
    phone: safeStr(t.phone, 40),
    preferredPosition:
      t.preferredPosition === 'GK' || t.preferredPosition === 'DEF' || t.preferredPosition === 'FWD'
        ? t.preferredPosition
        : 'MID',
    experienceLevel:
      t.experienceLevel === 'beginner' || t.experienceLevel === 'competitive' || t.experienceLevel === 'semi_pro'
        ? t.experienceLevel
        : 'recreational',
    availabilityNotes: safeStr(t.availabilityNotes, 400),
    source: t.source === 'web' ? 'web' : 'whatsapp',
    status:
      t.status === 'invited' || t.status === 'waitlisted' || t.status === 'declined' || t.status === 'promoted'
        ? t.status
        : 'new',
    adminNotes: safeStr(t.adminNotes, 400),
  })).filter((t) => t.id && t.fullName);

  const checklist = sanitizeArrayOfObjects(src.checklist).map((c) => ({
    id: safeStr(c.id, 80),
    title: safeStr(c.title, 140),
    category:
      c.category === 'facilities' || c.category === 'kit' || c.category === 'league' || c.category === 'community'
        ? c.category
        : 'governance',
    priority: c.priority === 'high' || c.priority === 'low' ? c.priority : 'medium',
    owner: safeStr(c.owner, 80),
    dueDate: safeStr(c.dueDate, 20),
    status: c.status === 'in_progress' || c.status === 'done' ? c.status : 'todo',
    notes: safeStr(c.notes, 500),
  })).filter((c) => c.id && c.title);

  const transactions = sanitizeArrayOfObjects(src.transactions).map((tx) => ({
    id: safeStr(tx.id, 80),
    title: safeStr(tx.title, 140),
    kind: tx.kind === 'expense' ? 'expense' : 'income',
    category:
      tx.category === 'sponsorship' ||
      tx.category === 'fundraising' ||
      tx.category === 'pitch_hire' ||
      tx.category === 'kit_equipment' ||
      tx.category === 'league_fees' ||
      tx.category === 'referee' ||
      tx.category === 'other'
        ? tx.category
        : 'dues',
    amount: Math.round(safeNum(tx.amount, 0.01, 10000000, 0) * 100) / 100,
    date: safeStr(tx.date, 20),
    status: tx.status === 'pending' ? 'pending' : 'cleared',
    reference: safeStr(tx.reference, 120),
    notes: safeStr(tx.notes, 400),
  })).filter((tx) => tx.id && tx.title && tx.amount > 0);

  const gallery = sanitizeArrayOfObjects(src.gallery).map((g) => ({
    id: safeStr(g.id, 80),
    title: safeStr(g.title, 100),
    caption: safeStr(g.caption, 300),
    category:
      g.category === 'matchday' ||
      g.category === 'training' ||
      g.category === 'kit' ||
      g.category === 'grounds'
        ? g.category
        : 'community',
    imageUrl: safeUrl(g.imageUrl, 300),
    takenDate: safeStr(g.takenDate, 20),
    visible: safeBool(g.visible, true),
  })).filter((g) => g.id && g.title && g.imageUrl);

  const history = sanitizeArrayOfObjects(src.history).map((h) => ({
    id: safeStr(h.id, 80),
    year: Math.round(safeNum(h.year, 1850, 2100, 2026)),
    dateLabel: safeStr(h.dateLabel, 40),
    title: safeStr(h.title, 120),
    category:
      h.category === 'matches' ||
      h.category === 'squad' ||
      h.category === 'community' ||
      h.category === 'honors'
        ? h.category
        : 'founding',
    summary: safeStr(h.summary, 600),
    visible: safeBool(h.visible, true),
  })).filter((h) => h.id && h.title);

  const leadership = sanitizeArrayOfObjects(src.leadership).map((m) => ({
    id: safeStr(m.id, 80),
    fullName: safeStr(m.fullName, 100),
    roleTitle: safeStr(m.roleTitle, 80),
    group: m.group === 'staff' ? 'staff' : 'executive',
    bio: safeStr(m.bio, 400),
    photoUrl: safeUrl(m.photoUrl, 300),
    sortOrder: Math.round(safeNum(m.sortOrder, 0, 999, 0)),
    visible: safeBool(m.visible, true),
  })).filter((m) => m.id && m.fullName && m.roleTitle);

  return {
    profile,
    fixtures,
    sponsors,
    players,
    squadPublic,
    trialists,
    checklist,
    transactions,
    gallery,
    history,
    leadership,
  };
}

function readClubData(): ClubDataStore {
  try {
    if (!fs.existsSync(CLUB_DATA_FILE)) return emptyClubData();
    const raw = fs.readFileSync(CLUB_DATA_FILE, 'utf8');
    return sanitizeClubData(JSON.parse(raw));
  } catch {
    return emptyClubData();
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers (no X-Frame-Options so iframe preview works cleanly)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    let decoded = '';
    try {
      decoded = decodeURIComponent(req.path || '');
    } catch {
      res.status(400).end();
      return;
    }
    if (decoded.includes('/.data') || decoded.startsWith('/.data') || /\/\.(env|git|data)/i.test(decoded)) {
      res.status(404).end();
      return;
    }
    next();
  });

  // Strict small body limits on auth routes
  const authJson = express.json({ limit: '16kb' });
  const dataJson = express.json({ limit: '1mb' });

  // GET /api/admin/auth/status
  app.get('/api/admin/auth/status', (req, res) => {
    const authState = getAuthState();
    const active = getAuthenticatedSession(req);
    res.json({
      configured: authState.source !== 'none',
      source: authState.source,
      authenticated: Boolean(active),
      username: active ? active.session.username : null,
    });
  });

  // POST /api/admin/auth/setup (one-time first-run claim when no env password or claimed hash exists)
  app.post('/api/admin/auth/setup', authJson, (req, res) => {
    const authState = getAuthState();
    if (authState.source !== 'none') {
      res.status(409).json({ error: 'Admin login has already been configured.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!USERNAME_REGEX.test(username)) {
      res.status(400).json({ error: 'Username must be 3–40 characters (letters, numbers, dots, underscores, or hyphens).' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    // Double-check before writing atomically
    if (fs.existsSync(CREDENTIALS_FILE)) {
      res.status(409).json({ error: 'Admin login has already been configured.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const record: StoredCredentials = {
      username,
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    };
    writeJsonAtomic(CREDENTIALS_FILE, record);

    const { token, expiresAt } = createSession(username);
    res.status(201).json({
      token,
      username,
      source: 'claimed',
      expiresAt,
    });
  });

  // POST /api/admin/auth/login
  app.post('/api/admin/auth/login', authJson, (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = checkRateLimit(clientIp);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes and try again.' });
      return;
    }

    const authState = getAuthState();
    if (authState.source === 'none') {
      res.status(409).json({ error: 'No admin login is set up yet. Create your username and password first.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password) {
      recordFailedAttempt(clientIp);
      res.status(400).json({ error: 'Please enter both username and password.' });
      return;
    }

    let valid = false;
    if (authState.source === 'env' && authState.username && authState.envPassword) {
      const userOk = safeEqualText(username.toLowerCase(), authState.username.toLowerCase());
      const passOk = safeEqualText(password, authState.envPassword);
      valid = userOk && passOk;
    } else if (authState.source === 'claimed' && authState.stored) {
      const userOk = safeEqualText(username.toLowerCase(), authState.stored.username.toLowerCase());
      const passOk = verifyPasswordHash(password, authState.stored.salt, authState.stored.hash);
      valid = userOk && passOk;
    }

    if (!valid) {
      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'Incorrect username or password.' });
      return;
    }

    clearRateLimit(clientIp);
    const activeUsername = authState.username ?? username;
    const { token, expiresAt } = createSession(activeUsername);
    res.json({
      token,
      username: activeUsername,
      source: authState.source,
      expiresAt,
    });
  });

  // POST /api/admin/auth/logout
  app.post('/api/admin/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      sessions.delete(token);
    }
    res.json({ ok: true });
  });

  // POST /api/admin/auth/change-password
  app.post('/api/admin/auth/change-password', authJson, requireAdminAuth, (req, res) => {
    const authState = getAuthState();
    if (authState.source === 'env') {
      res.status(400).json({
        error: 'Login is managed by server Secrets (ADMIN_USERNAME and ADMIN_PASSWORD). Update them in Settings.',
      });
      return;
    }
    if (authState.source !== 'claimed' || !authState.stored) {
      res.status(400).json({ error: 'Admin login is not configured.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const nextUsernameRaw = typeof body?.newUsername === 'string' ? body.newUsername.trim() : authState.stored.username;

    if (!verifyPasswordHash(currentPassword, authState.stored.salt, authState.stored.hash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (!USERNAME_REGEX.test(nextUsernameRaw)) {
      res.status(400).json({ error: 'Username must be 3–40 characters (letters, numbers, dots, underscores, or hyphens).' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    writeJsonAtomic(CREDENTIALS_FILE, {
      username: nextUsernameRaw,
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    });

    // Invalidate all existing sessions and issue a fresh token for this caller
    sessions.clear();
    const { token, expiresAt } = createSession(nextUsernameRaw);
    res.json({
      token,
      username: nextUsernameRaw,
      source: 'claimed',
      expiresAt,
    });
  });

  // Public Club Data (ONLY public-safe fields — never players/trialists/checklist/transactions)
  app.get('/api/public/club-data', (_req, res) => {
    const store = readClubData();
    res.json({
      profile: store.profile,
      fixtures: store.fixtures.filter((f) => f.published === true),
      sponsors: store.sponsors.filter((s) => s.visible === true),
      squadPublic: store.squadPublic,
      gallery: store.gallery.filter((g) => g.visible === true),
      history: store.history.filter((h) => h.visible === true),
      leadership: store.leadership.filter((m) => m.visible === true),
    });
  });

  // Public write-only trial registration (never readable publicly; appears inside Admin Hub)
  app.post('/api/public/trialists', express.json({ limit: '8kb' }), (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = checkRateLimit(`trial:${clientIp}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'Too many registrations submitted. Please try again later.' });
      return;
    }
    recordFailedAttempt(`trial:${clientIp}`);

    const body = req.body as Record<string, unknown>;
    const rawId = safeStr(body?.id, 80);
    const id = /^[a-zA-Z0-9_-]{3,80}$/.test(rawId)
      ? rawId
      : `trial_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    const fullName = safeStr(body?.fullName, 100);
    const ageRaw = typeof body?.age === 'number' ? body.age : Number(body?.age);
    const age = Number.isFinite(ageRaw) ? Math.round(ageRaw) : 0;
    const posRaw = safeStr(body?.preferredPosition, 10);
    const preferredPosition =
      posRaw === 'GK' || posRaw === 'DEF' || posRaw === 'MID' || posRaw === 'FWD' ? posRaw : '';
    const availabilityNotes = safeStr(body?.availabilityNotes, 400);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (age < 8 || age > 70) {
      res.status(400).json({ error: 'Please enter a valid age between 8 and 70.' });
      return;
    }
    if (!preferredPosition) {
      res.status(400).json({ error: 'Please select a preferred position.' });
      return;
    }

    const store = readClubData();
    if (!store.profile.trialsOpen) {
      res.status(403).json({ error: 'Trials are currently closed.' });
      return;
    }

    // Avoid duplicate entry if same ID already submitted
    if (!store.trialists.some((t) => t.id === id)) {
      store.trialists.unshift({
        id,
        fullName,
        age,
        email: '',
        phone: '',
        preferredPosition,
        experienceLevel: 'recreational',
        availabilityNotes,
        source: 'whatsapp',
        status: 'new',
        adminNotes: '',
      });
      writeJsonAtomic(CLUB_DATA_FILE, store);
    }

    res.status(201).json({ id, saved: true });
  });

  // Protected Admin Club Data
  app.get('/api/admin/club-data', requireAdminAuth, (_req, res) => {
    res.json(readClubData());
  });

  app.put('/api/admin/club-data', dataJson, requireAdminAuth, (req, res) => {
    const sanitized = sanitizeClubData(req.body);
    writeJsonAtomic(CLUB_DATA_FILE, sanitized);
    res.json(sanitized);
  });

  // Unknown API routes return JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zhar FC server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
