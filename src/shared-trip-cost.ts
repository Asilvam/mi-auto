export function splitSharedTripCost(totalCostClp: number, participantCount: number) {
  const total = Math.max(0, Math.round(totalCostClp))
  const participants = Number.isFinite(participantCount)
    ? Math.max(1, Math.floor(participantCount))
    : 1

  return {
    totalCostClp: total,
    participantCount: participants,
    costPerParticipantClp: Math.ceil(total / participants),
  }
}

export function sharedTripParticipantLabel(participantCount: number) {
  const participants = Number.isFinite(participantCount)
    ? Math.max(1, Math.floor(participantCount))
    : 1

  return participants === 1
    ? '1 persona (solo conductor)'
    : `${participants} personas (incluye conductor)`
}

export function sharedTripRowSummary(participantCount: number, costPerParticipantClp: number) {
  const count = Number.isFinite(participantCount) ? Math.max(1, Math.floor(participantCount)) : 1
  const amount = Math.max(0, Math.round(costPerParticipantClp)).toLocaleString('es-CL')
  return `${count} pers. · $${amount} c/u`
}
