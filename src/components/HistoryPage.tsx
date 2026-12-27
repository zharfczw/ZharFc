import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Trophy } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import {
  CLUB_ASSETS,
  HISTORY_CATEGORY_LABELS,
  STARTER_HISTORY_MILESTONES,
  type ClubProfile,
  type HistoryCategory,
  type HistoryMilestoneRecord,
} from '../lib/types';

interface HistoryPageProps {
  profile: ClubProfile;
  localCrestUrl: string;
  history: HistoryMilestoneRecord[];
  onBackHome: () => void;
  onOpenNews: () => void;
  onOpenStore: () => void;
  onOpenTrials: () => void;
  onOpenContact: () => void;
  onOpenAdmin: () => void;
}

export function HistoryPage({
  profile,
  localCrestUrl,
  history,
  onBackHome,
  onOpenNews,
  onOpenStore,
  onOpenTrials,
  onOpenContact,
  onOpenAdmin,
}: HistoryPageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | HistoryCategory>('ALL');

  const effectiveHistory = useMemo<HistoryMilestoneRecord[]>(() => {
    if (history.length > 0) return history;
    return STARTER_HISTORY_MILESTONES.map((item, idx) => ({
      id: `starter_hist_${idx + 1}`,
      year: item.year,
      dateLabel: item.dateLabel,
      title: item.title,
      category: item.category,
      summary: item.summary,
      visible: true,
    }));
  }, [history]);

  const achievements = useMemo(
    () => effectiveHistory.filter((item) => item.category === 'honors'),
    [effectiveHistory],
  );

  const timelineItems = useMemo(() => {
    if (categoryFilter === 'ALL') return effectiveHistory;
    return effectiveHistory.filter((item) => item.category === categoryFilter);
  }, [effectiveHistory, categoryFilter]);

  const crestSrc = localCrestUrl || profile.crestUrl;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar — Strict 3-zone contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={onBackHome}
            className="font-display text-lg font-bold tracking-tight text-sapphire-900 whitespace-nowrap shrink-0"
          >
            {profile.shortName || 'Zhar FC'}
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </button>
            <a
              href="#story"
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              Story
            </a>
            <a
              href="#timeline"
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              Timeline
            </a>
            <a
              href="#achievements"
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              Achievements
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
              onClick={onOpenContact}
              className="hover:text-sapphire-800 transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </button>
          </nav>

          <button
            type="button"
            onClick={onOpenTrials}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Register for Trials
          </button>
        </div>
      </header>

      <main>
        {/* History Hero */}
        <section id="story" className="max-w-6xl mx-auto px-6 pt-12 pb-14 lg:pt-16">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-sapphire-800 mb-8 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to {profile.shortName} homepage</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-sapphire-700 mb-2">
                  Club Heritage · Est. {profile.foundedYear}
                </p>
                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.08] [text-wrap:balance]">
                  History &amp; achievements of {profile.name}
                </h1>
                <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-2xl">
                  {profile.mission}
                </p>
              </div>

              <div className="mt-10 pt-6 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-6">
                <div>
                  <p className="text-xs text-slate-500">Founded</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {profile.foundedYear}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Motto</p>
                  <p className="mt-1 font-display text-sm font-semibold text-slate-900">
                    {profile.motto || 'Arte et Labore'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Milestones</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {effectiveHistory.length}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Honours</p>
                  <p className="mt-1 font-mono text-lg font-semibold text-sapphire-800 tabular-nums">
                    {achievements.length}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full bg-slate-50 border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-20 h-20 rounded-xl bg-white border border-slate-200 p-1.5 shrink-0">
                    <ImageWithFallback
                      src={crestSrc}
                      alt={`${profile.name} crest`}
                      className="w-full h-full object-contain"
                      fallbackLabel="ZFC"
                      variant="crest"
                    />
                  </div>
                  <div>
                    <p className="font-display text-base font-bold text-slate-900">
                      {profile.nickname || 'The Sapphire Pride'}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Crest symbolism &amp; identity
                    </p>
                  </div>
                </div>

                <dl className="space-y-4 text-sm border-t border-slate-200 pt-5">
                  <div>
                    <dt className="font-medium text-slate-900">Arte et Labore</dt>
                    <dd className="text-slate-600 mt-0.5 text-xs leading-relaxed">
                      Latin for &ldquo;by skill and hard work&rdquo; — our standard on the training pitch and in how the club is governed.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-900">Royal Sapphire &amp; Gold</dt>
                    <dd className="text-slate-600 mt-0.5 text-xs leading-relaxed">
                      The crowned sapphire lion stands for composure and pride, flanked by twin torches symbolizing ambition and unity.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-900">Founding Season</dt>
                    <dd className="text-slate-600 mt-0.5 text-xs leading-relaxed">
                      Every squad member, fixture, and milestone added from {profile.foundedYear} onward becomes part of this living archive.
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* Achievements & Honours */}
        <section id="achievements" className="bg-slate-50 border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-6 py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-medium text-sapphire-700 mb-1.5">Honours Board</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Achievements &amp; trophies
                </h2>
              </div>
              <p className="text-xs text-slate-500 tabular-nums">
                {achievements.length} {achievements.length === 1 ? 'honour recorded' : 'honours recorded'} since {profile.foundedYear}
              </p>
            </div>

            {achievements.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
                <div className="md:col-span-5 aspect-[16/10] md:aspect-auto bg-slate-100">
                  <ImageWithFallback
                    src={CLUB_ASSETS.sapphireKit}
                    alt="Zhar FC sapphire and gold founding kit"
                    className="w-full h-full object-cover"
                    fallbackLabel="Inaugural Season"
                  />
                </div>
                <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
                  <div className="inline-flex items-center gap-2 text-gold-700 text-xs font-semibold mb-2">
                    <Trophy className="w-4 h-4" aria-hidden="true" />
                    <span>Inaugural campaign</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Writing our first chapter in {profile.foundedYear}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-xl">
                    As a newly founded club, our honours cabinet is just getting started. League promotions, tournament trophies, player awards, and community recognitions will be permanently recorded here as Zhar FC earns them.
                  </p>
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={onOpenTrials}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-sapphire-700 hover:text-sapphire-900 underline underline-offset-4"
                    >
                      <span>Be part of the founding squad</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {achievements.map((item) => (
                  <article
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <Trophy className="w-5 h-5 text-gold-600 shrink-0" aria-hidden="true" />
                        <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                          {item.year}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                        {item.summary}
                      </p>
                    </div>
                    <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
                      {item.dateLabel}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Chronological Timeline */}
        <section id="timeline" className="max-w-6xl mx-auto px-6 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-medium text-sapphire-700 mb-1.5">Club Chronicle</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Milestones timeline
              </h2>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              {(Object.keys(HISTORY_CATEGORY_LABELS) as HistoryCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {HISTORY_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {timelineItems.length === 0 ? (
            <div className="border-y border-slate-200 py-10">
              <p className="font-display text-base font-semibold text-slate-900">
                No entries recorded in this category yet.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Committee admins can add milestones and achievements anytime in Admin → History.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 border-y border-slate-200">
              {timelineItems.map((entry) => (
                <article
                  key={entry.id}
                  className="py-7 grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
                >
                  <div className="md:col-span-3">
                    <p className="font-mono text-lg font-semibold text-sapphire-800 tabular-nums">
                      {entry.year}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5">
                      <span>{entry.dateLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{HISTORY_CATEGORY_LABELS[entry.category]}</span>
                    </p>
                  </div>
                  <div className="md:col-span-9">
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {entry.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-[68ch]">
                      {entry.summary}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-slate-50">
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
            <button type="button" onClick={onBackHome} className="hover:text-slate-900 transition-colors">
              Home
            </button>
            <button type="button" onClick={onOpenNews} className="hover:text-slate-900 transition-colors">
              News
            </button>
            <button type="button" onClick={onOpenStore} className="hover:text-slate-900 transition-colors">
              Store
            </button>
            <button type="button" onClick={onOpenTrials} className="hover:text-slate-900 transition-colors">
              Trials
            </button>
            <button type="button" onClick={onOpenContact} className="hover:text-slate-900 transition-colors">
              Contact
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="font-medium text-sapphire-700 hover:text-sapphire-900 underline underline-offset-4 transition-colors whitespace-nowrap"
            >
              { 'Admin Hub' }
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
