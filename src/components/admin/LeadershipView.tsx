import { useMemo, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, UserCog, X } from 'lucide-react';
import { PhotoUploadField } from './PhotoUploadField';
import { deleteLeadershipMember, saveLeadershipMember } from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import { deleteLocalMemberPhoto, saveLocalMemberPhoto } from '../../lib/localMedia';
import {
  LEADERSHIP_GROUP_LABELS,
  LEADERSHIP_ROLE_SUGGESTIONS,
  VALIDATION_LIMITS,
  type LeadershipGroup,
  type LeadershipMemberRecord,
} from '../../lib/types';

interface LeadershipViewProps {
  items: LeadershipMemberRecord[];
  localPhotos: Record<string, string>;
  onRefresh: () => Promise<void>;
  onRefreshLocalPhotos: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const EMPTY_FORM = {
  fullName: '',
  roleTitle: '',
  group: 'executive' as LeadershipGroup,
  bio: '',
  photoUrl: '',
  sortOrder: 1,
  visible: true,
};

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'ZF';
}

export function LeadershipView({
  items,
  localPhotos,
  onRefresh,
  onRefreshLocalPhotos,
  onNotify,
}: LeadershipViewProps) {
  const [filter, setFilter] = useState<'ALL' | LeadershipGroup>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [localPhotoDraft, setLocalPhotoDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const executiveCount = useMemo(
    () => items.filter((item) => item.group === 'executive').length,
    [items],
  );
  const staffCount = useMemo(
    () => items.filter((item) => item.group === 'staff').length,
    [items],
  );

  const filtered = useMemo(() => {
    if (filter === 'ALL') return items;
    return items.filter((item) => item.group === filter);
  }, [items, filter]);

  function openCreate(group: LeadershipGroup) {
    const nextOrder =
      items.filter((i) => i.group === group).reduce((max, i) => Math.max(max, i.sortOrder), 0) + 1;
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      group,
      sortOrder: nextOrder,
    });
    setLocalPhotoDraft('');
    setModalOpen(true);
  }

  function openEdit(item: LeadershipMemberRecord) {
    setEditingId(item.id);
    setForm({
      fullName: item.fullName,
      roleTitle: item.roleTitle,
      group: item.group,
      bio: item.bio || '',
      photoUrl: item.photoUrl || '',
      sortOrder: item.sortOrder,
      visible: item.visible,
    });
    setLocalPhotoDraft(localPhotos[item.id] || '');
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const savedId = await saveLeadershipMember(form, editingId ?? undefined);
      if (localPhotoDraft) {
        await saveLocalMemberPhoto('leadership', savedId, localPhotoDraft);
      } else if (editingId && localPhotos[editingId]) {
        await deleteLocalMemberPhoto('leadership', editingId);
      }
      await Promise.all([onRefresh(), onRefreshLocalPhotos()]);
      setModalOpen(false);
      onNotify(
        'success',
        editingId
          ? 'Profile updated.'
          : form.group === 'executive'
            ? 'Executive member added.'
            : 'Staff member added.',
      );
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleVisibility(item: LeadershipMemberRecord) {
    try {
      await saveLeadershipMember({ ...item, visible: !item.visible }, item.id);
      await onRefresh();
      onNotify(
        'success',
        item.visible ? 'Hidden from the public website.' : 'Published to the public website.',
      );
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteLeadershipMember(id);
      if (localPhotos[id]) {
        await deleteLocalMemberPhoto('leadership', id);
      }
      await Promise.all([onRefresh(), onRefreshLocalPhotos()]);
      setConfirmDeleteId(null);
      onNotify('success', 'Member removed.');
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
          <button
            type="button"
            onClick={() => setFilter('executive')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'executive'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Executive ({executiveCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('staff')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'staff'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Staff ({staffCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => openCreate('staff')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <UserCog className="w-4 h-4" aria-hidden="true" />
            <span>Add Staff</span>
          </button>
          <button
            type="button"
            onClick={() => openCreate('executive')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Executive</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              {items.length === 0
                ? 'No executive members or staff listed yet'
                : filter === 'executive'
                  ? 'No executive committee members added yet'
                  : 'No coaching or club staff added yet'}
            </p>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Add your Chairperson, Secretary, Treasurer, Head Coach, and support staff to display them publicly on the Zhar FC website. Personal emails and phone numbers stay private in club settings.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/60">
                  <th className="py-2.5 px-5 w-16">Order</th>
                  <th className="py-2.5 px-4">Member</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Group</th>
                  <th className="py-2.5 px-4">Visibility</th>
                  <th className="py-2.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-5 font-mono text-xs text-slate-500 tabular-nums">
                      {String(item.sortOrder).padStart(2, '0')}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {localPhotos[item.id] || item.photoUrl ? (
                          <img
                            src={localPhotos[item.id] || item.photoUrl}
                            alt={item.fullName}
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-display font-bold shrink-0 border ${
                              item.group === 'executive'
                                ? 'bg-sapphire-50 text-sapphire-800 border-sapphire-200'
                                : 'bg-gold-50 text-gold-700 border-gold-100'
                            }`}
                          >
                            {getInitials(item.fullName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">{item.fullName}</p>
                          {item.bio && (
                            <p className="text-xs text-slate-500 truncate max-w-xs">{item.bio}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 font-medium">{item.roleTitle}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {LEADERSHIP_GROUP_LABELS[item.group]}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className={item.visible ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                        {item.visible ? 'Public' : 'Hidden'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => void handleToggleVisibility(item)}
                          aria-label={item.visible ? `Hide ${item.fullName}` : `Publish ${item.fullName}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                        >
                          {item.visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.fullName}`}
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
                            aria-label={`Delete ${item.fullName}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                  ? 'Edit member profile'
                  : form.group === 'executive'
                    ? 'Add executive member'
                    : 'Add club staff member'}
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
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full name</label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.fullNameMax}
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Tanatswa Zhakata"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Group</label>
                  <select
                    value={form.group}
                    onChange={(e) => setForm({ ...form, group: e.target.value as LeadershipGroup })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="executive">Executive</option>
                    <option value="staff">Staff</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Role title</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.roleTitleMax}
                  value={form.roleTitle}
                  onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
                  placeholder={form.group === 'executive' ? 'Chairperson' : 'Head Coach'}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {LEADERSHIP_ROLE_SUGGESTIONS[form.group].map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setForm({ ...form, roleTitle: role })}
                      className="px-2 py-0.5 text-[11px] text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors"
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Short bio (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={VALIDATION_LIMITS.bioMax}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="Brief background, coaching license, or club responsibilities."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-none"
                />
              </div>

              <PhotoUploadField
                initials={getInitials(form.fullName)}
                tone={form.group === 'executive' ? 'sapphire' : 'gold'}
                hostedUrl={form.photoUrl}
                localDataUrl={localPhotoDraft}
                onHostedUrlChange={(url) => setForm({ ...form, photoUrl: url })}
                onLocalDataUrlChange={setLocalPhotoDraft}
                onError={(msg) => onNotify('error', msg)}
              />

              <div className="w-40">
                <label className="block text-xs font-medium text-slate-700 mb-1">Display order</label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  required
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.visible}
                  onChange={(e) => setForm({ ...form, visible: e.target.checked })}
                  className="w-4 h-4 accent-sapphire-700"
                />
                <span>Show on public website</span>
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
                  {saving ? 'Saving…' : 'Save Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
