import {
  BudgetItem,
  ExpenseCategory,
  FamilyMember,
  IncomeCategory,
  PaymentMode,
  Transaction,
} from '../types/finance';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Rent',
  'Groceries',
  'Education',
  'Transport',
  'Utilities',
  'Shopping',
  'Other',
];

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'Salary',
  'Freelance',
  'Investment',
  'Other Income',
];

export const PAYMENT_MODES: PaymentMode[] = [
  'Bank',
  'UPI',
  'Cash',
  'Card',
];

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  Rent: '#0F2942',       // Deep Navy
  Groceries: '#0D9488',  // Primary Teal
  Education: '#1F4E78',  // Steel Navy
  Transport: '#2DD4BF',  // Light Teal
  Utilities: '#4F7FA8',  // Slate Blue
  Shopping: '#D97706',   // Amber highlight (over budget attention)
  Other: '#94A3B8',      // Cool Slate
};

export const SAMPLE_FAMILY_MEMBERS: FamilyMember[] = [
  {
    id: 'mem-arjun',
    name: 'Arjun Nair',
    role: 'Parent · Primary Earner',
    initials: 'AN',
    primaryResponsibility: 'Rent, tuition fees, utilities & core savings',
  },
  {
    id: 'mem-priya',
    name: 'Priya Nair',
    role: 'Parent · Consultant',
    initials: 'PN',
    primaryResponsibility: 'Groceries, household upkeep & family shopping',
  },
  {
    id: 'mem-rajesh',
    name: 'Rajesh Nair',
    role: 'Grandfather',
    initials: 'RN',
    primaryResponsibility: 'Fresh produce, LPG refills & pharmacy needs',
  },
  {
    id: 'mem-ananya',
    name: 'Ananya Nair',
    role: 'Daughter · Student',
    initials: 'AY',
    primaryResponsibility: 'Extracurricular classes & school supplies',
  },
];

export const SAMPLE_BUDGETS: BudgetItem[] = [
  { category: 'Rent', budget: 15000 },
  { category: 'Groceries', budget: 12500 },
  { category: 'Education', budget: 8500 },
  { category: 'Transport', budget: 6000 },
  { category: 'Utilities', budget: 4500 },
  { category: 'Shopping', budget: 5500 },
  { category: 'Other', budget: 8000 },
];

