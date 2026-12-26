import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { ImageWithFallback } from '../ImageWithFallback';
import { deleteGalleryItem, saveGalleryItem } from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import {
  deleteLocalGalleryPhoto,
  readFileAsExactDataUrl,
  saveLocalGalleryPhoto,
} from '../../lib/localMedia';
import {
  GALLERY_CATEGORY_LABELS,
  sanitizeIdSegment,
  VALIDATION_LIMITS,
  type GalleryCategory,
  type GalleryItemRecord,
} from '../../lib/types';

interface GalleryViewProps {
  items: GalleryItemRecord[];
  localItems: GalleryItemRecord[];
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
  imageUrl: '',
  takenDate: todayIso(),
  visible: true,
};

export function GalleryView({
  items,
  localItems,
  seeding,
  onRefresh,
  onRefreshLocal,
  onLoadStarterGallery,
  onNotify,
}: GalleryViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | GalleryCategory>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<'upload' | 'url'>('upload');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const combinedItems = useMemo(() => {
    return [...localItems, ...items].sort(
      (a, b) => (b.takenDate || '').localeCompare(a.takenDate || '') || a.title.localeCompare(b.title),
    );
  }, [items, localItems]);

  const filteredItems = useMemo(() => {
    if (categoryFilter === 'ALL') return combinedItems;
    return combinedItems.filter((item) => item.category === categoryFilter);
  }, [combinedItems, categoryFilter]);

  function openAdd() {
    setEditingId(null);
    setSourceMode('upload');
    setForm({ ...EMPTY_FORM, takenDate: todayIso() });
    setSelectedFile(null);
    setPreviewDataUrl('');
    setModalOpen(true);
  }

  function openEdit(item: GalleryItemRecord) {
    setEditingId(item.id);
    setSourceMode(item.isLocalOnly ? 'upload' : 'url');
    setForm({
      title: item.title,
      caption: item.caption,
      category: item.category,
      imageUrl: item.isLocalOnly ? '' : item.imageUrl,
      takenDate: item.takenDate || todayIso(),
      visible: item.visible,
    });
    setSelectedFile(null);
    setPreviewDataUrl(item.isLocalOnly ? item.imageUrl : '');
    setModalOpen(true);
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Please select a valid image file (PNG, JPG, WebP, etc.).');
      return;
    }
    try {
      const dataUrl = await readFileAsExactDataUrl(file);
      setSelectedFile(file);
      setPreviewDataUrl(dataUrl);
      if (!form.title) {
        const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        setForm((prev) => ({ ...prev, title: cleanTitle.slice(0, VALIDATION_LIMITS.galleryTitleMax) }));
      }
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (sourceMode === 'upload') {
        const dataUrlToSave = previewDataUrl;
        if (!dataUrlToSave) {
          throw new Error('Please choose an image file from your device.');
        }
        const id = editingId || sanitizeIdSegment('local_photo');
        await saveLocalGalleryPhoto({
          id,
          title: form.title.trim().slice(0, VALIDATION_LIMITS.galleryTitleMax),
          caption: form.caption.trim().slice(0, VALIDATION_LIMITS.galleryCaptionMax),
          category: form.category,
          dataUrl: dataUrlToSave,
          takenDate: form.takenDate,
          visible: form.visible,
          createdAtMs: Date.now(),
        });
        await onRefreshLocal();
        setModalOpen(false);
        onNotify('success', 'Photo saved pixel-exact to this browser gallery.');
      } else {
        await saveGalleryItem(form, editingId ?? undefined);
        await onRefresh();
        setModalOpen(false);
        onNotify('success', editingId ? 'Gallery photo updated.' : 'Gallery photo published to club site.');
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
        await saveLocalGalleryPhoto({
          id: item.id,
          title: item.title,
          caption: item.caption,
          category: item.category,
          dataUrl: item.imageUrl,
          takenDate: item.takenDate,
          visible: !item.visible,
          createdAtMs: Date.now(),
        });
        await onRefreshLocal();
      } else {
        await saveGalleryItem({ ...item, visible: !item.visible }, item.id);
        await onRefresh();
      }
      onNotify('success', item.visible ? 'Photo hidden from public gallery.' : 'Photo published to public gallery.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleDelete(item: GalleryItemRecord) {
    try {
      if (item.isLocalOnly) {
        await deleteLocalGalleryPhoto(item.id);
        await onRefreshLocal();
      } else {
        await deleteGalleryItem(item.id);
        await onRefresh();
      }
      setConfirmDeleteId(null);
      onNotify('success', 'Photo removed from gallery.');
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

        <div className="flex items-center gap-3 self-start lg:self-auto">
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
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Photo</span>
          </button>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            No gallery photos yet
          </p>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Upload matchday or training photos directly from your device, link hosted images, or load the starter Zhar FC club photographs.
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
              Add First Photo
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
                <ImageWithFallback
                  src={item.imageUrl}
                  alt={item.title}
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

      {/* Add / Edit Photo Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Edit gallery photo' : 'Add gallery photo'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
                    Hosted image URL
                  </button>
                </div>
              )}

              {sourceMode === 'upload' ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleFileSelect(e)}
                    className="hidden"
                  />
                  {previewDataUrl ? (
                    <div className="space-y-2">
                      <div className="aspect-[16/10] bg-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                        <img
                          src={previewDataUrl}
                          alt="Selected preview"
                          className="w-full h-full object-contain bg-white"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-xs font-medium text-sapphire-700 hover:underline"
                      >
                        {selectedFile ? `Replace ${selectedFile.name}` : 'Replace image file'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border border-dashed border-slate-300 hover:border-sapphire-700 rounded-lg p-6 text-center transition-colors"
                    >
                      <Upload className="w-5 h-5 text-slate-500 mx-auto mb-2" aria-hidden="true" />
                      <p className="text-sm font-medium text-slate-800">Choose an original photo</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Saved untouched in this browser for instant preview.
                      </p>
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Image URL</label>
                  <input
                    type="url"
                    required
                    maxLength={VALIDATION_LIMITS.crestUrlMax}
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://example.com/photo.jpg"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Hosted URLs sync to Firestore so every visitor on every device sees the photo.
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
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add Photo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
