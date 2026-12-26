import { buildAdminAuthHeaders, getAdminToken, notifyAdminUnauthorized } from './adminAuth';
import { saveTrialRegistrationToFirebase } from './firebase';
import {
  DEFAULT_CLUB_PROFILE,
  sanitizeIdSegment,
  STARTER_GALLERY_ITEMS,
  STARTER_HISTORY_MILESTONES,
  STARTER_ROADMAP_ITEMS,
  VALIDATION_LIMITS,
  type ChecklistItemRecord,
  type ClubProfile,
  type FixtureRecord,
  type GalleryItemRecord,
  type HistoryMilestoneRecord,
  type LeadershipMemberRecord,
  type PlayerPrivateRecord,
  type Position,
  type SponsorRecord,
  type SquadPublicRecord,
  type TransactionRecord,
  type TrialistRecord,
} from './types';

interface ClubStore {
  profile: ClubProfile;
  fixtures: FixtureRecord[];
  sponsors: SponsorRecord[];
  players: PlayerPrivateRecord[];
  squadPublic: SquadPublicRecord[];
  trialists: TrialistRecord[];
  checklist: ChecklistItemRecord[];
  transactions: TransactionRecord[];
  gallery: GalleryItemRecord[];
  history: HistoryMilestoneRecord[];
  leadership: LeadershipMemberRecord[];
}

interface PublicClubPayload {
  profile: ClubProfile;
  fixtures: FixtureRecord[];
  sponsors: SponsorRecord[];
  squadPublic: SquadPublicRecord[];
  gallery: GalleryItemRecord[];
  history: HistoryMilestoneRecord[];
  leadership: LeadershipMemberRecord[];
}

function emptyStore(): ClubStore {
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

function normalizeStore(parsed: Partial<ClubStore> | null | undefined): ClubStore {
  if (!parsed) return emptyStore();
  return {
    profile: { ...DEFAULT_CLUB_PROFILE, ...(parsed.profile ?? {}) },
    fixtures: Array.isArray(parsed.fixtures) ? parsed.fixtures : [],
    sponsors: Array.isArray(parsed.sponsors) ? parsed.sponsors : [],
    players: Array.isArray(parsed.players) ? parsed.players : [],
    squadPublic: Array.isArray(parsed.squadPublic) ? parsed.squadPublic : [],
    trialists: Array.isArray(parsed.trialists) ? parsed.trialists : [],
    checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    gallery: Array.isArray(parsed.gallery) ? parsed.gallery : [],
    history: Array.isArray(parsed.history) ? parsed.history : [],
    leadership: Array.isArray(parsed.leadership) ? parsed.leadership : [],
  };
}

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

// Short-lived in-memory cache so parallel fetchAll* calls on mount share one HTTP request
let publicCache: { at: number; promise: Promise<PublicClubPayload> } | null = null;
let adminCache: { at: number; token: string; promise: Promise<ClubStore> } | null = null;
let adminWriteQueue: Promise<unknown> = Promise.resolve();

export function invalidateClubDataCaches(): void {
  publicCache = null;
  adminCache = null;
}

async function fetchPublicPayload(): Promise<PublicClubPayload> {
  const now = Date.now();
  if (publicCache && now - publicCache.at < 1500) {
    return publicCache.promise;
  }
  const promise = (async () => {
    const res = await fetch('/api/public/club-data', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error('Could not load club data from the server.');
    }
    const data = (await res.json()) as Partial<PublicClubPayload>;
    return {
      profile: { ...DEFAULT_CLUB_PROFILE, ...(data.profile ?? {}) },
      fixtures: Array.isArray(data.fixtures) ? data.fixtures : [],
      sponsors: Array.isArray(data.sponsors) ? data.sponsors : [],
      squadPublic: Array.isArray(data.squadPublic) ? data.squadPublic : [],
      gallery: Array.isArray(data.gallery) ? data.gallery : [],
      history: Array.isArray(data.history) ? data.history : [],
      leadership: Array.isArray(data.leadership) ? data.leadership : [],
    };
  })();
  publicCache = { at: now, promise };
  promise.catch(() => {
    if (publicCache?.promise === promise) publicCache = null;
  });
  return promise;
}

async function fetchAdminStore(forceFresh = false): Promise<ClubStore> {
  const token = getAdminToken();
  if (!token) {
    notifyAdminUnauthorized();
    throw new Error('Please sign in to access Admin Hub.');
  }
  const now = Date.now();
  if (!forceFresh && adminCache && adminCache.token === token && now - adminCache.at < 1500) {
    return adminCache.promise;
  }
  const promise = (async () => {
    const res = await fetch('/api/admin/club-data', {
      headers: buildAdminAuthHeaders(),
      cache: 'no-store',
    });
    if (res.status === 401) {
      invalidateClubDataCaches();
      notifyAdminUnauthorized();
      throw new Error('Your admin session expired. Please sign in again.');
    }
    if (!res.ok) {
      throw new Error('Could not load admin records from the server.');
    }
    return normalizeStore((await res.json()) as Partial<ClubStore>);
  })();
  adminCache = { at: now, token, promise };
  promise.catch(() => {
    if (adminCache?.promise === promise) adminCache = null;
  });
  return promise;
}

function mutateAdminStore<T>(mutator: (store: ClubStore) => T): Promise<T> {
  const run = adminWriteQueue.then(async () => {
    const store = await fetchAdminStore(true);
    const result = mutator(store);
    const res = await fetch('/api/admin/club-data', {
      method: 'PUT',
      headers: buildAdminAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(store),
    });
    if (res.status === 401) {
      invalidateClubDataCaches();
      notifyAdminUnauthorized();
      throw new Error('Your admin session expired. Please sign in again.');
    }
    if (!res.ok) {
      let msg = 'Could not save changes to the server.';
      try {
        const err = (await res.json()) as { error?: unknown };
        if (typeof err?.error === 'string' && err.error.trim()) msg = err.error;
      } catch {
        // ignore parse error
      }
      throw new Error(msg);
    }
    invalidateClubDataCaches();
    return result;
  });
  adminWriteQueue = run.catch(() => undefined);
  return run;
}

// Public Reads
export async function fetchPublicClubProfile(): Promise<ClubProfile> {
  const data = await fetchPublicPayload();
  return { ...DEFAULT_CLUB_PROFILE, ...data.profile };
}

export async function fetchPublishedFixtures(): Promise<FixtureRecord[]> {
  const data = await fetchPublicPayload();
  return data.fixtures
    .filter((f) => f.published)
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
}

export async function fetchVisibleSponsors(): Promise<SponsorRecord[]> {
  const tierOrder = { principal: 0, kit: 1, community: 2 };
  const data = await fetchPublicPayload();
  return data.sponsors
    .filter((s) => s.visible)
    .sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier] || a.name.localeCompare(b.name));
}

