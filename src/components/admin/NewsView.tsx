import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Eye, EyeOff, Film, Newspaper, Pencil, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import { ImageWithFallback } from '../ImageWithFallback';
import { VideoPlayer } from '../MediaRenderer';
import { PhotoUploadField } from './PhotoUploadField';
import { deleteNewsArticle, saveNewsArticle } from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import {
  deleteLocalMemberPhoto,
  deleteLocalVideo,
  MAX_VIDEO_BYTES,
  saveLocalMemberPhoto,
  saveLocalVideo,
} from '../../lib/localMedia';
import {
  formatFixtureDate,
  NEWS_CATEGORY_LABELS,
  type NewsArticleRecord,
  type NewsCategory,
} from '../../lib/types';

interface NewsViewProps {
  articles: NewsArticleRecord[];
  localPhotos: Record<string, string>;
  localVideos: Record<string, string>;
  seeding: boolean;
  onRefresh: () => Promise<void>;
  onRefreshLocalPhotos: () => Promise<void>;
  onRefreshLocalVideos: () => Promise<void>;
  onLoadStarterNews: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const EMPTY_FORM = {
  title: '',
  category: 'club_news' as NewsCategory,
  publishedDate: new Date().toISOString().slice(0, 10),
  author: 'Zhar FC',
  summary: '',
  body: '',
  imageUrl: '',
  videoUrl: '',
  featured: false,
  visible: true,
};

export function NewsView({
  articles,
  localPhotos,
  localVideos,
  seeding,
  onRefresh,
  onRefreshLocalPhotos,
  onRefreshLocalVideos,
  onLoadStarterNews,
  onNotify,
}: NewsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [localPhotoDraft, setLocalPhotoDraft] = useState('');
  const [videoFileDraft, setVideoFileDraft] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [tempVideoUrl, setTempVideoUrl] = useState('');
  const [removeExistingVideo, setRemoveExistingVideo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (tempVideoUrl) URL.revokeObjectURL(tempVideoUrl);
    };
  }, [tempVideoUrl]);

  function clearTempVideo() {
    if (tempVideoUrl) {
      URL.revokeObjectURL(tempVideoUrl);
      setTempVideoUrl('');
    }
  }

  function openCreate() {
    clearTempVideo();
    setEditingId(null);
    setForm({ ...EMPTY_FORM, publishedDate: new Date().toISOString().slice(0, 10) });
    setLocalPhotoDraft('');
    setVideoFileDraft(null);
    setVideoPreviewUrl('');
    setRemoveExistingVideo(false);
    setModalOpen(true);
  }

  function openEdit(article: NewsArticleRecord) {
    clearTempVideo();
    setEditingId(article.id);
    setForm({
      title: article.title,
      category: article.category,
      publishedDate: article.publishedDate || new Date().toISOString().slice(0, 10),
      author: article.author || 'Zhar FC',
      summary: article.summary,
      body: article.body,
      imageUrl: article.imageUrl,
      videoUrl: article.videoUrl || '',
      featured: Boolean(article.featured),
      visible: article.visible,
    });
    setLocalPhotoDraft(localPhotos[article.id] || '');
    setVideoFileDraft(null);
    setVideoPreviewUrl(localVideos[article.id] || '');
    setRemoveExistingVideo(false);
    setModalOpen(true);
  }

  function handleVideoFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      onNotify('error', 'Please select a valid video file (MP4, WebM, MOV).');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      onNotify('error', 'Video file must be 100 MB or smaller.');
      e.target.value = '';
      return;
    }
    clearTempVideo();
    const objUrl = URL.createObjectURL(file);
    setTempVideoUrl(objUrl);
    setVideoPreviewUrl(objUrl);
    setVideoFileDraft(file);
    setRemoveExistingVideo(false);
    e.target.value = '';
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const savedId = await saveNewsArticle(
        {
          title: form.title,
          category: form.category,
          publishedDate: form.publishedDate,
          author: form.author,
          summary: form.summary,
          body: form.body,
          imageUrl: form.imageUrl,
          videoUrl: form.videoUrl,
          featured: form.featured,
          visible: form.visible,
        },
        editingId ?? undefined,
      );
      if (localPhotoDraft) {
        await saveLocalMemberPhoto('news', savedId, localPhotoDraft);
      } else if (editingId && localPhotos[editingId]) {
        await deleteLocalMemberPhoto('news', editingId);
      }
      if (videoFileDraft) {
        await saveLocalVideo('news', savedId, videoFileDraft);
      } else if (removeExistingVideo && editingId && localVideos[editingId]) {
        await deleteLocalVideo('news', editingId);
      }
      await Promise.all([onRefresh(), onRefreshLocalPhotos(), onRefreshLocalVideos()]);
      clearTempVideo();
      setModalOpen(false);
      onNotify('success', editingId ? 'Article updated.' : 'Article published to News.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteNewsArticle(id);
      if (localPhotos[id]) {
        await deleteLocalMemberPhoto('news', id);
      }
      if (localVideos[id]) {
        await deleteLocalVideo('news', id);
      }
      await Promise.all([onRefresh(), onRefreshLocalPhotos(), onRefreshLocalVideos()]);
      setConfirmDeleteId(null);
      onNotify('success', 'Article removed.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleToggleVisibility(article: NewsArticleRecord) {
    try {
      await saveNewsArticle({ ...article, visible: !article.visible }, article.id);
      await onRefresh();
      onNotify('success', article.visible ? 'Article hidden from News.' : 'Article published.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleToggleFeatured(article: NewsArticleRecord) {
    try {
      await saveNewsArticle({ ...article, featured: !article.featured }, article.id);
      await onRefresh();
      onNotify('success', article.featured ? 'Removed from featured.' : 'Marked as featured story.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">Club News &amp; Reports</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Publish match reports, trial announcements, kit drops, and community updates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {articles.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void onLoadStarterNews()}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              {seeding ? 'Loading…' : 'Load Starter News'}
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Article</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {articles.length === 0 ? (
          <div className="p-10 text-center">
            <Newspaper className="w-8 h-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
            <p className="font-display text-base font-semibold text-slate-900">
              Using default starter news stories
            </p>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Load the starter stories here to edit headlines and photos, or write a brand-new club update from scratch.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {articles.map((article) => {
              const imgSrc = localPhotos[article.id] || article.imageUrl;
              return (
                <div
                  key={article.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-16 h-12 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                      <ImageWithFallback
                        src={imgSrc}
                        alt={article.title}
                        className="w-full h-full object-cover"
                        fallbackLabel={article.title}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {article.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>{NEWS_CATEGORY_LABELS[article.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatFixtureDate(article.publishedDate)}
                        </span>
                        {article.featured && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-gold-700 font-medium">Featured</span>
                          </>
                        )}
                        {(localVideos[article.id] || article.videoUrl) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-sapphire-700 font-medium">
                              <Film className="w-3 h-3" aria-hidden="true" />
                              Video
                            </span>
                          </>
                        )}
                        {!article.visible && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-400">Hidden</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleFeatured(article)}
                      aria-label={article.featured ? `Unfeature ${article.title}` : `Feature ${article.title}`}
                      className={`p-1.5 rounded-md hover:bg-slate-100 ${
                        article.featured ? 'text-gold-600' : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${article.featured ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleVisibility(article)}
                      aria-label={article.visible ? `Hide ${article.title}` : `Show ${article.title}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                    >
                      {article.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(article)}
                      aria-label={`Edit ${article.title}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {confirmDeleteId === article.id ? (
                      <span className="inline-flex items-center gap-2 text-xs pl-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(article.id)}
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
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(article.id)}
                        aria-label={`Delete ${article.title}`}
                        className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Article Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Edit article' : 'Add article'}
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
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Headline</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Founding squad opens pre-season training"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as NewsCategory })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="club_news">Club News</option>
                    <option value="match_report">Match Reports</option>
                    <option value="trials">Trials</option>
                    <option value="community">Community</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={form.publishedDate}
                    onChange={(e) => setForm({ ...form, publishedDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Author</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    placeholder="Zhar FC"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Short summary</label>
                <textarea
                  rows={2}
                  required
                  maxLength={300}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="One or two sentences shown on the News card."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full article</label>
                <textarea
                  rows={6}
                  required
                  maxLength={6000}
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  placeholder="Write the full story here. Leave a blank line between paragraphs."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-y"
                />
              </div>

              <PhotoUploadField
                label="Cover photo"
                initials={(form.title.trim().slice(0, 2) || 'ZN').toUpperCase()}
                hostedUrl={form.imageUrl}
                localDataUrl={localPhotoDraft}
                onHostedUrlChange={(val) => setForm({ ...form, imageUrl: val })}
                onLocalDataUrlChange={setLocalPhotoDraft}
                onError={(msg) => onNotify('error', msg)}
              />

              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-700">
                  Article video (optional)
                </label>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  {(videoPreviewUrl || form.videoUrl) && (
                    <div className="aspect-[16/9] w-full bg-slate-950 rounded-lg overflow-hidden">
                      <VideoPlayer
                        src={videoPreviewUrl || form.videoUrl}
                        title={form.title || 'Article video preview'}
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/*"
                      onChange={handleVideoFileSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => videoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-md"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{videoPreviewUrl ? 'Replace video' : 'Upload video'}</span>
                    </button>
                    {(videoPreviewUrl || form.videoUrl) && (
                      <button
                        type="button"
                        onClick={() => {
                          clearTempVideo();
                          setVideoPreviewUrl('');
                          setVideoFileDraft(null);
                          setRemoveExistingVideo(true);
                          setForm({ ...form, videoUrl: '' });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove video</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    maxLength={300}
                    value={form.videoUrl}
                    onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                    placeholder="Or paste YouTube or direct https:// MP4 video link"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                  <p className="text-[11px] text-slate-500">
                    Uploaded videos (MP4, WebM, MOV up to 100 MB) save in this browser. YouTube or hosted links play on all devices.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="w-4 h-4 accent-sapphire-700"
                  />
                  <span>Featured lead story</span>
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.visible}
                    onChange={(e) => setForm({ ...form, visible: e.target.checked })}
                    className="w-4 h-4 accent-sapphire-700"
                  />
                  <span>Publish on News page</span>
                </label>
              </div>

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
                  {saving ? 'Saving…' : 'Save Article'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
