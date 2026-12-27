import { isDue, LEARNED_BOX, review, type Card } from '../domain/srs'

const KEY = 'gambitos.progreso.v1'

function load(): Record<string, Card> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** Progreso por línea, guardado en este navegador. La clave son las jugadas. */
class Progress {
  cards = $state(load())

  record(moves: string, clean: boolean) {
    this.cards[moves] = review(this.cards[moves], clean, Date.now())
    try {
      localStorage.setItem(KEY, JSON.stringify(this.cards))
    } catch {
      // Sin almacenamiento la práctica sigue; solo no se recuerda.
    }
  }

  learned = (moves: string) => (this.cards[moves]?.box ?? 0) >= LEARNED_BOX
  due = (moves: string) => isDue(this.cards[moves], Date.now())
}

export const progress = new Progress()
