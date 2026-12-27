import { ArrowRight } from 'lucide-react';
import {
  CHECKLIST_CATEGORY_LABELS,
  formatCurrency,
  formatFixtureDate,
  formatFixtureTime,
  POSITION_LABELS,
  type ChecklistCategory,
  type ChecklistItemRecord,
  type FixtureRecord,
  type PlayerPrivateRecord,
  type TransactionRecord,
  type TrialistRecord,
} from '../../lib/types';

export type AdminTab =
  | 'overview'
  | 'checklist'
  | 'squad'
  | 'leadership'
  | 'fixtures'
  | 'budget'
  | 'gallery'
  | 'news'
  | 'store'
  | 'history'
  | 'settings';

interface OverviewViewProps {
  checklist: ChecklistItemRecord[];
  players: PlayerPrivateRecord[];
  trialists: TrialistRecord[];
  fixtures: FixtureRecord[];
  transactions: TransactionRecord[];
  seeding: boolean;
  onNavigate: (tab: AdminTab) => void;
  onLoadStarterRoadmap: () => void;
}

export function OverviewView({
  checklist,
  players,
  trialists,
  fixtures,
  transactions,
  seeding,
  onNavigate,
  onLoadStarterRoadmap,
}: OverviewViewProps) {
  const completedTasks = checklist.filter((t) => t.status === 'done').length;
  const totalTasks = checklist.length;
  const readinessPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const newTrialists = trialists.filter((t) => t.status === 'new' || t.status === 'invited');
  const recentTrialists = trialists.slice(0, 5);

  const upcomingFixtures = fixtures
    .filter((f) => f.status === 'scheduled')
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  const nextEvent = upcomingFixtures[0] ?? null;

  const totalIncome = transactions
    .filter((t) => t.kind === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpenses = transactions
    .filter((t) => t.kind === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const netBalance = totalIncome - totalExpenses;

  const overdueDuesCount = players.filter((p) => p.duesStatus === 'overdue').length;

  const categories = Object.keys(CHECKLIST_CATEGORY_LABELS) as ChecklistCategory[];

  return (
    <div className="space-y-8">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Launch progress</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {readinessPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {completedTasks} of {totalTasks} milestones complete
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active squad</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {players.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {overdueDuesCount > 0
              ? `${overdueDuesCount} player dues overdue`
              : 'No overdue player dues'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Trial pipeline</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-sapphire-800 tabular-nums">
            {newTrialists.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {trialists.length} total applications
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Net club balance</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              netBalance < 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {formatCurrency(netBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatCurrency(totalIncome)} in · {formatCurrency(totalExpenses)} out
          </p>
        </div>
      </div>

      {/* Starter Roadmap Prompt when Checklist is Empty */}
      {totalTasks === 0 && (
        <div className="bg-sapphire-50 border border-sapphire-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-sapphire-950">
              Start with the 10-step founding roadmap
            </h2>
            <p className="mt-1 text-sm text-sapphire-900/80 max-w-2xl">
              Load our structured soccer club launch checklist covering governance, bank account setup, pitch bookings, sapphire &amp; gold kit orders, league registration, and sponsors.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={onLoadStarterRoadmap}
            className="px-4 py-2.5 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {seeding ? 'Loading roadmap…' : 'Load Founding Roadmap'}
          </button>
        </div>
      )}

      {/* Two-column Operational Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Launch Checklist Breakdown */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Founding readiness by phase
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('checklist')}
              className="inline-flex items-center gap-1 text-xs font-medium text-sapphire-700 hover:text-sapphire-900 whitespace-nowrap"
            >
              <span>Open checklist</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-4">
            {categories.map((cat) => {
              const items = checklist.filter((i) => i.category === cat);
              const done = items.filter((i) => i.status === 'done').length;
              const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-800">
                      {CHECKLIST_CATEGORY_LABELS[cat]}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {done}/{items.length} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sapphire-700 rounded-full transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Next Scheduled Event */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-5">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Next on the calendar
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('fixtures')}
                className="inline-flex items-center gap-1 text-xs font-medium text-sapphire-700 hover:text-sapphire-900 whitespace-nowrap"
              >
                <span>Schedule</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {nextEvent ? (
              <div>
                <p className="text-xs font-medium text-sapphire-700">
                  {nextEvent.type === 'training' ? 'Training session' : 'Match fixture'}
                </p>
                <p className="mt-1 font-display text-lg font-bold text-slate-900">
                  {nextEvent.title}
                </p>
                <dl className="mt-4 pt-4 border-t border-slate-100 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Date</dt>
                    <dd className="font-mono text-xs text-slate-900 tabular-nums">
                      {formatFixtureDate(nextEvent.dateTime)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Time</dt>
                    <dd className="font-mono text-xs text-slate-900 tabular-nums">
                      {formatFixtureTime(nextEvent.dateTime) || 'TBA'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Venue</dt>
                    <dd className="text-right text-slate-900 truncate">{nextEvent.venue}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Visibility</dt>
                    <dd className="text-slate-900">
                      {nextEvent.published ? 'Public on site' : 'Admin draft'}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div className="py-6">
                <p className="text-sm font-medium text-slate-900">No upcoming events scheduled.</p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Add your first open trial training session or friendly match so players know when and where to arrive.
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('fixtures')}
            className="mt-6 w-full px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Manage fixtures &amp; training
          </button>
        </section>
      </div>

      {/* Recent Trialist Registrations */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Recent trial applications
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('squad')}
            className="inline-flex items-center gap-1 text-xs font-medium text-sapphire-700 hover:text-sapphire-900 whitespace-nowrap"
          >
            <span>Review all</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentTrialists.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No trial registrations submitted yet. Share the public website link to start recruiting players for Zhar FC.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/60">
                  <th className="py-2.5 px-6">Applicant</th>
                  <th className="py-2.5 px-4">Position</th>
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {recentTrialists.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-6 font-medium text-slate-900">{t.fullName}</td>
                    <td className="py-3 px-4 text-slate-600">{POSITION_LABELS[t.preferredPosition]}</td>
                    <td className="py-3 px-4 text-slate-600">{t.email}</td>
                    <td className="py-3 px-6 text-right text-xs font-medium capitalize text-slate-700">
                      {t.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
