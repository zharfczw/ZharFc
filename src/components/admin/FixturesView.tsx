import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { deleteFixture, saveFixture } from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import {
  formatFixtureDate,
  formatFixtureTime,
  VALIDATION_LIMITS,
  type FixtureRecord,
  type FixtureStatus,
  type FixtureType,
  type HomeAway,
} from '../../lib/types';

interface FixturesViewProps {
  fixtures: FixtureRecord[];
  defaultVenue: string;
  onRefresh: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const EMPTY_FORM = {
  type: 'match' as FixtureType,
  title: '',
  opponent: '',
  competition: '',
  dateTime: '',
  venue: '',
  homeAway: 'home' as HomeAway,
  status: 'scheduled' as FixtureStatus,
  homeScore: '',
  awayScore: '',
  published: true,
  notes: '',
};

export function FixturesView({
  fixtures,
  defaultVenue,
  onRefresh,
  onNotify,
}: FixturesViewProps) {
  const [filter, setFilter] = useState<'ALL' | 'match' | 'training' | 'completed'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return fixtures.filter((f) => {
      if (filter === 'match') return f.type === 'match';
      if (filter === 'training') return f.type === 'training';
      if (filter === 'completed') return f.status === 'completed';
      return true;
    });
  }, [fixtures, filter]);

  function openCreate(type: FixtureType = 'match') {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      type,
      venue: defaultVenue === 'Home Pitch TBA' ? '' : defaultVenue,
    });
    setModalOpen(true);
  }

  function openEdit(f: FixtureRecord) {
    setEditingId(f.id);
    setForm({
      type: f.type,
      title: f.title,
      opponent: f.opponent,
      competition: f.competition,
      dateTime: f.dateTime,
      venue: f.venue,
      homeAway: f.homeAway,
      status: f.status,
      homeScore: typeof f.homeScore === 'number' ? String(f.homeScore) : '',
      awayScore: typeof f.awayScore === 'number' ? String(f.awayScore) : '',
      published: f.published,
      notes: f.notes,
    });
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveFixture(
        {
          type: form.type,
          title: form.title,
          opponent: form.opponent,
          competition: form.competition,
          dateTime: form.dateTime,
          venue: form.venue,
          homeAway: form.homeAway,
          status: form.status,
          homeScore: form.homeScore === '' ? undefined : Number(form.homeScore),
          awayScore: form.awayScore === '' ? undefined : Number(form.awayScore),
          published: form.published,
          notes: form.notes,
        },
        editingId ?? undefined,
      );
      await onRefresh();
      setModalOpen(false);
      onNotify('success', editingId ? 'Event updated.' : 'Event added to club calendar.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteFixture(id);
      await onRefresh();
      setConfirmDeleteId(null);
      onNotify('success', 'Event deleted.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
          {(
            [
              { id: 'ALL', label: `All (${fixtures.length})` },
              { id: 'match', label: 'Matches' },
              { id: 'training', label: 'Training' },
              { id: 'completed', label: 'Results' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => openCreate('match')}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Event</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              No matches or training sessions scheduled
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Published events automatically appear on the public Zhar FC schedule.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => openCreate('training')}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Add training session
              </button>
              <button
                type="button"
                onClick={() => openCreate('match')}
                className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg"
              >
                Add match fixture
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">Date &amp; Time</th>
                  <th className="py-3 px-3">Event</th>
                  <th className="py-3 px-3">Venue</th>
                  <th className="py-3 px-3">Result / Status</th>
                  <th className="py-3 px-3">Visibility</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((f) => {
                  const hasScore =
                    f.status === 'completed' &&
                    typeof f.homeScore === 'number' &&
                    typeof f.awayScore === 'number';
                  return (
                    <tr key={f.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                        <p className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                          {formatFixtureDate(f.dateTime)}
                        </p>
                        <p className="font-mono text-xs text-slate-500 tabular-nums">
                          {formatFixtureTime(f.dateTime) || 'TBA'}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-900">{f.title}</p>
                        <p className="text-xs text-slate-500">
                          {f.type === 'training' ? 'Training' : f.homeAway === 'home' ? 'Home match' : f.homeAway === 'away' ? 'Away match' : 'Neutral'}
                          {f.competition ? ` · ${f.competition}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">{f.venue}</td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {hasScore ? (
                          <span className="font-mono text-sm font-semibold text-sapphire-900 tabular-nums">
                            {f.homeScore} – {f.awayScore}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-slate-600 capitalize">
                            {f.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <span className={f.published ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                          {f.published ? 'Public' : 'Draft'}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        {confirmDeleteId === f.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => void handleDelete(f.id)}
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
                              onClick={() => openEdit(f)}
                              aria-label={`Edit ${f.title}`}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(f.id)}
                              aria-label={`Delete ${f.title}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Fixture Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Edit calendar event' : 'Add calendar event'}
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
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as FixtureType })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="match">Match</option>
                    <option value="training">Training</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                  <select
                    value={form.homeAway}
                    onChange={(e) => setForm({ ...form, homeAway: e.target.value as HomeAway })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="home">Home</option>
                    <option value="away">Away</option>
                    <option value="neutral">Neutral</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.fixtureTitleMax}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder={form.type === 'match' ? 'Zhar FC vs Oakfield United' : 'Open Founding Trial Session'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date &amp; time</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.dateTime}
                    onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Venue / pitch</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.venueMax}
                    value={form.venue}
                    onChange={(e) => setForm({ ...form, venue: e.target.value })}
                    placeholder="Pitch 2, Community Park"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Opponent (optional)</label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.opponentMax}
                    value={form.opponent}
                    onChange={(e) => setForm({ ...form, opponent: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Competition / group</label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.competitionMax}
                    value={form.competition}
                    onChange={(e) => setForm({ ...form, competition: e.target.value })}
                    placeholder="Pre-season Friendly"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as FixtureStatus })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Home score</label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={form.homeScore}
                    onChange={(e) => setForm({ ...form, homeScore: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Away score</label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={form.awayScore}
                    onChange={(e) => setForm({ ...form, awayScore: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  maxLength={VALIDATION_LIMITS.notesMax}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) => setForm({ ...form, published: e.target.checked })}
                  className="w-4 h-4 accent-sapphire-700"
                />
                <span>Publish on public Zhar FC website</span>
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
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
