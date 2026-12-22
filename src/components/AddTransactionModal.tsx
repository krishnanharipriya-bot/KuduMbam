import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_MODES,
  SAMPLE_FAMILY_MEMBERS,
} from '../data/sampleData';
import {
  PaymentMode,
  Transaction,
  TransactionCategory,
  TransactionInput,
  TransactionType,
} from '../types/finance';
import { getCurrentDateISO } from '../utils/format';

interface AddTransactionModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (transaction: TransactionInput) => void;
  editingTransaction?: Transaction | null;
  onUpdate?: (transaction: Transaction) => void;
}

export function AddTransactionModal({
  open,
  onClose,
  onAdd,
  editingTransaction = null,
  onUpdate,
}: AddTransactionModalProps) {
  const isEditing = Boolean(editingTransaction);
  const [type, setType] = useState<TransactionType>('expense');
  const [date, setDate] = useState<string>(getCurrentDateISO());
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<TransactionCategory>('Groceries');
  const [member, setMember] = useState<string>(SAMPLE_FAMILY_MEMBERS[0].name);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setDate(editingTransaction.date);
      setDescription(editingTransaction.description);
      setAmount(String(editingTransaction.amount));
      setCategory(editingTransaction.category);
      setMember(editingTransaction.member);
      setPaymentMode(editingTransaction.paymentMode);
      setNotes(editingTransaction.notes ?? '');
      setError('');
    } else {
      setType('expense');
      setDate(getCurrentDateISO());
      setDescription('');
      setAmount('');
      setCategory('Groceries');
      setMember(SAMPLE_FAMILY_MEMBERS[0].name);
      setPaymentMode('UPI');
      setNotes('');
      setError('');
    }
  }, [open, editingTransaction]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const nextList: TransactionCategory[] =
      nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!nextList.includes(category)) {
      setCategory(nextType === 'expense' ? 'Groceries' : 'Salary');
    }
    setError('');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const numericAmount = Number(amount);

    if (!description.trim()) {
      setError('Please enter a short description.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid amount greater than ₹0.');
      return;
    }

    const payload: TransactionInput = {
      date: date || getCurrentDateISO(),
      type,
      amount: Math.round(numericAmount),
      category,
      description: description.trim(),
      member,
      paymentMode,
      notes: notes.trim(),
    };

    if (editingTransaction && onUpdate) {
      onUpdate({
        ...payload,
        notes: payload.notes ?? '',
        id: editingTransaction.id,
      });
    } else {
      onAdd(payload);
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#091B2D]/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-transaction-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2
            id="add-transaction-title"
            className="text-lg font-semibold text-[#0F2942]"
          >
            {isEditing ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0F2942] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-600">
              Transaction Type
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                className={`min-h-[38px] rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  type === 'expense'
                    ? 'bg-white text-[#0F2942] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F2942]'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                className={`min-h-[38px] rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  type === 'income'
                    ? 'bg-white text-[#0F766E] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F2942]'
                }`}
              >
                Income
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="txn-amount"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Amount (₹)
              </label>
              <input
                id="txn-amount"
                type="number"
                min="1"
                step="1"
                required
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g. 2500"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-[#0F2942] tabular-nums focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
              />
            </div>

            <div>
              <label
                htmlFor="txn-date"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Date
              </label>
              <input
                id="txn-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="txn-desc"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Description
            </label>
            <input
              id="txn-desc"
              type="text"
              required
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                type === 'expense'
                  ? 'e.g. Monthly groceries or electricity bill'
                  : 'e.g. Consulting payment or bonus'
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="txn-category"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Category
              </label>
              <select
                id="txn-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="txn-member"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Family Member
              </label>
              <select
                id="txn-member"
                value={member}
                onChange={(e) => setMember(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
              >
                {SAMPLE_FAMILY_MEMBERS.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="txn-mode"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Payment Mode
              </label>
              <select
                id="txn-mode"
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
              >
                {PAYMENT_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="txn-notes"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Notes (optional)
            </label>
            <input
              id="txn-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional reference note"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F2942] focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20"
            />
          </div>

          {error && (
            <p className="text-sm font-medium text-red-700" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-[#0D9488] px-5 py-2 text-sm font-medium text-white hover:bg-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] whitespace-nowrap"
            >
              {isEditing ? 'Save Changes' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
