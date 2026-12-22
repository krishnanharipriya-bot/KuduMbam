import { ArrowRight } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  AppSection,
  CategoryBreakdown,
  FinanceSummary,
  Transaction,
} from '../types/finance';
import { formatDateShort, formatINR } from '../utils/format';

interface DashboardViewProps {
  summary: FinanceSummary;
  categories: CategoryBreakdown[];
  transactions: Transaction[];
  onNavigate: (section: AppSection) => void;
  onOpenAddModal: () => void;
}

export function DashboardView({
  summary,
  categories,
  transactions,
  onNavigate,
  onOpenAddModal,
}: DashboardViewProps) {
  const recentTransactions = [...transactions]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 6);

  const nonZeroCategories = categories.filter((c) => c.amount > 0);
  const overBudgetCount = categories.filter((c) => c.amount > c.budget).length;

  return (
    <div className="space-y-6">
      {/* KPI Overview Strip */}
      <section
        aria-label="Monthly Financial Summary"
        className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0">
          <p className="text-xs font-medium text-slate-500">Total Income</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#0F2942] tabular-nums xl:text-[28px]">
            {formatINR(summary.totalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            December 2026 · {transactions.filter((t) => t.type === 'income').length} credits
          </p>
        </div>

        <div className="p-5 sm:border-b sm:border-l sm:border-slate-200 lg:border-b-0 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Total Expenses</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#0F2942] tabular-nums xl:text-[28px]">
            {formatINR(summary.totalExpenses)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {summary.budgetUtilization}% of {formatINR(summary.totalBudget)} budget
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Remaining Balance</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums xl:text-[28px] ${
              summary.remainingBalance >= 0 ? 'text-[#0F766E]' : 'text-red-700'
            }`}
          >
            {formatINR(summary.remainingBalance)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {summary.remainingBalance >= 0
              ? 'Available for savings & goals'
              : 'Expenses exceed income'}
          </p>
        </div>

        <div className="p-5 sm:border-l sm:border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Savings Rate</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#0F766E] tabular-nums xl:text-[28px]">
            {summary.savingsRate}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {summary.savingsRate >= 20
              ? 'Healthy · Above 20% target'
              : 'Below 20% household target'}
          </p>
        </div>
      </section>

      {/* Main Analytics Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Expense Distribution Snapshot */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F2942]">
                Expense Mix
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Share across 7 household categories
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analysis')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0F2942] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded"
            >
              Full analysis
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {nonZeroCategories.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <p className="text-sm text-slate-500">No expenses logged yet.</p>
              <button
                type="button"
                onClick={onOpenAddModal}
                className="mt-3 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F766E]"
              >
                Add First Expense
              </button>
            </div>
          ) : (
            <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
              <div className="relative h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroCategories}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={92}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {nonZeroCategories.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => {
                        const raw = Array.isArray(value) ? value[0] : value;
                        const num = Number(raw ?? 0);
                        return [formatINR(num), 'Spent'];
                      }}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#0F2942',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[11px] font-medium text-slate-500">
                    Total Spent
                  </span>
                  <span className="font-mono text-lg font-semibold text-[#0F2942] tabular-nums">
                    {formatINR(summary.totalExpenses)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-100 pt-4 text-xs">
                {nonZeroCategories.slice(0, 6).map((cat) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between gap-2 min-w-0"
                  >
                    <span className="flex items-center gap-2 truncate text-slate-600">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{cat.category}</span>
                    </span>
                    <span className="font-mono text-[#0F2942] tabular-nums shrink-0">
                      {cat.percentageOfExpenses}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Budget Progress Snapshot */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F2942]">
                Monthly Budget Status
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {overBudgetCount > 0
                  ? `${overBudgetCount} ${overBudgetCount === 1 ? 'category requires' : 'categories require'} attention`
                  : 'All 7 categories are within monthly limits'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('budget')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0F2942] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded"
            >
              Manage budgets
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-5 flex-1 space-y-4">
            {categories.map((item) => {
              const barWidth = Math.min(100, item.utilization);
              const isOver = item.amount > item.budget;
              const isNear = !isOver && item.utilization >= 90;

              return (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[#0F2942]">
                        {item.category}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span
                        className={
                          isOver
                            ? 'font-medium text-amber-700'
                            : isNear
                            ? 'text-slate-600'
                            : 'text-[#0F766E]'
                        }
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="font-mono text-slate-600 tabular-nums">
                      <span className="font-medium text-[#0F2942]">
                        {formatINR(item.amount)}
                      </span>{' '}
                      <span className="text-slate-400">/ {formatINR(item.budget)}</span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        isOver
                          ? 'bg-amber-600'
                          : isNear
                          ? 'bg-[#1F4E78]'
                          : 'bg-[#0D9488]'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Transactions + Assistant Prompt */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-8 overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F2942]">
                Recent Transactions
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Latest household credits and debits
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E] hover:text-[#0F2942] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-3">Description</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Member</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="py-3 pl-3 pr-6 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTransactions.map((txn) => (
                  <tr
                    key={txn.id}
                    className="h-11 transition-colors hover:bg-slate-50/80"
                  >
                    <td className="py-2.5 pl-6 pr-3 font-medium text-[#0F2942]">
                      {txn.description}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {txn.category}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {txn.member}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateShort(txn.date)}
                    </td>
                    <td
                      className={`py-2.5 pl-3 pr-6 text-right font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                        txn.type === 'income' ? 'text-[#0F766E]' : 'text-[#0F2942]'
                      }`}
                    >
                      {txn.type === 'income' ? '+' : '−'}
                      {formatINR(txn.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#0F2942] p-6 text-white lg:col-span-4">
          <div className="space-y-3">
            <p className="text-xs font-medium text-teal-300">
              Prototype Insights
            </p>
            <h2 className="text-lg font-semibold leading-snug text-white">
              Ask questions about your family spending
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed">
              Review over-budget categories, largest expenses, and savings targets using local calculations on your sample data. Live Gemini AI analysis is not enabled in this prototype yet.
            </p>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#14B8A6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
            >
              Open Financial Assistant
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('family')}
              className="flex min-h-[40px] w-full items-center justify-center rounded-lg border border-white/20 px-4 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
            >
              View Family Summary
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
