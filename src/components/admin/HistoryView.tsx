import { useMemo, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, Trophy, X } from 'lucide-react';
import { deleteHistoryMilestone, saveHistoryMilestone } from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import {
  HISTORY_CATEGORY_LABELS,
  VALIDATION_LIMITS,
  type HistoryCategory,
  type HistoryMilestoneRecord,
} from '../../lib/types';

interface HistoryViewProps {
  items: HistoryMilestoneRecord[];
  seeding: boolean;
  onRefresh: () => Promise<void>;
  onLoadStarterHistory: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const EMPTY_FORM = {
  year: new Date().getFullYear(),
  dateLabel: '2026',
  title: '',
  category: 'founding' as HistoryCategory,
  summary: '',
  visible: true,
};

export function HistoryView({
  items,
  seeding,
  onRefresh,
  onLoadStarterHistory,
  onNotify,
}: HistoryViewProps) {
  const [filter, setFilter] = useState<'ALL' | HistoryCategory>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'ALL') return items;
    return items.filter((item) => item.category === filter);
  }, [items, filter]);

  const honorCount = items.filter((i) => i.category === 'honors').length;

  function openCreate(defaultCategory: HistoryCategory = 'founding') {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, category: defaultCategory });
    setModalOpen(true);
  }

  function openEdit(item: HistoryMilestoneRecord) {
    setEditingId(item.id);
    setForm({
      year: item.year,
      dateLabel: item.dateLabel,
      title: item.title,
      category: item.category,
      summary: item.summary,
      visible: item.visible,
    });
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveHistoryMilestone(form, editingId ?? undefined);
      await onRefresh();
      setModalOpen(false);
      onNotify(
        'success',
        editingId
          ? 'History entry updated.'
          : form.category === 'honors'
            ? 'Achievement added to Honours Board.'
            : 'History milestone published.',
      );
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleVisibility(item: HistoryMilestoneRecord) {
    try {
      await saveHistoryMilestone({ ...item, visible: !item.visible }, item.id);
      await onRefresh();
      onNotify('success', item.visible ? 'Entry hidden from public History page.' : 'Entry published.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteHistoryMilestone(id);
      await onRefresh();
      setConfirmDeleteId(null);
      onNotify('success', 'Entry deleted.');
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
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({items.length})
          </button>
          {(Object.keys(HISTORY_CATEGORY_LABELS) as HistoryCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {HISTORY_CATEGORY_LABELS[cat]}
              {cat === 'honors' && honorCount > 0 ? ` (${honorCount})` : ''}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
          {items.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void onLoadStarterHistory()}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {seeding ? 'Loading…' : 'Load Founding Timeline'}
            </button>
          )}
          <button
            type="button"
            onClick={() => openCreate('honors')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-gold-700 bg-gold-50 border border-gold-100 hover:bg-gold-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <Trophy className="w-4 h-4" aria-hidden="true" />
            <span>Add Achievement</span>
          </button>
          <button
            type="button"
            onClick={() => openCreate('founding')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Milestone</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              {items.length === 0
                ? 'No custom history entries yet'
                : 'No entries in this category'}
            </p>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Add club milestones, trophies, awards, and historic matches. Items marked as Honors also appear on the Achievements board on your public History page.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex gap-4 min-w-0">
                  <div className="w-16 shrink-0">
                    <p className="font-mono text-base font-semibold text-sapphire-800 tabular-nums">
                      {item.year}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{item.dateLabel}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-slate-900 flex items-center gap-2">
                      {item.category === 'honors' && (
                        <Trophy className="w-3.5 h-3.5 text-gold-600 shrink-0" aria-hidden="true" />
                      )}
                      <span>{item.title}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {HISTORY_CATEGORY_LABELS[item.category]} · {item.visible ? 'Public' : 'Hidden'}
                    </p>
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed max-w-2xl">
                      {item.summary}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                  <button
                    type="button"
                    onClick={() => void handleToggleVisibility(item)}
                    aria-label={item.visible ? `Hide ${item.title}` : `Publish ${item.title}`}
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                  >
                    {item.visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label={`Edit ${item.title}`}
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {confirmDeleteId === item.id ? (
                    <span className="inline-flex items-center gap-2 text-xs pl-1">
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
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
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId
                  ? 'Edit history entry'
                  : form.category === 'honors'
                    ? 'Add club achievement'
                    : 'Add history milestone'}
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Year</label>
                  <input
                    type="number"
                    min={1850}
                    max={2100}
                    required
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date label</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.historyDateLabelMax}
                    value={form.dateLabel}
                    onChange={(e) => setForm({ ...form, dateLabel: e.target.value })}
                    placeholder="May 2027"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as HistoryCategory })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(Object.keys(HISTORY_CATEGORY_LABELS) as HistoryCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {HISTORY_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.historyTitleMax}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder={form.category === 'honors' ? 'Regional Cup Winners' : 'First competitive win'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Summary</label>
                <textarea
                  rows={3}
                  required
                  maxLength={VALIDATION_LIMITS.historySummaryMax}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Describe the milestone or trophy and why it matters to Zhar FC."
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
                <span>Show on public History &amp; Achievements page</span>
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
                  {saving ? 'Saving…' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
