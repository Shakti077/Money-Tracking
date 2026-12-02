import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { auth, firestore } from './firebase'

const USERNAME_PATTERN = /^[a-zA-Z0-9._]{3,24}$/
const EMAIL_DOMAIN = 'accounts.spendsense.app'

function requireFirebase() {
  if (!auth || !firestore) throw new Error('Firebase is not configured. Follow the setup steps in README.md.')
  return { auth, firestore }
}

export function normalizeUsername(username: string) {
  const normalized = username.trim().toLowerCase()
  if (!USERNAME_PATTERN.test(normalized)) {
    throw new Error('Username must be 3–24 characters and use only letters, numbers, dots, or underscores.')
  }
  return normalized
}

function usernameEmail(username: string) {
  return `${normalizeUsername(username)}@${EMAIL_DOMAIN}`
}

export async function registerWithUsername(username: string, password: string) {
  const { firestore: currentFirestore, auth: currentAuth } = requireFirebase()
  const normalized = normalizeUsername(username)
  if (password.length < 8) throw new Error('Use a password with at least 8 characters.')

  const credential = await createUserWithEmailAndPassword(currentAuth, usernameEmail(normalized), password)
  try {
    await setDoc(doc(currentFirestore, 'users', credential.user.uid, 'profile', 'account'), {
      username: normalized,
      createdAt: new Date().toISOString(),
    })
  } catch (error) {
    await signOut(currentAuth)
    throw error
  }
  return credential.user
}

export async function loginWithUsername(username: string, password: string) {
  const { auth: currentAuth } = requireFirebase()
  return (await signInWithEmailAndPassword(currentAuth, usernameEmail(username), password)).user
}

export async function logout() {
  const { auth: currentAuth } = requireFirebase()
  await signOut(currentAuth)
}

export function subscribeToAuth(callback: (user: User | null) => void, onError: (error: Error) => void) {
  const { auth: currentAuth } = requireFirebase()
  return onAuthStateChanged(currentAuth, callback, onError)
}
