export interface TimestampLike {
  toMillis: () => number;
}

export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';
export type ExperienceLevel = 'beginner' | 'recreational' | 'competitive' | 'semi_pro';
export type TrialistStatus = 'new' | 'invited' | 'waitlisted' | 'declined' | 'promoted';
export type AvailabilityStatus = 'available' | 'injured' | 'unavailable';
export type DuesStatus = 'paid' | 'pending' | 'overdue';
export type FixtureType = 'match' | 'training';
export type HomeAway = 'home' | 'away' | 'neutral';
export type FixtureStatus = 'scheduled' | 'completed' | 'cancelled';
export type SponsorTier = 'principal' | 'kit' | 'community';
export type ChecklistCategory = 'governance' | 'facilities' | 'kit' | 'league' | 'community';
export type ChecklistPriority = 'high' | 'medium' | 'low';
export type ChecklistStatus = 'todo' | 'in_progress' | 'done';
export type TransactionKind = 'income' | 'expense';
export type TransactionCategory =
  | 'dues'
  | 'sponsorship'
  | 'fundraising'
  | 'pitch_hire'
  | 'kit_equipment'
  | 'league_fees'
  | 'referee'
  | 'other';
export type TransactionStatus = 'cleared' | 'pending';
export type AdminRole = 'founder' | 'coach' | 'treasurer';
export type GalleryCategory = 'matchday' | 'training' | 'kit' | 'grounds' | 'community';
export type HistoryCategory = 'founding' | 'matches' | 'squad' | 'community' | 'honors';
export type LeadershipGroup = 'executive' | 'staff';
export type StoreCategory = 'kits' | 'training' | 'accessories';
export type NewsCategory = 'match_report' | 'club_news' | 'trials' | 'community';

export const CLUB_ASSETS = {
  heroPitch: '/src/assets/images/zhar_hero_pitch_1798286503930.jpg',
  trainingSession: '/src/assets/images/zhar_training_session_1798286503269.jpg',
  sapphireKit: '/src/assets/images/zhar_sapphire_kit_1798286558844.jpg',
  homeGround: '/src/assets/images/zhar_home_ground_1798286507124.jpg',
  kitShowcase: '/src/assets/images/zhar_kit_showcase_1798286503323.jpg',
} as const;

export const VALIDATION_LIMITS = {
  emailRegex: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  idRegex: /^[a-zA-Z0-9_-]+$/,
  clubNameMax: 80,
  shortNameMax: 30,
  nicknameMax: 60,
  mottoMax: 80,
  cityMax: 80,
  homeGroundMax: 120,
  leagueMax: 100,
  taglineMax: 200,
  missionMax: 1000,
  trainingScheduleMax: 160,
  emailMax: 120,
  urlMax: 240,
  crestUrlMax: 300,
  trialBannerMax: 200,
  fullNameMax: 100,
  displayNameMax: 80,
  phoneMax: 40,
  notesMax: 500,
  shortNotesMax: 400,
  titleMax: 140,
  fixtureTitleMax: 120,
  opponentMax: 100,
  venueMax: 140,
  competitionMax: 80,
  ownerMax: 80,
  referenceMax: 120,
  sponsorNameMax: 100,
  contributionMax: 160,
  galleryTitleMax: 100,
  galleryCaptionMax: 300,
  groundAddressMax: 200,
  officeHoursMax: 160,
  historyDateLabelMax: 40,
  historyTitleMax: 120,
  historySummaryMax: 600,
  roleTitleMax: 80,
  bioMax: 400,
} as const;

export interface ClubProfile {
  name: string;
  shortName: string;
  nickname: string;
  motto: string;
  foundedYear: number;
  city: string;
  homeGround: string;
  league: string;
  tagline: string;
  mission: string;
  trainingSchedule: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  groundAddress: string;
  officeHours: string;
  crestUrl: string;
  showAboutTrainingImage?: boolean;
  showAboutKitImage?: boolean;
  trialsOpen: boolean;
  trialBannerText: string;
  instagramUrl: string;
  facebookUrl: string;
  xUrl: string;
  tiktokUrl: string;
  updatedAt?: TimestampLike;
}