// December 2026 consistent sample dataset:
// Income: 62,000 + 18,000 = ₹80,000
// Expenses: Rent ₹15,000 + Groceries ₹12,000 + Education ₹8,000 +
//           Transport ₹5,000 + Utilities ₹4,000 + Shopping ₹7,000 + Other ₹9,000 = ₹60,000
// Remaining Balance: ₹20,000 | Savings Rate: 25%
export const SAMPLE_TRANSACTIONS: Transaction[] = [
  {
    id: 'txn-01',
    date: '2026-12-01',
    description: 'Monthly Salary Credit',
    category: 'Salary',
    type: 'income',
    amount: 62000,
    member: 'Arjun Nair',
    paymentMode: 'Bank',
    notes: 'Primary household income',
  },
  {
    id: 'txn-02',
    date: '2026-12-02',
    description: 'Apartment Monthly Rent',
    category: 'Rent',
    type: 'expense',
    amount: 15000,
    member: 'Arjun Nair',
    paymentMode: 'Bank',
    notes: '2BHK lease including maintenance',
  },
  {
    id: 'txn-03',
    date: '2026-12-03',
    description: 'Monthly Provisions & Rice',
    category: 'Groceries',
    type: 'expense',
    amount: 6500,
    member: 'Priya Nair',
    paymentMode: 'UPI',
    notes: 'Kirana store monthly order',
  },
  {
    id: 'txn-04',
    date: '2026-12-04',
    description: 'School Tuition Fee',
    category: 'Education',
    type: 'expense',
    amount: 6000,
    member: 'Arjun Nair',
    paymentMode: 'Bank',
    notes: 'Monthly term installment',
  },
  {
    id: 'txn-05',
    date: '2026-12-05',
    description: 'Design Consulting Retainer',
    category: 'Freelance',
    type: 'income',
    amount: 18000,
    member: 'Priya Nair',
    paymentMode: 'Bank',
    notes: 'Part-time studio assignment',
  },
  {
    id: 'txn-06',
    date: '2026-12-06',
    description: 'Fuel & Metro Pass',
    category: 'Transport',
    type: 'expense',
    amount: 3200,
    member: 'Arjun Nair',
    paymentMode: 'Card',
    notes: 'Daily commute expenses',
  },
  {
    id: 'txn-07',
    date: '2026-12-07',
    description: 'Electricity Bill',
    category: 'Utilities',
    type: 'expense',
    amount: 1900,
    member: 'Arjun Nair',
    paymentMode: 'UPI',
    notes: 'Monthly power consumption',
  },
  {
    id: 'txn-08',
    date: '2026-12-08',
    description: 'Winter Clothing & Shoes',
    category: 'Shopping',
    type: 'expense',
    amount: 4400,
    member: 'Priya Nair',
    paymentMode: 'Card',
    notes: 'Seasonal family apparel',
  },
  {
    id: 'txn-09',
    date: '2026-12-09',
    description: 'Fresh Vegetables & Dairy',
    category: 'Groceries',
    type: 'expense',
    amount: 3200,
    member: 'Rajesh Nair',
    paymentMode: 'Cash',
    notes: 'Local morning market',
  },
  {
    id: 'txn-10',
    date: '2026-12-10',
    description: 'Fiber Broadband & Mobile',
    category: 'Utilities',
    type: 'expense',
    amount: 1200,
    member: 'Priya Nair',
    paymentMode: 'UPI',
    notes: 'Home Wi-Fi and family plans',
  },
  {
    id: 'txn-11',
    date: '2026-12-11',
    description: 'Art & Sports Classes',
    category: 'Education',
    type: 'expense',
    amount: 2000,
    member: 'Ananya Nair',
    paymentMode: 'UPI',
    notes: 'Weekend coaching fee',
  },
  {
    id: 'txn-12',
    date: '2026-12-12',
    description: 'Pharmacy & Health Checkup',
    category: 'Other',
    type: 'expense',
    amount: 4800,
    member: 'Rajesh Nair',
    paymentMode: 'Cash',
    notes: 'Routine checkup and medicines',
  },
  {
    id: 'txn-13',
    date: '2026-12-13',
    description: 'LPG Cooking Gas Cylinder',
    category: 'Utilities',
    type: 'expense',
    amount: 900,
    member: 'Rajesh Nair',
    paymentMode: 'Cash',
    notes: 'Domestic refill',
  },
  {
    id: 'txn-14',
    date: '2026-12-14',
    description: 'Auto & Cab Rides',
    category: 'Transport',
    type: 'expense',
    amount: 1800,
    member: 'Priya Nair',
    paymentMode: 'UPI',
    notes: 'Errands and school pickups',
  },
  {
    id: 'txn-15',
    date: '2026-12-15',
    description: 'Supermarket Top-up',
    category: 'Groceries',
    type: 'expense',
    amount: 2300,
    member: 'Priya Nair',
    paymentMode: 'UPI',
    notes: 'Mid-month fruits & pantry items',
  },
  {
    id: 'txn-16',
    date: '2026-12-16',
    description: 'Household Kitchenware',
    category: 'Shopping',
    type: 'expense',
    amount: 2600,
    member: 'Arjun Nair',
    paymentMode: 'Card',
    notes: 'Cookware replacement',
  },
  {
    id: 'txn-17',
    date: '2026-12-17',
    description: 'Family Dinner & Festival Gifts',
    category: 'Other',
    type: 'expense',
    amount: 4200,
    member: 'Arjun Nair',
    paymentMode: 'UPI',
    notes: 'Weekend outing and family gifts',
  },
];
