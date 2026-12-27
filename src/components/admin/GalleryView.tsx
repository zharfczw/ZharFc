import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Eye, EyeOff, FolderPlus, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { GalleryMediaThumb, VideoPlayer } from '../MediaRenderer';
import {
  deleteGalleryAlbum,
  deleteGalleryItem,
  saveGalleryAlbum,
  saveGalleryItem,
} from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import {
  deleteLocalGalleryPhoto,
  deleteLocalVideo,
  MAX_VIDEO_BYTES,
  readFileAsExactDataUrl,
  saveLocalGalleryPhoto,
  saveLocalVideo,
} from '../../lib/localMedia';
import {
  GALLERY_CATEGORY_LABELS,
  getYouTubeEmbedUrl,
  isDirectVideoUrl,
  sanitizeIdSegment,
  VALIDATION_LIMITS,
  type GalleryAlbumRecord,
  type GalleryCategory,
  type GalleryItemRecord,
} from '../../lib/types';

interface GalleryViewProps {
  items: GalleryItemRecord[];
  localItems: GalleryItemRecord[];
  albums: GalleryAlbumRecord[];
  seeding: boolean;
  onRefresh: () => Promise<void>;
  onRefreshLocal: () => Promise<void>;
  onLoadStarterGallery: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  title: '',
  caption: '',
  category: 'matchday' as GalleryCategory,
  album: '',
  imageUrl: '',
  takenDate: todayIso(),
  visible: true,
};

const EMPTY_ALBUM_FORM = {
  name: '',
  description: '',
  visible: true,
};

