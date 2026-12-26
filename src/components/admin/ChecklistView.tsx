import { useMemo, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  deleteChecklistItem,
  saveChecklistItem,
  toggleChecklistStatus,
} from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import {
  CHECKLIST_CATEGORY_LABELS,
  VALIDATION_LIMITS,
  type ChecklistCategory,
  type ChecklistItemRecord,
  type ChecklistPriority,
  type ChecklistStatus,
} from '../../lib/types';

interface ChecklistViewProps {
  items: ChecklistItemRecord[];
  seeding: boolean;
  onRefresh: () => Promise<void>;
  onLoadStarterRoadmap: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const EMPTY_FORM = {
  title: '',
  category: 'governance' as ChecklistCategory,
  priority: 'medium' as ChecklistPriority,
  owner: 'Founder',
  dueDate: '',
  status: 'todo' as ChecklistStatus,
  notes: '',
};

export function ChecklistView({
  items,
  seeding,
  onRefresh,
  onLoadStarterRoadmap,
  onNotify,
}: ChecklistViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ChecklistCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ChecklistStatus>('ALL');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (q && !item.title.toLowerCase().includes(q) && !item.owner.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, categoryFilter, statusFilter, search]);

  const doneCount = items.filter((i) => i.status === 'done').length;

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(item: ChecklistItemRecord) {
    setEditingId(item.id);
    setForm({
      title: item.title,
      category: item.category,
      priority: item.priority,
      owner: item.owner,
      dueDate: item.dueDate,
      status: item.status,
      notes: item.notes,
    });
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveChecklistItem(form, editingId ?? undefined);
      await onRefresh();
      setModalOpen(false);
      onNotify('success', editingId ? 'Milestone updated.' : 'Milestone added.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(item: ChecklistItemRecord) {
    try {
      await toggleChecklistStatus(item);
      await onRefresh();
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteChecklistItem(id);
      await onRefresh();
      setConfirmDeleteId(null);
      onNotify('success', 'Milestone removed.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({items.length})
          </button>
          {(Object.keys(CHECKLIST_CATEGORY_LABELS) as ChecklistCategory[]).map((cat) => (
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
              {CHECKLIST_CATEGORY_LABELS[cat].split(' ')[0]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks…"
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg w-48 focus:outline-none focus:border-sapphire-700"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ChecklistStatus)}
            aria-label="Filter by status"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sapphire-700"
          >
            <option value="ALL">All statuses</option>
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Completed</option>
          </select>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* Summary line */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="tabular-nums">
          {doneCount} of {items.length} milestones completed
        </span>
        {items.length === 0 && (
          <button
            type="button"
            disabled={seeding}
            onClick={() => void onLoadStarterRoadmap()}
            className="font-medium text-sapphire-700 hover:text-sapphire-900 underline underline-offset-4"
          >
            {seeding ? 'Loading…' : 'Load 10-step starter roadmap'}
          </button>
        )}
      </div>

      {/* Checklist Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredItems.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              {items.length === 0
                ? 'Your founding roadmap is empty'
                : 'No tasks match your current filters'}
            </p>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              {items.length === 0
                ? 'Load the 10-step Zhar FC founding checklist or add your first custom launch task.'
                : 'Try adjusting the category tab, status filter, or search term.'}
            </p>
            {items.length === 0 && (
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void onLoadStarterRoadmap()}
                  className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors"
                >
                  {seeding ? 'Loading…' : 'Load Founding Roadmap'}
                </button>
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Add custom task
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-2 w-12">Done</th>
                  <th className="py-3 px-3">Milestone</th>
                  <th className="py-3 px-3">Phase</th>
                  <th className="py-3 px-3">Owner</th>
                  <th className="py-3 px-3">Due</th>
                  <th className="py-3 px-3">Priority</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredItems.map((item) => {
                  const isDone = item.status === 'done';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 pl-5 pr-2">
                        <button
                          type="button"
                          onClick={() => void handleToggle(item)}
                          aria-label={`Mark "${item.title}" as ${isDone ? 'to do' : 'done'}`}
                          className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                            isDone
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'bg-white border-slate-300 hover:border-sapphire-700'
                          }`}
                        >
                          {isDone && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <p className={`font-medium ${isDone ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                          {item.title}
                        </p>
                        {item.notes && (
                          <p className="mt-0.5 text-xs text-slate-500 max-w-md truncate">
                            {item.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {CHECKLIST_CATEGORY_LABELS[item.category]}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {item.owner || 'Unassigned'}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {item.dueDate || '—'}
                      </td>
                      <td className="py-3 px-3 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            item.priority === 'high'
                              ? 'text-red-700'
                              : item.priority === 'medium'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }
                        >
                          {item.priority === 'high'
                            ? 'High'
                            : item.priority === 'medium'
                              ? 'Medium'
                              : 'Low'}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        {confirmDeleteId === item.id ? (
                          <span className="inline-flex items-center gap-2 text-xs">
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
                              className="text-slate-500 hover:text-slate-800"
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
                      </td>
                    </tr>
                  );
                })}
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
                {editingId ? 'Edit launch milestone' : 'New launch milestone'}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.titleMax}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Confirm home pitch lease agreement"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-sapphire-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phase</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as ChecklistCategory })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(Object.keys(CHECKLIST_CATEGORY_LABELS) as ChecklistCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CHECKLIST_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as ChecklistStatus })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="todo">To do</option>
                    <option value="in_progress">In progress</option>
                    <option value="done">Completed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as ChecklistPriority })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Owner</label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.ownerMax}
                    value={form.owner}
                    onChange={(e) => setForm({ ...form, owner: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Due date</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={3}
                  maxLength={VALIDATION_LIMITS.notesMax}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-none"
                />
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
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add Milestone'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
