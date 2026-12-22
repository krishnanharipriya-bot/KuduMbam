import { FormEvent, useMemo, useState } from 'react';
import { Download, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_MODES,
  SAMPLE_FAMILY_MEMBERS,
} from '../data/sampleData';
import { exportTransactionsCSV } from '../services/dataAdapter';
import {
  PaymentMode,
  Transaction,
  TransactionCategory,
  TransactionInput,
  TransactionType,
} from '../types/finance';
import { formatDateShort, formatINR, getCurrentDateISO } from '../utils/format';

interface TransactionsViewProps {
  transactions: Transaction[];
  onAddTransaction: (txn: TransactionInput) => void;
  onEditTransaction: (txn: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onResetSampleData: () => void;
}

export function TransactionsView({
  transactions,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onResetSampleData,
}: TransactionsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showInlineForm, setShowInlineForm] = useState(false);

  // Inline Add Transaction Form state
  const [formType, setFormType] = useState<TransactionType>('expense');
  const [formDate, setFormDate] = useState(getCurrentDateISO());
  const [formDesc, setFormDesc] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formCategory, setFormCategory] = useState<TransactionCategory>('Groceries');
  const [formMember, setFormMember] = useState(SAMPLE_FAMILY_MEMBERS[0].name);
  const [formMode, setFormMode] = useState<PaymentMode>('UPI');
  const [formError, setFormError] = useState('');

  const allCategories = useMemo(
    () => [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES],
    []
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...transactions]
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .filter((t) => {
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.member.toLowerCase().includes(q) ||
          t.paymentMode.toLowerCase().includes(q)
        );
      });
  }, [transactions, searchQuery, typeFilter, categoryFilter]);

  const filteredIncome = filteredTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const filteredExpense = filteredTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const handleFormTypeChange = (nextType: TransactionType) => {
    setFormType(nextType);
    setFormCategory(nextType === 'expense' ? 'Groceries' : 'Salary');
    setFormError('');
  };

  const handleInlineSubmit = (event: FormEvent) => {
    event.preventDefault();
    const numericAmount = Number(formAmount);
    if (!formDesc.trim()) {
      setFormError('Enter a description for the transaction.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Enter a valid amount greater than ₹0.');
      return;
    }

    onAddTransaction({
      date: formDate || getCurrentDateISO(),
      type: formType,
      amount: Math.round(numericAmount),
      category: formCategory,
      description: formDesc.trim(),
      member: formMember,
      paymentMode: formMode,
      notes: '',
    });

    setFormDesc('');
    setFormAmount('');
    setFormError('');
    setShowInlineForm(false);
  };

  const formCategories =
    formType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  return (
    <div className="space-y-6">
      {/* Toolbar + Inline Add Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[210px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search description, member, or mode..."
                aria-label="Search transactions"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-[#0F2942] placeholder:text-slate-400 focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['all', 'income', 'expense'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTypeFilter(tab)}
                  className={`min-h-[34px] rounded-md px-3 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    typeFilter === tab
                      ? 'bg-white text-[#0F2942] shadow-sm'
                      : 'text-slate-600 hover:text-[#0F2942]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0F2942] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
            >
              <option value="all">All categories</option>
              {allCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportTransactionsCSV(filteredTransactions)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-[#0F2942] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onResetSampleData}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0F2942] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Sample
            </button>
            <button
              type="button"
              onClick={() => setShowInlineForm((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              {showInlineForm ? 'Hide Form' : 'Quick Add'}
            </button>
          </div>
        </div>

        {/* Inline Add Transaction Form */}
        {showInlineForm && (
          <form
            onSubmit={handleInlineSubmit}
            className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-200 pt-5 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div>
              <label htmlFor="inline-type" className="mb-1 block text-xs font-medium text-slate-600">
                Type
              </label>
              <select
                id="inline-type"
                value={formType}
                onChange={(e) => handleFormTypeChange(e.target.value as TransactionType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="inline-desc" className="mb-1 block text-xs font-medium text-slate-600">
                Description
              </label>
              <input
                id="inline-desc"
                type="text"
                value={formDesc}
                onChange={(e) => {
                  setFormDesc(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="e.g. Milk & groceries"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="inline-amount" className="mb-1 block text-xs font-medium text-slate-600">
                Amount (₹)
              </label>
              <input
                id="inline-amount"
                type="number"
                min="1"
                step="1"
                value={formAmount}
                onChange={(e) => {
                  setFormAmount(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="1500"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-[#0F2942] tabular-nums focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="inline-category" className="mb-1 block text-xs font-medium text-slate-600">
                Category
              </label>
              <select
                id="inline-category"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as TransactionCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none"
              >
                {formCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inline-date" className="mb-1 block text-xs font-medium text-slate-600">
                Date
              </label>
              <input
                id="inline-date"
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-1 lg:col-span-2">
              <label htmlFor="inline-member" className="mb-1 block text-xs font-medium text-slate-600">
                Family Member
              </label>
              <select
                id="inline-member"
                value={formMember}
                onChange={(e) => setFormMember(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none"
              >
                {SAMPLE_FAMILY_MEMBERS.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-1 lg:col-span-2">
              <label htmlFor="inline-mode" className="mb-1 block text-xs font-medium text-slate-600">
                Payment Mode
              </label>
              <select
                id="inline-mode"
                value={formMode}
                onChange={(e) => setFormMode(e.target.value as PaymentMode)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-2">
              <button
                type="submit"
                className="min-h-[40px] flex-1 rounded-lg bg-[#0F2942] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A5C] whitespace-nowrap"
              >
                Add Entry
              </button>
              <button
                type="button"
                onClick={() => setShowInlineForm(false)}
                className="min-h-[40px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
              >
                Cancel
              </button>
            </div>

            {formError && (
              <p className="text-xs font-medium text-red-700 sm:col-span-2 lg:col-span-6">
                {formError}
              </p>
            )}
          </form>
        )}
      </section>

      {/* Filtered Summary Line */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-600">
        <span>
          Showing <strong className="font-semibold text-[#0F2942]">{filteredTransactions.length}</strong> of{' '}
          {transactions.length} transactions
        </span>
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
          <span>
            Income: <strong className="text-[#0F766E]">{formatINR(filteredIncome)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Expenses: <strong className="text-[#0F2942]">{formatINR(filteredExpense)}</strong>
          </span>
        </div>
      </div>

      {/* Transactions Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#0F2942]">
              No matching transactions found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your search or filter, or add a new transaction.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('all');
                setCategoryFilter('all');
              }}
              className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-[#0F2942] hover:bg-slate-50"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-3">Date</th>
                  <th className="px-3 py-3">Description</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Member</th>
                  <th className="px-3 py-3">Mode</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="py-3 pl-2 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((txn) => (
                  <tr key={txn.id} className="h-12 hover:bg-slate-50/80">
                    <td className="py-3 pl-6 pr-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateShort(txn.date)}
                    </td>
                    <td className="px-3 py-3 font-medium text-[#0F2942]">
                      <span>{txn.description}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {txn.category}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {txn.member}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {txn.paymentMode}
                    </td>
                    <td
                      className={`px-3 py-3 text-xs font-medium capitalize whitespace-nowrap ${
                        txn.type === 'income' ? 'text-[#0F766E]' : 'text-slate-600'
                      }`}
                    >
                      {txn.type}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        txn.type === 'income' ? 'text-[#0F766E]' : 'text-[#0F2942]'
                      }`}
                    >
                      {txn.type === 'income' ? '+' : '−'}
                      {formatINR(txn.amount)}
                    </td>
                    <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(txn)}
                          aria-label={`Edit ${txn.description}`}
                          title="Edit transaction"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-[#0F2942] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(txn.id)}
                          aria-label={`Delete ${txn.description}`}
                          title="Delete transaction"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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
