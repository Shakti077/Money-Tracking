import { db, defaultCategories } from './db'
import type { Settings } from './types'

export async function ensureDefaults() {
  await db.categories.bulkPut(defaultCategories)
  return db.settings.get('settings')
}

export async function saveSettings(values: Partial<Settings>) {
  const current = await db.settings.get('settings')
  await db.settings.put({
    id: 'settings',
    startingBalance: 0,
    monthlyIncome: 0,
    monthlySavingsTarget: 0,
    monthlyBudget: 0,
    minimumBalanceReserve: 0,
    currency: 'INR',
    theme: 'dark',
    warning70: 70,
    warning85: 85,
    warning100: 100,
    dateFormat: 'DD MMM YYYY',
    ...current,
    ...values,
  })
}
