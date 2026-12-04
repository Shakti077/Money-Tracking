import { X } from 'lucide-react'
import type { SantaParticipant } from '../types'
import { SantaAvatar } from './SantaAvatar'

export function ParticipantProfile({ participant, onClose }: { participant: SantaParticipant; onClose: () => void }) {
  return (
    <div className="santa-modal-backdrop" onMouseDown={onClose}>
      <section className="santa-profile-modal" role="dialog" aria-modal="true" aria-labelledby="santa-profile-title" onMouseDown={event => event.stopPropagation()}>
        <button className="santa-icon-button santa-modal-close" onClick={onClose} aria-label="Close profile"><X size={18} /></button>
        <SantaAvatar participant={participant} large />
        <p className="santa-kicker">PARTICIPANT PROFILE</p>
        <h2 id="santa-profile-title">{participant.fullName}</h2>
        <p className="santa-muted">Employee ID · {participant.employeeId}</p>
        <h3>Gift wishlist</h3>
        {participant.wishlist.length
          ? <ul className="santa-wishlist">{participant.wishlist.map((wish, index) => <li key={`${wish}-${index}`}>{wish}</li>)}</ul>
          : <p className="santa-muted">No gift wishes added yet.</p>}
      </section>
    </div>
  )
}
