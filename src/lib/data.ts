import {
  DEFAULT_CLUB_PROFILE,
  sanitizeIdSegment,
  STARTER_GALLERY_ITEMS,
  STARTER_HISTORY_MILESTONES,
  STARTER_NEWS_ARTICLES,
  STARTER_ROADMAP_ITEMS,
  STARTER_STORE_PRODUCTS,
  VALIDATION_LIMITS,
  type ChecklistItemRecord,
  type ClubProfile,
  type FixtureRecord,
  type GalleryAlbumRecord,
  type GalleryItemRecord,
  type HistoryMilestoneRecord,
  type LeadershipMemberRecord,
  type NewsArticleRecord,
  type PlayerPrivateRecord,
  type Position,
  type SponsorRecord,
  type SquadPublicRecord,
  type StoreProductRecord,
  type TransactionRecord,
  type TrialistRecord,
} from './types';

const STORAGE_KEY = 'zhar_fc_club_data_v1';

interface LocalStore {
  profile: ClubProfile;
  fixtures: FixtureRecord[];
  sponsors: SponsorRecord[];
  players: PlayerPrivateRecord[];
  squadPublic: SquadPublicRecord[];
  trialists: TrialistRecord[];
  checklist: ChecklistItemRecord[];
  transactions: TransactionRecord[];
  gallery: GalleryItemRecord[];
  albums: GalleryAlbumRecord[];
  history: HistoryMilestoneRecord[];
  leadership: LeadershipMemberRecord[];
  products: StoreProductRecord[];
  news: NewsArticleRecord[];
}

function emptyStore(): LocalStore {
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
    albums: [],
    history: [],
    leadership: [],
    products: [],
    news: [],
  };
}

function readStore(): LocalStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    const mergedProfile = { ...DEFAULT_CLUB_PROFILE, ...(parsed.profile ?? {}) };
    if (!mergedProfile.whatsappNumber) {
      mergedProfile.whatsappNumber = DEFAULT_CLUB_PROFILE.whatsappNumber;
    }
    return {
      profile: mergedProfile,
      fixtures: Array.isArray(parsed.fixtures) ? parsed.fixtures : [],
      sponsors: Array.isArray(parsed.sponsors) ? parsed.sponsors : [],
      players: Array.isArray(parsed.players) ? parsed.players : [],
      squadPublic: Array.isArray(parsed.squadPublic) ? parsed.squadPublic : [],
      trialists: Array.isArray(parsed.trialists) ? parsed.trialists : [],
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : [],
      albums: Array.isArray(parsed.albums) ? parsed.albums : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      leadership: Array.isArray(parsed.leadership) ? parsed.leadership : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
      news: Array.isArray(parsed.news) ? parsed.news : [],
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(store: LocalStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    throw new Error('Could not save changes in browser storage. Check available space.');
  }
}

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

// Public Reads
export async function fetchPublicClubProfile(): Promise<ClubProfile> {
  return { ...DEFAULT_CLUB_PROFILE, ...readStore().profile };
}

export async function fetchPublishedFixtures(): Promise<FixtureRecord[]> {
  return readStore()
    .fixtures.filter((f) => f.published)
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
}

export async function fetchVisibleSponsors(): Promise<SponsorRecord[]> {
  const tierOrder = { principal: 0, kit: 1, community: 2 };
  return readStore()
    .sponsors.filter((s) => s.visible)
    .sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier] || a.name.localeCompare(b.name));
}

export async function fetchPublicSquad(): Promise<SquadPublicRecord[]> {
  return readStore()
    .squadPublic.slice()
    .sort((a, b) => a.jerseyNumber - b.jerseyNumber || a.displayName.localeCompare(b.displayName));
}

export async function fetchVisibleGallery(): Promise<GalleryItemRecord[]> {
  return readStore()
    .gallery.filter((g) => g.visible)
    .sort((a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title));
}

