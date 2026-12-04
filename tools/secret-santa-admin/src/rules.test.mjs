import { readFile } from 'node:fs/promises'
import { after, before, beforeEach, test } from 'node:test'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'

const employeeEmailDomain = 'secret-santa.accounts.spendsense.app'
const rules = await readFile(new URL('../../../firestore.rules', import.meta.url), 'utf8')
let testEnvironment

before(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId: 'demo-secret-santa',
    firestore: { rules },
  })
})

beforeEach(async () => {
  await testEnvironment.clearFirestore()
})

after(async () => {
  if (testEnvironment) await testEnvironment.cleanup()
})

function userDatabase(uid, employeeId) {
  return testEnvironment.authenticatedContext(uid, {
    email: `${employeeId}@${employeeEmailDomain}`,
  }).firestore()
}

async function register(uid, employeeId) {
  const firestore = userDatabase(uid, employeeId)
  const batch = writeBatch(firestore)
  batch.set(doc(firestore, 'secretSantaEmployeeIds', employeeId), {
    uid,
    employeeId,
    createdAt: serverTimestamp(),
  })
  batch.set(doc(firestore, 'secretSantaParticipants', uid), {
    employeeId,
    fullName: 'Test Participant',
    wishlist: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

test('allows atomic participant registration and owner profile edits', async () => {
  await assertSucceeds(register('participant-1', 'employee-1'))
  const firestore = userDatabase('participant-1', 'employee-1')
  await assertSucceeds(updateDoc(doc(firestore, 'secretSantaParticipants', 'participant-1'), {
    fullName: 'Updated Participant',
    wishlist: ['A book', 'Coffee'],
    updatedAt: serverTimestamp(),
  }))
})

test('prevents duplicate Employee IDs and invalid wishlist items', async () => {
  await register('participant-1', 'employee-1')
  await assertFails(register('participant-2', 'employee-1'))

  const firestore = userDatabase('participant-1', 'employee-1')
  await assertFails(updateDoc(doc(firestore, 'secretSantaParticipants', 'participant-1'), {
    wishlist: ['Valid wish', { private: 'invalid' }],
    updatedAt: serverTimestamp(),
  }))
  await assertFails(updateDoc(doc(firestore, 'secretSantaParticipants', 'participant-1'), {
    wishlist: ['x'.repeat(161)],
    updatedAt: serverTimestamp(),
  }))
})

test('closes registration after the draw and protects assignment documents', async () => {
  await testEnvironment.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'secretSantaSettings', 'public'), {
      assignmentStatus: 'generated',
    })
    await setDoc(doc(context.firestore(), 'secretSantaAssignments', 'participant-1'), {
      recipientUid: 'participant-2',
      createdAt: new Date(),
    })
  })

  await assertFails(register('participant-3', 'employee-3'))
  const ownerDb = userDatabase('participant-1', 'employee-1')
  const otherDb = userDatabase('participant-2', 'employee-2')
  await assertSucceeds(getDoc(doc(ownerDb, 'secretSantaAssignments', 'participant-1')))
  await assertFails(getDoc(doc(otherDb, 'secretSantaAssignments', 'participant-1')))
  await assertFails(getDocs(collection(ownerDb, 'secretSantaAssignments')))
  await assertFails(setDoc(doc(ownerDb, 'secretSantaAssignments', 'participant-1'), {
    recipientUid: 'participant-3',
  }))
})

test('does not expose the Employee ID-to-UID index to participants', async () => {
  await register('participant-1', 'employee-1')
  const firestore = userDatabase('participant-1', 'employee-1')
  await assertFails(getDoc(doc(firestore, 'secretSantaEmployeeIds', 'employee-1')))
  await assertSucceeds(getDocs(collection(firestore, 'secretSantaParticipants')))
})
