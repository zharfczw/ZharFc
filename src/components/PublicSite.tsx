import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Check, CheckCircle2, ChevronLeft, ChevronRight, Download, ExternalLink, Menu, MessageCircle, Share2, X } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import { GalleryMediaThumb, VideoPlayer } from './MediaRenderer';
import { submitTrialRegistration } from '../lib/data';
import {
  canDownloadUrl,
  downloadMediaFile,
  shareContent,
  shareViaWhatsapp,
} from '../lib/shareDownload';
import {
  CLUB_ASSETS,
  formatFixtureDate,
  formatFixtureTime,
  GALLERY_CATEGORY_LABELS,
  getYouTubeEmbedUrl,
  isDirectVideoUrl,
  LEADERSHIP_GROUP_LABELS,
  NEWS_CATEGORY_LABELS,
  POSITION_LABELS,
  SPONSOR_TIER_LABELS,
  STARTER_GALLERY_ITEMS,
  STARTER_NEWS_ARTICLES,
  VALIDATION_LIMITS,
  type ClubProfile,
  type FixtureRecord,
  type GalleryAlbumRecord,
  type GalleryCategory,
  type GalleryItemRecord,
  type LeadershipGroup,
  type LeadershipMemberRecord,
  type NewsArticleRecord,
  type Position,
  type SponsorRecord,
  type SquadPublicRecord,
} from '../lib/types';

interface PublicSiteProps {
  profile: ClubProfile;
  localCrestUrl: string;
  localAboutPhotos: Record<string, string>;
  fixtures: FixtureRecord[];
  sponsors: SponsorRecord[];
  squad: SquadPublicRecord[];
  localSquadPhotos: Record<string, string>;
  leadership: LeadershipMemberRecord[];
  localLeadershipPhotos: Record<string, string>;
  gallery: GalleryItemRecord[];
  albums?: GalleryAlbumRecord[];
  news?: NewsArticleRecord[];
  loading: boolean;
  onOpenHistory: () => void;
  onOpenNews: () => void;
  onOpenStore: () => void;
  onOpenAdmin: () => void;
}

type ScheduleFilter = 'upcoming' | 'training' | 'results';
type SquadFilter = 'ALL' | Position;
type GalleryFilter = 'ALL' | GalleryCategory;
type LeadershipFilter = 'ALL' | LeadershipGroup;

function getMemberInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'ZF'
  );
}

