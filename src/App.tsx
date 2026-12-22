import { useEffect, useMemo, useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import { AddTransactionModal } from './components/AddTransactionModal';
import { AssistantView } from './components/AssistantView';
import { DashboardView } from './components/DashboardView';
import { ExpenseAnalysisView } from './components/ExpenseAnalysisView';
import { FamilyOverviewView } from './components/FamilyOverviewView';
import { MonthlyBudgetView } from './components/MonthlyBudgetView';
import { Sidebar } from './components/Sidebar';
import { TransactionsView } from './components/TransactionsView';
import {
  computeCategoryBreakdown,
  computeFinanceSummary,
  financeDataService,
} from './services/dataAdapter';
import { normalizeTransaction } from './services/transactionService';
import {
  AppSection,
  BudgetItem,
  ExpenseCategory,
  Transaction,
  TransactionInput,
} from './types/finance';

const SECTION_META: Record<AppSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'December 2026 · Household finance snapshot',
  },
  transactions: {
    title: 'Transactions',
    subtitle: 'December 2026 · Income and expense ledger in Indian Rupees (₹)',
  },
  budget: {
    title: 'Monthly Budget',
    subtitle: 'December 2026 · Budget versus actual spending across 7 categories',
  },
  analysis: {
    title: 'Expense Analysis',
    subtitle: 'December 2026 · Category-wise distribution and payment mode trends',
  },
  assistant: {
    title: 'AI Financial Assistant',
    subtitle: 'December 2026 · Local rule-based insights (live Gemini not connected)',
  },
  family: {
    title: 'Family Overview',
    subtitle: 'December 2026 · Nair household spending summary and planned extensions',
  },
};

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    financeDataService.listTransactions()
  );
  const [budgets, setBudgets] = useState<BudgetItem[]>(() =>
    financeDataService.listBudgets()
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    financeDataService.saveBudgets(budgets);
  }, [budgets]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const summary = useMemo(
    () => computeFinanceSummary(transactions, budgets),
    [transactions, budgets]
  );

  const categories = useMemo(
    () => computeCategoryBreakdown(transactions, budgets),
    [transactions, budgets]
  );

  const handleAddTransaction = (newTxn: TransactionInput) => {
    const entry = financeDataService.createTransaction(newTxn);
    setTransactions(financeDataService.listTransactions());
    setNotice(`Added "${entry.description}" to transactions.`);
  };

  const handleOpenEditModal = (txn: Transaction) => {
    setEditingTransaction(txn);
    setAddModalOpen(true);
  };

  const handleUpdateTransaction = (updated: Transaction) => {
    const saved = financeDataService.updateTransaction(normalizeTransaction(updated));
    setTransactions(financeDataService.listTransactions());
    setNotice(`Updated "${saved.description}".`);
  };

  const handleCloseModal = () => {
    setAddModalOpen(false);
    setEditingTransaction(null);
  };

  const handleDeleteTransaction = (id: string) => {
    financeDataService.deleteTransaction(id);
    setTransactions(financeDataService.listTransactions());
    setNotice('Transaction removed.');
  };

  const handleUpdateBudget = (category: ExpenseCategory, amount: number) => {
    setBudgets((prev) =>
      prev.map((item) =>
        item.category === category ? { ...item, budget: amount } : item
      )
    );
    setNotice(`Updated monthly budget for ${category}.`);
  };

  const handleResetSampleData = () => {
    const fresh = financeDataService.resetSampleData();
    setTransactions(fresh.transactions);
    setBudgets(fresh.budgets);
    setNotice('Restored default sample data.');
  };

  const currentMeta = SECTION_META[activeSection];

  return (
    <div className="flex min-h-screen bg-[#F4F7FA] text-[#0F2942]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#0F2942] hover:bg-slate-100 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight text-[#0F2942] sm:text-xl">
                {currentMeta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingTransaction(null);
              setAddModalOpen(true);
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {notice && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-lg border border-[#0D9488]/30 bg-[#F0FDFA] px-4 py-2.5 text-xs font-medium text-[#0F766E]"
            >
              {notice}
            </div>
          )}

          {activeSection === 'dashboard' && (
            <DashboardView
              summary={summary}
              categories={categories}
              transactions={transactions}
              onNavigate={setActiveSection}
              onOpenAddModal={() => setAddModalOpen(true)}
            />
          )}

          {activeSection === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              onAddTransaction={handleAddTransaction}
              onEditTransaction={handleOpenEditModal}
              onDeleteTransaction={handleDeleteTransaction}
              onResetSampleData={handleResetSampleData}
            />
          )}

          {activeSection === 'budget' && (
            <MonthlyBudgetView
              summary={summary}
              categories={categories}
              onUpdateBudget={handleUpdateBudget}
            />
          )}

          {activeSection === 'analysis' && (
            <ExpenseAnalysisView
              summary={summary}
              categories={categories}
              transactions={transactions}
            />
          )}

          {activeSection === 'assistant' && (
            <AssistantView
              summary={summary}
              categories={categories}
              transactions={transactions}
            />
          )}

          {activeSection === 'family' && (
            <FamilyOverviewView
              summary={summary}
              transactions={transactions}
            />
          )}
        </main>
      </div>

      <AddTransactionModal
        open={addModalOpen}
        onClose={handleCloseModal}
        onAdd={handleAddTransaction}
        editingTransaction={editingTransaction}
        onUpdate={handleUpdateTransaction}
      />
    </div>
  );
}
