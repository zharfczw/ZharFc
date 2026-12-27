import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  ExternalLink,
  History,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  RefreshCw,
  Settings,
  ShoppingBag,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';
import { BudgetView } from './admin/BudgetView';
import { ChecklistView } from './admin/ChecklistView';
import { FixturesView } from './admin/FixturesView';
import { GalleryView } from './admin/GalleryView';
import { HistoryView } from './admin/HistoryView';
import { LeadershipView } from './admin/LeadershipView';
import { NewsView } from './admin/NewsView';
import { OverviewView, type AdminTab } from './admin/OverviewView';
import { SettingsView } from './admin/SettingsView';
import { SquadTrialistsView } from './admin/SquadTrialistsView';
import { StoreView } from './admin/StoreView';
import {
  fetchAllAlbumsAdmin,
  fetchAllChecklistItems,
  fetchAllFixturesAdmin,
  fetchAllGalleryAdmin,
  fetchAllHistoryAdmin,
  fetchAllLeadershipAdmin,
  fetchAllNewsAdmin,
  fetchAllPlayersPrivate,
  fetchAllProductsAdmin,
  fetchAllSponsorsAdmin,
  fetchAllTransactions,
  fetchAllTrialists,
  fetchPublicClubProfile,
  loadStarterGallery,
  loadStarterHistory,
  loadStarterNews,
  loadStarterRoadmap,
  loadStarterStoreProducts,
} from '../lib/data';
import { getReadableErrorMessage } from '../lib/firebase';
import type {
  ChecklistItemRecord,
  ClubProfile,
  FixtureRecord,
  GalleryAlbumRecord,
  GalleryItemRecord,
  HistoryMilestoneRecord,
  LeadershipMemberRecord,
  NewsArticleRecord,
  PlayerPrivateRecord,
  SponsorRecord,
  StoreProductRecord,
  TransactionRecord,
  TrialistRecord,
} from '../lib/types';

interface AdminDashboardProps {
  profile: ClubProfile;
  adminUsername: string;
  localCrestUrl: string;
  localGalleryItems: GalleryItemRecord[];
  localLeadershipPhotos: Record<string, string>;
  localSquadPhotos: Record<string, string>;
  localAboutPhotos: Record<string, string>;
  localProductPhotos: Record<string, string>;
  localNewsPhotos: Record<string, string>;
  localNewsVideos: Record<string, string>;
  onProfileUpdated: (nextProfile: ClubProfile) => void;
  onAdminUsernameUpdated: (username: string) => void;
  onLocalCrestChanged: (dataUrl: string) => void;
  onRefreshLocalGallery: () => Promise<void>;
  onRefreshLocalMemberPhotos: () => Promise<void>;
  onRefreshLocalNewsVideos: () => Promise<void>;
  onPublicDataChanged: () => Promise<void>;
  onViewPublicSite: () => void;
  onSignOut: () => void;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'checklist', label: 'Launch Checklist', icon: CheckSquare },
  { id: 'squad', label: 'Squad & Trialists', icon: Users },
  { id: 'leadership', label: 'Executive & Staff', icon: UserCog },
  { id: 'fixtures', label: 'Fixtures & Training', icon: CalendarDays },
  { id: 'budget', label: 'Budget & Dues', icon: Wallet },
  { id: 'gallery', label: 'Gallery', icon: Images },
  { id: 'news', label: 'News', icon: Newspaper },
  { id: 'store', label: 'Store', icon: ShoppingBag },
  { id: 'history', label: 'History & Honours', icon: History },
  { id: 'settings', label: 'Club Settings', icon: Settings },
];

