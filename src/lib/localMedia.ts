// IndexedDB helper for pixel-exact local image previews (unaltered original logo & local gallery photos).
// Keeps binary/data URLs completely out of Firestore (respecting the 1MB doc limit and security rules).

const DB_NAME = 'zhar_fc_local_media';
const DB_VERSION = 3;
const STORE_CREST = 'crest';
const STORE_GALLERY = 'local_gallery';
const STORE_MEMBER_PHOTOS = 'member_photos';
const STORE_VIDEOS = 'videos';

export const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB

export type MemberPhotoScope = 'leadership' | 'squad' | 'about' | 'store' | 'news';
export type VideoScope = 'gallery' | 'news';

export interface LocalGalleryPhoto {
  id: string;
  title: string;
  caption: string;
  category: 'matchday' | 'training' | 'kit' | 'grounds' | 'community';
  dataUrl: string;
  mediaType?: 'image' | 'video';
  album?: string;
  takenDate: string;
  visible: boolean;
  createdAtMs: number;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CREST)) {
        db.createObjectStore(STORE_CREST);
      }
      if (!db.objectStoreNames.contains(STORE_GALLERY)) {
        db.createObjectStore(STORE_GALLERY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_MEMBER_PHOTOS)) {
        db.createObjectStore(STORE_MEMBER_PHOTOS);
      }
      if (!db.objectStoreNames.contains(STORE_VIDEOS)) {
        db.createObjectStore(STORE_VIDEOS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Unable to open local media storage.'));
  });
}

export function readFileAsExactDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

export async function saveLocalOriginalCrest(dataUrl: string): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CREST, 'readwrite');
    tx.objectStore(STORE_CREST).put(dataUrl, 'original_crest');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save original logo locally.'));
  });
  db.close();
}

export async function loadLocalOriginalCrest(): Promise<string> {
  try {
    const db = await openMediaDb();
    const result = await new Promise<string>((resolve, reject) => {
      const tx = db.transaction(STORE_CREST, 'readonly');
      const req = tx.objectStore(STORE_CREST).get('original_crest');
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : '');
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return '';
  }
}

export async function clearLocalOriginalCrest(): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CREST, 'readwrite');
    tx.objectStore(STORE_CREST).delete('original_crest');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function saveLocalGalleryPhoto(photo: LocalGalleryPhoto): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_GALLERY, 'readwrite');
    tx.objectStore(STORE_GALLERY).put(photo);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save photo locally.'));
  });
  db.close();
}

export async function loadLocalGalleryPhotos(): Promise<LocalGalleryPhoto[]> {
  try {
    const db = await openMediaDb();
    const result = await new Promise<LocalGalleryPhoto[]>((resolve, reject) => {
      const tx = db.transaction(STORE_GALLERY, 'readonly');
      const req = tx.objectStore(STORE_GALLERY).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

export async function deleteLocalGalleryPhoto(id: string): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_GALLERY, 'readwrite');
    tx.objectStore(STORE_GALLERY).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

function memberPhotoKey(scope: MemberPhotoScope, id: string): string {
  return `${scope}:${id}`;
}

export async function saveLocalMemberPhoto(
  scope: MemberPhotoScope,
  id: string,
  dataUrl: string,
): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MEMBER_PHOTOS, 'readwrite');
    tx.objectStore(STORE_MEMBER_PHOTOS).put(dataUrl, memberPhotoKey(scope, id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save portrait locally.'));
  });
  db.close();
}

export async function deleteLocalMemberPhoto(
  scope: MemberPhotoScope,
  id: string,
): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MEMBER_PHOTOS, 'readwrite');
    tx.objectStore(STORE_MEMBER_PHOTOS).delete(memberPhotoKey(scope, id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadLocalMemberPhotos(
  scope: MemberPhotoScope,
): Promise<Record<string, string>> {
  const prefix = `${scope}:`;
  try {
    const db = await openMediaDb();
    const map: Record<string, string> = {};
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_MEMBER_PHOTOS, 'readonly');
      const store = tx.objectStore(STORE_MEMBER_PHOTOS);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        const key = String(cursor.key);
        if (key.startsWith(prefix) && typeof cursor.value === 'string') {
          map[key.slice(prefix.length)] = cursor.value;
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return map;
  } catch {
    return {};
  }
}

function videoKey(scope: VideoScope, id: string): string {
  return `${scope}:${id}`;
}

export async function saveLocalVideo(
  scope: VideoScope,
  id: string,
  blob: Blob,
): Promise<void> {
  if (blob.size > MAX_VIDEO_BYTES) {
    throw new Error('Video file must be 100 MB or smaller.');
  }
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_VIDEOS, 'readwrite');
    tx.objectStore(STORE_VIDEOS).put(blob, videoKey(scope, id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save video locally.'));
  });
  db.close();
}

export async function deleteLocalVideo(
  scope: VideoScope,
  id: string,
): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_VIDEOS, 'readwrite');
    tx.objectStore(STORE_VIDEOS).delete(videoKey(scope, id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadLocalVideosAsBlobs(
  scope: VideoScope,
): Promise<Record<string, Blob>> {
  const prefix = `${scope}:`;
  try {
    const db = await openMediaDb();
    const map: Record<string, Blob> = {};
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_VIDEOS, 'readonly');
      const store = tx.objectStore(STORE_VIDEOS);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          resolve();
          return;
        }
        const key = String(cursor.key);
        if (key.startsWith(prefix) && cursor.value instanceof Blob) {
          map[key.slice(prefix.length)] = cursor.value;
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return map;
  } catch {
    return {};
  }
}