export async function fetchVisibleAlbums(): Promise<GalleryAlbumRecord[]> {
  return readStore()
    .albums.filter((a) => a.visible)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchVisibleHistory(): Promise<HistoryMilestoneRecord[]> {
  return readStore()
    .history.filter((h) => h.visible)
    .sort((a, b) => a.year - b.year || a.dateLabel.localeCompare(b.dateLabel));
}

export async function fetchVisibleLeadership(): Promise<LeadershipMemberRecord[]> {
  return readStore()
    .leadership.filter((m) => m.visible)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.fullName.localeCompare(b.fullName));
}

export async function fetchVisibleProducts(): Promise<StoreProductRecord[]> {
  return readStore()
    .products.filter((p) => p.visible)
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export async function fetchVisibleNews(): Promise<NewsArticleRecord[]> {
  return readStore()
    .news.filter((n) => n.visible)
    .sort(
      (a, b) =>
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        (b.publishedDate || '').localeCompare(a.publishedDate || '') ||
        a.title.localeCompare(b.title),
    );
}

// Public write-only trial registration saved locally for Admin Hub review
export async function submitTrialRegistration(input: {
  fullName: string;
  age: number;
  phone: string;
  preferredPosition: Position;
  availabilityNotes: string;
}): Promise<{ id: string }> {
  const id = sanitizeIdSegment('trial');
  const store = readStore();
  store.trialists.unshift({
    id,
    fullName: clamp(input.fullName, VALIDATION_LIMITS.fullNameMax),
    age: Math.min(70, Math.max(8, Math.round(Number(input.age)))),
    email: '',
    phone: clamp(input.phone, VALIDATION_LIMITS.phoneMax),
    preferredPosition: input.preferredPosition,
    experienceLevel: 'recreational',
    availabilityNotes: clamp(input.availabilityNotes, VALIDATION_LIMITS.shortNotesMax),
    source: 'whatsapp',
    status: 'new',
    adminNotes: '',
  });
  writeStore(store);
  return { id };
}

// Admin Reads
export async function fetchAllChecklistItems(): Promise<ChecklistItemRecord[]> {
  return readStore()
    .checklist.slice()
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.title.localeCompare(b.title));
}

export async function fetchAllPlayersPrivate(): Promise<PlayerPrivateRecord[]> {
  return readStore()
    .players.slice()
    .sort((a, b) => a.jerseyNumber - b.jerseyNumber || a.fullName.localeCompare(b.fullName));
}

export async function fetchAllTrialists(): Promise<TrialistRecord[]> {
  return readStore().trialists.slice();
}

export async function fetchAllFixturesAdmin(): Promise<FixtureRecord[]> {
  return readStore()
    .fixtures.slice()
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
}

