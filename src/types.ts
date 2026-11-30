export type TransactionType = 'expense' | 'income'

export interface Category {
  id: string
  name: string
  type: TransactionType
  color: string
  icon: string
  custom?: boolean
}

export interface Transaction {
  id: string
  type: TransactionType
  amount: number
  categoryId: string
  description: string
  date: string
  paymentMethod: string
  merchant?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface Budget {
  id: string
  categoryId: string
  amount: number
  period: 'monthly' | 'weekly'
  startDate: string
  endDate?: string
}

export interface SavingsGoal {
  id: string
  name: string
  targetAmount: number
  currentAmount: number
  targetDate: string
  createdAt: string
}

export interface Bill {
  id: string
  name: string
  amount: number
  dueDate: string
  recurrence: 'once' | 'monthly' | 'weekly' | 'yearly'
  categoryId: string
  status: 'upcoming' | 'paid'
}

export interface Settings {
  id: 'settings'
  startingBalance: number
  monthlyIncome: number
  monthlySavingsTarget: number
  monthlyBudget: number
  minimumBalanceReserve: number
  currency: string
  theme: 'dark' | 'light'
  warning70: number
  warning85: number
  warning100: number
  dateFormat: string
}
