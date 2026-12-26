import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, UserCheck, X } from 'lucide-react';
import { PhotoUploadField } from './PhotoUploadField';
import {
  deletePlayerWithPublicSync,
  deleteTrialist,
  promoteTrialistToSquad,
  savePlayerWithPublicSync,
  updateTrialistStatus,
} from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import { deleteLocalMemberPhoto, saveLocalMemberPhoto } from '../../lib/localMedia';
import {
  EXPERIENCE_LABELS,
  POSITION_LABELS,
  TRIALIST_STATUS_LABELS,
  VALIDATION_LIMITS,
  type AvailabilityStatus,
  type DuesStatus,
  type PlayerPrivateRecord,
  type Position,
  type TrialistRecord,
  type TrialistStatus,
} from '../../lib/types';

interface SquadTrialistsViewProps {
  players: PlayerPrivateRecord[];
  trialists: TrialistRecord[];
  localPhotos: Record<string, string>;
  onRefresh: () => Promise<void>;
  onRefreshLocalPhotos: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

function getPlayerInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'ZF'
  );
}

const EMPTY_PLAYER = {
  fullName: '',
  email: '',
  phone: '',
  position: 'MID' as Position,
  jerseyNumber: 10,
  isCaptain: false,
  availability: 'available' as AvailabilityStatus,
  duesStatus: 'pending' as DuesStatus,
  emergencyContact: '',
  photoUrl: '',
  notes: '',
};