export function PublicSite({
  profile,
  localCrestUrl,
  localAboutPhotos,
  fixtures,
  sponsors,
  squad,
  localSquadPhotos,
  leadership,
  localLeadershipPhotos,
  gallery,
  albums = [],
  news = [],
  loading,
  onOpenHistory,
  onOpenNews,
  onOpenStore,
  onOpenAdmin,
}: PublicSiteProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [headlineIndex, setHeadlineIndex] = useState(0);
  const [headlinePaused, setHeadlinePaused] = useState(false);
  const [scheduleFilter, setScheduleFilter] = useState<ScheduleFilter>('upcoming');
  const [squadFilter, setSquadFilter] = useState<SquadFilter>('ALL');
  const [leadershipFilter, setLeadershipFilter] = useState<LeadershipFilter>('ALL');
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('ALL');
  const [albumFilter, setAlbumFilter] = useState<string>('ALL');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxFeedback, setLightboxFeedback] = useState<'copied' | 'saved' | 'opened' | null>(null);

  function showLightboxFeedback(kind: 'copied' | 'saved' | 'opened') {
    setLightboxFeedback(kind);
    window.setTimeout(() => {
      setLightboxFeedback((prev) => (prev === kind ? null : prev));
    }, 2000);
  }

  // WhatsApp trial registration state
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredPosition, setPreferredPosition] = useState<Position>('MID');
  const [trialNote, setTrialNote] = useState('');
  const [formError, setFormError] = useState('');
  const [submittedTrial, setSubmittedTrial] = useState<{
    name: string;
    age: string;
    phone: string;
    position: Position;
    whatsappUrl: string;
  } | null>(null);

  const filteredFixtures = useMemo(() => {
    if (scheduleFilter === 'training') {
      return fixtures.filter((f) => f.type === 'training' && f.status !== 'cancelled');
    }
    if (scheduleFilter === 'results') {
      return fixtures
        .filter((f) => f.type === 'match' && f.status === 'completed')
        .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
    }
    return fixtures.filter((f) => f.status === 'scheduled');
  }, [fixtures, scheduleFilter]);

  const filteredSquad = useMemo(() => {
    if (squadFilter === 'ALL') return squad;
    return squad.filter((player) => player.position === squadFilter);
  }, [squad, squadFilter]);

  const executiveMembers = useMemo(
    () => leadership.filter((m) => m.group === 'executive'),
    [leadership],
  );
  const staffMembers = useMemo(
    () => leadership.filter((m) => m.group === 'staff'),
    [leadership],
  );
  const filteredLeadership = useMemo(() => {
    if (leadershipFilter === 'ALL') return leadership;
    return leadership.filter((m) => m.group === leadershipFilter);
  }, [leadership, leadershipFilter]);

  const effectiveGallery = useMemo<GalleryItemRecord[]>(() => {
    if (gallery.length > 0) return gallery;
    return STARTER_GALLERY_ITEMS.map((item, idx) => ({
      id: `default_${idx + 1}`,
      title: item.title,
      caption: item.caption,
      category: item.category,
      imageUrl: item.imageUrl,
      takenDate: item.takenDate,
      visible: true,
    }));
  }, [gallery]);

  const filteredGallery = useMemo(() => {
    return effectiveGallery.filter((item) => {
      const catOk = galleryFilter === 'ALL' || item.category === galleryFilter;
      const albumOk = albumFilter === 'ALL' || item.album === albumFilter;
      return catOk && albumOk;
    });
  }, [effectiveGallery, galleryFilter, albumFilter]);

  const activeAlbumRecord = useMemo(
    () => (albumFilter === 'ALL' ? null : albums.find((a) => a.name === albumFilter) ?? null),
    [albums, albumFilter],
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filteredGallery.length,
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + filteredGallery.length) % filteredGallery.length,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredGallery.length]);

  const headlineItems = useMemo(() => {
    const source = news.length > 0 ? news : STARTER_NEWS_ARTICLES.map((item, idx) => ({ id: `h_${idx}`, ...item }));
    return source.slice(0, 6);
  }, [news]);

  useEffect(() => {
    if (headlineItems.length <= 1 || headlinePaused) return;
    const timer = window.setInterval(() => {
      setHeadlineIndex((prev) => (prev + 1) % headlineItems.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [headlineItems.length, headlinePaused]);

  const currentHeadline = headlineItems.length > 0 ? headlineItems[headlineIndex % headlineItems.length] : null;

  const crestSrc = localCrestUrl || profile.crestUrl;
  const trialWhatsappDigits = (profile.whatsappNumber || '+263 782 320 633').replace(/\D/g, '') || '263782320633';

  function buildTrialWhatsappUrl(
    name: string,
    playerAge: string,
    pos: Position,
    playerPhone: string,
    note: string,
  ): string {
    const lines = [
      `Hi ${profile.shortName || 'Zhar FC'}! I would like to register for trials.`,
      `Name: ${name}`,
      `Age: ${playerAge}`,
      `Position: ${POSITION_LABELS[pos]} (${pos})`,
      `Phone: ${playerPhone}`,
    ];
    if (note) {
      lines.push(`Notes: ${note}`);
    }
    const encoded = encodeURIComponent(lines.join('\n'));
    return `https://wa.me/${trialWhatsappDigits}?text=${encoded}`;
  }

  function handleTrialSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');

    const cleanName = fullName.trim();
    const numericAge = Number(age);
    const cleanPhone = phone.trim();
    const cleanNote = trialNote.trim();

    if (cleanName.length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!age.trim() || !Number.isFinite(numericAge) || numericAge < 8 || numericAge > 70) {
      setFormError('Please enter a valid age.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 6) {
      setFormError('Please enter a valid phone number.');
      return;
    }

    const cleanAge = String(Math.round(numericAge));
    const whatsappUrl = buildTrialWhatsappUrl(
      cleanName,
      cleanAge,
      preferredPosition,
      cleanPhone,
      cleanNote,
    );

    setSubmittedTrial({
      name: cleanName,
      age: cleanAge,
      phone: cleanPhone,
      position: preferredPosition,
      whatsappUrl,
    });

    // Save locally so it also shows in Admin Hub -> Squad & Trialists on this browser
    void submitTrialRegistration({
      fullName: cleanName,
      age: Math.round(numericAge),
      phone: cleanPhone,
      preferredPosition,
      availabilityNotes: cleanNote,
    }).catch((err) => console.error('Could not save trialist locally:', err));

    // Open WhatsApp synchronously within the user gesture (avoids window.open inside iframes)
    const link = document.createElement('a');
    link.href = whatsappUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar — Strict 3-zone contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-sapphire-900 whitespace-nowrap shrink-0"
          >
            {profile.shortName || 'Zhar FC'}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#fixtures" className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0">
              Fixtures
            </a>
            <a href="#squad" className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0">
              Squad
            </a>
            <a href="#gallery" className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0">
              Gallery
            </a>
            <button
              type="button"
              onClick={onOpenNews}
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              News
            </button>
            <button
              type="button"
              onClick={onOpenStore}
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              Store
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              History
            </button>
            <a href="#contact" className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#trials"
              className="hidden sm:inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Register for Trials
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 text-slate-700 hover:text-slate-900 rounded-lg border border-slate-200"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-6 py-4 flex flex-col gap-3">
            <a
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-slate-700"
            >
              About
            </a>
            <a
              href="#fixtures"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-slate-700"
            >
              Fixtures
            </a>
            <a
              href="#squad"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-slate-700"
            >
              Squad
            </a>
            <a
              href="#leadership"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-slate-700"
            >
              Executive &amp; Staff
            </a>
            <a
              href="#gallery"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-slate-700"
            >
              Gallery
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenNews();
              }}
              className="py-1.5 text-left text-sm font-medium text-slate-700"
            >
              Club News
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenStore();
              }}
              className="py-1.5 text-left text-sm font-medium text-slate-700"
            >
              Club Store
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenHistory();
              }}
              className="py-1.5 text-left text-sm font-medium text-slate-700"
            >
              History &amp; Achievements
            </button>
            <a
              href="#contact"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-sm font-medium text-slate-700"
            >
              Contact
            </a>
            <a
              href="#trials"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium text-white bg-sapphire-700 rounded-lg"
            >
              Register for Trials
            </a>
          </div>
        )}
      </header>

      <main id="top">
        {/* Headlines Slide Strip */}
        {currentHeadline && (
          <div
            onMouseEnter={() => setHeadlinePaused(true)}
            onMouseLeave={() => setHeadlinePaused(false)}
            className="bg-sapphire-950 text-white border-b border-sapphire-900"
          >
            <div className="max-w-6xl mx-auto px-6 py-2.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gold-300 shrink-0">
                  Headlines
                </span>
                <span className="text-white/25 hidden sm:inline shrink-0" aria-hidden="true">|</span>
                <button
                  type="button"
                  onClick={onOpenNews}
                  className="text-xs sm:text-sm text-white/95 hover:text-gold-200 transition-colors truncate text-left"
                >
                  <span className="hidden md:inline text-slate-300 mr-2">
                    {NEWS_CATEGORY_LABELS[currentHeadline.category]} ·
                  </span>
                  <span className="font-medium">{currentHeadline.title}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {headlineItems.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Previous headline"
                      onClick={() =>
                        setHeadlineIndex(
                          (prev) => (prev - 1 + headlineItems.length) % headlineItems.length,
                        )
                      }
                      className="w-6 h-6 rounded hover:bg-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next headline"
                      onClick={() =>
                        setHeadlineIndex((prev) => (prev + 1) % headlineItems.length)
                      }
                      className="w-6 h-6 rounded hover:bg-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={onOpenNews}
                  className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-gold-300 hover:text-gold-200 whitespace-nowrap ml-1"
                >
                  <span>All news</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-6 pt-12 pb-10 lg:pt-16 lg:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-20 h-20 rounded-xl bg-white border border-slate-200 p-1.5 flex items-center justify-center shrink-0">
                    <ImageWithFallback
                      src={crestSrc}
                      alt={`${profile.name} crest`}
                      className="w-full h-full object-contain"
                      fallbackLabel="ZFC"
                      variant="crest"
                    />
                  </div>
                  <div className="text-sm text-slate-600 leading-snug">
                    <p className="font-display font-semibold text-slate-900">{profile.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{profile.nickname || 'The Sapphire Pride'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Est. {profile.foundedYear}</span>
                    </p>
                  </div>
                </div>

                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.08] [text-wrap:balance]">
                  {profile.motto ? `${profile.motto}.` : 'Arte et Labore.'} Built for competitive grassroots football.
                </h1>

                <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
                  {profile.tagline}
                </p>

                {profile.trialsOpen && profile.trialBannerText && (
                  <p className="mt-4 text-sm text-sapphire-800 font-medium leading-relaxed max-w-xl">
                    {profile.trialBannerText}
                  </p>
                )}
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-5">
                <a
                  href="#trials"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{profile.trialsOpen ? 'Register for Trials' : 'Join Waitlist Info'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href="#fixtures"
                  className="text-sm font-medium text-slate-700 hover:text-sapphire-800 underline underline-offset-4 decoration-slate-300 hover:decoration-sapphire-700 transition-colors whitespace-nowrap shrink-0"
                >
                  View Match Schedule
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <ImageWithFallback
                  src={CLUB_ASSETS.heroPitch}
                  alt="Sunlit home soccer pitch with crisp white touchlines and club pavilion"
                  className="w-full h-full object-cover"
                  fallbackLabel="Zhar FC Home Pitch"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column Club Snapshot Strip */}
          <div className="mt-10 border-y border-slate-200 py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-slate-500">Founded</p>
              <p className="mt-1 font-display text-lg font-semibold text-slate-900 tabular-nums">
                {profile.foundedYear}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Competition</p>
              <p className="mt-1 font-display text-base font-semibold text-slate-900 truncate">
                {profile.league || 'Regional League'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Home Ground</p>
              <p className="mt-1 font-display text-base font-semibold text-slate-900 truncate">
                {profile.homeGround || 'TBA'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Training Schedule</p>
              <p className="mt-1 font-display text-base font-semibold text-slate-900 truncate tabular-nums">
                {profile.trainingSchedule || 'Schedule TBA'}
              </p>
            </div>
          </div>
        </section>

        {/* Fixtures & Training */}
        <section id="fixtures" className="max-w-6xl mx-auto px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-medium text-sapphire-700 mb-1.5">Match Calendar</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Fixtures and training sessions
              </h2>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
              {(
                [
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'training', label: 'Training' },
                  { id: 'results', label: 'Results' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScheduleFilter(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    scheduleFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200">
            {loading ? (
              <div className="divide-y divide-slate-200">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="py-5 flex items-center justify-between gap-4 animate-pulse">
                    <div className="h-4 w-36 bg-slate-100 rounded" />
                    <div className="h-4 w-56 bg-slate-100 rounded" />
                    <div className="h-4 w-28 bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
            ) : filteredFixtures.length === 0 ? (
              <div className="py-12 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-display text-base font-semibold text-slate-900">
                    {scheduleFilter === 'results'
                      ? 'No completed match results yet.'
                      : scheduleFilter === 'training'
                        ? 'Training sessions will be posted here.'
                        : 'Opening season fixtures coming soon.'}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Check back once the founding schedule is finalized, or register for trials to get session alerts.
                  </p>
                </div>
                <a
                  href="#trials"
                  className="text-sm font-medium text-sapphire-700 hover:text-sapphire-900 underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  Register interest
                </a>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border-b border-slate-200">
                {filteredFixtures.map((fixture) => {
                  const hasScore =
                    fixture.status === 'completed' &&
                    typeof fixture.homeScore === 'number' &&
                    typeof fixture.awayScore === 'number';
                  return (
                    <div
                      key={fixture.id}
                      className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center hover:bg-slate-50/70 transition-colors px-2 -mx-2 rounded-lg"
                    >
                      <div className="md:col-span-3">
                        <p className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                          {formatFixtureDate(fixture.dateTime)}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums flex items-center gap-1.5">
                          <span>{formatFixtureTime(fixture.dateTime) || 'TBA'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{fixture.type === 'training' ? 'Training' : fixture.homeAway === 'home' ? 'Home' : fixture.homeAway === 'away' ? 'Away' : 'Neutral'}</span>
                        </p>
                      </div>

                      <div className="md:col-span-5">
                        <p className="font-display text-base font-semibold text-slate-900">
                          {fixture.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                          <span>{fixture.venue}</span>
                          {fixture.competition && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{fixture.competition}</span>
                            </>
                          )}
                        </p>
                      </div>

                      <div className="md:col-span-4 md:text-right">
                        {hasScore ? (
                          <span className="font-mono text-lg font-semibold text-sapphire-900 tabular-nums">
                            {fixture.homeScore} – {fixture.awayScore}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-600">
                            {fixture.status === 'cancelled'
                              ? 'Cancelled'
                              : fixture.type === 'training'
                                ? 'Open squad session'
                                : 'Scheduled'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Club Identity & Story Bento */}
        <section id="about" className="bg-slate-50 border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-6 py-16 lg:py-20">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-medium text-sapphire-700 mb-1.5">About the Club</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Starting a football club built on craft, consistency, and accountability
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                {profile.showAboutTrainingImage !== false && (
                  <div className="aspect-[16/9] w-full bg-slate-100 overflow-hidden">
                    <ImageWithFallback
                      src={localAboutPhotos.training || CLUB_ASSETS.trainingSession}
                      alt="Zhar FC players training with passing drills in morning light"
                      className="w-full h-full object-cover"
                      fallbackLabel="Squad Training"
                    />
                  </div>
                )}
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                  <p className="text-base text-slate-700 leading-relaxed max-w-[68ch]">
                    {profile.mission}
                  </p>
                  <p className="mt-5 text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    <span>{profile.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{profile.motto}</span>
                    <span aria-hidden="true">·</span>
                    <span>{profile.city}</span>
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                {profile.showAboutKitImage !== false && (
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <ImageWithFallback
                      src={localAboutPhotos.kit || CLUB_ASSETS.sapphireKit}
                      alt="Royal sapphire blue and gold soccer jersey beside a classic football"
                      className="w-full h-full object-cover"
                      fallbackLabel="Sapphire & Gold Kit"
                    />
                  </div>
                )}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      The Sapphire Pride
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      Royal sapphire blue paired with heritage gold trim reflects the club crest — honoring resilience, ambition, and disciplined team play.
                    </p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-sapphire-700 border border-sapphire-900/20" aria-hidden="true" />
                      Royal Sapphire
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-gold-500 border border-gold-700/20" aria-hidden="true" />
                      Heritage Gold
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-12 pt-10 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  01. Discipline and preparation
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Structured weekly training sessions, clear matchday expectations, and coaches focused on measurable improvement across every line.
                </p>
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  02. Open pathway to the squad
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Every founding squad place is earned on the pitch. Prospective players register directly online and receive a scheduled trial slot.
                </p>
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  03. Transparent club operations
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  From dues tracking to kit orders and pitch bookings, club records stay organized and accountable as Zhar FC grows season by season.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Public Squad Directory (Non-PII) */}
        <section id="squad" className="max-w-6xl mx-auto px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-medium text-sapphire-700 mb-1.5">First Team</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Founding squad roster
              </h2>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto self-start sm:self-auto">
              {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setSquadFilter(pos)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    squadFilter === pos
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pos === 'ALL' ? 'All' : pos}
                </button>
              ))}
            </div>
          </div>

          {filteredSquad.length === 0 ? (
            <div className="border-y border-slate-200 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-display text-base font-semibold text-slate-900">
                  {squad.length === 0
                    ? 'Our founding squad is actively recruiting.'
                    : 'No players listed in this position yet.'}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Accepted trialists are published to this roster as soon as shirt numbers are confirmed.
                </p>
              </div>
              <a
                href="#trials"
                className="text-sm font-medium text-sapphire-700 hover:text-sapphire-900 underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Apply for a trial
              </a>
            </div>
          ) : (
            <div className="overflow-x-auto border-y border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 pr-4 w-20">No.</th>
                    <th className="py-3 px-4">Player</th>
                    <th className="py-3 px-4">Position</th>
                    <th className="py-3 pl-4 text-right">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredSquad.map((player) => {
                    const photoSrc = localSquadPhotos[player.id] || player.photoUrl;
                    return (
                      <tr key={player.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 pr-4 font-mono font-semibold text-sapphire-800 tabular-nums">
                          {String(player.jerseyNumber).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          <div className="flex items-center gap-3">
                            {photoSrc ? (
                              <img
                                src={photoSrc}
                                alt={player.displayName}
                                className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-sapphire-50 text-sapphire-800 border border-sapphire-200 flex items-center justify-center font-display text-xs font-bold shrink-0">
                                {getMemberInitials(player.displayName)}
                              </div>
                            )}
                            <span>{player.displayName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{POSITION_LABELS[player.position]}</td>
                        <td className="py-3 pl-4 text-right text-xs font-medium text-slate-500">
                          {player.isCaptain ? 'Captain' : 'Squad Member'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Executive Members & Club Staff */}
        <section id="leadership" className="bg-slate-50 border-t border-slate-200">
          <div className="max-w-6xl mx-auto px-6 py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-8">
              <div>
                <p className="text-xs font-medium text-sapphire-700 mb-1.5">Club Leadership</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Executive members &amp; staff
                </h2>
              </div>

              <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'executive', label: `Executive${executiveMembers.length > 0 ? ` (${executiveMembers.length})` : ''}` },
                    { id: 'staff', label: `Staff${staffMembers.length > 0 ? ` (${staffMembers.length})` : ''}` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLeadershipFilter(tab.id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      leadershipFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredLeadership.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <p className="text-xs font-medium text-sapphire-700 mb-1">Executive Committee</p>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Governance roles being finalized
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Chairperson, Secretary, Treasurer, and Welfare Officer appointments will be published here once confirmed for the {profile.foundedYear} season.
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <p className="text-xs font-medium text-gold-700 mb-1">Coaching &amp; Support Staff</p>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Technical team appointments open
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Interested in coaching, matchday operations, or medical support? Reach out via our{' '}
                    <a href="#contact" className="font-medium text-sapphire-700 hover:underline">
                      contact details
                    </a>
                    .
                  </p>
                </div>
              </div>
            ) : leadershipFilter === 'ALL' && executiveMembers.length > 0 && staffMembers.length > 0 ? (
              <div className="space-y-10">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-700 mb-4">
                    Executive Committee
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {executiveMembers.map((member) => {
                      const photoSrc = localLeadershipPhotos[member.id] || member.photoUrl;
                      return (
                        <article
                          key={member.id}
                          className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-4"
                        >
                          {photoSrc ? (
                            <img
                              src={photoSrc}
                              alt={member.fullName}
                              className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-sapphire-50 text-sapphire-800 border border-sapphire-200 flex items-center justify-center font-display text-sm font-bold shrink-0">
                              {getMemberInitials(member.fullName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h4 className="font-display text-base font-semibold text-slate-900 truncate">
                              {member.fullName}
                            </h4>
                            <p className="text-xs font-medium text-sapphire-700">{member.roleTitle}</p>
                            {member.bio && (
                              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                                {member.bio}
                              </p>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-700 mb-4">
                    Coaching &amp; Club Staff
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {staffMembers.map((member) => {
                      const photoSrc = localLeadershipPhotos[member.id] || member.photoUrl;
                      return (
                        <article
                          key={member.id}
                          className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-4"
                        >
                          {photoSrc ? (
                            <img
                              src={photoSrc}
                              alt={member.fullName}
                              className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-gold-50 text-gold-700 border border-gold-100 flex items-center justify-center font-display text-sm font-bold shrink-0">
                              {getMemberInitials(member.fullName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h4 className="font-display text-base font-semibold text-slate-900 truncate">
                              {member.fullName}
                            </h4>
                            <p className="text-xs font-medium text-gold-700">{member.roleTitle}</p>
                            {member.bio && (
                              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                                {member.bio}
                              </p>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredLeadership.map((member) => {
                  const photoSrc = localLeadershipPhotos[member.id] || member.photoUrl;
                  return (
                    <article
                      key={member.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-4"
                    >
                      {photoSrc ? (
                        <img
                          src={photoSrc}
                          alt={member.fullName}
                          className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center font-display text-sm font-bold shrink-0 border ${
                            member.group === 'executive'
                              ? 'bg-sapphire-50 text-sapphire-800 border-sapphire-200'
                              : 'bg-gold-50 text-gold-700 border-gold-100'
                          }`}
                        >
                          {getMemberInitials(member.fullName)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                          {member.fullName}
                        </h3>
                        <p
                          className={`text-xs font-medium ${
                            member.group === 'executive' ? 'text-sapphire-700' : 'text-gold-700'
                          }`}
                        >
                          {member.roleTitle} · {LEADERSHIP_GROUP_LABELS[member.group]}
                        </p>
                        {member.bio && (
                          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                            {member.bio}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Club Gallery */}
        <section id="gallery" className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-medium text-sapphire-700 mb-1.5">Club Gallery</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Inside {profile.shortName}
              </h2>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full self-start sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  setGalleryFilter('ALL');
                  setLightboxIndex(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  galleryFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              {(Object.keys(GALLERY_CATEGORY_LABELS) as GalleryCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setGalleryFilter(cat);
                    setLightboxIndex(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    galleryFilter === cat
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {GALLERY_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {albums.length > 0 && (
            <div className="mb-6 pb-5 border-b border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-500 mr-1">Albums:</span>
                <button
                  type="button"
                  onClick={() => {
                    setAlbumFilter('ALL');
                    setLightboxIndex(null);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors ${
                    albumFilter === 'ALL'
                      ? 'bg-sapphire-700 text-white border-sapphire-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  All albums
                </button>
                {albums.map((album) => {
                  const count = effectiveGallery.filter((i) => i.album === album.name).length;
                  return (
                    <button
                      key={album.id}
                      type="button"
                      onClick={() => {
                        setAlbumFilter(album.name);
                        setLightboxIndex(null);
                      }}
                      className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors ${
                        albumFilter === album.name
                          ? 'bg-sapphire-700 text-white border-sapphire-700'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {album.name} <span className="opacity-75 font-mono">({count})</span>
                    </button>
                  );
                })}
              </div>
              {activeAlbumRecord?.description && (
                <p className="text-sm text-slate-600">{activeAlbumRecord.description}</p>
              )}
            </div>
          )}

          {filteredGallery.length === 0 ? (
            <div className="border-y border-slate-200 py-10">
              <p className="font-display text-base font-semibold text-slate-900">
                No photos or videos here yet.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Check back as matchdays, training sessions, and club highlights are uploaded.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredGallery.map((item, idx) => (
                <button
                  key={`${item.isLocalOnly ? 'local' : 'pub'}_${item.id}`}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden focus-visible:ring-2 focus-visible:ring-sapphire-700"
                >
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <GalleryMediaThumb
                      src={item.imageUrl}
                      alt={item.title}
                      mediaType={item.mediaType}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                      fallbackLabel={item.title}
                    />
                  </div>
                  <div className="p-4">
                    <p className="font-display text-sm font-semibold text-slate-900 truncate">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span>{GALLERY_CATEGORY_LABELS[item.category]}</span>
                      {item.album && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-sapphire-700 font-medium">{item.album}</span>
                        </>
                      )}
                      {item.takenDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.takenDate}</span>
                        </>
                      )}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Home Ground & Sponsors */}
        <section id="sponsors" className="bg-slate-50 border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-6 py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6">
                <div className="h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <ImageWithFallback
                    src={CLUB_ASSETS.homeGround}
                    alt="Modern community football ground with striped green turf and spectator stand"
                    className="w-full h-full object-cover"
                    fallbackLabel="Home Ground"
                  />
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-sapphire-700 mb-1.5">Partners & Sponsors</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    Backed by the community
                  </h2>
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                    Local sponsors help fund match kits, pitch hire, referee fees, and youth accessibility as {profile.shortName} establishes its first season.
                  </p>

                  {sponsors.length === 0 ? (
                    <div className="mt-6 pt-6 border-t border-slate-200">
                      <p className="text-sm font-medium text-slate-900">
                        Founding season sponsorships are open.
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Partner opportunities include shirt-front placement, warm-up kits, and community matchday backing.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
                      {sponsors.map((sponsor) => (
                        <div key={sponsor.id} className="py-3.5 flex items-center justify-between gap-4">
                          <div>
                            <p className="font-display text-sm font-semibold text-slate-900">
                              {sponsor.name}
                            </p>
                            <p className="text-xs text-slate-500 flex items-center gap-1.5">
                              <span>{SPONSOR_TIER_LABELS[sponsor.tier]}</span>
                              {sponsor.contribution && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{sponsor.contribution}</span>
                                </>
                              )}
                            </p>
                          </div>
                          {sponsor.websiteUrl && (
                            <a
                              href={sponsor.websiteUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-sapphire-700 hover:text-sapphire-900 whitespace-nowrap shrink-0"
                            >
                              <span>Website</span>
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 text-sm text-slate-600">
                  Partnership inquiries:{' '}
                  <a
                    href={`mailto:${profile.contactEmail}`}
                    className="font-medium text-sapphire-700 hover:text-sapphire-900 underline underline-offset-4"
                  >
                    {profile.contactEmail}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trial Registration Form */}
        <section id="trials" className="max-w-6xl mx-auto px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-sapphire-700 mb-1.5">Player Recruitment</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Register for {profile.shortName} trials
              </h2>
              <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                Enter your name, age, and preferred position. We will open WhatsApp with your details ready to send straight to the {profile.shortName} coaching team.
              </p>

              <div className="mt-8 pt-6 border-t border-slate-200 space-y-3 text-sm text-slate-600">
                <p>
                  <span className="font-medium text-slate-900">Home ground:</span>{' '}
                  {profile.homeGround || 'Confirmed on WhatsApp'}
                </p>
                <p>
                  <span className="font-medium text-slate-900">Training:</span>{' '}
                  <span className="tabular-nums">{profile.trainingSchedule || 'TBA'}</span>
                </p>
                <p>
                  <span className="font-medium text-slate-900">WhatsApp:</span>{' '}
                  {profile.whatsappNumber || profile.contactPhone
                    ? (
                      <span className="font-mono tabular-nums">
                        {profile.whatsappNumber || profile.contactPhone}
                      </span>
                    )
                    : 'Set your club number in Admin → Club Settings'}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                {!profile.trialsOpen ? (
                  <div className="py-6">
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      Trials are currently closed
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      Our current trial window has wrapped up. Reach out at{' '}
                      <a
                        href={`mailto:${profile.contactEmail}`}
                        className="font-medium text-sapphire-700 underline underline-offset-4"
                      >
                        {profile.contactEmail}
                      </a>{' '}
                      to hear about mid-season openings.
                    </p>
                  </div>
                ) : submittedTrial ? (
                  <div className="py-4 space-y-4">
                    <div className="inline-flex items-center gap-2 text-emerald-700">
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                      <span className="text-sm font-semibold">WhatsApp message ready</span>
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-bold text-slate-900">
                        Ready to send, {submittedTrial.name}.
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                        If WhatsApp did not open automatically, tap the button below to send your name ({submittedTrial.name}), age ({submittedTrial.age}), position ({POSITION_LABELS[submittedTrial.position]}), and phone ({submittedTrial.phone}) to {profile.whatsappNumber || '+263 782 320 633'}.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <a
                        href={submittedTrial.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Open WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setSubmittedTrial(null);
                          setFullName('');
                          setAge('');
                          setPhone('');
                          setTrialNote('');
                        }}
                        className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                      >
                        Register another player
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleTrialSubmit} className="space-y-5" noValidate>
                    {formError && (
                      <div
                        role="alert"
                        className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg"
                      >
                        {formError}
                      </div>
                    )}

                    <div>
                      <label htmlFor="trial-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                        Full name
                      </label>
                      <input
                        id="trial-name"
                        type="text"
                        required
                        maxLength={VALIDATION_LIMITS.fullNameMax}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Jordan Moyo"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sapphire-700/20 focus:border-sapphire-700"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="trial-age" className="block text-xs font-medium text-slate-700 mb-1.5">
                          Age
                        </label>
                        <input
                          id="trial-age"
                          type="number"
                          min={8}
                          max={70}
                          required
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                          placeholder="19"
                          className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sapphire-700/20 focus:border-sapphire-700 tabular-nums"
                        />
                      </div>

                      <div>
                        <label htmlFor="trial-position" className="block text-xs font-medium text-slate-700 mb-1.5">
                          Preferred position
                        </label>
                        <select
                          id="trial-position"
                          value={preferredPosition}
                          onChange={(e) => setPreferredPosition(e.target.value as Position)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sapphire-700/20 focus:border-sapphire-700"
                        >
                          {(Object.keys(POSITION_LABELS) as Position[]).map((pos) => (
                            <option key={pos} value={pos}>
                              {POSITION_LABELS[pos]} ({pos})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="trial-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                          Phone number
                        </label>
                        <input
                          id="trial-phone"
                          type="tel"
                          required
                          maxLength={VALIDATION_LIMITS.phoneMax}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+263 77 123 4567"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sapphire-700/20 focus:border-sapphire-700"
                        />
                      </div>

                      <div>
                        <label htmlFor="trial-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
                          Extra note (optional)
                        </label>
                        <input
                          id="trial-notes"
                          type="text"
                          maxLength={VALIDATION_LIMITS.shortNotesMax}
                          value={trialNote}
                          onChange={(e) => setTrialNote(e.target.value)}
                          placeholder="Preferred foot or previous club"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sapphire-700/20 focus:border-sapphire-700"
                        />
                      </div>
                    </div>

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-4">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Register on WhatsApp</span>
                      </button>
                      <span className="text-xs text-slate-500">
                        Opens WhatsApp to {profile.whatsappNumber || '+263 782 320 633'} pre-filled
                      </span>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Contact Details */}
        <section id="contact" className="bg-slate-50 border-t border-slate-200">
          <div className="max-w-6xl mx-auto px-6 py-16">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-medium text-sapphire-700 mb-1.5">Get in Touch</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Contact {profile.shortName}
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Reach the club committee for player trials, friendly fixtures, sponsorship inquiries, or press requests.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 border-t border-slate-200 pt-8 text-sm">
              <div>
                <p className="text-xs font-medium text-slate-500">Email</p>
                <a
                  href={`mailto:${profile.contactEmail}`}
                  className="mt-1.5 inline-block font-medium text-sapphire-800 hover:underline break-all"
                >
                  {profile.contactEmail}
                </a>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">Phone &amp; WhatsApp</p>
                {profile.contactPhone || profile.whatsappNumber ? (
                  <div className="mt-1.5 space-y-1">
                    {profile.contactPhone && (
                      <p>
                        <a
                          href={`tel:${profile.contactPhone.replace(/[^\d+]/g, '')}`}
                          className="font-mono text-slate-900 hover:text-sapphire-800 tabular-nums"
                        >
                          {profile.contactPhone}
                        </a>
                      </p>
                    )}
                    {profile.whatsappNumber && (
                      <p>
                        <a
                          href={`https://wa.me/${profile.whatsappNumber.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                        >
                          <span>WhatsApp: {profile.whatsappNumber}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-1.5 text-slate-500">Added soon in Club Settings</p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">Ground &amp; Address</p>
                <p className="mt-1.5 font-medium text-slate-900">
                  {profile.homeGround || 'Home Pitch TBA'}
                </p>
                {profile.groundAddress && (
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    {profile.groundAddress}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">Hours &amp; Socials</p>
                <p className="mt-1.5 text-slate-900 tabular-nums">
                  {profile.officeHours || profile.trainingSchedule || 'TBA'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-medium text-sapphire-700">
                  {profile.instagramUrl && (
                    <a href={profile.instagramUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      Instagram
                    </a>
                  )}
                  {profile.facebookUrl && (
                    <a href={profile.facebookUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      Facebook
                    </a>
                  )}
                  {profile.xUrl && (
                    <a href={profile.xUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      X
                    </a>
                  )}
                  {profile.tiktokUrl && (
                    <a href={profile.tiktokUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      TikTok
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 p-1 shrink-0">
              <ImageWithFallback
                src={crestSrc}
                alt={`${profile.name} crest`}
                className="w-full h-full object-contain"
                fallbackLabel="ZFC"
                variant="crest"
              />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-slate-900">{profile.name}</p>
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <span>{profile.motto}</span>
                <span aria-hidden="true">·</span>
                <span>{profile.nickname}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Est. {profile.foundedYear}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <a href="#fixtures" className="hover:text-slate-900 transition-colors">
              Fixtures
            </a>
            <a href="#squad" className="hover:text-slate-900 transition-colors">
              Squad
            </a>
            <a href="#leadership" className="hover:text-slate-900 transition-colors">
              Executive &amp; Staff
            </a>
            <a href="#gallery" className="hover:text-slate-900 transition-colors">
              Gallery
            </a>
            <button
              type="button"
              onClick={onOpenNews}
              className="hover:text-slate-900 transition-colors"
            >
              News
            </button>
            <button
              type="button"
              onClick={onOpenStore}
              className="hover:text-slate-900 transition-colors"
            >
              Store
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="hover:text-slate-900 transition-colors"
            >
              History
            </button>
            <a href="#contact" className="hover:text-slate-900 transition-colors">
              Contact
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="font-medium text-sapphire-700 hover:text-sapphire-900 underline underline-offset-4 transition-colors whitespace-nowrap"
            >
              Admin Hub
            </button>
          </div>
        </div>
      </footer>

      {/* Gallery Lightbox Modal */}
      {lightboxIndex !== null && filteredGallery[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={filteredGallery[lightboxIndex].title}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative w-full max-w-4xl bg-white rounded-xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close gallery preview"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-lg bg-white/95 text-slate-800 hover:bg-white border border-slate-200 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="bg-slate-950 aspect-[16/10] w-full flex items-center justify-center overflow-hidden">
              {filteredGallery[lightboxIndex].mediaType === 'video' ||
              Boolean(getYouTubeEmbedUrl(filteredGallery[lightboxIndex].imageUrl)) ||
              isDirectVideoUrl(filteredGallery[lightboxIndex].imageUrl) ? (
                <VideoPlayer
                  src={filteredGallery[lightboxIndex].imageUrl}
                  title={filteredGallery[lightboxIndex].title}
                />
              ) : (
                <ImageWithFallback
                  src={filteredGallery[lightboxIndex].imageUrl}
                  alt={filteredGallery[lightboxIndex].title}
                  className="w-full h-full object-contain"
                  fallbackLabel={filteredGallery[lightboxIndex].title}
                />
              )}
            </div>

            <div className="p-5 flex flex-col gap-4 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {filteredGallery[lightboxIndex].title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                    <span>{GALLERY_CATEGORY_LABELS[filteredGallery[lightboxIndex].category]}</span>
                    {filteredGallery[lightboxIndex].album && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-sapphire-700 font-medium">
                          {filteredGallery[lightboxIndex].album}
                        </span>
                      </>
                    )}
                    {filteredGallery[lightboxIndex].takenDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {filteredGallery[lightboxIndex].takenDate}
                        </span>
                      </>
                    )}
                  </p>
                  {filteredGallery[lightboxIndex].caption && (
                    <p className="mt-2 text-sm text-slate-600 max-w-2xl">
                      {filteredGallery[lightboxIndex].caption}
                    </p>
                  )}
                </div>

                {filteredGallery.length > 1 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      aria-label="Previous item"
                      onClick={() =>
                        setLightboxIndex(
                          (lightboxIndex - 1 + filteredGallery.length) % filteredGallery.length,
                        )
                      }
                      className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-mono text-xs text-slate-500 tabular-nums px-1">
                      {lightboxIndex + 1}/{filteredGallery.length}
                    </span>
                    <button
                      type="button"
                      aria-label="Next item"
                      onClick={() =>
                        setLightboxIndex((lightboxIndex + 1) % filteredGallery.length)
                      }
                      className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                {canDownloadUrl(filteredGallery[lightboxIndex].imageUrl) && (
                  <button
                    type="button"
                    onClick={async () => {
                      const active = filteredGallery[lightboxIndex];
                      const isVid = active.mediaType === 'video' || isDirectVideoUrl(active.imageUrl);
                      const result = await downloadMediaFile(active.imageUrl, active.title, isVid);
                      if (result === 'downloaded') showLightboxFeedback('saved');
                      else if (result === 'opened') showLightboxFeedback('opened');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    {lightboxFeedback === 'saved' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {lightboxFeedback === 'saved'
                        ? 'Downloaded'
                        : lightboxFeedback === 'opened'
                          ? 'Opened file'
                          : filteredGallery[lightboxIndex].mediaType === 'video' ||
                              isDirectVideoUrl(filteredGallery[lightboxIndex].imageUrl)
                            ? 'Download video'
                            : 'Download photo'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    const active = filteredGallery[lightboxIndex];
                    const shareUrl = `${window.location.origin}${window.location.pathname}#gallery`;
                    const result = await shareContent({
                      title: `${active.title} — ${profile.shortName || 'Zhar FC'}`,
                      text: active.caption || `From the ${profile.shortName || 'Zhar FC'} Club Gallery.`,
                      url: shareUrl,
                    });
                    if (result === 'copied') showLightboxFeedback('copied');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  {lightboxFeedback === 'copied' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{lightboxFeedback === 'copied' ? 'Link copied' : 'Share'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const active = filteredGallery[lightboxIndex];
                    shareViaWhatsapp({
                      title: `${active.title} — ${profile.shortName || 'Zhar FC'}`,
                      text: active.caption || undefined,
                      url: `${window.location.origin}${window.location.pathname}#gallery`,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