export function GalleryView({
  items,
  localItems,
  albums,
  seeding,
  onRefresh,
  onRefreshLocal,
  onLoadStarterGallery,
  onNotify,
}: GalleryViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | GalleryCategory>('ALL');
  const [albumFilter, setAlbumFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<'upload' | 'url'>('upload');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedMediaType, setSelectedMediaType] = useState<'image' | 'video'>('image');
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [tempObjectUrl, setTempObjectUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Album management state
  const [albumModalOpen, setAlbumModalOpen] = useState(false);
  const [editingAlbumId, setEditingAlbumId] = useState<string | null>(null);
  const [albumForm, setAlbumForm] = useState(EMPTY_ALBUM_FORM);
  const [savingAlbum, setSavingAlbum] = useState(false);
  const [confirmDeleteAlbumId, setConfirmDeleteAlbumId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (tempObjectUrl) URL.revokeObjectURL(tempObjectUrl);
    };
  }, [tempObjectUrl]);

  function clearTempPreview() {
    if (tempObjectUrl) {
      URL.revokeObjectURL(tempObjectUrl);
      setTempObjectUrl('');
    }
  }

  const combinedItems = useMemo(() => {
    return [...localItems, ...items].sort(
      (a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title),
    );
  }, [items, localItems]);

  const filteredItems = useMemo(() => {
    return combinedItems.filter((item) => {
      const catOk = categoryFilter === 'ALL' || item.category === categoryFilter;
      const albumOk = albumFilter === 'ALL' || item.album === albumFilter;
      return catOk && albumOk;
    });
  }, [combinedItems, categoryFilter, albumFilter]);

  function openCreateAlbum() {
    setEditingAlbumId(null);
    setAlbumForm(EMPTY_ALBUM_FORM);
    setAlbumModalOpen(true);
  }

  function openEditAlbum(album: GalleryAlbumRecord) {
    setEditingAlbumId(album.id);
    setAlbumForm({
      name: album.name,
      description: album.description,
      visible: album.visible,
    });
    setAlbumModalOpen(true);
  }

  async function handleSaveAlbum(e: FormEvent) {
    e.preventDefault();
    setSavingAlbum(true);
    try {
      const prevAlbum = editingAlbumId ? albums.find((a) => a.id === editingAlbumId) : undefined;
      await saveGalleryAlbum(albumForm, editingAlbumId ?? undefined);
      const nextName = albumForm.name.trim().slice(0, 80);

      // Keep local uploaded items linked if album was renamed
      if (prevAlbum && prevAlbum.name !== nextName) {
        const affected = localItems.filter((item) => item.album === prevAlbum.name);
        await Promise.all(
          affected.map((item) =>
            saveLocalGalleryPhoto({
              id: item.id,
              title: item.title,
              caption: item.caption,
              category: item.category,
              album: nextName,
              dataUrl: item.mediaType === 'video' ? '' : item.imageUrl,
              mediaType: item.mediaType === 'video' ? 'video' : 'image',
              takenDate: item.takenDate,
              visible: item.visible,
              createdAtMs: Date.now(),
            }),
          ),
        );
        if (albumFilter === prevAlbum.name) setAlbumFilter(nextName);
        await onRefreshLocal();
      }

      await onRefresh();
      setAlbumModalOpen(false);
      onNotify('success', editingAlbumId ? 'Album updated.' : 'Album created.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSavingAlbum(false);
    }
  }

  async function handleDeleteAlbum(album: GalleryAlbumRecord) {
    try {
      await deleteGalleryAlbum(album.id);
      const affected = localItems.filter((item) => item.album === album.name);
      await Promise.all(
        affected.map((item) =>
          saveLocalGalleryPhoto({
            id: item.id,
            title: item.title,
            caption: item.caption,
            category: item.category,
            album: '',
            dataUrl: item.mediaType === 'video' ? '' : item.imageUrl,
            mediaType: item.mediaType === 'video' ? 'video' : 'image',
            takenDate: item.takenDate,
            visible: item.visible,
            createdAtMs: Date.now(),
          }),
        ),
      );
      if (albumFilter === album.name) setAlbumFilter('ALL');
      setConfirmDeleteAlbumId(null);
      await Promise.all([onRefresh(), onRefreshLocal()]);
      onNotify('success', 'Album deleted. Photos and videos inside were kept.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  function openAdd() {
    clearTempPreview();
    setEditingId(null);
    setSourceMode('upload');
    setForm({
      ...EMPTY_FORM,
      album: albumFilter !== 'ALL' ? albumFilter : '',
      takenDate: todayIso(),
    });
    setSelectedFile(null);
    setSelectedMediaType('image');
    setPreviewDataUrl('');
    setModalOpen(true);
  }

  function openEdit(item: GalleryItemRecord) {
    clearTempPreview();
    const isVid = item.mediaType === 'video' || isDirectVideoUrl(item.imageUrl) || Boolean(getYouTubeEmbedUrl(item.imageUrl));
    setEditingId(item.id);
    setSourceMode(item.isLocalOnly ? 'upload' : 'url');
    setForm({
      title: item.title,
      caption: item.caption,
      category: item.category,
      album: item.album || '',
      imageUrl: item.isLocalOnly ? '' : item.imageUrl,
      takenDate: item.takenDate || todayIso(),
      visible: item.visible,
    });
    setSelectedFile(null);
    setSelectedMediaType(isVid ? 'video' : 'image');
    setPreviewDataUrl(item.isLocalOnly ? item.imageUrl : '');
    setModalOpen(true);
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      onNotify('error', 'Please select a valid photo or video file.');
      return;
    }
    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      onNotify('error', 'Video file must be 100 MB or smaller.');
      e.target.value = '';
      return;
    }
    try {
      clearTempPreview();
      if (isVideo) {
        const objUrl = URL.createObjectURL(file);
        setTempObjectUrl(objUrl);
        setPreviewDataUrl(objUrl);
        setSelectedMediaType('video');
      } else {
        const dataUrl = await readFileAsExactDataUrl(file);
        setPreviewDataUrl(dataUrl);
        setSelectedMediaType('image');
      }
      setSelectedFile(file);
      if (!form.title) {
        const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        setForm((prev) => ({ ...prev, title: cleanTitle.slice(0, VALIDATION_LIMITS.galleryTitleMax) }));
      }
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      e.target.value = '';
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (sourceMode === 'upload') {
        if (!previewDataUrl) {
          throw new Error('Please choose a photo or video file from your device.');
        }
        const id = editingId || sanitizeIdSegment(selectedMediaType === 'video' ? 'local_video' : 'local_photo');

        if (selectedMediaType === 'video') {
          if (selectedFile) {
            await saveLocalVideo('gallery', id, selectedFile);
          }
          await saveLocalGalleryPhoto({
            id,
            title: form.title.trim().slice(0, VALIDATION_LIMITS.galleryTitleMax),
            caption: form.caption.trim().slice(0, VALIDATION_LIMITS.galleryCaptionMax),
            category: form.category,
            album: form.album.trim(),
            dataUrl: '',
            mediaType: 'video',
            takenDate: form.takenDate,
            visible: form.visible,
            createdAtMs: Date.now(),
          });
          await onRefreshLocal();
          clearTempPreview();
          setModalOpen(false);
          onNotify('success', editingId ? 'Video updated.' : 'Video saved to your club gallery.');
        } else {
          if (editingId) {
            await deleteLocalVideo('gallery', id);
          }
          await saveLocalGalleryPhoto({
            id,
            title: form.title.trim().slice(0, VALIDATION_LIMITS.galleryTitleMax),
            caption: form.caption.trim().slice(0, VALIDATION_LIMITS.galleryCaptionMax),
            category: form.category,
            album: form.album.trim(),
            dataUrl: previewDataUrl,
            mediaType: 'image',
            takenDate: form.takenDate,
            visible: form.visible,
            createdAtMs: Date.now(),
          });
          await onRefreshLocal();
          clearTempPreview();
          setModalOpen(false);
          onNotify('success', 'Photo saved pixel-exact to this browser gallery.');
        }
      } else {
        const trimmedUrl = form.imageUrl.trim();
        const inferredVideo =
          Boolean(getYouTubeEmbedUrl(trimmedUrl)) || isDirectVideoUrl(trimmedUrl);
        await saveGalleryItem(
          {
            ...form,
            imageUrl: trimmedUrl,
            mediaType: inferredVideo ? 'video' : 'image',
          },
          editingId ?? undefined,
        );
        await onRefresh();
        setModalOpen(false);
        onNotify('success', editingId ? 'Gallery item updated.' : 'Gallery item published.');
      }
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleVisibility(item: GalleryItemRecord) {
    try {
      if (item.isLocalOnly) {
        const isVid = item.mediaType === 'video';
        await saveLocalGalleryPhoto({
          id: item.id,
          title: item.title,
          caption: item.caption,
          category: item.category,
          album: item.album || '',
          dataUrl: isVid ? '' : item.imageUrl,
          mediaType: isVid ? 'video' : 'image',
          takenDate: item.takenDate,
          visible: !item.visible,
          createdAtMs: Date.now(),
        });
        await onRefreshLocal();
      } else {
        await saveGalleryItem({ ...item, visible: !item.visible }, item.id);
        await onRefresh();
      }
      onNotify('success', item.visible ? 'Item hidden from public gallery.' : 'Item published to public gallery.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleDelete(item: GalleryItemRecord) {
    try {
      if (item.isLocalOnly) {
        await deleteLocalGalleryPhoto(item.id);
        if (item.mediaType === 'video') {
          await deleteLocalVideo('gallery', item.id);
        }
        await onRefreshLocal();
      } else {
        await deleteGalleryItem(item.id);
        await onRefresh();
      }
      setConfirmDeleteId(null);
      onNotify('success', 'Item removed from gallery.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full self-start">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({combinedItems.length})
          </button>
          {(Object.keys(GALLERY_CATEGORY_LABELS) as GalleryCategory[]).map((cat) => (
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
              {GALLERY_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
          {items.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void onLoadStarterGallery()}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {seeding ? 'Loading…' : 'Load Club Photos'}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateAlbum}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-4 h-4" aria-hidden="true" />
            <span>Create Album</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Media</span>
          </button>
        </div>
      </div>

      {/* Albums Bar */}
      {albums.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Albums ({albums.length})
            </h3>
            {albumFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setAlbumFilter('ALL')}
                className="text-xs font-medium text-sapphire-700 hover:underline"
              >
                Show all items
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAlbumFilter('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                albumFilter === 'ALL'
                  ? 'bg-sapphire-700 text-white border-sapphire-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              All ({combinedItems.length})
            </button>
            {albums.map((album) => {
              const count = combinedItems.filter((item) => item.album === album.name).length;
              const active = albumFilter === album.name;
              return (
                <div
                  key={album.id}
                  className={`inline-flex items-center gap-1 rounded-lg border pl-3 pr-1.5 py-1 text-xs ${
                    active
                      ? 'bg-sapphire-50 border-sapphire-300 text-sapphire-900'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setAlbumFilter(active ? 'ALL' : album.name)}
                    className="font-medium hover:underline whitespace-nowrap"
                  >
                    {album.name} <span className="font-mono text-slate-500">({count})</span>
                    {!album.visible && <span className="text-slate-400"> · Hidden</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditAlbum(album)}
                    aria-label={`Edit album ${album.name}`}
                    className="p-1 text-slate-400 hover:text-slate-800 rounded"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  {confirmDeleteAlbumId === album.id ? (
                    <span className="inline-flex items-center gap-1 pl-1">
                      <button
                        type="button"
                        onClick={() => void handleDeleteAlbum(album)}
                        className="font-medium text-red-700 hover:underline"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAlbumId(null)}
                        className="text-slate-500"
                      >
                        No
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAlbumId(album.id)}
                      aria-label={`Delete album ${album.name}`}
                      className="p-1 text-slate-400 hover:text-red-700 rounded"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            No gallery photos or videos yet
          </p>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Upload matchday photos or highlight videos directly from your device, paste a hosted image or YouTube link, or load starter club photos.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {items.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void onLoadStarterGallery()}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                {seeding ? 'Loading…' : 'Load Club Photos'}
              </button>
            )}
            <button
              type="button"
              onClick={openAdd}
              className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg"
            >
              Add First Photo or Video
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item) => (
            <article
              key={`${item.isLocalOnly ? 'local' : 'cloud'}_${item.id}`}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <GalleryMediaThumb
                  src={item.imageUrl}
                  alt={item.title}
                  mediaType={item.mediaType}
                  className="w-full h-full object-cover"
                  fallbackLabel={item.title}
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 truncate">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                    <span>{GALLERY_CATEGORY_LABELS[item.category]}</span>
                    {item.album && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-sapphire-700">{item.album}</span>
                      </>
                    )}
                    {item.takenDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{item.takenDate}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{item.visible ? 'Public' : 'Hidden'}</span>
                    {item.isLocalOnly && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>This browser</span>
                      </>
                    )}
                  </p>
                  {item.caption && (
                    <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {item.caption}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleVisibility(item)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    {item.visible ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Publish</span>
                      </>
                    )}
                  </button>

                  {confirmDeleteId === item.id ? (
                    <span className="inline-flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => void handleDelete(item)}
                        className="font-medium text-red-700 hover:underline"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-slate-500"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label={`Edit ${item.title}`}
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Media Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Edit gallery item' : 'Add photo or video'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  clearTempPreview();
                  setModalOpen(false);
                }}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {!editingId && (
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSourceMode('upload')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      sourceMode === 'upload'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Upload file
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceMode('url')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      sourceMode === 'url'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Image or video URL
                  </button>
                </div>
              )}

              {sourceMode === 'upload' ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*"
                    onChange={(e) => void handleFileSelect(e)}
                    className="hidden"
                  />
                  {previewDataUrl ? (
                    <div className="space-y-2">
                      <div className="aspect-[16/10] bg-slate-950 border border-slate-200 rounded-lg overflow-hidden">
                        {selectedMediaType === 'video' ? (
                          <VideoPlayer src={previewDataUrl} title={form.title || 'Video preview'} />
                        ) : (
                          <img
                            src={previewDataUrl}
                            alt="Selected preview"
                            className="w-full h-full object-contain bg-white"
                          />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-xs font-medium text-sapphire-700 hover:underline"
                      >
                        {selectedFile ? `Replace ${selectedFile.name}` : 'Replace file'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border border-dashed border-slate-300 hover:border-sapphire-700 rounded-lg p-6 text-center transition-colors"
                    >
                      <Upload className="w-5 h-5 text-slate-500 mx-auto mb-2" aria-hidden="true" />
                      <p className="text-sm font-medium text-slate-800">Choose a photo or video</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Supports JPG, PNG, WebP, MP4, WebM, and MOV (videos up to 100 MB). Saved in this browser.
                      </p>
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Image, video, or YouTube URL
                  </label>
                  <input
                    type="url"
                    required
                    maxLength={VALIDATION_LIMITS.crestUrlMax}
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://youtube.com/watch?v=... or https://example.com/clip.mp4"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Direct photo links, MP4/WebM videos, and YouTube links work for visitors on every device.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.galleryTitleMax}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="First training session"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as GalleryCategory })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(Object.keys(GALLERY_CATEGORY_LABELS) as GalleryCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {GALLERY_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date taken</label>
                  <input
                    type="date"
                    value={form.takenDate}
                    onChange={(e) => setForm({ ...form, takenDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Album (optional)
                </label>
                <select
                  value={form.album}
                  onChange={(e) => setForm({ ...form, album: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">No album</option>
                  {albums.map((album) => (
                    <option key={album.id} value={album.name}>
                      {album.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Caption (optional)</label>
                <textarea
                  rows={2}
                  maxLength={VALIDATION_LIMITS.galleryCaptionMax}
                  value={form.caption}
                  onChange={(e) => setForm({ ...form, caption: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.visible}
                  onChange={(e) => setForm({ ...form, visible: e.target.checked })}
                  className="w-4 h-4 accent-sapphire-700"
                />
                <span>Show in public Club Gallery</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    clearTempPreview();
                    setModalOpen(false);
                  }}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add to Gallery'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Album Modal */}
      {albumModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingAlbumId ? 'Edit album' : 'Create album'}
              </h3>
              <button
                type="button"
                onClick={() => setAlbumModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAlbum} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Album name</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={albumForm.name}
                  onChange={(e) => setAlbumForm({ ...albumForm, name: e.target.value })}
                  placeholder="2026 Founding Trials"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={albumForm.description}
                  onChange={(e) => setAlbumForm({ ...albumForm, description: e.target.value })}
                  placeholder="Photos and highlight clips from the session."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={albumForm.visible}
                  onChange={(e) => setAlbumForm({ ...albumForm, visible: e.target.checked })}
                  className="w-4 h-4 accent-sapphire-700"
                />
                <span>Show album in public Club Gallery</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setAlbumModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAlbum}
                  className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg"
                >
                  {savingAlbum ? 'Saving…' : editingAlbumId ? 'Save Album' : 'Create Album'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