export function SquadTrialistsView({
  players,
  trialists,
  localPhotos,
  onRefresh,
  onRefreshLocalPhotos,
  onNotify,
}: SquadTrialistsViewProps) {
  const [subTab, setSubTab] = useState<'trialists' | 'squad'>(
    trialists.some((t) => t.status === 'new') ? 'trialists' : 'squad',
  );
  const [trialFilter, setTrialFilter] = useState<'ALL' | TrialistStatus>('ALL');

  const [playerModalOpen, setPlayerModalOpen] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [playerForm, setPlayerForm] = useState(EMPTY_PLAYER);
  const [localPhotoDraft, setLocalPhotoDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const [promoteTarget, setPromoteTarget] = useState<TrialistRecord | null>(null);
  const [promoteJersey, setPromoteJersey] = useState(11);
  const [promoting, setPromoting] = useState(false);

  const [confirmDeletePlayerId, setConfirmDeletePlayerId] = useState<string | null>(null);
  const [confirmDeleteTrialId, setConfirmDeleteTrialId] = useState<string | null>(null);

  const nextAvailableJersey = useMemo(() => {
    const taken = new Set(players.map((p) => p.jerseyNumber));
    for (let n = 1; n <= 99; n += 1) {
      if (!taken.has(n)) return n;
    }
    return 99;
  }, [players]);

  const filteredTrialists = useMemo(() => {
    if (trialFilter === 'ALL') return trialists;
    return trialists.filter((t) => t.status === trialFilter);
  }, [trialists, trialFilter]);

  function openCreatePlayer() {
    setEditingPlayerId(null);
    setPlayerForm({ ...EMPTY_PLAYER, jerseyNumber: nextAvailableJersey });
    setLocalPhotoDraft('');
    setPlayerModalOpen(true);
  }

  function openEditPlayer(player: PlayerPrivateRecord) {
    setEditingPlayerId(player.id);
    setPlayerForm({
      fullName: player.fullName,
      email: player.email,
      phone: player.phone,
      position: player.position,
      jerseyNumber: player.jerseyNumber,
      isCaptain: player.isCaptain,
      availability: player.availability,
      duesStatus: player.duesStatus,
      emergencyContact: player.emergencyContact,
      photoUrl: player.photoUrl || '',
      notes: player.notes,
    });
    setLocalPhotoDraft(localPhotos[player.id] || '');
    setPlayerModalOpen(true);
  }

  async function handleSavePlayer(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const savedId = await savePlayerWithPublicSync(playerForm, editingPlayerId ?? undefined);
      if (localPhotoDraft) {
        await saveLocalMemberPhoto('squad', savedId, localPhotoDraft);
      } else if (editingPlayerId && localPhotos[editingPlayerId]) {
        await deleteLocalMemberPhoto('squad', editingPlayerId);
      }
      await Promise.all([onRefresh(), onRefreshLocalPhotos()]);
      setPlayerModalOpen(false);
      onNotify('success', editingPlayerId ? 'Player record updated.' : 'Player added to squad and public roster.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePlayer(id: string) {
    try {
      await deletePlayerWithPublicSync(id);
      if (localPhotos[id]) {
        await deleteLocalMemberPhoto('squad', id);
      }
      await Promise.all([onRefresh(), onRefreshLocalPhotos()]);
      setConfirmDeletePlayerId(null);
      onNotify('success', 'Player removed from private and public rosters.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleTrialStatus(id: string, status: TrialistStatus) {
    try {
      await updateTrialistStatus(id, status);
      await onRefresh();
      onNotify('success', `Trialist marked as ${TRIALIST_STATUS_LABELS[status]}.`);
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleDeleteTrialist(id: string) {
    try {
      await deleteTrialist(id);
      await onRefresh();
      setConfirmDeleteTrialId(null);
      onNotify('success', 'Trial application removed.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleConfirmPromote(e: FormEvent) {
    e.preventDefault();
    if (!promoteTarget) return;
    setPromoting(true);
    try {
      await promoteTrialistToSquad(promoteTarget, promoteJersey);
      await onRefresh();
      setPromoteTarget(null);
      onNotify('success', `${promoteTarget.fullName} promoted to squad (#${promoteJersey}).`);
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setPromoting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setSubTab('squad')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'squad'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Active Squad ({players.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('trialists')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'trialists'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Trial Applications ({trialists.length})
          </button>
        </div>

        <div className="flex items-center gap-3">
          {subTab === 'trialists' ? (
            <select
              value={trialFilter}
              onChange={(e) => setTrialFilter(e.target.value as 'ALL' | TrialistStatus)}
              aria-label="Filter trialists by status"
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="ALL">All applications</option>
              {(Object.keys(TRIALIST_STATUS_LABELS) as TrialistStatus[]).map((st) => (
                <option key={st} value={st}>
                  {TRIALIST_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={openCreatePlayer}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Player</span>
            </button>
          )}
        </div>
      </div>

      {subTab === 'squad' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {players.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-display text-base font-semibold text-slate-900">
                No squad players added yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Add confirmed players directly or promote applicants from the Trial Applications tab.
              </p>
              <button
                type="button"
                onClick={openCreatePlayer}
                className="mt-5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg"
              >
                Add First Player
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-5 pr-3 w-16">No.</th>
                    <th className="py-3 px-3">Player</th>
                    <th className="py-3 px-3">Position</th>
                    <th className="py-3 px-3">Contact</th>
                    <th className="py-3 px-3">Availability</th>
                    <th className="py-3 px-3">Dues</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {players.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 pl-5 pr-3 font-mono font-semibold text-sapphire-800 tabular-nums">
                        {String(p.jerseyNumber).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3">
                          {localPhotos[p.id] || p.photoUrl ? (
                            <img
                              src={localPhotos[p.id] || p.photoUrl}
                              alt={p.fullName}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-sapphire-50 text-sapphire-800 border border-sapphire-200 flex items-center justify-center font-display text-[11px] font-bold shrink-0">
                              {getPlayerInitials(p.fullName)}
                            </div>
                          )}
                          <p className="font-medium text-slate-900">
                            {p.fullName}
                            {p.isCaptain && (
                              <span className="ml-2 text-xs font-medium text-gold-700">(C)</span>
                            )}
                          </p>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {POSITION_LABELS[p.position]}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">
                        <p>{p.email}</p>
                        {p.phone && <p className="text-slate-400 tabular-nums">{p.phone}</p>}
                      </td>
                      <td className="py-3 px-3 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            p.availability === 'available'
                              ? 'text-emerald-700'
                              : p.availability === 'injured'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }
                        >
                          {p.availability === 'available'
                            ? 'Available'
                            : p.availability === 'injured'
                              ? 'Injured'
                              : 'Unavailable'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            p.duesStatus === 'paid'
                              ? 'text-emerald-700'
                              : p.duesStatus === 'overdue'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }
                        >
                          {p.duesStatus === 'paid'
                            ? 'Paid'
                            : p.duesStatus === 'overdue'
                              ? 'Overdue'
                              : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        {confirmDeletePlayerId === p.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => void handleDeletePlayer(p.id)}
                              className="font-medium text-red-700 hover:underline"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePlayerId(null)}
                              className="text-slate-500"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditPlayer(p)}
                              aria-label={`Edit ${p.fullName}`}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePlayerId(p.id)}
                              aria-label={`Delete ${p.fullName}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredTrialists.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-display text-base font-semibold text-slate-900">
                No trial applications in this view
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Registrations submitted on the public Zhar FC site appear here privately for review.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-5 pr-3">Applicant</th>
                    <th className="py-3 px-3">Position</th>
                    <th className="py-3 px-3">Experience</th>
                    <th className="py-3 px-3">Contact</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredTrialists.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 pl-5 pr-3">
                        <p className="font-medium text-slate-900">
                          {t.fullName}
                          {typeof t.age === 'number' && (
                            <span className="ml-2 font-mono text-xs font-normal text-slate-500 tabular-nums">
                              Age {t.age}
                            </span>
                          )}
                        </p>
                        {t.availabilityNotes && (
                          <p className="mt-0.5 text-xs text-slate-500 max-w-xs truncate">
                            {t.availabilityNotes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700 whitespace-nowrap">
                        {POSITION_LABELS[t.preferredPosition]}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {t.source === 'whatsapp' && !t.email ? 'WhatsApp' : EXPERIENCE_LABELS[t.experienceLevel]}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">
                        {t.email || t.phone ? (
                          <>
                            {t.email && <p>{t.email}</p>}
                            {t.phone && <p className="text-slate-400 tabular-nums">{t.phone}</p>}
                          </>
                        ) : (
                          <span className="text-slate-400">Via WhatsApp</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          value={t.status}
                          disabled={t.status === 'promoted'}
                          onChange={(e) => void handleTrialStatus(t.id, e.target.value as TrialistStatus)}
                          aria-label={`Status for ${t.fullName}`}
                          className="text-xs font-medium border border-slate-200 rounded-md px-2 py-1 bg-white disabled:bg-slate-50 disabled:text-emerald-700"
                        >
                          {(Object.keys(TRIALIST_STATUS_LABELS) as TrialistStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {TRIALIST_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        {confirmDeleteTrialId === t.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => void handleDeleteTrialist(t.id)}
                              className="font-medium text-red-700 hover:underline"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTrialId(null)}
                              className="text-slate-500"
                            >
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {t.status !== 'promoted' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPromoteJersey(nextAvailableJersey);
                                  setPromoteTarget(t);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sapphire-800 bg-sapphire-50 hover:bg-sapphire-100 rounded-md transition-colors"
                              >
                                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Promote</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTrialId(t.id)}
                              aria-label={`Delete ${t.fullName}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Player Modal */}
      {playerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingPlayerId ? 'Edit squad player' : 'Add squad player'}
              </h3>
              <button
                type="button"
                onClick={() => setPlayerModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlayer} className="p-6 space-y-4">
              <PhotoUploadField
                label="Player photo"
                initials={getPlayerInitials(playerForm.fullName)}
                tone="sapphire"
                hostedUrl={playerForm.photoUrl}
                localDataUrl={localPhotoDraft}
                onHostedUrlChange={(url) => setPlayerForm({ ...playerForm, photoUrl: url })}
                onLocalDataUrlChange={setLocalPhotoDraft}
                onError={(msg) => onNotify('error', msg)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full name</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.fullNameMax}
                    value={playerForm.fullName}
                    onChange={(e) => setPlayerForm({ ...playerForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jersey #</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    required
                    value={playerForm.jerseyNumber}
                    onChange={(e) =>
                      setPlayerForm({ ...playerForm, jerseyNumber: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email (private)</label>
                  <input
                    type="email"
                    required
                    maxLength={VALIDATION_LIMITS.emailMax}
                    value={playerForm.email}
                    onChange={(e) => setPlayerForm({ ...playerForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone (private)</label>
                  <input
                    type="tel"
                    maxLength={VALIDATION_LIMITS.phoneMax}
                    value={playerForm.phone}
                    onChange={(e) => setPlayerForm({ ...playerForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Position</label>
                  <select
                    value={playerForm.position}
                    onChange={(e) =>
                      setPlayerForm({ ...playerForm, position: e.target.value as Position })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(Object.keys(POSITION_LABELS) as Position[]).map((pos) => (
                      <option key={pos} value={pos}>
                        {POSITION_LABELS[pos]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Availability</label>
                  <select
                    value={playerForm.availability}
                    onChange={(e) =>
                      setPlayerForm({
                        ...playerForm,
                        availability: e.target.value as AvailabilityStatus,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="available">Available</option>
                    <option value="injured">Injured</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Dues status</label>
                  <select
                    value={playerForm.duesStatus}
                    onChange={(e) =>
                      setPlayerForm({ ...playerForm, duesStatus: e.target.value as DuesStatus })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="paid">Paid</option>
                    <option value="pending">Pending</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Emergency contact (private)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={playerForm.emergencyContact}
                  onChange={(e) =>
                    setPlayerForm({ ...playerForm, emergencyContact: e.target.value })
                  }
                  placeholder="Name and phone number"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Coaching notes</label>
                <textarea
                  rows={2}
                  maxLength={VALIDATION_LIMITS.notesMax}
                  value={playerForm.notes}
                  onChange={(e) => setPlayerForm({ ...playerForm, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={playerForm.isCaptain}
                  onChange={(e) => setPlayerForm({ ...playerForm, isCaptain: e.target.checked })}
                  className="w-4 h-4 accent-sapphire-700"
                />
                <span>Team captain</span>
              </label>

              <p className="text-xs text-slate-500">
                Only display name, position, jersey number, and captain status are published to the public website.
              </p>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPlayerModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Saving…' : editingPlayerId ? 'Save Changes' : 'Add Player'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Promote Trialist Modal */}
      {promoteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-xl p-6">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Promote to founding squad
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Assign a shirt number for <span className="font-medium text-slate-900">{promoteTarget.fullName}</span> ({POSITION_LABELS[promoteTarget.preferredPosition]}). Private contact details stay admin-only.
            </p>
            <form onSubmit={handleConfirmPromote} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jersey number</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  required
                  value={promoteJersey}
                  onChange={(e) => setPromoteJersey(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPromoteTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={promoting}
                  className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg"
                >
                  {promoting ? 'Promoting…' : 'Confirm Promotion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
