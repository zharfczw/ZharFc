import { useMemo, useState, type FormEvent } from 'react';
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { deleteTransaction, saveTransaction } from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import {
  formatCurrency,
  TRANSACTION_CATEGORY_LABELS,
  VALIDATION_LIMITS,
  type TransactionCategory,
  type TransactionKind,
  type TransactionRecord,
  type TransactionStatus,
} from '../../lib/types';

interface BudgetViewProps {
  transactions: TransactionRecord[];
  onRefresh: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  title: '',
  kind: 'expense' as TransactionKind,
  category: 'kit_equipment' as TransactionCategory,
  amount: '',
  date: todayIso(),
  status: 'cleared' as TransactionStatus,
  reference: '',
  notes: '',
};

export function BudgetView({ transactions, onRefresh, onNotify }: BudgetViewProps) {
  const [kindFilter, setKindFilter] = useState<'ALL' | TransactionKind>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const summary = useMemo(() => {
    const income = transactions
      .filter((t) => t.kind === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const expense = transactions
      .filter((t) => t.kind === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const pendingCount = transactions.filter((t) => t.status === 'pending').length;
    return { income, expense, net: income - expense, pendingCount };
  }, [transactions]);

  const filtered = useMemo(() => {
    if (kindFilter === 'ALL') return transactions;
    return transactions.filter((t) => t.kind === kindFilter);
  }, [transactions, kindFilter]);

  function openCreate() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, date: todayIso() });
    setModalOpen(true);
  }

  function openEdit(tx: TransactionRecord) {
    setEditingId(tx.id);
    setForm({
      title: tx.title,
      kind: tx.kind,
      category: tx.category,
      amount: String(tx.amount),
      date: tx.date,
      status: tx.status,
      reference: tx.reference,
      notes: tx.notes,
    });
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveTransaction(
        {
          title: form.title,
          kind: form.kind,
          category: form.category,
          amount: Number(form.amount),
          date: form.date,
          status: form.status,
          reference: form.reference,
          notes: form.notes,
        },
        editingId ?? undefined,
      );
      await onRefresh();
      setModalOpen(false);
      onNotify('success', editingId ? 'Ledger entry updated.' : 'Ledger entry recorded.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteTransaction(id);
      await onRefresh();
      setConfirmDeleteId(null);
      onNotify('success', 'Ledger entry deleted.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  function handleExportCsv() {
    const header = ['Date', 'Title', 'Type', 'Category', 'Amount', 'Status', 'Reference', 'Notes'];
    const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = transactions.map((t) => [
      t.date,
      escape(t.title),
      t.kind,
      TRANSACTION_CATEGORY_LABELS[t.category],
      t.kind === 'expense' ? (-t.amount).toFixed(2) : t.amount.toFixed(2),
      t.status,
      escape(t.reference || ''),
      escape(t.notes || ''),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `zhar-fc-ledger-${todayIso()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Financial Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total income</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatCurrency(summary.income)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total expenses</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(summary.expense)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Net balance</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              summary.net < 0 ? 'text-red-700' : 'text-sapphire-900'
            }`}
          >
            {formatCurrency(summary.net)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Pending entries</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {summary.pendingCount}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
          {(
            [
              { id: 'ALL', label: `All (${transactions.length})` },
              { id: 'income', label: 'Income' },
              { id: 'expense', label: 'Expenses' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKindFilter(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                kindFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={transactions.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Log Entry</span>
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              No ledger entries yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Track player dues, sponsor contributions, pitch hire, match kits, and league fees here.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg"
            >
              Log First Entry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-3">Date</th>
                  <th className="py-3 px-3">Description</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 pl-5 pr-3 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {t.date}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-slate-900">{t.title}</p>
                      {(t.reference || t.notes) && (
                        <p className="text-xs text-slate-500 truncate max-w-sm">
                          {[t.reference, t.notes].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {TRANSACTION_CATEGORY_LABELS[t.category]}
                    </td>
                    <td className="py-3 px-3 text-xs font-medium whitespace-nowrap">
                      <span className={t.status === 'cleared' ? 'text-emerald-700' : 'text-amber-700'}>
                        {t.status === 'cleared' ? 'Cleared' : 'Pending'}
                      </span>
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono text-sm font-medium whitespace-nowrap tabular-nums ${
                        t.kind === 'income' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {t.kind === 'income' ? '+' : '−'}
                      {formatCurrency(t.amount)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      {confirmDeleteId === t.id ? (
                        <span className="inline-flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => void handleDelete(t.id)}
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
                            onClick={() => openEdit(t)}
                            aria-label={`Edit ${t.title}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(t.id)}
                            aria-label={`Delete ${t.title}`}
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

      {/* Add / Edit Transaction Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Edit ledger entry' : 'New ledger entry'}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.titleMax}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Match kit deposit (20 shirts)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                  <select
                    value={form.kind}
                    onChange={(e) => setForm({ ...form, kind: e.target.value as TransactionKind })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="income">Income</option>
                    <option value="expense">Expense</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as TransactionCategory })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(Object.keys(TRANSACTION_CATEGORY_LABELS) as TransactionCategory[]).map(
                      (cat) => (
                        <option key={cat} value={cat}>
                          {TRANSACTION_CATEGORY_LABELS[cat]}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Amount (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as TransactionStatus })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="cleared">Cleared</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reference / payer (optional)
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.referenceMax}
                  value={form.reference}
                  onChange={(e) => setForm({ ...form, reference: e.target.value })}
                  placeholder="Receipt #104 or player name"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  maxLength={VALIDATION_LIMITS.shortNotesMax}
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
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Record Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
