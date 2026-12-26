import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_CLUB_PROFILE,
  sanitizeIdSegment,
  STARTER_GALLERY_ITEMS,
  STARTER_HISTORY_MILESTONES,
  STARTER_ROADMAP_ITEMS,
  VALIDATION_LIMITS,
  type AdminRole,
  type AdminUserRecord,
  type ChecklistItemRecord,
  type ClubProfile,
  type ExperienceLevel,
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

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

// Public Reads
export async function fetchPublicClubProfile(): Promise<ClubProfile> {
  const path = 'clubProfile/main';
  try {
    const snap = await getDoc(doc(db, 'clubProfile', 'main'));
    if (!snap.exists()) return { ...DEFAULT_CLUB_PROFILE };
    const data = snap.data() as Partial<ClubProfile>;
    return {
      ...DEFAULT_CLUB_PROFILE,
      ...data,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPublishedFixtures(): Promise<FixtureRecord[]> {
  const path = 'fixtures';
  try {
    const q = query(collection(db, path), where('published', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FixtureRecord, 'id'>) }))
      .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchVisibleSponsors(): Promise<SponsorRecord[]> {
  const path = 'sponsors';
  try {
    const q = query(collection(db, path), where('visible', '==', true), limit(30));
    const snap = await getDocs(q);
    const tierOrder = { principal: 0, kit: 1, community: 2 };
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SponsorRecord, 'id'>) }))
      .sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier] || a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublicSquad(): Promise<SquadPublicRecord[]> {
  const path = 'squadPublic';
  try {
    const q = query(collection(db, path), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SquadPublicRecord, 'id'>) }))
      .sort((a, b) => a.jerseyNumber - b.jerseyNumber || a.displayName.localeCompare(b.displayName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Public Trialist Submission (write-only)
export async function submitTrialApplication(input: {
  fullName: string;
  email: string;
  phone: string;
  preferredPosition: Position;
  experienceLevel: ExperienceLevel;
  availabilityNotes: string;
}): Promise<string> {
  const id = sanitizeIdSegment('trial');
  const path = `trialists/${id}`;
  const fullName = clamp(input.fullName, VALIDATION_LIMITS.fullNameMax);
  const email = clamp(input.email, VALIDATION_LIMITS.emailMax).toLowerCase();
  const phone = clamp(input.phone, VALIDATION_LIMITS.phoneMax);
  const availabilityNotes = clamp(input.availabilityNotes, VALIDATION_LIMITS.shortNotesMax);

  if (fullName.length < 2) throw new Error('Please enter your full name.');
  if (!VALIDATION_LIMITS.emailRegex.test(email)) throw new Error('Please enter a valid email address.');
  if (phone.length < 5) throw new Error('Please enter a valid phone number.');

  try {
    await setDoc(doc(db, 'trialists', id), {
      fullName,
      email,
      phone,
      preferredPosition: input.preferredPosition,
      experienceLevel: input.experienceLevel,
      availabilityNotes,
      status: 'new',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// Admin Role Verification
export async function checkAdminDoc(uid: string): Promise<AdminUserRecord | null> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<AdminUserRecord, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// Admin Reads
export async function fetchAllChecklistItems(): Promise<ChecklistItemRecord[]> {
  const path = 'checklist';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ChecklistItemRecord, 'id'>) }))
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllPlayersPrivate(): Promise<PlayerPrivateRecord[]> {
  const path = 'players';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PlayerPrivateRecord, 'id'>) }))
      .sort((a, b) => a.jerseyNumber - b.jerseyNumber || a.fullName.localeCompare(b.fullName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllTrialists(): Promise<TrialistRecord[]> {
  const path = 'trialists';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TrialistRecord, 'id'>) }))
      .sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() ?? 0;
        const bTime = b.createdAt?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllFixturesAdmin(): Promise<FixtureRecord[]> {
  const path = 'fixtures';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FixtureRecord, 'id'>) }))
      .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllTransactions(): Promise<TransactionRecord[]> {
  const path = 'transactions';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TransactionRecord, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllSponsorsAdmin(): Promise<SponsorRecord[]> {
  const path = 'sponsors';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SponsorRecord, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAdmins(): Promise<AdminUserRecord[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(30)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminUserRecord, 'id'>) }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Club Profile Save
export async function saveClubProfile(profile: ClubProfile): Promise<void> {
  const path = 'clubProfile/main';
  const payload = {
    name: clamp(profile.name, VALIDATION_LIMITS.clubNameMax),
    shortName: clamp(profile.shortName, VALIDATION_LIMITS.shortNameMax),
    nickname: clamp(profile.nickname, VALIDATION_LIMITS.nicknameMax),
    motto: clamp(profile.motto, VALIDATION_LIMITS.mottoMax),
    foundedYear: Math.min(2100, Math.max(1850, Math.round(Number(profile.foundedYear) || 2026))),
    city: clamp(profile.city, VALIDATION_LIMITS.cityMax),
    homeGround: clamp(profile.homeGround, VALIDATION_LIMITS.homeGroundMax),
    league: clamp(profile.league, VALIDATION_LIMITS.leagueMax),
    tagline: clamp(profile.tagline, VALIDATION_LIMITS.taglineMax),
    mission: clamp(profile.mission, VALIDATION_LIMITS.missionMax),
    trainingSchedule: clamp(profile.trainingSchedule, VALIDATION_LIMITS.trainingScheduleMax),
    contactEmail: clamp(profile.contactEmail, VALIDATION_LIMITS.emailMax).toLowerCase(),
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
    updatedAt: serverTimestamp(),
  };

  if (payload.name.length < 2 || payload.shortName.length < 2) {
    throw new Error('Club name and short name must be at least 2 characters.');
  }
  if (!VALIDATION_LIMITS.emailRegex.test(payload.contactEmail)) {
    throw new Error('Please enter a valid contact email address.');
  }

  try {
    await setDoc(doc(db, 'clubProfile', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Checklist CRUD + Explicit One-Time Starter Roadmap Seed (10 items)
export async function saveChecklistItem(
  item: Omit<ChecklistItemRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('task');
  const path = `checklist/${id}`;
  const title = clamp(item.title, VALIDATION_LIMITS.titleMax);
  if (title.length < 2) throw new Error('Task title must be at least 2 characters.');

  try {
    if (existingId) {
      await updateDoc(doc(db, 'checklist', id), {
        title,
        category: item.category,
        priority: item.priority,
        owner: clamp(item.owner, VALIDATION_LIMITS.ownerMax),
        dueDate: clamp(item.dueDate, 20),
        status: item.status,
        notes: clamp(item.notes, VALIDATION_LIMITS.notesMax),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'checklist', id), {
        title,
        category: item.category,
        priority: item.priority,
        owner: clamp(item.owner, VALIDATION_LIMITS.ownerMax),
        dueDate: clamp(item.dueDate, 20),
        status: item.status,
        notes: clamp(item.notes, VALIDATION_LIMITS.notesMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleChecklistStatus(item: ChecklistItemRecord): Promise<void> {
  const nextStatus = item.status === 'done' ? 'todo' : 'done';
  const path = `checklist/${item.id}`;
  try {
    await updateDoc(doc(db, 'checklist', item.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChecklistItem(id: string): Promise<void> {
  const path = `checklist/${id}`;
  try {
    await deleteDoc(doc(db, 'checklist', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadStarterRoadmap(): Promise<void> {
  const path = 'checklist (batch seed)';
  try {
    const batch = writeBatch(db);
    STARTER_ROADMAP_ITEMS.forEach((entry, index) => {
      const ref = doc(db, 'checklist', `starter_${index + 1}`);
      batch.set(ref, {
        title: entry.title,
        category: entry.category,
        priority: entry.priority,
        owner: entry.owner,
        dueDate: entry.dueDate,
        status: 'todo',
        notes: entry.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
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

  try {
    const batch = writeBatch(db);
    const privRef = doc(db, 'players', id);
    const pubRef = doc(db, 'squadPublic', id);

    if (existingId) {
      batch.update(privRef, {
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
        updatedAt: serverTimestamp(),
      });
      batch.update(pubRef, {
        displayName: clamp(fullName, VALIDATION_LIMITS.displayNameMax),
        position: input.position,
        jerseyNumber,
        isCaptain: Boolean(input.isCaptain),
        photoUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(privRef, {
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
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(pubRef, {
        displayName: clamp(fullName, VALIDATION_LIMITS.displayNameMax),
        position: input.position,
        jerseyNumber,
        isCaptain: Boolean(input.isCaptain),
        photoUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `players/${id}`);
  }
}

export async function deletePlayerWithPublicSync(id: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'players', id));
    batch.delete(doc(db, 'squadPublic', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `players/${id}`);
  }
}

// Trialist Actions + Atomic Promote to Squad
export async function updateTrialistStatus(
  id: string,
  status: TrialistRecord['status'],
  adminNotes?: string,
): Promise<void> {
  const path = `trialists/${id}`;
  const updateData: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (adminNotes !== undefined) {
    updateData.adminNotes = clamp(adminNotes, VALIDATION_LIMITS.shortNotesMax);
  }
  try {
    await updateDoc(doc(db, 'trialists', id), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTrialist(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'trialists', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `trialists/${id}`);
  }
}

export async function promoteTrialistToSquad(
  trialist: TrialistRecord,
  jerseyNumber: number,
): Promise<string> {
  const playerId = sanitizeIdSegment('player');
  const safeJersey = Math.min(99, Math.max(1, Math.round(jerseyNumber || 1)));
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'trialists', trialist.id), {
      status: 'promoted',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'players', playerId), {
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
      notes: trialist.availabilityNotes ? `Promoted from trials. ${clamp(trialist.availabilityNotes, 300)}` : 'Promoted from trials.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'squadPublic', playerId), {
      displayName: clamp(trialist.fullName, VALIDATION_LIMITS.displayNameMax),
      position: trialist.preferredPosition,
      jerseyNumber: safeJersey,
      isCaptain: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return playerId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `trialists/${trialist.id} -> players/${playerId}`);
  }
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

  const payload: Record<string, unknown> = {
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
    updatedAt: serverTimestamp(),
  };

  if (typeof input.homeScore === 'number' && !Number.isNaN(input.homeScore)) {
    payload.homeScore = Math.min(99, Math.max(0, Math.round(input.homeScore)));
  }
  if (typeof input.awayScore === 'number' && !Number.isNaN(input.awayScore)) {
    payload.awayScore = Math.min(99, Math.max(0, Math.round(input.awayScore)));
  }

  try {
    if (existingId) {
      await updateDoc(doc(db, 'fixtures', id), payload);
    } else {
      await setDoc(doc(db, 'fixtures', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `fixtures/${id}`);
  }
}

export async function deleteFixture(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'fixtures', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `fixtures/${id}`);
  }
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

  try {
    if (existingId) {
      await updateDoc(doc(db, 'transactions', id), {
        title,
        kind: input.kind,
        category: input.category,
        amount,
        date: clamp(input.date, 20),
        status: input.status,
        reference: clamp(input.reference, VALIDATION_LIMITS.referenceMax),
        notes: clamp(input.notes, VALIDATION_LIMITS.shortNotesMax),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'transactions', id), {
        title,
        kind: input.kind,
        category: input.category,
        amount,
        date: clamp(input.date, 20),
        status: input.status,
        reference: clamp(input.reference, VALIDATION_LIMITS.referenceMax),
        notes: clamp(input.notes, VALIDATION_LIMITS.shortNotesMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `transactions/${id}`);
  }
}

export async function deleteTransaction(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'transactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `transactions/${id}`);
  }
}

// Sponsors CRUD
export async function saveSponsor(
  input: Omit<SponsorRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('spon');
  const name = clamp(input.name, VALIDATION_LIMITS.sponsorNameMax);
  if (name.length < 2) throw new Error('Sponsor name must be at least 2 characters.');

  try {
    if (existingId) {
      await updateDoc(doc(db, 'sponsors', id), {
        name,
        tier: input.tier,
        websiteUrl: clamp(input.websiteUrl, VALIDATION_LIMITS.urlMax),
        contribution: clamp(input.contribution, VALIDATION_LIMITS.contributionMax),
        visible: Boolean(input.visible),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'sponsors', id), {
        name,
        tier: input.tier,
        websiteUrl: clamp(input.websiteUrl, VALIDATION_LIMITS.urlMax),
        contribution: clamp(input.contribution, VALIDATION_LIMITS.contributionMax),
        visible: Boolean(input.visible),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `sponsors/${id}`);
  }
}

export async function deleteSponsor(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'sponsors', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `sponsors/${id}`);
  }
}

// Admin Allowlist CRUD
export async function saveAdminUser(
  uid: string,
  input: { email: string; displayName: string; role: AdminRole },
): Promise<void> {
  const cleanUid = uid.trim();
  if (!VALIDATION_LIMITS.idRegex.test(cleanUid) || cleanUid.length < 4) {
    throw new Error('Please enter a valid Firebase User ID.');
  }
  const email = clamp(input.email, VALIDATION_LIMITS.emailMax).toLowerCase();
  if (!VALIDATION_LIMITS.emailRegex.test(email)) {
    throw new Error('Please enter a valid email address.');
  }
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email,
      displayName: clamp(input.displayName, VALIDATION_LIMITS.displayNameMax),
      role: input.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

// Gallery CRUD
export async function fetchVisibleGallery(): Promise<GalleryItemRecord[]> {
  const path = 'gallery';
  try {
    const q = query(collection(db, path), where('visible', '==', true), limit(48));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItemRecord, 'id'>) }))
      .sort((a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllGalleryAdmin(): Promise<GalleryItemRecord[]> {
  const path = 'gallery';
  try {
    const snap = await getDocs(query(collection(db, path), limit(80)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItemRecord, 'id'>) }))
      .sort((a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveGalleryItem(
  input: Omit<GalleryItemRecord, 'id' | 'createdAt' | 'updatedAt' | 'isLocalOnly'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || sanitizeIdSegment('photo');
  const title = clamp(input.title, VALIDATION_LIMITS.galleryTitleMax);
  const imageUrl = clamp(input.imageUrl, VALIDATION_LIMITS.crestUrlMax);
  if (title.length < 2) throw new Error('Photo title must be at least 2 characters.');
  if (!imageUrl.startsWith('http://') && !imageUrl.startsWith('https://') && !imageUrl.startsWith('/src/assets/')) {
    throw new Error('Please provide a valid https:// image link or upload a local file.');
  }

  try {
    if (existingId) {
      await updateDoc(doc(db, 'gallery', id), {
        title,
        caption: clamp(input.caption, VALIDATION_LIMITS.galleryCaptionMax),
        category: input.category,
        imageUrl,
        takenDate: clamp(input.takenDate, 20),
        visible: Boolean(input.visible),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'gallery', id), {
        title,
        caption: clamp(input.caption, VALIDATION_LIMITS.galleryCaptionMax),
        category: input.category,
        imageUrl,
        takenDate: clamp(input.takenDate, 20),
        visible: Boolean(input.visible),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `gallery/${id}`);
  }
}

export async function deleteGalleryItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'gallery', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `gallery/${id}`);
  }
}

export async function loadStarterGallery(): Promise<void> {
  try {
    const batch = writeBatch(db);
    STARTER_GALLERY_ITEMS.forEach((item, index) => {
      batch.set(doc(db, 'gallery', `club_photo_${index + 1}`), {
        title: item.title,
        caption: item.caption,
        category: item.category,
        imageUrl: item.imageUrl,
        takenDate: item.takenDate,
        visible: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'gallery (batch seed)');
  }
}

// Club History Milestones CRUD
export async function fetchVisibleHistory(): Promise<HistoryMilestoneRecord[]> {
  const path = 'history';
  try {
    const q = query(collection(db, path), where('visible', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<HistoryMilestoneRecord, 'id'>) }))
      .sort((a, b) => a.year - b.year || a.dateLabel.localeCompare(b.dateLabel));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllHistoryAdmin(): Promise<HistoryMilestoneRecord[]> {
  const path = 'history';
  try {
    const snap = await getDocs(query(collection(db, path), limit(80)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<HistoryMilestoneRecord, 'id'>) }))
      .sort((a, b) => a.year - b.year || a.dateLabel.localeCompare(b.dateLabel));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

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

  try {
    if (existingId) {
      await updateDoc(doc(db, 'history', id), {
        year,
        dateLabel,
        title,
        category: input.category,
        summary,
        visible: Boolean(input.visible),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'history', id), {
        year,
        dateLabel,
        title,
        category: input.category,
        summary,
        visible: Boolean(input.visible),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `history/${id}`);
  }
}

export async function deleteHistoryMilestone(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'history', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `history/${id}`);
  }
}

export async function loadStarterHistory(): Promise<void> {
  try {
    const batch = writeBatch(db);
    STARTER_HISTORY_MILESTONES.forEach((item, index) => {
      batch.set(doc(db, 'history', `founding_${index + 1}`), {
        year: item.year,
        dateLabel: item.dateLabel,
        title: item.title,
        category: item.category,
        summary: item.summary,
        visible: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'history (batch seed)');
  }
}

// Executive Members & Club Staff CRUD
export async function fetchVisibleLeadership(): Promise<LeadershipMemberRecord[]> {
  const path = 'leadership';
  try {
    const q = query(collection(db, path), where('visible', '==', true), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<LeadershipMemberRecord, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.fullName.localeCompare(b.fullName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllLeadershipAdmin(): Promise<LeadershipMemberRecord[]> {
  const path = 'leadership';
  try {
    const snap = await getDocs(query(collection(db, path), limit(80)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<LeadershipMemberRecord, 'id'>) }))
      .sort(
        (a, b) =>
          a.group.localeCompare(b.group) ||
          a.sortOrder - b.sortOrder ||
          a.fullName.localeCompare(b.fullName),
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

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

  try {
    if (existingId) {
      await updateDoc(doc(db, 'leadership', id), {
        fullName,
        roleTitle,
        group: input.group,
        bio,
        photoUrl,
        sortOrder,
        visible: Boolean(input.visible),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'leadership', id), {
        fullName,
        roleTitle,
        group: input.group,
        bio,
        photoUrl,
        sortOrder,
        visible: Boolean(input.visible),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `leadership/${id}`);
  }
}

export async function deleteLeadershipMember(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leadership', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leadership/${id}`);
  }
}