export const DEFAULT_CLUB_PROFILE: ClubProfile = {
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
  contactPhone: '+263 782 320 633',
  whatsappNumber: '+263 782 320 633',
  groundAddress: '',
  officeHours: 'Mon – Fri · 09:00 – 18:00',
  crestUrl: '',
  showAboutTrainingImage: true,
  showAboutKitImage: true,
  trialsOpen: true,
  trialBannerText: 'Open trials for our founding 2026 squad are now accepting registrations across all positions.',
  instagramUrl: '',
  facebookUrl: '',
  xUrl: '',
  tiktokUrl: '',
};

export interface AdminUserRecord {
  id: string;
  email: string;
  displayName: string;
  role: AdminRole;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface FixtureRecord {
  id: string;
  type: FixtureType;
  title: string;
  opponent: string;
  competition: string;
  dateTime: string;
  venue: string;
  homeAway: HomeAway;
  status: FixtureStatus;
  homeScore?: number;
  awayScore?: number;
  published: boolean;
  notes: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface SponsorRecord {
  id: string;
  name: string;
  tier: SponsorTier;
  websiteUrl: string;
  contribution: string;
  visible: boolean;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface SquadPublicRecord {
  id: string;
  displayName: string;
  position: Position;
  jerseyNumber: number;
  isCaptain: boolean;
  photoUrl?: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface PlayerPrivateRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  position: Position;
  jerseyNumber: number;
  isCaptain: boolean;
  availability: AvailabilityStatus;
  duesStatus: DuesStatus;
  emergencyContact: string;
  publicDocId?: string;
  photoUrl?: string;
  notes: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface TrialistRecord {
  id: string;
  fullName: string;
  age?: number;
  email: string;
  phone: string;
  preferredPosition: Position;
  experienceLevel: ExperienceLevel;
  availabilityNotes: string;
  source?: 'whatsapp' | 'web';
  status: TrialistStatus;
  adminNotes: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface ChecklistItemRecord {
  id: string;
  title: string;
  category: ChecklistCategory;
  priority: ChecklistPriority;
  owner: string;
  dueDate: string;
  status: ChecklistStatus;
  notes: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface TransactionRecord {
  id: string;
  title: string;
  kind: TransactionKind;
  category: TransactionCategory;
  amount: number;
  date: string;
  status: TransactionStatus;
  reference: string;
  notes: string;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export const POSITION_LABELS: Record<Position, string> = {
  GK: 'Goalkeeper',
  DEF: 'Defender',
  MID: 'Midfielder',
  FWD: 'Forward',
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  beginner: 'Beginner',
  recreational: 'Recreational',
  competitive: 'Competitive Amateur',
  semi_pro: 'Semi-Pro / Academy',
};

export const TRIALIST_STATUS_LABELS: Record<TrialistStatus, string> = {
  new: 'New',
  invited: 'Invited',
  waitlisted: 'Waitlisted',
  declined: 'Declined',
  promoted: 'Promoted',
};

export const CHECKLIST_CATEGORY_LABELS: Record<ChecklistCategory, string> = {
  governance: 'Governance & Legal',
  facilities: 'Pitch & Facilities',
  kit: 'Coaching & Kit',
  league: 'League & Affiliation',
  community: 'Community & Sponsors',
};

export const TRANSACTION_CATEGORY_LABELS: Record<TransactionCategory, string> = {
  dues: 'Player Dues',
  sponsorship: 'Sponsorship',
  fundraising: 'Fundraising',
  pitch_hire: 'Pitch Hire',
  kit_equipment: 'Kit & Equipment',
  league_fees: 'League Fees',
  referee: 'Referee Fees',
  other: 'Other',
};

export const SPONSOR_TIER_LABELS: Record<SponsorTier, string> = {
  principal: 'Principal Partner',
  kit: 'Kit Sponsor',
  community: 'Community Partner',
};

export interface GalleryItemRecord {
  id: string;
  title: string;
  caption: string;
  category: GalleryCategory;
  imageUrl: string;
  mediaType?: 'image' | 'video';
  album?: string;
  takenDate: string;
  visible: boolean;
  isLocalOnly?: boolean;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export interface GalleryAlbumRecord {
  id: string;
  name: string;
  description: string;
  visible: boolean;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export const GALLERY_CATEGORY_LABELS: Record<GalleryCategory, string> = {
  matchday: 'Matchday',
  training: 'Training',
  kit: 'Kit & Club',
  grounds: 'Grounds',
  community: 'Community',
};

export const STARTER_GALLERY_ITEMS: Array<{
  title: string;
  caption: string;
  category: GalleryCategory;
  imageUrl: string;
  takenDate: string;
}> = [
  {
    title: 'Morning pitch inspection',
    caption: 'Crisp touchlines and morning sun across the home turf ahead of training.',
    category: 'grounds',
    imageUrl: CLUB_ASSETS.heroPitch,
    takenDate: '2026-12-20',
  },
  {
    title: 'Passing rhythm drill',
    caption: 'First-touch passing triangles and movement off the ball during morning prep.',
    category: 'training',
    imageUrl: CLUB_ASSETS.trainingSession,
    takenDate: '2026-12-18',
  },
  {
    title: 'Sapphire & gold first kit',
    caption: 'The founding season colors of The Sapphire Pride: royal sapphire blue and heritage gold.',
    category: 'kit',
    imageUrl: CLUB_ASSETS.sapphireKit,
    takenDate: '2026-12-15',
  },
  {
    title: 'Home ground stand',
    caption: 'Spectator canopy and newly marked pitch ready for opening fixtures.',
    category: 'grounds',
    imageUrl: CLUB_ASSETS.homeGround,
    takenDate: '2026-12-12',
  },
];

export interface HistoryMilestoneRecord {
  id: string;
  year: number;
  dateLabel: string;
  title: string;
  category: HistoryCategory;
  summary: string;
  visible: boolean;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export const HISTORY_CATEGORY_LABELS: Record<HistoryCategory, string> = {
  founding: 'Founding',
  matches: 'Matches',
  squad: 'Squad',
  community: 'Community',
  honors: 'Honors',
};

export interface LeadershipMemberRecord {
  id: string;
  fullName: string;
  roleTitle: string;
  group: LeadershipGroup;
  bio: string;
  photoUrl: string;
  sortOrder: number;
  visible: boolean;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export const LEADERSHIP_GROUP_LABELS: Record<LeadershipGroup, string> = {
  executive: 'Executive Member',
  staff: 'Club Staff',
};

export const LEADERSHIP_ROLE_SUGGESTIONS: Record<LeadershipGroup, string[]> = {
  executive: [
    'Chairperson',
    'Vice Chairperson',
    'Club Secretary',
    'Treasurer',
    'Welfare Officer',
    'Committee Member',
  ],
  staff: [
    'Head Coach',
    'Assistant Coach',
    'Goalkeeping Coach',
    'Team Manager',
    'Kit Manager',
    'Physiotherapist',
  ],
};

export const STARTER_HISTORY_MILESTONES: Array<{
  year: number;
  dateLabel: string;
  title: string;
  category: HistoryCategory;
  summary: string;
}> = [
  {
    year: 2026,
    dateLabel: 'Est. 2026',
    title: 'Zhar Football Club is founded',
    category: 'founding',
    summary:
      'Born from a vision to unite ambitious local footballers under one disciplined, community-rooted banner guided by the motto Arte et Labore — by skill and hard work.',
  },
  {
    year: 2026,
    dateLabel: '2026 · Club Crest',
    title: 'The Sapphire Pride identity established',
    category: 'founding',
    summary:
      'The royal sapphire lion, twin torches, gold laurel crown, and founding banner Est. 2026 were adopted as the enduring emblem and colors of Zhar FC.',
  },
  {
    year: 2026,
    dateLabel: '2026 · First Call',
    title: 'Founding squad trials opened',
    category: 'squad',
    summary:
      'Public trial registrations launched across goalkeepers, defenders, midfielders, and forwards to assemble the club’s inaugural competitive roster.',
  },
  {
    year: 2026,
    dateLabel: '2026 · Operations Hub',
    title: 'Digital club house launched',
    category: 'community',
    summary:
      'Zhar FC introduced its official public website and transparent operations hub to connect players, coaching staff, and local partners from day one.',
  },
];

// Strictly <= 10 starter items for one-click founding roadmap seeding
export const STARTER_ROADMAP_ITEMS: Array<{
  title: string;
  category: ChecklistCategory;
  priority: ChecklistPriority;
  owner: string;
  dueDate: string;
  notes: string;
}> = [
  {
    title: 'Draft club constitution and committee roles',
    category: 'governance',
    priority: 'high',
    owner: 'Founder',
    dueDate: '2027-01-15',
    notes: 'Define Chairperson, Secretary, Treasurer, and Club Welfare Officer responsibilities.',
  },
  {
    title: 'Open dedicated Zhar FC club bank account',
    category: 'governance',
    priority: 'high',
    owner: 'Treasurer',
    dueDate: '2027-01-22',
    notes: 'Require dual signatories for transparent handling of player dues and sponsorships.',
  },
  {
    title: 'Arrange public liability and player insurance',
    category: 'governance',
    priority: 'high',
    owner: 'Secretary',
    dueDate: '2027-02-01',
    notes: 'Confirm coverage for training sessions, friendlies, and competitive league matches.',
  },
  {
    title: 'Secure home pitch and training ground slots',
    category: 'facilities',
    priority: 'high',
    owner: 'Founder',
    dueDate: '2027-01-30',
    notes: 'Book 2 evening training slots weekly plus weekend matchday pitch availability.',
  },
  {
    title: 'Order royal sapphire & gold match kits and training gear',
    category: 'kit',
    priority: 'medium',
    owner: 'Kit Manager',
    dueDate: '2027-02-15',
    notes: '18 outfield jerseys, 2 GK kits, bibs, cones, match balls, and first aid bag.',
  },
  {
    title: 'Appoint head coach and confirm safeguarding certs',
    category: 'kit',
    priority: 'high',
    owner: 'Founder',
    dueDate: '2027-02-05',
    notes: 'Ensure emergency first aid and coaching credentials are filed before trials.',
  },
  {
    title: 'Register Zhar FC with local Football Association & league',
    category: 'league',
    priority: 'high',
    owner: 'Secretary',
    dueDate: '2027-02-20',
    notes: 'Submit club affiliation, crest, kit colors, and founding squad entry fee.',
  },
  {
    title: 'Host open founding squad trial sessions',
    category: 'league',
    priority: 'high',
    owner: 'Head Coach',
    dueDate: '2027-02-12',
    notes: 'Review incoming applications from the public site and send invite times.',
  },
  {
    title: 'Pitch local businesses for kit and community sponsorships',
    category: 'community',
    priority: 'medium',
    owner: 'Founder',
    dueDate: '2027-02-10',
    notes: 'Create a one-page sponsor deck covering shirt front, warm-up tops, and website listing.',
  },
  {
    title: 'Set seasonal player dues schedule and launch date',
    category: 'community',
    priority: 'medium',
    owner: 'Treasurer',
    dueDate: '2027-02-08',
    notes: 'Communicate monthly or per-season fee breakdown transparently in the squad welcome pack.',
  },
];

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatFixtureDate(isoString: string): string {
  if (!isoString) return 'Date TBA';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatFixtureTime(isoString: string): string {
  if (!isoString) return '';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function sanitizeIdSegment(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${random}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface StoreProductRecord {
  id: string;
  name: string;
  category: StoreCategory;
  price: number;
  sizes: string[];
  description: string;
  imageUrl: string;
  inStock: boolean;
  visible: boolean;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export const STORE_CATEGORY_LABELS: Record<StoreCategory, string> = {
  kits: 'Match Kits',
  training: 'Training',
  accessories: 'Accessories',
};

export const STARTER_STORE_PRODUCTS: Array<Omit<StoreProductRecord, 'id' | 'createdAt' | 'updatedAt'>> = [
  {
    name: '2026 Home Match Shirt',
    category: 'kits',
    price: 35,
    sizes: ['S', 'M', 'L', 'XL'],
    description: 'Royal sapphire blue match jersey with heritage gold trim and breathable athletic knit.',
    imageUrl: CLUB_ASSETS.sapphireKit,
    inStock: true,
    visible: true,
  },
  {
    name: 'Supporter Edition Kit',
    category: 'kits',
    price: 28,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    description: 'Relaxed everyday cut featuring the founding Zhar FC colors for matchday support.',
    imageUrl: CLUB_ASSETS.kitShowcase,
    inStock: true,
    visible: true,
  },
  {
    name: 'Morning Training Top',
    category: 'training',
    price: 22,
    sizes: ['S', 'M', 'L', 'XL'],
    description: 'Lightweight moisture-wicking session shirt built for high-tempo drills.',
    imageUrl: CLUB_ASSETS.trainingSession,
    inStock: true,
    visible: true,
  },
  {
    name: 'Matchday Club Scarf',
    category: 'accessories',
    price: 15,
    sizes: ['One Size'],
    description: 'Woven royal sapphire and heritage gold supporter scarf for home and away fixtures.',
    imageUrl: CLUB_ASSETS.heroPitch,
    inStock: true,
    visible: true,
  },
];

export interface NewsArticleRecord {
  id: string;
  title: string;
  category: NewsCategory;
  publishedDate: string;
  author: string;
  summary: string;
  body: string;
  imageUrl: string;
  videoUrl?: string;
  featured: boolean;
  visible: boolean;
  createdAt?: TimestampLike;
  updatedAt?: TimestampLike;
}

export function getYouTubeEmbedUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0];
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      }
    }
    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return null;
    return `https://www.youtube.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

export function isDirectVideoUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  if (rawUrl.startsWith('blob:') || rawUrl.startsWith('data:video/')) return true;
  return /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(rawUrl.trim());
}

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  match_report: 'Match Reports',
  club_news: 'Club News',
  trials: 'Trials',
  community: 'Community',
};

export const STARTER_NEWS_ARTICLES: Array<Omit<NewsArticleRecord, 'id' | 'createdAt' | 'updatedAt'>> = [
  {
    title: 'Founding 2026 squad trials now open across all positions',
    category: 'trials',
    publishedDate: '2026-12-22',
    author: 'Zhar FC Coaching Staff',
    summary:
      'Goalkeepers, defenders, midfielders, and forwards are invited to register online and book their trial session via WhatsApp.',
    body:
      'Zhar Football Club has officially opened registration for the founding 2026 squad.\n\nWe are looking for committed, disciplined players who take pride in preparation and teamwork. Every position is open and every roster spot is earned on the pitch during structured evaluation sessions.\n\nTo register, head to the Trials section on the home page, fill in your name, age, preferred position, and phone number, and send your pre-filled message directly to the club on WhatsApp. Trial times and ground details will be confirmed once your registration is received.',
    imageUrl: CLUB_ASSETS.trainingSession,
    featured: true,
    visible: true,
  },
  {
    title: 'Introducing the royal sapphire and heritage gold home strip',
    category: 'club_news',
    publishedDate: '2026-12-18',
    author: 'Club Committee',
    summary:
      'Our founding season kit pairs royal sapphire blue with gold trim, reflecting the club motto Arte et Labore.',
    body:
      'The Sapphire Pride will step onto the pitch for the first time in royal sapphire blue shirts accented with heritage gold trim.\n\nInspired by the club crest, the kit was designed for breathability, durability, and unmistakable presence on matchdays. Supporter shirts, training tops, and matchday scarves are now available to order directly through the Zhar FC Club Store.',
    imageUrl: CLUB_ASSETS.sapphireKit,
    featured: false,
    visible: true,
  },
  {
    title: 'Morning training rhythm sets the tone for pre-season',
    category: 'match_report',
    publishedDate: '2026-12-14',
    author: 'Head Coach',
    summary:
      'High-tempo passing drills and positional sharpness headline our early founding season preparations.',
    body:
      'Early sessions have focused on building a shared footballing identity: clean first touches, fast ball circulation, and compact defensive shape.\n\nPlayers have responded positively to the structured Tuesday and Thursday evening schedule. Friendly fixtures will be posted to the Fixtures & Results section as soon as kick-off times and venues are finalized.',
    imageUrl: CLUB_ASSETS.heroPitch,
    featured: false,
    visible: true,
  },
  {
    title: 'Local businesses invited to partner with Zhar FC',
    category: 'community',
    publishedDate: '2026-12-10',
    author: 'Executive Committee',
    summary:
      'From kit sponsorships to community support, partners help build a transparent grassroots club from day one.',
    body:
      'Building a lasting football club takes more than eleven players on the grass. Zhar FC welcomes conversations with local businesses and community leaders interested in supporting kit costs, training equipment, and matchday operations.\n\nPartners are recognized on our website and matchday announcements. Reach out via the Contact section or WhatsApp to request a simple partnership overview.',
    imageUrl: CLUB_ASSETS.homeGround,
    featured: false,
    visible: true,
  },
];