export async function fetchAllTransactions(): Promise<TransactionRecord[]> {
  return readStore()
    .transactions.slice()
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

export async function fetchAllSponsorsAdmin(): Promise<SponsorRecord[]> {
  return readStore()
    .sponsors.slice()
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchAllGalleryAdmin(): Promise<GalleryItemRecord[]> {
  return readStore()
    .gallery.slice()
    .sort((a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title));
}

export async function fetchAllAlbumsAdmin(): Promise<GalleryAlbumRecord[]> {
  return readStore()
    .albums.slice()
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchAllHistoryAdmin(): Promise<HistoryMilestoneRecord[]> {
  return readStore()
    .history.slice()
    .sort((a, b) => a.year - b.year || a.dateLabel.localeCompare(b.dateLabel));
}

export async function fetchAllLeadershipAdmin(): Promise<LeadershipMemberRecord[]> {
  return readStore()
    .leadership.slice()
    .sort(
      (a, b) =>
        a.group.localeCompare(b.group) ||
        a.sortOrder - b.sortOrder ||
        a.fullName.localeCompare(b.fullName),
    );
}

export async function fetchAllProductsAdmin(): Promise<StoreProductRecord[]> {
  return readStore()
    .products.slice()
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export async function fetchAllNewsAdmin(): Promise<NewsArticleRecord[]> {
  return readStore()
    .news.slice()
    .sort(
      (a, b) =>
        (b.publishedDate || '').localeCompare(a.publishedDate || '') ||
        a.title.localeCompare(b.title),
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

  const store = readStore();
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
    showAboutTrainingImage: profile.showAboutTrainingImage !== false,
    showAboutKitImage: profile.showAboutKitImage !== false,
    trialsOpen: Boolean(profile.trialsOpen),
    trialBannerText: clamp(profile.trialBannerText, VALIDATION_LIMITS.trialBannerMax),
    instagramUrl: clamp(profile.instagramUrl || '', VALIDATION_LIMITS.urlMax),
    facebookUrl: clamp(profile.facebookUrl || '', VALIDATION_LIMITS.urlMax),
    xUrl: clamp(profile.xUrl || '', VALIDATION_LIMITS.urlMax),
    tiktokUrl: clamp(profile.tiktokUrl || '', VALIDATION_LIMITS.urlMax),
  };
  writeStore(store);
}

// Store Products CRUD
export async function saveStoreProduct(
  input: Omit<StoreProductRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('prod');
  const name = clamp(input.name, 100);
  const price = Math.round(Number(input.price) * 100) / 100;
  const imageUrl = clamp(input.imageUrl || '', VALIDATION_LIMITS.crestUrlMax);
  const sizes = (Array.isArray(input.sizes) ? input.sizes : [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 10);

  if (name.length < 2) throw new Error('Product name must be at least 2 characters.');
  if (!Number.isFinite(price) || price <= 0) throw new Error('Price must be greater than zero.');
  if (
    imageUrl &&
    !imageUrl.startsWith('http://') &&
    !imageUrl.startsWith('https://') &&
    !imageUrl.startsWith('/src/assets/')
  ) {
    throw new Error('Image URL must start with https:// or be left blank.');
  }

  const store = readStore();
  const next: StoreProductRecord = {
    id,
    name,
    category: input.category,
    price,
    sizes: sizes.length > 0 ? sizes : ['One Size'],
    description: clamp(input.description || '', 400),
    imageUrl,
    inStock: Boolean(input.inStock),
    visible: Boolean(input.visible),
  };

  const idx = store.products.findIndex((p) => p.id === id);
  if (idx >= 0) store.products[idx] = next;
  else store.products.push(next);
  writeStore(store);
  return id;
}

export async function deleteStoreProduct(id: string): Promise<void> {
  const store = readStore();
  store.products = store.products.filter((p) => p.id !== id);
  writeStore(store);
}

export async function loadStarterStoreProducts(): Promise<void> {
  const store = readStore();
  STARTER_STORE_PRODUCTS.forEach((item, index) => {
    const id = `store_item_${index + 1}`;
    if (!store.products.some((p) => p.id === id)) {
      store.products.push({
        id,
        name: item.name,
        category: item.category,
        price: item.price,
        sizes: item.sizes,
        description: item.description,
        imageUrl: item.imageUrl,
        inStock: item.inStock,
        visible: item.visible,
      });
    }
  });
  writeStore(store);
}

// News Articles CRUD
export async function saveNewsArticle(
  input: Omit<NewsArticleRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('news');
  const title = clamp(input.title, VALIDATION_LIMITS.titleMax);
  const summary = clamp(input.summary || '', 300);
  const body = (input.body || '').trim().slice(0, 6000);
  const imageUrl = clamp(input.imageUrl || '', VALIDATION_LIMITS.crestUrlMax);
  const videoUrl = clamp(input.videoUrl || '', VALIDATION_LIMITS.crestUrlMax);

  if (title.length < 3) throw new Error('Headline must be at least 3 characters.');
  if (summary.length < 5) throw new Error('Summary must be at least 5 characters.');
  if (body.length < 10) throw new Error('Article body must be at least 10 characters.');
  if (
    imageUrl &&
    !imageUrl.startsWith('http://') &&
    !imageUrl.startsWith('https://') &&
    !imageUrl.startsWith('/src/assets/')
  ) {
    throw new Error('Cover image URL must start with https:// or be left blank.');
  }
  if (
    videoUrl &&
    !videoUrl.startsWith('http://') &&
    !videoUrl.startsWith('https://')
  ) {
    throw new Error('Video URL must start with https:// or be left blank.');
  }

  const store = readStore();
  const next: NewsArticleRecord = {
    id,
    title,
    category: input.category,
    publishedDate: clamp(input.publishedDate || new Date().toISOString().slice(0, 10), 20),
    author: clamp(input.author || 'Zhar FC', 80),
    summary,
    body,
    imageUrl,
    ...(videoUrl ? { videoUrl } : {}),
    featured: Boolean(input.featured),
    visible: Boolean(input.visible),
  };

  const idx = store.news.findIndex((n) => n.id === id);
  if (idx >= 0) store.news[idx] = next;
  else store.news.push(next);
  writeStore(store);
  return id;
}

export async function deleteNewsArticle(id: string): Promise<void> {
  const store = readStore();
  store.news = store.news.filter((n) => n.id !== id);
  writeStore(store);
}

export async function loadStarterNews(): Promise<void> {
  const store = readStore();
  STARTER_NEWS_ARTICLES.forEach((item, index) => {
    const id = `news_item_${index + 1}`;
    if (!store.news.some((n) => n.id === id)) {
      store.news.push({
        id,
        title: item.title,
        category: item.category,
        publishedDate: item.publishedDate,
        author: item.author,
        summary: item.summary,
        body: item.body,
        imageUrl: item.imageUrl,
        featured: item.featured,
        visible: item.visible,
      });
    }
  });
  writeStore(store);
}

// Checklist CRUD + Starter Roadmap Seed
export async function saveChecklistItem(
  item: Omit<ChecklistItemRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const title = clamp(item.title, VALIDATION_LIMITS.titleMax);
  if (title.length < 2) throw new Error('Task title must be at least 2 characters.');
  const store = readStore();
  const id = existingId || sanitizeIdSegment('task');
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
  writeStore(store);
  return id;
}

export async function toggleChecklistStatus(item: ChecklistItemRecord): Promise<void> {
  const store = readStore();
  const idx = store.checklist.findIndex((t) => t.id === item.id);
  if (idx >= 0) {
    store.checklist[idx] = {
      ...store.checklist[idx],
      status: item.status === 'done' ? 'todo' : 'done',
    };
    writeStore(store);
  }
}

export async function deleteChecklistItem(id: string): Promise<void> {
  const store = readStore();
  store.checklist = store.checklist.filter((t) => t.id !== id);
  writeStore(store);
}

export async function loadStarterRoadmap(): Promise<void> {
  const store = readStore();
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
  writeStore(store);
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

  const store = readStore();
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

  writeStore(store);
  return id;
}

export async function deletePlayerWithPublicSync(id: string): Promise<void> {
  const store = readStore();
  store.players = store.players.filter((p) => p.id !== id);
  store.squadPublic = store.squadPublic.filter((p) => p.id !== id);
  writeStore(store);
}

// Trialist Actions + Promote to Squad
export async function updateTrialistStatus(
  id: string,
  status: TrialistRecord['status'],
  adminNotes?: string,
): Promise<void> {
  const store = readStore();
  const idx = store.trialists.findIndex((t) => t.id === id);
  if (idx >= 0) {
    store.trialists[idx] = {
      ...store.trialists[idx],
      status,
      ...(adminNotes !== undefined
        ? { adminNotes: clamp(adminNotes, VALIDATION_LIMITS.shortNotesMax) }
        : {}),
    };
    writeStore(store);
  }
}

export async function deleteTrialist(id: string): Promise<void> {
  const store = readStore();
  store.trialists = store.trialists.filter((t) => t.id !== id);
  writeStore(store);
}

export async function promoteTrialistToSquad(
  trialist: TrialistRecord,
  jerseyNumber: number,
): Promise<string> {
  const store = readStore();
  const playerId = sanitizeIdSegment('player');
  const safeJersey = Math.min(99, Math.max(1, Math.round(jerseyNumber || 1)));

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
  writeStore(store);
  return playerId;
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

  const store = readStore();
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
  writeStore(store);
  return id;
}

export async function deleteFixture(id: string): Promise<void> {
  const store = readStore();
  store.fixtures = store.fixtures.filter((f) => f.id !== id);
  writeStore(store);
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

  const store = readStore();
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
  writeStore(store);
  return id;
}

export async function deleteTransaction(id: string): Promise<void> {
  const store = readStore();
  store.transactions = store.transactions.filter((t) => t.id !== id);
  writeStore(store);
}

// Sponsors CRUD
export async function saveSponsor(
  input: Omit<SponsorRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('spon');
  const name = clamp(input.name, VALIDATION_LIMITS.sponsorNameMax);
  if (name.length < 2) throw new Error('Sponsor name must be at least 2 characters.');

  const store = readStore();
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
  writeStore(store);
  return id;
}

export async function deleteSponsor(id: string): Promise<void> {
  const store = readStore();
  store.sponsors = store.sponsors.filter((s) => s.id !== id);
  writeStore(store);
}

// Gallery CRUD
export async function saveGalleryItem(
  input: Omit<GalleryItemRecord, 'id' | 'createdAt' | 'updatedAt' | 'isLocalOnly'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('photo');
  const title = clamp(input.title, VALIDATION_LIMITS.galleryTitleMax);
  const imageUrl = clamp(input.imageUrl, VALIDATION_LIMITS.crestUrlMax);
  if (title.length < 2) throw new Error('Title must be at least 2 characters.');
  if (
    !imageUrl.startsWith('http://') &&
    !imageUrl.startsWith('https://') &&
    !imageUrl.startsWith('/src/assets/')
  ) {
    throw new Error('Please provide a valid https:// media link or upload a local file.');
  }

  const store = readStore();
  const next: GalleryItemRecord = {
    id,
    title,
    caption: clamp(input.caption, VALIDATION_LIMITS.galleryCaptionMax),
    category: input.category,
    imageUrl,
    mediaType: input.mediaType === 'video' ? 'video' : 'image',
    ...(input.album?.trim() ? { album: clamp(input.album, 80) } : {}),
    takenDate: clamp(input.takenDate, 20),
    visible: Boolean(input.visible),
  };

  const idx = store.gallery.findIndex((g) => g.id === id);
  if (idx >= 0) store.gallery[idx] = next;
  else store.gallery.push(next);
  writeStore(store);
  return id;
}

export async function deleteGalleryItem(id: string): Promise<void> {
  const store = readStore();
  store.gallery = store.gallery.filter((g) => g.id !== id);
  writeStore(store);
}

// Gallery Albums CRUD
export async function saveGalleryAlbum(
  input: Omit<GalleryAlbumRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('album');
  const name = clamp(input.name, 80);
  if (name.length < 2) throw new Error('Album name must be at least 2 characters.');

  const store = readStore();
  const previous = existingId ? store.albums.find((a) => a.id === existingId) : undefined;
  const next: GalleryAlbumRecord = {
    id,
    name,
    description: clamp(input.description || '', 240),
    visible: Boolean(input.visible),
  };

  const idx = store.albums.findIndex((a) => a.id === id);
  if (idx >= 0) store.albums[idx] = next;
  else store.albums.push(next);

  // If renamed, keep existing gallery items linked to the new album name
  if (previous && previous.name !== name) {
    store.gallery = store.gallery.map((g) =>
      g.album === previous.name ? { ...g, album: name } : g,
    );
  }
  writeStore(store);
  return id;
}

export async function deleteGalleryAlbum(id: string): Promise<void> {
  const store = readStore();
  const target = store.albums.find((a) => a.id === id);
  store.albums = store.albums.filter((a) => a.id !== id);
  if (target) {
    store.gallery = store.gallery.map((g) =>
      g.album === target.name ? { ...g, album: '' } : g,
    );
  }
  writeStore(store);
}

export async function loadStarterGallery(): Promise<void> {
  const store = readStore();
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
  writeStore(store);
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

  const store = readStore();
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
  writeStore(store);
  return id;
}

export async function deleteHistoryMilestone(id: string): Promise<void> {
  const store = readStore();
  store.history = store.history.filter((h) => h.id !== id);
  writeStore(store);
}

export async function loadStarterHistory(): Promise<void> {
  const store = readStore();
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
  writeStore(store);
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

  const store = readStore();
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
  writeStore(store);
  return id;
}

export async function deleteLeadershipMember(id: string): Promise<void> {
  const store = readStore();
  store.leadership = store.leadership.filter((m) => m.id !== id);
  writeStore(store);
}
