import { PAYMENT_MODES, SAMPLE_FAMILY_MEMBERS } from '../data/sampleData';
import {
  CategoryBreakdown,
  FinanceSummary,
  Transaction,
} from '../types/finance';
import { formatINR } from '../utils/format';

export interface AssistantContext {
  summary: FinanceSummary;
  categories: CategoryBreakdown[];
  transactions: Transaction[];
}

export interface AssistantService {
  mode: 'prototype-local' | 'gemini-live';
  ask(question: string, context: AssistantContext): Promise<string>;
}

const OTHER_MONTH_PATTERNS: Array<{ term: string; label: string }> = [
  { term: 'january', label: 'January' },
  { term: 'february', label: 'February' },
  { term: 'march', label: 'March' },
  { term: 'april', label: 'April' },
  { term: 'may ', label: 'May' },
  { term: 'june', label: 'June' },
  { term: 'july', label: 'July' },
  { term: 'august', label: 'August' },
  { term: 'september', label: 'September' },
  { term: 'october', label: 'October' },
  { term: 'november', label: 'November' },
  { term: 'last month', label: 'the previous month' },
  { term: 'next month', label: 'next month' },
  { term: 'last year', label: 'last year' },
  { term: '2025', label: '2025' },
  { term: '2027', label: '2027' },
  { term: 'yearly', label: 'full-year' },
  { term: 'annual', label: 'annual' },
];

const UNTRACKED_TOPICS = [
  'credit score',
  'cibil',
  'loan balance',
  'emi remaining',
  'mutual fund',
  'stock price',
  'nifty',
  'sensex',
  'net worth',
  'bank balance',
  'account balance',
  'ppf',
  'fixed deposit',
  'tax return',
  'itr',
  'gold rate',
  'insurance policy',
];

function getMonthLabelFromTransactions(transactions: Transaction[]): string {
  if (transactions.length === 0) return 'No dated records';
  const months = new Set(
    transactions
      .map((t) => t.date.slice(0, 7))
      .filter((m) => /^\d{4}-\d{2}$/.test(m))
  );
  if (months.size === 1) {
    const [year, month] = Array.from(months)[0].split('-').map(Number);
    const d = new Date(year, month - 1, 1);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }
  return Array.from(months).sort().join(', ');
}

