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
import { Toast, type ToastMessage } from './components/Toast';
import {
  logoutAdmin,
  setOnAdminUnauthorized,
  type AdminAuthSource,
  type AdminSessionResult,
} from './lib/adminAuth';
import {
  fetchPublicClubProfile,
  fetchPublicSquad,
  fetchPublishedFixtures,
  fetchVisibleGallery,
  fetchVisibleHistory,
  fetchVisibleLeadership,
  fetchVisibleSponsors,
  invalidateClubDataCaches,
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
} from './lib/types';

type AppRoute = 'public' | 'history' | 'admin';

function readRoute(): AppRoute {
  if (window.location.hash === '#admin' || window.location.pathname === '/admin') return 'admin';
  if (window.location.hash === '#history' || window.location.pathname === '/history') return 'history';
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

  // Unaltered pixel-exact local media (IndexedDB)
  const [localCrestUrl, setLocalCrestUrl] = useState('');
  const [localGalleryItems, setLocalGalleryItems] = useState<GalleryItemRecord[]>([]);
  const [localLeadershipPhotos, setLocalLeadershipPhotos] = useState<Record<string, string>>({});
  const [localSquadPhotos, setLocalSquadPhotos] = useState<Record<string, string>>({});

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [adminSession, setAdminSession] = useState<{
    username: string;
    source: Exclude<AdminAuthSource, 'none'>;
  } | null>(null);

  const notify = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), kind, text });
  }, []);

  useEffect(() => {
    setOnAdminUnauthorized(() => {
      setAdminSession(null);
      invalidateClubDataCaches();
    });
    return () => setOnAdminUnauthorized(null);
  }, []);

  const refreshLocalMemberPhotos = useCallback(async () => {
    const [leadMap, squadMap] = await Promise.all([
      loadLocalMemberPhotos('leadership'),
      loadLocalMemberPhotos('squad'),
    ]);
    setLocalLeadershipPhotos(leadMap);
    setLocalSquadPhotos(squadMap);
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
      ] = await Promise.all([
        fetchPublicClubProfile(),
        fetchPublishedFixtures(),
        fetchVisibleSponsors(),
        fetchPublicSquad(),
        fetchVisibleGallery(),
        fetchVisibleHistory(),
        fetchVisibleLeadership(),
      ]);
      setProfile(nextProfile);
      setFixtures(nextFixtures);
      setSponsors(nextSponsors);
      setSquad(nextSquad);
      setGallery(nextGallery);
      setHistory(nextHistory);
      setLeadership(nextLeadership);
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
      invalidateClubDataCaches();
      setAdminSession({ username: session.username, source: session.source });
      notify('success', `Signed in as ${session.username}.`);
    },
    [notify],
  );

  const handleAdminSignOut = useCallback(async () => {
    await logoutAdmin();
    invalidateClubDataCaches();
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
            authSource={adminSession.source}
            localCrestUrl={localCrestUrl}
            localGalleryItems={localGalleryItems}
            localLeadershipPhotos={localLeadershipPhotos}
            localSquadPhotos={localSquadPhotos}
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
          onOpenTrials={() => openSectionOnHome('trials')}
          onOpenContact={() => openSectionOnHome('contact')}
          onOpenAdmin={openAdminView}
        />
      ) : (
        <PublicSite
          profile={profile}
          localCrestUrl={localCrestUrl}
          fixtures={fixtures}
          sponsors={sponsors}
          squad={squad}
          localSquadPhotos={localSquadPhotos}
          leadership={leadership}
          localLeadershipPhotos={localLeadershipPhotos}
          gallery={combinedPublicGallery}
          loading={publicLoading}
          onOpenHistory={openHistoryView}
          onOpenAdmin={openAdminView}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </ErrorBoundary>
  );
}