export async function fetchPublicSquad(): Promise<SquadPublicRecord[]> {
  const data = await fetchPublicPayload();
  return data.squadPublic
    .slice()
    .sort((a, b) => a.jerseyNumber - b.jerseyNumber || a.displayName.localeCompare(b.displayName));
}

export async function fetchVisibleGallery(): Promise<GalleryItemRecord[]> {
  const data = await fetchPublicPayload();
  return data.gallery
    .filter((g) => g.visible)
    .sort((a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title));
}

export async function fetchVisibleHistory(): Promise<HistoryMilestoneRecord[]> {
  const data = await fetchPublicPayload();
  return data.history
    .filter((h) => h.visible)
    .sort((a, b) => a.year - b.year || a.dateLabel.localeCompare(b.dateLabel));
}

export async function fetchVisibleLeadership(): Promise<LeadershipMemberRecord[]> {
  const data = await fetchPublicPayload();
  return data.leadership
    .filter((m) => m.visible)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.fullName.localeCompare(b.fullName));
}

// Public write-only trial registration: saves to Firebase Firestore + Admin Hub store
export async function submitTrialRegistration(input: {
  fullName: string;
  age: number;
  preferredPosition: Position;
  availabilityNotes: string;
}): Promise<{ id: string; savedToFirebase: boolean; savedToAdmin: boolean }> {
  const id = sanitizeIdSegment('trial');
  const payload = {
    id,
    fullName: clamp(input.fullName, VALIDATION_LIMITS.fullNameMax),
    age: Math.min(70, Math.max(8, Math.round(Number(input.age)))),
    preferredPosition: input.preferredPosition,
    availabilityNotes: clamp(input.availabilityNotes, VALIDATION_LIMITS.shortNotesMax),
  };

  const [fbResult, serverResult] = await Promise.allSettled([
    saveTrialRegistrationToFirebase(payload),
    fetch('/api/public/trialists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then(async (res) => {
      if (!res.ok) throw new Error('Could not save registration to Admin Hub.');
    }),
  ]);

  if (fbResult.status === 'rejected') {
    console.error('Firebase trial registration save failed:', fbResult.reason);
  }
  if (serverResult.status === 'rejected') {
    console.error('Server trial registration save failed:', serverResult.reason);
  }

  return {
    id,
    savedToFirebase: fbResult.status === 'fulfilled',
    savedToAdmin: serverResult.status === 'fulfilled',
  };
}