function buildThreeSavingsSuggestions(
  summary: FinanceSummary,
  categories: CategoryBreakdown[]
): { lines: string[]; totalMonthlyImpact: number } {
  const overBudget = [...categories]
    .filter((c) => c.amount > c.budget)
    .sort((a, b) => b.amount - b.budget - (a.amount - a.budget));

  const byCategory = new Map<string, CategoryBreakdown>();
  categories.forEach((c) => byCategory.set(c.category, c));

  const suggestions: Array<{ title: string; detail: string; impact: number }> = [];

  // Suggestion 1 & 2: prioritize actual over-budget categories
  for (const cat of overBudget) {
    if (suggestions.length >= 2) break;
    const overage = cat.amount - cat.budget;
    const action =
      cat.category === 'Shopping'
        ? 'Pause non-essential purchases and wait 48 hours before impulse buys.'
        : cat.category === 'Other'
        ? 'Separate routine outings and gifts into a fixed weekly cap.'
        : cat.category === 'Groceries'
        ? 'Plan meals weekly and switch staples to bulk monthly kirana orders.'
        : cat.category === 'Transport'
        ? 'Bundle errands and prefer metro/bus passes for regular commutes.'
        : cat.category === 'Utilities'
        ? 'Shift heavy appliance use to off-peak hours and trim unused subscriptions.'
        : `Set a mid-month check-in before spending beyond ${formatINR(Math.round(cat.budget / 2))}.`;

    suggestions.push({
      title: `Bring ${cat.category} back within its ${formatINR(cat.budget)} budget`,
      detail: `Spent ${formatINR(cat.amount)} − Budget ${formatINR(cat.budget)} = ${formatINR(overage)} over limit. ${action}`,
      impact: overage,
    });
  }

  // Fill remaining slots up to 2 with practical flexible-category optimizations
  const flexibleCandidates: Array<{ name: string; pct: number; action: string }> = [
    {
      name: 'Groceries',
      pct: 0.1,
      action: 'Plan weekly menus and buy dry provisions in bulk to reduce top-up orders.',
    },
    {
      name: 'Shopping',
      pct: 0.15,
      action: 'Batch discretionary shopping into one planned list per month.',
    },
    {
      name: 'Other',
      pct: 0.15,
      action: 'Cap unplanned dining and miscellaneous outings at a fixed weekly allowance.',
    },
    {
      name: 'Transport',
      pct: 0.1,
      action: 'Replace short solo cab trips with shared errands or metro/public transit.',
    },
    {
      name: 'Utilities',
      pct: 0.1,
      action: 'Audit mobile/broadband plans and reduce standby electricity usage.',
    },
  ];

  for (const cand of flexibleCandidates) {
    if (suggestions.length >= 2) break;
    if (suggestions.some((s) => s.title.includes(cand.name))) continue;
    const cat = byCategory.get(cand.name);
    if (!cat || cat.amount <= 0) continue;
    const estSaving = Math.max(100, Math.round((cat.amount * cand.pct) / 50) * 50);
    suggestions.push({
      title: `Trim ${cat.category} spend by ~${Math.round(cand.pct * 100)}%`,
      detail: `${Math.round(cand.pct * 100)}% of ${formatINR(cat.amount)} ≈ ${formatINR(estSaving)}/month. ${cand.action}`,
      impact: estSaving,
    });
  }

  // Suggestion 3: practical surplus / savings automation tip using actual balance
  const target30 = Math.round(summary.totalIncome * 0.3);
  const gapTo30 = Math.max(0, target30 - summary.remainingBalance);
  const estimatedAfterFirstTwo = suggestions.reduce((sum, s) => sum + s.impact, 0);

  if (summary.remainingBalance > 0) {
    const autoSaveAmount = Math.max(
      1000,
      Math.round((summary.remainingBalance * 0.8) / 500) * 500
    );
    const cappedAutoSave = Math.min(summary.remainingBalance, autoSaveAmount);
    const annualCorpus = cappedAutoSave * 12;
    suggestions.push({
      title: `Automate a monthly savings transfer of ${formatINR(cappedAutoSave)}`,
      detail:
        gapTo30 > 0
          ? `Your surplus is ${formatINR(summary.remainingBalance)} (${summary.savingsRate}%). Moving ${formatINR(cappedAutoSave)} to an emergency fund or RD right after salary credit builds ${formatINR(annualCorpus)}/year. Closing the ${formatINR(gapTo30)} gap reaches a 30% savings rate (${formatINR(target30)}/month).`
          : `Your surplus is ${formatINR(summary.remainingBalance)} (${summary.savingsRate}%), already above 30%. Automating ${formatINR(cappedAutoSave)} on payday sets aside ${formatINR(annualCorpus)} over 12 months before discretionary spending starts.`,
      impact: 0,
    });
  } else {
    const deficit = Math.abs(summary.remainingBalance);
    const extraNeeded = Math.max(0, deficit - estimatedAfterFirstTwo);
    suggestions.push({
      title: `Eliminate the monthly deficit of ${formatINR(deficit)}`,
      detail:
        extraNeeded > 0
          ? `Expenses exceed income by ${formatINR(deficit)}. After the two trims above (${formatINR(estimatedAfterFirstTwo)}), look for another ${formatINR(extraNeeded)} in flexible spending to break even.`
          : `The two trims above (${formatINR(estimatedAfterFirstTwo)}) are enough to erase the ${formatINR(deficit)} shortfall and return to positive savings.`,
      impact: 0,
    });
  }

  return {
    lines: suggestions.map((s, idx) => `${idx + 1}. ${s.title}\n   ${s.detail}`),
    totalMonthlyImpact: estimatedAfterFirstTwo,
  };
}

/**
 * Local rule-based prototype assistant.
 * Uses real-time calculations over the latest transactions and budgets in state.
 * Gemini API is NOT connected; swap this implementation with a server-side
 * /api/assistant route when live AI integration is added later.
 */
