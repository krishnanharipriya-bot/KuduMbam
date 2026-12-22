import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CategoryBreakdown,
  ExpenseCategory,
  FinanceSummary,
} from '../types/finance';
import { formatINR } from '../utils/format';

interface MonthlyBudgetViewProps {
  summary: FinanceSummary;
  categories: CategoryBreakdown[];
  onUpdateBudget: (category: ExpenseCategory, amount: number) => void;
}

export function MonthlyBudgetView({
  summary,
  categories,
  onUpdateBudget,
}: MonthlyBudgetViewProps) {
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
  const [draftValue, setDraftValue] = useState('');

  const remainingBudget = summary.totalBudget - summary.totalExpenses;
  const overBudgetCount = categories.filter((c) => c.amount > c.budget).length;

  const startEdit = (category: ExpenseCategory, currentBudget: number) => {
    setEditingCategory(category);
    setDraftValue(String(currentBudget));
  };

  const commitEdit = (category: ExpenseCategory) => {
    const parsed = Number(draftValue);
    if (Number.isFinite(parsed) && parsed >= 0) {
      onUpdateBudget(category, Math.round(parsed));
    }
    setEditingCategory(null);
    setDraftValue('');
  };

  const cancelEdit = () => {
    setEditingCategory(null);
    setDraftValue('');
  };

  const chartData = categories.map((c) => ({
    category: c.category,
    Budget: c.budget,
    Actual: c.amount,
  }));

  return (
    <div className="space-y-6">
      {/* Budget Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Monthly Budget</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2942] tabular-nums">
            {formatINR(summary.totalBudget)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Planned across 7 categories
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Actual Spending</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2942] tabular-nums">
            {formatINR(summary.totalExpenses)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.budgetUtilization}% of monthly budget used
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Budget Headroom</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              remainingBudget >= 0 ? 'text-[#0F766E]' : 'text-amber-700'
            }`}
          >
            {remainingBudget >= 0
              ? formatINR(remainingBudget)
              : `−${formatINR(Math.abs(remainingBudget))}`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {overBudgetCount > 0
              ? `${overBudgetCount} ${overBudgetCount === 1 ? 'category' : 'categories'} over budget`
              : 'All categories within limit'}
          </p>
        </div>
      </section>

      {/* Budget vs Actual Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[#0F2942]">
            Budget vs Actual Spending
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Monthly comparison across Rent, Groceries, Education, Transport, Utilities, Shopping, and Other
          </p>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
              barGap={6}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="category"
                tick={{ fill: '#0F2942', fontSize: 12 }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value, name) => {
                  const raw = Array.isArray(value) ? value[0] : value;
                  const num = Number(raw ?? 0);
                  return [formatINR(num), String(name ?? '')];
                }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#0F2942',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
              <Bar dataKey="Budget" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="Actual" fill="#0F2942" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Editable Category Budget Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-[#0F2942]">
            Category Limits
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Select the edit icon on any category to adjust its monthly budget target
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-3">Category</th>
                <th className="px-3 py-3 text-right">Budget</th>
                <th className="px-3 py-3 text-right">Actual</th>
                <th className="px-3 py-3 text-right">Difference</th>
                <th className="px-4 py-3 w-44">Progress</th>
                <th className="py-3 pl-3 pr-6 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((item) => {
                const isEditing = editingCategory === item.category;
                const isOver = item.amount > item.budget;
                const isNear = !isOver && item.utilization >= 90;

                return (
                  <tr key={item.category} className="h-14 hover:bg-slate-50/80">
                    <td className="py-3 pl-6 pr-3 font-medium text-[#0F2942]">
                      {item.category}
                    </td>

                    <td className="px-3 py-3 text-right">
                      {isEditing ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <input
                            type="number"
                            min="0"
                            step="100"
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEdit(item.category);
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            aria-label={`Edit budget for ${item.category}`}
                            className="w-24 rounded-md border border-[#0D9488] px-2 py-1 text-right font-mono text-xs text-[#0F2942] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => commitEdit(item.category)}
                            aria-label={`Save ${item.category} budget`}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0D9488] text-white hover:bg-[#0F766E]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            aria-label="Cancel budget edit"
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-300 text-slate-500 hover:bg-slate-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-2">
                          <span className="font-mono text-[#0F2942] tabular-nums">
                            {formatINR(item.budget)}
                          </span>
                          <button
                            type="button"
                            onClick={() => startEdit(item.category, item.budget)}
                            aria-label={`Edit budget for ${item.category}`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-[#0F2942] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono font-medium text-[#0F2942] tabular-nums">
                      {formatINR(item.amount)}
                    </td>

                    <td
                      className={`px-3 py-3 text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap ${
                        item.variance < 0 ? 'text-amber-700' : 'text-[#0F766E]'
                      }`}
                    >
                      {item.variance >= 0
                        ? `${formatINR(item.variance)} left`
                        : `+${formatINR(Math.abs(item.variance))} over`}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              isOver
                                ? 'bg-amber-600'
                                : isNear
                                ? 'bg-[#1F4E78]'
                                : 'bg-[#0D9488]'
                            }`}
                            style={{ width: `${Math.min(100, item.utilization)}%` }}
                          />
                        </div>
                        <span className="w-10 text-right font-mono text-xs text-slate-500 tabular-nums">
                          {item.utilization}%
                        </span>
                      </div>
                    </td>

                    <td
                      className={`py-3 pl-3 pr-6 text-right text-xs font-medium whitespace-nowrap ${
                        isOver
                          ? 'text-amber-700'
                          : isNear
                          ? 'text-[#1F4E78]'
                          : 'text-[#0F766E]'
                      }`}
                    >
                      {item.status}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
