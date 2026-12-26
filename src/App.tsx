/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryPage } from './components/HistoryPage';
import { PublicSite } from './components/PublicSite';
import { Toast, type ToastMessage } from './components/Toast';
import {
  checkAdminDoc,
  fetchPublicClubProfile,
  fetchPublicSquad,
  fetchPublishedFixtures,
  fetchVisibleGallery,
  fetchVisibleHistory,
  fetchVisibleLeadership,
  fetchVisibleSponsors,
} from './lib/data';
import {
  auth,
  FOUNDER_EMAIL,
  getReadableErrorMessage,
  googleProvider,
} from './lib/firebase';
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

  // Auth readiness gate
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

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

  const notify = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), kind, text });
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
      console.error('Failed to load public club data:', err);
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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError('');

      if (!nextUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      const verifiedFounder =
        nextUser.emailVerified &&
        nextUser.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase();

      if (verifiedFounder) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      setCheckingRole(true);
      try {
        const adminDoc = await checkAdminDoc(nextUser.uid);
        setIsAdmin(Boolean(adminDoc && nextUser.emailVerified));
      } catch {
        setIsAdmin(false);
      } finally {
        setCheckingRole(false);
        setAuthReady(true);
      }
    });

    return unsubscribe;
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

  async function handleSignIn() {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(getReadableErrorMessage(err));
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOut(auth);
      openPublicView();
      notify('success', 'Signed out of admin hub.');
    } catch (err) {
      notify('error', getReadableErrorMessage(err));
    }
  }

  const handleProfileUpdated = useCallback((nextProfile: ClubProfile) => {
    setProfile(nextProfile);
  }, []);

  const visibleLocalGallery = localGalleryItems.filter((item) => item.visible);
  const combinedPublicGallery = [...visibleLocalGallery, ...gallery].sort(
    (a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title),
  );

  return (
    <ErrorBoundary>
      {route === 'admin' ? (
        !authReady || checkingRole ? (
          <div className="min-h-screen bg-slate-50 flex items-center justify-center">
            <p className="text-sm text-slate-500">Checking session…</p>
          </div>
        ) : user && isAdmin ? (
          <AdminDashboard
            user={user}
            profile={profile}
            localCrestUrl={localCrestUrl}
            localGalleryItems={localGalleryItems}
            localLeadershipPhotos={localLeadershipPhotos}
            localSquadPhotos={localSquadPhotos}
            onProfileUpdated={handleProfileUpdated}
            onLocalCrestChanged={setLocalCrestUrl}
            onRefreshLocalGallery={refreshLocalGallery}
            onRefreshLocalMemberPhotos={refreshLocalMemberPhotos}
            onPublicDataChanged={loadPublicData}
            onViewPublicSite={openPublicView}
            onSignOut={() => void handleSignOut()}
            onNotify={notify}
          />
        ) : (
          <AdminAuthGate
            profile={profile}
            localCrestUrl={localCrestUrl}
            user={user}
            authError={authError}
            signingIn={signingIn}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onBackToSite={openPublicView}
          />
        )
      ) : route === 'history' ? (
        <HistoryPage
          profile={profile}
          localCrestUrl={localCrestUrl}
          history={history}
          isSignedIn={Boolean(user && isAdmin)}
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
          isSignedIn={Boolean(user && isAdmin)}
          onOpenHistory={openHistoryView}
          onOpenAdmin={openAdminView}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </ErrorBoundary>
  );
}
