import type { SantaParticipant } from '../types'

export function SantaAvatar({ participant, large = false }: { participant: Pick<SantaParticipant, 'fullName'>; large?: boolean }) {
  const initials = participant.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? '')
    .join('')

  return <span className={`santa-avatar${large ? ' santa-avatar-large' : ''}`} aria-hidden="true">{initials}</span>
}