// Admin Reads (require authenticated Bearer session token)
export async function fetchAllChecklistItems(): Promise<ChecklistItemRecord[]> {
  const store = await fetchAdminStore();
  return store.checklist
    .slice()
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.title.localeCompare(b.title));
}

export async function fetchAllPlayersPrivate(): Promise<PlayerPrivateRecord[]> {
  const store = await fetchAdminStore();
  return store.players
    .slice()
    .sort((a, b) => a.jerseyNumber - b.jerseyNumber || a.fullName.localeCompare(b.fullName));
}

export async function fetchAllTrialists(): Promise<TrialistRecord[]> {
  const store = await fetchAdminStore();
  return store.trialists.slice();
}

export async function fetchAllFixturesAdmin(): Promise<FixtureRecord[]> {
  const store = await fetchAdminStore();
  return store.fixtures.slice().sort((a, b) => a.dateTime.localeCompare(b.dateTime));
}

export async function fetchAllTransactions(): Promise<TransactionRecord[]> {
  const store = await fetchAdminStore();
  return store.transactions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

export async function fetchAllSponsorsAdmin(): Promise<SponsorRecord[]> {
  const store = await fetchAdminStore();
  return store.sponsors.slice().sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchAllGalleryAdmin(): Promise<GalleryItemRecord[]> {
  const store = await fetchAdminStore();
  return store.gallery
    .slice()
    .sort((a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title));
}

export async function fetchAllHistoryAdmin(): Promise<HistoryMilestoneRecord[]> {
  const store = await fetchAdminStore();
  return store.history
    .slice()
    .sort((a, b) => a.year - b.year || a.dateLabel.localeCompare(b.dateLabel));
}

export async function fetchAllLeadershipAdmin(): Promise<LeadershipMemberRecord[]> {
  const store = await fetchAdminStore();
  return store.leadership
    .slice()
    .sort(
      (a, b) =>
        a.group.localeCompare(b.group) ||
        a.sortOrder - b.sortOrder ||
        a.fullName.localeCompare(b.fullName),
    );
}

// Club Profile Save
export async function saveClubProfile(profile: ClubProfile): Promise<void> {
  const name = clamp(profile.name, VALIDATION_LIMITS.clubNameMax);
  const shortName = clamp(profile.shortName, VALIDATION_LIMITS.shortNameMax);
  const contactEmail = clamp(profile.contactEmail, VALIDATION_LIMITS.emailMax).toLowerCase();

  if (name.length < 2 || shortName.length < 2) {
    throw new Error('Club name and short name must be at least 2 characters.');
  }
  if (!VALIDATION_LIMITS.emailRegex.test(contactEmail)) {
    throw new Error('Please enter a valid contact email address.');
  }

  await mutateAdminStore((store) => {
    store.profile = {
      name,
      shortName,
      nickname: clamp(profile.nickname, VALIDATION_LIMITS.nicknameMax),
      motto: clamp(profile.motto, VALIDATION_LIMITS.mottoMax),
      foundedYear: Math.min(2100, Math.max(1850, Math.round(Number(profile.foundedYear) || 2026))),
      city: clamp(profile.city, VALIDATION_LIMITS.cityMax),
      homeGround: clamp(profile.homeGround, VALIDATION_LIMITS.homeGroundMax),
      league: clamp(profile.league, VALIDATION_LIMITS.leagueMax),
      tagline: clamp(profile.tagline, VALIDATION_LIMITS.taglineMax),
      mission: clamp(profile.mission, VALIDATION_LIMITS.missionMax),
      trainingSchedule: clamp(profile.trainingSchedule, VALIDATION_LIMITS.trainingScheduleMax),
      contactEmail,
      contactPhone: clamp(profile.contactPhone || '', VALIDATION_LIMITS.phoneMax),
      whatsappNumber: clamp(profile.whatsappNumber || '', VALIDATION_LIMITS.phoneMax),
      groundAddress: clamp(profile.groundAddress || '', VALIDATION_LIMITS.groundAddressMax),
      officeHours: clamp(profile.officeHours || '', VALIDATION_LIMITS.officeHoursMax),
      crestUrl: clamp(profile.crestUrl, VALIDATION_LIMITS.crestUrlMax),
      trialsOpen: Boolean(profile.trialsOpen),
      trialBannerText: clamp(profile.trialBannerText, VALIDATION_LIMITS.trialBannerMax),
      instagramUrl: clamp(profile.instagramUrl || '', VALIDATION_LIMITS.urlMax),
      facebookUrl: clamp(profile.facebookUrl || '', VALIDATION_LIMITS.urlMax),
      xUrl: clamp(profile.xUrl || '', VALIDATION_LIMITS.urlMax),
      tiktokUrl: clamp(profile.tiktokUrl || '', VALIDATION_LIMITS.urlMax),
    };
  });
}

// Checklist CRUD + Starter Roadmap Seed
export async function saveChecklistItem(
  item: Omit<ChecklistItemRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const title = clamp(item.title, VALIDATION_LIMITS.titleMax);
  if (title.length < 2) throw new Error('Task title must be at least 2 characters.');
  const id = existingId || sanitizeIdSegment('task');
  return mutateAdminStore((store) => {
    const next: ChecklistItemRecord = {
      id,
      title,
      category: item.category,
      priority: item.priority,
      owner: clamp(item.owner, VALIDATION_LIMITS.ownerMax),
      dueDate: clamp(item.dueDate, 20),
      status: item.status,
      notes: clamp(item.notes, VALIDATION_LIMITS.notesMax),
    };
    const idx = store.checklist.findIndex((t) => t.id === id);
    if (idx >= 0) store.checklist[idx] = next;
    else store.checklist.push(next);
    return id;
  });
}

export async function toggleChecklistStatus(item: ChecklistItemRecord): Promise<void> {
  await mutateAdminStore((store) => {
    const idx = store.checklist.findIndex((t) => t.id === item.id);
    if (idx >= 0) {
      store.checklist[idx] = {
        ...store.checklist[idx],
        status: item.status === 'done' ? 'todo' : 'done',
      };
    }
  });
}

export async function deleteChecklistItem(id: string): Promise<void> {
  await mutateAdminStore((store) => {
    store.checklist = store.checklist.filter((t) => t.id !== id);
  });
}

export async function loadStarterRoadmap(): Promise<void> {
  await mutateAdminStore((store) => {
    STARTER_ROADMAP_ITEMS.forEach((entry, index) => {
      const id = `starter_${index + 1}`;
      if (!store.checklist.some((t) => t.id === id)) {
        store.checklist.push({
          id,
          title: entry.title,
          category: entry.category,
          priority: entry.priority,
          owner: entry.owner,
          dueDate: entry.dueDate,
          status: 'todo',
          notes: entry.notes,
        });
      }
    });
  });
}

// Player Private + Public Sync CRUD
export async function savePlayerWithPublicSync(
  input: Omit<PlayerPrivateRecord, 'id' | 'createdAt' | 'updatedAt' | 'publicDocId'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('player');
  const fullName = clamp(input.fullName, VALIDATION_LIMITS.fullNameMax);
  const email = clamp(input.email, VALIDATION_LIMITS.emailMax).toLowerCase();
  const jerseyNumber = Math.min(99, Math.max(1, Math.round(Number(input.jerseyNumber) || 1)));
  const photoUrl = clamp(input.photoUrl || '', VALIDATION_LIMITS.crestUrlMax);

  if (fullName.length < 2) throw new Error('Player name must be at least 2 characters.');
  if (!VALIDATION_LIMITS.emailRegex.test(email)) throw new Error('Please enter a valid player email.');
  if (
    photoUrl &&
    !photoUrl.startsWith('http://') &&
    !photoUrl.startsWith('https://') &&
    !photoUrl.startsWith('/src/assets/')
  ) {
    throw new Error('Photo URL must start with https:// or be left blank.');
  }

  return mutateAdminStore((store) => {
    const privRecord: PlayerPrivateRecord = {
      id,
      fullName,
      email,
      phone: clamp(input.phone, VALIDATION_LIMITS.phoneMax),
      position: input.position,
      jerseyNumber,
      isCaptain: Boolean(input.isCaptain),
      availability: input.availability,
      duesStatus: input.duesStatus,
      emergencyContact: clamp(input.emergencyContact, 120),
      publicDocId: id,
      photoUrl,
      notes: clamp(input.notes, VALIDATION_LIMITS.notesMax),
    };
    const pubRecord: SquadPublicRecord = {
      id,
      displayName: clamp(fullName, VALIDATION_LIMITS.displayNameMax),
      position: input.position,
      jerseyNumber,
      isCaptain: Boolean(input.isCaptain),
      photoUrl,
    };

    const pIdx = store.players.findIndex((p) => p.id === id);
    if (pIdx >= 0) store.players[pIdx] = privRecord;
    else store.players.push(privRecord);

    const sIdx = store.squadPublic.findIndex((p) => p.id === id);
    if (sIdx >= 0) store.squadPublic[sIdx] = pubRecord;
    else store.squadPublic.push(pubRecord);
    return id;
  });
}

export async function deletePlayerWithPublicSync(id: string): Promise<void> {
  await mutateAdminStore((store) => {
    store.players = store.players.filter((p) => p.id !== id);
    store.squadPublic = store.squadPublic.filter((p) => p.id !== id);
  });
}

// Trialist Actions + Promote to Squad
export async function updateTrialistStatus(
  id: string,
  status: TrialistRecord['status'],
  adminNotes?: string,
): Promise<void> {
  await mutateAdminStore((store) => {
    const idx = store.trialists.findIndex((t) => t.id === id);
    if (idx >= 0) {
      store.trialists[idx] = {
        ...store.trialists[idx],
        status,
        ...(adminNotes !== undefined
          ? { adminNotes: clamp(adminNotes, VALIDATION_LIMITS.shortNotesMax) }
          : {}),
      };
    }
  });
}

export async function deleteTrialist(id: string): Promise<void> {
  await mutateAdminStore((store) => {
    store.trialists = store.trialists.filter((t) => t.id !== id);
  });
}

export async function promoteTrialistToSquad(
  trialist: TrialistRecord,
  jerseyNumber: number,
): Promise<string> {
  const playerId = sanitizeIdSegment('player');
  const safeJersey = Math.min(99, Math.max(1, Math.round(jerseyNumber || 1)));
  return mutateAdminStore((store) => {
    const tIdx = store.trialists.findIndex((t) => t.id === trialist.id);
    if (tIdx >= 0) store.trialists[tIdx] = { ...store.trialists[tIdx], status: 'promoted' };

    store.players.push({
      id: playerId,
      fullName: clamp(trialist.fullName, VALIDATION_LIMITS.fullNameMax),
      email: clamp(trialist.email, VALIDATION_LIMITS.emailMax).toLowerCase(),
      phone: clamp(trialist.phone, VALIDATION_LIMITS.phoneMax),
      position: trialist.preferredPosition,
      jerseyNumber: safeJersey,
      isCaptain: false,
      availability: 'available',
      duesStatus: 'pending',
      emergencyContact: '',
      publicDocId: playerId,
      photoUrl: '',
      notes: trialist.availabilityNotes
        ? `Promoted from trials. ${clamp(trialist.availabilityNotes, 300)}`
        : 'Promoted from trials.',
    });
    store.squadPublic.push({
      id: playerId,
      displayName: clamp(trialist.fullName, VALIDATION_LIMITS.displayNameMax),
      position: trialist.preferredPosition,
      jerseyNumber: safeJersey,
      isCaptain: false,
      photoUrl: '',
    });
    return playerId;
  });
}

// Fixtures CRUD
export async function saveFixture(
  input: Omit<FixtureRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('fix');
  const title = clamp(input.title, VALIDATION_LIMITS.fixtureTitleMax);
  const venue = clamp(input.venue, VALIDATION_LIMITS.venueMax);
  if (title.length < 2) throw new Error('Event title must be at least 2 characters.');
  if (venue.length < 2) throw new Error('Venue must be at least 2 characters.');
  if (!input.dateTime || input.dateTime.length < 8) throw new Error('Please choose a date and time.');

  return mutateAdminStore((store) => {
    const next: FixtureRecord = {
      id,
      type: input.type,
      title,
      opponent: clamp(input.opponent, VALIDATION_LIMITS.opponentMax),
      competition: clamp(input.competition, VALIDATION_LIMITS.competitionMax),
      dateTime: clamp(input.dateTime, 40),
      venue,
      homeAway: input.homeAway,
      status: input.status,
      published: Boolean(input.published),
      notes: clamp(input.notes, VALIDATION_LIMITS.notesMax),
      ...(typeof input.homeScore === 'number' && !Number.isNaN(input.homeScore)
        ? { homeScore: Math.min(99, Math.max(0, Math.round(input.homeScore))) }
        : {}),
      ...(typeof input.awayScore === 'number' && !Number.isNaN(input.awayScore)
        ? { awayScore: Math.min(99, Math.max(0, Math.round(input.awayScore))) }
        : {}),
    };

    const idx = store.fixtures.findIndex((f) => f.id === id);
    if (idx >= 0) store.fixtures[idx] = next;
    else store.fixtures.push(next);
    return id;
  });
}

export async function deleteFixture(id: string): Promise<void> {
  await mutateAdminStore((store) => {
    store.fixtures = store.fixtures.filter((f) => f.id !== id);
  });
}

// Budget & Dues Ledger CRUD
export async function saveTransaction(
  input: Omit<TransactionRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('tx');
  const title = clamp(input.title, VALIDATION_LIMITS.titleMax);
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (title.length < 2) throw new Error('Entry title must be at least 2 characters.');
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Amount must be greater than zero.');

  return mutateAdminStore((store) => {
    const next: TransactionRecord = {
      id,
      title,
      kind: input.kind,
      category: input.category,
      amount,
      date: clamp(input.date, 20),
      status: input.status,
      reference: clamp(input.reference, VALIDATION_LIMITS.referenceMax),
      notes: clamp(input.notes, VALIDATION_LIMITS.shortNotesMax),
    };

    const idx = store.transactions.findIndex((t) => t.id === id);
    if (idx >= 0) store.transactions[idx] = next;
    else store.transactions.push(next);
    return id;
  });
}

export async function deleteTransaction(id: string): Promise<void> {
  await mutateAdminStore((store) => {
    store.transactions = store.transactions.filter((t) => t.id !== id);
  });
}

// Sponsors CRUD
export async function saveSponsor(
  input: Omit<SponsorRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('spon');
  const name = clamp(input.name, VALIDATION_LIMITS.sponsorNameMax);
  if (name.length < 2) throw new Error('Sponsor name must be at least 2 characters.');

  return mutateAdminStore((store) => {
    const next: SponsorRecord = {
      id,
      name,
      tier: input.tier,
      websiteUrl: clamp(input.websiteUrl, VALIDATION_LIMITS.urlMax),
      contribution: clamp(input.contribution, VALIDATION_LIMITS.contributionMax),
      visible: Boolean(input.visible),
    };

    const idx = store.sponsors.findIndex((s) => s.id === id);
    if (idx >= 0) store.sponsors[idx] = next;
    else store.sponsors.push(next);
    return id;
  });
}

export async function deleteSponsor(id: string): Promise<void> {
  await mutateAdminStore((store) => {
    store.sponsors = store.sponsors.filter((s) => s.id !== id);
  });
}

// Gallery CRUD
export async function saveGalleryItem(
  input: Omit<GalleryItemRecord, 'id' | 'createdAt' | 'updatedAt' | 'isLocalOnly'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('photo');
  const title = clamp(input.title, VALIDATION_LIMITS.galleryTitleMax);
  const imageUrl = clamp(input.imageUrl, VALIDATION_LIMITS.crestUrlMax);
  if (title.length < 2) throw new Error('Photo title must be at least 2 characters.');
  if (
    !imageUrl.startsWith('http://') &&
    !imageUrl.startsWith('https://') &&
    !imageUrl.startsWith('/src/assets/')
  ) {
    throw new Error('Please provide a valid https:// image link or upload a local file.');
  }

  return mutateAdminStore((store) => {
    const next: GalleryItemRecord = {
      id,
      title,
      caption: clamp(input.caption, VALIDATION_LIMITS.galleryCaptionMax),
      category: input.category,
      imageUrl,
      takenDate: clamp(input.takenDate, 20),
      visible: Boolean(input.visible),
    };

    const idx = store.gallery.findIndex((g) => g.id === id);
    if (idx >= 0) store.gallery[idx] = next;
    else store.gallery.push(next);
    return id;
  });
}

export async function deleteGalleryItem(id: string): Promise<void> {
  await mutateAdminStore((store) => {
    store.gallery = store.gallery.filter((g) => g.id !== id);
  });
}

export async function loadStarterGallery(): Promise<void> {
  await mutateAdminStore((store) => {
    STARTER_GALLERY_ITEMS.forEach((item, index) => {
      const id = `club_photo_${index + 1}`;
      if (!store.gallery.some((g) => g.id === id)) {
        store.gallery.push({
          id,
          title: item.title,
          caption: item.caption,
          category: item.category,
          imageUrl: item.imageUrl,
          takenDate: item.takenDate,
          visible: true,
        });
      }
    });
  });
}

// Club History Milestones CRUD
export async function saveHistoryMilestone(
  input: Omit<HistoryMilestoneRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('hist');
  const title = clamp(input.title, VALIDATION_LIMITS.historyTitleMax);
  const dateLabel = clamp(input.dateLabel, VALIDATION_LIMITS.historyDateLabelMax);
  const summary = clamp(input.summary, VALIDATION_LIMITS.historySummaryMax);
  const year = Math.min(2100, Math.max(1850, Math.round(Number(input.year) || 2026)));

  if (title.length < 2) throw new Error('Milestone title must be at least 2 characters.');
  if (dateLabel.length < 2) throw new Error('Date label must be at least 2 characters.');
  if (summary.length < 5) throw new Error('Summary must be at least 5 characters.');

  return mutateAdminStore((store) => {
    const next: HistoryMilestoneRecord = {
      id,
      year,
      dateLabel,
      title,
      category: input.category,
      summary,
      visible: Boolean(input.visible),
    };

    const idx = store.history.findIndex((h) => h.id === id);
    if (idx >= 0) store.history[idx] = next;
    else store.history.push(next);
    return id;
  });
}

export async function deleteHistoryMilestone(id: string): Promise<void> {
  await mutateAdminStore((store) => {
    store.history = store.history.filter((h) => h.id !== id);
  });
}

export async function loadStarterHistory(): Promise<void> {
  await mutateAdminStore((store) => {
    STARTER_HISTORY_MILESTONES.forEach((item, index) => {
      const id = `founding_${index + 1}`;
      if (!store.history.some((h) => h.id === id)) {
        store.history.push({
          id,
          year: item.year,
          dateLabel: item.dateLabel,
          title: item.title,
          category: item.category,
          summary: item.summary,
          visible: true,
        });
      }
    });
  });
}

// Executive Members & Club Staff CRUD
export async function saveLeadershipMember(
  input: Omit<LeadershipMemberRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('lead');
  const fullName = clamp(input.fullName, VALIDATION_LIMITS.fullNameMax);
  const roleTitle = clamp(input.roleTitle, VALIDATION_LIMITS.roleTitleMax);
  const bio = clamp(input.bio || '', VALIDATION_LIMITS.bioMax);
  const photoUrl = clamp(input.photoUrl || '', VALIDATION_LIMITS.crestUrlMax);
  const sortOrder = Math.min(999, Math.max(0, Math.round(Number(input.sortOrder) || 0)));

  if (fullName.length < 2) throw new Error('Full name must be at least 2 characters.');
  if (roleTitle.length < 2) throw new Error('Role title must be at least 2 characters.');
  if (
    photoUrl &&
    !photoUrl.startsWith('http://') &&
    !photoUrl.startsWith('https://') &&
    !photoUrl.startsWith('/src/assets/')
  ) {
    throw new Error('Photo URL must start with https:// or be left blank.');
  }

  return mutateAdminStore((store) => {
    const next: LeadershipMemberRecord = {
      id,
      fullName,
      roleTitle,
      group: input.group,
      bio,
      photoUrl,
      sortOrder,
      visible: Boolean(input.visible),
    };

    const idx = store.leadership.findIndex((m) => m.id === id);
    if (idx >= 0) store.leadership[idx] = next;
    else store.leadership.push(next);
    return id;
  });
}

export async function deleteLeadershipMember(id: string): Promise<void> {
  await mutateAdminStore((store) => {
    store.leadership = store.leadership.filter((m) => m.id !== id);
  });
}
