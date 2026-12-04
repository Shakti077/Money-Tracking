import { ArrowUpRight, Gift } from 'lucide-react'
import type { SantaParticipant } from '../types'
import { SantaAvatar } from './SantaAvatar'

export function ParticipantCard({ participant, onOpen }: { participant: SantaParticipant; onOpen: () => void }) {
  return (
    <button className="santa-participant-card" onClick={onOpen}>
      <SantaAvatar participant={participant} large />
      <strong>{participant.fullName}</strong>
      <span>Employee ID · {participant.employeeId}</span>
      <span className="santa-card-wishes"><Gift size={14} /> {participant.wishlist.length} wishlist {participant.wishlist.length === 1 ? 'item' : 'items'}</span>
      <span className="santa-card-open">View wishlist <ArrowUpRight size={15} /></span>
    </button>
  )
}
