import { randomInt } from 'node:crypto'

export function createDerangement(participantIds, chooseIndex = randomInt) {
  if (!Array.isArray(participantIds) || participantIds.length < 2) {
    throw new Error('At least two participants are required to generate a Secret Santa draw.')
  }
  if (participantIds.some(id => typeof id !== 'string' || id.length === 0)
    || new Set(participantIds).size !== participantIds.length) {
    throw new Error('Participant IDs must be unique, non-empty strings.')
  }

  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const recipients = [...participantIds]
    for (let index = recipients.length - 1; index > 0; index -= 1) {
      const swapIndex = chooseIndex(index + 1)
      if (!Number.isInteger(swapIndex) || swapIndex < 0 || swapIndex > index) {
        throw new Error('The random source returned an invalid shuffle index.')
      }
      const current = recipients[index]
      recipients[index] = recipients[swapIndex]
      recipients[swapIndex] = current
    }
    if (recipients.every((recipientUid, index) => recipientUid !== participantIds[index])) {
      return recipients
    }
  }

  throw new Error('Could not generate a valid Secret Santa draw. Retry once after checking the random source.')
}
