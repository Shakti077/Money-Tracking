import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { createDerangement } from './assignments.mjs'
import { promptNewPassword } from './password-prompt.mjs'

const employeeEmailDomain = 'secret-santa.accounts.spendsense.app'
const employeeIdPattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,31}$/

function usage() {
  return [
    'Usage:',
    '  npm run admin -- --project <firebase-project-id> grant-admin <employee-id>',
    '  npm run admin -- --project <firebase-project-id> generate <admin-employee-id>',
    '  npm run admin -- --project <firebase-project-id> reset-password <admin-employee-id> <employee-id>',
    '',
    'Authenticate this trusted computer with Firebase Admin credentials before running a command.',
  ].join('\n')
}

function normalizeEmployeeId(value) {
  const normalized = value.trim().toLowerCase()
  if (!employeeIdPattern.test(normalized)) throw new Error('The Employee ID format is invalid.')
  return normalized
}

function parseArgs(args) {
  const projectFlag = args.indexOf('--project')
  if (projectFlag < 0 || !args[projectFlag + 1]) throw new Error(usage())
  const projectId = args[projectFlag + 1]
  const commandArgs = args.filter((_, index) => index !== projectFlag && index !== projectFlag + 1)
  const [command, employeeId, targetEmployeeId] = commandArgs
  if (command === 'reset-password' && commandArgs.length === 3 && employeeId && targetEmployeeId) {
    return {
      projectId,
      command,
      employeeId: normalizeEmployeeId(employeeId),
      targetEmployeeId: normalizeEmployeeId(targetEmployeeId),
    }
  }
  if (['grant-admin', 'generate'].includes(command) && commandArgs.length === 2 && employeeId) {
    return { projectId, command, employeeId: normalizeEmployeeId(employeeId) }
  }
  throw new Error(usage())
}

async function findUserByEmployeeId(auth, employeeId) {
  const email = `${employeeId}@${employeeEmailDomain}`
  try {
    return await auth.getUserByEmail(email)
  } catch (error) {
    if (error?.code === 'auth/user-not-found') {
      throw new Error(`No Secret Santa account was found for Employee ID "${employeeId}".`)
    }
    throw error
  }
}

async function grantAdmin(auth, firestore, employeeId) {
  const user = await findUserByEmployeeId(auth, employeeId)
  const participant = await firestore.collection('secretSantaParticipants').doc(user.uid).get()
  if (!participant.exists) throw new Error('The account has no registered Secret Santa participant profile.')

  await auth.setCustomUserClaims(user.uid, { ...user.customClaims, secretSantaAdmin: true })
  console.log(`Secret Santa admin access granted to Employee ID "${employeeId}". The user must sign out and back in.`)
}

async function generateAssignments(auth, firestore, adminEmployeeId) {
  const adminUser = await findUserByEmployeeId(auth, adminEmployeeId)
  if (adminUser.customClaims?.secretSantaAdmin !== true) {
    throw new Error(`Employee ID "${adminEmployeeId}" is not authorized as a Secret Santa admin.`)
  }

  const settingsRef = firestore.collection('secretSantaSettings').doc('public')
  const participantsQuery = firestore.collection('secretSantaParticipants').orderBy('fullName')
  const assignmentsQuery = firestore.collection('secretSantaAssignments')

  await firestore.runTransaction(async transaction => {
    const settingsSnapshot = await transaction.get(settingsRef)
    const participantsSnapshot = await transaction.get(participantsQuery)
    const assignmentsSnapshot = await transaction.get(assignmentsQuery)

    if (settingsSnapshot.data()?.assignmentStatus === 'generated' || !assignmentsSnapshot.empty) {
      throw new Error('Assignments already exist. Secret Santa assignments cannot be regenerated.')
    }

    const participantIds = participantsSnapshot.docs.map(document => document.id)
    if (participantIds.length < 2) {
      throw new Error('At least two registered participants are required.')
    }
    if (participantIds.length > 450) {
      throw new Error('This free-plan admin tool supports up to 450 participants in one atomic draw.')
    }

    const recipients = createDerangement(participantIds)
    participantIds.forEach((giverUid, index) => {
      transaction.create(firestore.collection('secretSantaAssignments').doc(giverUid), {
        recipientUid: recipients[index],
        createdAt: FieldValue.serverTimestamp(),
      })
    })
    transaction.set(settingsRef, {
      assignmentStatus: 'generated',
      assignmentGeneratedAt: FieldValue.serverTimestamp(),
      participantCount: participantIds.length,
    })
  })

  console.log('Secret Santa assignments were generated once and locked.')
}

async function resetPassword(auth, firestore, adminEmployeeId, employeeId) {
  const adminUser = await findUserByEmployeeId(auth, adminEmployeeId)
  if (adminUser.customClaims?.secretSantaAdmin !== true) {
    throw new Error(`Employee ID "${adminEmployeeId}" is not authorized as a Secret Santa admin.`)
  }

  const user = await findUserByEmployeeId(auth, employeeId)
  const participant = await firestore.collection('secretSantaParticipants').doc(user.uid).get()
  if (!participant.exists) throw new Error('The account has no registered Secret Santa participant profile.')

  const password = await promptNewPassword(employeeId)
  await auth.updateUser(user.uid, { password })
  await auth.revokeRefreshTokens(user.uid)
  console.log(`Password reset for Employee ID "${employeeId}". The user can now sign in with the new password.`)
}

async function main() {
  const { projectId, command, employeeId, targetEmployeeId } = parseArgs(process.argv.slice(2))
  const app = initializeApp({ credential: applicationDefault(), projectId })
  const auth = getAuth(app)
  const firestore = getFirestore(app)

  if (command === 'grant-admin') await grantAdmin(auth, firestore, employeeId)
  else if (command === 'generate') await generateAssignments(auth, firestore, employeeId)
  else await resetPassword(auth, firestore, employeeId, targetEmployeeId)
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Secret Santa admin command failed.')
  process.exitCode = 1
})
