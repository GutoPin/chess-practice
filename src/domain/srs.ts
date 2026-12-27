export interface Card { box: number; due: number; seen: number; missed: number }

const DAY = 86_400_000
const INTERVALS = [0, 1, 3, 7, 16, 35]
export const LEARNED_BOX = 2

/** Repetición espaciada (Leitner): acertar aleja el repaso, fallar lo trae a hoy. */
export function review(card: Card | undefined, clean: boolean, now: number): Card {
  const box = clean ? Math.min((card?.box ?? 0) + 1, INTERVALS.length - 1) : 0
  return {
    box,
    due: now + INTERVALS[box] * DAY,
    seen: (card?.seen ?? 0) + 1,
    missed: (card?.missed ?? 0) + (clean ? 0 : 1),
  }
}

export const isDue = (card: Card | undefined, now: number) => !!card && card.due <= now