export const localPrototypeAssistant: AssistantService = {
  mode: 'prototype-local',
  async ask(question: string, context: AssistantContext): Promise<string> {
    const q = question.toLowerCase().trim();
    const { summary, categories, transactions } = context;

    const periodLabel = getMonthLabelFromTransactions(transactions);
    const expenseTxns = transactions.filter((t) => t.type === 'expense');
    const incomeTxns = transactions.filter((t) => t.type === 'income');

    // 1. Live AI / Google Sheets integration status
    if (
      q.includes('gemini') ||
      q.includes('google sheet') ||
      q.includes('sheets') ||
      q.includes('api connected') ||
      q.includes('live ai')
    ) {
      return [
        `Integration status (Local rule-based prototype):`,
        `• Gemini API is NOT connected yet. All answers are generated locally using deterministic rules over your current transactions and budgets.`,
        `• Google Sheets is NOT connected yet. Data is stored locally in your browser via a modular data-service layer so Sheets sync can be added later without changing the UI.`,
      ].join('\n');
    }

    // 2. Check for untracked / unavailable external financial topics
    const matchedUntracked = UNTRACKED_TOPICS.find((topic) => q.includes(topic));
    if (matchedUntracked) {
      return [
        `I do not have data on "${matchedUntracked}" in this KuduMbam prototype.`,
        `Only your logged household income, expense transactions, payment modes, family members, and monthly category budgets are stored locally (${periodLabel}).`,
        `I will not invent figures for unavailable records.`,
      ].join('\n');
    }

    // 3. Check for requests covering other months/years without data
    const paddedQ = `${q} `;
    const matchedOtherPeriod = OTHER_MONTH_PATTERNS.find((p) =>
      paddedQ.includes(p.term)
    );
    if (matchedOtherPeriod && transactions.length > 0) {
      const hasMatchingDate =
        (matchedOtherPeriod.term === '2025' && transactions.some((t) => t.date.startsWith('2025'))) ||
        (matchedOtherPeriod.term === '2027' && transactions.some((t) => t.date.startsWith('2027')));

      if (!hasMatchingDate) {
        return [
          `I don't have transaction records for ${matchedOtherPeriod.label}, so I cannot calculate figures for that period.`,
          `Available local data covers: ${periodLabel} (${transactions.length} transactions — ${formatINR(summary.totalIncome)} income, ${formatINR(summary.totalExpenses)} expenses).`,
          `Ask about ${periodLabel} income, expenses, savings, categories, family members, or budget limits.`,
        ].join('\n');
      }
    }

    // 4. Empty dataset guard
    if (transactions.length === 0) {
      return [
        `There are currently no transactions recorded in KuduMbam, so I cannot calculate income, expense, or savings figures yet.`,
        `Add a transaction using the "Add Transaction" button (or reset sample data in Transactions) and ask again.`,
      ].join('\n');
    }

    const sortedCategories = [...categories].sort((a, b) => b.amount - a.amount);
    const largestCat = sortedCategories[0];
    const overBudget = categories.filter((c) => c.amount > c.budget);
    const nearLimit = categories.filter((c) => c.status === 'Near limit');
    const underBudget = categories.filter((c) => c.amount < c.budget);

    // Precompute family member aggregates
    const memberStats = SAMPLE_FAMILY_MEMBERS.map((member) => {
      const mTxns = transactions.filter((t) => t.member === member.name);
      const income = mTxns
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0);
      const expenses = mTxns
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0);
      const share =
        summary.totalExpenses > 0
          ? Math.round((expenses / summary.totalExpenses) * 1000) / 10
          : 0;
      return {
        ...member,
        income,
        expenses,
        share,
        count: mTxns.length,
        txns: mTxns,
      };
    });

    // Also detect any custom member names present in transactions
    const knownNames = new Set(SAMPLE_FAMILY_MEMBERS.map((m) => m.name.toLowerCase()));
    const extraMembers = Array.from(
      new Set(transactions.map((t) => t.member).filter((n) => !knownNames.has(n.toLowerCase())))
    );

    // Helper to build the complete 8-part monthly financial summary
    const buildCompleteMonthlySummary = (): string => {
      // 4. Income breakdown by family member
      const incomeByMember = new Map<string, number>();
      incomeTxns.forEach((t) => {
        incomeByMember.set(t.member, (incomeByMember.get(t.member) ?? 0) + t.amount);
      });
      const incomeMemberLines = Array.from(incomeByMember.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([name, amt]) => {
          const pct =
            summary.totalIncome > 0
              ? Math.round((amt / summary.totalIncome) * 1000) / 10
              : 0;
          return `• ${name}: ${formatINR(amt)} (${pct}% of income)`;
        });

      // 5. Expense breakdown by category (all categories, amount & % of total expenses)
      const expenseCategoryLines = sortedCategories.map(
        (c) =>
          `• ${c.category}: ${formatINR(c.amount)} (${c.percentageOfExpenses}% of expenses)`
      );

      // 6. Highest spending category
      const highestLine =
        expenseTxns.length === 0 || !largestCat || largestCat.amount === 0
          ? 'No expense transactions are available yet to identify a highest spending category.'
          : `${largestCat.category} — ${formatINR(largestCat.amount)} (${largestCat.percentageOfExpenses}% of total expenses)`;

      // 7. Categories over budget
      const overBudgetLines = overBudget.map(
        (c) =>
          `• ${c.category}: ${formatINR(c.amount)} spent vs ${formatINR(c.budget)} budget (+${formatINR(c.amount - c.budget)} over)`
      );

      // 8. Two practical savings recommendations from actual spending
      const { lines: allTips } = buildThreeSavingsSuggestions(summary, categories);
      const twoTips = allTips.slice(0, 2);

      // 3. Remaining balance & savings rate
      const savingsLine =
        summary.totalIncome > 0
          ? `Remaining Balance: ${formatINR(summary.totalIncome)} − ${formatINR(summary.totalExpenses)} = ${formatINR(summary.remainingBalance)}\nSavings Rate: (${formatINR(summary.remainingBalance)} ÷ ${formatINR(summary.totalIncome)}) × 100 = ${summary.savingsRate}%`
          : `Remaining Balance: ${formatINR(summary.remainingBalance)}\nSavings Rate: Unavailable (total income is ₹0, so savings rate cannot be calculated).`;

      return [
        `Complete Monthly Financial Summary — ${periodLabel} (Local rule-based insights)`,
        '',
        `1. Total Household Income: ${formatINR(summary.totalIncome)}${incomeTxns.length === 0 ? ' (no income entries recorded)' : ''}`,
        `2. Total Household Expenses: ${formatINR(summary.totalExpenses)}${expenseTxns.length === 0 ? ' (no expense entries recorded)' : ` (${summary.budgetUtilization}% of ${formatINR(summary.totalBudget)} total budget)`}`,
        `3. ${savingsLine}`,
        '',
        `4. Income Breakdown by Family Member:`,
        ...(incomeMemberLines.length > 0
          ? incomeMemberLines
          : ['• Unavailable — no income transactions recorded.']),
        '',
        `5. Expense Breakdown by Category:`,
        ...(expenseTxns.length > 0
          ? expenseCategoryLines
          : ['• Unavailable — no expense transactions recorded.']),
        '',
        `6. Highest Spending Category: ${highestLine}`,
        '',
        `7. Categories Over Budget:`,
        ...(overBudgetLines.length > 0
          ? overBudgetLines
          : ['• None — all categories are currently within their monthly budget limits.']),
        '',
        `8. Two Practical Savings Recommendations:`,
        ...(expenseTxns.length > 0
          ? twoTips
          : ['• Add expense transactions to receive spending-based savings recommendations.']),
      ].join('\n');
    };

    // 4b. Complete monthly financial summary (matched before narrower single-topic checks)
    const isSummaryRequest =
      q.includes('monthly summary') ||
      q.includes('financial summary') ||
      q.includes('complete summary') ||
      q.includes('full summary') ||
      q.includes('monthly report') ||
      q.includes('monthly overview') ||
      q.includes('monthly snapshot') ||
      (q.includes('summary') &&
        !q.includes('family-member') &&
        !q.includes('family summary') &&
        !q.includes('member summary'));

    if (isSummaryRequest) {
      return buildCompleteMonthlySummary();
    }

    // 5. Three practical savings suggestions (real calculations from current data)
    if (
      q.includes('tip') ||
      q.includes('suggestion') ||
      q.includes('suggest') ||
      q.includes('how can we save') ||
      q.includes('how to save') ||
      q.includes('save more') ||
      q.includes('reduce') ||
      q.includes('cut back') ||
      q.includes('trim') ||
      q.includes('advice') ||
      q.includes('recommend')
    ) {
      if (expenseTxns.length === 0) {
        return `No expense transactions are recorded yet for ${periodLabel}, so I cannot build expense-based savings suggestions without making up numbers.`;
      }
      const { lines, totalMonthlyImpact } = buildThreeSavingsSuggestions(summary, categories);
      const projectedExpenses = Math.max(0, summary.totalExpenses - totalMonthlyImpact);
      const projectedBalance = summary.totalIncome - projectedExpenses;
      const projectedRate =
        summary.totalIncome > 0
          ? Math.round((projectedBalance / summary.totalIncome) * 1000) / 10
          : 0;

      return [
        `3 practical savings suggestions based on your actual ${periodLabel} data:`,
        `Current position: ${formatINR(summary.totalIncome)} income − ${formatINR(summary.totalExpenses)} expenses = ${formatINR(summary.remainingBalance)} balance (${summary.savingsRate}% savings rate).`,
        '',
        ...lines,
        '',
        totalMonthlyImpact > 0
          ? `Estimated impact: trimming ${formatINR(totalMonthlyImpact)}/month lowers expenses to ${formatINR(projectedExpenses)}, raising remaining balance to ${formatINR(projectedBalance)}${summary.totalIncome > 0 ? ` (${projectedRate}% savings rate)` : ''}.`
          : '',
      ]
        .filter((line) => line !== undefined)
        .join('\n')
        .trim();
    }

    // 6. Specific family member query
    const matchedMember = memberStats.find((m) => {
      const firstName = m.name.split(' ')[0].toLowerCase();
      return q.includes(m.name.toLowerCase()) || new RegExp(`\\b${firstName}\\b`).test(q);
    });
    if (matchedMember) {
      if (matchedMember.count === 0) {
        return `${matchedMember.name} currently has no recorded transactions in ${periodLabel}.`;
      }
      const mExpTxns = matchedMember.txns.filter((t) => t.type === 'expense');
      const mCatTotals = new Map<string, number>();
      mExpTxns.forEach((t) =>
        mCatTotals.set(t.category, (mCatTotals.get(t.category) ?? 0) + t.amount)
      );
      const topCatLines = Array.from(mCatTotals.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([cat, amt]) => `• ${cat}: ${formatINR(amt)}`);

      return [
        `${matchedMember.name} — ${periodLabel} summary (${matchedMember.count} entries):`,
        `• Income recorded: ${formatINR(matchedMember.income)}`,
        `• Expenses recorded: ${formatINR(matchedMember.expenses)} (${matchedMember.share}% of ${formatINR(summary.totalExpenses)} total expenses)`,
        topCatLines.length > 0 ? `Expense breakdown:\n${topCatLines.join('\n')}` : `• No expense transactions recorded for ${matchedMember.name}.`,
      ].join('\n');
    }

    // 7. Specific category comparison (2+ categories) or single category lookup
    const matchedCategories = categories.filter((c) =>
      q.includes(c.category.toLowerCase())
    );
    if (matchedCategories.length >= 2) {
      const sorted = [...matchedCategories].sort((a, b) => b.amount - a.amount);
      const diff = sorted[0].amount - sorted[1].amount;
      const detailLines = sorted.map((c) => {
        const varianceLabel =
          c.variance >= 0
            ? `${formatINR(c.variance)} under budget`
            : `${formatINR(Math.abs(c.variance))} over budget`;
        return `• ${c.category}: ${formatINR(c.amount)} (${c.percentageOfExpenses}% share) | Budget: ${formatINR(c.budget)} (${varianceLabel})`;
      });
      return [
        `Category comparison for ${periodLabel}:`,
        ...detailLines,
        `Calculation: ${formatINR(sorted[0].amount)} − ${formatINR(sorted[1].amount)} = ${formatINR(diff)} difference (${sorted[0].category} is higher).`,
      ].join('\n');
    }

    if (matchedCategories.length === 1) {
      const cat = matchedCategories[0];
      const catEntries = expenseTxns
        .filter((t) => t.category === cat.category)
        .sort((a, b) => (a.date < b.date ? 1 : -1));
      const varianceLine =
        cat.variance >= 0
          ? `${formatINR(cat.budget)} − ${formatINR(cat.amount)} = ${formatINR(cat.variance)} remaining under budget`
          : `${formatINR(cat.amount)} − ${formatINR(cat.budget)} = ${formatINR(Math.abs(cat.variance))} over budget`;

      if (cat.transactionCount === 0) {
        return [
          `${cat.category} (${periodLabel}):`,
          `• Actual spent: ₹0 (no transactions recorded in this category yet)`,
          `• Monthly budget limit: ${formatINR(cat.budget)}`,
          `• Available headroom: ${formatINR(cat.budget)}`,
        ].join('\n');
      }

      const itemLines = catEntries.map(
        (t) => `• ${t.description} (${t.member}): ${formatINR(t.amount)}`
      );

      return [
        `${cat.category} breakdown for ${periodLabel}:`,
        `• Actual spent: ${formatINR(cat.amount)} (${cat.percentageOfExpenses}% of ${formatINR(summary.totalExpenses)} total expenses)`,
        `• Monthly budget: ${formatINR(cat.budget)} (${cat.utilization}% utilized · ${cat.status})`,
        `• Calculation: ${varianceLine}`,
        `Entries (${cat.transactionCount}):`,
        ...itemLines,
      ].join('\n');
    }

    // 8. Payment mode questions
    const matchedMode = PAYMENT_MODES.find((m) => q.includes(m.toLowerCase()));
    if (matchedMode || q.includes('payment mode') || q.includes('how did we pay')) {
      const modesToShow = matchedMode ? [matchedMode] : PAYMENT_MODES;
      const modeLines = modesToShow.map((mode) => {
        const txns = expenseTxns.filter((t) => t.paymentMode === mode);
        const amt = txns.reduce((s, t) => s + t.amount, 0);
        const pct =
          summary.totalExpenses > 0
            ? Math.round((amt / summary.totalExpenses) * 1000) / 10
            : 0;
        return `• ${mode}: ${formatINR(amt)} (${pct}% of expenses, ${txns.length} entries)`;
      });
      return [
        `Payment mode spending for ${periodLabel} (expenses only):`,
        ...modeLines,
      ].join('\n');
    }

    // 9. Budget limits / over-budget / variance
    if (
      q.includes('over budget') ||
      q.includes('exceed') ||
      q.includes('budget') ||
      q.includes('limit') ||
      q.includes('headroom') ||
      q.includes('variance') ||
      q.includes('on track') ||
      q.includes('near limit')
    ) {
      const totalVariance = summary.totalBudget - summary.totalExpenses;
      const totalCalcLine =
        totalVariance >= 0
          ? `${formatINR(summary.totalBudget)} − ${formatINR(summary.totalExpenses)} = ${formatINR(totalVariance)} net headroom`
          : `${formatINR(summary.totalExpenses)} − ${formatINR(summary.totalBudget)} = ${formatINR(Math.abs(totalVariance))} net over budget`;

      const overLines = overBudget.map(
        (c) =>
          `• ${c.category}: ${formatINR(c.amount)} vs ${formatINR(c.budget)} (+${formatINR(c.amount - c.budget)} over)`
      );
      const nearLines = nearLimit.map(
        (c) =>
          `• ${c.category}: ${formatINR(c.amount)} vs ${formatINR(c.budget)} (${formatINR(c.variance)} left)`
      );
      const underLines = underBudget
        .filter((c) => c.status === 'On track')
        .map(
          (c) =>
            `• ${c.category}: ${formatINR(c.amount)} vs ${formatINR(c.budget)} (${formatINR(c.variance)} left)`
        );

      return [
        `Budget limits overview for ${periodLabel}:`,
        `• Total Budget: ${formatINR(summary.totalBudget)} | Actual Spent: ${formatINR(summary.totalExpenses)} (${summary.budgetUtilization}% used)`,
        `• Calculation: ${totalCalcLine}`,
        overLines.length > 0
          ? `Over budget (${overBudget.length}):\n${overLines.join('\n')}`
          : `Over budget: None — all categories are within their limits.`,
        nearLines.length > 0 ? `Near limit (90–100%):\n${nearLines.join('\n')}` : '',
        underLines.length > 0 ? `On track:\n${underLines.join('\n')}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    }

    // 10. Monthly income questions
    if (
      q.includes('income') ||
      q.includes('earn') ||
      q.includes('salary') ||
      q.includes('freelance') ||
      q.includes('credit')
    ) {
      if (incomeTxns.length === 0) {
        return `No income transactions are recorded for ${periodLabel}, so I cannot report household earnings. Add an income entry to see calculations.`;
      }
      const incLines = incomeTxns
        .sort((a, b) => b.amount - a.amount)
        .map(
          (t) =>
            `• ${t.description} (${t.member}, ${t.category}): ${formatINR(t.amount)}`
        );
      return [
        `Monthly income for ${periodLabel}: ${formatINR(summary.totalIncome)}`,
        ...incLines,
        `Calculation: ${incomeTxns.map((t) => formatINR(t.amount)).join(' + ')} = ${formatINR(summary.totalIncome)}`,
        `Remaining after ${formatINR(summary.totalExpenses)} expenses: ${formatINR(summary.remainingBalance)} (${summary.savingsRate}% savings rate).`,
      ].join('\n');
    }

    // 11. Largest / highest / lowest expense
    if (
      q.includes('largest') ||
      q.includes('biggest') ||
      q.includes('highest') ||
      q.includes('most expensive') ||
      q.includes('top expense') ||
      q.includes('spend the most') ||
      q.includes('lowest') ||
      q.includes('smallest') ||
      q.includes('least')
    ) {
      if (expenseTxns.length === 0) {
        return `No expense transactions are recorded for ${periodLabel}, so there is no largest or smallest expense yet.`;
      }
      const askingLowest =
        q.includes('lowest') || q.includes('smallest') || q.includes('least');
      const ranked = [...categories].sort((a, b) =>
        askingLowest ? a.amount - b.amount : b.amount - a.amount
      );
      const top = ranked[0];
      const topThreeLines = ranked
        .slice(0, 3)
        .map(
          (c, i) =>
            `${i + 1}. ${c.category}: ${formatINR(c.amount)} (${c.percentageOfExpenses}% of ${formatINR(summary.totalExpenses)})`
        );
      const sortedEntries = [...expenseTxns].sort((a, b) =>
        askingLowest ? a.amount - b.amount : b.amount - a.amount
      );
      const entry = sortedEntries[0];

      return [
        `Your ${askingLowest ? 'lowest' : 'largest'} expense category in ${periodLabel} is ${top.category} at ${formatINR(top.amount)} (${top.percentageOfExpenses}% share).`,
        `${askingLowest ? 'Bottom' : 'Top'} 3 categories:`,
        ...topThreeLines,
        `${askingLowest ? 'Smallest' : 'Largest'} single transaction: ${entry.description} (${entry.category}, ${entry.member}) — ${formatINR(entry.amount)}.`,
      ].join('\n');
    }

    // 12. Family member overview
    if (
      q.includes('family') ||
      q.includes('member') ||
      q.includes('household') ||
      q.includes('who spent') ||
      q.includes('per person') ||
      q.includes('everyone')
    ) {
      const lines = memberStats
        .sort((a, b) => b.expenses - a.expenses)
        .map(
          (m) =>
            `• ${m.name}: ${formatINR(m.expenses)} spent (${m.share}% share) · ${formatINR(m.income)} income · ${m.count} ${m.count === 1 ? 'entry' : 'entries'}`
        );
      const extraLines = extraMembers.map((name) => {
        const txns = transactions.filter((t) => t.member === name);
        const exp = txns
          .filter((t) => t.type === 'expense')
          .reduce((s, t) => s + t.amount, 0);
        const inc = txns
          .filter((t) => t.type === 'income')
          .reduce((s, t) => s + t.amount, 0);
        const share =
          summary.totalExpenses > 0
            ? Math.round((exp / summary.totalExpenses) * 1000) / 10
            : 0;
        return `• ${name}: ${formatINR(exp)} spent (${share}% share) · ${formatINR(inc)} income · ${txns.length} ${txns.length === 1 ? 'entry' : 'entries'}`;
      });

      return [
        `Family-member summary for ${periodLabel} (Total expenses: ${formatINR(summary.totalExpenses)}):`,
        ...lines,
        ...extraLines,
        `Note: Shared fixed bills (like Rent and Tuition) appear under the paying member.`,
      ].join('\n');
    }

    // 13. Category-wise breakdown
    if (
      q.includes('category') ||
      q.includes('categories') ||
      q.includes('breakdown') ||
      q.includes('category-wise') ||
      q.includes('where did') ||
      q.includes('where is')
    ) {
      if (expenseTxns.length === 0) {
        return `No expense transactions are recorded for ${periodLabel} yet, so a category breakdown cannot be calculated.`;
      }
      const catLines = sortedCategories.map(
        (c) =>
          `• ${c.category}: ${formatINR(c.amount)} (${c.percentageOfExpenses}%) · Budget ${formatINR(c.budget)} · ${c.status}`
      );
      return [
        `Category-wise spending for ${periodLabel} (Total: ${formatINR(summary.totalExpenses)}):`,
        ...catLines,
      ].join('\n');
    }

    // 14. Total expenses query
    if (
      q.includes('expense') ||
      q.includes('spend') ||
      q.includes('spent') ||
      q.includes('outflow') ||
      q.includes('debit') ||
      q.includes('cost')
    ) {
      if (expenseTxns.length === 0) {
        return `No expense transactions are recorded for ${periodLabel}.`;
      }
      const avg = Math.round(summary.totalExpenses / expenseTxns.length);
      const topThree = sortedCategories
        .slice(0, 3)
        .map((c) => `• ${c.category}: ${formatINR(c.amount)} (${c.percentageOfExpenses}%)`);
      return [
        `Monthly expenses for ${periodLabel}: ${formatINR(summary.totalExpenses)} across ${expenseTxns.length} entries (avg ${formatINR(avg)} per entry).`,
        `Budget used: ${formatINR(summary.totalExpenses)} ÷ ${formatINR(summary.totalBudget)} = ${summary.budgetUtilization}%.`,
        `Top 3 categories:`,
        ...topThree,
        overBudget.length > 0
          ? `Attention: ${overBudget.map((c) => `${c.category} (+${formatINR(c.amount - c.budget)})`).join(', ')} exceeded budget.`
          : `All categories are within their budget limits.`,
      ].join('\n');
    }

    // 15. Savings / balance / savings rate
    if (
      q.includes('saving') ||
      q.includes('balance') ||
      q.includes('remaining') ||
      q.includes('leftover') ||
      q.includes('surplus') ||
      q.includes('rate') ||
      q.includes('how much left')
    ) {
      if (summary.totalIncome === 0) {
        return [
          `Savings rate cannot be calculated because total income for ${periodLabel} is ₹0.`,
          `Recorded expenses: ${formatINR(summary.totalExpenses)} | Remaining balance: ${formatINR(summary.remainingBalance)}.`,
        ].join('\n');
      }
      const target20 = Math.round(summary.totalIncome * 0.2);
      const target30 = Math.round(summary.totalIncome * 0.3);
      return [
        `Savings & balance calculation for ${periodLabel}:`,
        `• Remaining Balance: ${formatINR(summary.totalIncome)} − ${formatINR(summary.totalExpenses)} = ${formatINR(summary.remainingBalance)}`,
        `• Savings Rate: (${formatINR(summary.remainingBalance)} ÷ ${formatINR(summary.totalIncome)}) × 100 = ${summary.savingsRate}%`,
        `• 20% benchmark: ${formatINR(target20)} | 30% stretch target: ${formatINR(target30)}`,
        summary.remainingBalance >= target30
          ? `You are already ahead of the 30% savings benchmark.`
          : summary.remainingBalance >= target20
          ? `You are ahead of the 20% benchmark. Saving ${formatINR(target30 - summary.remainingBalance)} more reaches 30%.`
          : `Saving ${formatINR(target20 - summary.remainingBalance)} more would reach the 20% benchmark.`,
      ].join('\n');
    }

    // 16. General overview / greeting
    if (
      q.includes('overview') ||
      q.includes('snapshot') ||
      q.includes('report') ||
      q.includes('december') ||
      q.includes('status') ||
      /\b(hello|hi|hey|help)\b/.test(q)
    ) {
      return buildCompleteMonthlySummary();
    }

    // 17. Unknown / unsupported question — do NOT fabricate figures
    return [
      `I could not match that question to the household data currently available in KuduMbam (${periodLabel}), so I won't guess or make up figures.`,
      `You can ask about:`,
      `• Monthly income, expenses, remaining balance, or savings rate`,
      `• Specific categories (Rent, Groceries, Education, Transport, Utilities, Shopping, Other) or comparisons`,
      `• Family-member spending (Arjun, Priya, Rajesh, Ananya)`,
      `• Budget limits and over-budget categories`,
      `• "Give me 3 savings suggestions"`,
    ].join('\n');
  },
};

export const SUGGESTED_PROMPTS = [
  'Give me a monthly summary',
  'Give me 3 practical savings suggestions',
  'Which categories are over budget?',
  'Show category-wise spending breakdown',
  'Show family-member spending summary',
  'How much did we earn and save this month?',
];
