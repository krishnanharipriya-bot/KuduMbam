import { FormEvent, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SAMPLE_FAMILY_MEMBERS } from '../data/sampleData';
import {
  loadConfiguredSpreadsheetId,
  saveConfiguredSpreadsheetId,
} from '../services/dataAdapter';
import { SHEETS_TAB_NAME } from '../services/sheetsMapper';
import { FinanceSummary, Transaction } from '../types/finance';
import { formatINR } from '../utils/format';

interface FamilyOverviewViewProps {
  summary: FinanceSummary;
  transactions: Transaction[];
}

export function FamilyOverviewView({
  summary,
  transactions,
}: FamilyOverviewViewProps) {
  const [sheetInput, setSheetInput] = useState<string>(() =>
    loadConfiguredSpreadsheetId()
  );
  const [savedSheetId, setSavedSheetId] = useState<string>(() =>
    loadConfiguredSpreadsheetId()
  );
  const [sheetFeedback, setSheetFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleSaveSheetId = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = sheetInput.trim();
    if (!trimmed) {
      saveConfiguredSpreadsheetId('');
      setSavedSheetId('');
      setSheetFeedback({
        type: 'success',
        text: 'Spreadsheet ID cleared. KuduMbam continues using local browser storage.',
      });
      return;
    }

    const result = saveConfiguredSpreadsheetId(trimmed);
    if (!result) {
      setSheetFeedback({
        type: 'error',
        text: 'Enter a valid Google Spreadsheet ID or a https://docs.google.com/spreadsheets/d/... URL.',
      });
      return;
    }

    setSheetInput(result);
    setSavedSheetId(result);
    setSheetFeedback({
      type: 'success',
      text: `Saved Spreadsheet ID for the "${SHEETS_TAB_NAME}" tab. Live sync is not enabled yet.`,
    });
  };

  const handleClearSheetId = () => {
    saveConfiguredSpreadsheetId('');
    setSheetInput('');
    setSavedSheetId('');
    setSheetFeedback({
      type: 'success',
      text: 'Spreadsheet ID cleared. Local browser storage remains active.',
    });
  };

  const memberStats = SAMPLE_FAMILY_MEMBERS.map((member) => {
    const memberTxns = transactions.filter((t) => t.member === member.name);
    const income = memberTxns
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const expenses = memberTxns
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const shareOfExpenses =
      summary.totalExpenses > 0
        ? Math.round((expenses / summary.totalExpenses) * 1000) / 10
        : 0;

    return {
      ...member,
      income,
      expenses,
      transactionCount: memberTxns.length,
      shareOfExpenses,
    };
  });

  const chartData = memberStats.map((m) => ({
    name: m.name.split(' ')[0],
    Expenses: m.expenses,
    Income: m.income,
  }));

  return (
    <div className="space-y-6">
      {/* Household Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0">
          <p className="text-xs font-medium text-slate-500">Household</p>
          <p className="mt-1.5 text-xl font-semibold text-[#0F2942]">
            Nair Family
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {SAMPLE_FAMILY_MEMBERS.length} active members · Sample profile
          </p>
        </div>

        <div className="p-5 sm:border-b sm:border-l sm:border-slate-200 lg:border-b-0 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Combined Income</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2942] tabular-nums">
            {formatINR(summary.totalIncome)}
          </p>
          <p className="mt-1 text-xs text-slate-500">2 contributing earners</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Combined Expenses</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2942] tabular-nums">
            {formatINR(summary.totalExpenses)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {transactions.filter((t) => t.type === 'expense').length} total entries
          </p>
        </div>

        <div className="p-5 sm:border-l sm:border-slate-200 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500">Monthly Surplus</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F766E] tabular-nums">
            {formatINR(summary.remainingBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.savingsRate}% household savings rate
          </p>
        </div>
      </section>

      {/* Member Cards Grid */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {memberStats.map((member) => (
          <div
            key={member.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0F2942] text-sm font-semibold text-white"
                  aria-hidden="true"
                >
                  {member.initials}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#0F2942] truncate">
                    {member.name}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">{member.role}</p>
                </div>
              </div>
              <span className="font-mono text-xs font-medium text-slate-500 tabular-nums shrink-0">
                {member.transactionCount} entries
              </span>
            </div>

            <p className="mt-3 text-xs text-slate-600 leading-relaxed">
              {member.primaryResponsibility}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4">
              <div>
                <p className="text-[11px] font-medium text-slate-500">Income</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-[#0F766E] tabular-nums">
                  {formatINR(member.income)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Expenses</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-[#0F2942] tabular-nums">
                  {formatINR(member.expenses)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Spend Share</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-[#0F2942] tabular-nums">
                  {member.shareOfExpenses}%
                </p>
              </div>
            </div>
          </div>
        ))}
      </section>

      {/* Member Spending Chart + Future Integration Notes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h2 className="text-base font-semibold text-[#0F2942]">
            Household Cash Flow by Member
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Fixed bills such as rent and tuition appear under the paying member
          </p>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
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
                <Bar dataKey="Income" fill="#0D9488" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="Expenses" fill="#0F2942" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[#0F2942]">
            Planned Extensions
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Architecture is ready for future integrations
          </p>

          <dl className="mt-5 divide-y divide-slate-100 text-sm">
            <div className="py-3 first:pt-0">
              <dt className="font-medium text-[#0F2942]">Local Sample Storage</dt>
              <dd className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                Active now. Fictional household data stays inside your browser with instant recalculation and CSV export.
              </dd>
            </div>
            <div className="py-3">
              <dt className="font-medium text-[#0F2942]">Google Sheets Sync</dt>
              <dd className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                Not connected yet. Configured for the <span className="font-mono text-[#0F2942]">{SHEETS_TAB_NAME}</span> tab with 8 columns (ID, Date, Member, Type, Category, Description, Amount, Payment Mode). Monthly Budgets and Notes stay local only.
              </dd>

              <form onSubmit={handleSaveSheetId} className="mt-3 space-y-2">
                <label
                  htmlFor="sheet-id-input"
                  className="block text-[11px] font-medium text-slate-600"
                >
                  Spreadsheet ID or URL (non-secret identifier)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="sheet-id-input"
                    type="text"
                    value={sheetInput}
                    onChange={(e) => {
                      setSheetInput(e.target.value);
                      if (sheetFeedback) setSheetFeedback(null);
                    }}
                    placeholder="Paste Spreadsheet ID or Sheets URL"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-[#0F2942] placeholder:font-sans placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] shrink-0 rounded-lg bg-[#0F2942] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163A5C] whitespace-nowrap"
                  >
                    Save ID
                  </button>
                  {savedSheetId && (
                    <button
                      type="button"
                      onClick={handleClearSheetId}
                      className="min-h-[36px] shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {sheetFeedback && (
                  <p
                    role={sheetFeedback.type === 'error' ? 'alert' : 'status'}
                    className={`text-[11px] ${
                      sheetFeedback.type === 'error'
                        ? 'font-medium text-red-700'
                        : 'text-[#0F766E]'
                    }`}
                  >
                    {sheetFeedback.text}
                  </p>
                )}
              </form>
            </div>
            <div className="py-3 last:pb-0">
              <dt className="font-medium text-[#0F2942]">Gemini AI Insights</dt>
              <dd className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                Not connected yet. The assistant interface can be swapped to a secure server-side Gemini route when enabled.
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
