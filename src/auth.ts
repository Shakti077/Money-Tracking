import {
  EmailAuthProvider,
  RecaptchaVerifier,
  linkWithCredential,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signOut,
  type ConfirmationResult,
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

export async function beginPhoneSignup(phone: string, recaptchaContainer: HTMLElement) {
  const { auth: currentAuth } = requireFirebase()
  const normalizedPhone = phone.replace(/[\s()-]/g, '')
  if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
    throw new Error('Enter a valid phone number in international format, including the country code (for example, +919876543210).')
  }

  const verifier = new RecaptchaVerifier(currentAuth, recaptchaContainer, { size: 'invisible' })
  try {
    const confirmation = await signInWithPhoneNumber(currentAuth, normalizedPhone, verifier)
    return { confirmation, verifier }
  } catch (error) {
    await verifier.clear()
    throw error
  }
}

export async function finishPhoneSignup(
  confirmation: ConfirmationResult,
  code: string,
  username: string,
  password: string,
) {
  const { firestore: currentFirestore, auth: currentAuth } = requireFirebase()
  const normalized = normalizeUsername(username)
  const credential = EmailAuthProvider.credential(usernameEmail(normalized), password)
  const result = await confirmation.confirm(code.trim())

  try {
    const linked = await linkWithCredential(result.user, credential)
    await setDoc(doc(currentFirestore, 'users', linked.user.uid, 'profile', 'account'), {
      username: normalized,
      phoneNumber: linked.user.phoneNumber,
      createdAt: new Date().toISOString(),
    })
    return linked.user
  } catch (error) {
    await signOut(currentAuth)
    throw error
  }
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
