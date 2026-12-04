import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import { santaAuth, santaFirestore } from './firebase'
import type { SantaAssignment, SantaParticipant, SantaPublicSettings } from './types'

function requireFirestore() {
  if (!santaAuth?.currentUser || !santaFirestore) throw new Error('Sign in to access Secret Santa.')
  return { firestore: santaFirestore, uid: santaAuth.currentUser.uid }
}

export function subscribeToParticipant(uid: string, callback: (participant: SantaParticipant | null) => void, onError: (error: Error) => void): Unsubscribe {
  const { firestore } = requireFirestore()
  return onSnapshot(doc(firestore, 'secretSantaParticipants', uid), snapshot => {
    callback(snapshot.exists() ? { ...snapshot.data(), uid: snapshot.id } as SantaParticipant : null)
  }, onError)
}

export function subscribeToParticipants(callback: (participants: SantaParticipant[]) => void, onError: (error: Error) => void): Unsubscribe {
  const { firestore } = requireFirestore()
  return onSnapshot(query(collection(firestore, 'secretSantaParticipants'), orderBy('fullName')), snapshot => {
    callback(snapshot.docs.map(item => ({ ...item.data(), uid: item.id }) as SantaParticipant))
  }, onError)
}

export function subscribeToPublicSettings(callback: (settings: SantaPublicSettings | null) => void, onError: (error: Error) => void): Unsubscribe {
  const { firestore } = requireFirestore()
  return onSnapshot(doc(firestore, 'secretSantaSettings', 'public'), snapshot => {
    callback(snapshot.exists() ? snapshot.data() as SantaPublicSettings : null)
  }, onError)
}

export function subscribeToOwnAssignment(callback: (assignment: SantaAssignment | null) => void, onError: (error: Error) => void): Unsubscribe {
  const { firestore, uid } = requireFirestore()
  return onSnapshot(doc(firestore, 'secretSantaAssignments', uid), snapshot => {
    callback(snapshot.exists() ? snapshot.data() as SantaAssignment : null)
  }, onError)
}

export async function getParticipant(uid: string) {
  const { firestore } = requireFirestore()
  const snapshot = await getDoc(doc(firestore, 'secretSantaParticipants', uid))
  return snapshot.exists() ? { ...snapshot.data(), uid: snapshot.id } as SantaParticipant : null
}

export async function saveParticipantProfile(uid: string, fullName: string, wishlist: string[]) {
  const { firestore, uid: currentUid } = requireFirestore()
  if (uid !== currentUid) throw new Error('You can only update your own profile.')
  const normalizedName = fullName.trim()
  const normalizedWishlist = wishlist.map(item => item.trim()).filter(Boolean)
  if (normalizedName.length < 2 || normalizedName.length > 80) {
    throw new Error('Full name must be between 2 and 80 characters.')
  }
  if (normalizedWishlist.length > 20 || normalizedWishlist.some(item => item.length > 160)) {
    throw new Error('Add up to 20 wishlist items, each no longer than 160 characters.')
  }
  await updateDoc(doc(firestore, 'secretSantaParticipants', uid), {
    fullName: normalizedName,
    wishlist: normalizedWishlist,
    updatedAt: serverTimestamp(),
  })
}
