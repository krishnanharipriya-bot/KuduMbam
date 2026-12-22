import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PAYMENT_MODES } from '../data/sampleData';
import { CategoryBreakdown, FinanceSummary, Transaction } from '../types/finance';
import { formatINR } from '../utils/format';

interface ExpenseAnalysisViewProps {
  summary: FinanceSummary;
  categories: CategoryBreakdown[];
  transactions: Transaction[];
}

export function ExpenseAnalysisView({
  summary,
  categories,
  transactions,
}: ExpenseAnalysisViewProps) {
  const sortedCategories = [...categories].sort((a, b) => b.amount - a.amount);
  const nonZeroCategories = sortedCategories.filter((c) => c.amount > 0);

  const expenseTransactions = transactions.filter((t) => t.type === 'expense');
  const paymentModeData = PAYMENT_MODES.map((mode) => {
    const modeTxns = expenseTransactions.filter((t) => t.paymentMode === mode);
    const amount = modeTxns.reduce((sum, t) => sum + t.amount, 0);
    return {
      mode,
      amount,
      count: modeTxns.length,
    };
  }).sort((a, b) => b.amount - a.amount);

  const topCategory = sortedCategories[0];

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Analyzed Expenses</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2942] tabular-nums">
            {formatINR(summary.totalExpenses)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {expenseTransactions.length} transactions
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Largest Category</p>
          <p className="mt-1.5 text-2xl font-semibold text-[#0F2942]">
            {topCategory ? topCategory.category : '—'}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {topCategory
              ? `${formatINR(topCategory.amount)} (${topCategory.percentageOfExpenses}% share)`
              : 'No data'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Average Expense Entry</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2942] tabular-nums">
            {expenseTransactions.length > 0
              ? formatINR(summary.totalExpenses / expenseTransactions.length)
              : formatINR(0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Per logged household expense
          </p>
        </div>
      </section>

      {/* Pie Chart + Category Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[#0F2942]">
            Category-wise Distribution
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Hover over a slice to inspect exact spending and share
          </p>

          <div className="relative mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroCategories}
                  dataKey="amount"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={112}
                  paddingAngle={2}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                >
                  {nonZeroCategories.map((entry) => (
                    <Cell key={entry.category} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => {
                    const raw = Array.isArray(value) ? value[0] : value;
                    const num = Number(raw ?? 0);
                    const pct =
                      summary.totalExpenses > 0
                        ? ((num / summary.totalExpenses) * 100).toFixed(1)
                        : '0.0';
                    return [`${formatINR(num)} (${pct}%)`, String(name ?? '')];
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
              <span className="text-xs font-medium text-slate-500">
                Expenses
              </span>
              <span className="font-mono text-xl font-semibold text-[#0F2942] tabular-nums">
                {formatINR(summary.totalExpenses)}
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-100 pt-4 text-xs">
            {sortedCategories.map((cat) => (
              <div
                key={cat.category}
                className="flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2 text-slate-700 truncate">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{cat.category}</span>
                </span>
                <span className="font-mono text-slate-600 tabular-nums shrink-0">
                  {cat.percentageOfExpenses}%
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7 overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-[#0F2942]">
              Category Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Sorted from highest to lowest monthly spend
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-3">Category</th>
                  <th className="px-3 py-3 text-right">Entries</th>
                  <th className="px-3 py-3 text-right">Share</th>
                  <th className="px-3 py-3 text-right">Spent</th>
                  <th className="py-3 pl-3 pr-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedCategories.map((cat) => (
                  <tr key={cat.category} className="h-12 hover:bg-slate-50/80">
                    <td className="py-3 pl-6 pr-3">
                      <span className="flex items-center gap-2.5 font-medium text-[#0F2942]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        {cat.category}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {cat.transactionCount}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {cat.percentageOfExpenses}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-medium text-[#0F2942] tabular-nums">
                      {formatINR(cat.amount)}
                    </td>
                    <td
                      className={`py-3 pl-3 pr-6 text-right text-xs font-medium whitespace-nowrap ${
                        cat.status === 'Over budget'
                          ? 'text-amber-700'
                          : cat.status === 'Near limit'
                          ? 'text-[#1F4E78]'
                          : 'text-[#0F766E]'
                      }`}
                    >
                      {cat.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Payment Modes Breakdown */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[#0F2942]">
            Spending by Payment Mode
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Distribution across UPI, bank transfers, cards, and cash
          </p>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={paymentModeData}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis
                type="number"
                tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="mode"
                width={100}
                tick={{ fill: '#0F2942', fontSize: 12, fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value) => {
                  const raw = Array.isArray(value) ? value[0] : value;
                  const num = Number(raw ?? 0);
                  return [formatINR(num), 'Total spent'];
                }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#0F2942',
                }}
              />
              <Bar dataKey="amount" fill="#0D9488" radius={[0, 4, 4, 0]} barSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
