export type RouteChoice = 'Económica' | 'Más rápida'

export type RouteChoicePlan<T> = {
  preferences: {
    economical: T | null
    fastest: T | null
  }
}

export function routeForChoice<T>(plan: RouteChoicePlan<T> | null | undefined, choice: RouteChoice): T | null {
  return choice === 'Económica' ? plan?.preferences.economical ?? null : plan?.preferences.fastest ?? null
}

export function routeChoicePreview<T>(plan: RouteChoicePlan<T> | null | undefined) {
  return {
    economical: plan?.preferences.economical ?? null,
    fastest: plan?.preferences.fastest ?? null,
  }
}