export function AdminDashboard({
  profile,
  adminUsername,
  localCrestUrl,
  localGalleryItems,
  localLeadershipPhotos,
  localSquadPhotos,
  localAboutPhotos,
  localProductPhotos,
  localNewsPhotos,
  localNewsVideos,
  onProfileUpdated,
  onAdminUsernameUpdated,
  onLocalCrestChanged,
  onRefreshLocalGallery,
  onRefreshLocalMemberPhotos,
  onRefreshLocalNewsVideos,
  onPublicDataChanged,
  onViewPublicSite,
  onSignOut,
  onNotify,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [seeding, setSeeding] = useState(false);

  const [checklist, setChecklist] = useState<ChecklistItemRecord[]>([]);
  const [players, setPlayers] = useState<PlayerPrivateRecord[]>([]);
  const [trialists, setTrialists] = useState<TrialistRecord[]>([]);
  const [fixtures, setFixtures] = useState<FixtureRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [gallery, setGallery] = useState<GalleryItemRecord[]>([]);
  const [albums, setAlbums] = useState<GalleryAlbumRecord[]>([]);
  const [history, setHistory] = useState<HistoryMilestoneRecord[]>([]);
  const [leadership, setLeadership] = useState<LeadershipMemberRecord[]>([]);
  const [sponsors, setSponsors] = useState<SponsorRecord[]>([]);
  const [products, setProducts] = useState<StoreProductRecord[]>([]);
  const [news, setNews] = useState<NewsArticleRecord[]>([]);

  const loadAll = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      try {
        const [
          freshProfile,
          nextChecklist,
          nextPlayers,
          nextTrialists,
          nextFixtures,
          nextTransactions,
          nextGallery,
          nextAlbums,
          nextHistory,
          nextLeadership,
          nextSponsors,
          nextProducts,
          nextNews,
        ] = await Promise.all([
          fetchPublicClubProfile(),
          fetchAllChecklistItems(),
          fetchAllPlayersPrivate(),
          fetchAllTrialists(),
          fetchAllFixturesAdmin(),
          fetchAllTransactions(),
          fetchAllGalleryAdmin(),
          fetchAllAlbumsAdmin(),
          fetchAllHistoryAdmin(),
          fetchAllLeadershipAdmin(),
          fetchAllSponsorsAdmin(),
          fetchAllProductsAdmin(),
          fetchAllNewsAdmin(),
        ]);
        onProfileUpdated(freshProfile);
        setChecklist(nextChecklist);
        setPlayers(nextPlayers);
        setTrialists(nextTrialists);
        setFixtures(nextFixtures);
        setTransactions(nextTransactions);
        setGallery(nextGallery);
        setAlbums(nextAlbums);
        setHistory(nextHistory);
        setLeadership(nextLeadership);
        setSponsors(nextSponsors);
        setProducts(nextProducts);
        setNews(nextNews);
      } catch (err) {
        setLoadError(getReadableErrorMessage(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onProfileUpdated],
  );

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  const handleRefreshAndSyncPublic = useCallback(async () => {
    await loadAll(true);
    await onPublicDataChanged();
  }, [loadAll, onPublicDataChanged]);

  async function handleLoadStarterRoadmap() {
    setSeeding(true);
    try {
      await loadStarterRoadmap();
      await loadAll(true);
      onNotify('success', 'Loaded the 10-step Zhar FC founding roadmap.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  }

  async function handleLoadStarterGallery() {
    setSeeding(true);
    try {
      await loadStarterGallery();
      await handleRefreshAndSyncPublic();
      onNotify('success', 'Loaded starter club photos into the Gallery.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  }

  async function handleLoadStarterHistory() {
    setSeeding(true);
    try {
      await loadStarterHistory();
      await handleRefreshAndSyncPublic();
      onNotify('success', 'Loaded Zhar FC founding timeline milestones.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  }

  async function handleLoadStarterStoreProducts() {
    setSeeding(true);
    try {
      await loadStarterStoreProducts();
      await handleRefreshAndSyncPublic();
      onNotify('success', 'Loaded starter products into the Club Store.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  }

  async function handleLoadStarterNews() {
    setSeeding(true);
    try {
      await loadStarterNews();
      await handleRefreshAndSyncPublic();
      onNotify('success', 'Loaded starter articles into Club News.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];
  const newTrialistCount = trialists.filter((t) => t.status === 'new').length;
  const crestSrc = localCrestUrl || profile.crestUrl;

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-md border border-slate-200 p-0.5 bg-white shrink-0">
            <ImageWithFallback
              src={crestSrc}
              alt={`${profile.name} crest`}
              className="w-full h-full object-contain"
              fallbackLabel="ZFC"
              variant="crest"
            />
          </div>
          <span className="font-display text-sm font-bold text-slate-900 truncate">
            {profile.shortName || 'Zhar FC'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-sapphire-50 text-sapphire-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'squad' && newTrialistCount > 0 && (
                <span className="font-mono text-xs font-semibold text-sapphire-700 tabular-nums">
                  {newTrialistCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-1">
        <button
          type="button"
          onClick={onViewPublicSite}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Public Website</span>
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
        <div className="pt-2 px-3">
          <p className="text-xs font-medium text-slate-800 truncate">
            {adminUsername}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            Saved in this browser
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[85vw] bg-white h-full border-r border-slate-200 z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                {profile.shortName}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => void handleRefreshAndSyncPublic()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {loadError && (
            <div
              role="alert"
              className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-center justify-between gap-4"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadAll(true)}
                className="font-medium underline whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-6 animate-pulse">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl" />
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-xl" />
            </div>
          ) : activeTab === 'overview' ? (
            <OverviewView
              checklist={checklist}
              players={players}
              trialists={trialists}
              fixtures={fixtures}
              transactions={transactions}
              seeding={seeding}
              onNavigate={setActiveTab}
              onLoadStarterRoadmap={() => void handleLoadStarterRoadmap()}
            />
          ) : activeTab === 'checklist' ? (
            <ChecklistView
              items={checklist}
              seeding={seeding}
              onRefresh={handleRefreshAndSyncPublic}
              onLoadStarterRoadmap={handleLoadStarterRoadmap}
              onNotify={onNotify}
            />
          ) : activeTab === 'squad' ? (
            <SquadTrialistsView
              players={players}
              trialists={trialists}
              localPhotos={localSquadPhotos}
              onRefresh={handleRefreshAndSyncPublic}
              onRefreshLocalPhotos={onRefreshLocalMemberPhotos}
              onNotify={onNotify}
            />
          ) : activeTab === 'leadership' ? (
            <LeadershipView
              items={leadership}
              localPhotos={localLeadershipPhotos}
              onRefresh={handleRefreshAndSyncPublic}
              onRefreshLocalPhotos={onRefreshLocalMemberPhotos}
              onNotify={onNotify}
            />
          ) : activeTab === 'fixtures' ? (
            <FixturesView
              fixtures={fixtures}
              defaultVenue={profile.homeGround}
              onRefresh={handleRefreshAndSyncPublic}
              onNotify={onNotify}
            />
          ) : activeTab === 'budget' ? (
            <BudgetView
              transactions={transactions}
              onRefresh={handleRefreshAndSyncPublic}
              onNotify={onNotify}
            />
          ) : activeTab === 'gallery' ? (
            <GalleryView
              items={gallery}
              localItems={localGalleryItems}
              albums={albums}
              seeding={seeding}
              onRefresh={handleRefreshAndSyncPublic}
              onRefreshLocal={onRefreshLocalGallery}
              onLoadStarterGallery={handleLoadStarterGallery}
              onNotify={onNotify}
            />
          ) : activeTab === 'news' ? (
            <NewsView
              articles={news}
              localPhotos={localNewsPhotos}
              localVideos={localNewsVideos}
              seeding={seeding}
              onRefresh={handleRefreshAndSyncPublic}
              onRefreshLocalPhotos={onRefreshLocalMemberPhotos}
              onRefreshLocalVideos={onRefreshLocalNewsVideos}
              onLoadStarterNews={handleLoadStarterNews}
              onNotify={onNotify}
            />
          ) : activeTab === 'store' ? (
            <StoreView
              products={products}
              localPhotos={localProductPhotos}
              seeding={seeding}
              onRefresh={handleRefreshAndSyncPublic}
              onRefreshLocalPhotos={onRefreshLocalMemberPhotos}
              onLoadStarterProducts={handleLoadStarterStoreProducts}
              onNotify={onNotify}
            />
          ) : activeTab === 'history' ? (
            <HistoryView
              items={history}
              seeding={seeding}
              onRefresh={handleRefreshAndSyncPublic}
              onLoadStarterHistory={handleLoadStarterHistory}
              onNotify={onNotify}
            />
          ) : (
            <SettingsView
              profile={profile}
              adminUsername={adminUsername}
              localCrestUrl={localCrestUrl}
              localAboutPhotos={localAboutPhotos}
              sponsors={sponsors}
              onRefresh={handleRefreshAndSyncPublic}
              onAdminUsernameUpdated={onAdminUsernameUpdated}
              onLocalCrestChanged={onLocalCrestChanged}
              onRefreshLocalAboutPhotos={onRefreshLocalMemberPhotos}
              onNotify={onNotify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
