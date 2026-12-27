import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Download, Film, MessageCircle, Newspaper, Share2, X } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import { VideoPlayer } from './MediaRenderer';
import {
  canDownloadUrl,
  downloadMediaFile,
  shareContent,
  shareViaWhatsapp,
} from '../lib/shareDownload';
import {
  formatFixtureDate,
  NEWS_CATEGORY_LABELS,
  STARTER_NEWS_ARTICLES,
  type ClubProfile,
  type NewsArticleRecord,
  type NewsCategory,
} from '../lib/types';

interface NewsPageProps {
  profile: ClubProfile;
  localCrestUrl: string;
  articles: NewsArticleRecord[];
  localNewsPhotos: Record<string, string>;
  localNewsVideos: Record<string, string>;
  onBackHome: () => void;
  onOpenStore: () => void;
  onOpenHistory: () => void;
  onOpenTrials: () => void;
  onOpenContact: () => void;
  onOpenAdmin: () => void;
}

export function NewsPage({
  profile,
  localCrestUrl,
  articles,
  localNewsPhotos,
  localNewsVideos,
  onBackHome,
  onOpenStore,
  onOpenHistory,
  onOpenTrials,
  onOpenContact,
  onOpenAdmin,
}: NewsPageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | NewsCategory>('ALL');
  const [activeArticle, setActiveArticle] = useState<NewsArticleRecord | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<'copied' | 'saved' | 'opened' | null>(null);

  function showActionFeedback(kind: 'copied' | 'saved' | 'opened') {
    setActionFeedback(kind);
    window.setTimeout(() => {
      setActionFeedback((prev) => (prev === kind ? null : prev));
    }, 2000);
  }

  const effectiveArticles = useMemo<NewsArticleRecord[]>(() => {
    if (articles.length > 0) return articles;
    return STARTER_NEWS_ARTICLES.map((item, idx) => ({
      id: `starter_news_${idx + 1}`,
      ...item,
    }));
  }, [articles]);

  const filteredArticles = useMemo(() => {
    if (categoryFilter === 'ALL') return effectiveArticles;
    return effectiveArticles.filter((item) => item.category === categoryFilter);
  }, [effectiveArticles, categoryFilter]);

  const slideArticles = useMemo(() => {
    const featured = filteredArticles.filter((a) => a.featured);
    const rest = filteredArticles.filter((a) => !a.featured);
    return [...featured, ...rest].slice(0, 5);
  }, [filteredArticles]);

  const currentSlide = slideArticles.length > 0 ? slideArticles[slideIndex % slideArticles.length] : null;

  useEffect(() => {
    setSlideIndex(0);
  }, [categoryFilter]);

  useEffect(() => {
    if (slideArticles.length <= 1 || sliderPaused || activeArticle) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % slideArticles.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slideArticles.length, sliderPaused, activeArticle]);

  useEffect(() => {
    if (!activeArticle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveArticle(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeArticle]);

  const crestSrc = localCrestUrl || profile.crestUrl;

  function resolveImage(article: NewsArticleRecord): string {
    return localNewsPhotos[article.id] || article.imageUrl;
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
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
            <span className="text-sapphire-800 font-semibold whitespace-nowrap shrink-0">
              News
            </span>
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
        {/* News Hero */}
        <section className="max-w-6xl mx-auto px-6 pt-12 pb-10 lg:pt-16">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-sapphire-800 mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to home</span>
          </button>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-10">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center shrink-0">
                  <ImageWithFallback
                    src={crestSrc}
                    alt={`${profile.name} crest`}
                    className="w-full h-full object-contain"
                    fallbackLabel="ZFC"
                    variant="crest"
                  />
                </div>
                <p className="text-xs font-medium text-sapphire-700">
                  Club News &amp; Updates · {profile.nickname || 'The Sapphire Pride'}
                </p>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                Latest announcements, match reports, and club stories
              </h1>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Stay up to date with trial calls, pre-season preparation, kit launches, and community news from {profile.shortName || 'Zhar FC'}.
              </p>
            </div>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto self-start md:self-auto shrink-0 max-w-full">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'match_report', label: 'Match Reports' },
                  { id: 'club_news', label: 'Club News' },
                  { id: 'trials', label: 'Trials' },
                  { id: 'community', label: 'Community' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Headlines Slide + Articles */}
        <section className="max-w-6xl mx-auto px-6 pb-20 space-y-12">
          {!currentSlide ? (
            <div className="py-16 text-center border border-slate-200 rounded-xl bg-slate-50">
              <Newspaper className="w-8 h-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
              <p className="font-display text-base font-semibold text-slate-900">
                No stories in this category yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Try selecting another category or check back soon for club updates.
              </p>
            </div>
          ) : (
            <>
              {/* Headlines Slide Carousel */}
              <div
                onMouseEnter={() => setSliderPaused(true)}
                onMouseLeave={() => setSliderPaused(false)}
                className="relative rounded-xl overflow-hidden border border-slate-200 bg-sapphire-950"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[340px]">
                  <div
                    onClick={() => setActiveArticle(currentSlide)}
                    className="lg:col-span-7 aspect-[16/10] lg:aspect-auto relative bg-slate-900 overflow-hidden cursor-pointer group"
                  >
                    <ImageWithFallback
                      key={currentSlide.id}
                      src={resolveImage(currentSlide)}
                      alt={currentSlide.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                      fallbackLabel={currentSlide.title}
                    />
                  </div>

                  <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between text-white">
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-medium text-gold-300 flex flex-wrap items-center gap-1.5">
                          <span>{NEWS_CATEGORY_LABELS[currentSlide.category]}</span>
                          <span aria-hidden="true" className="text-white/30">·</span>
                          <span className="text-slate-300 font-mono tabular-nums">
                            {formatFixtureDate(currentSlide.publishedDate)}
                          </span>
                        </p>
                        {slideArticles.length > 1 && (
                          <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                            {(slideIndex % slideArticles.length) + 1} / {slideArticles.length}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveArticle(currentSlide)}
                        className="mt-4 text-left block group"
                      >
                        <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white leading-snug group-hover:text-gold-200 transition-colors">
                          {currentSlide.title}
                        </h2>
                      </button>

                      <p className="mt-3 text-sm text-slate-300 leading-relaxed line-clamp-3">
                        {currentSlide.summary}
                      </p>
                    </div>

                    <div className="mt-8 pt-5 border-t border-white/10 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <button
                          type="button"
                          onClick={() => setActiveArticle(currentSlide)}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:text-gold-300 transition-colors whitespace-nowrap"
                        >
                          <span>Read story</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>

                        {slideArticles.length > 1 && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              aria-label="Previous headline"
                              onClick={() =>
                                setSlideIndex(
                                  (prev) => (prev - 1 + slideArticles.length) % slideArticles.length,
                                )
                              }
                              className="w-8 h-8 rounded-lg border border-white/20 text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Next headline"
                              onClick={() =>
                                setSlideIndex((prev) => (prev + 1) % slideArticles.length)
                              }
                              className="w-8 h-8 rounded-lg border border-white/20 text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      {slideArticles.length > 1 && (
                        <div className="flex items-center gap-1.5" role="tablist" aria-label="Headline slides">
                          {slideArticles.map((slide, idx) => {
                            const active = idx === slideIndex % slideArticles.length;
                            return (
                              <button
                                key={slide.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                aria-label={`Show headline ${idx + 1}: ${slide.title}`}
                                onClick={() => setSlideIndex(idx)}
                                className={`h-1 rounded-full transition-all ${
                                  active ? 'bg-gold-400 flex-[2]' : 'bg-white/25 hover:bg-white/45 flex-1'
                                }`}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* All Stories Grid */}
              <div>
                <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-6">
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    All headlines
                  </h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {filteredArticles.length} {filteredArticles.length === 1 ? 'article' : 'articles'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredArticles.map((article) => (
                    <article
                      key={article.id}
                      onClick={() => setActiveArticle(article)}
                      className="group cursor-pointer bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-sapphire-300 transition-colors"
                    >
                      <div className="aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                        <ImageWithFallback
                          src={resolveImage(article)}
                          alt={article.title}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          fallbackLabel={article.title}
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col">
                        <p className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-sapphire-700">
                            {NEWS_CATEGORY_LABELS[article.category]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatFixtureDate(article.publishedDate)}
                          </span>
                          {(localNewsVideos[article.id] || article.videoUrl) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-sapphire-700 font-medium">
                                <Film className="w-3 h-3" aria-hidden="true" />
                                Video
                              </span>
                            </>
                          )}
                        </p>
                        <h4 className="mt-2 font-display text-lg font-semibold text-slate-900 leading-snug group-hover:text-sapphire-800 transition-colors">
                          {article.title}
                        </h4>
                        <p className="mt-2 text-sm text-slate-600 leading-relaxed flex-1">
                          {article.summary}
                        </p>
                        <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                          <span className="truncate">{article.author || profile.shortName}</span>
                          <span className="font-medium text-sapphire-700 whitespace-nowrap">
                            Read more
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      {/* Article Reader Modal */}
      {activeArticle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeArticle.title}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[1px] flex items-center justify-center p-4 sm:p-6"
          onClick={() => setActiveArticle(null)}
        >
          <article
            className="relative w-full max-w-3xl max-h-[90vh] bg-white rounded-xl overflow-y-auto shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveArticle(null)}
              aria-label="Close article"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-lg bg-white/95 text-slate-800 hover:bg-white border border-slate-200 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="aspect-[16/9] w-full bg-slate-950 overflow-hidden">
              {localNewsVideos[activeArticle.id] || activeArticle.videoUrl ? (
                <VideoPlayer
                  src={localNewsVideos[activeArticle.id] || activeArticle.videoUrl || ''}
                  title={activeArticle.title}
                />
              ) : (
                <ImageWithFallback
                  src={resolveImage(activeArticle)}
                  alt={activeArticle.title}
                  className="w-full h-full object-cover"
                  fallbackLabel={activeArticle.title}
                />
              )}
            </div>

            <div className="p-6 sm:p-8">
              <p className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-sapphire-700">
                  {NEWS_CATEGORY_LABELS[activeArticle.category]}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatFixtureDate(activeArticle.publishedDate)}
                </span>
                <span aria-hidden="true">·</span>
                <span>By {activeArticle.author || profile.shortName}</span>
              </p>

              <h2 className="mt-3 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 leading-snug">
                {activeArticle.title}
              </h2>

              <p className="mt-3 text-base text-slate-600 leading-relaxed font-medium">
                {activeArticle.summary}
              </p>

              <div className="mt-6 pt-6 border-t border-slate-200 space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                {activeArticle.body
                  .split(/\n{2,}/)
                  .map((paragraph) => paragraph.trim())
                  .filter(Boolean)
                  .map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
              </div>

              <div className="mt-8 pt-5 border-t border-slate-100 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const articleVideo = localNewsVideos[activeArticle.id] || activeArticle.videoUrl || '';
                    const downloadSrc = articleVideo || resolveImage(activeArticle);
                    const isVideoDownload = Boolean(articleVideo);
                    if (!canDownloadUrl(downloadSrc)) return null;
                    return (
                      <button
                        type="button"
                        onClick={async () => {
                          const result = await downloadMediaFile(
                            downloadSrc,
                            activeArticle.title,
                            isVideoDownload,
                          );
                          if (result === 'downloaded') showActionFeedback('saved');
                          else if (result === 'opened') showActionFeedback('opened');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                      >
                        {actionFeedback === 'saved' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {actionFeedback === 'saved'
                            ? 'Downloaded'
                            : actionFeedback === 'opened'
                              ? 'Opened file'
                              : isVideoDownload
                                ? 'Download video'
                                : 'Download photo'}
                        </span>
                      </button>
                    );
                  })()}

                  <button
                    type="button"
                    onClick={async () => {
                      const shareUrl = `${window.location.origin}${window.location.pathname}#news`;
                      const result = await shareContent({
                        title: `${activeArticle.title} — ${profile.shortName || 'Zhar FC'}`,
                        text: activeArticle.summary,
                        url: shareUrl,
                      });
                      if (result === 'copied') showActionFeedback('copied');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                  >
                    {actionFeedback === 'copied' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{actionFeedback === 'copied' ? 'Link copied' : 'Share'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      shareViaWhatsapp({
                        title: `${activeArticle.title} — ${profile.shortName || 'Zhar FC'}`,
                        text: activeArticle.summary,
                        url: `${window.location.origin}${window.location.pathname}#news`,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveArticle(null)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    Back to News
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveArticle(null);
                      onOpenTrials();
                    }}
                    className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg"
                  >
                    Register for Trials
                  </button>
                </div>
              </div>
            </div>
          </article>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {profile.name} · {profile.motto}
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={onBackHome} className="hover:text-sapphire-800">
              Home
            </button>
            <button type="button" onClick={onOpenStore} className="hover:text-sapphire-800">
              Store
            </button>
            <button type="button" onClick={onOpenHistory} className="hover:text-sapphire-800">
              History
            </button>
            <button type="button" onClick={onOpenAdmin} className="hover:text-sapphire-800">
              Admin Hub
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
