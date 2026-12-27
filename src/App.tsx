/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginGate } from './components/AdminLoginGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryPage } from './components/HistoryPage';
import { PublicSite } from './components/PublicSite';
import { StorePage } from './components/StorePage';
import { Toast, type ToastMessage } from './components/Toast';
import {
  logoutAdmin,
  type AdminSessionResult,
} from './lib/adminAuth';
import {
  fetchPublicClubProfile,
  fetchPublicSquad,
  fetchPublishedFixtures,
  fetchVisibleGallery,
  fetchVisibleHistory,
  fetchVisibleLeadership,
  fetchVisibleProducts,
  fetchVisibleSponsors,
} from './lib/data';
import {
  loadLocalGalleryPhotos,
  loadLocalMemberPhotos,
  loadLocalOriginalCrest,
} from './lib/localMedia';
import {
  DEFAULT_CLUB_PROFILE,
  type ClubProfile,
  type FixtureRecord,
  type GalleryItemRecord,
  type HistoryMilestoneRecord,
  type LeadershipMemberRecord,
  type SponsorRecord,
  type SquadPublicRecord,
  type StoreProductRecord,
} from './lib/types';

type AppRoute = 'public' | 'history' | 'store' | 'admin';

function readRoute(): AppRoute {
  if (window.location.hash === '#admin' || window.location.pathname === '/admin') return 'admin';
  if (window.location.hash === '#history' || window.location.pathname === '/history') return 'history';
  if (window.location.hash === '#store' || window.location.pathname === '/store') return 'store';
  return 'public';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => readRoute());

  // Public site data
  const [publicLoading, setPublicLoading] = useState(true);
  const [profile, setProfile] = useState<ClubProfile>(DEFAULT_CLUB_PROFILE);
  const [fixtures, setFixtures] = useState<FixtureRecord[]>([]);
  const [sponsors, setSponsors] = useState<SponsorRecord[]>([]);
  const [squad, setSquad] = useState<SquadPublicRecord[]>([]);
  const [gallery, setGallery] = useState<GalleryItemRecord[]>([]);
  const [history, setHistory] = useState<HistoryMilestoneRecord[]>([]);
  const [leadership, setLeadership] = useState<LeadershipMemberRecord[]>([]);
  const [products, setProducts] = useState<StoreProductRecord[]>([]);

  // Unaltered pixel-exact local media (IndexedDB)
  const [localCrestUrl, setLocalCrestUrl] = useState('');
  const [localGalleryItems, setLocalGalleryItems] = useState<GalleryItemRecord[]>([]);
  const [localLeadershipPhotos, setLocalLeadershipPhotos] = useState<Record<string, string>>({});
  const [localSquadPhotos, setLocalSquadPhotos] = useState<Record<string, string>>({});
  const [localAboutPhotos, setLocalAboutPhotos] = useState<Record<string, string>>({});
  const [localProductPhotos, setLocalProductPhotos] = useState<Record<string, string>>({});

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSessionResult | null>(null);

  const notify = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), kind, text });
  }, []);

  const refreshLocalMemberPhotos = useCallback(async () => {
    const [leadMap, squadMap, aboutMap, storeMap] = await Promise.all([
      loadLocalMemberPhotos('leadership'),
      loadLocalMemberPhotos('squad'),
      loadLocalMemberPhotos('about'),
      loadLocalMemberPhotos('store'),
    ]);
    setLocalLeadershipPhotos(leadMap);
    setLocalSquadPhotos(squadMap);
    setLocalAboutPhotos(aboutMap);
    setLocalProductPhotos(storeMap);
  }, []);

  const refreshLocalGallery = useCallback(async () => {
    const locals = await loadLocalGalleryPhotos();
    setLocalGalleryItems(
      locals.map((p) => ({
        id: p.id,
        title: p.title,
        caption: p.caption,
        category: p.category,
        imageUrl: p.dataUrl,
        takenDate: p.takenDate,
        visible: p.visible,
        isLocalOnly: true,
      })),
    );
  }, []);

  const loadPublicData = useCallback(async () => {
    try {
      const [
        nextProfile,
        nextFixtures,
        nextSponsors,
        nextSquad,
        nextGallery,
        nextHistory,
        nextLeadership,
        nextProducts,
      ] = await Promise.all([
        fetchPublicClubProfile(),
        fetchPublishedFixtures(),
        fetchVisibleSponsors(),
        fetchPublicSquad(),
        fetchVisibleGallery(),
        fetchVisibleHistory(),
        fetchVisibleLeadership(),
        fetchVisibleProducts(),
      ]);
      setProfile(nextProfile);
      setFixtures(nextFixtures);
      setSponsors(nextSponsors);
      setSquad(nextSquad);
      setGallery(nextGallery);
      setHistory(nextHistory);
      setLeadership(nextLeadership);
      setProducts(nextProducts);
    } catch (err) {
      console.error('Failed to load club data:', err);
    } finally {
      setPublicLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
    void loadLocalOriginalCrest().then(setLocalCrestUrl);
    void refreshLocalGallery();
    void refreshLocalMemberPhotos();
  }, [loadPublicData, refreshLocalGallery, refreshLocalMemberPhotos]);

  useEffect(() => {
    const syncHash = () => setRoute(readRoute());
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  function openAdminView() {
    window.location.hash = '#admin';
    setRoute('admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openHistoryView() {
    window.location.hash = '#history';
    setRoute('history');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openStoreView() {
    window.location.hash = '#store';
    setRoute('store');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openSectionOnHome(sectionId: string) {
    setRoute('public');
    window.location.hash = '';
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  function openPublicView() {
    window.location.hash = '';
    setRoute('public');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const handleProfileUpdated = useCallback((nextProfile: ClubProfile) => {
    setProfile(nextProfile);
  }, []);

  const handleAdminAuthenticated = useCallback(
    (session: AdminSessionResult) => {
      setAdminSession(session);
      notify('success', `Signed in as ${session.username}.`);
    },
    [notify],
  );

  const handleAdminSignOut = useCallback(async () => {
    await logoutAdmin();
    setAdminSession(null);
    notify('success', 'Signed out of Admin Hub.');
  }, [notify]);

  const handleAdminIdentityUpdated = useCallback((username: string) => {
    setAdminSession((prev) => (prev ? { ...prev, username } : prev));
  }, []);

  const visibleLocalGallery = localGalleryItems.filter((item) => item.visible);
  const combinedPublicGallery = [...visibleLocalGallery, ...gallery].sort(
    (a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title),
  );

  return (
    <ErrorBoundary>
      {route === 'admin' ? (
        adminSession ? (
          <AdminDashboard
            profile={profile}
            adminUsername={adminSession.username}
            localCrestUrl={localCrestUrl}
            localGalleryItems={localGalleryItems}
            localLeadershipPhotos={localLeadershipPhotos}
            localSquadPhotos={localSquadPhotos}
            localAboutPhotos={localAboutPhotos}
            localProductPhotos={localProductPhotos}
            onProfileUpdated={handleProfileUpdated}
            onAdminUsernameUpdated={handleAdminIdentityUpdated}
            onLocalCrestChanged={setLocalCrestUrl}
            onRefreshLocalGallery={refreshLocalGallery}
            onRefreshLocalMemberPhotos={refreshLocalMemberPhotos}
            onPublicDataChanged={loadPublicData}
            onViewPublicSite={openPublicView}
            onSignOut={() => void handleAdminSignOut()}
            onNotify={notify}
          />
        ) : (
          <AdminLoginGate
            clubName={profile.name}
            clubShortName={profile.shortName}
            crestUrl={localCrestUrl || profile.crestUrl}
            onAuthenticated={handleAdminAuthenticated}
            onBackToSite={openPublicView}
          />
        )
      ) : route === 'history' ? (
        <HistoryPage
          profile={profile}
          localCrestUrl={localCrestUrl}
          history={history}
          onBackHome={openPublicView}
          onOpenStore={openStoreView}
          onOpenTrials={() => openSectionOnHome('trials')}
          onOpenContact={() => openSectionOnHome('contact')}
          onOpenAdmin={openAdminView}
        />
      ) : route === 'store' ? (
        <StorePage
          profile={profile}
          localCrestUrl={localCrestUrl}
          products={products}
          localProductPhotos={localProductPhotos}
          onBackHome={openPublicView}
          onOpenHistory={openHistoryView}
          onOpenTrials={() => openSectionOnHome('trials')}
          onOpenContact={() => openSectionOnHome('contact')}
          onOpenAdmin={openAdminView}
        />
      ) : (
        <PublicSite
          profile={profile}
          localCrestUrl={localCrestUrl}
          localAboutPhotos={localAboutPhotos}
          fixtures={fixtures}
          sponsors={sponsors}
          squad={squad}
          localSquadPhotos={localSquadPhotos}
          leadership={leadership}
          localLeadershipPhotos={localLeadershipPhotos}
          gallery={combinedPublicGallery}
          loading={publicLoading}
          onOpenHistory={openHistoryView}
          onOpenStore={openStoreView}
          onOpenAdmin={openAdminView}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </ErrorBoundary>
  );
}
