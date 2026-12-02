import { useEffect, useState } from 'react'
import { collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, setDoc, updateDoc, writeBatch, type DocumentReference } from 'firebase/firestore'
import { auth, firestore } from './firebase'
import type { Bill, Budget, Category, SavingsGoal, Settings, Transaction } from './types'

export type UserCollection = 'transactions' | 'categories' | 'budgets' | 'savingsGoals' | 'bills'
type RecordWithId = { id: string }

function userCollection(name: UserCollection) {
  if (!auth?.currentUser || !firestore) throw new Error('You must be signed in to access your financial records.')
  return collection(firestore, 'users', auth.currentUser.uid, name)
}

function settingsDocument() {
  if (!auth?.currentUser || !firestore) throw new Error('You must be signed in to access your financial records.')
  return doc(firestore, 'users', auth.currentUser.uid, 'settings', 'settings')
}

export function useUserCollection<T extends RecordWithId>(name: UserCollection) {
  const [state, setState] = useState<{ uid?: string; records: T[]; loading: boolean; error: Error | null }>({
    records: [],
    loading: true,
    error: null,
  })
  const uid = auth?.currentUser?.uid

  useEffect(() => {
    if (!uid || !firestore) return
    return onSnapshot(userCollection(name), snapshot => {
      setState({ uid, records: snapshot.docs.map(item => ({ ...item.data(), id: item.id }) as T), loading: false, error: null })
    }, reason => {
      setState({ uid, records: [], loading: false, error: reason })
    })
  }, [name, uid])

  const currentUserState = state.uid === uid
  return {
    records: currentUserState ? state.records : [],
    loading: Boolean(uid) && (!currentUserState || state.loading),
    error: currentUserState ? state.error : null,
  }
}

export function useUserSettings() {
  const [state, setState] = useState<{ uid?: string; settings?: Settings; loading: boolean; error: Error | null }>({
    loading: true,
    error: null,
  })
  const uid = auth?.currentUser?.uid

  useEffect(() => {
    if (!uid || !firestore) return
    return onSnapshot(settingsDocument(), snapshot => {
      setState({ uid, settings: snapshot.exists() ? snapshot.data() as Settings : undefined, loading: false, error: null })
    }, reason => {
      setState({ uid, loading: false, error: reason })
    })
  }, [uid])

  const currentUserState = state.uid === uid
  return {
    settings: currentUserState ? state.settings : undefined,
    loading: Boolean(uid) && (!currentUserState || state.loading),
    error: currentUserState ? state.error : null,
  }
}

export const userStore = {
  async all<T extends RecordWithId>(name: UserCollection): Promise<T[]> {
    const snapshot = await getDocs(userCollection(name))
    return snapshot.docs.map(item => ({ ...item.data(), id: item.id }) as T)
  },
  async add<T extends RecordWithId>(name: UserCollection, value: T) {
    await setDoc(doc(userCollection(name), value.id), value)
  },
  async put<T extends RecordWithId>(name: UserCollection, value: T) {
    await setDoc(doc(userCollection(name), value.id), value)
  },
  async update(name: UserCollection, id: string, patch: object) {
    await updateDoc(doc(userCollection(name), id), patch)
  },
  async delete(name: UserCollection, id: string) {
    await deleteDoc(doc(userCollection(name), id))
  },
  async clear(name: UserCollection) {
    const snapshots = await getDocs(userCollection(name))
    if (!firestore) throw new Error('Firebase is not configured.')
    for (let offset = 0; offset < snapshots.docs.length; offset += 450) {
      const batch = writeBatch(firestore)
      snapshots.docs.slice(offset, offset + 450).forEach(snapshot => batch.delete(snapshot.ref))
      await batch.commit()
    }
  },
  async getSettings() {
    const snapshot = await getDoc(settingsDocument())
    return snapshot.exists() ? snapshot.data() as Settings : undefined
  },
  async putSettings(value: Settings) {
    await setDoc(settingsDocument(), value)
  },
  async deleteSettings() {
    await deleteDoc(settingsDocument())
  },
  async importBackup(data: {
    settings?: Settings[]
    transactions?: Transaction[]
    categories?: Category[]
    budgets?: Budget[]
    goals?: SavingsGoal[]
    bills?: Bill[]
  }) {
    if (!firestore) throw new Error('Firebase is not configured.')
    const entries: [UserCollection, RecordWithId[]][] = [
      ['transactions', data.transactions ?? []],
      ['categories', data.categories ?? []],
      ['budgets', data.budgets ?? []],
      ['savingsGoals', data.goals ?? []],
      ['bills', data.bills ?? []],
    ]
    const operations: { reference: DocumentReference; value: RecordWithId }[] = []
    for (const [name, records] of entries) {
      for (const record of records) operations.push({ reference: doc(userCollection(name), record.id), value: record })
    }
    if (data.settings?.[0]) operations.push({ reference: settingsDocument(), value: data.settings[0] })
    for (let offset = 0; offset < operations.length; offset += 450) {
      const batch = writeBatch(firestore)
      operations.slice(offset, offset + 450).forEach(operation => batch.set(operation.reference, operation.value))
      await batch.commit()
    }
  },
}
