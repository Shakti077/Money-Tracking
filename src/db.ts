import Dexie, { type EntityTable } from 'dexie'
import type { Bill, Budget, Category, SavingsGoal, Settings, Transaction } from './types'

export class SpendSenseDB extends Dexie {
  transactions!: EntityTable<Transaction, 'id'>
  categories!: EntityTable<Category, 'id'>
  budgets!: EntityTable<Budget, 'id'>
  savingsGoals!: EntityTable<SavingsGoal, 'id'>
  bills!: EntityTable<Bill, 'id'>
  settings!: EntityTable<Settings, 'id'>

  constructor() {
    super('SpendSenseDB')
    this.version(1).stores({
      transactions: 'id, type, categoryId, date, paymentMethod',
      categories: 'id, type, name',
      budgets: 'id, categoryId, period',
      savingsGoals: 'id, targetDate',
      bills: 'id, dueDate, status',
      settings: 'id',
    })
  }
}

export const db = new SpendSenseDB()

export const defaultCategories: Category[] = [
  { id: 'food', name: 'Food & Dining', type: 'expense', color: '#22d3ee', icon: 'utensils' },
  { id: 'groceries', name: 'Groceries', type: 'expense', color: '#34d399', icon: 'shopping-basket' },
  { id: 'shopping', name: 'Shopping', type: 'expense', color: '#a78bfa', icon: 'shopping-bag' },
  { id: 'transport', name: 'Transportation', type: 'expense', color: '#60a5fa', icon: 'car' },
  { id: 'rent', name: 'Rent', type: 'expense', color: '#f59e0b', icon: 'house' },
  { id: 'utilities', name: 'Utilities', type: 'expense', color: '#fb7185', icon: 'zap' },
  { id: 'health', name: 'Healthcare', type: 'expense', color: '#2dd4bf', icon: 'heart-pulse' },
  { id: 'entertainment', name: 'Entertainment', type: 'expense', color: '#c084fc', icon: 'gamepad-2' },
  { id: 'travel', name: 'Travel', type: 'expense', color: '#38bdf8', icon: 'plane' },
  { id: 'education', name: 'Education', type: 'expense', color: '#818cf8', icon: 'graduation-cap' },
  { id: 'personal', name: 'Personal Care', type: 'expense', color: '#f472b6', icon: 'sparkles' },
  { id: 'subscriptions', name: 'Subscriptions', type: 'expense', color: '#94a3b8', icon: 'repeat' },
  { id: 'family', name: 'Family', type: 'expense', color: '#fb923c', icon: 'users' },
  { id: 'emi', name: 'EMI', type: 'expense', color: '#f97316', icon: 'landmark' },
  { id: 'credit-card-bill', name: 'Credit Card Bill', type: 'expense', color: '#ec4899', icon: 'credit-card' },
  { id: 'other', name: 'Other', type: 'expense', color: '#64748b', icon: 'ellipsis' },
  { id: 'salary', name: 'Salary', type: 'income', color: '#34d399', icon: 'briefcase' },
  { id: 'freelance', name: 'Freelance', type: 'income', color: '#22d3ee', icon: 'laptop' },
  { id: 'business', name: 'Business', type: 'income', color: '#60a5fa', icon: 'store' },
  { id: 'investment', name: 'Investment Income', type: 'income', color: '#a78bfa', icon: 'trending-up' },
  { id: 'gift', name: 'Gift', type: 'income', color: '#f472b6', icon: 'gift' },
  { id: 'other-income', name: 'Other Income', type: 'income', color: '#94a3b8', icon: 'plus-circle' },
]
