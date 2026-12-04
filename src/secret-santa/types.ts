export interface SantaParticipant {
  uid: string
  employeeId: string
  fullName: string
  wishlist: string[]
  createdAt: unknown
  updatedAt: unknown
}

export interface SantaAssignment {
  recipientUid: string
  createdAt: unknown
}

export interface SantaPublicSettings {
  assignmentStatus: 'notStarted' | 'generated'
  assignmentGeneratedAt?: unknown
  participantCount?: number
}
