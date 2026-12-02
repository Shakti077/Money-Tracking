import { doc, writeBatch } from 'firebase/firestore'
import { auth, firestore } from './firebase'
import { defaultCategories } from './db'
import { userStore } from './store'
import type { Settings } from './types'

export async function ensureDefaults() {
  if (!auth?.currentUser || !firestore) throw new Error('Sign in before initializing account data.')
  const batch = writeBatch(firestore)
  for (const category of defaultCategories) {
    batch.set(doc(firestore, 'users', auth.currentUser.uid, 'categories', category.id), category, { merge: true })
  }
  await batch.commit()
  return userStore.getSettings()
}

export async function saveSettings(values: Partial<Settings>) {
  const current = await userStore.getSettings()
  await userStore.putSettings({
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
