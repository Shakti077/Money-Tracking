import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth'
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { santaAuth, santaFirestore } from './firebase'
import type { SantaParticipant } from './types'

const EMPLOYEE_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,31}$/
const EMPLOYEE_EMAIL_DOMAIN = 'secret-santa.accounts.spendsense.app'

function requireServices() {
  if (!santaAuth || !santaFirestore) throw new Error('Secret Santa Firebase is not configured.')
  return { auth: santaAuth, firestore: santaFirestore }
}

export function normalizeEmployeeId(employeeId: string) {
  const normalized = employeeId.trim().toLowerCase()
  if (!EMPLOYEE_ID_PATTERN.test(normalized)) {
    throw new Error('Employee ID must be 2–32 letters or numbers; dots, underscores, and hyphens are also allowed.')
  }
  return normalized
}

function employeeLoginEmail(employeeId: string) {
  return `${normalizeEmployeeId(employeeId)}@${EMPLOYEE_EMAIL_DOMAIN}`
}

export async function registerParticipant(
  employeeId: string,
  fullName: string,
  password: string,
  confirmPassword: string,
) {
  const { auth, firestore } = requireServices()
  const normalizedId = normalizeEmployeeId(employeeId)
  const normalizedName = fullName.trim()
  if (normalizedName.length < 2 || normalizedName.length > 80) {
    throw new Error('Full name must be between 2 and 80 characters.')
  }
  if (password.length < 8) throw new Error('Use a password with at least 8 characters.')
  if (password !== confirmPassword) throw new Error('Passwords do not match.')

  const credential = await createUserWithEmailAndPassword(auth, employeeLoginEmail(normalizedId), password)
  const participant: SantaParticipant = {
    uid: credential.user.uid,
    employeeId: normalizedId,
    fullName: normalizedName,
    wishlist: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
  const batch = writeBatch(firestore)
  batch.set(doc(firestore, 'secretSantaEmployeeIds', normalizedId), {
    uid: credential.user.uid,
    employeeId: normalizedId,
    createdAt: serverTimestamp(),
  })
  batch.set(doc(firestore, 'secretSantaParticipants', credential.user.uid), participant)

  try {
    await batch.commit()
  } catch (error) {
    try {
      await deleteUser(credential.user)
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        'Participant registration failed, and the new account could not be removed. Contact the organizer before trying again.',
      )
    }
    throw error
  }
  return credential.user
}

export async function loginParticipant(employeeId: string, password: string) {
  const { auth } = requireServices()
  return (await signInWithEmailAndPassword(auth, employeeLoginEmail(employeeId), password)).user
}

export async function logoutParticipant() {
  const { auth } = requireServices()
  await signOut(auth)
}

export function subscribeToSantaAuth(callback: (user: User | null) => void, onError: (error: Error) => void) {
  const { auth } = requireServices()
  return onAuthStateChanged(auth, callback, onError)
}
